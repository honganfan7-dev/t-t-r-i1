import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import {
  groundHeightAt,
  resolveCircleCollisions,
  startWindDash,
  stepPlayerMovement,
  type PlayerMotionState,
} from '../engine/physics';
import { decideAutoCombatAction } from '../game/autoCombat';
import {
  COMBO_DEFINITIONS,
  SKILL_DEFINITIONS,
  calculateDamage,
  getSkillMultiplier,
  resolveElementalCombo,
} from '../game/combatMath';
import { getPlayerMpRegenPerSec, recalculateStats } from '../game/crafting';
import { makeItem } from '../game/items';
import {
  MONSTER_ARCHETYPES,
  ZONE_MONSTER_SPAWNS,
  createMonsterRuntime,
  rollMonsterDrops,
  stepMonstersAI,
  type MonsterRuntime,
} from '../game/monsters';
import { getQuestObjectiveLocation } from '../game/quests';
import { harvestResourceNode, tickResourceNodeRespawns } from '../game/resources';
import { mobileControlRef, useGameStore } from '../state/useGameStore';
import type {
  ElementType,
  FloatingDamageNumber,
  InteractablePrompt,
  MinimapEnemyDot,
  MonsterKind,
  ProjectedEnemyHud,
  SavedResourceNodeState,
  SkillId,
  TargetHudInfo,
  ZoneId,
} from '../types/game';
import {
  COMBO_STEP_PROFILES,
  computeNextComboStep,
  updateCharacterPose,
  type CastAnimKind,
  type ComboStep,
} from './characterAnimator';
import { createCharacterModel, createCompanionSpiritModel } from './models';
import { createMonsterModel, type ArticulatedMonster } from './monsterModels';
import { createProceduralTexturePack } from './textures';
import {
  VfxSystem,
  createWaterShieldRig,
  projectWorldToScreen,
  type ActiveFireballProjectile,
} from './vfx';
import { buildZoneScene, type BuiltZone } from './zones';

// Scratch vectors pre-allocated outside animation loop (Zero-GC)
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _occludedSet = new Set<THREE.Mesh>();
const DEFAULT_CAMERA_ORBIT_YAW = Math.atan2(10.5, 14.5);
const DEFAULT_CAMERA_ORBIT_DIST = Math.hypot(10.5, 14.5);
const _skyColor = new THREE.Color();
const _daySky = new THREE.Color(0x9bd7f0);
const _sunsetSky = new THREE.Color(0xe8a47c);
const _nightSky = new THREE.Color(0x1f2e47);
const _caveSky = new THREE.Color(0x162233);
const _sunWarm = new THREE.Color(0xfff1d6);
const _sunSunset = new THREE.Color(0xffb570);
const _sunNight = new THREE.Color(0x7ca2d6);

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface ActiveTornadoZone {
  x: number;
  z: number;
  age: number;
  maxAge: number;
  tickAccum: number;
  skillLevel: number;
}

export function WorldCanvas() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: false,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: isSoftwareGl,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    let lastCanvasW = container.clientWidth || window.innerWidth;
    let lastCanvasH = container.clientHeight || window.innerHeight;
    renderer.setSize(lastCanvasW, lastCanvasH);

    const applyQuality = (quality: 'low' | 'medium' | 'high') => {
      if (isSoftwareGl) {
        renderer.setPixelRatio(0.5);
        renderer.shadowMap.enabled = false;
      } else {
        const dprCap = quality === 'low' ? 1 : quality === 'medium' ? 1.5 : 2;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
        renderer.shadowMap.enabled = quality !== 'low';
      }
    };

    applyQuality(useGameStore.getState().uiSettings.quality);
    renderer.domElement.tabIndex = 0;
    renderer.domElement.style.outline = 'none';
    renderer.domElement.dataset.gameCanvas = 'true';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9bd7f0);
    scene.fog = new THREE.FogExp2(0x9bd7f0, 0.011);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.45;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || window.innerWidth) /
        (container.clientHeight || window.innerHeight),
      0.5,
      220
    );
    camera.position.set(0, 14, 21);

    const hemiLight = new THREE.HemisphereLight(0x99d9f2, 0x4c6840, 0.56);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.28);
    keyLight.position.set(18, 28, 16);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 90;
    const d = 26;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const rimLight = new THREE.DirectionalLight(0x88c7f5, 0.42);
    rimLight.position.set(-16, 12, -18);
    scene.add(rimLight);

    const texturePack = createProceduralTexturePack(
      isSoftwareGl ? 1 : renderer.capabilities.getMaxAnisotropy()
    );
    const vfx = new VfxSystem(scene, useGameStore.getState().isTouchViewport);
    vfx.setQuality(useGameStore.getState().uiSettings.vfxQuality);

    // Hero Character + Water Shield Ring
    const hero = createCharacterModel({
      tunicColor: 0x3b9b7d,
      cloakColor: 0xd98048,
      hairColor: 0x5a3825,
      variant: 'hero',
      contactShadowMap: texturePack.contactShadowMap,
    });
    const waterShieldRig = createWaterShieldRig();
    hero.group.add(waterShieldRig.group);
    scene.add(hero.group);

    // Floating Leaf Spirit Companion ("Tinh Linh Lá")
    const companion = createCompanionSpiritModel();
    companion.group.visible = false;
    scene.add(companion.group);

    // Monster Container & Runtime Tracking
    const monstersGroup = new THREE.Group();
    scene.add(monstersGroup);
    let monsterRuntimes: MonsterRuntime[] = [];
    const monsterModels = new Map<string, ArticulatedMonster>();
    const monsterHitFlash = new Map<string, number>();
    const activeFireballs: ActiveFireballProjectile[] = [];
    const activeTornadoes: ActiveTornadoZone[] = [];
    const activeGroundOrbs: {
      id: number;
      kind: 'crystal_shield' | 'mana_shard';
      amount: number;
      x: number;
      y: number;
      z: number;
      age: number;
      mesh: THREE.Group;
    }[] = [];
    let groundOrbSeq = 1;
    const damageNumbers: FloatingDamageNumber[] = [];
    let dmgSeq = 1;
    let bossIntroShownForZone = false;

    const spawnMonstersForZone = (zoneId: ZoneId, bossDefeated: boolean) => {
      for (const mModel of monsterModels.values()) {
        monstersGroup.remove(mModel.group);
      }
      monsterModels.clear();
      monsterHitFlash.clear();
      for (const fb of activeFireballs) {
        vfx.removeMesh(fb.mesh);
      }
      activeFireballs.length = 0;
      activeTornadoes.length = 0;
      for (const orb of activeGroundOrbs) {
        vfx.removeMesh(orb.mesh);
      }
      activeGroundOrbs.length = 0;
      bossIntroShownForZone = false;

      const spawns = ZONE_MONSTER_SPAWNS[zoneId] ?? [];
      monsterRuntimes = spawns.map((sp, idx) => createMonsterRuntime(sp, idx, bossDefeated));
      for (const rt of monsterRuntimes) {
        const model = createMonsterModel(rt.kind, texturePack.contactShadowMap, isSoftwareGl);
        model.group.position.set(rt.x, groundHeightAt(zoneId, rt.x, rt.z), rt.z);
        model.group.rotation.y = rt.yaw;
        model.group.visible = rt.state !== 'respawn';
        monstersGroup.add(model.group);
        monsterModels.set(rt.id, model);
        monsterHitFlash.set(rt.id, 0);
      }
    };

    // 2.5m Glowing NPC Interaction Ground Ring
    const npcInteractRing = new THREE.Group();
    const npcRingGeo = new THREE.RingGeometry(2.34, 2.5, 48);
    npcRingGeo.rotateX(-Math.PI / 2);
    const npcRingMat = new THREE.MeshBasicMaterial({
      color: 0xffdf70,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const npcRingMesh = new THREE.Mesh(npcRingGeo, npcRingMat);
    const npcInnerGeo = new THREE.RingGeometry(1.9, 1.98, 40);
    npcInnerGeo.rotateX(-Math.PI / 2);
    const npcInnerMat = new THREE.MeshBasicMaterial({
      color: 0x7ff5be,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const npcInnerMesh = new THREE.Mesh(npcInnerGeo, npcInnerMat);
    npcInteractRing.add(npcRingMesh, npcInnerMesh);
    npcInteractRing.visible = false;
    scene.add(npcInteractRing);

    // 3D Lock-On Target Reticle Ring
    const targetReticleGroup = new THREE.Group();
    const reticleOuterGeo = new THREE.RingGeometry(0.95, 1.12, 32);
    reticleOuterGeo.rotateX(-Math.PI / 2);
    const reticleOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff6b6b,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const reticleOuter = new THREE.Mesh(reticleOuterGeo, reticleOuterMat);
    const reticleInnerGeo = new THREE.RingGeometry(0.55, 0.64, 4);
    reticleInnerGeo.rotateX(-Math.PI / 2);
    const reticleInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const reticleInner = new THREE.Mesh(reticleInnerGeo, reticleInnerMat);
    targetReticleGroup.add(reticleOuter, reticleInner);
    targetReticleGroup.visible = false;
    scene.add(targetReticleGroup);

    // 3D Glowing Quest Guide Light Trail (8 pooled orbs)
    const questGuideGroup = new THREE.Group();
    const guideOrbs: THREE.Mesh[] = [];
    const guideOrbGeo = new THREE.OctahedronGeometry(0.24, 0);
    const guideOrbMat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.88,
    });
    for (let i = 0; i < 8; i++) {
      const orb = new THREE.Mesh(guideOrbGeo, guideOrbMat);
      orb.visible = false;
      questGuideGroup.add(orb);
      guideOrbs.push(orb);
    }
    scene.add(questGuideGroup);

    // Build initial zone
    let activeZoneId: ZoneId = useGameStore.getState().currentZone;
    const initProf = useGameStore.getState().activeProfile;
    let builtZone: BuiltZone = buildZoneScene(
      activeZoneId,
      texturePack,
      initProf?.worldProgress.openedChests ?? [],
      initProf?.worldProgress.ancientTreeRestored ?? false,
      initProf?.worldProgress.resourceNodes ?? {},
      initProf?.worldProgress.bossDefeated ?? false,
      isSoftwareGl,
      initProf?.worldProgress.farmPlots ?? [],
      initProf?.characterName ?? 'Lữ Khách'
    );
    scene.add(builtZone.group);
    spawnMonstersForZone(activeZoneId, initProf?.worldProgress.bossDefeated ?? false);
    useGameStore.getState().setMinimapLandmarks(builtZone.minimapLandmarks);

    // Player kinematic + combat state
    const storeState = useGameStore.getState();
    const motion: PlayerMotionState = {
      x: storeState.playerHudPos.x,
      z: storeState.playerHudPos.z,
      vx: 0,
      vz: 0,
      yaw: storeState.playerHudPos.yaw,
      dodgeTimer: 0,
      dodgeCooldown: 0,
      dodgeDirX: 0,
      dodgeDirZ: 1,
      distanceMoved: 0,
      yOffset: 0,
      vy: 0,
      isGrounded: true,
      landingTimer: 0,
      windDashTimer: 0,
      windDashDirX: 0,
      windDashDirZ: 1,
    };
    hero.group.position.set(motion.x, groundHeightAt(activeZoneId, motion.x, motion.z), motion.z);
    hero.group.rotation.y = motion.yaw;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Input & Combat Action State
    const keysDown = new Set<string>();
    let dodgeJustPressed = false;
    let jumpJustPressed = false;
    let interactJustPressed = false;
    let attackJustPressed = false;
    let queuedSkill: SkillId | null = null;
    let lastFootstepDist = 0;
    let lastSpeedRatio = 0;

    let basicAttackCooldown = 0;
    let comboStep: ComboStep = 1;
    let comboWindowTimer = 0;
    let attackTimer = 0;
    let attackDuration = 0.36;
    let attackHitDone = true;
    let castKind: CastAnimKind = 'none';
    let castTimer = 0;
    let castDuration = 0.3;
    let heroHitTimer = 0;
    let heroHitDirX = 0;
    let heroHitDirZ = 1;
    let heroDeathTimer = 0;
    let playerInvulnTimer = 0;
    let respawnInvulnTimer = 0;
    let waterShieldRemaining = 0;
    let waterShieldWasActive = false;

    // Wind dash continuous sweep tracking
    const windDashHitIds = new Set<string>();
    let windDashSkillMult = 1.6;
    let windTrailAccum = 0;

    // Camera orbit, occlusion fade, juice & hitstop/slow-mo state
    let cameraOrbitYaw = DEFAULT_CAMERA_ORBIT_YAW;
    let rightMouseDragging = false;
    let rightMouseLastX = 0;
    let cameraShakeIntensity = 0;
    let cameraZoomPunch = 0;
    let hitstopTimer = 0;
    let slowMoTimer = 0;
    let currentIsNight = false;

    const triggerCameraShake = (amount: number) => {
      if (useGameStore.getState().uiSettings.cameraShake) {
        cameraShakeIntensity = Math.min(0.85, Math.max(cameraShakeIntensity, amount));
      }
    };

    const triggerImpactJuice = (hitstopSec: number, zoomDelta = 0, slowSec = 0) => {
      if (!useGameStore.getState().uiSettings.screenEffects) return;
      if (hitstopSec > 0) hitstopTimer = Math.max(hitstopTimer, hitstopSec);
      if (slowSec > 0) slowMoTimer = Math.max(slowMoTimer, slowSec);
      if (zoomDelta !== 0) cameraZoomPunch = zoomDelta;
    };

    const skillCooldownTimers: Record<SkillId, number> = {
      fireball: 0,
      water_shield: 0,
      wind_dash: 0,
      chain_lightning: 0,
      crystal_quake: 0,
    };

    let activeGather: {
      nodeId: string;
      elapsed: number;
      duration: number;
      label: string;
    } | null = null;

    const pushDamageNumber = (
      amount: number | string,
      worldX: number,
      worldY: number,
      worldZ: number,
      isCrit: boolean,
      element: ElementType | 'combo',
      isHeal = false
    ) => {
      damageNumbers.push({
        id: ++dmgSeq,
        amount,
        isCrit,
        isHeal,
        element,
        worldX: worldX + (Math.random() - 0.5) * 0.4,
        worldY,
        worldZ: worldZ + (Math.random() - 0.5) * 0.4,
        screenX: 0,
        screenY: 0,
        age: 0,
        duration: element === 'combo' ? 1.25 : 0.9,
      });
      if (damageNumbers.length > 24) damageNumbers.shift();
    };

    const getSkillLevel = (skillId: SkillId): number => {
      const sk = useGameStore.getState().activeProfile?.skills.find((s) => s.id === skillId);
      return sk?.level ?? 1;
    };

    const isMonsterActive = (m: MonsterRuntime): boolean => {
      if (m.state === 'death' || m.state === 'respawn') return false;
      if (m.nightOnly && !currentIsNight) return false;
      return true;
    };

    const findBestTarget = (maxRange = 13): MonsterRuntime | null => {
      const selectedId = useGameStore.getState().selectedTargetId;
      if (selectedId) {
        const sel = monsterRuntimes.find((m) => m.id === selectedId && isMonsterActive(m));
        if (sel && Math.hypot(sel.x - motion.x, sel.z - motion.z) <= maxRange) {
          return sel;
        }
      }
      let best: MonsterRuntime | null = null;
      let bestDist = maxRange;
      for (const m of monsterRuntimes) {
        if (!isMonsterActive(m)) continue;
        const dist = Math.hypot(m.x - motion.x, m.z - motion.z);
        if (dist < bestDist) {
          bestDist = dist;
          best = m;
        }
      }
      if (best) {
        useGameStore.getState().setSelectedTargetId(best.id);
      }
      return best;
    };

    const spawnSpeciesHitVfx = (kind: MonsterKind, x: number, y: number, z: number, isCrit: boolean) => {
      const count = isCrit ? 12 : 7;
      if (kind === 'slime') {
        vfx.emitParticles({ x, y: y + 0.45, z, count, color: 0x4ad8a8, secondaryColor: 0xa6ffde, speedMax: 4.5 });
      } else if (kind === 'starlight_slime') {
        vfx.emitParticles({ x, y: y + 0.55, z, count: count + 3, color: 0x6b62ff, secondaryColor: 0xffe478, speedMax: 5.0 });
      } else if (kind === 'forest_spirit') {
        vfx.emitParticles({ x, y: y + 1.1, z, count, color: 0x5be39d, secondaryColor: 0x8dfae0, gravity: -4 });
      } else if (kind === 'wild_mushroom') {
        vfx.emitParticles({ x, y: y + 0.75, z, count, color: 0xc37eff, secondaryColor: 0xffe69c, gravity: -3 });
      } else {
        vfx.emitParticles({ x, y: y + 1.2, z, count: count + 2, color: 0x62e3ff, secondaryColor: 0xffffff, speedMax: 5.2 });
      }
    };

    const spawnSpeciesDeathVfx = (kind: MonsterKind, x: number, y: number, z: number) => {
      if (kind === 'slime') {
        vfx.spawnImpactBurst(x, y, z, 0x4ad8a8, 1.5, 16);
      } else if (kind === 'starlight_slime') {
        vfx.spawnShockwave(x, y, z, 3.2, 0xffe478, 0.35);
        vfx.spawnImpactBurst(x, y, z, 0xffe478, 1.85, 20);
      } else if (kind === 'forest_spirit') {
        vfx.spawnImpactBurst(x, y, z, 0x62e6a5, 1.7, 16);
      } else if (kind === 'wild_mushroom') {
        vfx.spawnImpactBurst(x, y, z, 0xc37eff, 1.7, 16);
      } else if (kind === 'crystal_golem') {
        vfx.spawnImpactBurst(x, y, z, 0x62e3ff, 2.1, 20);
      } else {
        // Boss Crystal Guardian defeat burst + shockwaves + dramatic slow-mo!
        vfx.spawnShockwave(x, y, z, 8.2, 0xff5ca8, 0.75);
        vfx.spawnShockwave(x, y + 0.15, z, 5.4, 0x72e6ff, 0.55);
        vfx.spawnImpactBurst(x, y + 0.8, z, 0xff70a6, 3.2, 30);
        triggerCameraShake(0.65);
        triggerImpactJuice(0.08, -0.22, 0.34);
      }
      soundEngine.playMonsterDeath(kind === 'crystal_guardian');
    };

    const spawnGroundOrb = (
      kind: 'crystal_shield' | 'mana_shard',
      amount: number,
      x: number,
      z: number
    ) => {
      const ang = Math.random() * Math.PI * 2;
      const dist = 0.85 + Math.random() * 0.75;
      const ox = x + Math.cos(ang) * dist;
      const oz = z + Math.sin(ang) * dist;
      const oy = groundHeightAt(activeZoneId, ox, oz) + 0.48;
      const mesh = vfx.createGroundOrbMesh(kind);
      mesh.position.set(ox, oy, oz);
      activeGroundOrbs.push({
        id: ++groundOrbSeq,
        kind,
        amount,
        x: ox,
        y: oy,
        z: oz,
        age: 0,
        mesh,
      });
    };

    const rollDropsWithBonus = (kind: MonsterKind, dropRateBonus: number) => {
      const drops = rollMonsterDrops(kind);
      if (dropRateBonus > 0 && drops.length > 0 && Math.random() < dropRateBonus) {
        if (drops[0].itemId !== 'ancient_core') {
          drops[0].quantity += 1;
        }
      }
      return drops;
    };

    const applyHitToMonster = (
      monster: MonsterRuntime,
      multiplier: number,
      element: ElementType,
      knockbackDist = 0.45,
      hitComboStep: ComboStep = 1
    ) => {
      if (!isMonsterActive(monster)) return;
      const st = useGameStore.getState();
      const profile = st.activeProfile;
      if (!profile) return;

      st.recordCombatDiscovery({ monsterKind: monster.kind });
      const arch = MONSTER_ARCHETYPES[monster.kind];
      const effStats = recalculateStats(profile);
      const effectiveDef =
        monster.armorBreakTimer > 0 ? Math.round(arch.def * 0.65) : arch.def;
      const dmg = calculateDamage({
        atk: effStats.atk,
        targetDef: effectiveDef,
        skillMultiplier: multiplier,
        critRate: effStats.critRate,
        critDamage: effStats.critDamage,
      });

      monster.hp = Math.max(0, monster.hp - dmg.amount);
      monsterHitFlash.set(monster.id, 1.0);
      const dxHit = monster.x - motion.x;
      const dzHit = monster.z - motion.z;
      const dHit = Math.hypot(dxHit, dzHit) || 1;
      monster.hitDirX = dxHit / dHit;
      monster.hitDirZ = dzHit / dHit;

      const my = groundHeightAt(activeZoneId, monster.x, monster.z);
      pushDamageNumber(dmg.amount, monster.x, my + (arch.isBoss ? 2.8 : 1.5), monster.z, dmg.isCrit, element);
      soundEngine.playHitEnemy(dmg.isCrit, hitComboStep);
      spawnSpeciesHitVfx(monster.kind, monster.x, my, monster.z, dmg.isCrit);

      if (dmg.isCrit || hitComboStep === 3) {
        triggerCameraShake(hitComboStep === 3 ? 0.24 : 0.16);
        if (dmg.isCrit) triggerImpactJuice(0.03, 0, 0);
      }

      // Apply knockback away from player
      if (knockbackDist > 0 && !arch.isBoss) {
        const resolved = resolveCircleCollisions(
          monster.x + (dxHit / dHit) * knockbackDist,
          monster.z + (dzHit / dHit) * knockbackDist,
          arch.bodyRadius,
          builtZone.colliders,
          builtZone.radius
        );
        monster.x = resolved.x;
        monster.z = resolved.z;
      }

      // Elemental priming & Combo resolution
      if (element !== 'physical' && monster.hp > 0) {
        const combo = resolveElementalCombo(monster.elementPrime, element);
        if (combo) {
          monster.elementPrime = null;
          monster.primeTimer = 0;
          st.recordCombatDiscovery({ comboId: combo });
          const comboName = COMBO_DEFINITIONS[combo].name;
          soundEngine.playElementalCombo(combo);
          pushDamageNumber(comboName, monster.x, my + 2.35, monster.z, true, 'combo');
          triggerCameraShake(0.38);
          triggerImpactJuice(0.05, -0.1, 0.16);

          if (combo === 'fire_tornado') {
            vfx.spawnFireTornado(monster.x, my, monster.z);
            activeTornadoes.push({
              x: monster.x,
              z: monster.z,
              age: 0,
              maxAge: 3.0,
              tickAccum: 0.25,
              skillLevel: Math.max(getSkillLevel('fireball'), getSkillLevel('wind_dash')),
            });
          } else if (combo === 'ice_storm') {
            vfx.spawnIceStorm(monster.x, my, monster.z);
            for (const other of monsterRuntimes) {
              if (!isMonsterActive(other)) continue;
              if (Math.hypot(other.x - monster.x, other.z - monster.z) <= 4.2) {
                other.slowTimer = 4.0;
                const iceDmg = calculateDamage({
                  atk: effStats.atk,
                  targetDef: MONSTER_ARCHETYPES[other.kind].def,
                  skillMultiplier: 1.55,
                  critRate: effStats.critRate,
                  critDamage: effStats.critDamage,
                });
                other.hp = Math.max(0, other.hp - iceDmg.amount);
                monsterHitFlash.set(other.id, 1.0);
                pushDamageNumber(
                  iceDmg.amount,
                  other.x,
                  groundHeightAt(activeZoneId, other.x, other.z) + 1.8,
                  other.z,
                  iceDmg.isCrit,
                  'water'
                );
              }
            }
          } else if (combo === 'steam_explosion') {
            vfx.spawnSteamExplosion(monster.x, my, monster.z);
            for (const other of monsterRuntimes) {
              if (!isMonsterActive(other)) continue;
              if (Math.hypot(other.x - monster.x, other.z - monster.z) <= 4.2) {
                const steamDmg = calculateDamage({
                  atk: effStats.atk,
                  targetDef: MONSTER_ARCHETYPES[other.kind].def,
                  skillMultiplier: 2.15,
                  critRate: effStats.critRate + 0.15,
                  critDamage: effStats.critDamage,
                });
                other.hp = Math.max(0, other.hp - steamDmg.amount);
                monsterHitFlash.set(other.id, 1.0);
                pushDamageNumber(
                  steamDmg.amount,
                  other.x,
                  groundHeightAt(activeZoneId, other.x, other.z) + 1.9,
                  other.z,
                  steamDmg.isCrit,
                  'fire'
                );
              }
            }
          } else if (combo === 'electro_charged') {
            vfx.spawnElectroCharged(monster.x, my, monster.z);
            for (const other of monsterRuntimes) {
              if (!isMonsterActive(other)) continue;
              if (Math.hypot(other.x - monster.x, other.z - monster.z) <= 4.8) {
                if (!MONSTER_ARCHETYPES[other.kind].isBoss) {
                  other.hitStunTimer = Math.max(other.hitStunTimer, 0.45);
                }
                const shockDmg = calculateDamage({
                  atk: effStats.atk,
                  targetDef: MONSTER_ARCHETYPES[other.kind].def,
                  skillMultiplier: 1.25,
                  critRate: effStats.critRate,
                  critDamage: effStats.critDamage,
                });
                other.hp = Math.max(0, other.hp - shockDmg.amount);
                monsterHitFlash.set(other.id, 1.0);
                pushDamageNumber(
                  shockDmg.amount,
                  other.x,
                  groundHeightAt(activeZoneId, other.x, other.z) + 1.8,
                  other.z,
                  shockDmg.isCrit,
                  'lightning'
                );
              }
            }
          } else if (combo === 'overload') {
            vfx.spawnOverloadBlast(monster.x, my, monster.z);
            for (const other of monsterRuntimes) {
              if (!isMonsterActive(other)) continue;
              if (Math.hypot(other.x - monster.x, other.z - monster.z) <= 4.3) {
                other.armorBreakTimer = 6.0;
                const ovDmg = calculateDamage({
                  atk: effStats.atk,
                  targetDef: Math.round(MONSTER_ARCHETYPES[other.kind].def * 0.65),
                  skillMultiplier: 1.95,
                  critRate: effStats.critRate + 0.1,
                  critDamage: effStats.critDamage,
                });
                other.hp = Math.max(0, other.hp - ovDmg.amount);
                monsterHitFlash.set(other.id, 1.0);
                if (!MONSTER_ARCHETYPES[other.kind].isBoss) {
                  const kx = other.x - monster.x;
                  const kz = other.z - monster.z;
                  const kd = Math.hypot(kx, kz) || 1;
                  const resolved = resolveCircleCollisions(
                    other.x + (kx / kd) * 1.1,
                    other.z + (kz / kd) * 1.1,
                    MONSTER_ARCHETYPES[other.kind].bodyRadius,
                    builtZone.colliders,
                    builtZone.radius
                  );
                  other.x = resolved.x;
                  other.z = resolved.z;
                }
                pushDamageNumber(
                  ovDmg.amount,
                  other.x,
                  groundHeightAt(activeZoneId, other.x, other.z) + 1.9,
                  other.z,
                  ovDmg.isCrit,
                  'fire'
                );
              }
            }
          } else if (combo === 'crystallize') {
            vfx.spawnImpactBurst(monster.x, my + 0.6, monster.z, 0xf5c85b, 2.0, 16);
            spawnGroundOrb('crystal_shield', 25, monster.x, monster.z);
          }
        } else {
          monster.elementPrime = element;
          monster.primeTimer = 5.5;
          if (element === 'fire') {
            monster.burnTimer = 3.0;
          }
        }
      }

      // Check defeat
      for (const m of monsterRuntimes) {
        if (m.hp <= 0 && m.state !== 'death' && m.state !== 'respawn') {
          m.state = 'death';
          m.deathTimer = 0.85;
          const mArch = MONSTER_ARCHETYPES[m.kind];
          spawnSpeciesDeathVfx(m.kind, m.x, groundHeightAt(activeZoneId, m.x, m.z), m.z);
          const drops = rollDropsWithBonus(m.kind, effStats.dropRateBonus);
          st.recordMonsterDefeat(m.kind, mArch.expReward, mArch.goldReward, drops);
          if (st.selectedTargetId === m.id) {
            st.setSelectedTargetId(null);
          }
        } else if (m.id === monster.id && m.hp > 0 && m.state !== 'attack' && !arch.isBoss) {
          m.state = 'hit';
          m.hitStunTimer = 0.18;
        }
      }
    };

    const executeComboHitFrame = (step: ComboStep) => {
      const profile = COMBO_STEP_PROFILES[step];
      const py = groundHeightAt(activeZoneId, motion.x, motion.z);
      vfx.spawnSlashArc(motion.x, py, motion.z, motion.yaw, profile.slashColor, {
        scale: step === 3 ? 1.32 : 1.05,
        tilt: profile.slashTilt,
        dir: profile.slashDir,
        sparkCount: step === 3 ? 12 : 7,
      });

      const fx = Math.sin(motion.yaw);
      const fz = Math.cos(motion.yaw);
      let hitAny = false;
      for (const m of monsterRuntimes) {
        if (!isMonsterActive(m)) continue;
        const dx = m.x - motion.x;
        const dz = m.z - motion.z;
        const dist = Math.hypot(dx, dz);
        const reach = 2.95 + profile.reachBonus + MONSTER_ARCHETYPES[m.kind].bodyRadius;
        if (dist <= reach) {
          const dot = dist > 0.01 ? (dx / dist) * fx + (dz / dist) * fz : 1;
          if (dot > -0.2 || dist < 2.0) {
            hitAny = true;
            applyHitToMonster(m, profile.damageMultiplier, 'physical', profile.knockback, step);
          }
        }
      }
      if (hitAny && step === 3) {
        triggerImpactJuice(0.04, -0.05, 0);
      }
    };

    const performBasicAttack = () => {
      if (basicAttackCooldown > 0) return;
      const profile = useGameStore.getState().activeProfile;
      if (!profile) return;

      const target = findBestTarget(4.5);
      if (target) {
        motion.yaw = Math.atan2(target.x - motion.x, target.z - motion.z);
      }

      comboStep = computeNextComboStep(comboStep, comboWindowTimer);
      const stepProfile = COMBO_STEP_PROFILES[comboStep];
      const effAtkStats = recalculateStats(profile);
      const atkSpeed = Math.max(0.6, effAtkStats.attackSpeed || 1);

      attackDuration = stepProfile.duration / atkSpeed;
      attackTimer = attackDuration;
      attackHitDone = false;
      basicAttackCooldown = (comboStep === 3 ? 0.5 : 0.34) / atkSpeed;
      comboWindowTimer = 0.95;

      soundEngine.playAttackSwing(comboStep);
    };

    const triggerSkill = (skillId: SkillId) => {
      const st = useGameStore.getState();
      if (st.screenState !== 'playing' || st.activeModal !== 'none' || st.activeDialogue) return;
      const skillMeta = st.activeProfile?.skills.find((s) => s.id === skillId);
      if (!skillMeta || !skillMeta.unlocked) {
        st.showToast('Kỹ năng này chưa được mở khóa.', 'warning');
        return;
      }
      if (skillCooldownTimers[skillId] > 0) return;

      const def = SKILL_DEFINITIONS[skillId];
      if (!st.spendPlayerMana(def.manaCost)) return;

      const lvl = getSkillLevel(skillId);
      const mult = getSkillMultiplier(skillId, lvl);
      skillCooldownTimers[skillId] = def.cooldown;
      const py = groundHeightAt(activeZoneId, motion.x, motion.z);

      if (skillId === 'fireball') {
        soundEngine.playFireball();
        const target = findBestTarget(14);
        if (target) {
          motion.yaw = Math.atan2(target.x - motion.x, target.z - motion.z);
        }
        const dirX = Math.sin(motion.yaw);
        const dirZ = Math.cos(motion.yaw);
        castKind = 'fireball';
        castDuration = 0.28;
        castTimer = 0.28;

        // Palm charge sparks
        vfx.emitParticles({
          x: motion.x + dirX * 0.55,
          y: py + 1.05,
          z: motion.z + dirZ * 0.55,
          count: 10,
          color: 0xff7b29,
          secondaryColor: 0xffe066,
          speedMin: 0.8,
          speedMax: 2.5,
          gravity: -1.5,
        });

        const fbMesh = vfx.createFireballMesh();
        fbMesh.position.set(motion.x + dirX * 0.75, py + 1.0, motion.z + dirZ * 0.75);
        activeFireballs.push({
          mesh: fbMesh,
          x: motion.x + dirX * 0.75,
          y: py + 1.0,
          z: motion.z + dirZ * 0.75,
          vx: dirX * 15.5,
          vz: dirZ * 15.5,
          age: 0,
          maxAge: 1.05,
          trailAccum: 0,
          targetId: target?.id ?? null,
        });
      } else if (skillId === 'water_shield') {
        soundEngine.playWaterShield();
        castKind = 'water';
        castDuration = 0.34;
        castTimer = 0.34;
        waterShieldRemaining = 5.0;
        waterShieldWasActive = true;
        waterShieldRig.triggerAbsorbRipple();
        vfx.spawnShockwave(motion.x, py, motion.z, 3.8, 0x5ee0ff);
        vfx.emitParticles({
          x: motion.x,
          y: py + 0.85,
          z: motion.z,
          count: 14,
          color: 0x62dcff,
          secondaryColor: 0xffffff,
          speedMin: 2.0,
          speedMax: 4.5,
          swirlSpeed: 6,
        });
        for (const m of monsterRuntimes) {
          if (!isMonsterActive(m)) continue;
          if (Math.hypot(m.x - motion.x, m.z - motion.z) <= 4.1) {
            applyHitToMonster(m, mult, 'water', 0.65);
          }
        }
        // Water Shield also waters Mira's garden plots if cast nearby!
        const wateredPlots = st.waterNearbyFarmPlots(motion.x, motion.z);
        if (wateredPlots > 0) {
          builtZone.syncFarmPlotsVisual(useGameStore.getState().activeProfile?.worldProgress.farmPlots ?? []);
        }
      } else if (skillId === 'wind_dash') {
        soundEngine.playWindDash();
        const target = findBestTarget(9);
        if (target && Math.hypot(target.x - motion.x, target.z - motion.z) > 1.5) {
          motion.yaw = Math.atan2(target.x - motion.x, target.z - motion.z);
        }
        const dirX = Math.sin(motion.yaw);
        const dirZ = Math.cos(motion.yaw);
        castKind = 'wind';
        castDuration = 0.25;
        castTimer = 0.25;
        playerInvulnTimer = Math.max(playerInvulnTimer, 0.58);
        windDashHitIds.clear();
        windDashSkillMult = mult;
        windTrailAccum = 0.06;
        startWindDash(motion, dirX, dirZ, 0.25);
        vfx.spawnWindTrail(motion.x, py, motion.z, motion.yaw);
        triggerCameraShake(0.14);
      } else if (skillId === 'chain_lightning') {
        soundEngine.playLightningCast();
        castKind = 'lightning';
        castDuration = 0.28;
        castTimer = 0.28;
        const chained: MonsterRuntime[] = [];
        const first = findBestTarget(11.5);
        if (first) {
          motion.yaw = Math.atan2(first.x - motion.x, first.z - motion.z);
          chained.push(first);
          let anchor = first;
          for (let hop = 0; hop < 2; hop++) {
            let nextBest: MonsterRuntime | null = null;
            let bestHopDist = 7.5;
            for (const cand of monsterRuntimes) {
              if (!isMonsterActive(cand) || chained.some((c) => c.id === cand.id)) continue;
              const dHop = Math.hypot(cand.x - anchor.x, cand.z - anchor.z);
              if (dHop < bestHopDist) {
                bestHopDist = dHop;
                nextBest = cand;
              }
            }
            if (!nextBest) break;
            chained.push(nextBest);
            anchor = nextBest;
          }
        }
        const pts: THREE.Vector3[] = [new THREE.Vector3(motion.x, py + 1.15, motion.z)];
        if (chained.length > 0) {
          for (const tgt of chained) {
            pts.push(new THREE.Vector3(tgt.x, groundHeightAt(activeZoneId, tgt.x, tgt.z) + 0.9, tgt.z));
          }
          vfx.spawnLightningChain(pts);
          triggerCameraShake(0.22);
          chained.forEach((tgt, idx) => {
            applyHitToMonster(tgt, mult * (idx === 0 ? 1 : 0.85), 'lightning', 0.35);
          });
        } else {
          const fx = Math.sin(motion.yaw);
          const fz = Math.cos(motion.yaw);
          pts.push(
            new THREE.Vector3(
              motion.x + fx * 6.0,
              groundHeightAt(activeZoneId, motion.x + fx * 6.0, motion.z + fz * 6.0) + 0.7,
              motion.z + fz * 6.0
            )
          );
          vfx.spawnLightningChain(pts);
        }
      } else if (skillId === 'crystal_quake') {
        soundEngine.playEarthQuake();
        castKind = 'earth';
        castDuration = 0.34;
        castTimer = 0.34;
        vfx.spawnCrystalQuake(motion.x, py, motion.z);
        triggerCameraShake(0.32);
        for (const m of monsterRuntimes) {
          if (!isMonsterActive(m)) continue;
          if (Math.hypot(m.x - motion.x, m.z - motion.z) <= 4.6) {
            applyHitToMonster(m, mult, 'earth', 0.55);
            if (!MONSTER_ARCHETYPES[m.kind].isBoss && m.hp > 0) {
              m.hitStunTimer = Math.max(m.hitStunTimer, 0.55);
            }
          }
        }
      }
    };

    const triggerInteraction = () => {
      const st = useGameStore.getState();
      if (st.screenState !== 'playing' || st.defeatCountdown !== null) return;
      if (st.activeDialogue) {
        st.advanceDialogue();
        return;
      }
      if (st.activeModal !== 'none') return;
      const prompt = st.activePrompt;
      if (!prompt) return;

      if (prompt.kind === 'portal' && prompt.targetZone) {
        activeGather = null;
        st.setCurrentZone(prompt.targetZone, prompt.spawnX ?? 0, prompt.spawnZ ?? 0, 0);
      } else if ((prompt.kind === 'npc' || prompt.kind === 'landmark') && prompt.npcId) {
        activeGather = null;
        motion.yaw = Math.atan2(prompt.worldX - motion.x, prompt.worldZ - motion.z);
        const targetNpc = builtZone.npcs.find((n) => n.id === prompt.npcId);
        if (targetNpc) {
          targetNpc.facingOverrideYaw = Math.atan2(
            motion.x - targetNpc.model.group.position.x,
            motion.z - targetNpc.model.group.position.z
          );
        }
        st.openDialogue(prompt.npcId);
      } else if (prompt.kind === 'crafting') {
        activeGather = null;
        soundEngine.playInteract();
        st.setActiveModal('crafting');
      } else if (prompt.kind === 'shop') {
        activeGather = null;
        soundEngine.playInteract();
        st.setActiveModal('shop');
      } else if (prompt.kind === 'inn') {
        activeGather = null;
        soundEngine.playInteract();
        st.setActiveModal('inn');
      } else if (prompt.kind === 'codex') {
        activeGather = null;
        soundEngine.playInteract();
        st.setActiveModal('codex');
      } else if (prompt.kind === 'fishing') {
        activeGather = null;
        st.openFishingPier(activeZoneId);
      } else if (prompt.kind === 'farm_plot' && prompt.plotId) {
        activeGather = null;
        st.openFarmPlot(prompt.plotId);
      } else if (prompt.kind === 'ancient_tree') {
        activeGather = null;
        motion.yaw = Math.atan2(prompt.worldX - motion.x, prompt.worldZ - motion.z);
        soundEngine.playInteract();
        st.setActiveModal('ancient_tree');
      } else if (prompt.kind === 'chest' && prompt.chestId) {
        activeGather = null;
        if (prompt.chestId === 'forest_secret_chest') {
          st.openChest(prompt.chestId, 45, 2, makeItem('whisper_blossom', 1));
        } else {
          st.openChest(prompt.chestId, 75, 4, makeItem('prism_shard', 1));
        }
        builtZone.markChestOpened(prompt.chestId);
      } else if (prompt.kind === 'resource' && prompt.resourceNodeId) {
        const node = builtZone.resourceNodes.find((n) => n.id === prompt.resourceNodeId);
        if (node && (!node.nightOnly || currentIsNight) && node.remaining > 0 && !activeGather) {
          soundEngine.playInteract();
          motion.yaw = Math.atan2(node.x - motion.x, node.z - motion.z);
          activeGather = {
            nodeId: node.id,
            elapsed: 0,
            duration: node.gatherDuration,
            label: node.label,
          };
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const st = useGameStore.getState();
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (
          st.screenState !== 'title' ||
          (e.code === 'Escape' && st.activeModal !== 'none')
        ) {
          e.preventDefault();
          st.togglePause();
        }
        return;
      }
      if (e.code === 'KeyM') {
        st.toggleMute();
        return;
      }
      if (
        e.code === 'KeyI' &&
        st.screenState !== 'title' &&
        !st.activeDialogue &&
        (st.activeModal === 'none' || st.activeModal === 'inventory')
      ) {
        st.setActiveModal(st.activeModal === 'inventory' ? 'none' : 'inventory');
        return;
      }

      if (!e.repeat) {
        soundEngine.unlock();
        if (e.code === 'Space' && st.screenState === 'playing' && !st.activeDialogue) {
          e.preventDefault();
          dodgeJustPressed = true;
        }
        if (e.code === 'KeyF' && st.screenState === 'playing' && !st.activeDialogue) {
          jumpJustPressed = true;
        }
        if (e.code === 'KeyE') {
          interactJustPressed = true;
        }
        if (e.code === 'KeyR' && st.screenState === 'playing' && !st.activeDialogue) {
          cameraOrbitYaw = DEFAULT_CAMERA_ORBIT_YAW;
        }
        if (e.code === 'KeyJ' && st.screenState === 'playing' && !st.activeDialogue) {
          attackJustPressed = true;
        }
        if (st.screenState === 'playing' && st.activeModal === 'none' && !st.activeDialogue) {
          const loadout = st.activeProfile?.equippedSkills ?? ['fireball', 'water_shield', 'wind_dash'];
          if (e.code === 'Digit1') queuedSkill = loadout[0];
          if (e.code === 'Digit2') queuedSkill = loadout[1];
          if (e.code === 'Digit3') queuedSkill = loadout[2];
        }
        if (e.code === 'Tab' && st.screenState === 'playing') {
          e.preventDefault();
          const alive = monsterRuntimes.filter((m) => isMonsterActive(m));
          if (alive.length > 0) {
            const curIdx = alive.findIndex((m) => m.id === st.selectedTargetId);
            const next = alive[(curIdx + 1) % alive.length];
            st.setSelectedTargetId(next.id);
          }
        }
      }
      keysDown.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
    };

    const onCanvasPointerDown = (e: PointerEvent) => {
      if (e.button === 2) {
        rightMouseDragging = true;
        rightMouseLastX = e.clientX;
        return;
      }
      if (e.button !== 0) return;
      const st = useGameStore.getState();
      if (st.screenState !== 'playing' || st.activeModal !== 'none' || st.activeDialogue || st.defeatCountdown !== null) {
        return;
      }
      soundEngine.unlock();

      // Raycast click against enemies to select target, then attack!
      const rect = renderer.domElement.getBoundingClientRect();
      const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      let clickedEnemyId: string | null = null;
      let bestScreenDist = 64;
      for (const m of monsterRuntimes) {
        if (!isMonsterActive(m)) continue;
        const proj = projectWorldToScreen(
          m.x,
          groundHeightAt(activeZoneId, m.x, m.z) + 0.9,
          m.z,
          camera,
          rect.width,
          rect.height,
          _projVec
        );
        if (!proj.visible) continue;
        const px = ((ndcX + 1) * 0.5) * rect.width;
        const py = ((-ndcY + 1) * 0.5) * rect.height;
        const dScreen = Math.hypot(proj.x - px, proj.y - py);
        if (dScreen < bestScreenDist) {
          bestScreenDist = dScreen;
          clickedEnemyId = m.id;
        }
      }
      if (clickedEnemyId) {
        st.setSelectedTargetId(clickedEnemyId);
      }
      attackJustPressed = true;
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      if (!rightMouseDragging) return;
      const dx = e.clientX - rightMouseLastX;
      rightMouseLastX = e.clientX;
      cameraOrbitYaw -= dx * 0.007;
    };

    const onWindowPointerUp = (e: PointerEvent) => {
      if (e.button === 2) {
        rightMouseDragging = false;
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const clearInputs = () => {
      keysDown.clear();
      rightMouseDragging = false;
      dodgeJustPressed = false;
      jumpJustPressed = false;
      interactJustPressed = false;
      attackJustPressed = false;
      queuedSkill = null;
      mobileControlRef.moveX = 0;
      mobileControlRef.moveZ = 0;
      mobileControlRef.sprint = false;
      mobileControlRef.jumpQueued = false;
    };

    const onWheel = (e: WheelEvent) => {
      const st = useGameStore.getState();
      if (st.screenState !== 'playing' || st.activeModal !== 'none') return;
      const delta = e.deltaY > 0 ? 0.08 : -0.08;
      const nextZoom = Math.max(0.65, Math.min(1.5, st.uiSettings.cameraZoom + delta));
      st.updateUISettings({ cameraZoom: Number(nextZoom.toFixed(2)) });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearInputs();
    });
    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0 || (w === lastCanvasW && h === lastCanvasH)) return;
      lastCanvasW = w;
      lastCanvasH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    let lastQuality = useGameStore.getState().uiSettings.quality;
    let lastVfxQuality = useGameStore.getState().uiSettings.vfxQuality;
    let lastProfileId = useGameStore.getState().activeProfile?.profileId ?? null;
    let lastCharacterName = useGameStore.getState().activeProfile?.characterName ?? 'Lữ Khách';
    let prevZoneCheck: ZoneId = activeZoneId;
    let prevTreeRestored = useGameStore.getState().activeProfile?.worldProgress.ancientTreeRestored ?? false;
    let prevRespawnNonce = useGameStore.getState().zoneRespawnNonce;
    let prevTimeJumpNonce = useGameStore.getState().timeJumpNonce;
    let wasUiBlocking = false;
    let latestAutoStatus: string | null = null;
    let lowFpsAccum = 0;
    let autoDownscaledDpr = false;

    const rebuildZoneIfNeeded = (nextZone: ZoneId, forceResetPos = false) => {
      builtZone.dispose();
      scene.remove(builtZone.group);
      activeZoneId = nextZone;
      activeGather = null;
      const st = useGameStore.getState();
      const prof = st.activeProfile;
      builtZone = buildZoneScene(
        activeZoneId,
        texturePack,
        prof?.worldProgress.openedChests ?? [],
        prof?.worldProgress.ancientTreeRestored ?? false,
        prof?.worldProgress.resourceNodes ?? {},
        prof?.worldProgress.bossDefeated ?? false,
        isSoftwareGl,
        prof?.worldProgress.farmPlots ?? [],
        prof?.characterName ?? 'Lữ Khách'
      );
      scene.add(builtZone.group);
      spawnMonstersForZone(activeZoneId, prof?.worldProgress.bossDefeated ?? false);
      st.setMinimapLandmarks(builtZone.minimapLandmarks);

      if (forceResetPos) {
        motion.x = st.playerHudPos.x;
        motion.z = st.playerHudPos.z;
        motion.yaw = st.playerHudPos.yaw;
        motion.vx = 0;
        motion.vz = 0;
        motion.yOffset = 0;
        motion.vy = 0;
        motion.isGrounded = true;
        motion.landingTimer = 0;
        motion.windDashTimer = 0;
        motion.dodgeTimer = 0;
        heroHitTimer = 0;
        heroDeathTimer = 0;
        castTimer = 0;
        castKind = 'none';
        attackTimer = 0;
      }
      hero.group.position.set(motion.x, groundHeightAt(activeZoneId, motion.x, motion.z), motion.z);
      hero.group.rotation.y = motion.yaw;
      if (forceResetPos && st.screenState !== 'title') {
        const zoom = Math.max(0.58, st.uiSettings.cameraZoom);
        const clampBound = builtZone.radius * 0.72;
        const clampedX = Math.max(-clampBound, Math.min(clampBound, motion.x));
        const clampedZ = Math.max(-clampBound, Math.min(clampBound, motion.z));
        const py = groundHeightAt(activeZoneId, motion.x, motion.z);
        const orbitDist = DEFAULT_CAMERA_ORBIT_DIST * zoom;
        _camTarget.set(clampedX, py + 1.15, clampedZ);
        camera.position.set(
          clampedX + Math.sin(cameraOrbitYaw) * orbitDist,
          py + 13.8 * zoom,
          clampedZ + Math.cos(cameraOrbitYaw) * orbitDist
        );
        camera.lookAt(_camTarget);
      }
      renderer.render(scene, camera);
      renderer.domElement.dataset.renderedZone = activeZoneId;
    };

    let frameId = 0;
    let disposed = false;
    let lastTimeMs = performance.now();
    let elapsedTotal = 0;
    let hudSyncTimer = 0;
    let autosaveTimer = 0;
    let regenTimer = 0;
    let resourceRespawnTimer = 0;
    let worldTickTimer = 0;
    let simTimeOfDay = useGameStore.getState().timeOfDay;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 4);
        }
      };
      frameId = window.setTimeout(poll, 4);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastTimeMs) / 1000;
      lastTimeMs = now;
      const dt = Math.min(Math.max(rawDt, 0.001), isSoftwareGl ? 0.45 : 0.05);

      const st = useGameStore.getState();

      if (st.uiSettings.quality !== lastQuality) {
        lastQuality = st.uiSettings.quality;
        autoDownscaledDpr = false;
        lowFpsAccum = 0;
        applyQuality(lastQuality);
      }
      // Rolling 5s low-FPS adaptive pixelRatio reduction
      if (
        !isSoftwareGl &&
        !autoDownscaledDpr &&
        st.screenState === 'playing' &&
        document.visibilityState === 'visible'
      ) {
        if (rawDt > 1 / 30 && rawDt < 0.5) {
          lowFpsAccum += rawDt;
          if (lowFpsAccum >= 5.0) {
            const curPr = renderer.getPixelRatio();
            if (curPr > 1.0) {
              renderer.setPixelRatio(Math.max(1.0, curPr - 0.5));
            }
            autoDownscaledDpr = true;
            lowFpsAccum = 0;
          }
        } else {
          lowFpsAccum = Math.max(0, lowFpsAccum - dt * 0.5);
        }
      }
      if (st.uiSettings.vfxQuality !== lastVfxQuality) {
        lastVfxQuality = st.uiSettings.vfxQuality;
        vfx.setQuality(lastVfxQuality);
      }

      // Hitstop & subtle slow-mo time dilation for weighty impacts
      let simDt = dt;
      if (hitstopTimer > 0) {
        hitstopTimer = Math.max(0, hitstopTimer - dt);
        simDt = dt * 0.12;
      } else if (slowMoTimer > 0) {
        slowMoTimer = Math.max(0, slowMoTimer - dt);
        simDt = dt * 0.36;
      }
      elapsedTotal += simDt;

      const currentProfileId = st.activeProfile?.profileId ?? null;
      const currentCharName = st.activeProfile?.characterName ?? 'Lữ Khách';
      const treeRestoredNow = st.activeProfile?.worldProgress.ancientTreeRestored ?? false;
      const respawnNonceNow = st.zoneRespawnNonce;
      if (
        currentProfileId !== lastProfileId ||
        currentCharName !== lastCharacterName ||
        st.currentZone !== prevZoneCheck ||
        treeRestoredNow !== prevTreeRestored ||
        respawnNonceNow !== prevRespawnNonce
      ) {
        lastProfileId = currentProfileId;
        lastCharacterName = currentCharName;
        prevZoneCheck = st.currentZone;
        prevTreeRestored = treeRestoredNow;
        prevRespawnNonce = respawnNonceNow;
        motion.x = st.playerHudPos.x;
        motion.z = st.playerHudPos.z;
        motion.yaw = st.playerHudPos.yaw;
        rebuildZoneIfNeeded(st.currentZone, true);
      }

      const openedSet = st.activeProfile?.worldProgress.openedChests ?? [];
      for (const ch of builtZone.chests) {
        if (openedSet.includes(ch.chestId) && !ch.opened) {
          builtZone.markChestOpened(ch.chestId);
        }
      }

      if (st.timeJumpNonce !== prevTimeJumpNonce) {
        prevTimeJumpNonce = st.timeJumpNonce;
        simTimeOfDay = st.timeOfDay;
      } else if (st.screenState !== 'paused') {
        simTimeOfDay = (simTimeOfDay + dt * 0.0042) % 1;
      }

      const uiBlockingNow =
        st.screenState !== 'playing' || st.activeModal !== 'none' || Boolean(st.activeDialogue);
      if (uiBlockingNow && !wasUiBlocking) {
        clearInputs();
      }
      wasUiBlocking = uiBlockingNow;

      // Atmosphere & Day/Night Lighting
      let nightFactor = 0;
      if (activeZoneId === 'cave') {
        scene.background = _caveSky;
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(_caveSky);
          scene.fog.density = 0.0135;
        }
        keyLight.color.setHex(0x9be2ff);
        keyLight.intensity = 1.22;
        hemiLight.color.setHex(0x7ac8f5);
        hemiLight.groundColor.setHex(0x2e415c);
        hemiLight.intensity = 0.94;
        rimLight.color.setHex(0x96d9ff);
        rimLight.intensity = 0.56;
        nightFactor = 1.0;
      } else {
        rimLight.color.setHex(0x88c7f5);
        rimLight.intensity = 0.42;
        const sunAngle = (simTimeOfDay - 0.25) * Math.PI * 2;
        const sunElev = Math.sin(sunAngle);
        nightFactor = Math.max(0, Math.min(1, (-sunElev + 0.15) * 1.4));

        if (sunElev > 0.25) {
          _skyColor.copy(_daySky);
          keyLight.color.copy(_sunWarm);
          keyLight.intensity = 1.28;
          hemiLight.intensity = 0.58;
        } else if (sunElev > -0.15) {
          const t = (0.25 - sunElev) / 0.4;
          _skyColor.copy(_daySky).lerp(_sunsetSky, t);
          keyLight.color.copy(_sunWarm).lerp(_sunSunset, t);
          keyLight.intensity = 1.28 - t * 0.35;
          hemiLight.intensity = 0.58 - t * 0.14;
        } else {
          const t = Math.min(1, (-0.15 - sunElev) / 0.45);
          _skyColor.copy(_sunsetSky).lerp(_nightSky, t);
          keyLight.color.copy(_sunSunset).lerp(_sunNight, t);
          keyLight.intensity = 0.93 - t * 0.42;
          hemiLight.intensity = 0.44 - t * 0.12;
        }

        scene.background = _skyColor;
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(_skyColor);
          scene.fog.density = activeZoneId === 'forest' ? 0.013 : 0.01;
        }
      }

      currentIsNight = activeZoneId !== 'cave' && nightFactor > 0.35;

      // Active Playing Loop: Movement, Gathering, Combat, AI, Skills, VFX
      if (st.screenState === 'playing' && st.activeModal === 'none' && !st.activeDialogue) {
        // Fair 2s Defeat Respawn Sequence -> 3s Invulnerability on Fountain Arrival
        if (st.defeatCountdown !== null) {
          heroDeathTimer += dt;
          const finishedRespawn = st.tickDefeatRespawn(dt);
          if (finishedRespawn) {
            heroDeathTimer = 0;
            respawnInvulnTimer = 3.0;
            playerInvulnTimer = 3.0;
          }
        }

        // Camera Keyboard Orbit (Z left, C right)
        if (keysDown.has('KeyZ')) {
          cameraOrbitYaw -= 1.85 * dt;
        }
        if (keysDown.has('KeyC')) {
          cameraOrbitYaw += 1.85 * dt;
        }

        // Cooldown & combat state ticks
        basicAttackCooldown = Math.max(0, basicAttackCooldown - simDt);
        comboWindowTimer = Math.max(0, comboWindowTimer - simDt);
        heroHitTimer = Math.max(0, heroHitTimer - simDt);
        playerInvulnTimer = Math.max(0, playerInvulnTimer - simDt);
        if (respawnInvulnTimer > 0) {
          respawnInvulnTimer = Math.max(0, respawnInvulnTimer - dt);
          st.setSpawnInvulnRemaining(respawnInvulnTimer);
        }

        if (castTimer > 0) {
          castTimer = Math.max(0, castTimer - simDt);
          if (castTimer <= 0) castKind = 'none';
        }

        if (attackTimer > 0) {
          attackTimer = Math.max(0, attackTimer - simDt);
          const atkProgress = 1 - attackTimer / Math.max(0.05, attackDuration);
          const stepProf = COMBO_STEP_PROFILES[comboStep];
          if (!attackHitDone && atkProgress >= stepProf.hitNormalizedTime) {
            attackHitDone = true;
            executeComboHitFrame(comboStep);
          }
        }

        if (waterShieldRemaining > 0) {
          waterShieldRemaining = Math.max(0, waterShieldRemaining - simDt);
          waterShieldRig.update(true, elapsedTotal, simDt);
        } else {
          if (waterShieldWasActive) {
            waterShieldWasActive = false;
            const pyShield = groundHeightAt(activeZoneId, motion.x, motion.z);
            vfx.emitParticles({
              x: motion.x,
              y: pyShield + 0.9,
              z: motion.z,
              count: 16,
              color: 0x70ecff,
              secondaryColor: 0xffffff,
              speedMin: 2.2,
              speedMax: 4.8,
              gravity: -9,
            });
            soundEngine.playWaterShieldExpire();
          }
          waterShieldRig.update(false, elapsedTotal, simDt);
        }

        (Object.keys(skillCooldownTimers) as SkillId[]).forEach((sk) => {
          if (skillCooldownTimers[sk] > 0) {
            skillCooldownTimers[sk] = Math.max(0, skillCooldownTimers[sk] - simDt);
          }
        });

        const isDefeated = st.defeatCountdown !== null;
        let moveX = isDefeated ? 0 : mobileControlRef.moveX;
        let moveZ = isDefeated ? 0 : mobileControlRef.moveZ;
        if (!isDefeated) {
          if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) moveX -= 1;
          if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) moveX += 1;
          if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) moveZ -= 1;
          if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) moveZ += 1;
        }

        // Rotate movement input to follow orbited camera angle smoothly
        const deltaOrbit = cameraOrbitYaw - DEFAULT_CAMERA_ORBIT_YAW;
        if (Math.abs(deltaOrbit) > 0.001 && (moveX !== 0 || moveZ !== 0)) {
          const cosD = Math.cos(deltaOrbit);
          const sinD = Math.sin(deltaOrbit);
          const rotX = moveX * cosD + moveZ * sinD;
          const rotZ = -moveX * sinD + moveZ * cosD;
          moveX = rotX;
          moveZ = rotZ;
        }

        const sprint =
          !isDefeated &&
          (keysDown.has('ShiftLeft') || keysDown.has('ShiftRight') || mobileControlRef.sprint);
        let dodgePressed = !isDefeated && (dodgeJustPressed || mobileControlRef.dodgeQueued);
        const jumpPressed = !isDefeated && (jumpJustPressed || mobileControlRef.jumpQueued);
        dodgeJustPressed = false;
        jumpJustPressed = false;
        mobileControlRef.dodgeQueued = false;
        mobileControlRef.jumpQueued = false;

        const effStats = st.activeProfile ? recalculateStats(st.activeProfile) : null;
        let aiTriggerAttack = false;
        let aiTriggerSkill: SkillId | null = null;
        latestAutoStatus = null;

        if (!isDefeated && st.autoAttackEnabled && !activeGather && st.activeProfile) {
          const unlockedIds = st.activeProfile.skills.filter((s) => s.unlocked).map((s) => s.id);
          const aiPlan = decideAutoCombatAction({
            playerX: motion.x,
            playerZ: motion.z,
            playerHp: st.activeProfile.characterStats.hp,
            playerMaxHp: effStats?.maxHp ?? st.activeProfile.characterStats.maxHp,
            playerMp: st.activeProfile.characterStats.mp,
            currentZone: activeZoneId,
            isNight: currentIsNight,
            monsters: monsterRuntimes,
            unlockedSkillIds: unlockedIds,
            skillCooldowns: skillCooldownTimers,
            basicAttackCooldown,
            waterShieldRemaining,
            dodgeCooldown: motion.dodgeCooldown,
            preferredTargetId: st.selectedTargetId,
          });
          latestAutoStatus = aiPlan.statusLabel;
          if (aiPlan.targetId && st.selectedTargetId !== aiPlan.targetId) {
            st.setSelectedTargetId(aiPlan.targetId);
          }
          const manualMoving = Math.hypot(moveX, moveZ) > 0.05;
          if (!manualMoving && (aiPlan.moveX !== 0 || aiPlan.moveZ !== 0)) {
            moveX = aiPlan.moveX;
            moveZ = aiPlan.moveZ;
          }
          if (aiPlan.action === 'dodge') {
            dodgePressed = true;
          } else if (aiPlan.action === 'cast_skill' && aiPlan.skillId) {
            aiTriggerSkill = aiPlan.skillId;
          } else if (aiPlan.action === 'basic_attack') {
            aiTriggerAttack = true;
          }
        }

        const baseSpeed = effStats?.speed ?? st.activeProfile?.characterStats.speed ?? 6.4;
        const subSteps = simDt > 0.05 ? Math.min(10, Math.ceil(simDt / 0.045)) : 1;
        const subDt = simDt / subSteps;
        const stepRes = {
          justDodged: false,
          speedRatio: 0,
          justJumped: false,
          justLanded: false,
        };
        for (let s = 0; s < subSteps; s++) {
          const r = stepPlayerMovement(
            motion,
            {
              moveX,
              moveZ,
              sprint,
              dodgePressed: s === 0 && dodgePressed,
              jumpPressed: s === 0 && jumpPressed,
            },
            subDt,
            baseSpeed,
            builtZone.colliders,
            builtZone.radius,
            0.55
          );
          stepRes.justDodged ||= r.justDodged;
          stepRes.justJumped ||= r.justJumped;
          stepRes.justLanded ||= r.justLanded;
          stepRes.speedRatio = r.speedRatio;
        }
        lastSpeedRatio = stepRes.speedRatio;

        const groundY = groundHeightAt(activeZoneId, motion.x, motion.z);

        if (stepRes.justDodged) {
          soundEngine.playDodge();
          playerInvulnTimer = Math.max(playerInvulnTimer, 0.35);
          activeGather = null;
          vfx.spawnFootstepDust(motion.x, groundY, motion.z, 0xc8f0dc);
        }
        if (stepRes.justJumped) {
          soundEngine.playJump();
          activeGather = null;
          vfx.spawnFootstepDust(motion.x, groundY, motion.z, 0xe8e0cc);
        }
        if (stepRes.justLanded) {
          soundEngine.playLand();
          vfx.spawnShockwave(motion.x, groundY, motion.z, 1.35, 0xe8dec8, 0.24);
          vfx.spawnFootstepDust(motion.x, groundY, motion.z, 0xd8cdb8);
        }

        // Smooth Wind Dash trail & continuous hitbox sweep
        if ((motion.windDashTimer ?? 0) > 0) {
          windTrailAccum += simDt;
          if (windTrailAccum >= 0.06) {
            windTrailAccum = 0;
            vfx.spawnWindTrail(motion.x, groundY, motion.z, motion.yaw);
          }
          for (const m of monsterRuntimes) {
            if (!isMonsterActive(m) || windDashHitIds.has(m.id)) continue;
            if (Math.hypot(m.x - motion.x, m.z - motion.z) <= 3.1 + MONSTER_ARCHETYPES[m.kind].bodyRadius) {
              windDashHitIds.add(m.id);
              applyHitToMonster(m, windDashSkillMult, 'wind', 0.4);
            }
          }
        }

        if (motion.distanceMoved - lastFootstepDist > 1.75 && motion.dodgeTimer <= 0 && (motion.isGrounded ?? true)) {
          lastFootstepDist = motion.distanceMoved;
          soundEngine.playFootstep(activeZoneId);
          if (stepRes.speedRatio > 1.15) {
            vfx.spawnFootstepDust(motion.x, groundY, motion.z);
          }
        }

        // Handle Gathering Channel
        if (activeGather) {
          const node = builtZone.resourceNodes.find((n) => n.id === activeGather?.nodeId);
          if (!node || node.remaining <= 0 || Math.hypot(node.x - motion.x, node.z - motion.z) > 3.6) {
            activeGather = null;
          } else {
            activeGather.elapsed += simDt;
            if (activeGather.elapsed >= activeGather.duration) {
              const res = harvestResourceNode(node, Date.now());
              const idx = builtZone.resourceNodes.findIndex((n) => n.id === node.id);
              if (idx >= 0) builtZone.resourceNodes[idx] = res.updated;
              builtZone.syncResourceNodeVisual(res.updated);
              if (res.harvestedQty > 0) {
                const toolBonus = effStats?.gatherBonus ?? 0;
                const finalQty = res.harvestedQty + toolBonus;
                st.recordResourceGather(node.id, node.itemId, finalQty, {
                  remaining: res.updated.remaining,
                  respawnAt: res.updated.respawnAt,
                });
                pushDamageNumber(
                  `+${finalQty}`,
                  node.x,
                  groundHeightAt(activeZoneId, node.x, node.z) + 1.4,
                  node.z,
                  toolBonus > 0,
                  'physical',
                  true
                );
              }
              activeGather = null;
            }
          }
        }

        // Character position & smooth damped articulated state machine
        hero.group.position.set(motion.x, groundY + (motion.yOffset ?? 0), motion.z);
        hero.group.rotation.y = motion.yaw;

        updateCharacterPose(
          hero,
          {
            speedRatio: lastSpeedRatio,
            distanceMoved: motion.distanceMoved,
            isGrounded: motion.isGrounded ?? true,
            vy: motion.vy ?? 0,
            yOffset: motion.yOffset ?? 0,
            landingTimer: motion.landingTimer ?? 0,
            dodgeTimer: motion.dodgeTimer,
            windDashTimer: motion.windDashTimer ?? 0,
            hitTimer: heroHitTimer,
            hitDirX: heroHitDirX,
            hitDirZ: heroHitDirZ,
            deathTimer: heroDeathTimer,
            isDead: (st.activeProfile?.characterStats.hp ?? 1) <= 0,
            isGathering: Boolean(activeGather),
            attackTimer,
            attackDuration,
            comboStep,
            castKind,
            castTimer,
            castDuration,
            elapsed: elapsedTotal,
          },
          simDt
        );

        // Nearest Interactable Check
        let nearest: InteractablePrompt | null = null;
        let bestDistSq = 3.25 * 3.25;
        for (let i = 0; i < builtZone.interactables.length; i++) {
          const item = builtZone.interactables[i];
          if (item.kind === 'resource' && item.resourceNodeId) {
            const rn = builtZone.resourceNodes.find((n) => n.id === item.resourceNodeId);
            if (rn?.nightOnly && !currentIsNight) continue;
          }
          const dx = item.worldX - motion.x;
          const dz = item.worldZ - motion.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            nearest = item;
          }
        }
        st.setActivePrompt(nearest);

        if (interactJustPressed || mobileControlRef.interactQueued) {
          interactJustPressed = false;
          mobileControlRef.interactQueued = false;
          triggerInteraction();
        }

        // Combat Actions (Basic Attack, Auto-Combat AI, Elemental Skills)
        const triggerAtk = !isDefeated && (attackJustPressed || mobileControlRef.attackQueued);
        attackJustPressed = false;
        mobileControlRef.attackQueued = false;
        if (triggerAtk) {
          activeGather = null;
          performBasicAttack();
        } else if (aiTriggerAttack && basicAttackCooldown <= 0 && !activeGather) {
          performBasicAttack();
        }

        const triggerSk = isDefeated ? null : queuedSkill || mobileControlRef.skillQueued || aiTriggerSkill;
        queuedSkill = null;
        mobileControlRef.skillQueued = null;
        if (triggerSk) {
          activeGather = null;
          triggerSkill(triggerSk);
        }

        // Step Fireball Projectiles with continuous ember trail & multi-layer explosion
        for (let i = activeFireballs.length - 1; i >= 0; i--) {
          const fb = activeFireballs[i];
          fb.age += simDt;
          fb.trailAccum += simDt;
          if (fb.targetId) {
            const tgt = monsterRuntimes.find(
              (m) => m.id === fb.targetId && m.state !== 'death' && m.state !== 'respawn'
            );
            if (tgt) {
              const dx = tgt.x - fb.x;
              const dz = tgt.z - fb.z;
              const d = Math.hypot(dx, dz) || 1;
              fb.vx = (dx / d) * 16;
              fb.vz = (dz / d) * 16;
            }
          }
          fb.x += fb.vx * simDt;
          fb.z += fb.vz * simDt;
          fb.y = groundHeightAt(activeZoneId, fb.x, fb.z) + 0.95;
          fb.mesh.position.set(fb.x, fb.y, fb.z);
          fb.mesh.rotation.y += simDt * 12;
          fb.mesh.rotation.x += simDt * 7;

          if (fb.trailAccum >= 0.03) {
            fb.trailAccum = 0;
            vfx.emitParticles({
              x: fb.x,
              y: fb.y,
              z: fb.z,
              count: 2,
              color: 0xff7b29,
              secondaryColor: 0xffdf78,
              speedMin: 0.4,
              speedMax: 1.5,
              upMin: 0.5,
              upMax: 1.6,
              gravity: -1.5,
              durationMin: 0.18,
              durationMax: 0.34,
              startScale: 0.85,
              endScale: 0.05,
            });
          }

          let hitTarget: MonsterRuntime | null = null;
          for (const m of monsterRuntimes) {
            if (!isMonsterActive(m)) continue;
            const r = MONSTER_ARCHETYPES[m.kind].bodyRadius + 0.7;
            if (Math.hypot(m.x - fb.x, m.z - fb.z) <= r) {
              hitTarget = m;
              break;
            }
          }

          if (hitTarget || fb.age >= fb.maxAge) {
            const mult = getSkillMultiplier('fireball', getSkillLevel('fireball'));
            vfx.spawnFireballExplosion(fb.x, fb.y - 0.8, fb.z);
            soundEngine.playFireballImpact();
            triggerCameraShake(0.32);
            for (const m of monsterRuntimes) {
              if (!isMonsterActive(m)) continue;
              if (Math.hypot(m.x - fb.x, m.z - fb.z) <= 2.75) {
                applyHitToMonster(m, mult, 'fire', 0.55);
              }
            }
            vfx.removeMesh(fb.mesh);
            activeFireballs.splice(i, 1);
          }
        }

        // Step Active Fire Tornado Zones
        for (let i = activeTornadoes.length - 1; i >= 0; i--) {
          const tor = activeTornadoes[i];
          tor.age += simDt;
          tor.tickAccum += simDt;
          // Gentle pull inward
          for (const m of monsterRuntimes) {
            if (!isMonsterActive(m)) continue;
            const dx = tor.x - m.x;
            const dz = tor.z - m.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.35 && dist < 4.5 && !MONSTER_ARCHETYPES[m.kind].isBoss) {
              m.x += (dx / dist) * simDt * 1.9;
              m.z += (dz / dist) * simDt * 1.9;
            }
          }
          if (tor.tickAccum >= 0.75) {
            tor.tickAccum = 0;
            const profile = st.activeProfile;
            if (profile) {
              const effTor = recalculateStats(profile);
              for (const m of monsterRuntimes) {
                if (!isMonsterActive(m)) continue;
                if (Math.hypot(m.x - tor.x, m.z - tor.z) <= 3.6) {
                  const tDmg = calculateDamage({
                    atk: effTor.atk,
                    targetDef: MONSTER_ARCHETYPES[m.kind].def,
                    skillMultiplier: 0.72 + tor.skillLevel * 0.1,
                    critRate: effTor.critRate,
                    critDamage: effTor.critDamage,
                  });
                  m.hp = Math.max(0, m.hp - tDmg.amount);
                  monsterHitFlash.set(m.id, 0.8);
                  pushDamageNumber(
                    tDmg.amount,
                    m.x,
                    groundHeightAt(activeZoneId, m.x, m.z) + 1.6,
                    m.z,
                    tDmg.isCrit,
                    'fire'
                  );
                  if (m.hp <= 0) {
                    m.state = 'death';
                    m.deathTimer = 0.85;
                    const mArch = MONSTER_ARCHETYPES[m.kind];
                    spawnSpeciesDeathVfx(m.kind, m.x, groundHeightAt(activeZoneId, m.x, m.z), m.z);
                    st.recordMonsterDefeat(
                      m.kind,
                      mArch.expReward,
                      mArch.goldReward,
                      rollDropsWithBonus(m.kind, effTor.dropRateBonus)
                    );
                    if (st.selectedTargetId === m.id) st.setSelectedTargetId(null);
                  }
                }
              }
            }
          }
          if (tor.age >= tor.maxAge) {
            activeTornadoes.splice(i, 1);
          }
        }

        // Step Monster & Boss AI (enforces Haven Safe Zone + Starlight Night spawn)
        const aiEvents = stepMonstersAI(
          monsterRuntimes,
          motion.x,
          motion.z,
          (st.activeProfile?.characterStats.hp ?? 0) > 0 && st.defeatCountdown === null,
          simDt,
          builtZone.colliders,
          builtZone.radius,
          activeZoneId,
          currentIsNight
        );

        const applyDamageToHero = (
          attackerX: number,
          attackerZ: number,
          rawAtk: number,
          isHeavy = false
        ) => {
          if (playerInvulnTimer > 0 || respawnInvulnTimer > 0 || motion.dodgeTimer > 0 || st.defeatCountdown !== null) {
            return;
          }
          const profile = useGameStore.getState().activeProfile;
          if (!profile) return;
          const effHero = recalculateStats(profile);
          const hitDmg = calculateDamage({
            atk: rawAtk,
            targetDef: effHero.def,
            skillMultiplier: 1.0,
            critRate: 0.08,
            critDamage: 1.35,
          });
          const shieldActive = waterShieldRemaining > 0;
          const res = st.applyPlayerDamage(hitDmg.amount);
          if (res.defeated) {
            heroDeathTimer = 0;
          }
          if (shieldActive) {
            waterShieldRig.triggerAbsorbRipple();
            soundEngine.playWaterShieldAbsorb();
            vfx.emitParticles({
              x: motion.x,
              y: groundHeightAt(activeZoneId, motion.x, motion.z) + 0.9,
              z: motion.z,
              count: 8,
              color: 0x70ecff,
              secondaryColor: 0xffffff,
            });
          } else {
            soundEngine.playPlayerHurt();
          }

          playerInvulnTimer = 0.55;
          heroHitTimer = 0.24;
          const dx = motion.x - attackerX;
          const dz = motion.z - attackerZ;
          const d = Math.hypot(dx, dz) || 1;
          heroHitDirX = dx / d;
          heroHitDirZ = dz / d;
          triggerCameraShake(isHeavy ? 0.38 : 0.18);

          if (!res.defeated) {
            pushDamageNumber(
              `-${res.actualDamage}`,
              motion.x,
              groundHeightAt(activeZoneId, motion.x, motion.z) + 1.85,
              motion.z,
              false,
              'physical'
            );
          }
        };

        for (const ev of aiEvents) {
          const m = monsterRuntimes.find((r) => r.id === ev.monsterId);
          if (!m) continue;
          const arch = MONSTER_ARCHETYPES[m.kind];

          if (ev.type === 'boss_phase_2') {
            soundEngine.playBossRoar();
            const by = groundHeightAt(activeZoneId, m.x, m.z);
            vfx.spawnShockwave(m.x, by, m.z, 8.2, 0xff4d88, 0.65);
            vfx.spawnImpactBurst(m.x, by + 1.2, m.z, 0xff4d88, 2.8, 26);
            triggerCameraShake(0.55);
            triggerImpactJuice(0.06, -0.18, 0.24);
            st.showBossIntro('HỘ VỆ PHA LÊ NỔI GIẬN · GIAI ĐOẠN 2!');
          } else if (ev.type === 'windup_telegraph') {
            const tx = ev.targetX ?? m.x;
            const tz = ev.targetZ ?? m.z;
            const ty = groundHeightAt(activeZoneId, tx, tz);
            const atkType = ev.attackType ?? 'melee';
            const windupDur = arch.attackWindup * (m.bossPhase === 2 ? 0.82 : 1);

            if (atkType === 'crystal_beam') {
              const beamYaw = Math.atan2(tx - m.x, tz - m.z);
              vfx.spawnBeamTelegraph(m.x, groundHeightAt(activeZoneId, m.x, m.z), m.z, beamYaw, 14, 2.2, windupDur, 0xff4d88);
            } else if (atkType === 'crystal_barrage') {
              const offsets: [number, number][] = [
                [0, 0],
                [2.2, -1.6],
                [-2.1, 1.7],
              ];
              for (const [ox, oz] of offsets) {
                vfx.spawnTelegraphZone(tx + ox, ty, tz + oz, 2.1, windupDur, 0xb47dff);
              }
            } else {
              const rad =
                atkType === 'nova'
                  ? 5.4
                  : atkType === 'shockwave'
                  ? 3.7
                  : atkType === 'spore'
                  ? 3.1
                  : atkType === 'spikes'
                  ? 2.4
                  : 1.7;
              const originX = atkType === 'nova' || atkType === 'shockwave' ? m.x : tx;
              const originZ = atkType === 'nova' || atkType === 'shockwave' ? m.z : tz;
              vfx.spawnTelegraphZone(
                originX,
                ty,
                originZ,
                rad,
                windupDur,
                arch.isBoss ? 0xff4d88 : 0xff7043
              );
            }
          } else if (ev.type === 'execute_attack') {
            const tx = ev.targetX ?? m.x;
            const tz = ev.targetZ ?? m.z;
            const atkType = ev.attackType ?? 'melee';
            const my = groundHeightAt(activeZoneId, m.x, m.z);

            if (arch.isBoss && (atkType === 'shockwave' || atkType === 'crystal_barrage' || atkType === 'crystal_beam' || atkType === 'nova')) {
              soundEngine.playBossSkill(atkType);
            }

            if (atkType === 'crystal_beam') {
              const beamYaw = Math.atan2(tx - m.x, tz - m.z);
              vfx.spawnCrystalBeam(m.x, my, m.z, beamYaw, 14);
              triggerCameraShake(0.36);

              // Line-segment collision against player (length 14, half-width 1.25)
              const fx = Math.sin(beamYaw);
              const fz = Math.cos(beamYaw);
              const pxRel = motion.x - m.x;
              const pzRel = motion.z - m.z;
              const along = pxRel * fx + pzRel * fz;
              const perp = Math.abs(pxRel * fz - pzRel * fx);
              if (along >= 0 && along <= 14.2 && perp <= 1.35) {
                applyDamageToHero(m.x, m.z, arch.atk * 1.45, true);
              }
            } else if (atkType === 'crystal_barrage') {
              const ty = groundHeightAt(activeZoneId, tx, tz);
              const offsets: [number, number][] = [
                [0, 0],
                [2.2, -1.6],
                [-2.1, 1.7],
              ];
              triggerCameraShake(0.28);
              let hitByBarrage = false;
              for (const [ox, oz] of offsets) {
                vfx.spawnCrystalSpikes(tx + ox, ty, tz + oz, m.bossPhase === 2 ? 0xff4d88 : 0x72e6ff);
                if (Math.hypot(motion.x - (tx + ox), motion.z - (tz + oz)) <= 2.15) {
                  hitByBarrage = true;
                }
              }
              if (hitByBarrage) {
                applyDamageToHero(tx, tz, arch.atk * (m.bossPhase === 2 ? 1.25 : 1.05), true);
              }
            } else {
              const originX = atkType === 'nova' || atkType === 'shockwave' ? m.x : tx;
              const originZ = atkType === 'nova' || atkType === 'shockwave' ? m.z : tz;
              const oy = groundHeightAt(activeZoneId, originX, originZ);
              const hitRadius =
                atkType === 'nova'
                  ? 5.5
                  : atkType === 'shockwave'
                  ? 3.8
                  : atkType === 'spore'
                  ? 3.1
                  : atkType === 'spikes'
                  ? 2.4
                  : 1.9;

              if (atkType === 'shockwave' || atkType === 'nova') {
                vfx.spawnShockwave(
                  originX,
                  oy,
                  originZ,
                  hitRadius,
                  m.bossPhase === 2 ? 0xff4d88 : 0x62e3ff
                );
                if (atkType === 'nova') {
                  vfx.spawnShockwave(originX, oy + 0.1, originZ, hitRadius * 0.72, 0xffffff, 0.32);
                  vfx.emitParticles({ x: originX, y: oy + 1.0, z: originZ, count: 24, color: 0xff4d88, secondaryColor: 0x72e6ff });
                  triggerCameraShake(0.45);
                } else if (arch.isBoss) {
                  vfx.emitParticles({ x: originX, y: oy + 0.25, z: originZ, count: 16, color: 0x62e3ff, secondaryColor: 0xd8cdb8 });
                  triggerCameraShake(0.32);
                }
              } else if (atkType === 'spikes') {
                vfx.spawnCrystalSpikes(originX, oy, originZ, arch.isBoss ? 0xb47dff : 0x5be39d);
              } else if (atkType === 'spore') {
                vfx.spawnImpactBurst(originX, oy, originZ, 0xc37eff, 2.2, 16);
              } else {
                vfx.spawnImpactBurst(originX, oy, originZ, 0x5be3aa, 1.0, 8);
              }

              const playerDist = Math.hypot(motion.x - originX, motion.z - originZ);
              if (playerDist <= hitRadius) {
                applyDamageToHero(
                  originX,
                  originZ,
                  arch.atk * (m.bossPhase === 2 ? 1.25 : 1) * (atkType === 'nova' ? 1.35 : 1),
                  arch.isBoss || atkType === 'nova'
                );
              }
            }
          } else if (ev.type === 'burn_tick' && ev.damage) {
            m.hp = Math.max(0, m.hp - ev.damage);
            pushDamageNumber(
              ev.damage,
              m.x,
              groundHeightAt(activeZoneId, m.x, m.z) + 1.4,
              m.z,
              false,
              'fire'
            );
            if (m.hp <= 0 && m.state !== 'death') {
              m.state = 'death';
              m.deathTimer = 0.85;
              spawnSpeciesDeathVfx(m.kind, m.x, groundHeightAt(activeZoneId, m.x, m.z), m.z);
              const bonusDrop = st.activeProfile
                ? recalculateStats(st.activeProfile).dropRateBonus
                : 0;
              st.recordMonsterDefeat(
                m.kind,
                arch.expReward,
                arch.goldReward,
                rollDropsWithBonus(m.kind, bonusDrop)
              );
            }
          }
        }

        // Ground Orbs (Crystal Shield / Mana Shard) bobbing & companion magnetism
        const companionOn = Boolean(
          st.activeProfile?.companionUnlocked && st.activeProfile?.companionActive
        );
        for (let i = activeGroundOrbs.length - 1; i >= 0; i--) {
          const orb = activeGroundOrbs[i];
          orb.age += simDt;
          const dxOrb = motion.x - orb.x;
          const dzOrb = motion.z - orb.z;
          const distOrb = Math.hypot(dxOrb, dzOrb);
          if (companionOn && distOrb <= 8.5 && distOrb > 0.05) {
            const pull = Math.min(distOrb, 7.5 * simDt);
            orb.x += (dxOrb / distOrb) * pull;
            orb.z += (dzOrb / distOrb) * pull;
          }
          const orbBaseY = groundHeightAt(activeZoneId, orb.x, orb.z) + 0.5;
          orb.mesh.position.set(orb.x, orbBaseY + Math.sin(elapsedTotal * 4.2 + orb.id) * 0.14, orb.z);
          orb.mesh.rotation.y += simDt * 2.8;

          if (distOrb <= 1.75) {
            st.pickupGroundOrb(orb.kind, orb.amount);
            vfx.spawnImpactBurst(orb.x, orbBaseY, orb.z, orb.kind === 'crystal_shield' ? 0xf5c85b : 0x66e6ff, 1.1, 8);
            vfx.removeMesh(orb.mesh);
            activeGroundOrbs.splice(i, 1);
          } else if (orb.age >= 24) {
            vfx.removeMesh(orb.mesh);
            activeGroundOrbs.splice(i, 1);
          }
        }

        // Boss Intro check
        if (!bossIntroShownForZone && activeZoneId === 'cave') {
          const boss = monsterRuntimes.find(
            (m) => m.kind === 'crystal_guardian' && m.state !== 'death' && m.state !== 'respawn'
          );
          if (boss && Math.hypot(boss.x - motion.x, boss.z - motion.z) <= 15.5) {
            bossIntroShownForZone = true;
            soundEngine.playBossRoar();
            st.showBossIntro('CẢNH BÁO BOSS: HỘ VỆ PHA LÊ THỨC TỈNH!');
          }
        }

        // Smooth passive MP/HP cozy regen (every 0.5s) + Resource respawn ticks
        regenTimer += dt;
        if (regenTimer >= 0.5) {
          regenTimer = 0;
          const effRegen = st.activeProfile ? recalculateStats(st.activeProfile) : null;
          const hpGain = 0.5 + (effRegen?.hpRegenPerSec ?? 0) * 0.5;
          const mpGain = (effRegen ? getPlayerMpRegenPerSec(effRegen) : 2.0) * 0.5;
          st.regenPlayerStats(hpGain, mpGain);
        }

        resourceRespawnTimer += dt;
        if (resourceRespawnTimer >= 1.0) {
          resourceRespawnTimer = 0;
          const respawned = tickResourceNodeRespawns(builtZone.resourceNodes, Date.now());
          if (respawned.length > 0) {
            const updates: Record<string, SavedResourceNodeState> = {};
            for (const rn of respawned) {
              builtZone.syncResourceNodeVisual(rn);
              updates[rn.id] = { remaining: rn.remaining, respawnAt: rn.respawnAt };
            }
            st.syncResourceRespawns(updates);
          }
        }

        worldTickTimer += dt;
        if (worldTickTimer >= 0.85) {
          worldTickTimer = 0;
          st.tickPlayerWorldTimers(Date.now());
          if (activeZoneId === 'haven') {
            builtZone.syncFarmPlotsVisual(useGameStore.getState().activeProfile?.worldProgress.farmPlots ?? []);
          }
        }
      } else {
        if (interactJustPressed) {
          interactJustPressed = false;
          if (st.activeDialogue) {
            st.advanceDialogue();
          }
        }
        if (activeZoneId === 'haven') {
          builtZone.syncFarmPlotsVisual(st.activeProfile?.worldProgress.farmPlots ?? []);
        }
        attackJustPressed = false;
        queuedSkill = null;
        mobileControlRef.interactQueued = false;
        mobileControlRef.dodgeQueued = false;
        mobileControlRef.attackQueued = false;
        mobileControlRef.skillQueued = null;
        hero.group.position.set(
          motion.x,
          groundHeightAt(activeZoneId, motion.x, motion.z),
          motion.z
        );
        hero.group.rotation.y = motion.yaw;
        hero.bodyPivot.position.y = Math.sin(elapsedTotal * 2.0) * 0.03;
      }

      // Update Leaf Spirit Companion trailing smoothly behind/left of Aria
      const showCompanion = Boolean(
        st.screenState !== 'title' &&
          st.activeProfile?.companionUnlocked &&
          st.activeProfile?.companionActive
      );
      if (showCompanion) {
        const targetCx = motion.x - Math.cos(motion.yaw) * 0.95 - Math.sin(motion.yaw) * 0.75;
        const targetCz = motion.z + Math.sin(motion.yaw) * 0.95 - Math.cos(motion.yaw) * 0.75;
        const targetCy = groundHeightAt(activeZoneId, motion.x, motion.z) + 1.48;
        if (!companion.group.visible) {
          companion.group.position.set(targetCx, targetCy, targetCz);
          companion.group.visible = true;
        } else {
          const lerpAmt = 1 - Math.exp(-5.5 * dt);
          companion.group.position.x = THREE.MathUtils.lerp(companion.group.position.x, targetCx, lerpAmt);
          companion.group.position.y = THREE.MathUtils.lerp(companion.group.position.y, targetCy, lerpAmt);
          companion.group.position.z = THREE.MathUtils.lerp(companion.group.position.z, targetCz, lerpAmt);
        }
        companion.group.rotation.y = motion.yaw;
        companion.update(elapsedTotal, nightFactor);
      } else {
        companion.group.visible = false;
      }

      // Sync 3D Monster Models & Rich Animations
      for (const m of monsterRuntimes) {
        const model = monsterModels.get(m.id);
        if (!model) continue;
        if (m.nightOnly && !currentIsNight) {
          model.group.visible = false;
          continue;
        }
        const my = groundHeightAt(activeZoneId, m.x, m.z);
        model.group.position.set(m.x, my, m.z);
        model.group.rotation.y = m.yaw;
        const flash = Math.max(0, (monsterHitFlash.get(m.id) ?? 0) - dt * 5.5);
        monsterHitFlash.set(m.id, flash);
        const atkProgress =
          m.state === 'attack'
            ? 1 - Math.max(0, m.stateTimer / Math.max(0.1, m.attackDuration))
            : 0;
        const deathProgress = m.state === 'death' ? 1 - Math.max(0, m.deathTimer / 0.85) : 0;
        const phaseTrans = m.phaseTransitionTimer > 0 ? 1 - m.phaseTransitionTimer / 0.85 : 0;

        model.animate(m.state, elapsedTotal, m.bossPhase, flash, {
          hitDirX: m.hitDirX,
          hitDirZ: m.hitDirZ,
          attackProgress: atkProgress,
          attackType: m.pendingAttackType,
          phaseTransition: phaseTrans,
          deathProgress,
          slowActive: m.slowTimer > 0,
          burnActive: m.burnTimer > 0,
        });
      }

      // Update VFX & Floating Damage Ages
      vfx.update(simDt);
      for (let i = damageNumbers.length - 1; i >= 0; i--) {
        damageNumbers[i].age += dt;
        damageNumbers[i].worldY += dt * 0.85;
        if (damageNumbers[i].age >= damageNumbers[i].duration) {
          damageNumbers.splice(i, 1);
        }
      }

      // Camera Choreography + Shake & Impact Zoom Punch
      cameraShakeIntensity *= Math.exp(-10 * dt);
      if (cameraShakeIntensity < 0.005) cameraShakeIntensity = 0;
      cameraZoomPunch = THREE.MathUtils.damp(cameraZoomPunch, 0, 8, dt);

      if (st.screenState === 'title') {
        const tourAngle = elapsedTotal * 0.16 + 0.65;
        const tourRadius = 21;
        _camDesired.set(
          Math.cos(tourAngle) * tourRadius,
          12.5 + Math.sin(elapsedTotal * 0.35) * 1.2,
          Math.sin(tourAngle) * tourRadius
        );
        _camTarget.set(0, 1.5, -3.5);
        const damp = 1 - Math.exp(-3.5 * dt);
        camera.position.lerp(_camDesired, damp);
        camera.lookAt(_camTarget);
      } else {
        const zoom = Math.max(0.58, st.uiSettings.cameraZoom + cameraZoomPunch);
        const clampBound = builtZone.radius * 0.72;
        const clampedX = Math.max(-clampBound, Math.min(clampBound, motion.x));
        const clampedZ = Math.max(-clampBound, Math.min(clampBound, motion.z));
        const py = groundHeightAt(activeZoneId, motion.x, motion.z);

        const orbitDist = DEFAULT_CAMERA_ORBIT_DIST * zoom;
        _camTarget.set(clampedX, py + 1.15, clampedZ);
        _camDesired.set(
          clampedX + Math.sin(cameraOrbitYaw) * orbitDist,
          py + 13.8 * zoom,
          clampedZ + Math.cos(cameraOrbitYaw) * orbitDist
        );
        const camDamp = 1 - Math.exp(-7.5 * dt);
        camera.position.lerp(_camDesired, camDamp);

        if (cameraShakeIntensity > 0 && st.uiSettings.cameraShake) {
          const sx = (Math.random() - 0.5) * cameraShakeIntensity;
          const sy = (Math.random() - 0.5) * cameraShakeIntensity * 0.8;
          const sz = (Math.random() - 0.5) * cameraShakeIntensity;
          camera.position.x += sx;
          camera.position.y += sy;
          camera.position.z += sz;
          _camTarget.x += sx * 0.35;
          _camTarget.y += sy * 0.35;
        }
        camera.lookAt(_camTarget);

        // Gently fade occluding trees or cottage roofs between camera and Aria
        if (builtZone.occludables.length > 0) {
          _occludedSet.clear();
          _rayDir.copy(_camTarget).sub(camera.position);
          const camToHeroDist = _rayDir.length();
          if (camToHeroDist > 1.5) {
            _rayDir.divideScalar(camToHeroDist);
            _raycaster.set(camera.position, _rayDir);
            _raycaster.far = camToHeroDist - 1.1;
            const hits = _raycaster.intersectObjects(builtZone.occludables, false);
            for (let i = 0; i < hits.length; i++) {
              _occludedSet.add(hits[i].object as THREE.Mesh);
            }
          }
          for (let i = 0; i < builtZone.occludables.length; i++) {
            const mesh = builtZone.occludables[i];
            const mat = mesh.material as THREE.MeshStandardMaterial;
            if (!mat) continue;
            const targetOp = _occludedSet.has(mesh) ? 0.32 : 1.0;
            if (Math.abs(mat.opacity - targetOp) > 0.01) {
              mat.opacity = THREE.MathUtils.damp(mat.opacity, targetOp, 10, dt);
              if (mat.opacity < 0.97) {
                mat.transparent = true;
                mat.depthWrite = false;
              } else {
                mat.opacity = 1.0;
                mat.transparent = false;
                mat.depthWrite = true;
              }
            }
          }
        }

        keyLight.position.set(clampedX + 18, 28, clampedZ + 16);
        keyLight.target.position.set(clampedX, 0, clampedZ);
        keyLight.target.updateMatrixWorld();
      }

      // Update 2.5m NPC interaction ring, NPC auto-facing, lock-on reticle & 3D quest light path
      if (st.screenState !== 'title') {
        let ringTarget: InteractablePrompt | null = null;
        let ringDistSq = 5.6 * 5.6;
        for (const item of builtZone.interactables) {
          if (item.kind !== 'npc' && item.kind !== 'ancient_tree' && item.kind !== 'inn' && item.kind !== 'shop' && item.kind !== 'crafting') {
            continue;
          }
          const dx = item.worldX - motion.x;
          const dz = item.worldZ - motion.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < ringDistSq) {
            ringDistSq = dSq;
            ringTarget = item;
          }
        }
        if (ringTarget) {
          const rx = ringTarget.kind === 'ancient_tree' ? 0 : ringTarget.worldX;
          const rz = ringTarget.kind === 'ancient_tree' ? -14.5 : ringTarget.worldZ;
          npcInteractRing.visible = true;
          npcInteractRing.position.set(rx, groundHeightAt(activeZoneId, rx, rz) + 0.08, rz);
          const inRange = Math.sqrt(ringDistSq) <= 3.35;
          const pulse = 1 + Math.sin(elapsedTotal * 3.8) * 0.03;
          npcInteractRing.scale.setScalar(pulse);
          npcRingMat.opacity = inRange ? 0.88 : 0.45;
          npcRingMat.color.setHex(inRange ? 0xffe066 : 0x8ce99a);
          npcInnerMat.opacity = inRange ? 0.55 : 0.22;
        } else {
          npcInteractRing.visible = false;
        }

        // Keep NPC facing player while in dialogue, reset when away
        for (const npc of builtZone.npcs) {
          const isTalking = st.activeDialogue?.npcId === npc.id;
          const dNpc = Math.hypot(motion.x - npc.model.group.position.x, motion.z - npc.model.group.position.z);
          if (isTalking) {
            npc.facingOverrideYaw = Math.atan2(
              motion.x - npc.model.group.position.x,
              motion.z - npc.model.group.position.z
            );
          } else if (dNpc > 4.2) {
            npc.facingOverrideYaw = null;
          }
        }

        // Update 3D Lock-On Target Reticle
        const locked = st.selectedTargetId
          ? monsterRuntimes.find((m) => m.id === st.selectedTargetId && isMonsterActive(m))
          : undefined;
        if (locked) {
          const lArch = MONSTER_ARCHETYPES[locked.kind];
          targetReticleGroup.visible = true;
          targetReticleGroup.position.set(
            locked.x,
            groundHeightAt(activeZoneId, locked.x, locked.z) + 0.09,
            locked.z
          );
          targetReticleGroup.scale.setScalar(Math.max(0.85, lArch.bodyRadius * 1.45));
          reticleOuter.rotation.z = elapsedTotal * 1.8;
          reticleInner.rotation.z = -elapsedTotal * 2.4;
        } else {
          targetReticleGroup.visible = false;
        }

        // Update 3D Glowing Quest Guide Light Trail
        const objLoc = st.activeProfile && st.questGuideEnabled
          ? getQuestObjectiveLocation(st.activeProfile)
          : null;
        if (objLoc && objLoc.zone === activeZoneId) {
          const dx = objLoc.x - motion.x;
          const dz = objLoc.z - motion.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 3.1) {
            const nx = dx / dist;
            const nz = dz / dist;
            const span = Math.min(dist - 1.2, 16);
            for (let i = 0; i < guideOrbs.length; i++) {
              const frac = ((i + 0.5) / guideOrbs.length + (elapsedTotal * 0.45) % (1 / guideOrbs.length)) % 1;
              const along = 1.6 + frac * Math.max(2, span);
              if (along > dist - 0.8) {
                guideOrbs[i].visible = false;
                continue;
              }
              const gx = motion.x + nx * along;
              const gz = motion.z + nz * along;
              const gy = groundHeightAt(activeZoneId, gx, gz) + 0.28 + Math.sin(elapsedTotal * 4 + i) * 0.09;
              guideOrbs[i].visible = true;
              guideOrbs[i].position.set(gx, gy, gz);
              guideOrbs[i].rotation.y = elapsedTotal * 2.5 + i;
            }
          } else {
            guideOrbs.forEach((o) => {
              o.visible = false;
            });
          }
        } else {
          guideOrbs.forEach((o) => {
            o.visible = false;
          });
        }

        // Update floating yellow [!] NPC quest markers
        const markerNpcs = new Set<string>();
        const prof = st.activeProfile;
        if (prof) {
          if (!prof.worldProgress.talkedNpcs.includes('elder_rowan')) {
            markerNpcs.add('elder_rowan');
          }
          if ((prof.worldProgress.monsterKills.slime ?? 0) >= 3 && !prof.worldProgress.talkedNpcs.includes('elder_rowan_q3')) {
            markerNpcs.add('elder_rowan');
          }
          if (!prof.worldProgress.talkedNpcs.includes('mira_gardener')) {
            markerNpcs.add('mira_gardener');
          }
          if (!prof.worldProgress.talkedNpcs.includes('finn_explorer')) {
            markerNpcs.add('finn_explorer');
          }
          if (!prof.worldProgress.crystalShrineInspected) {
            markerNpcs.add('crystal_shrine');
          }
          if (
            !prof.worldProgress.ancientTreeRestored &&
            prof.inventory.some((it) => it.id === 'ancient_core' && it.quantity > 0)
          ) {
            markerNpcs.add('ancient_tree');
          }
        }
        builtZone.setQuestMarkerStates(markerNpcs);
      } else {
        npcInteractRing.visible = false;
        targetReticleGroup.visible = false;
        guideOrbs.forEach((o) => {
          o.visible = false;
        });
      }

      builtZone.updateAnimations(elapsedTotal, simDt, nightFactor);

      // Throttled React HUD sync (<= 10Hz)
      hudSyncTimer += dt;
      if (hudSyncTimer >= 0.11) {
        hudSyncTimer = 0;
        st.updatePlayerHudSnapshot(
          motion.x,
          motion.z,
          motion.yaw,
          Math.min(1, motion.dodgeCooldown / 0.85)
        );
        st.setTimeOfDay(simTimeOfDay);

        if (st.screenState === 'playing') {
          const viewW = container.clientWidth || window.innerWidth;
          const viewH = container.clientHeight || window.innerHeight;
          const projectedEnemies: ProjectedEnemyHud[] = [];
          let bossHud: TargetHudInfo | null = null;
          let targetEnemyHud: TargetHudInfo | null = null;

          for (const m of monsterRuntimes) {
            if (!isMonsterActive(m)) continue;
            const arch = MONSTER_ARCHETYPES[m.kind];
            const dist = Math.hypot(m.x - motion.x, m.z - motion.z);

            if (arch.isBoss && dist <= 22) {
              bossHud = {
                id: m.id,
                name: arch.name,
                kind: m.kind,
                hp: m.hp,
                maxHp: m.maxHp,
                level: arch.level,
                elementPrime: m.elementPrime,
                isBoss: true,
                bossPhase: m.bossPhase,
              };
            }

            if (m.id === st.selectedTargetId && dist <= 18 && !arch.isBoss) {
              targetEnemyHud = {
                id: m.id,
                name: arch.name,
                kind: m.kind,
                hp: m.hp,
                maxHp: m.maxHp,
                level: arch.level,
                elementPrime: m.elementPrime,
                isBoss: false,
              };
            }

            if (dist <= 16 && (m.hp < m.maxHp || m.id === st.selectedTargetId || m.state === 'chase' || m.state === 'attack')) {
              const mModel = monsterModels.get(m.id);
              const my = groundHeightAt(activeZoneId, m.x, m.z);
              const scr = projectWorldToScreen(
                m.x,
                my + (mModel?.hpBarHeight ?? 1.6),
                m.z,
                camera,
                viewW,
                viewH,
                _projVec
              );
              if (scr.visible && !arch.isBoss) {
                projectedEnemies.push({
                  id: m.id,
                  name: arch.name,
                  kind: m.kind,
                  hp: m.hp,
                  maxHp: m.maxHp,
                  screenX: scr.x,
                  screenY: scr.y,
                  isBoss: arch.isBoss,
                  elementPrime: m.elementPrime,
                  state: m.state,
                });
              }
            }
          }

          const projectedDmg: FloatingDamageNumber[] = [];
          for (const dn of damageNumbers) {
            const scr = projectWorldToScreen(
              dn.worldX,
              dn.worldY,
              dn.worldZ,
              camera,
              viewW,
              viewH,
              _projVec
            );
            if (scr.visible) {
              projectedDmg.push({ ...dn, screenX: scr.x, screenY: scr.y });
            }
          }

          const minimapEnemies: MinimapEnemyDot[] = [];
          for (const m of monsterRuntimes) {
            if (!isMonsterActive(m)) continue;
            minimapEnemies.push({
              id: m.id,
              x: m.x,
              z: m.z,
              isBoss: MONSTER_ARCHETYPES[m.kind].isBoss,
            });
          }

          st.setCombatHudSnapshot({
            projectedEnemies,
            minimapEnemies,
            targetEnemyHud,
            bossHud,
            damageNumbers: projectedDmg,
            skillCooldowns: { ...skillCooldownTimers },
            waterShieldRemaining,
            gatherState: activeGather
              ? {
                  nodeId: activeGather.nodeId,
                  label: activeGather.label,
                  progress: Math.min(1, activeGather.elapsed / activeGather.duration),
                }
              : null,
            autoCombatStatus: st.autoAttackEnabled ? latestAutoStatus : null,
          });
        }
      }

      if (st.screenState === 'playing') {
        autosaveTimer += dt;
        if (autosaveTimer >= 12) {
          autosaveTimer = 0;
          void st.autosaveSnapshot(motion.x, motion.z, motion.yaw, simTimeOfDay);
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    renderer.render(scene, camera);
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('blur', clearInputs);
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      npcRingGeo.dispose();
      npcRingMat.dispose();
      npcInnerGeo.dispose();
      npcInnerMat.dispose();
      reticleOuterGeo.dispose();
      reticleOuterMat.dispose();
      reticleInnerGeo.dispose();
      reticleInnerMat.dispose();
      guideOrbGeo.dispose();
      guideOrbMat.dispose();
      vfx.dispose();
      builtZone.dispose();
      texturePack.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#1c2e24] p-6 text-center text-[#fbf7ee]">
        <div className="max-w-md rounded-2xl border border-[#e7d8b1]/25 bg-[#24392d] p-6 shadow-xl">
          <h2 className="font-display text-2xl font-bold text-[#f7e7ba]">
            Không Khả Dụng Đồ Họa 3D
          </h2>
          <p className="mt-2 text-sm text-[#dce5dc]">
            Elysia cần WebGL 2 để hiển thị thế giới 3D. Vui lòng bật tăng tốc phần cứng hoặc sử
            dụng trình duyệt hiện đại hỗ trợ WebGL 2.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="world-canvas-container"
      className="fixed inset-0 h-full w-full overflow-hidden"
    />
  );
}
