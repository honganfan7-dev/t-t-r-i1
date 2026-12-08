import type {
  ElementType,
  ElementalComboId,
  MonsterKind,
  SaveProfile,
  SkillId,
} from '../types/game';

export const MAX_PLAYER_LEVEL = 20;

export interface SkillDefinition {
  id: SkillId;
  name: string;
  element: Exclude<ElementType, 'physical'>;
  keyHint: string;
  manaCost: number;
  cooldown: number;
  baseMultiplier: number;
  description: string;
  unlockHint: string;
}

export const SKILL_DEFINITIONS: Record<SkillId, SkillDefinition> = {
  fireball: {
    id: 'fireball',
    name: 'Cầu Lửa',
    element: 'fire',
    keyHint: '1',
    manaCost: 12,
    cooldown: 3.2,
    baseMultiplier: 1.75,
    description: 'Phóng quả cầu lửa nổ tung khi chạm mục tiêu, gây sát thương Hỏa và thiêu đốt 3 giây.',
    unlockHint: 'Mở khóa mặc định',
  },
  water_shield: {
    id: 'water_shield',
    name: 'Khiên Nước',
    element: 'water',
    keyHint: '2',
    manaCost: 14,
    cooldown: 7.5,
    baseMultiplier: 0.9,
    description: 'Tạo vòng nước xoay quanh bảo vệ bản thân, giảm 45% sát thương nhận vào trong 5 giây và làm ướt kẻ địch gần.',
    unlockHint: 'Mở khóa mặc định',
  },
  wind_dash: {
    id: 'wind_dash',
    name: 'Lướt Gió',
    element: 'wind',
    keyHint: '3',
    manaCost: 10,
    cooldown: 3.8,
    baseMultiplier: 1.25,
    description: 'Lao nhanh theo luồng gió kèm né tránh đòn đánh, gây sát thương Phong trên đường lướt.',
    unlockHint: 'Mở khóa mặc định',
  },
  chain_lightning: {
    id: 'chain_lightning',
    name: 'Chuỗi Sét',
    element: 'lightning',
    keyHint: 'Lôi',
    manaCost: 16,
    cooldown: 4.5,
    baseMultiplier: 1.48,
    description: 'Giáng tia sét đánh truyền qua tối đa 3 kẻ địch gần nhau, gắn ấn Lôi.',
    unlockHint: 'Đạt Cấp 3, Cây Cổ Thụ Tầng 1 hoặc đọc Sách Kỹ Năng tại sạp Finn',
  },
  crystal_quake: {
    id: 'crystal_quake',
    name: 'Chấn Động Pha Lê',
    element: 'earth',
    keyHint: 'Thổ',
    manaCost: 18,
    cooldown: 5.5,
    baseMultiplier: 1.65,
    description: 'Đập mạnh mặt đất triệu hồi trụ pha lê diện rộng, làm choáng ngắn và kích hoạt Kết Tinh.',
    unlockHint: 'Đạt Cấp 5, Cây Cổ Thụ Tầng 2 hoặc đọc Sách Kỹ Năng tại sạp Finn',
  },
};

export interface ComboDefinition {
  id: ElementalComboId;
  name: string;
  elements: [Exclude<ElementType, 'physical'>, Exclude<ElementType, 'physical'>];
  pairLabel: string;
  description: string;
}

export const COMBO_DEFINITIONS: Record<ElementalComboId, ComboDefinition> = {
  fire_tornado: {
    id: 'fire_tornado',
    name: 'Lốc Xoáy Lửa',
    elements: ['fire', 'wind'],
    pairLabel: 'Hỏa + Phong',
    description: 'Hút kẻ địch vào tâm xoáy rực lửa và gây sát thương liên tục trong 3.2 giây.',
  },
  ice_storm: {
    id: 'ice_storm',
    name: 'Bão Băng',
    elements: ['water', 'wind'],
    pairLabel: 'Thủy + Phong',
    description: 'Phóng cơn bão tinh thể băng làm chậm 55% tốc độ kẻ địch và gây sát thương diện rộng.',
  },
  steam_explosion: {
    id: 'steam_explosion',
    name: 'Vụ Nổ Hơi Nước',
    elements: ['fire', 'water'],
    pairLabel: 'Hỏa + Thủy',
    description: 'Kích nổ hơi nước áp suất cao gây sát thương tức thì cực lớn và đẩy lùi kẻ địch.',
  },
  electro_charged: {
    id: 'electro_charged',
    name: 'Điện Cảm',
    elements: ['lightning', 'water'],
    pairLabel: 'Lôi + Thủy',
    description: 'Truyền dòng điện cao thế qua mục tiêu ẩm ướt, làm tê liệt và giật lan các quái gần.',
  },
  overload: {
    id: 'overload',
    name: 'Quá Tải',
    elements: ['lightning', 'fire'],
    pairLabel: 'Lôi + Hỏa',
    description: 'Phản ứng nổ dữ dội phá vỡ giáp (-35% DEF trong 6s) và đẩy lùi kẻ địch xung quanh.',
  },
  crystallize: {
    id: 'crystallize',
    name: 'Kết Tinh',
    elements: ['earth', 'fire'],
    pairLabel: 'Thổ + Hỏa/Thủy/Lôi',
    description: 'Kết tinh năng lượng tạo Mảnh Khiên Pha Lê rơi ra đất; nhặt để hấp thụ tối đa 25 sát thương.',
  },
};

export function resolveElementalCombo(
  existingPrime: ElementType | null,
  incomingElement: ElementType
): ElementalComboId | null {
  if (!existingPrime || existingPrime === 'physical' || incomingElement === 'physical') {
    return null;
  }
  if (existingPrime === incomingElement) return null;

  const pair = new Set([existingPrime, incomingElement]);
  if (pair.has('fire') && pair.has('wind')) return 'fire_tornado';
  if (pair.has('water') && pair.has('wind')) return 'ice_storm';
  if (pair.has('fire') && pair.has('water')) return 'steam_explosion';
  if (pair.has('lightning') && pair.has('water')) return 'electro_charged';
  if (pair.has('lightning') && pair.has('fire')) return 'overload';
  if (pair.has('earth') && (pair.has('fire') || pair.has('water') || pair.has('lightning'))) {
    return 'crystallize';
  }
  return null;
}

export function getSkillMultiplier(skillId: SkillId, level: number): number {
  const base = SKILL_DEFINITIONS[skillId].baseMultiplier;
  return Number((base * (1 + Math.max(0, level - 1) * 0.16)).toFixed(2));
}

export function calculateDamage(params: {
  atk: number;
  targetDef: number;
  skillMultiplier: number;
  critRate: number;
  critDamage: number;
  damageReduction?: number; // 0..0.85
  roll?: number; // 0..1 deterministic optional
}): { amount: number; isCrit: boolean } {
  const {
    atk,
    targetDef,
    skillMultiplier,
    critRate,
    critDamage,
    damageReduction = 0,
    roll = Math.random(),
  } = params;

  const raw = Math.max(1, atk * skillMultiplier);
  // Smooth RPG defense mitigation: def / (def + 22)
  const mitigation = targetDef / (Math.max(0, targetDef) + 22);
  let damage = raw * (1 - mitigation * 0.72);

  const isCrit = roll < Math.max(0, Math.min(0.85, critRate));
  if (isCrit) {
    damage *= Math.max(1.2, critDamage);
  }

  damage *= 1 - Math.max(0, Math.min(0.85, damageReduction));
  return {
    amount: Math.max(2, Math.round(damage)),
    isCrit,
  };
}

export function xpRequiredForLevel(level: number): number {
  return Math.round(90 + level * 45 + level * level * 12);
}

export const DEFAULT_EQUIPPED_SKILLS: [SkillId, SkillId, SkillId] = [
  'fireball',
  'water_shield',
  'wind_dash',
];

const ALL_VALID_SKILLS: readonly SkillId[] = [
  'fireball',
  'water_shield',
  'wind_dash',
  'chain_lightning',
  'crystal_quake',
];

export function normalizeEquippedSkills(
  raw: readonly SkillId[] | undefined,
  unlockedIds?: ReadonlySet<SkillId>
): [SkillId, SkillId, SkillId] {
  const result: SkillId[] = [];
  const candidates = Array.isArray(raw) ? raw : [];
  for (const id of candidates) {
    if (!ALL_VALID_SKILLS.includes(id)) continue;
    if (unlockedIds && !unlockedIds.has(id)) continue;
    if (!result.includes(id)) result.push(id);
    if (result.length === 3) break;
  }
  for (const fallback of [...DEFAULT_EQUIPPED_SKILLS, ...ALL_VALID_SKILLS]) {
    if (result.length === 3) break;
    if (unlockedIds && !unlockedIds.has(fallback)) continue;
    if (!result.includes(fallback)) result.push(fallback);
  }
  while (result.length < 3) {
    const nextFallback = DEFAULT_EQUIPPED_SKILLS.find((id) => !result.includes(id)) ?? 'fireball';
    result.push(nextFallback);
  }
  return [result[0], result[1], result[2]];
}

export function assignSkillToLoadoutSlot(
  profile: SaveProfile,
  slotIndex: 0 | 1 | 2,
  skillId: SkillId
): {
  ok: boolean;
  changed: boolean;
  profile: SaveProfile;
  replacedSkillId?: SkillId;
  swappedFromSlot?: 0 | 1 | 2;
  error?: string;
} {
  const unlockedIds = new Set(profile.skills.filter((s) => s.unlocked).map((s) => s.id));
  if (!unlockedIds.has(skillId)) {
    return {
      ok: false,
      changed: false,
      profile,
      error: 'Kỹ năng này chưa được mở khóa.',
    };
  }

  const current = normalizeEquippedSkills(profile.equippedSkills, unlockedIds);
  if (current[slotIndex] === skillId) {
    return {
      ok: true,
      changed: false,
      profile: {
        ...profile,
        equippedSkills: current,
      },
    };
  }

  const next: [SkillId, SkillId, SkillId] = [...current];
  const replacedSkillId = next[slotIndex];
  const existingIdx = next.indexOf(skillId);
  let swappedFromSlot: 0 | 1 | 2 | undefined;

  if (existingIdx !== -1 && existingIdx !== slotIndex) {
    next[existingIdx] = replacedSkillId;
    swappedFromSlot = existingIdx as 0 | 1 | 2;
  }
  next[slotIndex] = skillId;

  return {
    ok: true,
    changed: true,
    replacedSkillId,
    swappedFromSlot,
    profile: {
      ...profile,
      equippedSkills: next,
    },
  };
}

export const ELEMENT_LABELS_VI: Record<Exclude<ElementType, 'physical'>, string> = {
  fire: 'Hỏa',
  water: 'Thủy',
  wind: 'Phong',
  lightning: 'Lôi',
  earth: 'Thổ',
};

export const SKILL_UNLOCK_SHARD_COST: Partial<Record<SkillId, number>> = {
  chain_lightning: 1,
  crystal_quake: 2,
};

export function getActiveLoadoutCombos(equippedSkills: readonly SkillId[]): ComboDefinition[] {
  const found: ComboDefinition[] = [];
  const seen = new Set<ElementalComboId>();
  for (let i = 0; i < equippedSkills.length; i++) {
    const elA = SKILL_DEFINITIONS[equippedSkills[i]]?.element;
    if (!elA) continue;
    for (let j = i + 1; j < equippedSkills.length; j++) {
      const elB = SKILL_DEFINITIONS[equippedSkills[j]]?.element;
      if (!elB) continue;
      const comboId = resolveElementalCombo(elA, elB);
      if (comboId && !seen.has(comboId)) {
        seen.add(comboId);
        found.push(COMBO_DEFINITIONS[comboId]);
      }
    }
  }
  return found;
}

export function unlockSkillWithManaShards(
  profile: SaveProfile,
  skillId: SkillId
): {
  ok: boolean;
  alreadyUnlocked: boolean;
  cost: number;
  profile: SaveProfile;
  error?: string;
} {
  const existing = profile.skills.find((s) => s.id === skillId);
  if (existing?.unlocked) {
    return { ok: true, alreadyUnlocked: true, cost: 0, profile };
  }
  const cost = SKILL_UNLOCK_SHARD_COST[skillId];
  if (!cost) {
    return {
      ok: false,
      alreadyUnlocked: false,
      cost: 0,
      profile,
      error: 'Kỹ năng này không thể mở khóa bằng Mảnh Mana.',
    };
  }
  if (profile.currency.manaShards < cost) {
    return {
      ok: false,
      alreadyUnlocked: false,
      cost,
      profile,
      error: `Cần ${cost} Mảnh Mana để mở khóa ${SKILL_DEFINITIONS[skillId].name}.`,
    };
  }

  return {
    ok: true,
    alreadyUnlocked: false,
    cost,
    profile: {
      ...profile,
      currency: {
        ...profile.currency,
        manaShards: profile.currency.manaShards - cost,
      },
      skills: profile.skills.map((s) => (s.id === skillId ? { ...s, unlocked: true } : s)),
    },
  };
}

export function checkAndUnlockProgressionSkills(profile: SaveProfile): {
  profile: SaveProfile;
  newlyUnlocked: SkillId[];
} {
  const tier = profile.worldProgress.ancientTreeTier ?? 0;
  const level = profile.characterLevel;
  const newlyUnlocked: SkillId[] = [];

  const nextSkills = profile.skills.map((s) => {
    if (s.id === 'chain_lightning' && !s.unlocked && (level >= 3 || tier >= 1)) {
      newlyUnlocked.push('chain_lightning');
      return { ...s, unlocked: true };
    }
    if (s.id === 'crystal_quake' && !s.unlocked && (level >= 5 || tier >= 2)) {
      newlyUnlocked.push('crystal_quake');
      return { ...s, unlocked: true };
    }
    return s;
  });

  if (newlyUnlocked.length === 0) {
    return { profile, newlyUnlocked };
  }

  return {
    newlyUnlocked,
    profile: {
      ...profile,
      skills: nextSkills,
    },
  };
}

export function grantExperienceToProfile(
  profile: SaveProfile,
  amount: number
): { profile: SaveProfile; levelsGained: number } {
  if (amount <= 0) return { profile, levelsGained: 0 };

  let level = profile.characterLevel;
  let xp = profile.xp + Math.round(amount);
  let xpToNext = profile.xpToNext;
  let skillPoints = profile.skillPoints;
  let stats = { ...profile.characterStats };
  let levelsGained = 0;

  while (level < MAX_PLAYER_LEVEL && xp >= xpToNext) {
    xp -= xpToNext;
    level += 1;
    levelsGained += 1;
    xpToNext = xpRequiredForLevel(level);
    skillPoints += 1;

    stats = {
      ...stats,
      maxHp: stats.maxHp + 18,
      hp: stats.maxHp + 18,
      maxMp: stats.maxMp + 8,
      mp: stats.maxMp + 8,
      atk: stats.atk + 3,
      def: stats.def + 2,
      critRate: Math.min(0.45, Number((stats.critRate + 0.01).toFixed(3))),
    };
  }

  if (level >= MAX_PLAYER_LEVEL) {
    xp = Math.min(xp, xpToNext);
  }

  const updatedProfile: SaveProfile = {
    ...profile,
    characterLevel: level,
    xp,
    xpToNext,
    skillPoints,
    characterStats: stats,
  };

  return {
    levelsGained,
    profile: checkAndUnlockProgressionSkills(updatedProfile).profile,
  };
}

export interface CodexMonsterInfo {
  kind: MonsterKind;
  habitat: string;
  lore: string;
  weakness: string;
}

export const CODEX_MONSTER_INFO: CodexMonsterInfo[] = [
  {
    kind: 'slime',
    habitat: 'Rìa Làng Thiên Đường & Rừng Thì Thầm',
    lore: 'Sinh vật hiền lành ngưng tụ từ sương sớm. Không bao giờ dám bén mảng vào khu vực an toàn của làng.',
    weakness: 'Dễ bị đánh bật bởi Vụ Nổ Hơi Nước hoặc Điện Cảm.',
  },
  {
    kind: 'starlight_slime',
    habitat: 'Rừng Thì Thầm (Chỉ xuất hiện Đêm Sao)',
    lore: 'Biến thể quý hiếm hấp thụ ánh sao đêm, mang theo Mảnh Mana thuần khiết và Cánh Hoa Tinh Tú.',
    weakness: 'Nhạy cảm với Quá Tải (Hỏa + Lôi) giúp phá giáp nhanh chóng.',
  },
  {
    kind: 'wild_mushroom',
    habitat: 'Rừng Thì Thầm',
    lore: 'Loài nấm biết di chuyển và phun bào tử phát quang để bảo vệ lãnh thổ.',
    weakness: 'Yếu trước Lốc Xoáy Lửa kéo tụ và thiêu đốt liên tục.',
  },
  {
    kind: 'forest_spirit',
    habitat: 'Rừng Thì Thầm',
    lore: 'Hồn gỗ cổ xưa điều khiển gai mộc trồi từ đất, thường lùi lại khi HP xuống thấp.',
    weakness: 'Bão Băng làm chậm khiến nó không thể giữ khoảng cách.',
  },
  {
    kind: 'crystal_golem',
    habitat: 'Hang Pha Lê',
    lore: 'Khối đá tinh thể có giáp dày và đòn dậm gây chấn động mặt đất.',
    weakness: 'Quá Tải (-35% DEF) giúp xuyên thủng lớp giáp đá nặng nề.',
  },
  {
    kind: 'crystal_guardian',
    habitat: 'Đỉnh Điện Hang Pha Lê (Boss)',
    lore: 'Hộ Vệ cổ đại canh giữ Lõi Cổ Đại, bước vào Giai Đoạn 2 cuồng nộ khi dưới 50% HP.',
    weakness: 'Kết Tinh tạo khiên hấp thụ kết hợp né bằng Lướt Gió.',
  },
];

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  rewardGold: number;
  rewardShards: number;
  isUnlocked: (profile: SaveProfile) => boolean;
}

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: 'ach_first_combo',
    title: 'Nhà Giả Kim Nguyên Tố',
    description: 'Kích hoạt ít nhất 1 Phản Ứng Nguyên Tố trong chiến đấu.',
    rewardGold: 40,
    rewardShards: 1,
    isUnlocked: (p) => (p.codex?.discoveredCombos.length ?? 0) >= 1,
  },
  {
    id: 'ach_master_combos',
    title: 'Bậc Thầy Cộng Hưởng',
    description: 'Khám phá đủ 6 Phản Ứng Nguyên Tố trong Sổ Tay.',
    rewardGold: 160,
    rewardShards: 3,
    isUnlocked: (p) => (p.codex?.discoveredCombos.length ?? 0) >= 6,
  },
  {
    id: 'ach_slayer_20',
    title: 'Người Bảo Vệ Đảo Nhỏ',
    description: 'Đánh bại tổng cộng 20 quái vật trên khắp quần đảo.',
    rewardGold: 95,
    rewardShards: 2,
    isUnlocked: (p) =>
      Object.values(p.worldProgress.monsterKills ?? {}).reduce((sum, n) => sum + n, 0) >= 20,
  },
  {
    id: 'ach_angler',
    title: 'Ngư Phủ Nhàn Nhã',
    description: 'Câu thành công ít nhất 3 con cá từ các cầu gỗ.',
    rewardGold: 65,
    rewardShards: 1,
    isUnlocked: (p) => (p.worldProgress.dailyChallengeProgress?.fishCaught ?? 0) >= 3,
  },
  {
    id: 'ach_starlight_hunter',
    title: 'Thợ Săn Đêm Sao',
    description: 'Đánh bại 1 Slime Ánh Sao trong Rừng Thì Thầm vào ban đêm.',
    rewardGold: 110,
    rewardShards: 2,
    isUnlocked: (p) => (p.worldProgress.monsterKills?.starlight_slime ?? 0) >= 1,
  },
  {
    id: 'ach_tree_tier2',
    title: 'Nhựa Sống Hồi Sinh',
    description: 'Nâng cấp Cây Cổ Thụ Tâm Linh lên Tầng 2 trở lên.',
    rewardGold: 120,
    rewardShards: 2,
    isUnlocked: (p) => (p.worldProgress.ancientTreeTier ?? 0) >= 2,
  },
];

