import type { ZoneId } from '../types/game';

export type Collider =
  | {
      kind: 'circle';
      x: number;
      z: number;
      radius: number;
      label?: string;
    }
  | {
      kind: 'box';
      minX: number;
      maxX: number;
      minZ: number;
      maxZ: number;
      label?: string;
    };

export interface PlayerMotionState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  dodgeTimer: number;
  dodgeCooldown: number;
  dodgeDirX: number;
  dodgeDirZ: number;
  distanceMoved: number;
  // Vertical jump/fall/landing & timed skill dash (optional for backward compatibility)
  yOffset?: number;
  vy?: number;
  isGrounded?: boolean;
  landingTimer?: number;
  windDashTimer?: number;
  windDashDirX?: number;
  windDashDirZ?: number;
}

export interface PlayerInputState {
  moveX: number; // -1..1 (world X / screen right)
  moveZ: number; // -1..1 (world Z / screen down)
  sprint: boolean;
  dodgePressed: boolean;
  jumpPressed?: boolean;
}

export const ZONE_RADIUS_MAP: Record<ZoneId, number> = {
  haven: 34,
  forest: 38,
  cave: 30,
};

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Deterministic terrain elevation at (x, z) so every mesh, prop, NPC, and actor
 * rests flush on the surface with zero floating.
 */
export function groundHeightAt(zone: ZoneId, x: number, z: number): number {
  const distSq = x * x + z * z;
  const dist = Math.sqrt(distSq);
  if (zone === 'haven') {
    // Keep central cobblestone plaza and cottage pads level for clean architecture
    const plazaFlat = smoothstep01((dist - 13) / 9);
    const gentleRoll =
      (Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.42 + Math.sin((x + z) * 0.08) * 0.22) *
      plazaFlat;
    const base = Math.max(-0.18, gentleRoll);
    const shoreTaper = smoothstep01((dist - 29.5) / 5.5);
    return base * (1 - shoreTaper) - shoreTaper * 0.55;
  }
  if (zone === 'forest') {
    // Winding trails stay smoother while surrounding forest rises into gentle mossy knolls
    const mainTrailClear = smoothstep01((Math.abs(z) - 4.2) / 7.5);
    const northTrailClear = z < 1 ? smoothstep01((Math.abs(x - 4) - 4.0) / 7.5) : 1;
    const trailBlend = Math.min(mainTrailClear, northTrailClear);
    const hill =
      (Math.sin(x * 0.16 + 0.5) * Math.cos(z * 0.13) * 0.65 + Math.sin(dist * 0.18) * 0.22) *
      trailBlend;
    let h = Math.max(-0.2, hill);
    // Smooth shallow basin under Forest Spring pond at (11, 13)
    const pondDist = Math.hypot(x - 11, z - 13);
    if (pondDist < 9.2) {
      const basinT = 1 - smoothstep01((pondDist - 4.2) / 5.0);
      h = h * (1 - basinT) + -0.52 * basinT;
    }
    return h;
  }
  // Crystal Cave: smooth shrine & south entrance floor, gentle outer rock rises, sunken Mana Pool basin
  const shrineClear = smoothstep01((Math.hypot(x, z + 10.5) - 4.2) / 4.5);
  const southPathClear = z > 12 ? smoothstep01((Math.abs(x) - 3.6) / 5.0) : 1;
  const terrace = smoothstep01((dist - 11) / 10) * shrineClear * southPathClear;
  let caveH = Math.max(
    -0.12,
    (Math.sin(x * 0.2) * Math.cos(z * 0.2) * 0.24 + 0.16) * terrace
  );
  // Carve shallow basin under Mana Pool at (14, 4)
  const poolDist = Math.hypot(x - 14, z - 4);
  if (poolDist < 7.5) {
    const poolT = 1 - smoothstep01((poolDist - 3.0) / 4.5);
    caveH = caveH * (1 - poolT) + -0.42 * poolT;
  }
  return caveH;
}

/**
 * Resolves circle-vs-colliders and clamps the player cleanly within the playable island radius.
 */
export function resolveCircleCollisions(
  x: number,
  z: number,
  playerRadius: number,
  colliders: readonly Collider[],
  zoneRadius: number
): { x: number; z: number } {
  let px = x;
  let pz = z;

  // Two passes stabilize corner sliding between adjacent obstacles
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.kind === 'circle') {
        const dx = px - c.x;
        const dz = pz - c.z;
        const minDist = playerRadius + c.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = minDist - dist;
            px += (dx / dist) * push;
            pz += (dz / dist) * push;
          } else {
            px += minDist;
          }
        }
      } else {
        // Circle vs Axis-Aligned Bounding Box
        const closestX = Math.max(c.minX, Math.min(px, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(pz, c.maxZ));
        const dx = px - closestX;
        const dz = pz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < playerRadius * playerRadius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = playerRadius - dist;
            px += (dx / dist) * push;
            pz += (dz / dist) * push;
          } else {
            // Center is inside the box; push out along shortest axis
            const leftPen = Math.abs(px - c.minX);
            const rightPen = Math.abs(c.maxX - px);
            const topPen = Math.abs(pz - c.minZ);
            const bottomPen = Math.abs(c.maxZ - pz);
            const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
            if (minPen === leftPen) px = c.minX - playerRadius;
            else if (minPen === rightPen) px = c.maxX + playerRadius;
            else if (minPen === topPen) pz = c.minZ - playerRadius;
            else pz = c.maxZ + playerRadius;
          }
        }
      }
    }

    // Clamp to playable island boundary
    const maxR = Math.max(1, zoneRadius - playerRadius);
    const rSq = px * px + pz * pz;
    if (rSq > maxR * maxR) {
      const r = Math.sqrt(rSq);
      px = (px / r) * maxR;
      pz = (pz / r) * maxR;
    }
  }

  return { x: px, z: pz };
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function startWindDash(
  state: PlayerMotionState,
  dirX: number,
  dirZ: number,
  duration = 0.25
): void {
  const len = Math.hypot(dirX, dirZ) || 1;
  state.windDashDirX = dirX / len;
  state.windDashDirZ = dirZ / len;
  state.windDashTimer = duration;
  state.yaw = Math.atan2(state.windDashDirX, state.windDashDirZ);
}

export function stepPlayerMovement(
  state: PlayerMotionState,
  input: PlayerInputState,
  rawDt: number,
  baseSpeed: number,
  colliders: readonly Collider[],
  zoneRadius: number,
  playerRadius = 0.55
): { justDodged: boolean; speedRatio: number; justJumped: boolean; justLanded: boolean } {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);

  if (state.yOffset === undefined) state.yOffset = 0;
  if (state.vy === undefined) state.vy = 0;
  if (state.isGrounded === undefined) state.isGrounded = true;
  if (state.landingTimer === undefined) state.landingTimer = 0;
  if (state.windDashTimer === undefined) state.windDashTimer = 0;
  if (state.windDashDirX === undefined) state.windDashDirX = 0;
  if (state.windDashDirZ === undefined) state.windDashDirZ = 1;

  if (state.dodgeCooldown > 0) {
    state.dodgeCooldown = Math.max(0, state.dodgeCooldown - dt);
  }
  if (state.landingTimer > 0) {
    state.landingTimer = Math.max(0, state.landingTimer - dt);
  }

  let inputLen = Math.hypot(input.moveX, input.moveZ);
  let ix = inputLen > 0.001 ? input.moveX / Math.max(1, inputLen) : 0;
  let iz = inputLen > 0.001 ? input.moveZ / Math.max(1, inputLen) : 0;
  if (inputLen > 1) inputLen = 1;

  let justDodged = false;
  if (input.dodgePressed && state.dodgeCooldown <= 0 && state.dodgeTimer <= 0) {
    state.dodgeTimer = 0.24;
    state.dodgeCooldown = 0.85;
    state.windDashTimer = 0;
    if (inputLen > 0.1) {
      state.dodgeDirX = ix;
      state.dodgeDirZ = iz;
    } else {
      state.dodgeDirX = Math.sin(state.yaw);
      state.dodgeDirZ = Math.cos(state.yaw);
    }
    justDodged = true;
  }

  let justJumped = false;
  if (input.jumpPressed && state.isGrounded && state.dodgeTimer <= 0) {
    state.vy = 7.2;
    state.isGrounded = false;
    state.landingTimer = 0;
    justJumped = true;
  }

  let justLanded = false;
  if (!state.isGrounded || state.yOffset > 0) {
    state.vy -= 21.5 * dt;
    state.yOffset += state.vy * dt;
    if (state.yOffset <= 0) {
      state.yOffset = 0;
      state.vy = 0;
      state.isGrounded = true;
      state.landingTimer = 0.16;
      justLanded = true;
    }
  }

  if (state.windDashTimer > 0) {
    state.windDashTimer = Math.max(0, state.windDashTimer - dt);
    const dashSpeed = baseSpeed * 2.95;
    state.vx = state.windDashDirX * dashSpeed;
    state.vz = state.windDashDirZ * dashSpeed;
    state.yaw = Math.atan2(state.windDashDirX, state.windDashDirZ);
  } else if (state.dodgeTimer > 0) {
    state.dodgeTimer = Math.max(0, state.dodgeTimer - dt);
    const dodgeSpeed = baseSpeed * 2.35;
    state.vx = state.dodgeDirX * dodgeSpeed;
    state.vz = state.dodgeDirZ * dodgeSpeed;
    state.yaw = Math.atan2(state.dodgeDirX, state.dodgeDirZ);
  } else {
    const speedMultiplier = input.sprint ? 1.52 : 1.0;
    const targetVx = ix * baseSpeed * speedMultiplier;
    const targetVz = iz * baseSpeed * speedMultiplier;

    // Smooth exponential acceleration & deceleration
    const accelRate = inputLen > 0.05 ? 14 : 11;
    const alpha = 1 - Math.exp(-accelRate * dt);
    state.vx += (targetVx - state.vx) * alpha;
    state.vz += (targetVz - state.vz) * alpha;

    if (Math.hypot(state.vx, state.vz) < 0.03 && inputLen < 0.05) {
      state.vx = 0;
      state.vz = 0;
    }

    if (inputLen > 0.05) {
      const targetYaw = Math.atan2(ix, iz);
      const turnAlpha = 1 - Math.exp(-15 * dt);
      state.yaw += shortestAngleDiff(state.yaw, targetYaw) * turnAlpha;
    }
  }

  const prevX = state.x;
  const prevZ = state.z;
  const nextX = prevX + state.vx * dt;
  const nextZ = prevZ + state.vz * dt;

  const resolved = resolveCircleCollisions(nextX, nextZ, playerRadius, colliders, zoneRadius);
  state.x = resolved.x;
  state.z = resolved.z;

  const actualMoved = Math.hypot(state.x - prevX, state.z - prevZ);
  state.distanceMoved += actualMoved;

  const currentSpeed = dt > 0 ? actualMoved / dt : 0;
  const speedRatio = Math.min(1.6, currentSpeed / Math.max(0.1, baseSpeed));

  return { justDodged, speedRatio, justJumped, justLanded };
}
