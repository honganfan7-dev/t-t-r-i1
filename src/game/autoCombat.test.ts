import test from 'node:test';
import assert from 'node:assert/strict';
import { decideAutoCombatAction } from './autoCombat';
import { createMonsterRuntime } from './monsters';

const NO_COOLDOWNS = {
  fireball: 0,
  water_shield: 0,
  wind_dash: 0,
  chain_lightning: 0,
  crystal_quake: 0,
} as const;

test('Auto-Combat scans within 12m and idles when monsters are out of range or inside Haven safe zone', () => {
  const farMonster = createMonsterRuntime(
    { id: 'm_far', kind: 'wild_mushroom', x: 15, z: 0 },
    0
  );
  const havenSafeSlime = createMonsterRuntime(
    { id: 'm_safe', kind: 'slime', x: 2, z: 2 },
    1
  );

  const resFar = decideAutoCombatAction({
    playerX: 0,
    playerZ: 0,
    playerHp: 100,
    playerMaxHp: 100,
    playerMp: 70,
    currentZone: 'forest',
    isNight: false,
    monsters: [farMonster],
    unlockedSkillIds: ['fireball', 'water_shield', 'wind_dash'],
    skillCooldowns: NO_COOLDOWNS,
    basicAttackCooldown: 0,
    waterShieldRemaining: 0,
    dodgeCooldown: 0,
    preferredTargetId: null,
  });
  assert.equal(resFar.action, 'idle');

  const resSafe = decideAutoCombatAction({
    playerX: 0,
    playerZ: 0,
    playerHp: 100,
    playerMaxHp: 100,
    playerMp: 70,
    currentZone: 'haven',
    isNight: false,
    monsters: [havenSafeSlime],
    unlockedSkillIds: ['fireball', 'water_shield', 'wind_dash'],
    skillCooldowns: NO_COOLDOWNS,
    basicAttackCooldown: 0,
    waterShieldRemaining: 0,
    dodgeCooldown: 0,
    preferredTargetId: null,
  });
  assert.equal(resSafe.action, 'idle');
});

test('Auto-Combat prioritizes Wind Dash / Dodge on enemy attack windup and Water Shield below 40% HP', () => {
  const attackingMonster = {
    ...createMonsterRuntime({ id: 'm_windup', kind: 'wild_mushroom', x: 2.0, z: 0 }, 0),
    state: 'attack' as const,
    didTriggerWindup: true,
    didExecuteAttack: false,
  };

  const dodgeWithSkill = decideAutoCombatAction({
    playerX: 0,
    playerZ: 0,
    playerHp: 90,
    playerMaxHp: 100,
    playerMp: 70,
    currentZone: 'forest',
    isNight: false,
    monsters: [attackingMonster],
    unlockedSkillIds: ['fireball', 'water_shield', 'wind_dash'],
    skillCooldowns: NO_COOLDOWNS,
    basicAttackCooldown: 0,
    waterShieldRemaining: 0,
    dodgeCooldown: 0,
    preferredTargetId: null,
  });
  assert.equal(dodgeWithSkill.action, 'cast_skill');
  assert.equal(dodgeWithSkill.skillId, 'wind_dash');

  const dodgeFallback = decideAutoCombatAction({
    playerX: 0,
    playerZ: 0,
    playerHp: 90,
    playerMaxHp: 100,
    playerMp: 70,
    currentZone: 'forest',
    isNight: false,
    monsters: [attackingMonster],
    unlockedSkillIds: ['fireball', 'water_shield', 'wind_dash'],
    skillCooldowns: { ...NO_COOLDOWNS, wind_dash: 5 },
    basicAttackCooldown: 0,
    waterShieldRemaining: 0,
    dodgeCooldown: 0,
    preferredTargetId: null,
  });
  assert.equal(dodgeFallback.action, 'dodge');

  const idleMonster = createMonsterRuntime({ id: 'm_idle', kind: 'wild_mushroom', x: 5.0, z: 0 }, 0);
  const lowHpDecision = decideAutoCombatAction({
    playerX: 0,
    playerZ: 0,
    playerHp: 35,
    playerMaxHp: 100,
    playerMp: 70,
    currentZone: 'forest',
    isNight: false,
    monsters: [idleMonster],
    unlockedSkillIds: ['fireball', 'water_shield', 'wind_dash'],
    skillCooldowns: NO_COOLDOWNS,
    basicAttackCooldown: 0,
    waterShieldRemaining: 0,
    dodgeCooldown: 0,
    preferredTargetId: null,
  });
  assert.equal(lowHpDecision.action, 'cast_skill');
  assert.equal(lowHpDecision.skillId, 'water_shield');
});

test('Auto-Combat casts Fireball when ready, otherwise approaches or basic attacks', () => {
  const monsterMid = createMonsterRuntime({ id: 'm_mid', kind: 'wild_mushroom', x: 6.0, z: 0 }, 0);
  const castFireball = decideAutoCombatAction({
    playerX: 0,
    playerZ: 0,
    playerHp: 100,
    playerMaxHp: 100,
    playerMp: 70,
    currentZone: 'forest',
    isNight: false,
    monsters: [monsterMid],
    unlockedSkillIds: ['fireball', 'water_shield', 'wind_dash'],
    skillCooldowns: NO_COOLDOWNS,
    basicAttackCooldown: 0,
    waterShieldRemaining: 0,
    dodgeCooldown: 0,
    preferredTargetId: null,
  });
  assert.equal(castFireball.action, 'cast_skill');
  assert.equal(castFireball.skillId, 'fireball');

  const monsterClose = createMonsterRuntime({ id: 'm_close', kind: 'wild_mushroom', x: 1.9, z: 0 }, 0);
  const basicHit = decideAutoCombatAction({
    playerX: 0,
    playerZ: 0,
    playerHp: 100,
    playerMaxHp: 100,
    playerMp: 0,
    currentZone: 'forest',
    isNight: false,
    monsters: [monsterClose],
    unlockedSkillIds: ['fireball', 'water_shield', 'wind_dash'],
    skillCooldowns: NO_COOLDOWNS,
    basicAttackCooldown: 0,
    waterShieldRemaining: 0,
    dodgeCooldown: 0,
    preferredTargetId: null,
  });
  assert.equal(basicHit.action, 'basic_attack');
});
