import * as THREE from 'three';
import type { QualityLevel } from '../types/game';

interface EphemeralVfx {
  mesh: THREE.Object3D;
  age: number;
  duration: number;
  onUpdate: (t: number, dt: number) => void;
}

export interface ActiveFireballProjectile {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  age: number;
  maxAge: number;
  trailAccum: number;
  targetId: string | null;
}

interface ParticleSlot {
  active: boolean;
  age: number;
  duration: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  drag: number;
  startScale: number;
  endScale: number;
  rotSpeed: number;
  swirlSpeed: number;
  originX: number;
  originZ: number;
}

export interface ParticleEmitOptions {
  x: number;
  y: number;
  z: number;
  count: number;
  color: number;
  secondaryColor?: number;
  speedMin?: number;
  speedMax?: number;
  upMin?: number;
  upMax?: number;
  gravity?: number;
  drag?: number;
  durationMin?: number;
  durationMax?: number;
  startScale?: number;
  endScale?: number;
  spreadRadius?: number;
  swirlSpeed?: number;
}

interface PooledRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  duration: number;
  startScale: number;
  endScale: number;
}

interface PooledSlash {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  duration: number;
  dir: 1 | -1;
}

const MAX_PARTICLES = 240;
const RING_POOL_SIZE = 16;
const SLASH_POOL_SIZE = 10;
const MAX_EPHEMERAL_EFFECTS = 28;

export class VfxSystem {
  private group = new THREE.Group();
  private effects: EphemeralVfx[] = [];
  public projectTmp = new THREE.Vector3();

  // Quality & Device Budget
  private vfxQuality: QualityLevel = 'high';
  private isTouchDevice = false;

  // Instanced GPU Particle Pool
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private _dummy = new THREE.Object3D();
  private _colorTmp = new THREE.Color();
  private _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

  // Pooled Shockwave Rings & Slash Arcs
  private ringPool: PooledRing[] = [];
  private slashPool: PooledSlash[] = [];

  constructor(scene: THREE.Scene, isTouchDevice = false) {
    this.isTouchDevice = isTouchDevice;
    scene.add(this.group);

    // Pre-allocate InstancedMesh particle pool (zero runtime geometry/material alloc)
    const pGeo = new THREE.OctahedronGeometry(0.11, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particleMesh.setMatrixAt(i, this._zeroMat);
      this.particleMesh.setColorAt(i, this._colorTmp.setHex(0xffffff));
      this.particles.push({
        active: false,
        age: 0,
        duration: 0.5,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        drag: 1,
        startScale: 1,
        endScale: 0,
        rotSpeed: 4,
        swirlSpeed: 0,
        originX: 0,
        originZ: 0,
      });
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.group.add(this.particleMesh);

    // Pre-allocate Shockwave Ring Pool
    const ringGeo = new THREE.RingGeometry(0.62, 1.0, 26);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.ringPool.push({
        mesh,
        mat,
        active: false,
        age: 0,
        duration: 0.4,
        startScale: 0.5,
        endScale: 3,
      });
    }

    // Pre-allocate Curved Slash Arc Pool
    const slashGeo = new THREE.RingGeometry(0.88, 1.48, 18, 1, -Math.PI * 0.48, Math.PI * 0.96);
    slashGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < SLASH_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffe49c,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(slashGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.slashPool.push({
        mesh,
        mat,
        active: false,
        age: 0,
        duration: 0.24,
        dir: 1,
      });
    }
  }

  public setQuality(quality: QualityLevel): void {
    this.vfxQuality = quality;
  }

  private getParticleScaleMultiplier(): number {
    const qMult = this.vfxQuality === 'low' ? 0.35 : this.vfxQuality === 'medium' ? 0.68 : 1.0;
    return this.isTouchDevice ? qMult * 0.65 : qMult;
  }

  public emitParticles(opts: ParticleEmitOptions): void {
    const scaledCount = Math.max(1, Math.round(opts.count * this.getParticleScaleMultiplier()));
    const speedMin = opts.speedMin ?? 1.2;
    const speedMax = opts.speedMax ?? 4.0;
    const upMin = opts.upMin ?? 0.8;
    const upMax = opts.upMax ?? 3.4;
    const durMin = opts.durationMin ?? 0.28;
    const durMax = opts.durationMax ?? 0.62;
    const spread = opts.spreadRadius ?? 0.25;

    for (let i = 0; i < scaledCount; i++) {
      const idx = this.particleCursor;
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const slot = this.particles[idx];

      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const rOff = Math.random() * spread;

      slot.active = true;
      slot.age = 0;
      slot.duration = durMin + Math.random() * (durMax - durMin);
      slot.originX = opts.x;
      slot.originZ = opts.z;
      slot.x = opts.x + Math.cos(ang) * rOff;
      slot.y = opts.y + (Math.random() - 0.3) * 0.25;
      slot.z = opts.z + Math.sin(ang) * rOff;
      slot.vx = Math.cos(ang) * spd;
      slot.vy = upMin + Math.random() * (upMax - upMin);
      slot.vz = Math.sin(ang) * spd;
      slot.gravity = opts.gravity ?? -9.5;
      slot.drag = opts.drag ?? 0.96;
      slot.startScale = opts.startScale ?? 1.0;
      slot.endScale = opts.endScale ?? 0.05;
      slot.rotSpeed = (Math.random() - 0.5) * 14;
      slot.swirlSpeed = opts.swirlSpeed ?? 0;

      const cHex =
        opts.secondaryColor !== undefined && Math.random() > 0.52
          ? opts.secondaryColor
          : opts.color;
      this._colorTmp.setHex(cHex);
      this.particleMesh.setColorAt(idx, this._colorTmp);
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  public addEffect(
    mesh: THREE.Object3D,
    duration: number,
    onUpdate: (t: number, dt: number) => void
  ): void {
    while (this.effects.length >= MAX_EPHEMERAL_EFFECTS) {
      const oldest = this.effects.shift();
      if (oldest) {
        this.removeMesh(oldest.mesh);
      }
    }
    this.group.add(mesh);
    this.effects.push({ mesh, age: 0, duration, onUpdate });
  }

  public spawnSlashArc(
    x: number,
    y: number,
    z: number,
    yaw: number,
    color = 0xffe49c,
    opts?: { scale?: number; tilt?: number; dir?: 1 | -1; sparkCount?: number }
  ): void {
    const slot = this.slashPool.find((s) => !s.active) ?? this.slashPool[0];
    slot.active = true;
    slot.age = 0;
    slot.duration = 0.22;
    slot.dir = opts?.dir ?? 1;

    const baseScale = opts?.scale ?? 1.0;
    slot.mesh.position.set(x, y + 0.95, z);
    slot.mesh.rotation.set(opts?.tilt ?? 0.14, yaw + Math.PI * 0.5, 0);
    slot.mesh.scale.setScalar(baseScale * 0.85);
    slot.mat.color.setHex(color);
    slot.mat.opacity = 0.95;
    slot.mesh.visible = true;

    // Directional slash sparks
    this.emitParticles({
      x: x + Math.sin(yaw) * 1.1,
      y: y + 0.95,
      z: z + Math.cos(yaw) * 1.1,
      count: opts?.sparkCount ?? 7,
      color,
      secondaryColor: 0xffffff,
      speedMin: 2.2,
      speedMax: 4.8,
      upMin: 0.4,
      upMax: 2.2,
      gravity: -6,
      durationMin: 0.18,
      durationMax: 0.34,
      startScale: 0.8,
      endScale: 0.05,
    });
  }

  public spawnShockwave(
    x: number,
    y: number,
    z: number,
    maxRadius: number,
    color = 0x6ce8ff,
    duration = 0.42
  ): void {
    const slot = this.ringPool.find((r) => !r.active) ?? this.ringPool[0];
    slot.active = true;
    slot.age = 0;
    slot.duration = duration;
    slot.startScale = 0.45;
    slot.endScale = Math.max(1.0, maxRadius);
    slot.mesh.position.set(x, y + 0.1, z);
    slot.mesh.scale.setScalar(slot.startScale);
    slot.mat.color.setHex(color);
    slot.mat.opacity = 0.92;
    slot.mesh.visible = true;
  }

  public spawnImpactBurst(
    x: number,
    y: number,
    z: number,
    color: number,
    maxScale = 1.6,
    particleCount = 12
  ): void {
    this.spawnShockwave(x, y, z, maxScale * 1.15, color, 0.3);
    this.emitParticles({
      x,
      y: y + 0.75,
      z,
      count: particleCount,
      color,
      secondaryColor: 0xffffff,
      speedMin: 1.8,
      speedMax: 4.5 + maxScale,
      upMin: 1.2,
      upMax: 4.2,
      gravity: -11,
      durationMin: 0.25,
      durationMax: 0.55,
      startScale: 0.95,
      endScale: 0.05,
      spreadRadius: 0.3,
    });
  }

  public spawnFootstepDust(x: number, y: number, z: number, color = 0xd8cdb8): void {
    this.emitParticles({
      x,
      y: y + 0.08,
      z,
      count: 3,
      color,
      speedMin: 0.4,
      speedMax: 1.2,
      upMin: 0.3,
      upMax: 1.0,
      gravity: -1.5,
      durationMin: 0.25,
      durationMax: 0.45,
      startScale: 0.65,
      endScale: 0.1,
      spreadRadius: 0.2,
    });
  }

  public spawnFireballExplosion(x: number, y: number, z: number): void {
    this.spawnShockwave(x, y, z, 2.9, 0xff7b29, 0.45);
    this.spawnShockwave(x, y + 0.04, z, 2.0, 0xffdf78, 0.32);

    // Expanding fiery plasma + ground scorch ember ring
    const g = new THREE.Group();
    g.position.set(x, y + 0.3, z);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffdf78,
      transparent: true,
      opacity: 0.9,
    });
    const burnMat = new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), coreMat);
    const scorch = new THREE.Mesh(new THREE.CircleGeometry(2.1, 20), burnMat);
    scorch.rotation.x = -Math.PI / 2;
    scorch.position.y = -0.22;
    g.add(core, scorch);

    this.addEffect(g, 0.72, (t) => {
      const boom = Math.min(1, t / 0.35);
      core.scale.setScalar(0.7 + boom * 2.2);
      coreMat.opacity = t < 0.35 ? (1 - boom) * 0.9 : 0;
      scorch.scale.setScalar(0.4 + Math.min(1, t * 3) * 0.65);
      burnMat.opacity = (1 - t) * 0.55;
    });

    this.emitParticles({
      x,
      y: y + 0.7,
      z,
      count: 22,
      color: 0xff6b2b,
      secondaryColor: 0xffdf78,
      speedMin: 2.5,
      speedMax: 7.2,
      upMin: 1.8,
      upMax: 5.5,
      gravity: -8.5,
      durationMin: 0.35,
      durationMax: 0.75,
      startScale: 1.25,
      endScale: 0.08,
      spreadRadius: 0.35,
    });
  }

  public spawnWindTrail(x: number, y: number, z: number, yaw: number): void {
    const group = new THREE.Group();
    group.position.set(x, y + 0.72, z);
    group.rotation.y = yaw;

    const mat = new THREE.MeshBasicMaterial({
      color: 0x9cf5cc,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const arcGeo = new THREE.TorusGeometry(0.58, 0.045, 5, 18, Math.PI * 0.95);
    const arcA = new THREE.Mesh(arcGeo, mat);
    arcA.rotation.x = Math.PI / 2;
    arcA.rotation.z = -Math.PI * 0.48;

    const streakGeo = new THREE.BoxGeometry(0.06, 0.04, 1.15);
    const streakL = new THREE.Mesh(streakGeo, mat);
    streakL.position.set(-0.38, 0.12, -0.35);
    const streakR = new THREE.Mesh(streakGeo, mat);
    streakR.position.set(0.38, -0.08, -0.45);
    group.add(arcA, streakL, streakR);

    this.addEffect(group, 0.28, (t, dt) => {
      group.scale.set(0.95 + t * 0.45, 1, 0.95 + t * 0.65);
      arcA.rotation.z += dt * 9;
      mat.opacity = (1 - t) * 0.72;
    });

    this.emitParticles({
      x,
      y: y + 0.55,
      z,
      count: 6,
      color: 0x7ef5be,
      secondaryColor: 0xe6fff2,
      speedMin: 1.4,
      speedMax: 3.4,
      upMin: 0.5,
      upMax: 1.9,
      gravity: -2.0,
      durationMin: 0.22,
      durationMax: 0.44,
      startScale: 0.75,
      endScale: 0.05,
      swirlSpeed: 6,
    });
  }

  public spawnTelegraphZone(
    x: number,
    y: number,
    z: number,
    radius: number,
    duration: number,
    color = 0xff5a4e
  ): void {
    const container = new THREE.Group();
    container.position.set(x, y + 0.07, z);

    const outerGeo = new THREE.RingGeometry(radius * 0.88, radius, 28);
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outerRing = new THREE.Mesh(outerGeo, outerMat);

    const fillGeo = new THREE.CircleGeometry(radius * 0.9, 24);
    fillGeo.rotateX(-Math.PI / 2);
    const fillMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fillDisc = new THREE.Mesh(fillGeo, fillMat);
    fillDisc.scale.setScalar(0.1);

    container.add(outerRing, fillDisc);
    this.addEffect(container, duration, (t) => {
      fillDisc.scale.setScalar(0.1 + t * 0.9);
      outerMat.opacity = t > 0.88 ? (1 - t) * 7 : 0.85;
      fillMat.opacity = 0.2 + t * 0.28;
    });
  }

  public spawnBeamTelegraph(
    x: number,
    y: number,
    z: number,
    yaw: number,
    length: number,
    width: number,
    duration: number,
    color = 0xff4d88
  ): void {
    const g = new THREE.Group();
    g.position.set(x, y + 0.09, z);
    g.rotation.y = yaw;

    const borderMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fillMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const lane = new THREE.Mesh(new THREE.PlaneGeometry(width, length), fillMat);
    lane.rotation.x = -Math.PI / 2;
    lane.position.z = length * 0.5;

    const edgeL = new THREE.Mesh(new THREE.PlaneGeometry(0.12, length), borderMat);
    edgeL.rotation.x = -Math.PI / 2;
    edgeL.position.set(-width * 0.5, 0.01, length * 0.5);
    const edgeR = edgeL.clone();
    edgeR.position.x = width * 0.5;

    g.add(lane, edgeL, edgeR);
    this.addEffect(g, duration, (t) => {
      fillMat.opacity = 0.18 + t * 0.42;
      borderMat.opacity = t > 0.88 ? (1 - t) * 7 : 0.9;
    });
  }

  public spawnCrystalBeam(
    x: number,
    y: number,
    z: number,
    yaw: number,
    length = 14
  ): void {
    const g = new THREE.Group();
    g.position.set(x, y + 1.25, z);
    g.rotation.y = yaw;

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff4d88,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });

    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, length, 10), coreMat);
    core.rotation.x = Math.PI / 2;
    core.position.z = length * 0.5;

    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, length, 12, 1, true), outerMat);
    outer.rotation.x = Math.PI / 2;
    outer.position.z = length * 0.5;

    g.add(core, outer);
    this.addEffect(g, 0.48, (t) => {
      const pulse = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75;
      core.scale.set(Math.max(0.1, pulse), 1, Math.max(0.1, pulse));
      outer.scale.set(Math.max(0.15, pulse * 1.25), 1, Math.max(0.15, pulse * 1.25));
      coreMat.opacity = Math.max(0, pulse);
      outerMat.opacity = Math.max(0, pulse * 0.68);
    });

    // Sparks along the beam path
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    for (let step = 2; step <= length; step += 3) {
      this.emitParticles({
        x: x + fx * step,
        y: y + 1.0,
        z: z + fz * step,
        count: 6,
        color: 0xff4d88,
        secondaryColor: 0x72e6ff,
        speedMin: 1.8,
        speedMax: 4.5,
        upMin: 0.8,
        upMax: 3.0,
        durationMin: 0.25,
        durationMax: 0.48,
      });
    }
  }

  public spawnCrystalSpikes(x: number, y: number, z: number, color = 0x72e6ff): void {
    const cluster = new THREE.Group();
    cluster.position.set(x, y, z);
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.94,
      roughness: 0.18,
    });
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.35 + (i % 2) * 0.35, 5), mat);
      cone.position.set(Math.cos(ang) * 0.48, 0.58, Math.sin(ang) * 0.48);
      cone.rotation.z = -Math.cos(ang) * 0.32;
      cone.rotation.x = Math.sin(ang) * 0.32;
      cluster.add(cone);
    }

    this.spawnShockwave(x, y, z, 2.2, color, 0.38);
    this.emitParticles({
      x,
      y: y + 0.5,
      z,
      count: 10,
      color,
      secondaryColor: 0xffffff,
      speedMin: 1.5,
      speedMax: 3.8,
      upMin: 1.8,
      upMax: 4.5,
    });

    this.addEffect(cluster, 0.82, (t) => {
      const pop = t < 0.18 ? t / 0.18 : t > 0.75 ? (1 - t) / 0.25 : 1;
      cluster.scale.set(1, Math.max(0.05, pop), 1);
      mat.opacity = t > 0.75 ? (1 - t) * 4 : 0.94;
    });
  }

  public spawnFireTornado(x: number, y: number, z: number): void {
    const vortex = new THREE.Group();
    vortex.position.set(x, y, z);

    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xff7b29,
      transparent: true,
      opacity: 0.76,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffdf78,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const windMat = new THREE.MeshBasicMaterial({
      color: 0x9cf5cc,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.65 + i * 0.36, 0.1, 6, 20),
        i % 2 === 0 ? flameMat : innerMat
      );
      ring.rotation.x = Math.PI / 2 + (i % 2 === 0 ? 0.14 : -0.14);
      ring.position.y = 0.32 + i * 0.58;
      vortex.add(ring);
      rings.push(ring);
    }

    const corePillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.22, 3.0, 10, 1, true), innerMat);
    corePillar.position.y = 1.5;
    const outerWind = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.1, 14, 1, true), windMat);
    outerWind.rotation.x = Math.PI;
    outerWind.position.y = 1.55;
    vortex.add(corePillar, outerWind);

    let emitAccum = 0;
    this.addEffect(vortex, 3.0, (t, dt) => {
      // Init -> Main -> Outro scaling
      const env = t < 0.12 ? t / 0.12 : t > 0.82 ? (1 - t) / 0.18 : 1;
      vortex.scale.set(env, 0.75 + env * 0.35, env);
      vortex.rotation.y += dt * 9.5;
      for (let i = 0; i < rings.length; i++) {
        rings[i].rotation.z += dt * (i % 2 === 0 ? 6 : -8);
      }
      flameMat.opacity = 0.76 * env;
      innerMat.opacity = 0.88 * env;
      windMat.opacity = 0.45 * env;

      emitAccum += dt;
      if (emitAccum >= 0.09 && t < 0.85) {
        emitAccum = 0;
        this.emitParticles({
          x,
          y: y + 0.4,
          z,
          count: 4,
          color: 0xff6b2b,
          secondaryColor: 0xffe066,
          speedMin: 1.6,
          speedMax: 3.5,
          upMin: 2.5,
          upMax: 5.5,
          gravity: -1.2,
          durationMin: 0.4,
          durationMax: 0.75,
          spreadRadius: 1.35,
          swirlSpeed: 7.5,
        });
      }
    });
  }

  public spawnIceStorm(x: number, y: number, z: number): void {
    const storm = new THREE.Group();
    storm.position.set(x, y + 0.14, z);

    const frostMat = new THREE.MeshBasicMaterial({
      color: 0x8ae8ff,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const groundDisc = new THREE.Mesh(new THREE.CircleGeometry(3.6, 26), frostMat);
    groundDisc.rotation.x = -Math.PI / 2;
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.6, 26), frostMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.02;
    storm.add(groundDisc, outerRing);

    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xbbf4ff,
      emissive: 0x45c8f5,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.92,
    });
    const shards: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI * 2) / 8;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), shardMat);
      shard.scale.set(0.65, 1.9, 0.65);
      shard.position.set(Math.cos(ang) * 2.25, 0.95 + (i % 2) * 0.55, Math.sin(ang) * 2.25);
      storm.add(shard);
      shards.push(shard);
    }

    let snowAccum = 0;
    let shattered = false;
    this.addEffect(storm, 2.6, (t, dt) => {
      const intro = Math.min(1, t / 0.14);
      storm.rotation.y += dt * 4.5;
      storm.scale.setScalar(0.5 + intro * 0.5);
      for (let i = 0; i < shards.length; i++) {
        shards[i].rotation.y += dt * 3;
        shards[i].position.y = 0.95 + Math.sin(t * 10 + i) * 0.3;
      }

      snowAccum += dt;
      if (snowAccum >= 0.1 && t < 0.82) {
        snowAccum = 0;
        this.emitParticles({
          x,
          y: y + 2.4,
          z,
          count: 4,
          color: 0xdff8ff,
          secondaryColor: 0x6ce2ff,
          speedMin: 0.5,
          speedMax: 1.8,
          upMin: -1.5,
          upMax: -0.4,
          gravity: -2.5,
          durationMin: 0.45,
          durationMax: 0.8,
          spreadRadius: 2.8,
          startScale: 0.8,
          endScale: 0.15,
        });
      }

      if (t > 0.86 && !shattered) {
        shattered = true;
        this.spawnShockwave(x, y, z, 4.2, 0x9cf0ff, 0.35);
        this.emitParticles({
          x,
          y: y + 0.9,
          z,
          count: 18,
          color: 0xbbf4ff,
          secondaryColor: 0xffffff,
          speedMin: 3.5,
          speedMax: 7.5,
          upMin: 1.2,
          upMax: 3.5,
          gravity: -9,
          spreadRadius: 1.6,
        });
      }

      const fade = t > 0.82 ? (1 - t) / 0.18 : 1;
      frostMat.opacity = 0.54 * fade;
      shardMat.opacity = 0.92 * fade;
    });
  }

  public spawnSteamExplosion(x: number, y: number, z: number): void {
    this.spawnShockwave(x, y, z, 4.5, 0x99e6ff, 0.55);
    this.spawnShockwave(x, y + 0.12, z, 3.4, 0xffaa66, 0.42);

    const burst = new THREE.Group();
    burst.position.set(x, y + 0.45, z);
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xf4fbff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffd09c,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), cloudMat);
    const innerCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), innerMat);
    burst.add(dome, innerCore);

    this.addEffect(burst, 0.75, (t) => {
      const sc = 0.65 + Math.pow(t, 0.65) * 3.6;
      dome.scale.setScalar(sc);
      innerCore.scale.setScalar(0.5 + t * 2.4);
      cloudMat.opacity = (1 - t) * 0.82;
      innerMat.opacity = Math.max(0, (1 - t * 1.8) * 0.78);
    });

    this.emitParticles({
      x,
      y: y + 0.8,
      z,
      count: 26,
      color: 0xf4fbff,
      secondaryColor: 0x99e6ff,
      speedMin: 3.0,
      speedMax: 7.5,
      upMin: 1.6,
      upMax: 5.2,
      gravity: -2.2,
      durationMin: 0.45,
      durationMax: 0.85,
      startScale: 1.45,
      endScale: 0.25,
      spreadRadius: 0.6,
    });
  }

  public createFireballMesh(): THREE.Group {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff0a6 })
    );
    const innerFlame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshBasicMaterial({
        color: 0xff7b29,
        transparent: true,
        opacity: 0.78,
      })
    );
    const swirlRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.055, 6, 18),
      new THREE.MeshBasicMaterial({
        color: 0xffb347,
        transparent: true,
        opacity: 0.82,
      })
    );
    swirlRing.rotation.x = Math.PI / 3;
    g.add(core, innerFlame, swirlRing);
    this.group.add(g);
    return g;
  }

  public spawnLightningChain(points: THREE.Vector3[]): void {
    if (points.length < 2) return;
    const g = new THREE.Group();
    const boltMat = new THREE.MeshBasicMaterial({
      color: 0xffe869,
      transparent: true,
      opacity: 0.96,
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x72f0ff,
      transparent: true,
      opacity: 0.58,
    });

    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      mid.y += 0.35;
      mid.x += (Math.random() - 0.5) * 0.45;
      mid.z += (Math.random() - 0.5) * 0.45;

      const segs: [THREE.Vector3, THREE.Vector3][] = [
        [a, mid],
        [mid, b],
      ];
      for (const [p1, p2] of segs) {
        const dir = new THREE.Vector3().subVectors(p2, p1);
        const len = Math.max(0.1, dir.length());
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len, 6), boltMat);
        beam.position.copy(p1).addScaledVector(dir, 0.5);
        beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());

        const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, len, 6), glowMat);
        outer.position.copy(beam.position);
        outer.quaternion.copy(beam.quaternion);
        g.add(beam, outer);
      }

      this.spawnShockwave(b.x, Math.max(0.05, b.y - 0.8), b.z, 1.8, 0xffe45e, 0.28);
      this.emitParticles({
        x: b.x,
        y: b.y,
        z: b.z,
        count: 10,
        color: 0xffe869,
        secondaryColor: 0x72f0ff,
        speedMin: 2.5,
        speedMax: 5.5,
      });
    }

    this.addEffect(g, 0.26, (t) => {
      const fade = 1 - t;
      boltMat.opacity = fade * 0.96;
      glowMat.opacity = fade * 0.58;
    });
  }

  public spawnCrystalQuake(x: number, y: number, z: number): void {
    this.spawnShockwave(x, y, z, 4.4, 0xf4b942, 0.52);
    this.spawnShockwave(x, y + 0.04, z, 3.0, 0xffe078, 0.36);

    const cluster = new THREE.Group();
    cluster.position.set(x, y, z);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf4b942,
      emissive: 0xd98a1e,
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.94,
      roughness: 0.24,
    });

    for (let i = 0; i < 7; i++) {
      const ang = (i * Math.PI * 2) / 7;
      const rad = i === 0 ? 0 : 1.7 + (i % 2) * 0.7;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(i === 0 ? 0.42 : 0.28, i === 0 ? 2.1 : 1.5, 5),
        mat
      );
      cone.position.set(Math.cos(ang) * rad, 0.75, Math.sin(ang) * rad);
      cone.rotation.z = -Math.cos(ang) * 0.25;
      cone.rotation.x = Math.sin(ang) * 0.25;
      cluster.add(cone);
    }

    this.emitParticles({
      x,
      y: y + 0.45,
      z,
      count: 20,
      color: 0xf4b942,
      secondaryColor: 0xd8a862,
      speedMin: 2.4,
      speedMax: 6.2,
      upMin: 2.0,
      upMax: 5.0,
      spreadRadius: 1.6,
    });

    this.addEffect(cluster, 0.9, (t) => {
      const pop = t < 0.16 ? t / 0.16 : t > 0.72 ? (1 - t) / 0.28 : 1;
      cluster.scale.set(1, Math.max(0.05, pop), 1);
      mat.opacity = t > 0.72 ? (1 - t) * 3.5 : 0.94;
    });
  }

  public spawnOverloadBlast(x: number, y: number, z: number): void {
    this.spawnShockwave(x, y, z, 4.6, 0xff5a8a, 0.5);
    this.spawnShockwave(x, y + 0.08, z, 3.3, 0xffe066, 0.38);
    this.emitParticles({
      x,
      y: y + 0.85,
      z,
      count: 26,
      color: 0xff5a8a,
      secondaryColor: 0xffb347,
      speedMin: 3.5,
      speedMax: 8.0,
      upMin: 1.8,
      upMax: 5.2,
      spreadRadius: 0.7,
    });
  }

  public spawnElectroCharged(x: number, y: number, z: number): void {
    this.spawnShockwave(x, y, z, 3.9, 0x9c7cff, 0.45);
    this.spawnShockwave(x, y + 0.06, z, 2.8, 0x62f0ff, 0.34);
    this.emitParticles({
      x,
      y: y + 0.8,
      z,
      count: 20,
      color: 0xb185ff,
      secondaryColor: 0x62f0ff,
      speedMin: 2.6,
      speedMax: 6.4,
      upMin: 1.4,
      upMax: 4.2,
      spreadRadius: 1.1,
    });
  }

  public createGroundOrbMesh(kind: 'crystal_shield' | 'mana_shard'): THREE.Group {
    const g = new THREE.Group();
    const color = kind === 'crystal_shield' ? 0xf5c85b : 0x66e6ff;
    const emissive = kind === 'crystal_shield' ? 0xd98a1e : 0x24a4d9;
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: 1.15,
        roughness: 0.18,
      })
    );
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.035, 6, 16),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.82 })
    );
    halo.rotation.x = Math.PI / 2;
    g.add(core, halo);
    this.group.add(g);
    return g;
  }

  public removeMesh(mesh: THREE.Object3D): void {
    this.group.remove(mesh);
    mesh.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material?.dispose();
      }
    });
  }

  public update(dt: number): void {
    // 1. Update ephemeral multi-stage VFX
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.duration);
      fx.onUpdate(t, dt);
      if (fx.age >= fx.duration) {
        this.removeMesh(fx.mesh);
        this.effects.splice(i, 1);
      }
    }

    // 2. Update pooled shockwave rings
    for (let i = 0; i < this.ringPool.length; i++) {
      const r = this.ringPool[i];
      if (!r.active) continue;
      r.age += dt;
      const t = Math.min(1, r.age / r.duration);
      const sc = r.startScale + (r.endScale - r.startScale) * Math.pow(t, 0.72);
      r.mesh.scale.setScalar(sc);
      r.mat.opacity = (1 - t) * 0.9;
      if (r.age >= r.duration) {
        r.active = false;
        r.mesh.visible = false;
      }
    }

    // 3. Update pooled slash arcs
    for (let i = 0; i < this.slashPool.length; i++) {
      const s = this.slashPool[i];
      if (!s.active) continue;
      s.age += dt;
      const t = Math.min(1, s.age / s.duration);
      s.mesh.rotation.y += dt * 11 * s.dir;
      s.mesh.scale.setScalar(0.95 + t * 0.45);
      s.mat.opacity = (1 - t) * 0.95;
      if (s.age >= s.duration) {
        s.active = false;
        s.mesh.visible = false;
      }
    }

    // 4. Update Instanced GPU Particle Pool
    let anyDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.age += dt;
      if (p.age >= p.duration) {
        p.active = false;
        this.particleMesh.setMatrixAt(i, this._zeroMat);
        continue;
      }

      const t = p.age / p.duration;
      p.vy += p.gravity * dt;
      const dragPow = Math.pow(p.drag, dt * 60);
      p.vx *= dragPow;
      p.vz *= dragPow;

      if (p.swirlSpeed !== 0) {
        const dx = p.x - p.originX;
        const dz = p.z - p.originZ;
        const ang = p.swirlSpeed * dt;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        p.x = p.originX + dx * cos - dz * sin;
        p.z = p.originZ + dx * sin + dz * cos;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(p.age * p.rotSpeed, p.age * p.rotSpeed * 0.7, 0);
      this._dummy.scale.setScalar(Math.max(0.01, sc));
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (anyDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    for (const fx of this.effects) {
      this.removeMesh(fx.mesh);
    }
    this.effects = [];
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    for (const r of this.ringPool) {
      r.mesh.geometry.dispose();
      r.mat.dispose();
    }
    for (const s of this.slashPool) {
      s.mesh.geometry.dispose();
      s.mat.dispose();
    }
    this.group.clear();
  }
}

export interface WaterShieldController {
  group: THREE.Group;
  update: (active: boolean, elapsed: number, dt: number) => void;
  triggerAbsorbRipple: () => void;
}

export function createWaterShieldRig(): WaterShieldController {
  const g = new THREE.Group();

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x5ee0ff,
    emissive: 0x1e8ec4,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.22,
    roughness: 0.1,
    depthWrite: false,
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1.02, 18, 12), shellMat);
  shell.position.y = 0.95;
  g.add(shell);

  const ribbonMat = new THREE.MeshBasicMaterial({
    color: 0x70ecff,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ribbon1 = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.05, 8, 28), ribbonMat);
  ribbon1.rotation.set(Math.PI / 2 + 0.34, 0, 0);
  ribbon1.position.y = 0.95;

  const ribbon2 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.045, 8, 28), ribbonMat);
  ribbon2.rotation.set(Math.PI / 2 - 0.34, 0, 0);
  ribbon2.position.y = 0.95;
  g.add(ribbon1, ribbon2);

  const dropMat = new THREE.MeshStandardMaterial({
    color: 0xa6f4ff,
    emissive: 0x2cb0e8,
    emissiveIntensity: 0.95,
    roughness: 0.12,
  });
  const droplets = new THREE.Group();
  droplets.position.y = 0.95;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI * 2) / 4;
    const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), dropMat);
    drop.position.set(Math.cos(a) * 1.04, (i % 2 === 0 ? 0.16 : -0.16), Math.sin(a) * 1.04);
    droplets.add(drop);
  }
  g.add(droplets);
  g.visible = false;

  let ripplePulse = 0;

  return {
    group: g,
    triggerAbsorbRipple: () => {
      ripplePulse = 1.0;
    },
    update: (active: boolean, elapsed: number, dt: number) => {
      g.visible = active;
      if (!active) return;
      ripplePulse = Math.max(0, ripplePulse - dt * 3.8);
      ribbon1.rotation.z = elapsed * 2.8;
      ribbon2.rotation.z = -elapsed * 3.4;
      droplets.rotation.y = elapsed * 2.4;
      const sc = 1 + Math.sin(elapsed * 4) * 0.03 + ripplePulse * 0.16;
      shell.scale.setScalar(sc);
      shellMat.opacity = 0.2 + ripplePulse * 0.35;
      shellMat.emissiveIntensity = 0.45 + ripplePulse * 1.25;
      ribbonMat.opacity = 0.72 + ripplePulse * 0.25;
    },
  };
}

export function projectWorldToScreen(
  x: number,
  y: number,
  z: number,
  camera: THREE.Camera,
  width: number,
  height: number,
  scratch = new THREE.Vector3()
): { x: number; y: number; visible: boolean } {
  scratch.set(x, y, z).project(camera);
  if (scratch.z < -1 || scratch.z > 1) {
    return { x: -9999, y: -9999, visible: false };
  }
  return {
    x: (scratch.x * 0.5 + 0.5) * width,
    y: (-scratch.y * 0.5 + 0.5) * height,
    visible: true,
  };
}
