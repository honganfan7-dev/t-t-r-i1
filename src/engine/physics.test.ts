import test from 'node:test';
import assert from 'node:assert/strict';
import {
  groundHeightAt,
  resolveCircleCollisions,
  startWindDash,
  stepPlayerMovement,
  type Collider,
  type PlayerMotionState,
} from './physics';

test('groundHeightAt keeps central Haven plaza flat, carves water basins, and keeps Cave playable floor smooth', () => {
  assert.equal(groundHeightAt('haven', 0, 0), 0);
  assert.equal(groundHeightAt('haven', 4, -3), 0);
  assert.ok(Number.isFinite(groundHeightAt('forest', 12, -8)));
  assert.ok(groundHeightAt('forest', 11, 13) < -0.2);
  assert.ok(Number.isFinite(groundHeightAt('cave', -10, 9)));
  assert.equal(groundHeightAt('cave', 0, 20), 0);
  assert.equal(groundHeightAt('cave', 0, -10.5), 0);
  assert.ok(groundHeightAt('cave', 14, 4) < -0.15);
});

test('resolveCircleCollisions pushes player out of circle and box obstacles and slides smoothly', () => {
  const colliders: Collider[] = [
    { kind: 'circle', x: 5, z: 0, radius: 1.5 },
    { kind: 'box', minX: -6, maxX: -2, minZ: -2, maxZ: 2 },
  ];

  // Inside circle collider
  const outCircle = resolveCircleCollisions(4.2, 0, 0.5, colliders, 30);
  assert.ok(Math.hypot(outCircle.x - 5, outCircle.z) >= 1.99);

  // Inside box collider
  const outBox = resolveCircleCollisions(-3.8, 0, 0.5, colliders, 30);
  const insideBox =
    outBox.x > -6 - 0.49 &&
    outBox.x < -2 + 0.49 &&
    outBox.z > -2 - 0.49 &&
    outBox.z < 2 + 0.49;
  assert.equal(insideBox, false);

  // Outside zone perimeter gets clamped back inside
  const clamped = resolveCircleCollisions(50, 0, 0.5, colliders, 30);
  assert.ok(Math.hypot(clamped.x, clamped.z) <= 29.51);
});

test('stepPlayerMovement accelerates, turns toward input, and triggers dodge cooldown', () => {
  const state: PlayerMotionState = {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    dodgeTimer: 0,
    dodgeCooldown: 0,
    dodgeDirX: 0,
    dodgeDirZ: 1,
    distanceMoved: 0,
  };

  const res1 = stepPlayerMovement(
    state,
    { moveX: 1, moveZ: 0, sprint: false, dodgePressed: false },
    0.05,
    6,
    [],
    30
  );
  assert.equal(res1.justDodged, false);
  assert.ok(state.x > 0);
  assert.ok(state.yaw > 0);

  const resDodge = stepPlayerMovement(
    state,
    { moveX: 0, moveZ: 1, sprint: false, dodgePressed: true },
    0.016,
    6,
    [],
    30
  );
  assert.equal(resDodge.justDodged, true);
  assert.ok(state.dodgeCooldown > 0.7);
  assert.ok(state.dodgeTimer > 0.15);
});

test('stepPlayerMovement supports jump, fall, landing and smooth timed wind dash', () => {
  const state: PlayerMotionState = {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    dodgeTimer: 0,
    dodgeCooldown: 0,
    dodgeDirX: 0,
    dodgeDirZ: 1,
    distanceMoved: 0,
  };

  const jumpRes = stepPlayerMovement(
    state,
    { moveX: 0, moveZ: 0, sprint: false, dodgePressed: false, jumpPressed: true },
    0.04,
    6,
    [],
    30
  );
  assert.equal(jumpRes.justJumped, true);
  assert.equal(state.isGrounded, false);
  assert.ok((state.yOffset ?? 0) > 0);

  let landed = false;
  for (let i = 0; i < 40; i++) {
    const r = stepPlayerMovement(
      state,
      { moveX: 0, moveZ: 0, sprint: false, dodgePressed: false },
      0.04,
      6,
      [],
      30
    );
    if (r.justLanded) {
      landed = true;
      break;
    }
  }
  assert.equal(landed, true);
  assert.equal(state.isGrounded, true);
  assert.equal(state.yOffset, 0);
  assert.ok((state.landingTimer ?? 0) > 0);

  // Wind dash moves smoothly over frames instead of instant teleport
  startWindDash(state, 1, 0, 0.25);
  assert.ok((state.windDashTimer ?? 0) > 0.2);
  stepPlayerMovement(state, { moveX: 0, moveZ: 0, sprint: false, dodgePressed: false }, 0.05, 6, [], 30);
  assert.ok(state.x > 0.5 && state.x < 1.5);
});
