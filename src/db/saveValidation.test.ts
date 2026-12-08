import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENT_SAVE_VERSION,
  createNewProfile,
  validateAndMigrateSaveData,
} from './saveValidation';

test('createNewProfile initializes a valid v4 profile in Haven Village', () => {
  const profile = createNewProfile('  Aria   Dawn  ', 1700000000000);
  assert.equal(profile.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(profile.characterName, 'Aria Dawn');
  assert.equal(profile.characterLevel, 1);
  assert.equal(profile.worldProgress.currentZone, 'haven');
  assert.equal(profile.currency.gold, 50);
  assert.equal(profile.skills.length, 5);
  assert.deepEqual(profile.equippedSkills, ['fireball', 'water_shield', 'wind_dash']);
  assert.equal(profile.quests.length, 7);
  assert.equal(profile.characterStats.maxMp, 60);
  assert.equal(profile.characterStats.mp, 70);
});

test('validateAndMigrateSaveData preserves effective MP 70/70 from equipped lantern across reloads', () => {
  const profile = createNewProfile('Minh', 1700000000000);
  const res = validateAndMigrateSaveData(profile);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.profile.characterStats.mp, 70);
  }
});

test('createNewProfile rejects short or blank names', () => {
  assert.throws(() => createNewProfile(' '), /2 đến 20/);
  assert.throws(() => createNewProfile('A'), /2 đến 20/);
});

test('validateAndMigrateSaveData migrates Phase 1/2 v1 save data cleanly to current version', () => {
  const v1Legacy = {
    saveVersion: 1,
    profileId: 'elysia-legacy-1',
    characterName: 'Lyra',
    characterLevel: 2,
    xp: 25,
    xpToNext: 150,
    characterStats: {
      hp: 100,
      maxHp: 100,
      mp: 50,
      maxMp: 50,
      atk: 12,
      def: 6,
      speed: 6.2,
      critRate: 0.1,
    },
    inventory: [
      {
        id: 'healing_herb',
        name: 'Meadow Herb',
        category: 'consumable',
        quantity: 3,
        description: 'Legacy',
      },
    ],
    pets: [],
    quests: [],
    worldProgress: {
      currentZone: 'haven',
      playerX: 1,
      playerZ: 2,
      playerYaw: 0,
      timeOfDay: 0.34,
      discoveredZones: ['haven'],
      openedChests: [],
      talkedNpcs: ['elder_rowan'],
      ancientTreeRestored: false,
    },
    buildingData: [],
    currency: { gold: 90, manaShards: 4 },
    settings: { preferredQuality: 'high' },
    createdAt: 1700000000000,
    lastSavedAt: 1700000001000,
    lastIdleCalculationAt: 1700000001000,
  };

  const result = validateAndMigrateSaveData(v1Legacy);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.migrated, true);
    assert.equal(result.profile.saveVersion, CURRENT_SAVE_VERSION);
    assert.equal(result.profile.characterName, 'Lyra');
    assert.equal(result.profile.currency.gold, 90);
    assert.equal(result.profile.skills.length, 5);
    assert.equal(result.profile.quests.length, 7);
    assert.equal(result.profile.quests[0].completed, true);
  }
});

test('validateAndMigrateSaveData preserves v3 inventory, farmPlots, and currencies when migrating to v4', () => {
  const latest = createNewProfile('Rowan', 1700000005000);
  const v3Legacy: Record<string, unknown> = {
    ...latest,
    saveVersion: 3,
    skills: latest.skills.slice(0, 3),
    currency: { gold: 320, manaShards: 7 },
    equippedSkills: undefined,
    codex: undefined,
    companionUnlocked: undefined,
    companionActive: undefined,
    worldProgress: {
      ...latest.worldProgress,
      dailyChallengeProgress: undefined,
      ancientTreeTier: 1,
      ancientTreeOfferings: 3,
    },
  };
  delete v3Legacy.equippedSkills;
  delete v3Legacy.codex;

  const migrated = validateAndMigrateSaveData(v3Legacy);
  assert.equal(migrated.ok, true);
  if (migrated.ok) {
    assert.equal(migrated.migrated, true);
    assert.equal(migrated.profile.saveVersion, CURRENT_SAVE_VERSION);
    assert.equal(migrated.profile.currency.gold, 320);
    assert.equal(migrated.profile.currency.manaShards, 7);
    assert.equal(migrated.profile.worldProgress.farmPlots?.length, 2);
    assert.equal(migrated.profile.skills.length, 5);
    assert.equal(
      migrated.profile.skills.find((s) => s.id === 'chain_lightning')?.unlocked,
      true
    );
    assert.equal(migrated.profile.companionUnlocked, true);
    assert.ok(migrated.profile.codex);
    assert.ok(migrated.profile.worldProgress.dailyChallengeProgress);
  }
});

test('validateAndMigrateSaveData rejects corrupt, missing, or future-version saves', () => {
  assert.equal(validateAndMigrateSaveData(null).ok, false);
  assert.equal(validateAndMigrateSaveData('corrupt').ok, false);

  const valid = createNewProfile('Mira', 1700000002000);
  const futureVersion = { ...valid, saveVersion: CURRENT_SAVE_VERSION + 5 };
  assert.equal(validateAndMigrateSaveData(futureVersion).ok, false);

  const badZone = {
    ...valid,
    worldProgress: { ...valid.worldProgress, currentZone: 'invalid_zone' },
  };
  assert.equal(validateAndMigrateSaveData(badZone).ok, false);
});
