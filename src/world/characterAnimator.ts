import * as THREE from 'three';
import type { CharacterAnimState } from '../types/game';
import type { ArticulatedCharacter } from './models';

export type ComboStep = 1 | 2 | 3;
export type CastAnimKind = 'none' | 'fireball' | 'water' | 'wind' | 'lightning' | 'earth';

export interface CharacterAnimContext {
  speedRatio: number;
  distanceMoved: number;
  isGrounded: boolean;
  vy: number;
  yOffset: number;
  landingTimer: number;
  dodgeTimer: number;
  windDashTimer: number;
  hitTimer: number;
  hitDirX: number;
  hitDirZ: number;
  deathTimer: number;
  isDead: boolean;
  isGathering: boolean;
  attackTimer: number;
  attackDuration: number;
  comboStep: ComboStep;
  castKind: CastAnimKind;
  castTimer: number;
  castDuration: number;
  elapsed: number;
}

export interface ComboStepProfile {
  step: ComboStep;
  duration: number;
  hitNormalizedTime: number;
  damageMultiplier: number;
  knockback: number;
  reachBonus: number;
  slashTilt: number;
  slashDir: 1 | -1;
  slashColor: number;
}

export const COMBO_STEP_PROFILES: Record<ComboStep, ComboStepProfile> = {
  1: {
    step: 1,
    duration: 0.36,
    hitNormalizedTime: 0.32,
    damageMultiplier: 1.0,
    knockback: 0.42,
    reachBonus: 0,
    slashTilt: 0.14,
    slashDir: 1,
    slashColor: 0xffe49c,
  },
  2: {
    step: 2,
    duration: 0.38,
    hitNormalizedTime: 0.3,
    damageMultiplier: 1.16,
    knockback: 0.52,
    reachBonus: 0.15,
    slashTilt: -0.35,
    slashDir: -1,
    slashColor: 0xffc978,
  },
  3: {
    step: 3,
    duration: 0.48,
    hitNormalizedTime: 0.36,
    damageMultiplier: 1.48,
    knockback: 0.95,
    reachBonus: 0.45,
    slashTilt: 0.05,
    slashDir: 1,
    slashColor: 0xffa652,
  },
};

export function computeNextComboStep(
  currentStep: ComboStep,
  comboWindowTimer: number
): ComboStep {
  if (comboWindowTimer <= 0) return 1;
  if (currentStep === 1) return 2;
  if (currentStep === 2) return 3;
  return 1;
}

export function resolveCharacterAnimState(ctx: CharacterAnimContext): CharacterAnimState {
  if (ctx.isDead || ctx.deathTimer > 0) return 'death';
  if (ctx.hitTimer > 0) return 'hit';
  if (ctx.windDashTimer > 0 || (ctx.castKind === 'wind' && ctx.castTimer > 0)) return 'cast_wind';
  if (ctx.castKind === 'fireball' && ctx.castTimer > 0) return 'cast_fireball';
  if (ctx.castKind === 'water' && ctx.castTimer > 0) return 'cast_water';
  if (ctx.castKind === 'lightning' && ctx.castTimer > 0) return 'cast_lightning';
  if (ctx.castKind === 'earth' && ctx.castTimer > 0) return 'cast_earth';
  if (ctx.dodgeTimer > 0) return 'dodge';
  if (ctx.attackTimer > 0) {
    if (ctx.comboStep === 1) return 'attack_1';
    if (ctx.comboStep === 2) return 'attack_2';
    return 'attack_3';
  }
  if (!ctx.isGrounded) {
    return ctx.vy > 0.2 ? 'jump' : 'fall';
  }
  if (ctx.landingTimer > 0) return 'landing';
  if (ctx.speedRatio > 1.16) return 'sprint';
  if (ctx.speedRatio > 0.62) return 'run';
  if (ctx.speedRatio > 0.08) return 'walk';
  return 'idle';
}

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(cur, target, lambda, dt);
}

export function updateCharacterPose(
  hero: ArticulatedCharacter,
  ctx: CharacterAnimContext,
  dt: number
): CharacterAnimState {
  const state = resolveCharacterAnimState(ctx);
  const t = ctx.elapsed;

  // Target pose channels
  let bodyY = 0;
  let bodyRotX = 0;
  let bodyRotY = 0;
  let bodyRotZ = 0;
  let scaleX = 1;
  let scaleY = 1;
  let scaleZ = 1;

  let headRotX = 0;
  let headRotY = 0;

  let lArmX = 0;
  let lArmZ = 0.08;
  let rArmX = 0;
  let rArmY = 0;
  let rArmZ = -0.08;

  let lLegX = 0;
  let rLegX = 0;
  let capeX = 0.14;
  let capeZ = 0;

  let weaponRotX = 0.25;
  let weaponRotY = 0;
  let weaponRotZ = 0;
  let auraIntensity = 0.25;
  let auraColorHex = 0x7df5d4;

  let poseLambda = 16;

  switch (state) {
    case 'death': {
      const p = Math.min(1, 1 - ctx.deathTimer / 1.1);
      bodyRotX = THREE.MathUtils.lerp(0, Math.PI * 0.46, p);
      bodyY = THREE.MathUtils.lerp(0, -0.38, p);
      scaleY = THREE.MathUtils.lerp(1, 0.85, p);
      lArmX = -0.35;
      rArmX = -0.25;
      lArmZ = 0.6;
      rArmZ = -0.6;
      capeX = 0.05;
      poseLambda = 10;
      break;
    }

    case 'hit': {
      const p = Math.min(1, ctx.hitTimer / 0.24);
      const jolt = Math.sin(p * Math.PI);
      bodyRotX = -0.36 * jolt;
      bodyRotZ = (ctx.hitDirX * 0.25) * jolt;
      headRotX = -0.25 * jolt;
      lArmX = -0.55 * jolt;
      rArmX = 0.35 * jolt;
      lArmZ = 0.48 * jolt;
      rArmZ = -0.45 * jolt;
      scaleX = 1 + 0.08 * jolt;
      scaleY = 1 - 0.1 * jolt;
      poseLambda = 28;
      break;
    }

    case 'dodge': {
      const p = 1 - Math.max(0, Math.min(1, ctx.dodgeTimer / 0.24));
      bodyRotX = 0.45 + Math.sin(p * Math.PI) * 0.2;
      bodyRotY = Math.sin(p * Math.PI) * 0.35;
      bodyY = Math.sin(p * Math.PI) * 0.18;
      scaleX = 0.9;
      scaleY = 0.88;
      scaleZ = 1.16;
      lArmX = 0.75;
      rArmX = 0.75;
      lLegX = -0.5;
      rLegX = 0.45;
      capeX = 0.72;
      poseLambda = 26;
      break;
    }

    case 'cast_wind': {
      bodyRotX = 0.48;
      bodyY = 0.12;
      scaleX = 0.88;
      scaleY = 0.86;
      scaleZ = 1.2;
      lArmX = 0.92;
      rArmX = 0.92;
      lArmZ = 0.35;
      rArmZ = -0.35;
      lLegX = -0.65;
      rLegX = 0.35;
      capeX = 0.88;
      auraColorHex = 0x7ef5be;
      auraIntensity = 1.8;
      poseLambda = 26;
      break;
    }

    case 'cast_fireball': {
      const p = 1 - Math.max(0, Math.min(1, ctx.castTimer / Math.max(0.05, ctx.castDuration)));
      auraColorHex = 0xff7b29;
      if (p < 0.45) {
        // Charge windup
        const c = p / 0.45;
        bodyRotY = -0.42 * c;
        bodyRotX = -0.1 * c;
        rArmX = -0.95 * c;
        rArmZ = -0.38 * c;
        lArmX = -0.6 * c;
        auraIntensity = 0.8 + c * 1.9;
      } else {
        // Thrust palm forward
        const f = (p - 0.45) / 0.55;
        const snap = Math.sin(Math.min(1, f * 1.6) * Math.PI * 0.5);
        bodyRotY = THREE.MathUtils.lerp(-0.42, 0.38, snap);
        bodyRotX = 0.18 * snap;
        rArmX = -1.62 * snap;
        rArmZ = 0.05;
        lArmX = 0.45 * snap;
        auraIntensity = 2.4 * (1 - f * 0.7);
      }
      capeX = 0.32;
      poseLambda = 26;
      break;
    }

    case 'cast_water': {
      const p = 1 - Math.max(0, Math.min(1, ctx.castTimer / Math.max(0.05, ctx.castDuration)));
      const pulse = Math.sin(p * Math.PI);
      bodyRotX = -0.08 * pulse;
      bodyY = 0.1 * pulse;
      lArmX = -1.35 * pulse;
      rArmX = -1.35 * pulse;
      lArmZ = 0.52 * pulse;
      rArmZ = -0.52 * pulse;
      headRotX = -0.15 * pulse;
      capeX = 0.38 * pulse + 0.14;
      auraColorHex = 0x5ee0ff;
      auraIntensity = 2.0 * pulse + 0.4;
      poseLambda = 24;
      break;
    }

    case 'cast_lightning': {
      const p = 1 - Math.max(0, Math.min(1, ctx.castTimer / Math.max(0.05, ctx.castDuration)));
      const snap = Math.sin(Math.min(1, p * 1.45) * Math.PI);
      bodyRotY = -0.25 * snap;
      bodyRotX = -0.1 * snap;
      rArmX = -2.05 * snap;
      rArmZ = -0.35 * snap;
      lArmX = -0.95 * snap;
      capeX = 0.42;
      auraColorHex = 0xffe45e;
      auraIntensity = 2.4 * snap + 0.4;
      poseLambda = 30;
      break;
    }

    case 'cast_earth': {
      const p = 1 - Math.max(0, Math.min(1, ctx.castTimer / Math.max(0.05, ctx.castDuration)));
      auraColorHex = 0xf4b942;
      if (p < 0.4) {
        const c = p / 0.4;
        bodyY = 0.24 * c;
        bodyRotX = -0.22 * c;
        lArmX = -2.35 * c;
        rArmX = -2.35 * c;
        auraIntensity = 1.4 + c;
      } else {
        const s = Math.min(1, (p - 0.4) / 0.35);
        bodyY = THREE.MathUtils.lerp(0.24, -0.06, s);
        bodyRotX = THREE.MathUtils.lerp(-0.22, 0.4, s);
        lArmX = THREE.MathUtils.lerp(-2.35, -0.25, s);
        rArmX = THREE.MathUtils.lerp(-2.35, -0.25, s);
        scaleX = 1.1;
        scaleY = 0.9;
        auraIntensity = 2.5 * (1 - s * 0.5);
      }
      capeX = 0.45;
      poseLambda = 28;
      break;
    }

    case 'attack_1': {
      // Forehand horizontal sweep (Prep -> Strike -> Follow-through)
      const p = 1 - Math.max(0, Math.min(1, ctx.attackTimer / Math.max(0.05, ctx.attackDuration)));
      auraColorHex = 0xffe49c;
      if (p < 0.25) {
        const c = p / 0.25;
        bodyRotY = -0.55 * c;
        bodyRotX = -0.08 * c;
        rArmX = -1.1 * c;
        rArmY = -0.8 * c;
        rArmZ = -0.55 * c;
        lArmX = -0.4 * c;
        weaponRotX = 0.55;
        auraIntensity = 0.9;
      } else if (p < 0.58) {
        const s = (p - 0.25) / 0.33;
        bodyRotY = THREE.MathUtils.lerp(-0.55, 0.68, s);
        bodyRotX = 0.24 * s;
        rArmX = -1.45;
        rArmY = THREE.MathUtils.lerp(-0.8, 0.95, s);
        rArmZ = THREE.MathUtils.lerp(-0.55, 0.5, s);
        lArmX = 0.45 * s;
        lLegX = -0.28 * s;
        rLegX = 0.24 * s;
        weaponRotX = 1.25;
        weaponRotZ = 0.4;
        auraIntensity = 1.5;
      } else {
        const r = (p - 0.58) / 0.42;
        bodyRotY = THREE.MathUtils.lerp(0.68, 0.1, r);
        bodyRotX = THREE.MathUtils.lerp(0.24, 0, r);
        rArmX = THREE.MathUtils.lerp(-1.45, -0.3, r);
        rArmY = THREE.MathUtils.lerp(0.95, 0, r);
        rArmZ = THREE.MathUtils.lerp(0.5, -0.1, r);
        weaponRotX = THREE.MathUtils.lerp(1.25, 0.25, r);
        auraIntensity = 0.5 * (1 - r);
      }
      capeX = 0.34;
      poseLambda = 32;
      break;
    }

    case 'attack_2': {
      // Reverse diagonal uppercut slash
      const p = 1 - Math.max(0, Math.min(1, ctx.attackTimer / Math.max(0.05, ctx.attackDuration)));
      auraColorHex = 0xffc978;
      if (p < 0.24) {
        const c = p / 0.24;
        bodyRotY = 0.58 * c;
        bodyRotX = 0.12 * c;
        rArmX = -0.65 * c;
        rArmY = 0.85 * c;
        rArmZ = 0.42 * c;
        auraIntensity = 1.1;
      } else if (p < 0.56) {
        const s = (p - 0.24) / 0.32;
        bodyRotY = THREE.MathUtils.lerp(0.58, -0.62, s);
        bodyRotX = THREE.MathUtils.lerp(0.12, -0.14, s);
        rArmX = THREE.MathUtils.lerp(-0.65, -2.15, s);
        rArmY = THREE.MathUtils.lerp(0.85, -0.75, s);
        rArmZ = THREE.MathUtils.lerp(0.42, -0.45, s);
        lArmX = 0.4;
        weaponRotX = 1.35;
        weaponRotZ = -0.5;
        auraIntensity = 1.8;
      } else {
        const r = (p - 0.56) / 0.44;
        bodyRotY = THREE.MathUtils.lerp(-0.62, 0, r);
        rArmX = THREE.MathUtils.lerp(-2.15, -0.3, r);
        rArmY = THREE.MathUtils.lerp(-0.75, 0, r);
        weaponRotX = THREE.MathUtils.lerp(1.35, 0.25, r);
        auraIntensity = 0.6 * (1 - r);
      }
      capeX = 0.38;
      poseLambda = 32;
      break;
    }

    case 'attack_3': {
      // Heavy Finisher: Leap & overhead cleave with impact follow-through
      const p = 1 - Math.max(0, Math.min(1, ctx.attackTimer / Math.max(0.05, ctx.attackDuration)));
      auraColorHex = 0xff9347;
      if (p < 0.3) {
        const c = p / 0.3;
        bodyY = 0.26 * c;
        bodyRotX = -0.24 * c;
        rArmX = -2.65 * c;
        lArmX = -1.4 * c;
        scaleY = 1 + 0.08 * c;
        weaponRotX = 0.65;
        auraIntensity = 1.5 + c;
      } else if (p < 0.62) {
        const s = (p - 0.3) / 0.32;
        bodyY = THREE.MathUtils.lerp(0.26, -0.05, s);
        bodyRotX = THREE.MathUtils.lerp(-0.24, 0.42, s);
        bodyRotY = Math.sin(s * Math.PI) * 0.4;
        rArmX = THREE.MathUtils.lerp(-2.65, -0.35, s);
        lArmX = THREE.MathUtils.lerp(-1.4, 0.55, s);
        lLegX = -0.35 * s;
        rLegX = 0.35 * s;
        scaleX = 1.08;
        scaleY = 0.92;
        weaponRotX = 1.48;
        auraIntensity = 2.4;
      } else {
        const r = (p - 0.62) / 0.38;
        bodyRotX = THREE.MathUtils.lerp(0.42, 0, r);
        rArmX = THREE.MathUtils.lerp(-0.35, -0.1, r);
        weaponRotX = THREE.MathUtils.lerp(1.48, 0.25, r);
        auraIntensity = 0.8 * (1 - r);
      }
      capeX = 0.48;
      poseLambda = 30;
      break;
    }

    case 'jump': {
      bodyRotX = 0.08;
      scaleX = 0.93;
      scaleY = 1.1;
      scaleZ = 0.93;
      lArmX = -0.85;
      rArmX = -0.85;
      lArmZ = 0.35;
      rArmZ = -0.35;
      lLegX = -0.45;
      rLegX = 0.32;
      capeX = 0.45;
      poseLambda = 18;
      break;
    }

    case 'fall': {
      bodyRotX = 0.14;
      scaleX = 0.96;
      scaleY = 1.05;
      lArmX = -1.25;
      rArmX = -1.15;
      lArmZ = 0.55;
      rArmZ = -0.55;
      lLegX = 0.28;
      rLegX = -0.25;
      capeX = 0.68;
      poseLambda = 14;
      break;
    }

    case 'landing': {
      const p = Math.sin((ctx.landingTimer / 0.16) * Math.PI);
      bodyY = -0.11 * p;
      bodyRotX = 0.22 * p;
      scaleX = 1 + 0.14 * p;
      scaleY = 1 - 0.15 * p;
      scaleZ = 1 + 0.12 * p;
      lArmZ = 0.32 * p + 0.1;
      rArmZ = -0.32 * p - 0.1;
      lLegX = -0.38 * p;
      rLegX = 0.38 * p;
      capeX = 0.28 + 0.22 * p;
      poseLambda = 26;
      break;
    }

    case 'sprint':
    case 'run':
    case 'walk': {
      const isSprint = state === 'sprint';
      const isRun = state === 'run';
      const phase = ctx.distanceMoved * (isSprint ? 2.55 : isRun ? 2.7 : 2.9);
      const amp = isSprint ? 0.88 : isRun ? 0.66 : 0.44;
      const bounce = Math.abs(Math.sin(phase)) * (isSprint ? 0.11 : 0.07);

      bodyY = bounce;
      bodyRotX = isSprint ? 0.22 : isRun ? 0.12 : 0.05;
      bodyRotY = Math.sin(phase) * (isSprint ? 0.1 : 0.05);
      headRotX = -bodyRotX * 0.6;
      lLegX = Math.sin(phase) * amp;
      rLegX = -Math.sin(phase) * amp;
      lArmX = -Math.sin(phase) * amp * 0.9;
      rArmX = ctx.isGathering
        ? -0.9 + Math.sin(t * 14) * 0.45
        : Math.sin(phase) * amp * 0.85;
      capeX = 0.24 + ctx.speedRatio * 0.26 + Math.sin(phase * 2) * 0.05;
      capeZ = Math.sin(phase) * 0.07;
      poseLambda = 18;
      break;
    }

    case 'idle':
    default: {
      const breathe = Math.sin(t * 2.2);
      bodyY = breathe * 0.028;
      headRotX = Math.sin(t * 1.4) * 0.03;
      headRotY = Math.sin(t * 0.7) * 0.06;
      lArmX = breathe * 0.03;
      rArmX = ctx.isGathering
        ? -0.9 + Math.sin(t * 14) * 0.45
        : -breathe * 0.03;
      capeX = 0.14 + Math.sin(t * 1.8) * 0.045;
      capeZ = Math.sin(t * 1.2) * 0.03;
      poseLambda = 12;
      break;
    }
  }

  // Smooth exponential interpolation on every articulated pivot
  hero.bodyPivot.position.y = damp(hero.bodyPivot.position.y, bodyY, poseLambda, dt);
  hero.bodyPivot.rotation.x = damp(hero.bodyPivot.rotation.x, bodyRotX, poseLambda, dt);
  hero.bodyPivot.rotation.y = damp(hero.bodyPivot.rotation.y, bodyRotY, poseLambda, dt);
  hero.bodyPivot.rotation.z = damp(hero.bodyPivot.rotation.z, bodyRotZ, poseLambda, dt);
  hero.bodyPivot.scale.x = damp(hero.bodyPivot.scale.x, scaleX, poseLambda, dt);
  hero.bodyPivot.scale.y = damp(hero.bodyPivot.scale.y, scaleY, poseLambda, dt);
  hero.bodyPivot.scale.z = damp(hero.bodyPivot.scale.z, scaleZ, poseLambda, dt);

  hero.headGroup.rotation.x = damp(hero.headGroup.rotation.x, headRotX, poseLambda, dt);
  hero.headGroup.rotation.y = damp(hero.headGroup.rotation.y, headRotY, poseLambda, dt);

  hero.leftArm.rotation.x = damp(hero.leftArm.rotation.x, lArmX, poseLambda, dt);
  hero.leftArm.rotation.z = damp(hero.leftArm.rotation.z, lArmZ, poseLambda, dt);
  hero.rightArm.rotation.x = damp(hero.rightArm.rotation.x, rArmX, poseLambda, dt);
  hero.rightArm.rotation.y = damp(hero.rightArm.rotation.y, rArmY, poseLambda, dt);
  hero.rightArm.rotation.z = damp(hero.rightArm.rotation.z, rArmZ, poseLambda, dt);

  hero.leftLeg.rotation.x = damp(hero.leftLeg.rotation.x, lLegX, poseLambda, dt);
  hero.rightLeg.rotation.x = damp(hero.rightLeg.rotation.x, rLegX, poseLambda, dt);

  hero.capeOrScarf.rotation.x = damp(hero.capeOrScarf.rotation.x, capeX, poseLambda, dt);
  hero.capeOrScarf.rotation.z = damp(hero.capeOrScarf.rotation.z, capeZ, poseLambda, dt);

  if (hero.weaponGroup) {
    hero.weaponGroup.rotation.x = damp(hero.weaponGroup.rotation.x, weaponRotX, poseLambda, dt);
    hero.weaponGroup.rotation.y = damp(hero.weaponGroup.rotation.y, weaponRotY, poseLambda, dt);
    hero.weaponGroup.rotation.z = damp(hero.weaponGroup.rotation.z, weaponRotZ, poseLambda, dt);
  }

  if (hero.handAuraMat) {
    hero.handAuraMat.emissive.setHex(auraColorHex);
    hero.handAuraMat.color.setHex(auraColorHex);
    hero.handAuraMat.emissiveIntensity = damp(
      hero.handAuraMat.emissiveIntensity,
      auraIntensity,
      14,
      dt
    );
  }

  if (hero.contactShadow) {
    const airScale = Math.max(0.55, 1 - ctx.yOffset * 0.25);
    hero.contactShadow.scale.setScalar(airScale);
  }

  return state;
}
