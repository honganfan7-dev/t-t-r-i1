import type { QuestData, SaveProfile, ZoneId } from '../types/game';
import { getItemQuantity, makeItem, addInventoryItem } from './items';
import { grantExperienceToProfile } from './combatMath';

export interface QuestBlueprint {
  id: string;
  order: number;
  title: string;
  type: 'main' | 'side' | 'daily';
  description: string;
  target: number;
  rewardXp: number;
  rewardGold: number;
  rewardShards: number;
  rewardItemId?: string;
  rewardItemQty?: number;
  evaluateProgress: (profile: SaveProfile) => number;
}

export const ELYSIA_QUEST_LINE: QuestBlueprint[] = [
  {
    id: 'quest_01_new_beginning',
    order: 1,
    title: 'Nhiệm Vụ 01 · Khởi Đầu Mới',
    type: 'main',
    description: 'Trò chuyện với Trưởng Lão Rowan để tìm hiểu tình trạng của Cây Cổ Thụ.',
    target: 1,
    rewardXp: 45,
    rewardGold: 30,
    rewardShards: 1,
    rewardItemId: 'healing_herb',
    rewardItemQty: 2,
    evaluateProgress: (p) => (p.worldProgress.talkedNpcs.includes('elder_rowan') ? 1 : 0),
  },
  {
    id: 'quest_02_gathering_hope',
    order: 2,
    title: 'Nhiệm Vụ 02 · Gom Góp Hy Vọng',
    type: 'main',
    description: 'Thu thập đủ 10 Gỗ Sồi Elysia và 5 Đá Cuội Nguyên Sinh quanh đảo.',
    target: 15,
    rewardXp: 85,
    rewardGold: 55,
    rewardShards: 1,
    rewardItemId: 'mana_potion',
    rewardItemQty: 2,
    evaluateProgress: (p) => {
      const wood = Math.min(10, getItemQuantity(p.inventory, 'wood'));
      const stone = Math.min(5, getItemQuantity(p.inventory, 'stone'));
      return wood + stone;
    },
  },
  {
    id: 'quest_03_first_defense',
    order: 3,
    title: 'Nhiệm Vụ 03 · Phòng Tuyến Đầu Tiên',
    type: 'main',
    description: 'Đánh bại 3 Slime và báo lại với Trưởng Lão Rowan.',
    target: 4,
    rewardXp: 110,
    rewardGold: 75,
    rewardShards: 2,
    rewardItemId: 'healing_herb',
    rewardItemQty: 3,
    evaluateProgress: (p) => {
      const slimes = Math.min(3, p.worldProgress.monsterKills.slime ?? 0);
      const reported =
        slimes >= 3 && p.worldProgress.talkedNpcs.includes('elder_rowan_q3') ? 1 : 0;
      return slimes + reported;
    },
  },
  {
    id: 'quest_04_whispers_forest',
    order: 4,
    title: 'Nhiệm Vụ 04 · Tiếng Thì Thầm Của Rừng',
    type: 'main',
    description: 'Đến Rừng Thì Thầm, đánh bại 1 Linh Hồn Rừng và thu thập 3 Thảo Dược Phép.',
    target: 5,
    rewardXp: 160,
    rewardGold: 110,
    rewardShards: 2,
    rewardItemId: 'mana_potion',
    rewardItemQty: 3,
    evaluateProgress: (p) => {
      const visited = p.worldProgress.discoveredZones.includes('forest') ? 1 : 0;
      const spirit = Math.min(1, p.worldProgress.monsterKills.forest_spirit ?? 0);
      const herbs = Math.min(3, getItemQuantity(p.inventory, 'magic_herb'));
      return visited + spirit + herbs;
    },
  },
  {
    id: 'quest_05_crystal_mystery',
    order: 5,
    title: 'Nhiệm Vụ 05 · Bí Ẩn Pha Lê',
    type: 'main',
    description: 'Vào Hang Pha Lê, thu thập 5 Pha Lê Ánh Sáng và kiểm tra Bàn Thờ Pha Lê.',
    target: 7,
    rewardXp: 210,
    rewardGold: 140,
    rewardShards: 3,
    evaluateProgress: (p) => {
      const visited = p.worldProgress.discoveredZones.includes('cave') ? 1 : 0;
      const crystals = Math.min(5, getItemQuantity(p.inventory, 'crystal'));
      const shrine = p.worldProgress.crystalShrineInspected ? 1 : 0;
      return visited + crystals + shrine;
    },
  },
  {
    id: 'quest_06_guardian_cave',
    order: 6,
    title: 'Nhiệm Vụ 06 · Hộ Vệ Hang Động',
    type: 'main',
    description: 'Đánh bại Boss Hộ Vệ Pha Lê trong Hang Pha Lê và đoạt Lõi Cổ Đại.',
    target: 2,
    rewardXp: 340,
    rewardGold: 250,
    rewardShards: 5,
    evaluateProgress: (p) => {
      const boss = p.worldProgress.bossDefeated ? 1 : 0;
      const core = getItemQuantity(p.inventory, 'ancient_core') > 0 ? 1 : 0;
      return boss + core;
    },
  },
  {
    id: 'quest_07_tree_awakens',
    order: 7,
    title: 'Nhiệm Vụ 07 · Cây Cổ Thụ Thức Tỉnh',
    type: 'main',
    description: 'Trở về Làng Thiên Đường và khôi phục năng lượng cho Cây Cổ Thụ.',
    target: 1,
    rewardXp: 500,
    rewardGold: 400,
    rewardShards: 8,
    evaluateProgress: (p) => (p.worldProgress.ancientTreeRestored ? 1 : 0),
  },
];

export function createInitialQuests(): QuestData[] {
  return ELYSIA_QUEST_LINE.map((bp) => ({
    id: bp.id,
    title: bp.title,
    type: bp.type,
    description: bp.description,
    completed: false,
    claimed: false,
    progress: 0,
    target: bp.target,
  }));
}

export function syncQuestsWithProfile(profile: SaveProfile): {
  profile: SaveProfile;
  newlyCompleted: QuestBlueprint[];
} {
  const claimedList = profile.worldProgress.claimedQuests ?? [];
  const claimedSet = new Set(claimedList);
  const existingMap = new Map(profile.quests.map((q) => [q.id, q]));
  const newlyCompleted: QuestBlueprint[] = [];

  const nextQuests: QuestData[] = ELYSIA_QUEST_LINE.map((bp) => {
    const prev = existingMap.get(bp.id);
    const prog = Math.min(bp.target, bp.evaluateProgress(profile));
    const isCompleted = prog >= bp.target || Boolean(prev?.completed);
    const isClaimed = claimedSet.has(bp.id) || Boolean(prev?.claimed);

    if (isCompleted && !prev?.completed) {
      newlyCompleted.push(bp);
    }

    return {
      id: bp.id,
      title: bp.title,
      type: bp.type,
      description: bp.description,
      completed: isCompleted,
      claimed: isClaimed,
      progress: isCompleted ? bp.target : prog,
      target: bp.target,
    };
  });

  return {
    newlyCompleted,
    profile: {
      ...profile,
      quests: nextQuests,
    },
  };
}

export function claimQuestReward(
  profile: SaveProfile,
  questId: string
): { profile: SaveProfile; claimed: QuestBlueprint | null; levelsGained: number } {
  const bp = ELYSIA_QUEST_LINE.find((q) => q.id === questId);
  if (!bp) return { profile, claimed: null, levelsGained: 0 };

  const claimedList = profile.worldProgress.claimedQuests ?? [];
  if (claimedList.includes(questId)) {
    return { profile, claimed: null, levelsGained: 0 };
  }

  const synced = syncQuestsWithProfile(profile);
  const qEntry = synced.profile.quests.find((q) => q.id === questId);
  if (!qEntry || !qEntry.completed || qEntry.claimed) {
    return { profile: synced.profile, claimed: null, levelsGained: 0 };
  }

  let nextInventory = synced.profile.inventory;
  if (bp.rewardItemId) {
    nextInventory = addInventoryItem(
      nextInventory,
      makeItem(bp.rewardItemId, bp.rewardItemQty ?? 1),
      synced.profile.maxInventorySlots
    ).inventory;
  }

  const withCurrency: SaveProfile = {
    ...synced.profile,
    inventory: nextInventory,
    currency: {
      gold: synced.profile.currency.gold + bp.rewardGold,
      manaShards: synced.profile.currency.manaShards + bp.rewardShards,
    },
    worldProgress: {
      ...synced.profile.worldProgress,
      claimedQuests: [...claimedList, questId],
    },
    quests: synced.profile.quests.map((q) => (q.id === questId ? { ...q, claimed: true } : q)),
  };

  const expResult = grantExperienceToProfile(withCurrency, bp.rewardXp);
  return {
    profile: expResult.profile,
    claimed: bp,
    levelsGained: expResult.levelsGained,
  };
}

export function getActiveQuestForTracker(profile: SaveProfile): QuestData | null {
  return (
    profile.quests.find((q) => q.completed && !q.claimed) ??
    profile.quests.find((q) => !q.completed) ??
    profile.quests[profile.quests.length - 1] ??
    null
  );
}

export interface QuestSubCounter {
  label: string;
  current: number;
  target: number;
  done: boolean;
}

export function getQuestSubProgress(
  profile: SaveProfile,
  questId: string
): QuestSubCounter[] {
  const wp = profile.worldProgress;
  switch (questId) {
    case 'quest_01_new_beginning': {
      const talked = wp.talkedNpcs.includes('elder_rowan') ? 1 : 0;
      return [{ label: 'Gặp Rowan', current: talked, target: 1, done: talked >= 1 }];
    }
    case 'quest_02_gathering_hope': {
      const wood = Math.min(10, getItemQuantity(profile.inventory, 'wood'));
      const stone = Math.min(5, getItemQuantity(profile.inventory, 'stone'));
      return [
        { label: 'Gỗ Sồi', current: wood, target: 10, done: wood >= 10 },
        { label: 'Đá Cuội', current: stone, target: 5, done: stone >= 5 },
      ];
    }
    case 'quest_03_first_defense': {
      const slimes = Math.min(3, wp.monsterKills.slime ?? 0);
      const reported = slimes >= 3 && wp.talkedNpcs.includes('elder_rowan_q3') ? 1 : 0;
      return [
        { label: 'Slime', current: slimes, target: 3, done: slimes >= 3 },
        { label: 'Báo Rowan', current: reported, target: 1, done: reported >= 1 },
      ];
    }
    case 'quest_04_whispers_forest': {
      const visited = wp.discoveredZones.includes('forest') ? 1 : 0;
      const spirit = Math.min(1, wp.monsterKills.forest_spirit ?? 0);
      const herbs = Math.min(3, getItemQuantity(profile.inventory, 'magic_herb'));
      return [
        { label: 'Vào Rừng', current: visited, target: 1, done: visited >= 1 },
        { label: 'Linh Hồn', current: spirit, target: 1, done: spirit >= 1 },
        { label: 'Thảo Dược Phép', current: herbs, target: 3, done: herbs >= 3 },
      ];
    }
    case 'quest_05_crystal_mystery': {
      const visited = wp.discoveredZones.includes('cave') ? 1 : 0;
      const crystals = Math.min(5, getItemQuantity(profile.inventory, 'crystal'));
      const shrine = wp.crystalShrineInspected ? 1 : 0;
      return [
        { label: 'Vào Hang', current: visited, target: 1, done: visited >= 1 },
        { label: 'Pha Lê', current: crystals, target: 5, done: crystals >= 5 },
        { label: 'Bàn Thờ', current: shrine, target: 1, done: shrine >= 1 },
      ];
    }
    case 'quest_06_guardian_cave': {
      const boss = wp.bossDefeated ? 1 : 0;
      const core = getItemQuantity(profile.inventory, 'ancient_core') > 0 ? 1 : 0;
      return [
        { label: 'Hạ Boss', current: boss, target: 1, done: boss >= 1 },
        { label: 'Lõi Cổ Đại', current: core, target: 1, done: core >= 1 },
      ];
    }
    case 'quest_07_tree_awakens': {
      const tree = wp.ancientTreeRestored ? 1 : 0;
      return [{ label: 'Cây Cổ Thụ', current: tree, target: 1, done: tree >= 1 }];
    }
    default:
      return [];
  }
}

export interface QuestObjectiveLocation {
  questId: string;
  zone: ZoneId;
  x: number;
  z: number;
  label: string;
  npcId?: string;
}

export function getQuestObjectiveLocation(profile: SaveProfile): QuestObjectiveLocation | null {
  const active = getActiveQuestForTracker(profile);
  if (!active || active.claimed) return null;
  const wp = profile.worldProgress;
  const currentZone = wp.currentZone;

  switch (active.id) {
    case 'quest_01_new_beginning':
      return {
        questId: active.id,
        zone: 'haven',
        x: -3.2,
        z: -3.8,
        label: 'Trưởng Lão Rowan',
        npcId: 'elder_rowan',
      };
    case 'quest_02_gathering_hope': {
      const wood = getItemQuantity(profile.inventory, 'wood');
      const stone = getItemQuantity(profile.inventory, 'stone');
      if (wood < 10) {
        return {
          questId: active.id,
          zone: currentZone === 'forest' ? 'forest' : 'haven',
          x: currentZone === 'forest' ? -11.5 : 15.5,
          z: currentZone === 'forest' ? 11.0 : -11.5,
          label: 'Cụm Gỗ Sồi',
        };
      }
      if (stone < 5) {
        return {
          questId: active.id,
          zone: currentZone === 'forest' ? 'forest' : 'haven',
          x: currentZone === 'forest' ? 12.5 : -15.5,
          z: currentZone === 'forest' ? -9.5 : 10.5,
          label: 'Mỏ Đá Cuội',
        };
      }
      return {
        questId: active.id,
        zone: currentZone,
        x: currentZone === 'haven' ? -3.2 : 0,
        z: currentZone === 'haven' ? -3.8 : 0,
        label: 'Nhận Thưởng Nhiệm Vụ 02',
      };
    }
    case 'quest_03_first_defense': {
      const slimes = wp.monsterKills.slime ?? 0;
      if (slimes < 3) {
        return {
          questId: active.id,
          zone: 'haven',
          x: 17.5,
          z: -18.0,
          label: 'Bãi Slime Rìa Làng',
        };
      }
      return {
        questId: active.id,
        zone: 'haven',
        x: -3.2,
        z: -3.8,
        label: 'Báo Lại Trưởng Lão Rowan',
        npcId: 'elder_rowan',
      };
    }
    case 'quest_04_whispers_forest': {
      if (currentZone !== 'forest') {
        return {
          questId: active.id,
          zone: 'haven',
          x: 24.5,
          z: 0,
          label: 'Cổng Rừng Thì Thầm',
        };
      }
      if ((wp.monsterKills.forest_spirit ?? 0) < 1) {
        return {
          questId: active.id,
          zone: 'forest',
          x: 14.5,
          z: 2.5,
          label: 'Linh Hồn Rừng',
        };
      }
      return {
        questId: active.id,
        zone: 'forest',
        x: -10.5,
        z: -11.5,
        label: 'Thảo Dược Phép',
      };
    }
    case 'quest_05_crystal_mystery': {
      if (currentZone === 'haven') {
        return {
          questId: active.id,
          zone: 'haven',
          x: 24.5,
          z: 0,
          label: 'Đi Qua Rừng Tới Hang',
        };
      }
      if (currentZone === 'forest') {
        return {
          questId: active.id,
          zone: 'forest',
          x: 4.0,
          z: -29.0,
          label: 'Cổng Hang Pha Lê',
        };
      }
      if (!wp.crystalShrineInspected) {
        return {
          questId: active.id,
          zone: 'cave',
          x: 0,
          z: -6.8,
          label: 'Bàn Thờ Pha Lê',
        };
      }
      return {
        questId: active.id,
        zone: 'cave',
        x: -10.0,
        z: 10.5,
        label: 'Mỏ Pha Lê Ánh Sáng',
      };
    }
    case 'quest_06_guardian_cave': {
      if (currentZone === 'haven') {
        return {
          questId: active.id,
          zone: 'haven',
          x: 24.5,
          z: 0,
          label: 'Hướng Rừng Thì Thầm',
        };
      }
      if (currentZone === 'forest') {
        return {
          questId: active.id,
          zone: 'forest',
          x: 4.0,
          z: -29.0,
          label: 'Cổng Hang Pha Lê',
        };
      }
      return {
        questId: active.id,
        zone: 'cave',
        x: 0,
        z: -1.5,
        label: 'Boss Hộ Vệ Pha Lê',
      };
    }
    case 'quest_07_tree_awakens': {
      if (currentZone === 'cave') {
        return {
          questId: active.id,
          zone: 'cave',
          x: 0,
          z: 21.5,
          label: 'Cổng Rời Hang',
        };
      }
      if (currentZone === 'forest') {
        return {
          questId: active.id,
          zone: 'forest',
          x: -29.0,
          z: 0,
          label: 'Cổng Về Làng Thiên Đường',
        };
      }
      return {
        questId: active.id,
        zone: 'haven',
        x: 0,
        z: -14.5,
        label: 'Cây Cổ Thụ Tâm Linh',
        npcId: 'ancient_tree',
      };
    }
    default:
      return null;
  }
}

export interface DailyChallengeBlueprint {
  id: 'daily_sunberry_harvest' | 'daily_forest_hunt' | 'daily_angler_catch';
  npcId: 'mira' | 'finn';
  title: string;
  description: string;
  target: number;
  rewardXp: number;
  rewardGold: number;
  rewardShards: number;
  getProgress: (profile: SaveProfile) => number;
  resetProgress: (profile: SaveProfile) => SaveProfile;
}

export const DAILY_CHALLENGES: DailyChallengeBlueprint[] = [
  {
    id: 'daily_sunberry_harvest',
    npcId: 'mira',
    title: 'Thử Thách Vườn Mira',
    description: 'Thu hoạch 2 lần Quả Dâu Nắng hoặc Thảo Linh tại vườn Mira.',
    target: 2,
    rewardXp: 45,
    rewardGold: 45,
    rewardShards: 1,
    getProgress: (p) => p.worldProgress.dailyChallengeProgress?.sunberryHarvested ?? 0,
    resetProgress: (p) => ({
      ...p,
      worldProgress: {
        ...p.worldProgress,
        dailyChallengeProgress: {
          sunberryHarvested: Math.max(0, (p.worldProgress.dailyChallengeProgress?.sunberryHarvested ?? 0) - 2),
          forestMonstersDefeated: p.worldProgress.dailyChallengeProgress?.forestMonstersDefeated ?? 0,
          fishCaught: p.worldProgress.dailyChallengeProgress?.fishCaught ?? 0,
          completedCounts: {
            ...(p.worldProgress.dailyChallengeProgress?.completedCounts ?? {}),
            daily_sunberry_harvest:
              ((p.worldProgress.dailyChallengeProgress?.completedCounts ?? {}).daily_sunberry_harvest ?? 0) + 1,
          },
        },
      },
    }),
  },
  {
    id: 'daily_forest_hunt',
    npcId: 'finn',
    title: 'Thử Thách Rừng Thì Thầm',
    description: 'Đánh bại 3 quái vật trong Rừng Thì Thầm để bảo vệ tuyến giao thương.',
    target: 3,
    rewardXp: 70,
    rewardGold: 65,
    rewardShards: 1,
    getProgress: (p) => p.worldProgress.dailyChallengeProgress?.forestMonstersDefeated ?? 0,
    resetProgress: (p) => ({
      ...p,
      worldProgress: {
        ...p.worldProgress,
        dailyChallengeProgress: {
          sunberryHarvested: p.worldProgress.dailyChallengeProgress?.sunberryHarvested ?? 0,
          forestMonstersDefeated: Math.max(
            0,
            (p.worldProgress.dailyChallengeProgress?.forestMonstersDefeated ?? 0) - 3
          ),
          fishCaught: p.worldProgress.dailyChallengeProgress?.fishCaught ?? 0,
          completedCounts: {
            ...(p.worldProgress.dailyChallengeProgress?.completedCounts ?? {}),
            daily_forest_hunt:
              ((p.worldProgress.dailyChallengeProgress?.completedCounts ?? {}).daily_forest_hunt ?? 0) + 1,
          },
        },
      },
    }),
  },
  {
    id: 'daily_angler_catch',
    npcId: 'finn',
    title: 'Đơn Đặt Cá Của Finn',
    description: 'Câu thành công 3 con cá bất kỳ tại cầu gỗ.',
    target: 3,
    rewardXp: 55,
    rewardGold: 55,
    rewardShards: 1,
    getProgress: (p) => p.worldProgress.dailyChallengeProgress?.fishCaught ?? 0,
    resetProgress: (p) => ({
      ...p,
      worldProgress: {
        ...p.worldProgress,
        dailyChallengeProgress: {
          sunberryHarvested: p.worldProgress.dailyChallengeProgress?.sunberryHarvested ?? 0,
          forestMonstersDefeated: p.worldProgress.dailyChallengeProgress?.forestMonstersDefeated ?? 0,
          fishCaught: Math.max(0, (p.worldProgress.dailyChallengeProgress?.fishCaught ?? 0) - 3),
          completedCounts: {
            ...(p.worldProgress.dailyChallengeProgress?.completedCounts ?? {}),
            daily_angler_catch:
              ((p.worldProgress.dailyChallengeProgress?.completedCounts ?? {}).daily_angler_catch ?? 0) + 1,
          },
        },
      },
    }),
  },
];

export function claimDailyChallenge(
  profile: SaveProfile,
  challengeId: DailyChallengeBlueprint['id']
): { profile: SaveProfile; ok: boolean; challenge?: DailyChallengeBlueprint; levelsGained: number } {
  const challenge = DAILY_CHALLENGES.find((c) => c.id === challengeId);
  if (!challenge) return { profile, ok: false, levelsGained: 0 };
  const prog = challenge.getProgress(profile);
  if (prog < challenge.target) {
    return { profile, ok: false, levelsGained: 0 };
  }

  let next = challenge.resetProgress(profile);
  next = {
    ...next,
    currency: {
      gold: next.currency.gold + challenge.rewardGold,
      manaShards: next.currency.manaShards + challenge.rewardShards,
    },
  };
  const exp = grantExperienceToProfile(next, challenge.rewardXp);
  return {
    profile: exp.profile,
    ok: true,
    challenge,
    levelsGained: exp.levelsGained,
  };
}

