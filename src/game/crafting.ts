import type {
  ActiveBuffState,
  CharacterStats,
  CropStage,
  EquipSlot,
  EquippedItems,
  FarmPlotState,
  SaveProfile,
} from '../types/game';
import {
  ITEM_CATALOG,
  addInventoryItem,
  getItemQuantity,
  makeItem,
  removeInventoryItem,
} from './items';
import { checkAndUnlockProgressionSkills } from './combatMath';

export interface CraftingRecipe {
  id: string;
  outputItemId: string;
  outputQty: number;
  goldCost: number;
  category: 'potion' | 'food' | 'gear';
  ingredients: { itemId: string; quantity: number }[];
}

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'recipe_vital_potion',
    outputItemId: 'vital_potion',
    outputQty: 2,
    goldCost: 10,
    category: 'potion',
    ingredients: [
      { itemId: 'healing_herb', quantity: 2 },
      { itemId: 'slime_gel', quantity: 1 },
    ],
  },
  {
    id: 'recipe_mana_potion',
    outputItemId: 'mana_potion',
    outputQty: 2,
    goldCost: 12,
    category: 'potion',
    ingredients: [
      { itemId: 'magic_herb', quantity: 2 },
      { itemId: 'slime_gel', quantity: 1 },
    ],
  },
  {
    id: 'recipe_sunberry_tart',
    outputItemId: 'sunberry_tart',
    outputQty: 1,
    goldCost: 15,
    category: 'food',
    ingredients: [
      { itemId: 'sunberry_fruit', quantity: 2 },
      { itemId: 'healing_herb', quantity: 1 },
    ],
  },
  {
    id: 'recipe_forest_elixir',
    outputItemId: 'forest_elixir',
    outputQty: 1,
    goldCost: 24,
    category: 'food',
    ingredients: [
      { itemId: 'whisper_leaf', quantity: 2 },
      { itemId: 'spirit_bark', quantity: 1 },
    ],
  },
  {
    id: 'recipe_grilled_perch',
    outputItemId: 'grilled_perch',
    outputQty: 1,
    goldCost: 12,
    category: 'food',
    ingredients: [
      { itemId: 'silver_perch', quantity: 1 },
      { itemId: 'healing_herb', quantity: 1 },
    ],
  },
  {
    id: 'recipe_mystic_koi_soup',
    outputItemId: 'mystic_koi_soup',
    outputQty: 1,
    goldCost: 22,
    category: 'food',
    ingredients: [
      { itemId: 'glowing_koi', quantity: 1 },
      { itemId: 'whisper_leaf', quantity: 1 },
    ],
  },
  {
    id: 'recipe_starlight_feast',
    outputItemId: 'starlight_feast',
    outputQty: 1,
    goldCost: 38,
    category: 'food',
    ingredients: [
      { itemId: 'starlight_salmon', quantity: 1 },
      { itemId: 'sunberry_fruit', quantity: 1 },
      { itemId: 'starflower_petal', quantity: 1 },
    ],
  },
  {
    id: 'recipe_iron_hatchet',
    outputItemId: 'iron_hatchet',
    outputQty: 1,
    goldCost: 30,
    category: 'gear',
    ingredients: [
      { itemId: 'wood', quantity: 6 },
      { itemId: 'stone', quantity: 5 },
    ],
  },
  {
    id: 'recipe_slime_amulet',
    outputItemId: 'slime_amulet',
    outputQty: 1,
    goldCost: 35,
    category: 'gear',
    ingredients: [
      { itemId: 'slime_gel', quantity: 4 },
      { itemId: 'stone', quantity: 3 },
    ],
  },
  {
    id: 'recipe_forest_staff',
    outputItemId: 'forest_staff',
    outputQty: 1,
    goldCost: 65,
    category: 'gear',
    ingredients: [
      { itemId: 'wood', quantity: 6 },
      { itemId: 'spirit_bark', quantity: 3 },
      { itemId: 'magic_herb', quantity: 2 },
    ],
  },
  {
    id: 'recipe_spirit_talisman',
    outputItemId: 'spirit_talisman',
    outputQty: 1,
    goldCost: 60,
    category: 'gear',
    ingredients: [
      { itemId: 'spore_dust', quantity: 3 },
      { itemId: 'spirit_bark', quantity: 3 },
    ],
  },
  {
    id: 'recipe_crystal_pickaxe',
    outputItemId: 'crystal_pickaxe',
    outputQty: 1,
    goldCost: 95,
    category: 'gear',
    ingredients: [
      { itemId: 'crystal', quantity: 4 },
      { itemId: 'wood', quantity: 4 },
      { itemId: 'golem_shard', quantity: 2 },
    ],
  },
  {
    id: 'recipe_spirit_bell',
    outputItemId: 'spirit_bell',
    outputQty: 1,
    goldCost: 45,
    category: 'gear',
    ingredients: [
      { itemId: 'whisper_leaf', quantity: 2 },
      { itemId: 'spirit_bark', quantity: 2 },
      { itemId: 'slime_gel', quantity: 2 },
    ],
  },
  {
    id: 'recipe_crystal_edge',
    outputItemId: 'crystal_edge',
    outputQty: 1,
    goldCost: 120,
    category: 'gear',
    ingredients: [
      { itemId: 'crystal', quantity: 5 },
      { itemId: 'golem_shard', quantity: 3 },
    ],
  },
];

export interface ShopOffer {
  itemId: string;
  buyPrice: number;
  note: string;
}

export const SHOP_OFFERS: ShopOffer[] = [
  { itemId: 'sunberry_seed', buyPrice: 12, note: 'Trồng tại vườn của Mira để thu hoạch Dâu Nắng.' },
  { itemId: 'whisper_seed', buyPrice: 28, note: 'Giống thảo linh quý cho bình Linh Đan Rừng Sâu.' },
  { itemId: 'healing_herb', buyPrice: 18, note: 'Hồi nhanh 35 HP trong khi phiêu lưu.' },
  { itemId: 'mana_potion', buyPrice: 26, note: 'Hồi phục 30 MP để tung combo nguyên tố.' },
  { itemId: 'wooden_blade', buyPrice: 32, note: 'Vũ khí khởi đầu cân bằng cho nhà thám hiểm.' },
  { itemId: 'sunberry_tart', buyPrice: 48, note: 'Tăng ATK, DEF và tốc chạy trong 90 giây.' },
  { itemId: 'iron_hatchet', buyPrice: 75, note: 'Tăng +1 sản lượng khi chặt gỗ và đập đá.' },
  { itemId: 'skill_book_lightning', buyPrice: 95, note: 'Học ngay kỹ năng Lôi [Chuỗi Sét] trước khi đạt Cấp 3.' },
  { itemId: 'skill_book_earth', buyPrice: 120, note: 'Học ngay kỹ năng Thổ [Chấn Động Pha Lê] trước khi đạt Cấp 5.' },
];

export interface CropDefinition {
  seedId: string;
  seedName: string;
  cropItemId: string;
  cropName: string;
  growthSeconds: number;
  yieldQty: number;
}

export const CROP_DEFINITIONS: Record<string, CropDefinition> = {
  sunberry_seed: {
    seedId: 'sunberry_seed',
    seedName: 'Hạt Giống Dâu Nắng',
    cropItemId: 'sunberry_fruit',
    cropName: 'Quả Dâu Nắng',
    growthSeconds: 40,
    yieldQty: 2,
  },
  whisper_seed: {
    seedId: 'whisper_seed',
    seedName: 'Hạt Giống Thảo Linh',
    cropItemId: 'whisper_leaf',
    cropName: 'Lá Linh Khí',
    growthSeconds: 55,
    yieldQty: 2,
  },
};

export interface AncientTreeMilestone {
  tier: number;
  title: string;
  requiredTotalShards: number;
  description: string;
  bonuses: {
    maxHp: number;
    maxMp: number;
    atk: number;
    def: number;
    speed: number;
    critRate: number;
  };
}

export const ANCIENT_TREE_MILESTONES: AncientTreeMilestone[] = [
  {
    tier: 1,
    title: 'Nhựa Sống Đâm Chồi',
    requiredTotalShards: 3,
    description: 'Cành lá Cây Cổ Thụ xanh tươi trở lại (+20 Max HP, +2 DEF vĩnh viễn).',
    bonuses: { maxHp: 20, maxMp: 0, atk: 0, def: 2, speed: 0, critRate: 0 },
  },
  {
    tier: 2,
    title: 'Gió Lành Hồi Sinh',
    requiredTotalShards: 8,
    description: 'Làn gió ma lực lan tỏa khắp Làng Thiên Đường (+12 Max MP, +4 ATK, +0.3 Tốc chạy).',
    bonuses: { maxHp: 20, maxMp: 12, atk: 4, def: 2, speed: 0.3, critRate: 0 },
  },
  {
    tier: 3,
    title: 'Ánh Sáng Cộng Hưởng',
    requiredTotalShards: 16,
    description: 'Cây Cổ Thụ mở khóa ấn ký Quần Đảo Bay (+45 Max HP, +9 ATK, +6% Chí mạng).',
    bonuses: { maxHp: 45, maxMp: 15, atk: 9, def: 4, speed: 0.4, critRate: 0.06 },
  },
];

export interface EffectiveCharacterStats extends CharacterStats {
  elementResist: number;
  gatherBonus: number;
  dropRateBonus: number;
  hpRegenPerSec: number;
  mpRegenBonus: number;
  activeBuffs: ActiveBuffState[];
}

export function createInitialFarmPlots(now = Date.now()): FarmPlotState[] {
  return [
    {
      id: 'plot_west',
      label: 'Luống Vườn Tây',
      seedId: null,
      stage: 'empty',
      progress: 0,
      watered: false,
      updatedAt: now,
    },
    {
      id: 'plot_east',
      label: 'Luống Vườn Đông',
      seedId: null,
      stage: 'empty',
      progress: 0,
      watered: false,
      updatedAt: now,
    },
  ];
}

export function createDefaultEquippedItems(): EquippedItems {
  return {
    weapon: 'wooden_blade',
    charm: null,
    tool: 'traveler_lantern',
  };
}

export function getActiveTreeBonus(tier: number): AncientTreeMilestone['bonuses'] {
  if (tier <= 0) {
    return { maxHp: 0, maxMp: 0, atk: 0, def: 0, speed: 0, critRate: 0 };
  }
  const found =
    ANCIENT_TREE_MILESTONES.find((m) => m.tier === tier) ??
    ANCIENT_TREE_MILESTONES[ANCIENT_TREE_MILESTONES.length - 1];
  return found.bonuses;
}

export function recalculateStats(
  profile: SaveProfile,
  now = Date.now()
): EffectiveCharacterStats {
  const base = profile.characterStats;
  const equipped = profile.equippedItems ?? createDefaultEquippedItems();
  const activeBuffs = (profile.activeBuffs ?? []).filter((b) => b.expiresAt > now);

  let maxHpBonus = 0;
  let maxMpBonus = 0;
  let atkBonus = 0;
  let defBonus = 0;
  let speedBonus = 0;
  let attackSpeedBonus = 0;
  let critBonus = 0;
  let elementResist = 0;
  let gatherBonus = 0;
  let dropRateBonus = 0;
  let hpRegenPerSec = 0;
  let mpRegenBonus = profile.companionUnlocked && profile.companionActive ? 1.5 : 0;

  const slotIds = [equipped.weapon, equipped.charm, equipped.tool];
  for (const itemId of slotIds) {
    if (!itemId) continue;
    const tpl = ITEM_CATALOG[itemId];
    const sb = tpl?.statBonus;
    if (!sb) continue;
    maxHpBonus += sb.maxHp ?? 0;
    maxMpBonus += sb.maxMp ?? 0;
    atkBonus += sb.atk ?? 0;
    defBonus += sb.def ?? 0;
    speedBonus += sb.speed ?? 0;
    critBonus += sb.critRate ?? 0;
    elementResist += sb.elementResist ?? 0;
    gatherBonus += sb.gatherBonus ?? 0;
  }

  const treeBonus = getActiveTreeBonus(profile.worldProgress.ancientTreeTier ?? 0);
  maxHpBonus += treeBonus.maxHp;
  maxMpBonus += treeBonus.maxMp;
  atkBonus += treeBonus.atk;
  defBonus += treeBonus.def;
  speedBonus += treeBonus.speed;
  critBonus += treeBonus.critRate;

  for (const buff of activeBuffs) {
    atkBonus += buff.atkBonus;
    defBonus += buff.defBonus;
    speedBonus += buff.speedBonus;
    critBonus += buff.critBonus;
    attackSpeedBonus += buff.attackSpeedBonus ?? 0;
    dropRateBonus += buff.dropRateBonus ?? 0;
    hpRegenPerSec += buff.hpRegenPerSec ?? 0;
    mpRegenBonus += buff.mpRegenBonus ?? 0;
  }

  const maxHp = Math.max(1, base.maxHp + maxHpBonus);
  const maxMp = Math.max(1, base.maxMp + maxMpBonus);

  return {
    hp: Math.min(maxHp, base.hp),
    maxHp,
    mp: Math.min(maxMp, base.mp),
    maxMp,
    atk: base.atk + atkBonus,
    def: base.def + defBonus,
    speed: Number((base.speed + speedBonus).toFixed(2)),
    attackSpeed: Number((base.attackSpeed + attackSpeedBonus).toFixed(2)),
    critRate: Math.min(0.85, Number((base.critRate + critBonus).toFixed(3))),
    critDamage: base.critDamage,
    elementResist: Math.min(0.6, Number(elementResist.toFixed(2))),
    gatherBonus,
    dropRateBonus: Math.min(0.6, Number(dropRateBonus.toFixed(2))),
    hpRegenPerSec: Number(hpRegenPerSec.toFixed(2)),
    mpRegenBonus: Number(mpRegenBonus.toFixed(2)),
    activeBuffs,
  };
}

export const BASE_MP_REGEN_PER_SEC = 2.0;

export function getPlayerMpRegenPerSec(effective: EffectiveCharacterStats): number {
  return Number((BASE_MP_REGEN_PER_SEC + (effective.mpRegenBonus ?? 0)).toFixed(2));
}

export function formatTimePhase(t: number): 'Buổi Sáng' | 'Buổi Trưa' | 'Buổi Chiều' | 'Buổi Tối' {
  const norm = ((t % 1) + 1) % 1;
  if (norm >= 0.2 && norm < 0.42) return 'Buổi Sáng';
  if (norm >= 0.42 && norm < 0.62) return 'Buổi Trưa';
  if (norm >= 0.62 && norm < 0.78) return 'Buổi Chiều';
  return 'Buổi Tối';
}

export function computeEffectiveStats(
  profile: SaveProfile,
  now = Date.now()
): EffectiveCharacterStats {
  return recalculateStats(profile, now);
}

export function normalizeProfileStats(profile: SaveProfile, now = Date.now()): SaveProfile {
  const effective = recalculateStats(profile, now);
  const activeBuffs = effective.activeBuffs;
  const clampedHp = Math.min(effective.maxHp, Math.max(0, profile.characterStats.hp));
  const clampedMp = Math.min(effective.maxMp, Math.max(0, profile.characterStats.mp));

  if (
    activeBuffs.length === (profile.activeBuffs ?? []).length &&
    clampedHp === profile.characterStats.hp &&
    clampedMp === profile.characterStats.mp
  ) {
    return profile;
  }

  return {
    ...profile,
    activeBuffs,
    characterStats: {
      ...profile.characterStats,
      hp: clampedHp,
      mp: clampedMp,
    },
  };
}

export function equipInventoryItem(
  profile: SaveProfile,
  itemId: string
): { profile: SaveProfile; ok: boolean; slot?: EquipSlot; error?: string } {
  const tpl = ITEM_CATALOG[itemId];
  if (!tpl || tpl.category !== 'equipment' || !tpl.equipSlot) {
    return { profile, ok: false, error: 'Vật phẩm này không thể trang bị.' };
  }
  if (getItemQuantity(profile.inventory, itemId) <= 0) {
    return { profile, ok: false, error: 'Không có vật phẩm này trong túi đồ.' };
  }

  const currentEquipped: EquippedItems = {
    weapon: profile.equippedItems?.weapon ?? null,
    charm: profile.equippedItems?.charm ?? null,
    tool: profile.equippedItems?.tool ?? null,
  };
  const slot = tpl.equipSlot;
  currentEquipped[slot] = itemId;

  const updated: SaveProfile = {
    ...profile,
    equippedItems: currentEquipped,
  };
  return { profile: updated, ok: true, slot };
}

export function unequipSlot(profile: SaveProfile, slot: EquipSlot): SaveProfile {
  const currentEquipped: EquippedItems = {
    weapon: profile.equippedItems?.weapon ?? null,
    charm: profile.equippedItems?.charm ?? null,
    tool: profile.equippedItems?.tool ?? null,
  };
  currentEquipped[slot] = null;
  return {
    ...profile,
    equippedItems: currentEquipped,
  };
}

export function canCraftRecipe(profile: SaveProfile, recipeId: string): boolean {
  const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  if (profile.currency.gold < recipe.goldCost) return false;
  for (const ing of recipe.ingredients) {
    if (getItemQuantity(profile.inventory, ing.itemId) < ing.quantity) {
      return false;
    }
  }
  return true;
}

export function craftRecipe(
  profile: SaveProfile,
  recipeId: string
): { profile: SaveProfile; ok: boolean; error?: string; craftedName?: string } {
  const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { profile, ok: false, error: 'Công thức không tồn tại.' };
  if (profile.currency.gold < recipe.goldCost) {
    return { profile, ok: false, error: 'Không đủ Vàng để chế tạo.' };
  }
  for (const ing of recipe.ingredients) {
    if (getItemQuantity(profile.inventory, ing.itemId) < ing.quantity) {
      return { profile, ok: false, error: 'Thiếu nguyên liệu cần thiết.' };
    }
  }

  let nextInv = profile.inventory;
  for (const ing of recipe.ingredients) {
    nextInv = removeInventoryItem(nextInv, ing.itemId, ing.quantity).inventory;
  }

  const outputItem = makeItem(recipe.outputItemId, recipe.outputQty);
  const added = addInventoryItem(nextInv, outputItem, profile.maxInventorySlots);
  if (added.added < recipe.outputQty) {
    return { profile, ok: false, error: 'Túi đồ đã đầy, không thể nhận thành phẩm.' };
  }

  return {
    ok: true,
    craftedName: outputItem.name,
    profile: {
      ...profile,
      inventory: added.inventory,
      currency: {
        ...profile.currency,
        gold: profile.currency.gold - recipe.goldCost,
      },
    },
  };
}

export function buyFromShop(
  profile: SaveProfile,
  itemId: string,
  qty = 1
): { profile: SaveProfile; ok: boolean; error?: string } {
  const offer = SHOP_OFFERS.find((o) => o.itemId === itemId);
  if (!offer) return { profile, ok: false, error: 'Mặt hàng không có trong sạp.' };
  const amount = Math.max(1, Math.floor(qty));
  const totalCost = offer.buyPrice * amount;
  if (profile.currency.gold < totalCost) {
    return { profile, ok: false, error: 'Không đủ Vàng.' };
  }
  const item = makeItem(itemId, amount);
  const added = addInventoryItem(profile.inventory, item, profile.maxInventorySlots);
  if (added.added < amount) {
    return { profile, ok: false, error: 'Túi đồ đã đầy.' };
  }
  return {
    ok: true,
    profile: {
      ...profile,
      inventory: added.inventory,
      currency: {
        ...profile.currency,
        gold: profile.currency.gold - totalCost,
      },
    },
  };
}

export function sellToShop(
  profile: SaveProfile,
  itemId: string,
  qty = 1
): { profile: SaveProfile; ok: boolean; goldEarned: number; error?: string } {
  const tpl = ITEM_CATALOG[itemId];
  const sellPrice = tpl?.sellPrice ?? 0;
  if (!tpl || sellPrice <= 0 || tpl.category === 'quest') {
    return { profile, ok: false, goldEarned: 0, error: 'Vật phẩm này không thể bán.' };
  }

  const owned = getItemQuantity(profile.inventory, itemId);
  if (owned <= 0) {
    return { profile, ok: false, goldEarned: 0, error: 'Không có vật phẩm để bán.' };
  }

  // Prevent selling currently equipped single copy
  const equipped = profile.equippedItems;
  const isEquipped =
    equipped?.weapon === itemId || equipped?.charm === itemId || equipped?.tool === itemId;
  const maxSellable = isEquipped ? owned - 1 : owned;
  const sellCount = Math.min(maxSellable, Math.max(1, Math.floor(qty)));
  if (sellCount <= 0) {
    return {
      profile,
      ok: false,
      goldEarned: 0,
      error: 'Hãy tháo trang bị trước khi bán bản cuối cùng.',
    };
  }

  const removed = removeInventoryItem(profile.inventory, itemId, sellCount);
  const goldEarned = sellCount * sellPrice;
  return {
    ok: true,
    goldEarned,
    profile: {
      ...profile,
      inventory: removed.inventory,
      currency: {
        ...profile.currency,
        gold: profile.currency.gold + goldEarned,
      },
    },
  };
}

export function plantSeedOnPlot(
  profile: SaveProfile,
  plotId: string,
  seedId: string,
  now = Date.now()
): { profile: SaveProfile; ok: boolean; error?: string } {
  const cropDef = CROP_DEFINITIONS[seedId];
  if (!cropDef) return { profile, ok: false, error: 'Hạt giống không hợp lệ.' };
  if (getItemQuantity(profile.inventory, seedId) <= 0) {
    return { profile, ok: false, error: 'Bạn không có hạt giống này.' };
  }

  const plots = profile.worldProgress.farmPlots ?? createInitialFarmPlots(now);
  const target = plots.find((p) => p.id === plotId);
  if (!target) return { profile, ok: false, error: 'Không tìm thấy luống đất.' };
  if (target.stage !== 'empty') {
    return { profile, ok: false, error: 'Luống đất này đang có cây trồng.' };
  }

  const removed = removeInventoryItem(profile.inventory, seedId, 1);
  const nextPlots: FarmPlotState[] = plots.map((p) =>
    p.id === plotId
      ? {
          ...p,
          seedId,
          stage: 'seedling',
          progress: 0.04,
          watered: false,
          updatedAt: now,
        }
      : p
  );

  return {
    ok: true,
    profile: {
      ...profile,
      inventory: removed.inventory,
      worldProgress: {
        ...profile.worldProgress,
        farmPlots: nextPlots,
      },
    },
  };
}

export function tickFarmPlots(
  plots: readonly FarmPlotState[],
  now = Date.now()
): { plots: FarmPlotState[]; changed: boolean } {
  let changed = false;
  const next = plots.map((plot) => {
    if (plot.stage === 'empty' || plot.stage === 'ripe' || !plot.seedId) {
      return plot;
    }
    const def = CROP_DEFINITIONS[plot.seedId];
    if (!def) return plot;
    const elapsedSec = Math.max(0, (now - plot.updatedAt) / 1000);
    if (elapsedSec < 0.5) return plot;

    const speedMult = plot.watered ? 2.2 : 1.0;
    const nextProgress = Math.min(1, plot.progress + (elapsedSec * speedMult) / def.growthSeconds);
    const nextStage: CropStage =
      nextProgress >= 1 ? 'ripe' : nextProgress >= 0.45 ? 'growing' : 'seedling';

    if (nextProgress !== plot.progress || nextStage !== plot.stage) {
      changed = true;
    }
    return {
      ...plot,
      progress: nextProgress,
      stage: nextStage,
      updatedAt: now,
    };
  });

  return { plots: next, changed };
}

export function waterFarmPlots(
  plots: readonly FarmPlotState[],
  now = Date.now()
): { plots: FarmPlotState[]; wateredCount: number } {
  let wateredCount = 0;
  const next = plots.map((plot) => {
    if (plot.stage === 'empty' || plot.stage === 'ripe' || !plot.seedId) {
      return plot;
    }
    wateredCount += 1;
    const boosted = Math.min(1, plot.progress + (plot.watered ? 0.08 : 0.22));
    const nextStage: CropStage =
      boosted >= 1 ? 'ripe' : boosted >= 0.45 ? 'growing' : 'seedling';
    return {
      ...plot,
      watered: true,
      progress: boosted,
      stage: nextStage,
      updatedAt: now,
    };
  });
  return { plots: next, wateredCount };
}

export function harvestPlot(
  profile: SaveProfile,
  plotId: string,
  now = Date.now()
): { profile: SaveProfile; ok: boolean; itemName?: string; qty?: number; error?: string } {
  const plots = profile.worldProgress.farmPlots ?? createInitialFarmPlots(now);
  const target = plots.find((p) => p.id === plotId);
  if (!target || target.stage !== 'ripe' || !target.seedId) {
    return { profile, ok: false, error: 'Cây chưa chín để thu hoạch.' };
  }
  const def = CROP_DEFINITIONS[target.seedId];
  if (!def) return { profile, ok: false, error: 'Dữ liệu cây trồng lỗi.' };

  const cropItem = makeItem(def.cropItemId, def.yieldQty);
  const added = addInventoryItem(profile.inventory, cropItem, profile.maxInventorySlots);
  if (added.added < def.yieldQty) {
    return { profile, ok: false, error: 'Túi đồ đã đầy!' };
  }

  const nextPlots: FarmPlotState[] = plots.map((p) =>
    p.id === plotId
      ? {
          ...p,
          seedId: null,
          stage: 'empty',
          progress: 0,
          watered: false,
          updatedAt: now,
        }
      : p
  );

  const prevDaily = profile.worldProgress.dailyChallengeProgress ?? {
    sunberryHarvested: 0,
    forestMonstersDefeated: 0,
    fishCaught: 0,
    completedCounts: {},
  };

  return {
    ok: true,
    itemName: cropItem.name,
    qty: def.yieldQty,
    profile: {
      ...profile,
      inventory: added.inventory,
      worldProgress: {
        ...profile.worldProgress,
        farmPlots: nextPlots,
        dailyChallengeProgress: {
          ...prevDaily,
          sunberryHarvested: prevDaily.sunberryHarvested + 1,
        },
      },
    },
  };
}

export function offerManaShardToTree(
  profile: SaveProfile,
  shardsToOffer = 1
): {
  profile: SaveProfile;
  ok: boolean;
  unlockedMilestone?: AncientTreeMilestone;
  error?: string;
} {
  const count = Math.max(1, Math.floor(shardsToOffer));
  if (profile.currency.manaShards < count) {
    return { profile, ok: false, error: 'Bạn không có đủ Mảnh Mana.' };
  }

  const maxRequired = ANCIENT_TREE_MILESTONES[ANCIENT_TREE_MILESTONES.length - 1].requiredTotalShards;
  const currentOfferings = profile.worldProgress.ancientTreeOfferings ?? 0;
  if (currentOfferings >= maxRequired) {
    return { profile, ok: false, error: 'Cây Cổ Thụ đã đạt mức hiến tế tối đa!' };
  }

  const actualOffer = Math.min(count, maxRequired - currentOfferings);
  const nextOfferings = currentOfferings + actualOffer;
  const prevTier = profile.worldProgress.ancientTreeTier ?? 0;

  let nextTier = prevTier;
  let unlockedMilestone: AncientTreeMilestone | undefined;
  for (const m of ANCIENT_TREE_MILESTONES) {
    if (nextOfferings >= m.requiredTotalShards && m.tier > nextTier) {
      nextTier = m.tier;
      unlockedMilestone = m;
    }
  }

  const unlockCompanion = nextTier >= 1 ? true : Boolean(profile.companionUnlocked);
  const activeCompanion =
    nextTier >= 1 && !profile.companionUnlocked ? true : Boolean(profile.companionActive);

  const updatedProfile: SaveProfile = {
    ...profile,
    companionUnlocked: unlockCompanion,
    companionActive: activeCompanion,
    currency: {
      ...profile.currency,
      manaShards: profile.currency.manaShards - actualOffer,
    },
    worldProgress: {
      ...profile.worldProgress,
      ancientTreeOfferings: nextOfferings,
      ancientTreeTier: nextTier,
    },
  };

  return {
    ok: true,
    unlockedMilestone,
    profile: checkAndUnlockProgressionSkills(updatedProfile).profile,
  };
}
