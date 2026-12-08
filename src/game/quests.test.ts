import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewProfile } from '../db/saveValidation';
import { addInventoryItem, makeItem } from './items';
import {
  claimDailyChallenge,
  claimQuestReward,
  getQuestObjectiveLocation,
  getQuestSubProgress,
  syncQuestsWithProfile,
} from './quests';

test('Quests progress automatically and block duplicate reward claims', () => {
  let p = createNewProfile('Kael', 1700000000000);
  p = {
    ...p,
    worldProgress: {
      ...p.worldProgress,
      talkedNpcs: ['elder_rowan'],
    },
  };

  const synced = syncQuestsWithProfile(p);
  const q1 = synced.profile.quests.find((q) => q.id === 'quest_01_new_beginning');
  assert.ok(q1 && q1.completed === true);

  const claim1 = claimQuestReward(synced.profile, 'quest_01_new_beginning');
  assert.ok(claim1.claimed !== null);
  assert.ok(claim1.profile.currency.gold > p.currency.gold);

  // Attempting to claim the same quest again must return null and not grant extra rewards
  const claim2 = claimQuestReward(claim1.profile, 'quest_01_new_beginning');
  assert.equal(claim2.claimed, null);
  assert.equal(claim2.profile.currency.gold, claim1.profile.currency.gold);
});

test('Quest 02 tracks 10 wood and 5 stone from inventory', () => {
  let p = createNewProfile('Mira', 1700000000000);
  p = {
    ...p,
    inventory: addInventoryItem(
      addInventoryItem(p.inventory, makeItem('wood', 10)).inventory,
      makeItem('stone', 5)
    ).inventory,
  };
  const synced = syncQuestsWithProfile(p);
  const q2 = synced.profile.quests.find((q) => q.id === 'quest_02_gathering_hope');
  assert.ok(q2 && q2.completed === true && q2.progress === 15);
});

test('Daily challenges deduct progress, grant rewards, and remain repeatable', () => {
  let p = createNewProfile('Aria', 1700000000000);
  // Before progress is met, claim fails
  const fail = claimDailyChallenge(p, 'daily_angler_catch');
  assert.equal(fail.ok, false);

  p = {
    ...p,
    worldProgress: {
      ...p.worldProgress,
      dailyChallengeProgress: {
        sunberryHarvested: 0,
        forestMonstersDefeated: 0,
        fishCaught: 4,
        completedCounts: {},
      },
    },
  };

  const res = claimDailyChallenge(p, 'daily_angler_catch');
  assert.equal(res.ok, true);
  assert.equal(res.profile.worldProgress.dailyChallengeProgress?.fishCaught, 1);
  assert.equal(res.profile.worldProgress.dailyChallengeProgress?.completedCounts.daily_angler_catch, 1);
  assert.equal(res.profile.currency.gold, p.currency.gold + 55);
  assert.equal(res.profile.currency.manaShards, p.currency.manaShards + 1);
});

test('getQuestSubProgress and getQuestObjectiveLocation track Q01 Rowan guide and Q02 sub-counters', () => {
  let p = createNewProfile('Linh', 1700000000000);
  const objQ1 = getQuestObjectiveLocation(p);
  assert.ok(objQ1);
  assert.equal(objQ1.questId, 'quest_01_new_beginning');
  assert.equal(objQ1.zone, 'haven');
  assert.equal(objQ1.npcId, 'elder_rowan');
  assert.equal(objQ1.x, -3.2);
  assert.equal(objQ1.z, -3.8);

  p = {
    ...p,
    inventory: addInventoryItem(p.inventory, makeItem('wood', 4)).inventory,
  };
  const q2Subs = getQuestSubProgress(p, 'quest_02_gathering_hope');
  assert.equal(q2Subs.length, 2);
  assert.deepEqual(q2Subs[0], { label: 'Gỗ Sồi', current: 4, target: 10, done: false });
  assert.deepEqual(q2Subs[1], { label: 'Đá Cuội', current: 0, target: 5, done: false });
});
