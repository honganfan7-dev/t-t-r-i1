import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENT_SAVE_VERSION,
  createNewProfile,
  validateAndMigrateSaveData,
} from '../db/saveValidation';
import {
  BASE_MP_REGEN_PER_SEC,
  buyFromShop,
  computeEffectiveStats,
  craftRecipe,
  equipInventoryItem,
  formatTimePhase,
  getPlayerMpRegenPerSec,
  harvestPlot,
  offerManaShardToTree,
  plantSeedOnPlot,
  recalculateStats,
  sellToShop,
  tickFarmPlots,
  unequipSlot,
  waterFarmPlots,
} from './crafting';
import { ITEM_CATALOG, addInventoryItem, getItemQuantity, makeItem } from './items';

test('Equipment slots and unequip modify Aria effective combat and gather stats', () => {
  let profile = createNewProfile('Aria', 1000);
  // Default profile equips wooden_blade (+5 ATK) and traveler_lantern (+10 MaxMP, +1 DEF)
  const baseEff = computeEffectiveStats(profile, 1000);
  assert.equal(baseEff.atk, profile.characterStats.atk + 5);
  assert.equal(baseEff.maxMp, profile.characterStats.maxMp + 10);

  // Give Aria crystal_edge (+18 ATK) & crystal_pickaxe (+7 ATK, +2 gatherBonus) and equip them
  profile = {
    ...profile,
    inventory: addInventoryItem(
      addInventoryItem(profile.inventory, makeItem('crystal_edge', 1), 24).inventory,
      makeItem('crystal_pickaxe', 1),
      24
    ).inventory,
  };
  const eq1 = equipInventoryItem(profile, 'crystal_edge');
  assert.equal(eq1.ok, true);
  const eq2 = equipInventoryItem(eq1.profile, 'crystal_pickaxe');
  assert.equal(eq2.ok, true);

  const boostedEff = computeEffectiveStats(eq2.profile, 1000);
  assert.equal(boostedEff.atk, profile.characterStats.atk + 25);
  assert.equal(boostedEff.gatherBonus, 2);

  // Unequip weapon leaves only crystal_pickaxe (+7 ATK)
  const unequipped = unequipSlot(eq2.profile, 'weapon');
  assert.equal(computeEffectiveStats(unequipped, 1000).atk, profile.characterStats.atk + 7);
});

test('Crafting consumes ingredients and gold and produces upgraded gear or potions', () => {
  let profile = createNewProfile('Aria', 1000);
  profile = {
    ...profile,
    currency: { ...profile.currency, gold: 100 },
    inventory: addInventoryItem(
      addInventoryItem(profile.inventory, makeItem('wood', 6), 24).inventory,
      makeItem('stone', 5),
      24
    ).inventory,
  };

  const res = craftRecipe(profile, 'recipe_iron_hatchet');
  assert.equal(res.ok, true);
  assert.equal(getItemQuantity(res.profile.inventory, 'iron_hatchet'), 1);
  assert.equal(getItemQuantity(res.profile.inventory, 'wood'), 0);
  assert.equal(res.profile.currency.gold, 70);
});

test('Finn shop supports buying and selling while protecting last equipped item', () => {
  const profile = createNewProfile('Aria', 1000);
  const startGold = profile.currency.gold;

  // Buy sunberry_seed (12 Gold)
  const bought = buyFromShop(profile, 'sunberry_seed', 1);
  assert.equal(bought.ok, true);
  assert.equal(bought.profile.currency.gold, startGold - 12);
  assert.equal(getItemQuantity(bought.profile.inventory, 'sunberry_seed'), 3);

  // Cannot sell equipped wooden_blade when only 1 copy exists
  const failSell = sellToShop(bought.profile, 'wooden_blade', 1);
  assert.equal(failSell.ok, false);

  // Can sell healing_herb
  const sold = sellToShop(bought.profile, 'healing_herb', 2);
  assert.equal(sold.ok, true);
  assert.ok(sold.goldEarned > 0);
  assert.equal(getItemQuantity(sold.profile.inventory, 'healing_herb'), 2);
});

test('Mira farm plots grow faster when watered and yield crops on harvest', () => {
  const t0 = 100_000;
  const profile = createNewProfile('Aria', t0);
  const planted = plantSeedOnPlot(profile, 'plot_west', 'sunberry_seed', t0);
  assert.equal(planted.ok, true);
  assert.equal(getItemQuantity(planted.profile.inventory, 'sunberry_seed'), 1);

  // Watering accelerates growth and sets watered = true
  const watered = waterFarmPlots(planted.profile.worldProgress.farmPlots ?? [], t0 + 1000);
  assert.equal(watered.wateredCount, 1);
  assert.equal(watered.plots[0].watered, true);

  // Advance 15 seconds while watered (speed 2.2x => 33/40 > 0.825 + initial ~0.26 >= 1.0)
  const ticked = tickFarmPlots(watered.plots, t0 + 16_000);
  assert.equal(ticked.changed, true);
  assert.equal(ticked.plots[0].stage, 'ripe');

  const harvested = harvestPlot(
    {
      ...planted.profile,
      worldProgress: { ...planted.profile.worldProgress, farmPlots: ticked.plots },
    },
    'plot_west',
    t0 + 17_000
  );
  assert.equal(harvested.ok, true);
  assert.equal(getItemQuantity(harvested.profile.inventory, 'sunberry_fruit'), 2);
  assert.equal(harvested.profile.worldProgress.farmPlots?.[0].stage, 'empty');
});

test('Ancient Tree Tier 1 unlocks Leaf Spirit companion, Chain Lightning, and stat bonuses', () => {
  const profile = createNewProfile('Aria', 1000);
  assert.equal(profile.worldProgress.ancientTreeTier, 0);

  const offered = offerManaShardToTree(profile, 3);
  assert.equal(offered.ok, true);
  assert.equal(offered.unlockedMilestone?.tier, 1);
  assert.equal(offered.profile.worldProgress.ancientTreeTier, 1);
  assert.equal(offered.profile.currency.manaShards, 0);
  assert.equal(offered.profile.companionUnlocked, true);
  assert.equal(offered.profile.companionActive, true);
  assert.equal(
    offered.profile.skills.find((s) => s.id === 'chain_lightning')?.unlocked,
    true
  );

  const eff = recalculateStats(offered.profile, 1000);
  assert.equal(eff.maxHp, profile.characterStats.maxHp + 20);
  assert.equal(eff.mpRegenBonus, 1.5);
});

test('Seafood buff items add attack speed, drop rate, and passive regen via recalculateStats', () => {
  const baseProfile = createNewProfile('Aria', 10_000);
  const feastBuff = ITEM_CATALOG.starlight_feast.buffEffect;
  assert.ok(feastBuff);

  const buffedProfile = {
    ...baseProfile,
    activeBuffs: [
      {
        id: feastBuff.id,
        name: feastBuff.name,
        atkBonus: feastBuff.atkBonus,
        defBonus: feastBuff.defBonus,
        speedBonus: feastBuff.speedBonus,
        critBonus: feastBuff.critBonus,
        attackSpeedBonus: feastBuff.attackSpeedBonus,
        dropRateBonus: feastBuff.dropRateBonus,
        hpRegenPerSec: feastBuff.hpRegenPerSec,
        mpRegenBonus: feastBuff.mpRegenBonus,
        expiresAt: 10_000 + feastBuff.durationSec * 1000,
      },
    ],
  };

  const eff = recalculateStats(buffedProfile, 10_500);
  assert.ok(eff.attackSpeed > baseProfile.characterStats.attackSpeed);
  assert.ok(eff.dropRateBonus >= 0.2);
  assert.ok(eff.hpRegenPerSec >= 2);
  assert.ok(eff.mpRegenBonus >= 2);
});

test('v2 save profile migrates cleanly to current saveVersion with equipment and farm plots initialized', () => {
  const latest = createNewProfile('Khai', 5000);
  const v2Raw: Record<string, unknown> = {
    ...latest,
    saveVersion: 2,
    equippedItems: undefined,
    activeBuffs: undefined,
    worldProgress: {
      ...latest.worldProgress,
      farmPlots: undefined,
      ancientTreeOfferings: undefined,
      ancientTreeTier: undefined,
    },
  };
  delete v2Raw.equippedItems;
  delete v2Raw.activeBuffs;

  const res = validateAndMigrateSaveData(v2Raw);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.migrated, true);
    assert.equal(res.profile.saveVersion, CURRENT_SAVE_VERSION);
    assert.equal(res.profile.characterName, 'Khai');
    assert.equal(res.profile.worldProgress.farmPlots?.length, 2);
    assert.equal(res.profile.worldProgress.ancientTreeOfferings, 0);
    assert.equal(res.profile.equippedItems?.tool, 'traveler_lantern');
  }
});

test('getPlayerMpRegenPerSec and 4-phase formatTimePhase work consistently', () => {
  const profile = createNewProfile('Khai', 1000);
  const effBase = recalculateStats(profile, 1000);
  assert.equal(getPlayerMpRegenPerSec(effBase), BASE_MP_REGEN_PER_SEC);

  const offered = offerManaShardToTree(profile, 3);
  const effTree = recalculateStats(offered.profile, 1000);
  assert.equal(getPlayerMpRegenPerSec(effTree), 3.5);

  assert.equal(formatTimePhase(0.28), 'Buổi Sáng');
  assert.equal(formatTimePhase(0.5), 'Buổi Trưa');
  assert.equal(formatTimePhase(0.7), 'Buổi Chiều');
  assert.equal(formatTimePhase(0.88), 'Buổi Tối');
});
