import * as THREE from 'three';
import type { ResourceKind } from '../game/resources';
import type { MonsterAIState, MonsterAttackType, MonsterKind } from '../types/game';

export interface MonsterAnimOpts {
  hitDirX?: number;
  hitDirZ?: number;
  attackProgress?: number; // 0..1
  attackType?: MonsterAttackType;
  phaseTransition?: number; // 0..1
  deathProgress?: number; // 0..1
  slowActive?: boolean;
  burnActive?: boolean;
}

export interface ArticulatedMonster {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Group | null;
  rightArm: THREE.Group | null;
  crownGroup: THREE.Group | null;
  glowMaterials: THREE.MeshStandardMaterial[];
  bodyMaterials: THREE.MeshStandardMaterial[];
  hpBarHeight: number;
  animate: (
    state: MonsterAIState,
    elapsed: number,
    bossPhase: 1 | 2,
    hitFlash: number,
    opts?: MonsterAnimOpts
  ) => void;
}

function makeShadowDisc(shadowMap: THREE.Texture, radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 16);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  return m;
}

export function createMonsterModel(
  kind: MonsterKind,
  contactShadowMap: THREE.Texture,
  isSoftwareGl: boolean
): ArticulatedMonster {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const glowMaterials: THREE.MeshStandardMaterial[] = [];
  const bodyMaterials: THREE.MeshStandardMaterial[] = [];
  let leftArm: THREE.Group | null = null;
  let rightArm: THREE.Group | null = null;
  let crownGroup: THREE.Group | null = null;
  let hpBarHeight = 1.6;

  if (kind === 'slime' || kind === 'starlight_slime') {
    const isStarlight = kind === 'starlight_slime';
    root.add(makeShadowDisc(contactShadowMap, isStarlight ? 0.62 : 0.56));
    hpBarHeight = isStarlight ? 1.5 : 1.35;

    const gelMat = new THREE.MeshStandardMaterial({
      color: isStarlight ? 0x3b358c : 0x4ad8a8,
      emissive: isStarlight ? 0x26206b : 0x166b52,
      emissiveIntensity: isStarlight ? 0.55 : 0.25,
      roughness: 0.16,
      metalness: isStarlight ? 0.14 : 0.05,
      transparent: true,
      opacity: isSoftwareGl ? 0.92 : 0.86,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: isStarlight ? 0xffe478 : 0xa6ffde,
      emissive: isStarlight ? 0xffbf3f : 0x3ef0b4,
      emissiveIntensity: isStarlight ? 1.25 : 0.85,
      roughness: 0.2,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: isStarlight ? 0xffe885 : 0x14221d,
      emissive: isStarlight ? 0xffc845 : 0x000000,
      emissiveIntensity: isStarlight ? 0.8 : 0,
      roughness: 0.25,
    });
    bodyMaterials.push(gelMat);
    glowMaterials.push(coreMat);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(isStarlight ? 0.58 : 0.52, 16, 12), gelMat);
    dome.scale.set(1.08, 0.88, 1.05);
    dome.position.y = 0.44;
    dome.castShadow = true;
    bodyPivot.add(dome);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(isStarlight ? 0.23 : 0.18, 0), coreMat);
    core.position.y = 0.44;
    bodyPivot.add(core);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
    eyeL.position.set(-0.16, 0.5, 0.48);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.16;

    const droplet = new THREE.Mesh(
      isStarlight ? new THREE.OctahedronGeometry(0.14, 0) : new THREE.SphereGeometry(0.11, 8, 6),
      isStarlight ? coreMat : gelMat
    );
    droplet.position.set(0.04, 0.95, 0);
    bodyPivot.add(eyeL, eyeR, droplet);
  } else if (kind === 'forest_spirit') {
    root.add(makeShadowDisc(contactShadowMap, 0.62));
    hpBarHeight = 2.15;

    const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.88 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4cc47c, roughness: 0.65 });
    const runeMat = new THREE.MeshStandardMaterial({
      color: 0x8dfae0,
      emissive: 0x32d6a8,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    bodyMaterials.push(barkMat, leafMat);
    glowMaterials.push(runeMat);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 1.05, 8), barkMat);
    trunk.position.y = 0.95;
    trunk.castShadow = true;
    bodyPivot.add(trunk);

    const headMask = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.42), barkMat);
    headMask.position.y = 1.55;
    headMask.castShadow = true;
    bodyPivot.add(headMask);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), runeMat);
    eyeL.position.set(-0.1, 1.58, 0.21);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    bodyPivot.add(eyeL, eyeR);

    crownGroup = new THREE.Group();
    crownGroup.position.y = 1.85;
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI * 2) / 4;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 5), leafMat);
      leaf.position.set(Math.cos(ang) * 0.24, 0.08, Math.sin(ang) * 0.24);
      leaf.rotation.z = -Math.cos(ang) * 0.55;
      leaf.rotation.x = Math.sin(ang) * 0.55;
      crownGroup.add(leaf);
    }
    bodyPivot.add(crownGroup);

    const makeTendril = (side: number) => {
      const p = new THREE.Group();
      p.position.set(side * 0.38, 1.25, 0);
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.65, 6), barkMat);
      branch.position.y = -0.25;
      branch.rotation.z = side * 0.3;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), runeMat);
      orb.position.set(side * 0.1, -0.58, 0.08);
      p.add(branch, orb);
      return p;
    };
    leftArm = makeTendril(-1);
    rightArm = makeTendril(1);
    bodyPivot.add(leftArm, rightArm);
  } else if (kind === 'wild_mushroom') {
    root.add(makeShadowDisc(contactShadowMap, 0.58));
    hpBarHeight = 1.65;

    const stemMat = new THREE.MeshStandardMaterial({ color: 0xf4e8d2, roughness: 0.78 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xd95f6e, roughness: 0.65 });
    const spotMat = new THREE.MeshStandardMaterial({
      color: 0xffe69c,
      emissive: 0xe6a84c,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x241d22, roughness: 0.3 });
    bodyMaterials.push(stemMat, capMat);
    glowMaterials.push(spotMat);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.72, 10), stemMat);
    stem.position.y = 0.42;
    stem.castShadow = true;
    bodyPivot.add(stem);

    for (const sx of [-0.14, 0.14]) {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), stemMat);
      foot.position.set(sx, 0.1, 0.06);
      bodyPivot.add(foot);
    }

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      capMat
    );
    cap.position.y = 0.68;
    cap.castShadow = true;
    bodyPivot.add(cap);

    const spotPositions: [number, number, number][] = [
      [0.24, 1.08, 0.22],
      [-0.26, 1.02, 0.2],
      [0, 1.18, -0.18],
      [0.32, 0.94, -0.22],
    ];
    for (const [sx, sy, sz] of spotPositions) {
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), spotMat);
      sp.position.set(sx, sy, sz);
      bodyPivot.add(sp);
    }

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
    eyeL.position.set(-0.1, 0.54, 0.26);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    bodyPivot.add(eyeL, eyeR);
  } else if (kind === 'crystal_golem') {
    root.add(makeShadowDisc(contactShadowMap, 0.95));
    hpBarHeight = 2.55;

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x45566e, roughness: 0.86 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x62e3ff,
      emissive: 0x23a8d9,
      emissiveIntensity: 0.78,
      roughness: 0.2,
      metalness: 0.12,
    });
    bodyMaterials.push(stoneMat);
    glowMaterials.push(crystalMat);

    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.65), stoneMat);
    legs.position.y = 0.35;
    legs.castShadow = true;
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), stoneMat);
    torso.position.y = 1.25;
    torso.scale.set(1.1, 1.05, 0.85);
    torso.castShadow = true;
    bodyPivot.add(legs, torso);

    const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), crystalMat);
    chestGem.position.set(0, 1.25, 0.62);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.14), crystalMat);
    visor.position.set(0, 1.82, 0.45);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.45, 0.52), stoneMat);
    head.position.y = 1.88;
    bodyPivot.add(chestGem, head, visor);

    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.75, 5), crystalMat);
    spike.position.set(0.35, 2.05, -0.15);
    spike.rotation.z = -0.35;
    const spike2 = spike.clone();
    spike2.position.x = -0.35;
    spike2.rotation.z = 0.35;
    bodyPivot.add(spike, spike2);

    const makeFist = (side: number) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.96, 1.45, 0);
      const shoulder = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crystalMat);
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.75, 0.42), stoneMat);
      forearm.position.y = -0.48;
      forearm.castShadow = true;
      arm.add(shoulder, forearm);
      return arm;
    };
    leftArm = makeFist(-1);
    rightArm = makeFist(1);
    bodyPivot.add(leftArm, rightArm);
  } else {
    // BOSS: Crystal Guardian
    root.add(makeShadowDisc(contactShadowMap, 1.55));
    hpBarHeight = 3.85;

    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x2c374b,
      roughness: 0.72,
      metalness: 0.25,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x5be8ff,
      emissive: 0x24b4e8,
      emissiveIntensity: 0.95,
      roughness: 0.18,
      metalness: 0.1,
    });
    bodyMaterials.push(armorMat);
    glowMaterials.push(coreMat);

    // Armored plinth & torso
    const lowerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.05, 1.0, 8), armorMat);
    lowerCore.position.y = 0.55;
    lowerCore.castShadow = true;

    const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(1.12, 0), armorMat);
    chest.position.y = 1.75;
    chest.scale.set(1.15, 1.1, 0.9);
    chest.castShadow = true;

    const heartCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), coreMat);
    heartCrystal.position.set(0, 1.75, 0.88);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.95, 6), armorMat);
    head.position.y = 2.75;
    head.rotation.y = Math.PI / 6;

    const crownVisor = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.24), coreMat);
    crownVisor.position.set(0, 2.65, 0.44);

    bodyPivot.add(lowerCore, chest, heartCrystal, head, crownVisor);

    // Orbiting 5-Crystal Sanctuary Crown
    crownGroup = new THREE.Group();
    crownGroup.position.y = 2.95;
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), coreMat);
      shard.scale.set(0.7, 1.8, 0.7);
      shard.position.set(Math.cos(ang) * 1.35, 0, Math.sin(ang) * 1.35);
      crownGroup.add(shard);
    }
    bodyPivot.add(crownGroup);

    const makeBossArm = (side: number) => {
      const arm = new THREE.Group();
      arm.position.set(side * 1.48, 2.05, 0);
      const pauldron = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 6), coreMat);
      pauldron.rotation.z = -side * 0.45;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.9, 0.52), armorMat);
      upper.position.y = -0.5;
      upper.castShadow = true;
      const gauntlet = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), coreMat);
      gauntlet.position.y = -1.1;
      arm.add(pauldron, upper, gauntlet);
      return arm;
    };
    leftArm = makeBossArm(-1);
    rightArm = makeBossArm(1);
    bodyPivot.add(leftArm, rightArm);
  }

  const animate = (
    state: MonsterAIState,
    elapsed: number,
    bossPhase: 1 | 2,
    hitFlash: number,
    opts: MonsterAnimOpts = {}
  ) => {
    if (state === 'respawn') {
      root.visible = false;
      return;
    }
    root.visible = true;

    const atkP = Math.max(0, Math.min(1, opts.attackProgress ?? 0));
    const deathP = Math.max(0, Math.min(1, opts.deathProgress ?? 0));
    const phaseTrans = Math.max(0, Math.min(1, opts.phaseTransition ?? 0));
    const hitTiltZ = (opts.hitDirX ?? 0) * hitFlash * 0.28;
    const hitTiltX = -(opts.hitDirZ ?? 0) * hitFlash * 0.25;

    // Hit flash + elemental burn/chill emissive feedback
    for (let i = 0; i < bodyMaterials.length; i++) {
      const mat = bodyMaterials[i];
      if (hitFlash > 0.05) {
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 0.72 * hitFlash;
      } else if (opts.burnActive) {
        mat.emissive.setHex(0xff5b1a);
        mat.emissiveIntensity = 0.36 + Math.sin(elapsed * 18) * 0.16;
      } else if (opts.slowActive) {
        mat.emissive.setHex(0x4ad8ff);
        mat.emissiveIntensity = 0.38;
      } else if (kind === 'slime') {
        mat.emissive.setHex(0x166b52);
        mat.emissiveIntensity = 0.25;
      } else if (kind === 'starlight_slime') {
        mat.emissive.setHex(0x26206b);
        mat.emissiveIntensity = 0.55;
      } else {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }

    // Crystal Golem & Boss glow veins intensify on hit & Phase 2
    if (kind === 'crystal_golem') {
      for (let i = 0; i < glowMaterials.length; i++) {
        glowMaterials[i].emissiveIntensity = 0.78 + hitFlash * 1.4;
      }
    } else if (kind === 'crystal_guardian') {
      const targetColor = bossPhase === 2 ? 0xff4d88 : 0x5be8ff;
      const targetEmissive = bossPhase === 2 ? 0xd92359 : 0x24b4e8;
      for (let i = 0; i < glowMaterials.length; i++) {
        glowMaterials[i].color.setHex(targetColor);
        glowMaterials[i].emissive.setHex(targetEmissive);
        const attackSpike = state === 'attack' ? 0.65 * Math.sin(atkP * Math.PI) : 0;
        glowMaterials[i].emissiveIntensity =
          (bossPhase === 2 ? 1.35 + Math.sin(elapsed * 9) * 0.28 : 0.95) +
          hitFlash * 1.1 +
          attackSpike +
          phaseTrans * 1.6;
      }
    }

    // Reset default orientation before applying state pose
    bodyPivot.rotation.set(hitTiltX, 0, hitTiltZ);

    // Species-specific death animations
    if (state === 'death') {
      if (kind === 'slime' || kind === 'starlight_slime') {
        const melt = Math.min(1, deathP * 1.25);
        bodyPivot.scale.set(1 + melt * 0.75, Math.max(0.08, 1 - melt * 0.92), 1 + melt * 0.75);
        bodyPivot.position.y = -melt * 0.14;
      } else if (kind === 'wild_mushroom') {
        bodyPivot.rotation.z = deathP * 1.35;
        bodyPivot.position.y = -deathP * 0.22;
        bodyPivot.scale.setScalar(Math.max(0.2, 1 - deathP * 0.65));
      } else if (kind === 'forest_spirit') {
        bodyPivot.rotation.x = deathP * 1.15;
        bodyPivot.rotation.y = deathP * 2.2;
        bodyPivot.position.y = -deathP * 0.35;
        bodyPivot.scale.setScalar(Math.max(0.15, 1 - deathP * 0.85));
      } else {
        // Golem & Boss shatter collapse
        bodyPivot.rotation.x = deathP * 0.95;
        bodyPivot.position.y = -deathP * 0.5;
        bodyPivot.scale.set(1 + deathP * 0.15, Math.max(0.18, 1 - deathP * 0.82), 1 + deathP * 0.15);
      }
      return;
    }

    // Slime Jelly Motion & Squash-Stretch
    if (kind === 'slime' || kind === 'starlight_slime') {
      if (state === 'hit') {
        const wob = Math.sin(elapsed * 32) * 0.18 * hitFlash;
        bodyPivot.scale.set(1.25 + wob, 0.72 - wob, 1.25 - wob);
        bodyPivot.position.y = 0.06;
        bodyPivot.rotation.x = -0.32 * hitFlash;
      } else if (state === 'chase' || state === 'patrol') {
        const hop = Math.abs(Math.sin(elapsed * 6.5));
        bodyPivot.position.y = hop * 0.38;
        const squash = 1 - hop * 0.16;
        bodyPivot.scale.set(squash, 1 + hop * 0.28, squash);
        bodyPivot.rotation.x = hop * 0.14;
      } else if (state === 'attack') {
        if (atkP < 0.55) {
          // Compress & lean back before lunge
          const prep = atkP / 0.55;
          bodyPivot.scale.set(1 + prep * 0.28, 1 - prep * 0.32, 1 + prep * 0.22);
          bodyPivot.position.y = 0;
          bodyPivot.rotation.x = -0.25 * prep;
        } else {
          // Spring lunge forward!
          const lunge = Math.sin(((atkP - 0.55) / 0.45) * Math.PI);
          bodyPivot.scale.set(0.84, 1.24, 1.28);
          bodyPivot.position.y = 0.34 * lunge;
          bodyPivot.rotation.x = 0.32 * lunge;
        }
      } else {
        const wobble = Math.sin(elapsed * 3.2) * 0.065;
        bodyPivot.scale.set(1 + wobble, 1 - wobble, 1 + wobble);
        bodyPivot.position.y = 0;
      }
      return;
    }

    // Articulated creatures & Boss
    bodyPivot.scale.setScalar(1);
    const speed = state === 'chase' || state === 'retreat' ? 7 : 2.5;
    const bobAmp = kind === 'forest_spirit' ? 0.2 : 0.055;
    bodyPivot.position.y =
      Math.sin(elapsed * speed) * bobAmp + (kind === 'forest_spirit' ? 0.16 : 0);

    if (kind === 'wild_mushroom' && state === 'hit') {
      // Cap wobbles violently when hit
      bodyPivot.rotation.z = Math.sin(elapsed * 36) * 0.28;
      bodyPivot.rotation.x = -0.25 * hitFlash;
    } else if (state === 'hit') {
      bodyPivot.rotation.x = -0.26 * hitFlash;
      bodyPivot.scale.set(1.06, 0.94, 1.06);
    }

    // Boss Phase 2 dramatic levitation & energy surge
    if (kind === 'crystal_guardian' && phaseTrans > 0) {
      const surge = Math.sin(phaseTrans * Math.PI);
      bodyPivot.position.y = surge * 0.85;
      bodyPivot.rotation.x = -0.22 * surge;
      bodyPivot.scale.setScalar(1 + surge * 0.08);
      if (leftArm && rightArm) {
        leftArm.rotation.z = 1.25 * surge;
        rightArm.rotation.z = -1.25 * surge;
        leftArm.rotation.x = -0.6 * surge;
        rightArm.rotation.x = -0.6 * surge;
      }
      if (crownGroup) {
        crownGroup.rotation.y = elapsed * 8.0;
        crownGroup.position.y = 2.95 + surge * 0.45;
      }
      return;
    }

    if (crownGroup) {
      crownGroup.position.y = kind === 'crystal_guardian' ? 2.95 : 1.85;
      crownGroup.rotation.y = elapsed * (bossPhase === 2 ? 2.9 : 1.15);
    }

    if (leftArm && rightArm) {
      if (state === 'attack') {
        const atkType = opts.attackType ?? 'melee';
        if (kind === 'crystal_guardian') {
          if (atkType === 'crystal_beam') {
            // Aim both gauntlets forward + recoil
            const charge = atkP < 0.65 ? atkP / 0.65 : 1;
            const fire = atkP >= 0.65 ? Math.sin(((atkP - 0.65) / 0.35) * Math.PI) : 0;
            leftArm.rotation.x = -1.45 * charge;
            rightArm.rotation.x = -1.45 * charge;
            leftArm.rotation.z = -0.22 * charge;
            rightArm.rotation.z = 0.22 * charge;
            bodyPivot.rotation.x = -0.15 * fire;
          } else if (atkType === 'nova') {
            // Pull arms inward then fling outward explosively
            if (atkP < 0.65) {
              const p = atkP / 0.65;
              leftArm.rotation.x = -0.9 * p;
              rightArm.rotation.x = -0.9 * p;
              leftArm.rotation.z = -0.45 * p;
              rightArm.rotation.z = 0.45 * p;
              bodyPivot.position.y = 0.35 * p;
            } else {
              const p = (atkP - 0.65) / 0.35;
              leftArm.rotation.z = 1.35 * p;
              rightArm.rotation.z = -1.35 * p;
              leftArm.rotation.x = -0.5;
              rightArm.rotation.x = -0.5;
            }
          } else if (atkType === 'crystal_barrage') {
            // Raise right gauntlet to summon falling shards
            const p = Math.sin(atkP * Math.PI);
            rightArm.rotation.x = -2.4 * p;
            rightArm.rotation.z = -0.35 * p;
            leftArm.rotation.x = -0.4 * p;
          } else {
            // Ground Slam: wind up high -> smash down
            if (atkP < 0.65) {
              const p = atkP / 0.65;
              leftArm.rotation.x = -2.45 * p;
              rightArm.rotation.x = -2.45 * p;
              bodyPivot.rotation.x = -0.22 * p;
              bodyPivot.position.y = 0.28 * p;
            } else {
              const p = Math.min(1, (atkP - 0.65) / 0.2);
              leftArm.rotation.x = THREE.MathUtils.lerp(-2.45, 0.35, p);
              rightArm.rotation.x = THREE.MathUtils.lerp(-2.45, 0.35, p);
              bodyPivot.rotation.x = THREE.MathUtils.lerp(-0.22, 0.35, p);
            }
          }
        } else {
          // Regular articulated monsters windup -> strike
          if (atkP < 0.65) {
            const p = atkP / 0.65;
            leftArm.rotation.x = -1.85 * p;
            rightArm.rotation.x = -1.85 * p;
            bodyPivot.rotation.x = -0.18 * p;
          } else {
            const p = Math.min(1, (atkP - 0.65) / 0.22);
            leftArm.rotation.x = THREE.MathUtils.lerp(-1.85, 0.4, p);
            rightArm.rotation.x = THREE.MathUtils.lerp(-1.85, 0.4, p);
            bodyPivot.rotation.x = THREE.MathUtils.lerp(-0.18, 0.28, p);
          }
        }
      } else if (state === 'chase' || state === 'patrol' || state === 'retreat') {
        const sw = Math.sin(elapsed * speed) * 0.45;
        leftArm.rotation.x = sw;
        rightArm.rotation.x = -sw;
        leftArm.rotation.z = 0;
        rightArm.rotation.z = 0;
      } else {
        leftArm.rotation.x = Math.sin(elapsed * 1.8) * 0.08;
        rightArm.rotation.x = -Math.sin(elapsed * 1.8) * 0.08;
        leftArm.rotation.z = 0;
        rightArm.rotation.z = 0;
      }
    } else if (kind === 'wild_mushroom' && state === 'attack') {
      // Mushroom compresses & puffs cap upward to release spores
      if (atkP < 0.65) {
        const p = atkP / 0.65;
        bodyPivot.scale.set(1 + 0.22 * p, 1 - 0.25 * p, 1 + 0.22 * p);
      } else {
        const p = Math.sin(((atkP - 0.65) / 0.35) * Math.PI);
        bodyPivot.scale.set(1 - 0.14 * p, 1 + 0.28 * p, 1 - 0.14 * p);
        bodyPivot.position.y = 0.22 * p;
      }
    }
  };

  return {
    group: root,
    bodyPivot,
    leftArm,
    rightArm,
    crownGroup,
    glowMaterials,
    bodyMaterials,
    hpBarHeight,
    animate,
  };
}

export interface ResourceNodeVisual {
  group: THREE.Group;
  activePart: THREE.Group;
  depletedPart: THREE.Group;
}

export function createResourceNodeModel(
  kind: ResourceKind,
  isSoftwareGl: boolean
): ResourceNodeVisual {
  const group = new THREE.Group();
  const activePart = new THREE.Group();
  const depletedPart = new THREE.Group();
  depletedPart.visible = false;
  group.add(activePart, depletedPart);

  if (kind === 'wood') {
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x7a5438, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x62be6d, roughness: 0.72 });
    const highlightMat = new THREE.MeshStandardMaterial({
      color: 0x9cf08b,
      emissive: 0x2d7a40,
      emissiveIntensity: 0.25,
      roughness: 0.65,
    });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.5, 8), barkMat);
    trunk.position.y = 0.75;
    trunk.castShadow = true;
    const crown1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), leafMat);
    crown1.position.y = 1.95;
    crown1.castShadow = true;
    const crown2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), highlightMat);
    crown2.position.set(0.32, 2.35, 0.2);
    activePart.add(trunk, crown1, crown2);

    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.42, 8), barkMat);
    stump.position.y = 0.21;
    depletedPart.add(stump);
  } else if (kind === 'stone') {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8d99a3, roughness: 0.88 });
    const veinMat = new THREE.MeshStandardMaterial({ color: 0xc2cdd4, roughness: 0.6 });
    const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), rockMat);
    r1.position.y = 0.48;
    r1.scale.set(1.2, 0.88, 1.0);
    r1.castShadow = true;
    const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), veinMat);
    r2.position.set(0.36, 0.35, 0.26);
    activePart.add(r1, r2);

    const rubble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35, 0), rockMat);
    rubble.scale.set(1.2, 0.4, 1.1);
    rubble.position.y = 0.14;
    depletedPart.add(rubble);
  } else if (kind === 'magic_herb') {
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4aa870, roughness: 0.72 });
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0x7af5cc,
      emissive: 0x2cc496,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    });
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI * 2) / 4 + 0.3;
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 5), stemMat);
      blade.position.set(Math.cos(ang) * 0.22, 0.26, Math.sin(ang) * 0.22);
      blade.rotation.z = -Math.cos(ang) * 0.4;
      blade.rotation.x = Math.sin(ang) * 0.4;
      activePart.add(blade);
    }
    const bloom = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), petalMat);
    bloom.position.y = 0.52;
    activePart.add(bloom);

    const tuft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 8), stemMat);
    tuft.position.y = 0.04;
    depletedPart.add(tuft);
  } else if (kind === 'starflower') {
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3b6ea5, roughness: 0.65 });
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xd6b4ff,
      emissive: 0x8e5ce6,
      emissiveIntensity: 1.05,
      roughness: 0.25,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffe484,
      emissive: 0xffc13b,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5;
      const petal = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 5), petalMat);
      petal.position.set(Math.cos(ang) * 0.26, 0.28, Math.sin(ang) * 0.26);
      petal.rotation.z = -Math.cos(ang) * 0.72;
      petal.rotation.x = Math.sin(ang) * 0.72;
      activePart.add(petal);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), coreMat);
    core.position.y = 0.45;
    activePart.add(core);

    const tuft = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 8), stemMat);
    tuft.position.y = 0.03;
    depletedPart.add(tuft);
  } else {
    // crystal
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x6ce8ff,
      emissive: 0x25a8d8,
      emissiveIntensity: 0.65,
      roughness: 0.14,
      clearcoat: 1.0,
      transmission: isSoftwareGl ? 0 : 0.3,
      transparent: isSoftwareGl,
      opacity: isSoftwareGl ? 0.9 : 1,
    });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.88 });
    const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), baseMat);
    base.scale.set(1.2, 0.5, 1.1);
    base.position.y = 0.22;
    activePart.add(base);

    const shard1 = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.25, 6), crystalMat);
    shard1.position.set(0, 0.72, 0);
    const shard2 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 6), crystalMat);
    shard2.position.set(0.26, 0.52, 0.15);
    shard2.rotation.z = -0.35;
    const shard3 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.78, 6), crystalMat);
    shard3.position.set(-0.22, 0.48, -0.14);
    shard3.rotation.z = 0.32;
    activePart.add(shard1, shard2, shard3);

    const emptyBase = base.clone();
    depletedPart.add(emptyBase);
  }

  return { group, activePart, depletedPart };
}
