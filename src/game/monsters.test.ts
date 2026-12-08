import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANCIENT_TREE_SAFE_CENTER,
  FINN_STALL_SAFE_CENTER,
  HAVEN_PLAZA_SAFE_RADIUS,
  MIRA_GARDEN_SAFE_CENTER,
  ZONE_MONSTER_SPAWNS,
  createMonsterRuntime,
  stepMonstersAI,
} from './monsters';

test('Monsters detect player, chase, attack with windup telegraph, and respect obstacles', () => {
  const slime = createMonsterRuntime(ZONE_MONSTER_SPAWNS.haven[0], 0);
  const colliders = [{ kind: 'circle' as const, x: slime.x + 1.5, z: slime.z, radius: 1.0 }];

  // Player enters detect range
  stepMonstersAI([slime], slime.x + 5, slime.z, true, 0.1, colliders, 34);
  assert.equal(slime.state, 'detect');

  // Next AI tick moves into chase
  stepMonstersAI([slime], slime.x + 5, slime.z, true, 0.1, colliders, 34);
  assert.equal(slime.state, 'chase');

  // Player within attack range triggers attack windup
  const events = stepMonstersAI([slime], slime.x + 1.1, slime.z, true, 0.12, [], 34);
  assert.equal(slime.state, 'attack');
  const events2 = stepMonstersAI([slime], slime.x + 1.1, slime.z, true, 0.05, [], 34);
  const allEvents = [...events, ...events2];
  assert.ok(allEvents.some((e) => e.type === 'windup_telegraph'));
});

test('Crystal Guardian transitions to Phase 2 below 50% HP', () => {
  const boss = createMonsterRuntime(ZONE_MONSTER_SPAWNS.cave[2], 0, false);
  boss.hp = Math.floor(boss.maxHp * 0.4);
  const events = stepMonstersAI([boss], boss.x, boss.z + 3, true, 0.05, [], 30);
  assert.equal(boss.bossPhase, 2);
  assert.ok(events.some((e) => e.type === 'boss_phase_2'));
});

test('Haven Safe Zone covers Plaza, Mira garden, Ancient Tree, and Finn stall', () => {
  const slime = createMonsterRuntime(ZONE_MONSTER_SPAWNS.haven[0], 0);
  slime.state = 'chase';
  slime.x = 0;
  slime.z = 11; // Inside Haven Plaza Safe Radius (18.5)

  stepMonstersAI([slime], 0, 5, true, 0.1, [], 34, 'haven');
  assert.equal(slime.state, 'patrol');
  assert.equal(slime.patrolTargetX, slime.spawnX);
  assert.ok(Math.hypot(slime.x, slime.z) >= HAVEN_PLAZA_SAFE_RADIUS - 0.01);

  // Mira's garden safe perimeter
  slime.state = 'chase';
  slime.x = MIRA_GARDEN_SAFE_CENTER.x;
  slime.z = MIRA_GARDEN_SAFE_CENTER.z;
  stepMonstersAI([slime], MIRA_GARDEN_SAFE_CENTER.x, MIRA_GARDEN_SAFE_CENTER.z, true, 0.1, [], 34, 'haven');
  assert.equal(slime.state, 'patrol');
  assert.ok(
    Math.hypot(slime.x - MIRA_GARDEN_SAFE_CENTER.x, slime.z - MIRA_GARDEN_SAFE_CENTER.z) >=
      MIRA_GARDEN_SAFE_CENTER.radius - 0.01
  );

  // Ancient Tree & Finn Stall safe zones
  slime.state = 'chase';
  slime.x = ANCIENT_TREE_SAFE_CENTER.x;
  slime.z = ANCIENT_TREE_SAFE_CENTER.z;
  stepMonstersAI([slime], ANCIENT_TREE_SAFE_CENTER.x, ANCIENT_TREE_SAFE_CENTER.z, true, 0.1, [], 34, 'haven');
  assert.equal(slime.state, 'patrol');

  slime.state = 'chase';
  slime.x = FINN_STALL_SAFE_CENTER.x;
  slime.z = FINN_STALL_SAFE_CENTER.z;
  stepMonstersAI([slime], FINN_STALL_SAFE_CENTER.x, FINN_STALL_SAFE_CENTER.z, true, 0.1, [], 34, 'haven');
  assert.equal(slime.state, 'patrol');
});

test('Night-only Starlight Slime stays inactive during day and engages at Starlight Night', () => {
  const starlightSpawn = ZONE_MONSTER_SPAWNS.forest.find((s) => s.kind === 'starlight_slime');
  assert.ok(starlightSpawn);
  const starSlime = createMonsterRuntime(starlightSpawn, 0);

  stepMonstersAI([starSlime], starSlime.x + 3, starSlime.z, true, 0.1, [], 34, 'forest', false);
  assert.equal(starSlime.state, 'idle');

  stepMonstersAI([starSlime], starSlime.x + 3, starSlime.z, true, 0.1, [], 34, 'forest', true);
  assert.equal(starSlime.state, 'detect');
});

