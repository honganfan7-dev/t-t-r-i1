import type { EquipSlot, InventoryItem, ItemCategory, ItemEquipBonus, ItemRarity } from '../types/game';

export interface ItemTemplate {
  id: string;
  name: string;
  category: ItemCategory;
  rarity: ItemRarity;
  icon: string;
  stackLimit: number;
  description: string;
  healHp?: number;
  restoreMp?: number;
  equipSlot?: EquipSlot;
  statBonus?: ItemEquipBonus;
  buffEffect?: {
    id: string;
    name: string;
    atkBonus: number;
    defBonus: number;
    speedBonus: number;
    critBonus: number;
    attackSpeedBonus?: number;
    dropRateBonus?: number;
    hpRegenPerSec?: number;
    mpRegenBonus?: number;
    durationSec: number;
  };
  sellPrice?: number;
  isSeed?: boolean;
  cropResultId?: string;
}

export const ITEM_CATALOG: Record<string, ItemTemplate> = {
  traveler_lantern: {
    id: 'traveler_lantern',
    name: 'Đèn Lồng Lữ Khách',
    category: 'equipment',
    rarity: 'uncommon',
    icon: 'lantern',
    stackLimit: 1,
    description: 'Chiếc đèn đồng ấm áp soi sáng bước chân người lữ hành. (+10 MP, +1 DEF, +0.25 Tốc chạy)',
    equipSlot: 'tool',
    statBonus: { maxMp: 10, def: 1, speed: 0.25 },
    sellPrice: 18,
  },
  wooden_blade: {
    id: 'wooden_blade',
    name: 'Kiếm Gỗ Tân Thủ',
    category: 'equipment',
    rarity: 'common',
    icon: 'sword',
    stackLimit: 1,
    description: 'Thanh kiếm gỗ sồi cân bằng dành cho lữ khách mới. (+5 ATK, +2% Chí mạng)',
    equipSlot: 'weapon',
    statBonus: { atk: 5, critRate: 0.02 },
    sellPrice: 16,
  },
  forest_staff: {
    id: 'forest_staff',
    name: 'Trượng Rừng Thì Thầm',
    category: 'equipment',
    rarity: 'rare',
    icon: 'staff',
    stackLimit: 1,
    description: 'Quyền trượng khảm linh khí rừng già khuếch đại phép thuật. (+11 ATK, +15 MP, +4% Chí mạng)',
    equipSlot: 'weapon',
    statBonus: { atk: 11, maxMp: 15, critRate: 0.04 },
    sellPrice: 70,
  },
  crystal_edge: {
    id: 'crystal_edge',
    name: 'Kiếm Pha Lê Ánh Sáng',
    category: 'equipment',
    rarity: 'epic',
    icon: 'sword',
    stackLimit: 1,
    description: 'Thanh kiếm tinh thể Hang Pha Lê sắc bén rực sáng. (+18 ATK, +8% Chí mạng, +0.4 Tốc chạy)',
    equipSlot: 'weapon',
    statBonus: { atk: 18, critRate: 0.08, speed: 0.4 },
    sellPrice: 145,
  },
  rowan_charm: {
    id: 'rowan_charm',
    name: 'Bùa Lá Rowan',
    category: 'equipment',
    rarity: 'uncommon',
    icon: 'charm',
    stackLimit: 1,
    description: 'Chiếc bùa gỗ khắc hình lá được Trưởng Lão Rowan ban tặng. (+20 HP, +3 DEF, +8% Kháng nguyên tố)',
    equipSlot: 'charm',
    statBonus: { maxHp: 20, def: 3, elementResist: 0.08 },
    sellPrice: 25,
  },
  slime_amulet: {
    id: 'slime_amulet',
    name: 'Bùa Slime Bền Bỉ',
    category: 'equipment',
    rarity: 'uncommon',
    icon: 'charm',
    stackLimit: 1,
    description: 'Viên tinh chất Slime cô đặc giảm chấn thương va chạm. (+35 HP, +4 DEF, +10% Kháng nguyên tố)',
    equipSlot: 'charm',
    statBonus: { maxHp: 35, def: 4, elementResist: 0.1 },
    sellPrice: 40,
  },
  spirit_talisman: {
    id: 'spirit_talisman',
    name: 'Hộ Phù Linh Hồn',
    category: 'equipment',
    rarity: 'rare',
    icon: 'charm',
    stackLimit: 1,
    description: 'Linh phù kết hợp giữa vỏ cây cổ và bào tử phát sáng. (+6 ATK, +20 MP, +5% Chí mạng, +15% Kháng)',
    equipSlot: 'charm',
    statBonus: { atk: 6, maxMp: 20, critRate: 0.05, elementResist: 0.15 },
    sellPrice: 85,
  },
  iron_hatchet: {
    id: 'iron_hatchet',
    name: 'Rìu Sắt Khai Phá',
    category: 'equipment',
    rarity: 'uncommon',
    icon: 'tool',
    stackLimit: 1,
    description: 'Rìu rèn sắc bén tăng +1 sản lượng mỗi lần thu thập tài nguyên và +4 ATK.',
    equipSlot: 'tool',
    statBonus: { atk: 4, gatherBonus: 1 },
    sellPrice: 38,
  },
  crystal_pickaxe: {
    id: 'crystal_pickaxe',
    name: 'Cuốc Pha Lê Elysia',
    category: 'equipment',
    rarity: 'rare',
    icon: 'tool',
    stackLimit: 1,
    description: 'Công cụ tinh thể cao cấp tăng +2 sản lượng thu thập, +7 ATK và +15 MP.',
    equipSlot: 'tool',
    statBonus: { atk: 7, maxMp: 15, gatherBonus: 2 },
    sellPrice: 105,
  },
  healing_herb: {
    id: 'healing_herb',
    name: 'Thảo Dược Đồng Cỏ',
    category: 'consumable',
    rarity: 'common',
    icon: 'herb',
    stackLimit: 30,
    description: 'Lá thơm hái từ Làng Thiên Đường giúp hồi phục 35 HP.',
    healHp: 35,
    sellPrice: 8,
  },
  mana_potion: {
    id: 'mana_potion',
    name: 'Bình Tinh Chất Mana',
    category: 'consumable',
    rarity: 'uncommon',
    icon: 'potion',
    stackLimit: 20,
    description: 'Nước suối pha lê mát lành giúp hồi phục 30 MP.',
    restoreMp: 30,
    sellPrice: 12,
  },
  vital_potion: {
    id: 'vital_potion',
    name: 'Bình Hồi Sinh Lớn',
    category: 'consumable',
    rarity: 'uncommon',
    icon: 'potion',
    stackLimit: 20,
    description: 'Thuốc pha chế tại bàn rèn hồi phục 90 HP và 25 MP tức thì.',
    healHp: 90,
    restoreMp: 25,
    sellPrice: 24,
  },
  sunberry_fruit: {
    id: 'sunberry_fruit',
    name: 'Quả Dâu Nắng',
    category: 'consumable',
    rarity: 'common',
    icon: 'fruit',
    stackLimit: 30,
    description: 'Trái dâu vàng chín mọng thu hoạch từ vườn Mira. Hồi 45 HP và 10 MP.',
    healHp: 45,
    restoreMp: 10,
    sellPrice: 15,
  },
  whisper_leaf: {
    id: 'whisper_leaf',
    name: 'Lá Linh Khí',
    category: 'consumable',
    rarity: 'uncommon',
    icon: 'herb',
    stackLimit: 30,
    description: 'Lá phép thanh khiết thu hoạch từ vườn Mira. Hồi 30 HP và 30 MP.',
    healHp: 30,
    restoreMp: 30,
    sellPrice: 28,
  },
  sunberry_tart: {
    id: 'sunberry_tart',
    name: 'Bánh Tart Dâu Nắng',
    category: 'consumable',
    rarity: 'uncommon',
    icon: 'food',
    stackLimit: 15,
    description: 'Món bánh thơm lừng hồi 55 HP và tăng +5 ATK, +3 DEF, +0.4 Tốc chạy, +5% Chí mạng trong 90s.',
    healHp: 55,
    buffEffect: {
      id: 'buff_sunberry_tart',
      name: 'Ấm Áp Dâu Nắng',
      atkBonus: 5,
      defBonus: 3,
      speedBonus: 0.4,
      critBonus: 0.05,
      durationSec: 90,
    },
    sellPrice: 32,
  },
  forest_elixir: {
    id: 'forest_elixir',
    name: 'Linh Đan Rừng Sâu',
    category: 'consumable',
    rarity: 'rare',
    icon: 'potion',
    stackLimit: 15,
    description: 'Linh dược hồi 50 MP và tăng +8 ATK, +4 DEF, +0.5 Tốc chạy, +8% Chí mạng trong 120s.',
    restoreMp: 50,
    buffEffect: {
      id: 'buff_forest_elixir',
      name: 'Linh Khí Rừng',
      atkBonus: 8,
      defBonus: 4,
      speedBonus: 0.5,
      critBonus: 0.08,
      durationSec: 120,
    },
    sellPrice: 52,
  },
  grilled_perch: {
    id: 'grilled_perch',
    name: 'Cá Vược Nướng Thảo Mộc',
    category: 'consumable',
    rarity: 'common',
    icon: 'food',
    stackLimit: 15,
    description:
      'Hồi 60 HP, tăng +4 ATK, +12% tốc đánh và hồi 1.5 HP/giây trong 90 giây.',
    healHp: 60,
    buffEffect: {
      id: 'buff_grilled_perch',
      name: 'Hương Vị Biển Cả',
      atkBonus: 4,
      defBonus: 1,
      speedBonus: 0.25,
      critBonus: 0.03,
      attackSpeedBonus: 0.12,
      hpRegenPerSec: 1.5,
      durationSec: 90,
    },
    sellPrice: 28,
  },
  mystic_koi_soup: {
    id: 'mystic_koi_soup',
    name: 'Súp Cá Chép Linh Khí',
    category: 'consumable',
    rarity: 'uncommon',
    icon: 'food',
    stackLimit: 15,
    description:
      'Hồi 35 HP & 45 MP, tăng +4 DEF, +15% tỷ lệ rơi vật phẩm và +2 MP/giây trong 120 giây.',
    healHp: 35,
    restoreMp: 45,
    buffEffect: {
      id: 'buff_mystic_koi_soup',
      name: 'Chúc Phúc Thủy Linh',
      atkBonus: 2,
      defBonus: 4,
      speedBonus: 0.2,
      critBonus: 0.04,
      dropRateBonus: 0.15,
      mpRegenBonus: 2.0,
      durationSec: 120,
    },
    sellPrice: 48,
  },
  starlight_feast: {
    id: 'starlight_feast',
    name: 'Tiệc Cá Hồi Ánh Sao',
    category: 'consumable',
    rarity: 'rare',
    icon: 'food',
    stackLimit: 10,
    description:
      'Món thượng hạng hồi 85 HP & 40 MP, +10 ATK, +5 DEF, +15% tốc đánh, +20% rơi đồ, +2 HP/MP mỗi giây (150s).',
    healHp: 85,
    restoreMp: 40,
    buffEffect: {
      id: 'buff_starlight_feast',
      name: 'Tinh Quang Thịnh Yến',
      atkBonus: 10,
      defBonus: 5,
      speedBonus: 0.45,
      critBonus: 0.08,
      attackSpeedBonus: 0.15,
      dropRateBonus: 0.2,
      hpRegenPerSec: 2.0,
      mpRegenBonus: 2.0,
      durationSec: 150,
    },
    sellPrice: 86,
  },
  spirit_bell: {
    id: 'spirit_bell',
    name: 'Chuông Tinh Linh Lá',
    category: 'consumable',
    rarity: 'rare',
    icon: 'charm',
    stackLimit: 1,
    description:
      'Rung chuông để triệu hồi Tinh Linh Lá đồng hành: tự nhặt vật phẩm rơi, phát sáng ban đêm và hồi +1.5 MP/giây.',
    sellPrice: 60,
  },
  skill_book_lightning: {
    id: 'skill_book_lightning',
    name: 'Sách Kỹ Năng: Chuỗi Sét',
    category: 'consumable',
    rarity: 'rare',
    icon: 'blossom',
    stackLimit: 1,
    description: 'Đọc để lĩnh hội kỹ năng nguyên tố Lôi [Chuỗi Sét] nhảy qua tối đa 3 mục tiêu.',
    sellPrice: 55,
  },
  skill_book_earth: {
    id: 'skill_book_earth',
    name: 'Sách Kỹ Năng: Chấn Động Pha Lê',
    category: 'consumable',
    rarity: 'rare',
    icon: 'crystal',
    stackLimit: 1,
    description: 'Đọc để lĩnh hội kỹ năng nguyên tố Thổ [Chấn Động Pha Lê] giáng địa chấn và tạo khiên tinh thể.',
    sellPrice: 70,
  },
  wood: {
    id: 'wood',
    name: 'Gỗ Sồi Elysia',
    category: 'resource',
    rarity: 'common',
    icon: 'wood',
    stackLimit: 99,
    description: 'Gỗ chắc khỏe khai thác từ các tán cây quanh đảo.',
    sellPrice: 5,
  },
  stone: {
    id: 'stone',
    name: 'Đá Cuội Nguyên Sinh',
    category: 'resource',
    rarity: 'common',
    icon: 'stone',
    stackLimit: 99,
    description: 'Đá cứng khai thác từ những khối đá tự nhiên trên đảo.',
    sellPrice: 6,
  },
  magic_herb: {
    id: 'magic_herb',
    name: 'Thảo Dược Phép',
    category: 'resource',
    rarity: 'uncommon',
    icon: 'magic_herb',
    stackLimit: 50,
    description: 'Cây thuốc phát sáng nhẹ trong Rừng Thì Thầm, giàu linh khí.',
    sellPrice: 14,
  },
  crystal: {
    id: 'crystal',
    name: 'Pha Lê Ánh Sáng',
    category: 'resource',
    rarity: 'rare',
    icon: 'crystal',
    stackLimit: 99,
    description: 'Tinh thể năng lượng thuần khiết khai thác từ Hang Pha Lê.',
    sellPrice: 22,
  },
  starflower_petal: {
    id: 'starflower_petal',
    name: 'Cánh Hoa Tinh Tú',
    category: 'resource',
    rarity: 'rare',
    icon: 'blossom',
    stackLimit: 50,
    description: 'Cánh hoa phát sáng chỉ nở vào Đêm Sao trong Rừng Thì Thầm.',
    sellPrice: 24,
  },
  silver_perch: {
    id: 'silver_perch',
    name: 'Cá Vược Bạc',
    category: 'resource',
    rarity: 'common',
    icon: 'fruit',
    stackLimit: 30,
    description: 'Loài cá óng ánh dễ câu ở cầu gỗ Làng Thiên Đường.',
    sellPrice: 14,
  },
  glowing_koi: {
    id: 'glowing_koi',
    name: 'Cá Chép Phát Quang',
    category: 'resource',
    rarity: 'uncommon',
    icon: 'fruit',
    stackLimit: 30,
    description: 'Cá chép thấm linh khí từ hồ nước Rừng Thì Thầm.',
    sellPrice: 28,
  },
  starlight_salmon: {
    id: 'starlight_salmon',
    name: 'Cá Hồi Ánh Sao',
    category: 'resource',
    rarity: 'rare',
    icon: 'fruit',
    stackLimit: 20,
    description: 'Loài cá quý hiếm phản chiếu ánh sao, nguyên liệu cho món đại tiệc.',
    sellPrice: 48,
  },
  slime_gel: {
    id: 'slime_gel',
    name: 'Tinh Chất Slime',
    category: 'material',
    rarity: 'common',
    icon: 'gel',
    stackLimit: 50,
    description: 'Chất gel óng ánh dùng trong chế tạo thuốc và vật phẩm.',
    sellPrice: 8,
  },
  spirit_bark: {
    id: 'spirit_bark',
    name: 'Vỏ Cây Linh Hồn',
    category: 'material',
    rarity: 'uncommon',
    icon: 'bark',
    stackLimit: 50,
    description: 'Mảnh vỏ cây thấm đẫm ma lực của Rừng Thì Thầm.',
    sellPrice: 16,
  },
  spore_dust: {
    id: 'spore_dust',
    name: 'Bụi Bào Tử Sáng',
    category: 'material',
    rarity: 'uncommon',
    icon: 'spore',
    stackLimit: 50,
    description: 'Bụi nấm phát quang thu được từ Nấm Hoang Dại.',
    sellPrice: 15,
  },
  golem_shard: {
    id: 'golem_shard',
    name: 'Mảnh Lõi Golem',
    category: 'material',
    rarity: 'rare',
    icon: 'shard',
    stackLimit: 50,
    description: 'Mảnh tinh thể nặng trĩu rơi ra từ Người Đá Pha Lê.',
    sellPrice: 28,
  },
  sunberry_seed: {
    id: 'sunberry_seed',
    name: 'Hạt Giống Dâu Nắng',
    category: 'material',
    rarity: 'common',
    icon: 'seed',
    stackLimit: 50,
    description: 'Hạt giống vàng ươm sẵn sàng gieo trồng tại khu vườn của Mira.',
    isSeed: true,
    cropResultId: 'sunberry_fruit',
    sellPrice: 6,
  },
  whisper_seed: {
    id: 'whisper_seed',
    name: 'Hạt Giống Thảo Linh',
    category: 'material',
    rarity: 'uncommon',
    icon: 'seed',
    stackLimit: 50,
    description: 'Hạt giống thảo linh quý từ Rừng Thì Thầm, lớn nhanh khi tưới bằng Khiên Nước.',
    isSeed: true,
    cropResultId: 'whisper_leaf',
    sellPrice: 14,
  },
  whisper_blossom: {
    id: 'whisper_blossom',
    name: 'Hoa Thì Thầm',
    category: 'quest',
    rarity: 'rare',
    icon: 'blossom',
    stackLimit: 10,
    description: 'Cánh hoa phát sáng tìm thấy trong rương cổ Rừng Thì Thầm.',
  },
  prism_shard: {
    id: 'prism_shard',
    name: 'Lăng Kính Cổ Ngữ',
    category: 'quest',
    rarity: 'rare',
    icon: 'crystal',
    stackLimit: 10,
    description: 'Tinh thể lam ngọc cộng hưởng với mạch ma lực Hang Pha Lê.',
  },
  ancient_core: {
    id: 'ancient_core',
    name: 'Lõi Cổ Đại',
    category: 'quest',
    rarity: 'epic',
    icon: 'core',
    stackLimit: 1,
    description: 'Trái tim năng lượng rực sáng của Hộ Vệ Pha Lê, dùng để đánh thức Cây Cổ Thụ.',
  },
};

export function makeItem(id: string, quantity = 1): InventoryItem {
  const tpl = ITEM_CATALOG[id];
  if (!tpl) {
    return {
      id,
      name: id,
      category: 'resource',
      rarity: 'common',
      icon: 'stone',
      quantity,
      stackLimit: 99,
      description: '',
    };
  }
  return {
    id: tpl.id,
    name: tpl.name,
    category: tpl.category,
    rarity: tpl.rarity,
    icon: tpl.icon,
    quantity,
    stackLimit: tpl.stackLimit,
    description: tpl.description,
  };
}

export function getItemQuantity(inventory: readonly InventoryItem[], itemId: string): number {
  let total = 0;
  for (const item of inventory) {
    if (item.id === itemId) total += item.quantity;
  }
  return total;
}

export function addInventoryItem(
  inventory: readonly InventoryItem[],
  item: InventoryItem,
  maxSlots = 24
): { inventory: InventoryItem[]; added: number; overflow: number } {
  const next = inventory.map((entry) => ({ ...entry }));
  let remaining = Math.max(0, Math.floor(item.quantity));
  if (remaining === 0) {
    return { inventory: next, added: 0, overflow: 0 };
  }

  const limit = Math.max(1, item.stackLimit || 99);

  // Fill existing partial stacks first
  for (const existing of next) {
    if (existing.id === item.id && existing.quantity < limit) {
      const space = limit - existing.quantity;
      const take = Math.min(space, remaining);
      existing.quantity += take;
      remaining -= take;
      if (remaining === 0) break;
    }
  }

  // Create new stacks while slots available
  while (remaining > 0 && next.length < maxSlots) {
    const take = Math.min(limit, remaining);
    next.push({
      ...item,
      quantity: take,
    });
    remaining -= take;
  }

  return {
    inventory: next,
    added: item.quantity - remaining,
    overflow: remaining,
  };
}

export function removeInventoryItem(
  inventory: readonly InventoryItem[],
  itemId: string,
  amount: number
): { inventory: InventoryItem[]; removed: number } {
  let toRemove = Math.max(0, Math.floor(amount));
  const next: InventoryItem[] = [];
  let removed = 0;

  for (const entry of inventory) {
    if (entry.id === itemId && toRemove > 0) {
      const take = Math.min(entry.quantity, toRemove);
      toRemove -= take;
      removed += take;
      if (entry.quantity - take > 0) {
        next.push({ ...entry, quantity: entry.quantity - take });
      }
    } else {
      next.push({ ...entry });
    }
  }

  return { inventory: next, removed };
}

const CATEGORY_ORDER: Record<ItemCategory, number> = {
  quest: 0,
  equipment: 1,
  consumable: 2,
  resource: 3,
  material: 4,
};

const RARITY_ORDER: Record<ItemRarity, number> = {
  epic: 0,
  rare: 1,
  uncommon: 2,
  common: 3,
};

export function sortInventory(inventory: readonly InventoryItem[]): InventoryItem[] {
  return [...inventory].sort((a, b) => {
    const catDiff = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
    if (catDiff !== 0) return catDiff;
    const rarDiff = RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity];
    if (rarDiff !== 0) return rarDiff;
    return a.name.localeCompare(b.name, 'vi');
  });
}
