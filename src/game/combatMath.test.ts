import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PLAYER_LEVEL,
  assignSkillToLoadoutSlot,
  calculateDamage,
  getActiveLoadoutCombos,
  grantExperienceToProfile,
  normalizeEquippedSkills,
  resolveElementalCombo,
  unlockSkillWithManaShards,
} from './combatMath';
import { createNewProfile } from '../db/saveValidation';

test('calculateDamage scales with attack, defense mitigation, crits, and shields', () => {
  const normal = calculateDamage({
    atk: 20,
    targetDef: 10,
    skillMultiplier: 1.0,
    critRate: 0.5,
    critDamage: 1.5,
    roll: 0.9,
  });
  assert.equal(normal.isCrit, false);
  assert.ok(normal.amount >= 10 && normal.amount <= 20);

  const crit = calculateDamage({
    atk: 20,
    targetDef: 10,
    skillMultiplier: 1.0,
    critRate: 0.5,
    critDamage: 1.5,
    roll: 0.1,
  });
  assert.equal(crit.isCrit, true);
  assert.ok(crit.amount > normal.amount);

  const shielded = calculateDamage({
    atk: 20,
    targetDef: 10,
    skillMultiplier: 1.0,
    critRate: 0,
    critDamage: 1.5,
    damageReduction: 0.45,
    roll: 0.9,
  });
  assert.ok(shielded.amount < normal.amount);
});

test('resolveElementalCombo produces all 6 elemental reactions', () => {
  assert.equal(resolveElementalCombo('fire', 'wind'), 'fire_tornado');
  assert.equal(resolveElementalCombo('wind', 'fire'), 'fire_tornado');
  assert.equal(resolveElementalCombo('water', 'wind'), 'ice_storm');
  assert.equal(resolveElementalCombo('fire', 'water'), 'steam_explosion');
  assert.equal(resolveElementalCombo('lightning', 'water'), 'electro_charged');
  assert.equal(resolveElementalCombo('water', 'lightning'), 'electro_charged');
  assert.equal(resolveElementalCombo('lightning', 'fire'), 'overload');
  assert.equal(resolveElementalCombo('earth', 'fire'), 'crystallize');
  assert.equal(resolveElementalCombo('water', 'earth'), 'crystallize');
  assert.equal(resolveElementalCombo('lightning', 'earth'), 'crystallize');
  assert.equal(resolveElementalCombo('fire', 'fire'), null);
  assert.equal(resolveElementalCombo(null, 'fire'), null);
});

test('grantExperienceToProfile levels up character, boosts stats, unlocks Level 3/5 skills, and caps at Level 20', () => {
  const profile = createNewProfile('Lyra', 1700000000000);
  const res = grantExperienceToProfile(profile, profile.xpToNext + 20);
  assert.equal(res.levelsGained, 1);
  assert.equal(res.profile.characterLevel, 2);
  assert.equal(res.profile.skillPoints, 1);
  assert.ok(res.profile.characterStats.maxHp > profile.characterStats.maxHp);
  assert.ok(res.profile.characterStats.atk > profile.characterStats.atk);

  const lv5Res = grantExperienceToProfile(res.profile, 2200);
  assert.ok(lv5Res.profile.characterLevel >= 5);
  assert.equal(
    lv5Res.profile.skills.find((s) => s.id === 'chain_lightning')?.unlocked,
    true
  );
  assert.equal(
    lv5Res.profile.skills.find((s) => s.id === 'crystal_quake')?.unlocked,
    true
  );

  const maxRes = grantExperienceToProfile(lv5Res.profile, 999999);
  assert.equal(maxRes.profile.characterLevel, MAX_PLAYER_LEVEL);
});

test('assignSkillToLoadoutSlot swaps equipped slots, replaces with newly unlocked skills, and rejects locked skills', () => {
  const base = createNewProfile('Minh', 1700000000000);
  // Locked skill cannot be equipped
  const lockedAttempt = assignSkillToLoadoutSlot(base, 0, 'chain_lightning');
  assert.equal(lockedAttempt.ok, false);
  assert.equal(lockedAttempt.changed, false);

  // Swapping two equipped skills (move fireball to slot 2)
  const swapped = assignSkillToLoadoutSlot(base, 1, 'fireball');
  assert.equal(swapped.ok, true);
  assert.equal(swapped.changed, true);
  assert.equal(swapped.swappedFromSlot, 0);
  assert.deepEqual(swapped.profile.equippedSkills, ['water_shield', 'fireball', 'wind_dash']);

  // Clicking the same slot returns changed=false cleanly
  const noop = assignSkillToLoadoutSlot(swapped.profile, 1, 'fireball');
  assert.equal(noop.ok, true);
  assert.equal(noop.changed, false);

  // Unlock chain_lightning and replace slot 1 (water_shield)
  const lv3 = grantExperienceToProfile(swapped.profile, 400).profile;
  const replaced = assignSkillToLoadoutSlot(lv3, 0, 'chain_lightning');
  assert.equal(replaced.ok, true);
  assert.equal(replaced.changed, true);
  assert.equal(replaced.replacedSkillId, 'water_shield');
  assert.equal(replaced.swappedFromSlot, undefined);
  assert.deepEqual(replaced.profile.equippedSkills, ['chain_lightning', 'fireball', 'wind_dash']);

  // Duplicate loadout normalization keeps 3 distinct skills
  const deduped = normalizeEquippedSkills(['fireball', 'fireball', 'wind_dash']);
  assert.equal(new Set(deduped).size, 3);
});

test('unlockSkillWithManaShards unlocks Lôi & Thổ skills immediately for elemental combo equipping', () => {
  const starter = createNewProfile('Aria', 1700000000000);
  assert.equal(starter.currency.manaShards, 3);

  const u1 = unlockSkillWithManaShards(starter, 'chain_lightning');
  assert.equal(u1.ok, true);
  assert.equal(u1.profile.currency.manaShards, 2);
  assert.equal(u1.profile.skills.find((s) => s.id === 'chain_lightning')?.unlocked, true);

  const u2 = unlockSkillWithManaShards(u1.profile, 'crystal_quake');
  assert.equal(u2.ok, true);
  assert.equal(u2.profile.currency.manaShards, 0);
  assert.equal(u2.profile.skills.find((s) => s.id === 'crystal_quake')?.unlocked, true);

  // Equip both new elements alongside Water Shield
  const s1 = assignSkillToLoadoutSlot(u2.profile, 0, 'chain_lightning').profile;
  const s2 = assignSkillToLoadoutSlot(s1, 2, 'crystal_quake').profile;
  assert.deepEqual(s2.equippedSkills, ['chain_lightning', 'water_shield', 'crystal_quake']);

  const combos = getActiveLoadoutCombos(s2.equippedSkills).map((c) => c.id);
  assert.ok(combos.includes('electro_charged'));
  assert.ok(combos.includes('crystallize'));

  // Insufficient shards guard
  const zeroShards = createNewProfile('Empty', 1700000000000);
  zeroShards.currency.manaShards = 0;
  const failed = unlockSkillWithManaShards(zeroShards, 'chain_lightning');
  assert.equal(failed.ok, false);
});
