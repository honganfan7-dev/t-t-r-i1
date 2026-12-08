import { create } from 'zustand';
import { soundEngine } from '../audio/soundEngine';
import {
  DEFAULT_UI_SETTINGS,
  createLocalProfile,
  createProfileBackup,
  deleteLocalProfile,
  exportProfileToJson,
  getLastActiveProfileId,
  importProfileFromJson,
  listProfiles,
  loadUISettings,
  renameLocalProfile,
  restoreProfileBackup,
  saveProfileData,
  saveUISettings,
  setLastActiveProfileId,
} from '../db/database';
import {
  ACHIEVEMENT_DEFINITIONS,
  SKILL_DEFINITIONS,
  assignSkillToLoadoutSlot,
  grantExperienceToProfile,
  unlockSkillWithManaShards,
} from '../game/combatMath';
import {
  ITEM_CATALOG,
  addInventoryItem,
  getItemQuantity,
  makeItem,
  removeInventoryItem,
  sortInventory,
} from '../game/items';
import {
  buyFromShop,
  craftRecipe,
  equipInventoryItem,
  harvestPlot,
  normalizeProfileStats,
  offerManaShardToTree,
  plantSeedOnPlot,
  recalculateStats,
  sellToShop,
  tickFarmPlots,
  unequipSlot,
  waterFarmPlots,
} from '../game/crafting';
import {
  claimDailyChallenge,
  claimQuestReward,
  syncQuestsWithProfile,
  type DailyChallengeBlueprint,
} from '../game/quests';
import type {
  ElementalComboId,
  EquipSlot,
  FloatingDamageNumber,
  GameScreenState,
  InteractablePrompt,
  InventoryItem,
  MinimapEnemyDot,
  MinimapLandmark,
  MonsterKind,
  ProjectedEnemyHud,
  SaveProfile,
  SavedResourceNodeState,
  SkillId,
  TargetHudInfo,
  UISettings,
  ZoneId,
} from '../types/game';
import { NPC_DEFINITIONS, ZONE_METADATA, resolveDynamicNpcLines } from '../world/npcs';

export type ActiveModal =
  | 'none'
  | 'profiles'
  | 'settings'
  | 'inventory'
  | 'crafting'
  | 'shop'
  | 'farm'
  | 'ancient_tree'
  | 'inn'
  | 'codex'
  | 'fishing';

export function focusGameCanvas(): void {
  if (typeof document === 'undefined') return;
  window.requestAnimationFrame(() => {
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl && activeEl.tagName !== 'CANVAS' && typeof activeEl.blur === 'function') {
      activeEl.blur();
    }
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-game-canvas="true"]');
    canvas?.focus({ preventScroll: true });
  });
}

export interface ToastNotice {
  id: number;
  text: string;
  kind: 'info' | 'reward' | 'warning';
}

export interface MobileControlState {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  dodgeQueued: boolean;
  jumpQueued: boolean;
  interactQueued: boolean;
  attackQueued: boolean;
  skillQueued: SkillId | null;
}

export const mobileControlRef: MobileControlState = {
  moveX: 0,
  moveZ: 0,
  sprint: false,
  dodgeQueued: false,
  jumpQueued: false,
  interactQueued: false,
  attackQueued: false,
  skillQueued: null,
};

interface GameStoreState {
  initialized: boolean;
  screenState: GameScreenState;
  profiles: SaveProfile[];
  activeProfile: SaveProfile | null;
  uiSettings: UISettings;
  currentZone: ZoneId;
  timeOfDay: number;
  activePrompt: InteractablePrompt | null;
  activeDialogue: { npcId: string; lineIndex: number } | null;
  activeModal: ActiveModal;
  toast: ToastNotice | null;
  playerHudPos: { x: number; z: number; yaw: number };
  minimapLandmarks: MinimapLandmark[];
  dodgeCooldownRatio: number;
  isTouchViewport: boolean;

  // Phase 3 Combat, Skills, Boss & Gathering HUD State
  projectedEnemies: ProjectedEnemyHud[];
  minimapEnemies: MinimapEnemyDot[];
  targetEnemyHud: TargetHudInfo | null;
  bossHud: TargetHudInfo | null;
  damageNumbers: FloatingDamageNumber[];
  skillCooldowns: Record<SkillId, number>;
  waterShieldRemaining: number;
  gatherState: { nodeId: string; label: string; progress: number } | null;
  selectedTargetId: string | null;
  levelUpBanner: { level: number; skillPoints: number } | null;
  bossIntroText: string | null;
  autoAttackEnabled: boolean;
  autoCombatStatus: string | null;
  questGuideEnabled: boolean;
  zoneRespawnNonce: number;

  // Phase 1 Expansion State: Fair Respawn, Farming, Modals, Shield, Time Jump, Fishing
  activeFarmPlotId: string | null;
  activeFishingZone: ZoneId | null;
  defeatCountdown: number | null;
  spawnInvulnRemaining: number;
  crystalShieldHp: number;
  timeJumpNonce: number;

  initApp: (autostart: boolean) => Promise<void>;
  refreshProfiles: () => Promise<void>;
  selectAndPlayProfile: (profileId: string) => Promise<void>;
  createAndPlayProfile: (name: string) => Promise<void>;
  renameProfile: (profileId: string, name: string) => Promise<void>;
  deleteProfile: (profileId: string) => Promise<void>;
  importProfile: (json: string, overwriteId?: string) => Promise<void>;
  backupActiveProfile: () => Promise<void>;
  restoreBackupForProfile: (profileId: string) => Promise<void>;
  continueLastProfile: () => Promise<void>;
  returnToTitle: () => Promise<void>;
  setScreenState: (state: GameScreenState) => void;
  togglePause: () => void;
  setActiveModal: (modal: ActiveModal) => void;
  openFarmPlot: (plotId: string) => void;
  updateUISettings: (partial: Partial<UISettings>) => void;
  toggleMute: () => void;
  setCurrentZone: (zone: ZoneId, spawnX: number, spawnZ: number, yaw?: number) => void;
  setTimeOfDay: (time: number) => void;
  setActivePrompt: (prompt: InteractablePrompt | null) => void;
  setMinimapLandmarks: (landmarks: MinimapLandmark[]) => void;
  updatePlayerHudSnapshot: (x: number, z: number, yaw: number, dodgeRatio: number) => void;
  setCombatHudSnapshot: (payload: {
    projectedEnemies: ProjectedEnemyHud[];
    minimapEnemies: MinimapEnemyDot[];
    targetEnemyHud: TargetHudInfo | null;
    bossHud: TargetHudInfo | null;
    damageNumbers: FloatingDamageNumber[];
    skillCooldowns: Record<SkillId, number>;
    waterShieldRemaining: number;
    gatherState: { nodeId: string; label: string; progress: number } | null;
    autoCombatStatus: string | null;
  }) => void;
  setSelectedTargetId: (id: string | null) => void;
  toggleAutoAttack: () => void;
  toggleQuestGuide: () => void;
  showBossIntro: (text: string) => void;
  applyPlayerDamage: (damageAmount: number) => { defeated: boolean; actualDamage: number };
  tickDefeatRespawn: (dt: number) => boolean;
  setSpawnInvulnRemaining: (sec: number) => void;
  spendPlayerMana: (cost: number) => boolean;
  regenPlayerStats: (hpGain: number, mpGain: number) => void;
  recordMonsterDefeat: (
    kind: MonsterKind,
    expReward: number,
    goldReward: number,
    drops: { itemId: string; quantity: number }[]
  ) => void;
  recordResourceGather: (
    nodeId: string,
    itemId: string,
    qty: number,
    nodeState: SavedResourceNodeState
  ) => void;
  syncResourceRespawns: (updates: Record<string, SavedResourceNodeState>) => void;
  useInventoryItem: (itemId: string) => void;
  equipItem: (itemId: string) => void;
  unequipItem: (slot: EquipSlot) => void;
  craftItem: (recipeId: string) => void;
  buyShopItem: (itemId: string, qty?: number) => void;
  sellShopItem: (itemId: string, qty?: number) => void;
  plantSeedInPlot: (plotId: string, seedId: string) => void;
  waterNearbyFarmPlots: (playerX: number, playerZ: number) => number;
  harvestPlayerPlot: (plotId: string) => void;
  tickPlayerWorldTimers: (now?: number) => void;
  offerManaShard: (amount?: number) => void;
  restoreAncientTreeWithCore: () => void;
  sortPlayerInventory: () => void;
  upgradeSkill: (skillId: SkillId) => void;
  unlockSkill: (skillId: SkillId, autoEquipSlot?: 0 | 1 | 2) => boolean;
  equipSkillToSlot: (slotIndex: 0 | 1 | 2, skillId: SkillId) => void;
  toggleCompanion: (force?: boolean) => void;
  restAtInn: (targetTime?: 'morning' | 'night') => void;
  openFishingPier: (zone: ZoneId) => void;
  completeFishingCatch: (itemId: string) => void;
  pickupGroundOrb: (kind: 'crystal_shield' | 'mana_shard', amount: number) => void;
  setCrystalShieldHp: (hp: number) => void;
  recordCombatDiscovery: (payload: { monsterKind?: MonsterKind; comboId?: ElementalComboId }) => void;
  claimAchievement: (achId: string) => void;
  claimDailyChallengeReward: (challengeId: DailyChallengeBlueprint['id']) => void;
  claimQuest: (questId: string) => void;
  openDialogue: (npcId: string) => void;
  advanceDialogue: () => void;
  closeDialogue: () => void;
  openChest: (chestId: string, gold: number, shards: number, item?: InventoryItem) => void;
  manualSave: () => Promise<void>;
  autosaveSnapshot: (x: number, z: number, yaw: number, timeOfDay: number) => Promise<void>;
  showToast: (text: string, kind?: ToastNotice['kind']) => void;
  setTouchViewport: (isTouch: boolean) => void;
}

let toastSeq = 1;
let toastClearTimer: number | null = null;
let levelBannerTimer: number | null = null;
let bossIntroTimer: number | null = null;

function syncBodyDataset(screenState: GameScreenState): void {
  if (typeof document !== 'undefined') {
    document.body.dataset.state = screenState;
  }
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  initialized: false,
  screenState: 'title',
  profiles: [],
  activeProfile: null,
  uiSettings: DEFAULT_UI_SETTINGS,
  currentZone: 'haven',
  timeOfDay: 0.34,
  activePrompt: null,
  activeDialogue: null,
  activeModal: 'none',
  toast: null,
  playerHudPos: { x: 0, z: 7.5, yaw: Math.PI },
  minimapLandmarks: [],
  dodgeCooldownRatio: 0,
  isTouchViewport: false,

  projectedEnemies: [],
  minimapEnemies: [],
  targetEnemyHud: null,
  bossHud: null,
  damageNumbers: [],
  skillCooldowns: {
    fireball: 0,
    water_shield: 0,
    wind_dash: 0,
    chain_lightning: 0,
    crystal_quake: 0,
  },
  waterShieldRemaining: 0,
  gatherState: null,
  selectedTargetId: null,
  levelUpBanner: null,
  bossIntroText: null,
  autoAttackEnabled: false,
  autoCombatStatus: null,
  questGuideEnabled: true,
  zoneRespawnNonce: 0,
  activeFarmPlotId: null,
  activeFishingZone: null,
  defeatCountdown: null,
  spawnInvulnRemaining: 0,
  crystalShieldHp: 0,
  timeJumpNonce: 0,

  initApp: async (autostart: boolean) => {
    const uiSettings = loadUISettings();
    soundEngine.updateSettings(uiSettings);
    const profiles = await listProfiles();
    const lastId = getLastActiveProfileId();
    const matched = (lastId && profiles.find((p) => p.profileId === lastId)) || profiles[0] || null;

    set({
      initialized: true,
      uiSettings,
      profiles,
      activeProfile: matched,
      currentZone: matched ? matched.worldProgress.currentZone : 'haven',
      timeOfDay: matched ? matched.worldProgress.timeOfDay : 0.34,
      playerHudPos: matched
        ? {
            x: matched.worldProgress.playerX,
            z: matched.worldProgress.playerZ,
            yaw: matched.worldProgress.playerYaw,
          }
        : { x: 0, z: 7.5, yaw: Math.PI },
    });

    if (autostart) {
      if (matched) {
        await get().selectAndPlayProfile(matched.profileId);
      } else {
        await get().createAndPlayProfile('Lữ Khách');
      }
    } else {
      syncBodyDataset('title');
    }
  },

  refreshProfiles: async () => {
    const profiles = await listProfiles();
    set({ profiles });
  },

  selectAndPlayProfile: async (profileId: string) => {
    const profiles = await listProfiles();
    const target = profiles.find((p) => p.profileId === profileId);
    if (!target) return;
    const synced = syncQuestsWithProfile(target).profile;
    setLastActiveProfileId(synced.profileId);
    soundEngine.setZone(synced.worldProgress.currentZone);
    syncBodyDataset('playing');
    set({
      profiles,
      activeProfile: synced,
      currentZone: synced.worldProgress.currentZone,
      timeOfDay: synced.worldProgress.timeOfDay,
      playerHudPos: {
        x: synced.worldProgress.playerX,
        z: synced.worldProgress.playerZ,
        yaw: synced.worldProgress.playerYaw,
      },
      screenState: 'playing',
      activeModal: 'none',
      activeDialogue: null,
      selectedTargetId: null,
      bossHud: null,
      targetEnemyHud: null,
      crystalShieldHp: 0,
    });
    focusGameCanvas();
  },

  createAndPlayProfile: async (name: string) => {
    const created = await createLocalProfile(name);
    const profiles = await listProfiles();
    soundEngine.setZone(created.worldProgress.currentZone);
    syncBodyDataset('playing');
    set({
      profiles,
      activeProfile: created,
      currentZone: created.worldProgress.currentZone,
      timeOfDay: created.worldProgress.timeOfDay,
      playerHudPos: {
        x: created.worldProgress.playerX,
        z: created.worldProgress.playerZ,
        yaw: created.worldProgress.playerYaw,
      },
      screenState: 'playing',
      activeModal: 'none',
      activeDialogue: null,
      selectedTargetId: null,
      bossHud: null,
      targetEnemyHud: null,
      crystalShieldHp: 0,
    });
    focusGameCanvas();
    get().showToast(`Chào mừng đến Elysia, ${created.characterName}!`, 'reward');
  },

  renameProfile: async (profileId: string, name: string) => {
    const updated = await renameLocalProfile(profileId, name);
    const profiles = await listProfiles();
    const active = get().activeProfile;
    set({
      profiles,
      activeProfile: active?.profileId === profileId ? updated : active,
    });
    get().showToast(`Đã đổi tên hồ sơ thành ${updated.characterName}.`, 'info');
  },

  deleteProfile: async (profileId: string) => {
    await deleteLocalProfile(profileId);
    const profiles = await listProfiles();
    const active = get().activeProfile;
    const nextActive = active?.profileId === profileId ? profiles[0] || null : active;
    set({
      profiles,
      activeProfile: nextActive,
    });
    get().showToast('Đã xóa hồ sơ khỏi trình duyệt.', 'info');
  },

  importProfile: async (json: string, overwriteId?: string) => {
    const { profile } = await importProfileFromJson(json, overwriteId);
    const profiles = await listProfiles();
    set({
      profiles,
      activeProfile: profile,
      currentZone: profile.worldProgress.currentZone,
      timeOfDay: profile.worldProgress.timeOfDay,
      playerHudPos: {
        x: profile.worldProgress.playerX,
        z: profile.worldProgress.playerZ,
        yaw: profile.worldProgress.playerYaw,
      },
    });
    get().showToast(`Đã nhập dữ liệu lưu của ${profile.characterName}.`, 'reward');
  },

  backupActiveProfile: async () => {
    const { activeProfile, playerHudPos, currentZone, timeOfDay } = get();
    if (!activeProfile) return;
    const withPos: SaveProfile = {
      ...activeProfile,
      worldProgress: {
        ...activeProfile.worldProgress,
        currentZone,
        playerX: playerHudPos.x,
        playerZ: playerHudPos.z,
        playerYaw: playerHudPos.yaw,
        timeOfDay,
      },
    };
    const saved = await saveProfileData(withPos);
    await createProfileBackup(saved);
    if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
      const json = exportProfileToJson(saved);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `elysia-${saved.characterName.toLowerCase().replace(/\s+/g, '-')}-backup.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
    set({ activeProfile: saved });
    soundEngine.playSaveChime();
    get().showToast('Đã lưu sao lưu IndexedDB và xuất file JSON!', 'reward');
  },

  restoreBackupForProfile: async (profileId: string) => {
    const restored = await restoreProfileBackup(profileId);
    const profiles = await listProfiles();
    const active = get().activeProfile;
    set({
      profiles,
      activeProfile: active?.profileId === profileId ? restored : active,
      currentZone:
        active?.profileId === profileId ? restored.worldProgress.currentZone : get().currentZone,
      playerHudPos:
        active?.profileId === profileId
          ? {
              x: restored.worldProgress.playerX,
              z: restored.worldProgress.playerZ,
              yaw: restored.worldProgress.playerYaw,
            }
          : get().playerHudPos,
    });
    get().showToast(`Đã khôi phục sao lưu cho ${restored.characterName}.`, 'reward');
  },

  continueLastProfile: async () => {
    const active = get().activeProfile;
    if (active) {
      await get().selectAndPlayProfile(active.profileId);
    } else {
      set({ activeModal: 'profiles' });
    }
  },

  returnToTitle: async () => {
    await get().manualSave();
    syncBodyDataset('title');
    set({
      screenState: 'title',
      activeModal: 'none',
      activeDialogue: null,
      activePrompt: null,
      projectedEnemies: [],
      bossHud: null,
      targetEnemyHud: null,
    });
  },

  setScreenState: (screenState: GameScreenState) => {
    syncBodyDataset(screenState);
    set({ screenState });
  },

  togglePause: () => {
    const { screenState, activeDialogue, activeModal } = get();
    // Priority 1: NPC Dialogue
    if (activeDialogue) {
      set({ activeDialogue: null });
      focusGameCanvas();
      return;
    }
    // Priority 2: Modals (Inventory, Codex, Settings, Profiles, etc.)
    if (activeModal !== 'none') {
      if (screenState === 'title') {
        set({ activeModal: 'none', activeFishingZone: null, activeFarmPlotId: null });
        return;
      }
      set({
        activeModal: 'none',
        screenState: 'playing',
        activeFishingZone: null,
        activeFarmPlotId: null,
      });
      syncBodyDataset('playing');
      focusGameCanvas();
      return;
    }
    if (screenState === 'title') return;
    // Priority 3: Toggle Pause / Settings
    const next: GameScreenState = screenState === 'playing' ? 'paused' : 'playing';
    syncBodyDataset(next);
    set({
      screenState: next,
      activeModal: next === 'paused' ? 'settings' : 'none',
    });
    if (next === 'playing') {
      focusGameCanvas();
    }
  },

  setActiveModal: (modal: ActiveModal) => {
    const { screenState } = get();
    if (screenState !== 'title') {
      const nextState: GameScreenState = modal === 'none' ? 'playing' : 'paused';
      syncBodyDataset(nextState);
      set({
        activeModal: modal,
        screenState: nextState,
        activeFarmPlotId: modal === 'farm' ? get().activeFarmPlotId : null,
        activeFishingZone: modal === 'fishing' ? get().activeFishingZone : null,
      });
      if (modal === 'none') {
        focusGameCanvas();
      }
    } else {
      set({ activeModal: modal });
    }
  },

  openFarmPlot: (plotId: string) => {
    soundEngine.playInteract();
    syncBodyDataset('paused');
    set({ activeFarmPlotId: plotId, activeModal: 'farm', screenState: 'paused' });
  },

  updateUISettings: (partial: Partial<UISettings>) => {
    const next = { ...get().uiSettings, ...partial };
    saveUISettings(next);
    soundEngine.updateSettings(next);
    set({ uiSettings: next });
  },

  toggleMute: () => {
    const current = get().uiSettings;
    get().updateUISettings({ muted: !current.muted });
    if (get().screenState === 'playing' && get().activeModal === 'none' && !get().activeDialogue) {
      focusGameCanvas();
    }
  },

  setCurrentZone: (zone: ZoneId, spawnX: number, spawnZ: number, yaw = 0) => {
    soundEngine.setZone(zone);
    soundEngine.playPortalWarp();
    const active = get().activeProfile;
    if (active) {
      const discovered = active.worldProgress.discoveredZones.includes(zone)
        ? active.worldProgress.discoveredZones
        : [...active.worldProgress.discoveredZones, zone];

      const withZone: SaveProfile = {
        ...active,
        worldProgress: {
          ...active.worldProgress,
          currentZone: zone,
          playerX: spawnX,
          playerZ: spawnZ,
          playerYaw: yaw,
          discoveredZones: discovered,
        },
      };
      const synced = syncQuestsWithProfile(withZone);
      void saveProfileData(synced.profile).then((saved) => {
        const latest = get().activeProfile;
        if (latest && latest.profileId === saved.profileId) {
          set({ activeProfile: { ...latest, lastSavedAt: saved.lastSavedAt } });
        }
      });
      set({
        activeProfile: synced.profile,
        currentZone: zone,
        activePrompt: null,
        activeDialogue: null,
        playerHudPos: { x: spawnX, z: spawnZ, yaw },
        selectedTargetId: null,
        bossHud: null,
        targetEnemyHud: null,
        projectedEnemies: [],
        damageNumbers: [],
      });
      if (synced.newlyCompleted.length > 0) {
        get().showToast(`Hoàn thành: ${synced.newlyCompleted[0].title}!`, 'reward');
      } else {
        get().showToast(`Đã đến ${ZONE_METADATA[zone].name}`, 'info');
      }
    } else {
      set({
        currentZone: zone,
        activePrompt: null,
        activeDialogue: null,
        playerHudPos: { x: spawnX, z: spawnZ, yaw },
      });
      get().showToast(`Đã đến ${ZONE_METADATA[zone].name}`, 'info');
    }
  },

  setTimeOfDay: (time: number) => {
    set({ timeOfDay: ((time % 1) + 1) % 1 });
  },

  setActivePrompt: (prompt: InteractablePrompt | null) => {
    const prev = get().activePrompt;
    if (prev?.id === prompt?.id && prev?.actionText === prompt?.actionText) return;
    set({ activePrompt: prompt });
  },

  setMinimapLandmarks: (landmarks: MinimapLandmark[]) => {
    set({ minimapLandmarks: landmarks });
  },

  updatePlayerHudSnapshot: (x: number, z: number, yaw: number, dodgeRatio: number) => {
    set({
      playerHudPos: { x, z, yaw },
      dodgeCooldownRatio: dodgeRatio,
    });
  },

  setCombatHudSnapshot: (payload) => {
    set({
      projectedEnemies: payload.projectedEnemies,
      minimapEnemies: payload.minimapEnemies,
      targetEnemyHud: payload.targetEnemyHud,
      bossHud: payload.bossHud,
      damageNumbers: payload.damageNumbers,
      skillCooldowns: payload.skillCooldowns,
      waterShieldRemaining: payload.waterShieldRemaining,
      gatherState: payload.gatherState,
      autoCombatStatus: payload.autoCombatStatus,
    });
  },

  setSelectedTargetId: (id: string | null) => {
    set({ selectedTargetId: id });
  },

  toggleAutoAttack: () => {
    const next = !get().autoAttackEnabled;
    set({ autoAttackEnabled: next, autoCombatStatus: next ? 'Quét Quái (12m)' : null });
    get().showToast(next ? 'Đã bật Tự Động Chiến Đấu AI' : 'Đã tắt Tự Động Chiến Đấu', 'info');
    if (get().screenState === 'playing' && get().activeModal === 'none') {
      focusGameCanvas();
    }
  },

  toggleQuestGuide: () => {
    const next = !get().questGuideEnabled;
    set({ questGuideEnabled: next });
    get().showToast(next ? 'Đã bật dẫn đường sáng nhiệm vụ' : 'Đã tắt dẫn đường sáng', 'info');
    if (get().screenState === 'playing' && get().activeModal === 'none') {
      focusGameCanvas();
    }
  },

  showBossIntro: (text: string) => {
    set({ bossIntroText: text });
    if (bossIntroTimer !== null) clearTimeout(bossIntroTimer);
    bossIntroTimer = window.setTimeout(() => {
      set({ bossIntroText: null });
    }, 3400);
  },

  applyPlayerDamage: (damageAmount: number) => {
    const active = get().activeProfile;
    if (!active || get().defeatCountdown !== null) return { defeated: false, actualDamage: 0 };

    const shieldActive = get().waterShieldRemaining > 0;
    const eff = recalculateStats(active);
    const elemMitigated = Math.max(1, Math.round(damageAmount * (1 - eff.elementResist * 0.5)));
    const reduced = shieldActive ? Math.max(1, Math.round(elemMitigated * 0.55)) : elemMitigated;

    const currentCrystal = get().crystalShieldHp;
    const absorbed = Math.min(currentCrystal, reduced);
    const remainingDmg = Math.max(0, reduced - absorbed);
    const nextCrystal = Math.max(0, currentCrystal - absorbed);
    const nextHp = Math.max(0, active.characterStats.hp - remainingDmg);

    if (nextHp <= 0) {
      // Trigger 2-second defeat state before returning safely to Haven Fountain
      const downed: SaveProfile = {
        ...active,
        characterStats: {
          ...active.characterStats,
          hp: 0,
        },
      };
      set({
        activeProfile: downed,
        defeatCountdown: 2.0,
        waterShieldRemaining: 0,
        crystalShieldHp: 0,
      });
      return { defeated: true, actualDamage: reduced };
    }

    const updated: SaveProfile = {
      ...active,
      characterStats: {
        ...active.characterStats,
        hp: nextHp,
      },
    };
    set({ activeProfile: updated, crystalShieldHp: nextCrystal });
    return { defeated: false, actualDamage: remainingDmg };
  },

  tickDefeatRespawn: (dt: number) => {
    const cur = get().defeatCountdown;
    if (cur === null) return false;
    const next = cur - dt;
    if (next > 0) {
      set({ defeatCountdown: next });
      return false;
    }

    const active = get().activeProfile;
    if (!active) {
      set({ defeatCountdown: null });
      return true;
    }
    const eff = recalculateStats(active);
    const respawned: SaveProfile = {
      ...active,
      characterStats: {
        ...active.characterStats,
        hp: eff.maxHp,
        mp: eff.maxMp,
      },
      worldProgress: {
        ...active.worldProgress,
        currentZone: 'haven',
        playerX: 0,
        playerZ: 7.5,
        playerYaw: Math.PI,
      },
    };
    void saveProfileData(respawned);
    soundEngine.setZone('haven');
    set((s) => ({
      activeProfile: respawned,
      currentZone: 'haven',
      playerHudPos: { x: 0, z: 7.5, yaw: Math.PI },
      selectedTargetId: null,
      bossHud: null,
      targetEnemyHud: null,
      waterShieldRemaining: 0,
      defeatCountdown: null,
      spawnInvulnRemaining: 3.0,
      zoneRespawnNonce: s.zoneRespawnNonce + 1,
    }));
    get().showToast('Đã hồi sức tại Đài Phun Nước · Miễn nhiễm sát thương 3 giây!', 'warning');
    return true;
  },

  setSpawnInvulnRemaining: (sec: number) => {
    if (Math.abs(get().spawnInvulnRemaining - sec) > 0.05 || (sec === 0 && get().spawnInvulnRemaining !== 0)) {
      set({ spawnInvulnRemaining: sec });
    }
  },

  spendPlayerMana: (cost: number) => {
    const active = get().activeProfile;
    if (!active) return false;
    if (active.characterStats.mp < cost) {
      get().showToast('Không đủ MP để thi triển kỹ năng!', 'warning');
      return false;
    }
    set({
      activeProfile: {
        ...active,
        characterStats: {
          ...active.characterStats,
          mp: Math.max(0, active.characterStats.mp - cost),
        },
      },
    });
    return true;
  },

  regenPlayerStats: (hpGain: number, mpGain: number) => {
    const active = get().activeProfile;
    if (!active || get().defeatCountdown !== null) return;
    const st = active.characterStats;
    const eff = recalculateStats(active);
    if (st.hp >= eff.maxHp && st.mp >= eff.maxMp) return;
    set({
      activeProfile: {
        ...active,
        characterStats: {
          ...st,
          hp: Math.min(eff.maxHp, st.hp + hpGain),
          mp: Math.min(eff.maxMp, st.mp + mpGain),
        },
      },
    });
  },

  recordMonsterDefeat: (kind, expReward, goldReward, drops) => {
    const active = get().activeProfile;
    if (!active) return;

    let nextInv = active.inventory;
    let bonusManaShards = 0;
    const dropNames: string[] = [];
    for (const d of drops) {
      if (d.itemId === 'mana_shard') {
        bonusManaShards += d.quantity;
        dropNames.push(`Mảnh Mana x${d.quantity}`);
        continue;
      }
      const item = makeItem(d.itemId, d.quantity);
      const res = addInventoryItem(nextInv, item, active.maxInventorySlots);
      nextInv = res.inventory;
      if (res.added > 0) {
        dropNames.push(`${item.name} x${res.added}`);
      }
    }

    const prevKills = active.worldProgress.monsterKills[kind] ?? 0;
    const prevDaily = active.worldProgress.dailyChallengeProgress ?? {
      sunberryHarvested: 0,
      forestMonstersDefeated: 0,
      fishCaught: 0,
      completedCounts: {},
    };
    const isForestKill = get().currentZone === 'forest';
    const encountered = active.codex?.encounteredMonsters ?? [];
    const nextEncountered = encountered.includes(kind) ? encountered : [...encountered, kind];

    const withKill: SaveProfile = {
      ...active,
      inventory: nextInv,
      codex: {
        discoveredCombos: active.codex?.discoveredCombos ?? [],
        encounteredMonsters: nextEncountered,
        claimedAchievements: active.codex?.claimedAchievements ?? [],
      },
      currency: {
        ...active.currency,
        gold: active.currency.gold + goldReward,
        manaShards: active.currency.manaShards + bonusManaShards,
      },
      worldProgress: {
        ...active.worldProgress,
        bossDefeated: active.worldProgress.bossDefeated || kind === 'crystal_guardian',
        monsterKills: {
          ...active.worldProgress.monsterKills,
          [kind]: prevKills + 1,
        },
        dailyChallengeProgress: {
          ...prevDaily,
          forestMonstersDefeated: prevDaily.forestMonstersDefeated + (isForestKill ? 1 : 0),
        },
      },
    };

    const prevUnlockedIds = new Set(active.skills.filter((s) => s.unlocked).map((s) => s.id));
    const expRes = grantExperienceToProfile(withKill, expReward);
    const synced = syncQuestsWithProfile(expRes.profile);
    void saveProfileData(synced.profile);
    set({ activeProfile: synced.profile });

    const unlockedSkillNames = synced.profile.skills
      .filter((s) => s.unlocked && !prevUnlockedIds.has(s.id))
      .map((s) => SKILL_DEFINITIONS[s.id].name);

    if (expRes.levelsGained > 0) {
      soundEngine.playLevelUp();
      set({
        levelUpBanner: {
          level: synced.profile.characterLevel,
          skillPoints: synced.profile.skillPoints,
        },
      });
      if (levelBannerTimer !== null) clearTimeout(levelBannerTimer);
      levelBannerTimer = window.setTimeout(() => set({ levelUpBanner: null }), 3800);
    }

    if (unlockedSkillNames.length > 0) {
      get().showToast(`Mở khóa kỹ năng mới: ${unlockedSkillNames.join(', ')}!`, 'reward');
    } else if (kind === 'crystal_guardian') {
      get().showToast(
        `CHIẾN THẮNG! Đánh bại Boss Hộ Vệ Pha Lê · Nhận +${goldReward} Vàng & Lõi Cổ Đại!`,
        'reward'
      );
    } else if (synced.newlyCompleted.length > 0) {
      get().showToast(`Hoàn thành: ${synced.newlyCompleted[0].title}!`, 'reward');
    } else {
      const dropText = dropNames.length > 0 ? ` · ${dropNames.join(', ')}` : '';
      get().showToast(`+${expReward} EXP · +${goldReward} Vàng${dropText}`, 'reward');
    }
  },

  recordResourceGather: (nodeId, itemId, qty, nodeState) => {
    const active = get().activeProfile;
    if (!active) return;

    const item = makeItem(itemId, qty);
    const addRes = addInventoryItem(active.inventory, item, active.maxInventorySlots);
    if (addRes.added <= 0) {
      get().showToast('Túi đồ đã đầy! Hãy dùng hoặc dọn bớt vật phẩm.', 'warning');
      return;
    }

    const nextProfile: SaveProfile = {
      ...active,
      inventory: addRes.inventory,
      worldProgress: {
        ...active.worldProgress,
        resourceNodes: {
          ...active.worldProgress.resourceNodes,
          [nodeId]: nodeState,
        },
      },
    };
    const synced = syncQuestsWithProfile(nextProfile);
    void saveProfileData(synced.profile);
    set({ activeProfile: synced.profile });
    soundEngine.playGatherComplete();

    if (synced.newlyCompleted.length > 0) {
      get().showToast(`Hoàn thành: ${synced.newlyCompleted[0].title}!`, 'reward');
    } else {
      get().showToast(`Thu thập ${item.name} x${addRes.added}`, 'reward');
    }
  },

  syncResourceRespawns: (updates) => {
    const active = get().activeProfile;
    if (!active) return;
    set({
      activeProfile: {
        ...active,
        worldProgress: {
          ...active.worldProgress,
          resourceNodes: {
            ...active.worldProgress.resourceNodes,
            ...updates,
          },
        },
      },
    });
  },

  useInventoryItem: (itemId: string) => {
    const active = get().activeProfile;
    if (!active) return;
    const tpl = ITEM_CATALOG[itemId];
    if (!tpl || tpl.category !== 'consumable') return;
    if (getItemQuantity(active.inventory, itemId) <= 0) return;

    // Special consumable: Spirit Bell (unlocks & summons Leaf Spirit companion)
    if (itemId === 'spirit_bell') {
      if (active.companionUnlocked) {
        set({
          activeProfile: { ...active, companionActive: true },
        });
        get().showToast('Tinh Linh Lá đã đồng hành cùng bạn rồi!', 'info');
        return;
      }
      const removed = removeInventoryItem(active.inventory, itemId, 1);
      const updated: SaveProfile = {
        ...active,
        inventory: removed.inventory,
        companionUnlocked: true,
        companionActive: true,
      };
      void saveProfileData(updated);
      soundEngine.playLevelUp();
      set({ activeProfile: updated });
      get().showToast('Đã triệu hồi Tinh Linh Lá đồng hành (+1.5 MP/s & tự nhặt đồ)!', 'reward');
      return;
    }

    // Special consumables: Skill Books
    if (itemId === 'skill_book_lightning' || itemId === 'skill_book_earth') {
      const targetSkill: SkillId =
        itemId === 'skill_book_lightning' ? 'chain_lightning' : 'crystal_quake';
      const existing = active.skills.find((s) => s.id === targetSkill);
      if (existing?.unlocked) {
        get().showToast(`Bạn đã lĩnh hội kỹ năng ${SKILL_DEFINITIONS[targetSkill].name} rồi!`, 'info');
        return;
      }
      const removed = removeInventoryItem(active.inventory, itemId, 1);
      const updated: SaveProfile = {
        ...active,
        inventory: removed.inventory,
        skills: active.skills.map((s) =>
          s.id === targetSkill ? { ...s, unlocked: true } : s
        ),
      };
      void saveProfileData(updated);
      soundEngine.playLevelUp();
      set({
        activeProfile: updated,
        profiles: get().profiles.map((p) =>
          p.profileId === updated.profileId ? updated : p
        ),
      });
      get().showToast(
        `Đã học kỹ năng [${SKILL_DEFINITIONS[targetSkill].name}]! Gắn vào phím 1-3 trong Hành Trang.`,
        'reward'
      );
      return;
    }

    const stats = active.characterStats;
    const eff = recalculateStats(active);
    const healHp = tpl.healHp ?? 0;
    const restoreMp = tpl.restoreMp ?? 0;
    const hasBuff = Boolean(tpl.buffEffect);

    if (!hasBuff && healHp > 0 && restoreMp === 0 && stats.hp >= eff.maxHp) {
      get().showToast('HP đã đầy, không cần dùng thảo dược.', 'info');
      return;
    }
    if (!hasBuff && restoreMp > 0 && healHp === 0 && stats.mp >= eff.maxMp) {
      get().showToast('MP đã đầy, không cần dùng bình mana.', 'info');
      return;
    }

    const now = Date.now();
    let nextBuffs = (active.activeBuffs ?? []).filter((b) => b.expiresAt > now);
    if (tpl.buffEffect) {
      const bf = tpl.buffEffect;
      nextBuffs = [
        ...nextBuffs.filter((b) => b.id !== bf.id),
        {
          id: bf.id,
          name: bf.name,
          atkBonus: bf.atkBonus,
          defBonus: bf.defBonus,
          speedBonus: bf.speedBonus,
          critBonus: bf.critBonus,
          attackSpeedBonus: bf.attackSpeedBonus,
          dropRateBonus: bf.dropRateBonus,
          hpRegenPerSec: bf.hpRegenPerSec,
          mpRegenBonus: bf.mpRegenBonus,
          expiresAt: now + bf.durationSec * 1000,
        },
      ];
    }

    const removed = removeInventoryItem(active.inventory, itemId, 1);
    const updated: SaveProfile = {
      ...active,
      inventory: removed.inventory,
      activeBuffs: nextBuffs,
      characterStats: {
        ...stats,
        hp: Math.min(eff.maxHp, stats.hp + healHp),
        mp: Math.min(eff.maxMp, stats.mp + restoreMp),
      },
    };
    void saveProfileData(updated);
    soundEngine.playPickup();
    set({ activeProfile: updated });
    const parts: string[] = [];
    if (healHp > 0) parts.push(`+${healHp} HP`);
    if (restoreMp > 0) parts.push(`+${restoreMp} MP`);
    if (tpl.buffEffect) parts.push(`Buff ${tpl.buffEffect.name}`);
    get().showToast(`Đã dùng ${tpl.name} (${parts.join(' · ')})`, 'reward');
  },

  equipItem: (itemId: string) => {
    const active = get().activeProfile;
    if (!active) return;
    const res = equipInventoryItem(active, itemId);
    if (!res.ok) {
      if (res.error) get().showToast(res.error, 'warning');
      return;
    }
    const normalized = normalizeProfileStats(res.profile);
    void saveProfileData(normalized);
    soundEngine.playPickup();
    set({ activeProfile: normalized });
    get().showToast(`Đã trang bị ${ITEM_CATALOG[itemId]?.name ?? itemId}!`, 'reward');
  },

  unequipItem: (slot: EquipSlot) => {
    const active = get().activeProfile;
    if (!active) return;
    const next = unequipSlot(active, slot);
    const normalized = normalizeProfileStats(next);
    void saveProfileData(normalized);
    soundEngine.playUiClick();
    set({ activeProfile: normalized });
    get().showToast('Đã tháo trang bị về túi đồ.', 'info');
  },

  craftItem: (recipeId: string) => {
    const active = get().activeProfile;
    if (!active) return;
    const res = craftRecipe(active, recipeId);
    if (!res.ok) {
      get().showToast(res.error ?? 'Không thể chế tạo.', 'warning');
      return;
    }
    const synced = syncQuestsWithProfile(res.profile);
    void saveProfileData(synced.profile);
    soundEngine.playGatherComplete();
    set({ activeProfile: synced.profile });
    get().showToast(`Chế tạo thành công: ${res.craftedName}!`, 'reward');
  },

  buyShopItem: (itemId: string, qty = 1) => {
    const active = get().activeProfile;
    if (!active) return;
    const res = buyFromShop(active, itemId, qty);
    if (!res.ok) {
      get().showToast(res.error ?? 'Không thể mua.', 'warning');
      return;
    }
    const synced = syncQuestsWithProfile(res.profile);
    void saveProfileData(synced.profile);
    soundEngine.playPickup();
    set({ activeProfile: synced.profile });
    get().showToast(`Đã mua ${ITEM_CATALOG[itemId]?.name ?? itemId} x${qty}`, 'reward');
  },

  sellShopItem: (itemId: string, qty = 1) => {
    const active = get().activeProfile;
    if (!active) return;
    const res = sellToShop(active, itemId, qty);
    if (!res.ok) {
      get().showToast(res.error ?? 'Không thể bán.', 'warning');
      return;
    }
    void saveProfileData(res.profile);
    soundEngine.playPickup();
    set({ activeProfile: res.profile });
    get().showToast(`Đã bán nhận +${res.goldEarned} Vàng`, 'reward');
  },

  plantSeedInPlot: (plotId: string, seedId: string) => {
    const active = get().activeProfile;
    if (!active) return;
    const res = plantSeedOnPlot(active, plotId, seedId, Date.now());
    if (!res.ok) {
      get().showToast(res.error ?? 'Không thể gieo hạt.', 'warning');
      return;
    }
    void saveProfileData(res.profile);
    soundEngine.playGatherComplete();
    set({ activeProfile: res.profile });
    get().showToast(`Đã gieo ${ITEM_CATALOG[seedId]?.name ?? 'hạt giống'}!`, 'reward');
  },

  waterNearbyFarmPlots: (playerX: number, playerZ: number) => {
    const active = get().activeProfile;
    if (!active || active.worldProgress.currentZone !== 'haven') return 0;
    const nearGarden = Math.hypot(playerX + 11.2, playerZ - 10.1) <= 8.5;
    if (!nearGarden) return 0;
    const res = waterFarmPlots(active.worldProgress.farmPlots ?? [], Date.now());
    if (res.wateredCount <= 0) return 0;
    const updated: SaveProfile = {
      ...active,
      worldProgress: {
        ...active.worldProgress,
        farmPlots: res.plots,
      },
    };
    void saveProfileData(updated);
    set({ activeProfile: updated });
    get().showToast('Khiên Nước đã tưới mát vườn Mira (tăng tốc 2.2x)!', 'reward');
    return res.wateredCount;
  },

  harvestPlayerPlot: (plotId: string) => {
    const active = get().activeProfile;
    if (!active) return;
    const res = harvestPlot(active, plotId, Date.now());
    if (!res.ok) {
      get().showToast(res.error ?? 'Chưa thể thu hoạch.', 'warning');
      return;
    }
    const synced = syncQuestsWithProfile(res.profile);
    void saveProfileData(synced.profile);
    soundEngine.playPickup();
    set({ activeProfile: synced.profile });
    get().showToast(`Thu hoạch ${res.itemName} x${res.qty}!`, 'reward');
  },

  tickPlayerWorldTimers: (now = Date.now()) => {
    const active = get().activeProfile;
    if (!active) return;
    const plotTick = tickFarmPlots(active.worldProgress.farmPlots ?? [], now);
    const activeBuffs = (active.activeBuffs ?? []).filter((b) => b.expiresAt > now);
    const buffsChanged = activeBuffs.length !== (active.activeBuffs ?? []).length;

    if (!plotTick.changed && !buffsChanged) return;
    set({
      activeProfile: {
        ...active,
        activeBuffs,
        worldProgress: {
          ...active.worldProgress,
          farmPlots: plotTick.plots,
        },
      },
    });
  },

  offerManaShard: (amount = 1) => {
    const active = get().activeProfile;
    if (!active) return;
    const res = offerManaShardToTree(active, amount);
    if (!res.ok) {
      get().showToast(res.error ?? 'Không thể hiến tế.', 'warning');
      return;
    }
    void saveProfileData(res.profile);
    if (res.unlockedMilestone) {
      soundEngine.playLevelUp();
      get().showToast(
        `Mở khóa Phước Lành Cây Cổ Thụ: ${res.unlockedMilestone.title}!`,
        'reward'
      );
    } else {
      soundEngine.playPickup();
      get().showToast('Đã dâng Mảnh Mana lên Cây Cổ Thụ Tâm Linh.', 'reward');
    }
    set({ activeProfile: res.profile });
  },

  restoreAncientTreeWithCore: () => {
    const active = get().activeProfile;
    if (!active || active.worldProgress.ancientTreeRestored) return;
    if (getItemQuantity(active.inventory, 'ancient_core') <= 0) {
      get().showToast('Cần Lõi Cổ Đại từ Boss Hộ Vệ Pha Lê!', 'warning');
      return;
    }
    const updatedBase: SaveProfile = {
      ...active,
      worldProgress: {
        ...active.worldProgress,
        ancientTreeRestored: true,
        talkedNpcs: active.worldProgress.talkedNpcs.includes('ancient_tree')
          ? active.worldProgress.talkedNpcs
          : [...active.worldProgress.talkedNpcs, 'ancient_tree'],
      },
    };
    const synced = syncQuestsWithProfile(updatedBase);
    void saveProfileData(synced.profile);
    soundEngine.playLevelUp();
    set({ activeProfile: synced.profile });
    get().showToast('Cây Cổ Thụ Tâm Linh đã thức tỉnh rực rỡ! Đảo Elysia được cứu rỗi!', 'reward');
  },

  sortPlayerInventory: () => {
    const active = get().activeProfile;
    if (!active) return;
    const sorted = sortInventory(active.inventory);
    const updated = { ...active, inventory: sorted };
    void saveProfileData(updated);
    soundEngine.playUiClick();
    set({ activeProfile: updated });
    get().showToast('Đã sắp xếp túi đồ gọn gàng.', 'info');
  },

  upgradeSkill: (skillId: SkillId) => {
    const active = get().activeProfile;
    if (!active || active.skillPoints <= 0) return;
    const target = active.skills.find((s) => s.id === skillId);
    if (!target || !target.unlocked || target.level >= 5) return;

    const updated: SaveProfile = {
      ...active,
      skillPoints: active.skillPoints - 1,
      skills: active.skills.map((s) =>
        s.id === skillId ? { ...s, level: Math.min(5, s.level + 1) } : s
      ),
    };
    void saveProfileData(updated);
    soundEngine.playLevelUp();
    set({ activeProfile: updated });
    get().showToast(`Đã nâng cấp ${SKILL_DEFINITIONS[skillId].name} lên Cấp ${target.level + 1}!`, 'reward');
  },

  unlockSkill: (skillId: SkillId, autoEquipSlot?: 0 | 1 | 2) => {
    const active = get().activeProfile;
    if (!active) return false;

    const unlockRes = unlockSkillWithManaShards(active, skillId);
    if (!unlockRes.ok) {
      get().showToast(unlockRes.error ?? 'Chưa thể mở khóa kỹ năng này.', 'warning');
      return false;
    }

    let finalProfile = unlockRes.profile;
    let equippedMsg = '';
    if (autoEquipSlot !== undefined) {
      const assignRes = assignSkillToLoadoutSlot(finalProfile, autoEquipSlot, skillId);
      if (assignRes.ok) {
        finalProfile = assignRes.profile;
        equippedMsg = ` & đã gắn vào Ô phím ${autoEquipSlot + 1}`;
      }
    }

    void saveProfileData(finalProfile);
    soundEngine.playLevelUp();
    set({
      activeProfile: finalProfile,
      profiles: get().profiles.map((p) =>
        p.profileId === finalProfile.profileId ? finalProfile : p
      ),
    });
    get().showToast(
      `Đã mở khóa [${SKILL_DEFINITIONS[skillId].name}]${equippedMsg}!`,
      'reward'
    );
    return true;
  },

  equipSkillToSlot: (slotIndex: 0 | 1 | 2, skillId: SkillId) => {
    const active = get().activeProfile;
    if (!active) return;

    const res = assignSkillToLoadoutSlot(active, slotIndex, skillId);
    if (!res.ok) {
      get().showToast(res.error ?? 'Kỹ năng này chưa được mở khóa.', 'warning');
      return;
    }

    if (!res.changed) {
      get().showToast(
        `${SKILL_DEFINITIONS[skillId].name} đang ở Ô phím ${slotIndex + 1} rồi — chọn ô khác hoặc kỹ năng khác để thay thế.`,
        'info'
      );
      return;
    }

    void saveProfileData(res.profile);
    soundEngine.playUiClick();
    set({
      activeProfile: res.profile,
      profiles: get().profiles.map((p) =>
        p.profileId === res.profile.profileId ? res.profile : p
      ),
    });

    const newName = SKILL_DEFINITIONS[skillId].name;
    if (res.swappedFromSlot !== undefined && res.replacedSkillId) {
      const oldName = SKILL_DEFINITIONS[res.replacedSkillId].name;
      get().showToast(
        `Đã đổi chỗ ${newName} (Ô ${slotIndex + 1}) ↔ ${oldName} (Ô ${res.swappedFromSlot + 1}).`,
        'reward'
      );
    } else if (res.replacedSkillId) {
      const oldName = SKILL_DEFINITIONS[res.replacedSkillId].name;
      get().showToast(
        `Đã thay ${oldName} bằng ${newName} ở Ô phím ${slotIndex + 1}!`,
        'reward'
      );
    } else {
      get().showToast(`Đã gắn ${newName} vào Ô phím ${slotIndex + 1}.`, 'info');
    }
  },

  toggleCompanion: (force?: boolean) => {
    const active = get().activeProfile;
    if (!active || !active.companionUnlocked) return;
    const nextVal = force !== undefined ? force : !active.companionActive;
    const updated = normalizeProfileStats({
      ...active,
      companionActive: nextVal,
    });
    void saveProfileData(updated);
    soundEngine.playUiClick();
    set({ activeProfile: updated });
    get().showToast(
      nextVal ? 'Tinh Linh Lá đã bay ra đồng hành!' : 'Tinh Linh Lá đã tạm nghỉ ngơi.',
      'info'
    );
  },

  restAtInn: (targetTime?: 'morning' | 'night') => {
    const active = get().activeProfile;
    if (!active) return;
    const eff = recalculateStats(active);
    const nextTime =
      targetTime === 'morning' ? 0.30 : targetTime === 'night' ? 0.88 : get().timeOfDay;
    const updated: SaveProfile = {
      ...active,
      characterStats: {
        ...active.characterStats,
        hp: eff.maxHp,
        mp: eff.maxMp,
      },
      worldProgress: {
        ...active.worldProgress,
        timeOfDay: nextTime,
      },
    };
    void saveProfileData(updated);
    soundEngine.playInnRest();
    syncBodyDataset('playing');
    set((s) => ({
      activeProfile: updated,
      timeOfDay: nextTime,
      timeJumpNonce: s.timeJumpNonce + 1,
      activeModal: 'none',
      screenState: 'playing',
    }));
    focusGameCanvas();
    get().showToast(
      targetTime === 'night'
        ? 'Đã nghỉ ngơi tới Đêm Sao! HP & MP hồi đầy.'
        : targetTime === 'morning'
        ? 'Chào bình minh! HP & MP đã hồi phục hoàn toàn.'
        : 'Đã nghỉ ngơi thư giãn, hồi đầy HP & MP!',
      'reward'
    );
  },

  openFishingPier: (zone: ZoneId) => {
    soundEngine.playInteract();
    syncBodyDataset('paused');
    set({ activeFishingZone: zone, activeModal: 'fishing', screenState: 'paused' });
  },

  completeFishingCatch: (itemId: string) => {
    const active = get().activeProfile;
    if (!active) return;
    const fishItem = makeItem(itemId, 1);
    const addRes = addInventoryItem(active.inventory, fishItem, active.maxInventorySlots);
    if (addRes.added <= 0) {
      get().showToast('Túi đồ đã đầy! Không thể giữ cá vừa câu.', 'warning');
      return;
    }
    const prevDaily = active.worldProgress.dailyChallengeProgress ?? {
      sunberryHarvested: 0,
      forestMonstersDefeated: 0,
      fishCaught: 0,
      completedCounts: {},
    };
    const withFish: SaveProfile = {
      ...active,
      inventory: addRes.inventory,
      worldProgress: {
        ...active.worldProgress,
        dailyChallengeProgress: {
          ...prevDaily,
          fishCaught: prevDaily.fishCaught + 1,
        },
      },
    };
    const expRes = grantExperienceToProfile(withFish, 16);
    const synced = syncQuestsWithProfile(expRes.profile);
    void saveProfileData(synced.profile);
    soundEngine.playFishingCatch();
    set({ activeProfile: synced.profile });
    get().showToast(`Câu được ${fishItem.name}! (+16 EXP)`, 'reward');
  },

  pickupGroundOrb: (kind: 'crystal_shield' | 'mana_shard', amount: number) => {
    const active = get().activeProfile;
    if (!active) return;
    if (kind === 'crystal_shield') {
      soundEngine.playCrystalShieldPickup();
      set((s) => ({ crystalShieldHp: Math.min(60, s.crystalShieldHp + amount) }));
      get().showToast(`Nhặt Mảnh Khiên Pha Lê (+${amount} Giáp Khiên)!`, 'reward');
    } else {
      soundEngine.playPickup();
      const updated: SaveProfile = {
        ...active,
        currency: {
          ...active.currency,
          manaShards: active.currency.manaShards + amount,
        },
      };
      void saveProfileData(updated);
      set({ activeProfile: updated });
      get().showToast(`Nhặt được +${amount} Mảnh Mana!`, 'reward');
    }
  },

  setCrystalShieldHp: (hp: number) => {
    set({ crystalShieldHp: Math.max(0, hp) });
  },

  recordCombatDiscovery: ({ monsterKind, comboId }) => {
    const active = get().activeProfile;
    if (!active) return;
    const prevCombos = active.codex?.discoveredCombos ?? [];
    const prevMonsters = active.codex?.encounteredMonsters ?? [];
    const addCombo = comboId && !prevCombos.includes(comboId);
    const addMonster = monsterKind && !prevMonsters.includes(monsterKind);
    if (!addCombo && !addMonster) return;

    const updated: SaveProfile = {
      ...active,
      codex: {
        discoveredCombos: addCombo && comboId ? [...prevCombos, comboId] : prevCombos,
        encounteredMonsters: addMonster && monsterKind ? [...prevMonsters, monsterKind] : prevMonsters,
        claimedAchievements: active.codex?.claimedAchievements ?? [],
      },
    };
    void saveProfileData(updated);
    set({ activeProfile: updated });
  },

  claimAchievement: (achId: string) => {
    const active = get().activeProfile;
    if (!active) return;
    const def = ACHIEVEMENT_DEFINITIONS.find((a) => a.id === achId);
    if (!def || !def.isUnlocked(active)) return;
    const claimed = active.codex?.claimedAchievements ?? [];
    if (claimed.includes(achId)) return;

    const updated: SaveProfile = {
      ...active,
      currency: {
        gold: active.currency.gold + def.rewardGold,
        manaShards: active.currency.manaShards + def.rewardShards,
      },
      codex: {
        discoveredCombos: active.codex?.discoveredCombos ?? [],
        encounteredMonsters: active.codex?.encounteredMonsters ?? [],
        claimedAchievements: [...claimed, achId],
      },
    };
    void saveProfileData(updated);
    soundEngine.playLevelUp();
    set({ activeProfile: updated });
    get().showToast(
      `Thành tựu [${def.title}]: +${def.rewardGold} Vàng · +${def.rewardShards} Mảnh Mana!`,
      'reward'
    );
  },

  claimDailyChallengeReward: (challengeId: DailyChallengeBlueprint['id']) => {
    const active = get().activeProfile;
    if (!active) return;
    const res = claimDailyChallenge(active, challengeId);
    if (!res.ok || !res.challenge) {
      get().showToast('Chưa đủ tiến độ thử thách hôm nay.', 'warning');
      return;
    }
    void saveProfileData(res.profile);
    soundEngine.playPickup();
    set({ activeProfile: res.profile });
    get().showToast(
      `Hoàn thành ${res.challenge.title}: +${res.challenge.rewardGold} Vàng · +${res.challenge.rewardShards} Mảnh Mana!`,
      'reward'
    );
  },

  claimQuest: (questId: string) => {
    const active = get().activeProfile;
    if (!active) return;
    const result = claimQuestReward(active, questId);
    if (!result.claimed) return;

    void saveProfileData(result.profile);
    soundEngine.playPickup();
    set({ activeProfile: result.profile });

    if (result.levelsGained > 0) {
      soundEngine.playLevelUp();
      set({
        levelUpBanner: {
          level: result.profile.characterLevel,
          skillPoints: result.profile.skillPoints,
        },
      });
      if (levelBannerTimer !== null) clearTimeout(levelBannerTimer);
      levelBannerTimer = window.setTimeout(() => set({ levelUpBanner: null }), 3800);
    }

    get().showToast(
      `Nhận thưởng ${result.claimed.title}: +${result.claimed.rewardXp} EXP · +${result.claimed.rewardGold} Vàng`,
      'reward'
    );
    if (get().screenState === 'playing' && get().activeModal === 'none') {
      focusGameCanvas();
    }
  },

  openDialogue: (npcId: string) => {
    if (!NPC_DEFINITIONS[npcId]) return;
    soundEngine.playInteract();
    set({ activeDialogue: { npcId, lineIndex: 0 } });
  },

  advanceDialogue: () => {
    const dlg = get().activeDialogue;
    if (!dlg) return;
    const def = NPC_DEFINITIONS[dlg.npcId];
    if (!def) {
      set({ activeDialogue: null });
      return;
    }
    const active = get().activeProfile;
    const lines = resolveDynamicNpcLines(dlg.npcId, active);
    if (dlg.lineIndex + 1 < lines.length) {
      soundEngine.playUiClick();
      set({ activeDialogue: { npcId: dlg.npcId, lineIndex: dlg.lineIndex + 1 } });
      return;
    }

    if (!active) {
      set({ activeDialogue: null });
      return;
    }

    const firstTalk = !active.worldProgress.talkedNpcs.includes(def.id);
    let nextInv = active.inventory;
    let nextGold = active.currency.gold;
    let nextShards = active.currency.manaShards;
    const nextTalked = firstTalk
      ? [...active.worldProgress.talkedNpcs, def.id]
      : [...active.worldProgress.talkedNpcs];

    if (firstTalk && def.firstTalkReward) {
      nextGold += def.firstTalkReward.gold;
      nextShards += def.firstTalkReward.manaShards;
      if (def.firstTalkReward.item) {
        nextInv = addInventoryItem(
          nextInv,
          def.firstTalkReward.item,
          active.maxInventorySlots
        ).inventory;
      }
    }

    // Quest 03 report tag when player has >= 3 slime kills
    if (
      def.id === 'elder_rowan' &&
      (active.worldProgress.monsterKills.slime ?? 0) >= 3 &&
      !nextTalked.includes('elder_rowan_q3')
    ) {
      nextTalked.push('elder_rowan_q3');
    }

    const isCrystalShrine =
      def.id === 'crystal_shrine' || active.worldProgress.crystalShrineInspected;
    const hasAncientCore = getItemQuantity(nextInv, 'ancient_core') > 0;
    const restoredTree =
      active.worldProgress.ancientTreeRestored || (def.id === 'ancient_tree' && hasAncientCore);

    const updatedBase: SaveProfile = {
      ...active,
      inventory: nextInv,
      currency: { gold: nextGold, manaShards: nextShards },
      worldProgress: {
        ...active.worldProgress,
        talkedNpcs: nextTalked,
        crystalShrineInspected: isCrystalShrine,
        ancientTreeRestored: restoredTree,
      },
    };
    const synced = syncQuestsWithProfile(updatedBase);
    void saveProfileData(synced.profile);
    set({ activeProfile: synced.profile, activeDialogue: null });
    focusGameCanvas();

    if (restoredTree && !active.worldProgress.ancientTreeRestored) {
      soundEngine.playLevelUp();
      get().showToast(
        'Cây Cổ Thụ Tâm Linh đã thức tỉnh rực rỡ! Đảo Elysia được cứu rỗi!',
        'reward'
      );
    } else if (firstTalk && def.firstTalkReward) {
      soundEngine.playPickup();
      const parts = [`+${def.firstTalkReward.gold} Vàng`];
      if (def.firstTalkReward.manaShards > 0) {
        parts.push(`+${def.firstTalkReward.manaShards} Mảnh Mana`);
      }
      if (def.firstTalkReward.item) {
        parts.push(def.firstTalkReward.item.name);
      }
      get().showToast(`Quà từ ${def.name}: ${parts.join(' · ')}`, 'reward');
    } else if (synced.newlyCompleted.length > 0) {
      get().showToast(`Hoàn thành: ${synced.newlyCompleted[0].title}!`, 'reward');
    }
  },

  closeDialogue: () => {
    set({ activeDialogue: null });
    focusGameCanvas();
  },

  openChest: (chestId: string, gold: number, shards: number, item?: InventoryItem) => {
    const active = get().activeProfile;
    if (!active || active.worldProgress.openedChests.includes(chestId)) return;

    let nextInv = active.inventory;
    if (item) {
      nextInv = addInventoryItem(nextInv, item, active.maxInventorySlots).inventory;
    }

    const updatedBase: SaveProfile = {
      ...active,
      inventory: nextInv,
      currency: {
        gold: active.currency.gold + gold,
        manaShards: active.currency.manaShards + shards,
      },
      worldProgress: {
        ...active.worldProgress,
        openedChests: [...active.worldProgress.openedChests, chestId],
      },
    };
    const synced = syncQuestsWithProfile(updatedBase);
    void saveProfileData(synced.profile);
    soundEngine.playPickup();
    set({ activeProfile: synced.profile });
    get().showToast(
      `Tìm thấy kho báu! +${gold} Vàng${shards > 0 ? ` · +${shards} Mảnh Mana` : ''}${
        item ? ` · ${item.name}` : ''
      }`,
      'reward'
    );
  },

  manualSave: async () => {
    const { activeProfile, playerHudPos, currentZone, timeOfDay } = get();
    if (!activeProfile) return;
    const updated: SaveProfile = {
      ...activeProfile,
      worldProgress: {
        ...activeProfile.worldProgress,
        currentZone,
        playerX: playerHudPos.x,
        playerZ: playerHudPos.z,
        playerYaw: playerHudPos.yaw,
        timeOfDay,
      },
    };
    const saved = await saveProfileData(updated);
    const profiles = await listProfiles();
    soundEngine.playSaveChime();
    set({ activeProfile: saved, profiles });
    get().showToast('Đã lưu tiến trình vào trình duyệt.', 'info');
    if (get().screenState === 'playing' && get().activeModal === 'none') {
      focusGameCanvas();
    }
  },

  autosaveSnapshot: async (x: number, z: number, yaw: number, timeOfDay: number) => {
    const { activeProfile, currentZone } = get();
    if (!activeProfile) return;
    const updated: SaveProfile = {
      ...activeProfile,
      worldProgress: {
        ...activeProfile.worldProgress,
        currentZone,
        playerX: x,
        playerZ: z,
        playerYaw: yaw,
        timeOfDay,
      },
    };
    const saved = await saveProfileData(updated);
    const latest = get().activeProfile;
    if (latest && latest.profileId === saved.profileId) {
      set({ activeProfile: { ...latest, lastSavedAt: saved.lastSavedAt } });
    }
  },

  showToast: (text: string, kind: ToastNotice['kind'] = 'info') => {
    const id = ++toastSeq;
    set({ toast: { id, text, kind } });
    if (toastClearTimer !== null) {
      clearTimeout(toastClearTimer);
    }
    toastClearTimer = window.setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 3400);
  },

  setTouchViewport: (isTouch: boolean) => {
    set({ isTouchViewport: isTouch });
  },
}));
