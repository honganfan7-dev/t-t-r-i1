import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ZONE_RADIUS_MAP, groundHeightAt, type Collider } from '../engine/physics';
import {
  buildZoneResourceNodes,
  type ResourceNodeRuntime,
} from '../game/resources';
import type {
  FarmPlotState,
  InteractablePrompt,
  MinimapLandmark,
  SavedResourceNodeState,
  ZoneId,
} from '../types/game';
import {
  createAncientTreeModel,
  createCharacterModel,
  createCottageModel,
  createCraftingBenchModel,
  createCrystalClusterModel,
  createFarmPlotModel,
  createFishingPierModel,
  createFountainModel,
  createLanternPostModel,
  createPortalGateModel,
  createShopStallModel,
  createShrineAltarModel,
  createStylizedTreeModel,
  createTreasureChestModel,
  type ArticulatedCharacter,
  type FarmPlotVisual,
} from './models';
import { createResourceNodeModel, type ResourceNodeVisual } from './monsterModels';
import type { ProceduralTexturePack } from './textures';

export interface ZoneNpcActor {
  id: string;
  model: ArticulatedCharacter;
  baseYaw: number;
  facingOverrideYaw: number | null;
  phaseOffset: number;
}

export interface ZoneResourceVisual {
  nodeId: string;
  visual: ResourceNodeVisual;
  x: number;
  z: number;
  nightOnly?: boolean;
}

export interface ZonePortalVisual {
  ring: THREE.Mesh;
  disc: THREE.Mesh;
}

export interface ZoneChestVisual {
  chestId: string;
  x: number;
  z: number;
  meshGroup: THREE.Group;
  opened: boolean;
}

export interface ZoneFarmPlotVisual {
  plotId: string;
  visual: FarmPlotVisual;
}

export interface BuiltZone {
  zoneId: ZoneId;
  radius: number;
  group: THREE.Group;
  colliders: Collider[];
  interactables: InteractablePrompt[];
  minimapLandmarks: MinimapLandmark[];
  occludables: THREE.Mesh[];
  farmPlotVisuals: ZoneFarmPlotVisual[];
  npcs: ZoneNpcActor[];
  questMarkers: Map<string, THREE.Group>;
  portals: ZonePortalVisual[];
  chests: ZoneChestVisual[];
  resourceNodes: ResourceNodeRuntime[];
  resourceVisuals: ZoneResourceVisual[];
  lanternBulbs: THREE.MeshStandardMaterial[];
  grassMesh: THREE.InstancedMesh | null;
  grassBaseTransforms: { x: number; y: number; z: number; scale: number; rotY: number }[];
  waterMesh: THREE.Mesh | null;
  cloudsGroup: THREE.Group | null;
  particleMesh: THREE.InstancedMesh;
  particleData: {
    x: number;
    y: number;
    z: number;
    speed: number;
    phase: number;
    radius: number;
  }[];
  updateAnimations: (elapsed: number, dt: number, nightFactor: number) => void;
  setQuestMarkerStates: (activeNpcIds: ReadonlySet<string>) => void;
  markChestOpened: (chestId: string) => void;
  syncResourceNodeVisual: (node: ResourceNodeRuntime) => void;
  syncFarmPlotsVisual: (plots: readonly FarmPlotState[]) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const _cBase = new THREE.Color();
const _cAccent = new THREE.Color();
const _cDeep = new THREE.Color();
const _cRim = new THREE.Color();

function createTerrainGeometry(
  zone: ZoneId,
  radius: number,
  rings = 48,
  segments = 84
): THREE.BufferGeometry {
  const outerMargin = 16;
  const maxR = radius + outerMargin;
  const uvSpan = maxR * 2;
  const vertCount = 1 + rings * segments;

  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const indices: number[] = [];

  const setVertex = (idx: number, x: number, z: number, dist: number) => {
    let y = groundHeightAt(zone, x, z);
    if (dist > radius) {
      const st = smoothstep(radius, maxR, dist);
      if (zone === 'cave') {
        y += st * 4.8;
      } else if (zone === 'forest') {
        y += st * 2.15;
      } else {
        y -= st * 1.85;
      }
    }

    positions[idx * 3] = x;
    positions[idx * 3 + 1] = y;
    positions[idx * 3 + 2] = z;

    uvs[idx * 2] = 0.5 + x / uvSpan;
    uvs[idx * 2 + 1] = 0.5 + z / uvSpan;

    // Smooth per-vertex biome tinting (multiplied against 512x512 painterly map)
    if (zone === 'haven') {
      _cBase.setHex(0xeaf5df);
      _cAccent.setHex(0xd6ebc8);
      _cRim.setHex(0xffe9b5);
      _cDeep.setHex(0xd9bf86);

      const meadowNoise = Math.sin(x * 0.17) * Math.cos(z * 0.17) * 0.5 + 0.5;
      _cBase.lerp(_cAccent, meadowNoise * 0.65);

      // Warm fertile loam tint near Mira's herb garden
      const gardenT = 1 - smoothstep(2.5, 7.5, Math.hypot(x + 11.2, z - 10.1));
      if (gardenT > 0) {
        _cAccent.setHex(0xdbe8bd);
        _cBase.lerp(_cAccent, gardenT * 0.55);
      }

      // Golden sandy beach transition near shoreline
      const beachT = smoothstep(radius - 4.2, radius + 1.2, dist);
      if (beachT > 0) {
        _cBase.lerp(_cRim, beachT);
        const underWaterT = smoothstep(radius + 1.5, radius + 8.0, dist);
        if (underWaterT > 0) {
          _cBase.lerp(_cDeep, underWaterT);
        }
      }
    } else if (zone === 'forest') {
      _cBase.setHex(0xdff2d9);
      _cAccent.setHex(0xc2e2c8);
      _cDeep.setHex(0x88beb8);
      _cRim.setHex(0x9fb89f);

      const mossNoise = Math.sin(x * 0.15 + 0.4) * Math.cos(z * 0.15 - 0.3) * 0.5 + 0.5;
      _cBase.lerp(_cAccent, mossNoise * 0.7);

      // Bioluminescent mint glade near secret crystal grove
      const groveT = 1 - smoothstep(2.0, 7.5, Math.hypot(x + 18, z + 17));
      if (groveT > 0) {
        _cAccent.setHex(0xc8ffe6);
        _cBase.lerp(_cAccent, groveT * 0.45);
      }

      // Damp slate-teal pond basin around (11, 13)
      const pondT = 1 - smoothstep(4.0, 8.6, Math.hypot(x - 11, z - 13));
      if (pondT > 0) {
        _cBase.lerp(_cDeep, pondT * 0.85);
      }

      const outerBankT = smoothstep(radius - 1.5, maxR, dist);
      if (outerBankT > 0) {
        _cBase.lerp(_cRim, outerBankT * 0.7);
      }
    } else {
      // Crystal Cave: refined slate-indigo arena + glowing mineral halos + deep outer cavern walls
      _cBase.setHex(0xdce8f8);
      _cAccent.setHex(0xc5d8f0);
      _cDeep.setHex(0x9be6ff);
      _cRim.setHex(0x6e82a3);

      const stoneVar = Math.sin(x * 0.18) * Math.cos(z * 0.18) * 0.5 + 0.5;
      _cBase.lerp(_cAccent, stoneVar * 0.6);

      // Luminous teal mineral glow near Shrine (0, -10.5) & Mana Pool (14, 4)
      const shrineGlow = 1 - smoothstep(2.5, 9.0, Math.hypot(x, z + 10.5));
      const poolGlow = 1 - smoothstep(3.0, 8.2, Math.hypot(x - 14, z - 4));
      const glowT = Math.max(shrineGlow * 0.52, poolGlow * 0.72);
      if (glowT > 0) {
        _cBase.lerp(_cDeep, glowT);
      }

      const wallT = smoothstep(radius - 1.0, maxR - 2.0, dist);
      if (wallT > 0) {
        _cBase.lerp(_cRim, wallT * 0.88);
      }
    }

    colors[idx * 3] = _cBase.r;
    colors[idx * 3 + 1] = _cBase.g;
    colors[idx * 3 + 2] = _cBase.b;
  };

  // Center vertex (index 0)
  setVertex(0, 0, 0, 0);

  // Concentric rings
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    // Slightly denser sampling across outer shore/wall transitions while staying uniform inside arena
    const radialDist = t <= 0.72
      ? (t / 0.72) * (radius * 0.92)
      : radius * 0.92 + ((t - 0.72) / 0.28) * (maxR - radius * 0.92);

    for (let s = 0; s < segments; s++) {
      const theta = (s / segments) * Math.PI * 2;
      const x = Math.cos(theta) * radialDist;
      const z = Math.sin(theta) * radialDist;
      const idx = 1 + (r - 1) * segments + s;
      setVertex(idx, x, z, radialDist);
    }
  }

  // Center fan triangles (CCW when viewed from +Y)
  for (let s = 0; s < segments; s++) {
    const next = (s + 1) % segments;
    indices.push(0, 1 + next, 1 + s);
  }

  // Ring quads
  for (let r = 1; r < rings; r++) {
    const rowStart = 1 + (r - 1) * segments;
    const nextRowStart = 1 + r * segments;
    for (let s = 0; s < segments; s++) {
      const next = (s + 1) % segments;
      const a = rowStart + s;
      const b = rowStart + next;
      const c = nextRowStart + s;
      const d = nextRowStart + next;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createDiscPathGeometry(
  zone: ZoneId,
  cx: number,
  cz: number,
  radius: number,
  rings = 10,
  segments = 48,
  yOffset = 0.032
): THREE.BufferGeometry {
  const vertCount = 1 + rings * segments;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  positions[0] = cx;
  positions[1] = groundHeightAt(zone, cx, cz) + yOffset;
  positions[2] = cz;
  uvs[0] = 0.5;
  uvs[1] = 0.5;

  for (let r = 1; r <= rings; r++) {
    const frac = r / rings;
    const rad = frac * radius;
    // Soft beveled outer skirt so path melts smoothly into grass
    const skirtLift = frac < 0.84 ? yOffset : THREE.MathUtils.lerp(yOffset, -0.02, (frac - 0.84) / 0.16);
    for (let s = 0; s < segments; s++) {
      const theta = (s / segments) * Math.PI * 2;
      const x = cx + Math.cos(theta) * rad;
      const z = cz + Math.sin(theta) * rad;
      const idx = 1 + (r - 1) * segments + s;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = groundHeightAt(zone, x, z) + skirtLift;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = 0.5 + x / (radius * 2);
      uvs[idx * 2 + 1] = 0.5 + z / (radius * 2);
    }
  }

  for (let s = 0; s < segments; s++) {
    const next = (s + 1) % segments;
    indices.push(0, 1 + next, 1 + s);
  }
  for (let r = 1; r < rings; r++) {
    const rowStart = 1 + (r - 1) * segments;
    const nextRowStart = 1 + r * segments;
    for (let s = 0; s < segments; s++) {
      const next = (s + 1) % segments;
      const a = rowStart + s;
      const b = rowStart + next;
      const c = nextRowStart + s;
      const d = nextRowStart + next;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createTerrainPathRibbon(
  zone: ZoneId,
  pathFn: (t: number) => { x: number; z: number },
  halfWidth: number,
  lengthSteps = 44,
  widthSteps = 6,
  yOffset = 0.028,
  worldUvSpan: number | null = null
): THREE.BufferGeometry {
  const cols = widthSteps + 1;
  const rows = lengthSteps + 1;
  const vertCount = rows * cols;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i <= lengthSteps; i++) {
    const t = i / lengthSteps;
    const p = pathFn(t);
    const pPrev = pathFn(Math.max(0, t - 0.01));
    const pNext = pathFn(Math.min(1, t + 0.01));
    const tx = pNext.x - pPrev.x;
    const tz = pNext.z - pPrev.z;
    const len = Math.hypot(tx, tz) || 1;
    // Perpendicular right vector on XZ plane
    const nx = -tz / len;
    const nz = tx / len;

    for (let j = 0; j <= widthSteps; j++) {
      const u = j / widthSteps; // 0..1 across width
      const side = (u - 0.5) * 2; // -1..1
      // Taper ends slightly and bevel edges into ground
      const edgeFade = Math.abs(side);
      const lift =
        edgeFade < 0.72
          ? yOffset
          : THREE.MathUtils.lerp(yOffset, -0.02, (edgeFade - 0.72) / 0.28);
      const x = p.x + nx * side * halfWidth;
      const z = p.z + nz * side * halfWidth;
      const idx = i * cols + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = groundHeightAt(zone, x, z) + lift;
      positions[idx * 3 + 2] = z;
      if (worldUvSpan) {
        uvs[idx * 2] = 0.5 + x / worldUvSpan;
        uvs[idx * 2 + 1] = 0.5 + z / worldUvSpan;
      } else {
        uvs[idx * 2] = t * 4;
        uvs[idx * 2 + 1] = u;
      }
    }
  }

  for (let i = 0; i < lengthSteps; i++) {
    for (let j = 0; j < widthSteps; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function createInstancedGrass(
  zone: ZoneId,
  count: number,
  radius: number,
  excludeFn: (x: number, z: number) => boolean
): {
  mesh: THREE.InstancedMesh;
  transforms: { x: number; y: number; z: number; scale: number; rotY: number }[];
} {
  const bladeGeo = new THREE.ConeGeometry(0.12, 0.48, 4);
  bladeGeo.translate(0, 0.24, 0);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0,
  });

  const transforms: { x: number; y: number; z: number; scale: number; rotY: number }[] = [];
  let attempts = 0;
  while (transforms.length < count && attempts < count * 8) {
    attempts++;
    const angle = hash01(attempts * 1.37) * Math.PI * 2;
    const r = Math.sqrt(hash01(attempts * 2.91)) * (radius - 1.5);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    if (excludeFn(x, z)) continue;
    const y = groundHeightAt(zone, x, z);
    const scale = 0.72 + hash01(attempts * 4.13) * 0.55;
    transforms.push({ x, y, z, scale, rotY: angle });
  }

  const mesh = new THREE.InstancedMesh(bladeGeo, bladeMat, transforms.length);
  mesh.receiveShadow = true;

  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    _dummy.position.set(t.x, t.y, t.z);
    _dummy.rotation.set(0, t.rotY, 0);
    _dummy.scale.setScalar(t.scale);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);

    if (zone === 'haven') {
      // Mix lush meadow green blades with occasional wildflower pops
      if (i % 9 === 0) {
        _color.setHex(i % 18 === 0 ? 0xf5c962 : 0xf294a5);
      } else {
        _color.setHSL(0.34 + (i % 5) * 0.014, 0.48, 0.34 + (i % 3) * 0.05);
      }
    } else {
      if (i % 11 === 0) {
        _color.setHex(0x8be8cb);
      } else {
        _color.setHSL(0.39 + (i % 6) * 0.015, 0.5, 0.28 + (i % 4) * 0.04);
      }
    }
    mesh.setColorAt(i, _color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();

  return { mesh, transforms };
}

function createMovingClouds(): THREE.Group {
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0,
    transparent: true,
    opacity: 0.88,
  });

  for (let i = 0; i < 7; i++) {
    const cluster = new THREE.Group();
    const angle = (i / 7) * Math.PI * 2;
    const dist = 24 + (i % 3) * 10;
    cluster.position.set(Math.cos(angle) * dist, 18 + (i % 3) * 2.5, Math.sin(angle) * dist);
    const puffOffsets = [
      { x: 0, y: 0, z: 0, r: 2.3 },
      { x: -1.8, y: -0.35, z: 0.3, r: 1.65 },
      { x: 1.9, y: -0.25, z: -0.2, r: 1.75 },
    ];
    for (const p of puffOffsets) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(p.r, 10, 8), cloudMat);
      puff.position.set(p.x, p.y, p.z);
      puff.scale.set(1.3, 0.72, 1.0);
      cluster.add(puff);
    }
    clouds.add(cluster);
  }
  return clouds;
}

function createPooledParticles(
  count: number,
  radius: number,
  colorHex: number
): {
  mesh: THREE.InstancedMesh;
  data: { x: number; y: number; z: number; speed: number; phase: number; radius: number }[];
} {
  const geo = new THREE.OctahedronGeometry(0.085, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.85,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const data: { x: number; y: number; z: number; speed: number; phase: number; radius: number }[] =
    [];
  for (let i = 0; i < count; i++) {
    const a = i * 2.3999;
    const dist = Math.sqrt((i + 0.5) / count) * (radius - 3);
    data.push({
      x: Math.cos(a) * dist,
      y: 0.8 + (i % 6) * 0.45,
      z: Math.sin(a) * dist,
      speed: 0.5 + (i % 5) * 0.16,
      phase: i * 0.77,
      radius: 0.35 + (i % 4) * 0.18,
    });
  }
  return { mesh, data };
}

function addBoulderRing(
  group: THREE.Group,
  zone: ZoneId,
  radius: number,
  count: number,
  rockColor: number,
  skipAngles: { angle: number; width: number }[] = []
): void {
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.92 });
  const positions: { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }[] = [];

  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const isSkipped = skipAngles.some((s) => {
      let diff = Math.abs(a - s.angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      return diff < s.width;
    });
    if (isSkipped) continue;

    const r = radius + 0.6 + (i % 3) * 0.7;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = groundHeightAt(zone, x, z) + 0.3;
    const s = 1.0 + (i % 4) * 0.35;
    positions.push({ x, y, z, sx: s * 1.2, sy: s * 0.85, sz: s, ry: a * 1.7 });
  }

  const inst = new THREE.InstancedMesh(rockGeo, rockMat, positions.length);
  inst.castShadow = true;
  inst.receiveShadow = true;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    _dummy.position.set(p.x, p.y, p.z);
    _dummy.rotation.set(0, p.ry, 0);
    _dummy.scale.set(p.sx, p.sy, p.sz);
    _dummy.updateMatrix();
    inst.setMatrixAt(i, _dummy.matrix);
    _color.setHex(rockColor).offsetHSL(0, 0, ((i % 3) - 1) * 0.04);
    inst.setColorAt(i, _color);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  group.add(inst);
}

function createQuestMarker3D(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffd43b,
    emissive: 0xf59f00,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), mat);
  bar.position.y = 0.28;
  const dot = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mat);
  dot.position.y = -0.02;
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.03, 6, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.78 })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.14;
  g.add(bar, dot, halo);
  g.visible = false;
  return g;
}

export function buildZoneScene(
  zoneId: ZoneId,
  textures: ProceduralTexturePack,
  openedChests: readonly string[],
  ancientTreeRestored: boolean,
  savedResourceNodes: Readonly<Record<string, SavedResourceNodeState>>,
  bossDefeated: boolean,
  isSoftwareGl: boolean,
  initialFarmPlots: readonly FarmPlotState[] = [],
  playerName = 'Lữ Khách'
): BuiltZone {
  const radius = ZONE_RADIUS_MAP[zoneId];
  const group = new THREE.Group();
  const colliders: Collider[] = [];
  const interactables: InteractablePrompt[] = [];
  const minimapLandmarks: MinimapLandmark[] = [];
  const occludables: THREE.Mesh[] = [];
  const farmPlotVisuals: ZoneFarmPlotVisual[] = [];
  const npcs: ZoneNpcActor[] = [];
  const questMarkers = new Map<string, THREE.Group>();
  const portals: ZonePortalVisual[] = [];
  const chests: ZoneChestVisual[] = [];
  const resourceNodes = buildZoneResourceNodes(zoneId, savedResourceNodes);
  const resourceVisuals: ZoneResourceVisual[] = [];
  const lanternBulbs: THREE.MeshStandardMaterial[] = [];

  const registerOccludables = (rootObj: THREE.Object3D) => {
    rootObj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && child.userData.occludable) {
        occludables.push(child as THREE.Mesh);
      }
    });
  };

  let waterMesh: THREE.Mesh | null = null;
  let cloudsGroup: THREE.Group | null = null;
  let grassMesh: THREE.InstancedMesh | null = null;
  let grassBaseTransforms: { x: number; y: number; z: number; scale: number; rotY: number }[] = [];

  // Shared High-Resolution Smooth Terrain Mesh
  const terrainGeo = createTerrainGeometry(
    zoneId,
    radius,
    isSoftwareGl ? 24 : 48,
    isSoftwareGl ? 44 : 84
  );
  const groundTex =
    zoneId === 'haven'
      ? textures.grassMap
      : zoneId === 'forest'
      ? textures.forestFloorMap
      : textures.caveStoneMap;

  const terrainMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    bumpMap: isSoftwareGl ? null : textures.bumpNoiseMap,
    bumpScale: zoneId === 'cave' ? 0.042 : 0.028,
    color: 0xffffff,
    vertexColors: true,
    roughness: zoneId === 'cave' ? 0.74 : 0.88,
    metalness: zoneId === 'cave' ? 0.06 : 0.01,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  if (zoneId === 'haven') {
    // Surrounding serene ocean water lapping onto the sandy island shore
    const seaGeo = new THREE.RingGeometry(radius - 1.5, 135, 72);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0x3ea6c2,
          roughness: 0.22,
          metalness: 0.06,
          transparent: true,
          opacity: 0.9,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x3ea6c2,
          roughness: 0.16,
          metalness: 0.06,
          clearcoat: 0.85,
          transparent: true,
          opacity: 0.9,
        });
    waterMesh = new THREE.Mesh(seaGeo, seaMat);
    waterMesh.position.y = -0.78;
    group.add(waterMesh);

    // Subtle sea-foam shoreline ring
    const foamGeo = new THREE.RingGeometry(radius + 2.1, radius + 3.4, 72);
    foamGeo.rotateX(-Math.PI / 2);
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xe6f9ff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const foamRing = new THREE.Mesh(foamGeo, foamMat);
    foamRing.position.y = -0.74;
    group.add(foamRing);

    // Terrain-hugging sculpted cobblestone plaza & village footpaths (no blocky slab edges)
    const cobbleMat = new THREE.MeshStandardMaterial({
      map: textures.cobbleMap,
      bumpMap: isSoftwareGl ? null : textures.bumpNoiseMap,
      bumpScale: 0.022,
      color: 0xffffff,
      roughness: 0.84,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const plazaGeo = createDiscPathGeometry('haven', 0, 0, 9.4, 10, 48, 0.032).toNonIndexed();
    const eastPathGeo = createTerrainPathRibbon(
      'haven',
      (t) => ({ x: 8.6 + t * 14.0, z: Math.sin(t * Math.PI) * 0.45 }),
      1.7,
      28,
      6,
      0.03,
      18.8
    ).toNonIndexed();
    const northPathGeo = createTerrainPathRibbon(
      'haven',
      (t) => ({ x: 0, z: -8.6 - t * 6.0 }),
      1.6,
      16,
      6,
      0.03,
      18.8
    ).toNonIndexed();
    const cottagePathGeo = createTerrainPathRibbon(
      'haven',
      (t) => ({ x: -7.5 - t * 4.2, z: -2.2 - t * 1.1 }),
      1.15,
      14,
      5,
      0.028,
      18.8
    ).toNonIndexed();
    const gardenPathGeo = createTerrainPathRibbon(
      'haven',
      (t) => ({ x: -6.2 - t * 4.6, z: 5.0 + t * 2.8 }),
      1.15,
      14,
      5,
      0.028,
      18.8
    ).toNonIndexed();
    const mergedCobble = mergeGeometries(
      [plazaGeo, eastPathGeo, northPathGeo, cottagePathGeo, gardenPathGeo],
      false
    );
    plazaGeo.dispose();
    eastPathGeo.dispose();
    northPathGeo.dispose();
    cottagePathGeo.dispose();
    gardenPathGeo.dispose();
    const cobbleMesh = new THREE.Mesh(mergedCobble, cobbleMat);
    cobbleMesh.receiveShadow = true;
    group.add(cobbleMesh);

    // Central Village Fountain
    const fountain = createFountainModel();
    fountain.position.set(0, 0.04, 0);
    group.add(fountain);
    colliders.push({ kind: 'circle', x: 0, z: 0, radius: 2.35, label: 'Đài Phun Nước' });

    // Ancient Central Heartwood Tree (North Landmark)
    const ancientTree = createAncientTreeModel(ancientTreeRestored);
    ancientTree.position.set(0, groundHeightAt('haven', 0, -14.5), -14.5);
    group.add(ancientTree);
    const treeMarker = createQuestMarker3D();
    treeMarker.position.set(0, groundHeightAt('haven', 0, -14.5) + 4.8, -14.5);
    group.add(treeMarker);
    questMarkers.set('ancient_tree', treeMarker);
    colliders.push({ kind: 'circle', x: 0, z: -14.5, radius: 2.2, label: 'Cây Cổ Thụ Tâm Linh' });
    interactables.push({
      id: 'ancient_tree',
      kind: 'ancient_tree',
      label: 'Cây Cổ Thụ Tâm Linh',
      actionText: ancientTreeRestored
        ? 'Cây Cổ Thụ & Hiến Mảnh Mana'
        : 'Hiến Mảnh Mana / Khôi Phục Cây Cổ Thụ',
      npcId: 'ancient_tree',
      worldX: 0,
      worldZ: -11.5,
    });
    minimapLandmarks.push({
      id: 'ancient_tree',
      kind: 'landmark',
      label: 'Cây Cổ Thụ',
      x: 0,
      z: -14.5,
      color: '#ffd166',
    });

    // Player's Cozy Cottage (West-North) -> Dynamic Inn (Rest & Time Skip)
    const innOwnerLabel = `Nhà Nghỉ Của ${playerName}`;
    const playerHouse = createCottageModel(textures.woodMap, 0xc96f53);
    playerHouse.position.set(-13.5, groundHeightAt('haven', -13.5, -6.5), -6.5);
    playerHouse.rotation.y = 0.55;
    group.add(playerHouse);
    registerOccludables(playerHouse);
    colliders.push({ kind: 'circle', x: -13.5, z: -6.5, radius: 3.3, label: innOwnerLabel });
    interactables.push({
      id: 'haven_inn_door',
      kind: 'inn',
      label: innOwnerLabel,
      actionText: 'Nghỉ Ngơi & Đổi Thời Gian',
      worldX: -11.4,
      worldZ: -3.1,
    });
    minimapLandmarks.push({
      id: 'home',
      kind: 'house',
      label: `Nhà Nghỉ ${playerName}`,
      x: -13.5,
      z: -6.5,
      color: '#f4a261',
    });

    // Villager Cottage (North-East) -> Elysia Codex Library
    const villagerHouse = createCottageModel(textures.woodMap, 0x5c8b6e);
    villagerHouse.position.set(12.5, groundHeightAt('haven', 12.5, -10.5), -10.5);
    villagerHouse.rotation.y = -0.65;
    group.add(villagerHouse);
    registerOccludables(villagerHouse);
    colliders.push({ kind: 'circle', x: 12.5, z: -10.5, radius: 3.3, label: 'Thư Viện Sổ Tay Elysia' });
    interactables.push({
      id: 'haven_codex_door',
      kind: 'codex',
      label: 'Thư Viện Sổ Tay Elysia',
      actionText: 'Đọc Sổ Tay Elysia',
      worldX: 10.1,
      worldZ: -7.3,
    });
    minimapLandmarks.push({
      id: 'haven_codex',
      kind: 'house',
      label: 'Sổ Tay Elysia',
      x: 12.5,
      z: -10.5,
      color: '#62c48c',
    });

    // Shop Stall (South-East) -> Finn's Market
    const shop = createShopStallModel(textures.woodMap);
    shop.position.set(9.5, groundHeightAt('haven', 9.5, 9.2), 9.2);
    shop.rotation.y = -2.4;
    group.add(shop);
    colliders.push({ kind: 'circle', x: 9.5, z: 9.2, radius: 2.0, label: 'Sạp Chợ Finn' });
    interactables.push({
      id: 'haven_shop_stall',
      kind: 'shop',
      label: 'Sạp Chợ Của Finn',
      actionText: 'Mua Bán Tại Sạp Chợ',
      worldX: 9.5,
      worldZ: 9.2,
    });
    minimapLandmarks.push({
      id: 'haven_shop',
      kind: 'landmark',
      label: 'Sạp Chợ',
      x: 9.5,
      z: 9.2,
      color: '#f7a072',
    });

    // Crafting Bench -> Blacksmith Anvil
    const bench = createCraftingBenchModel(textures.woodMap);
    bench.position.set(-8.5, groundHeightAt('haven', -8.5, 0.8), 0.8);
    bench.rotation.y = 0.95;
    group.add(bench);
    colliders.push({ kind: 'circle', x: -8.5, z: 0.8, radius: 1.35, label: 'Bàn Rèn Chế Tạo' });
    interactables.push({
      id: 'haven_crafting_bench',
      kind: 'crafting',
      label: 'Bàn Rèn Làng Thiên Đường',
      actionText: 'Chế Tạo Trang Bị & Thuốc',
      worldX: -8.5,
      worldZ: 0.8,
    });
    minimapLandmarks.push({
      id: 'haven_workbench',
      kind: 'landmark',
      label: 'Bàn Rèn',
      x: -8.5,
      z: 0.8,
      color: '#b8c4cf',
    });

    // Farming Plots (South-West Garden near Mira)
    const farmConfigs: [string, string, number, number][] = [
      ['plot_west', 'Luống Vườn Tây', -13.2, 8.8],
      ['plot_east', 'Luống Vườn Đông', -9.2, 11.4],
    ];
    for (const [plotId, plotLabel, fx, fz] of farmConfigs) {
      const plotVisual = createFarmPlotModel(textures.woodMap);
      plotVisual.group.position.set(fx, groundHeightAt('haven', fx, fz), fz);
      group.add(plotVisual.group);
      farmPlotVisuals.push({ plotId, visual: plotVisual });
      colliders.push({ kind: 'circle', x: fx, z: fz, radius: 1.8, label: plotLabel });
      interactables.push({
        id: `farm_${plotId}`,
        kind: 'farm_plot',
        label: plotLabel,
        actionText: `Trồng Trọt (${plotLabel})`,
        plotId,
        worldX: fx,
        worldZ: fz,
      });
    }

    // Lantern Posts around Plaza & Roads
    const lanternCoords: [number, number, number][] = [
      [-5.5, 5.5, 0.8],
      [5.5, 5.5, -2.4],
      [-5.5, -5.5, -0.8],
      [5.5, -5.5, 2.4],
      [18.5, 2.4, -1.5],
      [18.5, -2.4, 1.5],
    ];
    for (const [lx, lz, ry] of lanternCoords) {
      const lantern = createLanternPostModel();
      lantern.group.position.set(lx, groundHeightAt('haven', lx, lz), lz);
      lantern.group.rotation.y = ry;
      group.add(lantern.group);
      lanternBulbs.push(lantern.bulbMat);
      colliders.push({ kind: 'circle', x: lx, z: lz, radius: 0.35 });
    }

    // NPCs in Haven Village: Elder Rowan, Mira, Finn
    const npcConfigs: {
      id: string;
      x: number;
      z: number;
      yaw: number;
      tunic: number;
      cloak: number;
      hair: number;
      variant: 'elder' | 'gardener' | 'explorer';
      label: string;
    }[] = [
      {
        id: 'elder_rowan',
        x: -3.2,
        z: -3.8,
        yaw: 0.45,
        tunic: 0x4c7c66,
        cloak: 0xd9a84e,
        hair: 0xe6e8eb,
        variant: 'elder',
        label: 'Trưởng Lão Rowan',
      },
      {
        id: 'mira_gardener',
        x: -10.5,
        z: 6.2,
        yaw: 1.15,
        tunic: 0x87b36b,
        cloak: 0xe8b468,
        hair: 0x6e442c,
        variant: 'gardener',
        label: 'Mira',
      },
      {
        id: 'finn_explorer',
        x: 13.8,
        z: 2.8,
        yaw: -1.35,
        tunic: 0x4b779e,
        cloak: 0xc95e4c,
        hair: 0x473022,
        variant: 'explorer',
        label: 'Finn',
      },
    ];

    for (const cfg of npcConfigs) {
      const model = createCharacterModel({
        tunicColor: cfg.tunic,
        cloakColor: cfg.cloak,
        hairColor: cfg.hair,
        variant: cfg.variant,
        contactShadowMap: textures.contactShadowMap,
      });
      model.group.position.set(cfg.x, groundHeightAt('haven', cfg.x, cfg.z), cfg.z);
      model.group.rotation.y = cfg.yaw;
      group.add(model.group);
      const marker = createQuestMarker3D();
      marker.position.set(cfg.x, groundHeightAt('haven', cfg.x, cfg.z) + 2.35, cfg.z);
      group.add(marker);
      questMarkers.set(cfg.id, marker);
      colliders.push({ kind: 'circle', x: cfg.x, z: cfg.z, radius: 0.55, label: cfg.label });
      interactables.push({
        id: cfg.id,
        kind: 'npc',
        label: cfg.label,
        actionText: `Trò chuyện với ${cfg.label}`,
        npcId: cfg.id,
        worldX: cfg.x,
        worldZ: cfg.z,
      });
      minimapLandmarks.push({
        id: cfg.id,
        kind: 'npc',
        label: cfg.label,
        x: cfg.x,
        z: cfg.z,
        color: '#8ce99a',
      });
      npcs.push({
        id: cfg.id,
        model,
        baseYaw: cfg.yaw,
        facingOverrideYaw: null,
        phaseOffset: Math.abs(cfg.x) * 0.7,
      });
    }

    // East Portal -> Whispering Forest
    const forestPortal = createPortalGateModel(0x4be3ac);
    forestPortal.group.position.set(22.5, groundHeightAt('haven', 22.5, 0), 0);
    forestPortal.group.rotation.y = Math.PI / 2;
    group.add(forestPortal.group);
    portals.push({ ring: forestPortal.ring, disc: forestPortal.disc });
    colliders.push({ kind: 'circle', x: 22.5, z: -1.65, radius: 0.55 });
    colliders.push({ kind: 'circle', x: 22.5, z: 1.65, radius: 0.55 });
    interactables.push({
      id: 'portal_haven_to_forest',
      kind: 'portal',
      label: 'Cổng Rừng Thì Thầm',
      actionText: 'Vào Rừng Thì Thầm',
      targetZone: 'forest',
      spawnX: -24,
      spawnZ: 0,
      worldX: 22.5,
      worldZ: 0,
    });
    minimapLandmarks.push({
      id: 'portal_forest',
      kind: 'portal',
      label: 'Rừng Thì Thầm',
      x: 22.5,
      z: 0,
      color: '#4be3ac',
    });

    // Stylized Trees framing Haven Village perimeter
    const treePlacements: [number, number, 'oak' | 'pine' | 'blossom', number][] = [
      [-21, -15, 'oak', 1.15],
      [-24, -4, 'blossom', 1.05],
      [-22, 12, 'oak', 1.1],
      [-15, 22, 'pine', 1.2],
      [-4, 24, 'blossom', 1.0],
      [14, 21, 'oak', 1.12],
      [22, 14, 'pine', 1.15],
      [21, -16, 'blossom', 1.08],
      [10, -23, 'oak', 1.18],
      [-9, -22, 'pine', 1.2],
      [4, -24, 'oak', 1.05],
    ];
    for (const [tx, tz, variant, sc] of treePlacements) {
      const tree = createStylizedTreeModel(variant, sc);
      tree.position.set(tx, groundHeightAt('haven', tx, tz), tz);
      group.add(tree);
      registerOccludables(tree);
      colliders.push({ kind: 'circle', x: tx, z: tz, radius: 0.85 * sc });
    }

    // Haven South-West Ocean Fishing Pier
    const havenPier = createFishingPierModel(textures.woodMap);
    const havenPierX = -19.8;
    const havenPierZ = 23.8;
    havenPier.group.position.set(havenPierX, -0.32, havenPierZ);
    havenPier.group.rotation.y = Math.atan2(havenPierX, havenPierZ);
    group.add(havenPier.group);
    lanternBulbs.push(havenPier.bulbMat);
    interactables.push({
      id: 'haven_fishing_pier',
      kind: 'fishing',
      label: 'Cầu Gỗ Câu Cá Làng',
      actionText: 'Câu Cá Thư Giãn',
      worldX: -19.0,
      worldZ: 22.8,
    });
    minimapLandmarks.push({
      id: 'haven_fishing',
      kind: 'fishing',
      label: 'Câu Cá',
      x: -19.0,
      z: 22.8,
      color: '#5ec8f2',
    });

    addBoulderRing(group, 'haven', radius - 1.5, 22, 0x8f989e, [
      { angle: 0, width: 0.25 },
      { angle: Math.PI * 0.72, width: 0.28 },
    ]);
    cloudsGroup = createMovingClouds();
    group.add(cloudsGroup);

    const grass = createInstancedGrass('haven', 220, radius - 2, (x, z) => {
      const r = Math.hypot(x, z);
      return r < 9.8 || (x > 6 && Math.abs(z) < 2.2) || (Math.abs(x) < 2.4 && z < -2 && z > -15);
    });
    grassMesh = grass.mesh;
    grassBaseTransforms = grass.transforms;
    group.add(grassMesh);
  } else if (zoneId === 'forest') {
    // Forest Woodland Stream / Pond (East-South curve) nestled into smooth carved basin
    const pondGeo = new THREE.CircleGeometry(7.2, 48);
    pondGeo.rotateX(-Math.PI / 2);
    const pondMat = isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0x35969c,
          roughness: 0.18,
          metalness: 0.04,
          transparent: true,
          opacity: 0.88,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x35969c,
          roughness: 0.14,
          clearcoat: 0.9,
          transparent: true,
          opacity: 0.88,
        });
    waterMesh = new THREE.Mesh(pondGeo, pondMat);
    waterMesh.position.set(11, -0.05, 13);
    group.add(waterMesh);

    // Soft mossy shoreline ripple ring around Forest Pond
    const pondRimGeo = new THREE.RingGeometry(6.8, 7.35, 48);
    pondRimGeo.rotateX(-Math.PI / 2);
    const pondRimMat = new THREE.MeshBasicMaterial({
      color: 0x9ef0eb,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const pondRim = new THREE.Mesh(pondRimGeo, pondRimMat);
    pondRim.position.set(11, -0.03, 13);
    group.add(pondRim);
    colliders.push({ kind: 'circle', x: 11, z: 13, radius: 6.4, label: 'Forest Spring' });

    // Forest Pond Fishing Pier
    const forestPier = createFishingPierModel(textures.woodMap);
    forestPier.group.position.set(5.2, -0.14, 11.8);
    forestPier.group.rotation.y = Math.atan2(11 - 5.2, 13 - 11.8);
    group.add(forestPier.group);
    lanternBulbs.push(forestPier.bulbMat);
    interactables.push({
      id: 'forest_fishing_pier',
      kind: 'fishing',
      label: 'Bến Câu Hồ Linh Khí',
      actionText: 'Câu Cá Hồ Rừng',
      worldX: 5.0,
      worldZ: 11.8,
    });
    minimapLandmarks.push({
      id: 'forest_fishing',
      kind: 'fishing',
      label: 'Câu Cá',
      x: 5.0,
      z: 11.8,
      color: '#5ec8f2',
    });

    // Smooth winding terrain-hugging Dirt Trails (no flat floating BoxGeometry)
    const trailMat = new THREE.MeshStandardMaterial({
      map: textures.dirtTrailMap,
      bumpMap: isSoftwareGl ? null : textures.bumpNoiseMap,
      bumpScale: 0.025,
      color: 0xffffff,
      roughness: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mainTrailGeo = createTerrainPathRibbon(
      'forest',
      (t) => {
        const x = -29 + t * 50;
        return { x, z: Math.sin(x * 0.14) * 1.15 };
      },
      1.95,
      54,
      6,
      0.028
    ).toNonIndexed();
    const northTrailGeo = createTerrainPathRibbon(
      'forest',
      (t) => {
        const z = 0.5 - t * 29.5;
        return { x: 4 - Math.sin(z * 0.14) * 0.9, z };
      },
      1.9,
      36,
      6,
      0.028
    ).toNonIndexed();
    const mergedTrail = mergeGeometries([mainTrailGeo, northTrailGeo], false);
    mainTrailGeo.dispose();
    northTrailGeo.dispose();
    const trailMesh = new THREE.Mesh(mergedTrail, trailMat);
    trailMesh.receiveShadow = true;
    group.add(trailMesh);

    // Ancient Forest Elder Oak Landmark (Center-South)
    const elderOak = createAncientTreeModel(true);
    elderOak.scale.setScalar(0.85);
    elderOak.position.set(-5, groundHeightAt('forest', -5, 12), 12);
    group.add(elderOak);
    colliders.push({ kind: 'circle', x: -5, z: 12, radius: 1.9 });

    // Secret Grove Crystal & Treasure Chest (North-West Hidden Clearing)
    const groveCrystal = createCrystalClusterModel(0x52f2c8, 1.1, isSoftwareGl);
    groveCrystal.position.set(-19, groundHeightAt('forest', -19, -18), -18);
    group.add(groveCrystal);
    colliders.push({ kind: 'circle', x: -19, z: -18, radius: 1.1 });

    const chestId = 'forest_secret_chest';
    const isOpened = openedChests.includes(chestId);
    const chestGroup = createTreasureChestModel(isOpened);
    chestGroup.position.set(-16.5, groundHeightAt('forest', -16.5, -16.5), -16.5);
    chestGroup.rotation.y = 0.7;
    group.add(chestGroup);
    chests.push({
      chestId,
      x: -16.5,
      z: -16.5,
      meshGroup: chestGroup,
      opened: isOpened,
    });
    colliders.push({ kind: 'circle', x: -16.5, z: -16.5, radius: 0.7 });
    if (!isOpened) {
      interactables.push({
        id: chestId,
        kind: 'chest',
        label: 'Rương Báu Rêu Phong',
        actionText: 'Mở Rương Kho Báu',
        chestId,
        worldX: -16.5,
        worldZ: -16.5,
      });
    }
    minimapLandmarks.push({
      id: chestId,
      kind: 'chest',
      label: 'Rương Kho Báu',
      x: -16.5,
      z: -16.5,
      color: '#ffd166',
    });

    // West Portal -> Back to Haven Village
    const havenPortal = createPortalGateModel(0x7ee88e);
    havenPortal.group.position.set(-29, groundHeightAt('forest', -29, 0), 0);
    havenPortal.group.rotation.y = Math.PI / 2;
    group.add(havenPortal.group);
    portals.push({ ring: havenPortal.ring, disc: havenPortal.disc });
    interactables.push({
      id: 'portal_forest_to_haven',
      kind: 'portal',
      label: 'Cổng Làng Thiên Đường',
      actionText: 'Về Làng Thiên Đường',
      targetZone: 'haven',
      spawnX: 18.5,
      spawnZ: 0,
      worldX: -29,
      worldZ: 0,
    });
    minimapLandmarks.push({
      id: 'portal_haven',
      kind: 'portal',
      label: 'Làng Thiên Đường',
      x: -29,
      z: 0,
      color: '#7ee88e',
    });

    // North Portal -> Crystal Cave
    const cavePortal = createPortalGateModel(0x63d5ff);
    cavePortal.group.position.set(4, groundHeightAt('forest', 4, -29), -29);
    group.add(cavePortal.group);
    portals.push({ ring: cavePortal.ring, disc: cavePortal.disc });
    interactables.push({
      id: 'portal_forest_to_cave',
      kind: 'portal',
      label: 'Lối Vào Hang Pha Lê',
      actionText: 'Vào Hang Pha Lê',
      targetZone: 'cave',
      spawnX: 0,
      spawnZ: 20,
      worldX: 4,
      worldZ: -29,
    });
    minimapLandmarks.push({
      id: 'portal_cave',
      kind: 'portal',
      label: 'Hang Pha Lê',
      x: 4,
      z: -29,
      color: '#63d5ff',
    });

    // Forest Trees (rich enchanted grove)
    const forestTrees: [number, number, 'oak' | 'pine' | 'blossom', number][] = [
      [-21, -8, 'pine', 1.25],
      [-14, -7, 'oak', 1.1],
      [-8, -11, 'pine', 1.3],
      [-24, 9, 'oak', 1.2],
      [-16, 10, 'pine', 1.15],
      [-14, 21, 'blossom', 1.1],
      [6, 7, 'oak', 1.05],
      [18, -7, 'pine', 1.25],
      [24, 4, 'oak', 1.15],
      [21, -18, 'pine', 1.3],
      [14, -22, 'oak', 1.1],
      [-6, -24, 'pine', 1.25],
      [-25, -20, 'oak', 1.2],
      [2, 24, 'pine', 1.2],
      [25, 18, 'oak', 1.15],
    ];
    for (const [tx, tz, v, sc] of forestTrees) {
      const tree = createStylizedTreeModel(v, sc);
      tree.position.set(tx, groundHeightAt('forest', tx, tz), tz);
      group.add(tree);
      registerOccludables(tree);
      colliders.push({ kind: 'circle', x: tx, z: tz, radius: 0.9 * sc });
    }

    // Forest Lanterns guiding paths
    for (const [lx, lz] of [
      [-22, 2.5],
      [-8, 2.5],
      [6.5, -10],
      [6.5, -22],
    ]) {
      const lantern = createLanternPostModel();
      lantern.group.position.set(lx, groundHeightAt('forest', lx, lz), lz);
      group.add(lantern.group);
      lanternBulbs.push(lantern.bulbMat);
      colliders.push({ kind: 'circle', x: lx, z: lz, radius: 0.35 });
    }

    addBoulderRing(group, 'forest', radius - 1.5, 24, 0x677570, [
      { angle: Math.PI, width: 0.25 },
      { angle: -Math.PI / 2, width: 0.28 },
    ]);
    cloudsGroup = createMovingClouds();
    group.add(cloudsGroup);

    const grass = createInstancedGrass('forest', 260, radius - 2, (x, z) => {
      const nearMainTrail = Math.abs(z) < 2.2 && x < 24;
      const nearNorthTrail = Math.abs(x - 4) < 2.2 && z < 0;
      const inPond = Math.hypot(x - 11, z - 13) < 7.4;
      return nearMainTrail || nearNorthTrail || inPond;
    });
    grassMesh = grass.mesh;
    grassBaseTransforms = grass.transforms;
    group.add(grassMesh);
  } else {
    // Crystal Cave
    // Glowing subterranean mana pool (East) nestled cleanly inside carved basin
    const poolGeo = new THREE.CircleGeometry(5.6, 48);
    poolGeo.rotateX(-Math.PI / 2);
    const poolMat = isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0x3ec8f2,
          emissive: 0x1a78a8,
          emissiveIntensity: 0.45,
          roughness: 0.14,
          metalness: 0.04,
          transparent: true,
          opacity: 0.9,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x3ec8f2,
          emissive: 0x1a78a8,
          emissiveIntensity: 0.45,
          roughness: 0.1,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.9,
        });
    waterMesh = new THREE.Mesh(poolGeo, poolMat);
    waterMesh.position.set(14, 0.04, 4);
    group.add(waterMesh);

    const poolRimGeo = new THREE.RingGeometry(5.35, 5.85, 48);
    poolRimGeo.rotateX(-Math.PI / 2);
    const poolRimMat = new THREE.MeshBasicMaterial({
      color: 0x74eeff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const poolRim = new THREE.Mesh(poolRimGeo, poolRimMat);
    poolRim.position.set(14, 0.06, 4);
    group.add(poolRim);
    colliders.push({ kind: 'circle', x: 14, z: 4, radius: 5.2, label: 'Mana Pool' });

    // Crystal Guardian Shrine Altar (North Center)
    const shrine = createShrineAltarModel(isSoftwareGl);
    shrine.position.set(0, groundHeightAt('cave', 0, -10.5), -10.5);
    group.add(shrine);
    const shrineMarker = createQuestMarker3D();
    shrineMarker.position.set(0, groundHeightAt('cave', 0, -10.5) + 3.2, -10.5);
    group.add(shrineMarker);
    questMarkers.set('crystal_shrine', shrineMarker);
    colliders.push({ kind: 'circle', x: 0, z: -10.5, radius: 3.3, label: 'Bàn Thờ Pha Lê' });
    interactables.push({
      id: 'crystal_shrine',
      kind: 'landmark',
      label: 'Bàn Thờ Cộng Hưởng Pha Lê',
      actionText: 'Kiểm tra Bàn Thờ Pha Lê',
      npcId: 'crystal_shrine',
      worldX: 0,
      worldZ: -6.8,
    });
    minimapLandmarks.push({
      id: 'crystal_shrine',
      kind: 'landmark',
      label: 'Bàn Thờ Pha Lê',
      x: 0,
      z: -10.5,
      color: '#74e5ff',
    });

    if (!bossDefeated) {
      minimapLandmarks.push({
        id: 'cave_boss_guardian',
        kind: 'boss',
        label: 'Boss Hộ Vệ Pha Lê',
        x: 0,
        z: -1.5,
        color: '#ff5c8a',
      });
    }

    // Cave Treasure Chest (West Alcove)
    const caveChestId = 'cave_crystal_chest';
    const isOpened = openedChests.includes(caveChestId);
    const chestGroup = createTreasureChestModel(isOpened);
    chestGroup.position.set(-15.5, groundHeightAt('cave', -15.5, -3.5), -3.5);
    chestGroup.rotation.y = 1.1;
    group.add(chestGroup);
    chests.push({
      chestId: caveChestId,
      x: -15.5,
      z: -3.5,
      meshGroup: chestGroup,
      opened: isOpened,
    });
    colliders.push({ kind: 'circle', x: -15.5, z: -3.5, radius: 0.7 });
    if (!isOpened) {
      interactables.push({
        id: caveChestId,
        kind: 'chest',
        label: 'Rương Pha Lê Cổ',
        actionText: 'Mở Rương Pha Lê',
        chestId: caveChestId,
        worldX: -15.5,
        worldZ: -3.5,
      });
    }
    minimapLandmarks.push({
      id: caveChestId,
      kind: 'chest',
      label: 'Rương Pha Lê',
      x: -15.5,
      z: -3.5,
      color: '#ffd166',
    });

    // Bioluminescent Crystal Clusters
    const crystalCoords: [number, number, number, number][] = [
      [-11, -14, 0x5be6ff, 1.35],
      [12, -13, 0xb185ff, 1.4],
      [-18, 9, 0x5be6ff, 1.25],
      [18, -5, 0x62f2c8, 1.15],
      [-7, 14, 0xb185ff, 1.1],
      [9, 17, 0x5be6ff, 1.2],
    ];
    for (const [cx, cz, col, sc] of crystalCoords) {
      const cluster = createCrystalClusterModel(col, sc, isSoftwareGl);
      cluster.position.set(cx, groundHeightAt('cave', cx, cz), cz);
      group.add(cluster);
      colliders.push({ kind: 'circle', x: cx, z: cz, radius: 0.9 * sc });
    }

    // South Portal -> Back to Whispering Forest
    const forestReturn = createPortalGateModel(0x4be3ac);
    forestReturn.group.position.set(0, groundHeightAt('cave', 0, 24.5), 24.5);
    group.add(forestReturn.group);
    portals.push({ ring: forestReturn.ring, disc: forestReturn.disc });
    interactables.push({
      id: 'portal_cave_to_forest',
      kind: 'portal',
      label: 'Lối Ra Rừng Thì Thầm',
      actionText: 'Quay Lại Rừng Thì Thầm',
      targetZone: 'forest',
      spawnX: 4,
      spawnZ: -24,
      worldX: 0,
      worldZ: 24.5,
    });
    minimapLandmarks.push({
      id: 'portal_forest_exit',
      kind: 'portal',
      label: 'Rừng Thì Thầm',
      x: 0,
      z: 24.5,
      color: '#4be3ac',
    });

    addBoulderRing(group, 'cave', radius - 1.5, 28, 0x3b4859, [
      { angle: Math.PI / 2, width: 0.25 },
    ]);
  }

  // Spawn Interactive Resource Nodes for the current zone
  for (const node of resourceNodes) {
    const visual = createResourceNodeModel(node.kind, isSoftwareGl);
    visual.group.position.set(node.x, groundHeightAt(zoneId, node.x, node.z), node.z);
    visual.activePart.visible = node.remaining > 0;
    visual.depletedPart.visible = node.remaining <= 0;
    if (node.nightOnly) {
      visual.group.visible = false;
    }
    group.add(visual.group);
    resourceVisuals.push({
      nodeId: node.id,
      visual,
      x: node.x,
      z: node.z,
      nightOnly: node.nightOnly,
    });

    if (node.kind !== 'magic_herb' && node.kind !== 'starflower') {
      colliders.push({ kind: 'circle', x: node.x, z: node.z, radius: 0.65, label: node.label });
    }
    if (node.remaining > 0) {
      interactables.push({
        id: `res_${node.id}`,
        kind: 'resource',
        label: node.label,
        actionText: `${node.actionText} (${node.remaining}/${node.maxCharges})`,
        resourceNodeId: node.id,
        worldX: node.x,
        worldZ: node.z,
      });
    }
  }

  // Floating Ambient Particles (Fireflies / Pollen / Cavern Spores)
  const particleColor =
    zoneId === 'haven' ? 0xffe699 : zoneId === 'forest' ? 0x9cf5b8 : 0x7be8ff;
  const particles = createPooledParticles(36, radius, particleColor);
  particles.mesh.computeBoundingSphere();
  group.add(particles.mesh);

  const updateAnimations = (elapsed: number, dt: number, nightFactor: number) => {
    // 1. NPC breathing, idle look, and smooth facing rotation toward player when conversing
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      const bob = Math.sin(elapsed * 2.1 + npc.phaseOffset) * 0.035;
      npc.model.bodyPivot.position.y = bob;
      npc.model.headGroup.rotation.y = Math.sin(elapsed * 0.8 + npc.phaseOffset) * 0.16;
      npc.model.leftArm.rotation.x = Math.sin(elapsed * 1.4 + npc.phaseOffset) * 0.06;
      npc.model.rightArm.rotation.x = -Math.sin(elapsed * 1.4 + npc.phaseOffset) * 0.06;

      const targetYaw = npc.facingOverrideYaw !== null ? npc.facingOverrideYaw : npc.baseYaw;
      let diff = targetYaw - npc.model.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      npc.model.group.rotation.y += diff * Math.min(1, dt * 8);
    }

    // Floating yellow [!] quest marker gentle bob + spin
    for (const [key, marker] of questMarkers) {
      if (!marker.visible) continue;
      const baseY =
        key === 'ancient_tree'
          ? groundHeightAt('haven', 0, -14.5) + 4.8
          : key === 'crystal_shrine'
          ? groundHeightAt('cave', 0, -10.5) + 3.2
          : groundHeightAt(zoneId, marker.position.x, marker.position.z) + 2.35;
      marker.position.y = baseY + Math.sin(elapsed * 3.4) * 0.14;
      marker.rotation.y = elapsed * 2.1;
    }

    // 2. Portal ring gentle spin
    for (let i = 0; i < portals.length; i++) {
      portals[i].ring.rotation.z = elapsed * 0.65;
      portals[i].disc.rotation.z = -elapsed * 0.4;
    }

    // 3. Gentle wind sway on instanced grass
    if (grassMesh && grassBaseTransforms.length > 0) {
      for (let i = 0; i < grassBaseTransforms.length; i++) {
        const t = grassBaseTransforms[i];
        const sway = Math.sin(elapsed * 2.1 + t.x * 0.35 + t.z * 0.25) * 0.16;
        _dummy.position.set(t.x, t.y, t.z);
        _dummy.rotation.set(sway, t.rotY, sway * 0.5);
        _dummy.scale.setScalar(t.scale);
        _dummy.updateMatrix();
        grassMesh.setMatrixAt(i, _dummy.matrix);
      }
      grassMesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Water ripple shimmer
    if (waterMesh) {
      waterMesh.position.y =
        (zoneId === 'haven' ? -0.78 : zoneId === 'forest' ? -0.05 : 0.04) +
        Math.sin(elapsed * 1.6) * 0.035;
    }

    // 5. Moving sky clouds
    if (cloudsGroup) {
      cloudsGroup.rotation.y = elapsed * 0.014;
    }

    // 6. Pooled floating particles (zero-GC)
    for (let i = 0; i < particles.data.length; i++) {
      const p = particles.data[i];
      const px = p.x + Math.cos(elapsed * p.speed + p.phase) * p.radius;
      const py = p.y + Math.sin(elapsed * p.speed * 1.3 + p.phase) * 0.45;
      const pz = p.z + Math.sin(elapsed * p.speed + p.phase) * p.radius;
      const pulseScale = 0.75 + 0.35 * Math.sin(elapsed * 2.4 + p.phase);
      _dummy.position.set(px, py, pz);
      _dummy.rotation.set(elapsed * 0.8, elapsed * 1.1, 0);
      _dummy.scale.setScalar(pulseScale);
      _dummy.updateMatrix();
      particles.mesh.setMatrixAt(i, _dummy.matrix);
    }
    particles.mesh.instanceMatrix.needsUpdate = true;

    // 7. Lantern glow warms up during dusk & night + night-only Starflowers
    const lanternIntensity = 0.45 + nightFactor * 1.45;
    for (let i = 0; i < lanternBulbs.length; i++) {
      lanternBulbs[i].emissiveIntensity = lanternIntensity;
    }

    const isNightBloom = nightFactor > 0.35;
    for (let i = 0; i < resourceVisuals.length; i++) {
      const rv = resourceVisuals[i];
      if (rv.nightOnly) {
        rv.visual.group.visible = isNightBloom;
      }
    }
  };

  const setQuestMarkerStates = (activeNpcIds: ReadonlySet<string>) => {
    for (const [id, marker] of questMarkers) {
      marker.visible = activeNpcIds.has(id);
    }
  };

  const markChestOpened = (chestId: string) => {
    const found = chests.find((c) => c.chestId === chestId);
    if (!found || found.opened) return;
    found.opened = true;
    group.remove(found.meshGroup);
    const replacement = createTreasureChestModel(true);
    replacement.position.copy(found.meshGroup.position);
    replacement.rotation.copy(found.meshGroup.rotation);
    group.add(replacement);
    found.meshGroup = replacement;

    const idx = interactables.findIndex((i) => i.chestId === chestId);
    if (idx >= 0) interactables.splice(idx, 1);
  };

  const syncResourceNodeVisual = (node: ResourceNodeRuntime) => {
    const found = resourceVisuals.find((v) => v.nodeId === node.id);
    if (found) {
      found.visual.activePart.visible = node.remaining > 0;
      found.visual.depletedPart.visible = node.remaining <= 0;
    }
    const promptId = `res_${node.id}`;
    const idx = interactables.findIndex((i) => i.id === promptId);
    if (node.remaining <= 0) {
      if (idx >= 0) interactables.splice(idx, 1);
    } else {
      const prompt: InteractablePrompt = {
        id: promptId,
        kind: 'resource',
        label: node.label,
        actionText: `${node.actionText} (${node.remaining}/${node.maxCharges})`,
        resourceNodeId: node.id,
        worldX: node.x,
        worldZ: node.z,
      };
      if (idx >= 0) {
        interactables[idx] = prompt;
      } else {
        interactables.push(prompt);
      }
    }
  };

  const syncFarmPlotsVisual = (plots: readonly FarmPlotState[]) => {
    for (const pv of farmPlotVisuals) {
      const state = plots.find((p) => p.id === pv.plotId);
      const stage = state?.stage ?? 'empty';
      pv.visual.seedlingGroup.visible = stage === 'seedling';
      pv.visual.growingGroup.visible = stage === 'growing';
      pv.visual.ripeGroup.visible = stage === 'ripe';
      pv.visual.soilMat.color.setHex(state?.watered ? 0x3b2416 : 0x5c3e29);
      if (state?.seedId === 'whisper_seed') {
        pv.visual.berryMat.color.setHex(0x63e8c5);
        pv.visual.berryMat.emissive.setHex(0x2fb395);
      } else {
        pv.visual.berryMat.color.setHex(0xf4a242);
        pv.visual.berryMat.emissive.setHex(0xd97d1e);
      }

      const prompt = interactables.find((i) => i.plotId === pv.plotId);
      if (prompt && state) {
        if (state.stage === 'empty') {
          prompt.actionText = `Gieo Hạt (${state.label})`;
        } else if (state.stage === 'ripe') {
          prompt.actionText = `Thu Hoạch (${state.label})`;
        } else {
          const pct = Math.round(state.progress * 100);
          prompt.actionText = `${state.label} · ${pct}%${state.watered ? ' (Đã Tưới)' : ''}`;
        }
      }
    }
  };

  if (initialFarmPlots.length > 0) {
    syncFarmPlotsVisual(initialFarmPlots);
  }

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else if (mesh.material) {
          mesh.material.dispose();
        }
      }
    });
  };

  return {
    zoneId,
    radius,
    group,
    colliders,
    interactables,
    minimapLandmarks,
    occludables,
    farmPlotVisuals,
    npcs,
    questMarkers,
    portals,
    chests,
    resourceNodes,
    resourceVisuals,
    lanternBulbs,
    grassMesh,
    grassBaseTransforms,
    waterMesh,
    cloudsGroup,
    particleMesh: particles.mesh,
    particleData: particles.data,
    updateAnimations,
    setQuestMarkerStates,
    markChestOpened,
    syncResourceNodeVisual,
    syncFarmPlotsVisual,
    dispose,
  };
}
