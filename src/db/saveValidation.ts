import type {
  ElementalComboId,
  FarmPlotState,
  MonsterKind,
  SaveProfile,
  SkillId,
  SkillProgress,
  ZoneId,
} from '../types/game';
import {
  createDefaultEquippedItems,
  createInitialFarmPlots,
  recalculateStats,
} from '../game/crafting';
import { checkAndUnlockProgressionSkills, normalizeEquippedSkills } from '../game/combatMath';
import { makeItem } from '../game/items';
import { createInitialQuests, syncQuestsWithProfile } from '../game/quests';

export const CURRENT_SAVE_VERSION = 4;
export const MAX_PROFILES = 3;

const VALID_ZONES: ReadonlySet<string> = new Set<ZoneId>(['haven', 'forest', 'cave']);
const VALID_QUALITIES = new Set(['low', 'medium', 'high']);

export function generateProfileId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `elysia-${crypto.randomUUID()}`;
  }
  return `elysia-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function sanitizeCharacterName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, 20);
}

const ALL_SKILL_IDS: SkillId[] = [
  'fireball',
  'water_shield',
  'wind_dash',
  'chain_lightning',
  'crystal_quake',
];
const VALID_SKILL_ID_SET = new Set<string>(ALL_SKILL_IDS);

export function createDefaultSkills(): SkillProgress[] {
  return [
    { id: 'fireball', level: 1, unlocked: true },
    { id: 'water_shield', level: 1, unlocked: true },
    { id: 'wind_dash', level: 1, unlocked: true },
    { id: 'chain_lightning', level: 1, unlocked: false },
    { id: 'crystal_quake', level: 1, unlocked: false },
  ];
}

export function createDefaultEquippedSkills(): [SkillId, SkillId, SkillId] {
  return ['fireball', 'water_shield', 'wind_dash'];
}

export function createNewProfile(rawName: string, now = Date.now()): SaveProfile {
  const characterName = sanitizeCharacterName(rawName);
  if (!characterName || characterName.length < 2) {
    throw new Error('Tên nhân vật phải có từ 2 đến 20 ký tự.');
  }

  const base: SaveProfile = {
    saveVersion: CURRENT_SAVE_VERSION,
    profileId: generateProfileId(),
    characterName,
    characterLevel: 1,
    xp: 0,
    xpToNext: 135,
    skillPoints: 0,
    maxInventorySlots: 24,
    characterStats: {
      hp: 120,
      maxHp: 120,
      mp: 60,
      maxMp: 60,
      atk: 16,
      def: 7,
      speed: 6.4,
      attackSpeed: 1.0,
      critRate: 0.12,
      critDamage: 1.55,
    },
    equippedItems: createDefaultEquippedItems(),
    activeBuffs: [],
    skills: createDefaultSkills(),
    equippedSkills: createDefaultEquippedSkills(),
    companionUnlocked: false,
    companionActive: false,
    codex: {
      discoveredCombos: [],
      encounteredMonsters: [],
      claimedAchievements: [],
    },
    inventory: [
      makeItem('wooden_blade', 1),
      makeItem('traveler_lantern', 1),
      makeItem('healing_herb', 4),
      makeItem('mana_potion', 2),
      makeItem('sunberry_seed', 2),
    ],
    pets: [
      {
        id: 'ember_fox',
        name: 'Cáo Lửa Nhỏ',
        unlocked: false,
        stage: 1,
        level: 1,
        affection: 0,
      },
      {
        id: 'aqua_slime',
        name: 'Slime Nước',
        unlocked: false,
        stage: 1,
        level: 1,
        affection: 0,
      },
      {
        id: 'wind_spirit',
        name: 'Tinh Linh Gió',
        unlocked: false,
        stage: 1,
        level: 1,
        affection: 0,
      },
    ],
    quests: createInitialQuests(),
    worldProgress: {
      currentZone: 'haven',
      playerX: 0,
      playerZ: 7.5,
      playerYaw: Math.PI,
      timeOfDay: 0.34,
      discoveredZones: ['haven'],
      openedChests: [],
      talkedNpcs: [],
      ancientTreeRestored: false,
      crystalShrineInspected: false,
      bossDefeated: false,
      monsterKills: {},
      resourceNodes: {},
      claimedQuests: [],
      farmPlots: createInitialFarmPlots(now),
      ancientTreeOfferings: 0,
      ancientTreeTier: 0,
      dailyChallengeProgress: {
        sunberryHarvested: 0,
        forestMonstersDefeated: 0,
        fishCaught: 0,
        completedCounts: {},
      },
    },
    buildingData: [],
    currency: {
      gold: 50,
      manaShards: 3,
    },
    settings: {
      preferredQuality: 'high',
    },
    createdAt: now,
    lastSavedAt: now,
    lastIdleCalculationAt: now,
  };

  const starterEffective = recalculateStats(base, now);
  base.characterStats.hp = starterEffective.maxHp;
  base.characterStats.mp = starterEffective.maxMp;

  return syncQuestsWithProfile(base).profile;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isFiniteNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

export type ValidationResult =
  | { ok: true; profile: SaveProfile; migrated: boolean }
  | { ok: false; error: string };

export function validateAndMigrateSaveData(raw: unknown): ValidationResult {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Định dạng lưu không hợp lệ: cần đối tượng JSON.' };
  }

  const version = raw.saveVersion;
  if (!isFiniteNumber(version) || version < 1 || !Number.isInteger(version)) {
    return { ok: false, error: 'Thiếu hoặc sai trường saveVersion.' };
  }
  if (version > CURRENT_SAVE_VERSION) {
    return {
      ok: false,
      error: `Phiên bản lưu ${version} mới hơn phiên bản được hỗ trợ (${CURRENT_SAVE_VERSION}).`,
    };
  }

  if (typeof raw.profileId !== 'string' || raw.profileId.trim().length < 3) {
    return { ok: false, error: 'profileId trong file lưu không hợp lệ.' };
  }

  if (typeof raw.characterName !== 'string') {
    return { ok: false, error: 'Thiếu tên nhân vật trong file lưu.' };
  }
  const cleanName = sanitizeCharacterName(raw.characterName);
  if (cleanName.length < 2) {
    return { ok: false, error: 'Tên nhân vật phải có ít nhất 2 ký tự.' };
  }

  if (!isFiniteNumber(raw.characterLevel) || raw.characterLevel < 1 || raw.characterLevel > 999) {
    return { ok: false, error: 'Cấp độ nhân vật không hợp lệ.' };
  }

  if (!isFiniteNumber(raw.xp) || raw.xp < 0 || !isFiniteNumber(raw.xpToNext) || raw.xpToNext <= 0) {
    return { ok: false, error: 'Giá trị EXP không hợp lệ.' };
  }

  if (!isPlainObject(raw.characterStats)) {
    return { ok: false, error: 'Thiếu dữ liệu chỉ số nhân vật.' };
  }
  const stats = raw.characterStats;
  const requiredStatKeys = ['hp', 'maxHp', 'mp', 'maxMp', 'atk', 'def', 'speed', 'critRate'];
  for (const key of requiredStatKeys) {
    if (!isFiniteNumber(stats[key]) || (stats[key] as number) < 0) {
      return { ok: false, error: `Chỉ số nhân vật không hợp lệ: ${key}.` };
    }
  }
  if ((stats.maxHp as number) <= 0 || (stats.speed as number) <= 0) {
    return { ok: false, error: 'maxHp và speed phải lớn hơn 0.' };
  }

  if (!isPlainObject(raw.worldProgress)) {
    return { ok: false, error: 'Thiếu dữ liệu tiến trình thế giới.' };
  }
  const wp = raw.worldProgress;
  if (typeof wp.currentZone !== 'string' || !VALID_ZONES.has(wp.currentZone)) {
    return { ok: false, error: 'Khu vực hiện tại trong file lưu không hợp lệ.' };
  }
  if (!isFiniteNumber(wp.playerX) || !isFiniteNumber(wp.playerZ) || !isFiniteNumber(wp.playerYaw)) {
    return { ok: false, error: 'Tọa độ nhân vật không hợp lệ.' };
  }
  if (!isFiniteNumber(wp.timeOfDay) || wp.timeOfDay < 0 || wp.timeOfDay > 1) {
    return { ok: false, error: 'Giá trị thời gian trong ngày không hợp lệ.' };
  }

  if (!Array.isArray(raw.inventory) || !Array.isArray(raw.pets) || !Array.isArray(raw.quests)) {
    return { ok: false, error: 'Inventory, pets và quests phải là mảng.' };
  }

  for (const item of raw.inventory) {
    if (
      !isPlainObject(item) ||
      typeof item.id !== 'string' ||
      typeof item.name !== 'string' ||
      !isFiniteNumber(item.quantity) ||
      item.quantity < 0
    ) {
      return { ok: false, error: 'Mục vật phẩm trong túi đồ bị lỗi.' };
    }
  }

  if (
    !isPlainObject(raw.currency) ||
    !isFiniteNumber(raw.currency.gold) ||
    !isFiniteNumber(raw.currency.manaShards)
  ) {
    return { ok: false, error: 'Dữ liệu tiền tệ không hợp lệ.' };
  }

  if (!isFiniteNumber(raw.lastSavedAt) || !isFiniteNumber(raw.lastIdleCalculationAt)) {
    return { ok: false, error: 'Dấu thời gian lưu không hợp lệ.' };
  }

  const qualityRaw = isPlainObject(raw.settings) ? raw.settings.preferredQuality : 'high';
  const preferredQuality =
    typeof qualityRaw === 'string' && VALID_QUALITIES.has(qualityRaw)
      ? (qualityRaw as 'low' | 'medium' | 'high')
      : 'high';

  const rawSkillMap = new Map<string, SkillProgress>();
  if (Array.isArray(raw.skills)) {
    for (const s of raw.skills as SkillProgress[]) {
      if (s && typeof s.id === 'string' && VALID_SKILL_ID_SET.has(s.id)) {
        rawSkillMap.set(s.id, {
          id: s.id,
          level: Math.max(1, Math.floor(s.level || 1)),
          unlocked: Boolean(s.unlocked ?? true),
        });
      }
    }
  }
  const normalizedSkills: SkillProgress[] = createDefaultSkills().map((def) => {
    const existing = rawSkillMap.get(def.id);
    return existing ?? def;
  });

  const rawEquippedSkills = Array.isArray(raw.equippedSkills)
    ? raw.equippedSkills.filter((id): id is SkillId => typeof id === 'string' && VALID_SKILL_ID_SET.has(id))
    : [];
  const unlockedSkillSet = new Set(
    normalizedSkills.filter((s) => s.unlocked).map((s) => s.id)
  );
  const normalizedEquippedSkills = normalizeEquippedSkills(rawEquippedSkills, unlockedSkillSet);

  const rawKills = isPlainObject(wp.monsterKills) ? wp.monsterKills : {};
  const monsterKills: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawKills)) {
    if (isFiniteNumber(v) && v >= 0) {
      monsterKills[k] = Math.floor(v);
    }
  }

  const rawNodes = isPlainObject(wp.resourceNodes) ? wp.resourceNodes : {};
  const resourceNodes: SaveProfile['worldProgress']['resourceNodes'] = {};
  for (const [k, v] of Object.entries(rawNodes)) {
    if (isPlainObject(v) && isFiniteNumber(v.remaining) && isFiniteNumber(v.respawnAt)) {
      resourceNodes[k] = {
        remaining: Math.max(0, Math.floor(v.remaining)),
        respawnAt: v.respawnAt,
      };
    }
  }

  const normalizedBase: SaveProfile = {
    saveVersion: CURRENT_SAVE_VERSION,
    profileId: raw.profileId.trim(),
    characterName: cleanName,
    characterLevel: Math.floor(raw.characterLevel),
    xp: raw.xp,
    xpToNext: raw.xpToNext,
    skillPoints: isFiniteNumber(raw.skillPoints) ? Math.max(0, Math.floor(raw.skillPoints)) : 0,
    maxInventorySlots: isFiniteNumber(raw.maxInventorySlots)
      ? Math.max(24, Math.floor(raw.maxInventorySlots))
      : 24,
    characterStats: {
      hp: stats.hp as number,
      maxHp: stats.maxHp as number,
      mp: stats.mp as number,
      maxMp: stats.maxMp as number,
      atk: stats.atk as number,
      def: stats.def as number,
      speed: stats.speed as number,
      attackSpeed: isFiniteNumber(stats.attackSpeed) ? (stats.attackSpeed as number) : 1.0,
      critRate: Math.min(1, stats.critRate as number),
      critDamage: isFiniteNumber(stats.critDamage) ? (stats.critDamage as number) : 1.55,
    },
    equippedItems: isPlainObject(raw.equippedItems)
      ? {
          weapon: typeof raw.equippedItems.weapon === 'string' ? raw.equippedItems.weapon : null,
          charm: typeof raw.equippedItems.charm === 'string' ? raw.equippedItems.charm : null,
          tool: typeof raw.equippedItems.tool === 'string' ? raw.equippedItems.tool : null,
        }
      : {
          weapon: null,
          charm: raw.inventory.some((i) => i.id === 'rowan_charm') ? 'rowan_charm' : null,
          tool: raw.inventory.some((i) => i.id === 'traveler_lantern') ? 'traveler_lantern' : null,
        },
    activeBuffs: Array.isArray(raw.activeBuffs)
      ? (raw.activeBuffs as SaveProfile['activeBuffs']).filter(
          (b) => isPlainObject(b) && typeof b.id === 'string' && isFiniteNumber(b.expiresAt)
        )
      : [],
    skills: normalizedSkills,
    equippedSkills: normalizedEquippedSkills,
    companionUnlocked:
      Boolean(raw.companionUnlocked) ||
      (isFiniteNumber(wp.ancientTreeTier) && wp.ancientTreeTier >= 1),
    companionActive:
      typeof raw.companionActive === 'boolean'
        ? raw.companionActive
        : isFiniteNumber(wp.ancientTreeTier) && wp.ancientTreeTier >= 1,
    codex: isPlainObject(raw.codex)
      ? {
          discoveredCombos: Array.isArray(raw.codex.discoveredCombos)
            ? (raw.codex.discoveredCombos.filter((c) => typeof c === 'string') as ElementalComboId[])
            : [],
          encounteredMonsters: Array.isArray(raw.codex.encounteredMonsters)
            ? (raw.codex.encounteredMonsters.filter((m) => typeof m === 'string') as MonsterKind[])
            : (Object.keys(monsterKills) as MonsterKind[]),
          claimedAchievements: Array.isArray(raw.codex.claimedAchievements)
            ? raw.codex.claimedAchievements.map(String)
            : [],
        }
      : {
          discoveredCombos: [],
          encounteredMonsters: Object.keys(monsterKills) as MonsterKind[],
          claimedAchievements: [],
        },
    inventory: raw.inventory.map((i) => {
      const id = String(i.id);
      const fallback = makeItem(id, Math.floor(i.quantity as number));
      const cat =
        i.category === 'resource' ||
        i.category === 'consumable' ||
        i.category === 'material' ||
        i.category === 'equipment' ||
        i.category === 'quest'
          ? i.category
          : i.category === 'treasure'
          ? 'quest'
          : fallback.category;
      return {
        id,
        name: fallback.name !== id ? fallback.name : String(i.name),
        category: cat,
        rarity:
          i.rarity === 'common' ||
          i.rarity === 'uncommon' ||
          i.rarity === 'rare' ||
          i.rarity === 'epic'
            ? i.rarity
            : fallback.rarity,
        icon: typeof i.icon === 'string' ? i.icon : fallback.icon,
        quantity: Math.floor(i.quantity as number),
        stackLimit: isFiniteNumber(i.stackLimit) ? Math.max(1, i.stackLimit) : fallback.stackLimit,
        description:
          fallback.description || (typeof i.description === 'string' ? i.description : ''),
      };
    }),
    pets: raw.pets as SaveProfile['pets'],
    quests: raw.quests as SaveProfile['quests'],
    worldProgress: {
      currentZone: wp.currentZone as ZoneId,
      playerX: wp.playerX,
      playerZ: wp.playerZ,
      playerYaw: wp.playerYaw,
      timeOfDay: wp.timeOfDay,
      discoveredZones: Array.isArray(wp.discoveredZones)
        ? wp.discoveredZones.filter((z): z is ZoneId => typeof z === 'string' && VALID_ZONES.has(z))
        : [wp.currentZone as ZoneId],
      openedChests: Array.isArray(wp.openedChests) ? wp.openedChests.map(String) : [],
      talkedNpcs: Array.isArray(wp.talkedNpcs) ? wp.talkedNpcs.map(String) : [],
      ancientTreeRestored: Boolean(wp.ancientTreeRestored),
      crystalShrineInspected: Boolean(wp.crystalShrineInspected),
      bossDefeated: Boolean(wp.bossDefeated),
      monsterKills,
      resourceNodes,
      claimedQuests: Array.isArray(wp.claimedQuests) ? wp.claimedQuests.map(String) : [],
      farmPlots: Array.isArray(wp.farmPlots) && wp.farmPlots.length > 0
        ? (wp.farmPlots as FarmPlotState[]).map((fp, idx) => ({
            id: typeof fp.id === 'string' ? fp.id : idx === 0 ? 'plot_west' : 'plot_east',
            label: typeof fp.label === 'string' ? fp.label : idx === 0 ? 'Luống Vườn Tây' : 'Luống Vườn Đông',
            seedId: typeof fp.seedId === 'string' ? fp.seedId : null,
            stage:
              fp.stage === 'seedling' || fp.stage === 'growing' || fp.stage === 'ripe'
                ? fp.stage
                : 'empty',
            progress: isFiniteNumber(fp.progress) ? Math.max(0, Math.min(1, fp.progress)) : 0,
            watered: Boolean(fp.watered),
            updatedAt: isFiniteNumber(fp.updatedAt) ? fp.updatedAt : (raw.lastSavedAt as number),
          }))
        : createInitialFarmPlots(raw.lastSavedAt),
      ancientTreeOfferings: isFiniteNumber(wp.ancientTreeOfferings)
        ? Math.max(0, Math.floor(wp.ancientTreeOfferings))
        : 0,
      ancientTreeTier: isFiniteNumber(wp.ancientTreeTier)
        ? Math.max(0, Math.floor(wp.ancientTreeTier))
        : 0,
      dailyChallengeProgress: isPlainObject(wp.dailyChallengeProgress)
        ? {
            sunberryHarvested: isFiniteNumber(wp.dailyChallengeProgress.sunberryHarvested)
              ? Math.max(0, Math.floor(wp.dailyChallengeProgress.sunberryHarvested))
              : 0,
            forestMonstersDefeated: isFiniteNumber(wp.dailyChallengeProgress.forestMonstersDefeated)
              ? Math.max(0, Math.floor(wp.dailyChallengeProgress.forestMonstersDefeated))
              : 0,
            fishCaught: isFiniteNumber(wp.dailyChallengeProgress.fishCaught)
              ? Math.max(0, Math.floor(wp.dailyChallengeProgress.fishCaught))
              : 0,
            completedCounts: isPlainObject(wp.dailyChallengeProgress.completedCounts)
              ? Object.fromEntries(
                  Object.entries(wp.dailyChallengeProgress.completedCounts).filter(
                    ([, v]) => isFiniteNumber(v) && v >= 0
                  ) as [string, number][]
                )
              : {},
          }
        : {
            sunberryHarvested: 0,
            forestMonstersDefeated: 0,
            fishCaught: 0,
            completedCounts: {},
          },
    },
    buildingData: Array.isArray(raw.buildingData)
      ? (raw.buildingData as SaveProfile['buildingData'])
      : [],
    currency: {
      gold: Math.max(0, Math.floor(raw.currency.gold)),
      manaShards: Math.max(0, Math.floor(raw.currency.manaShards)),
    },
    settings: {
      preferredQuality,
    },
    createdAt: isFiniteNumber(raw.createdAt) ? raw.createdAt : raw.lastSavedAt,
    lastSavedAt: raw.lastSavedAt,
    lastIdleCalculationAt: raw.lastIdleCalculationAt,
  };

  // Ensure quest list, effective HP/MP cap, and progression skills are synchronized
  const migrated = version < CURRENT_SAVE_VERSION;
  const effCaps = recalculateStats(normalizedBase, raw.lastSavedAt);
  normalizedBase.characterStats.hp = Math.min(
    Math.max(0, normalizedBase.characterStats.hp),
    effCaps.maxHp
  );
  normalizedBase.characterStats.mp = Math.min(
    Math.max(0, normalizedBase.characterStats.mp),
    effCaps.maxMp
  );
  const withSkills = checkAndUnlockProgressionSkills(normalizedBase).profile;
  const synced = syncQuestsWithProfile(withSkills);

  return {
    ok: true,
    profile: synced.profile,
    migrated,
  };
}
