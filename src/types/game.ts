export type ZoneId = 'haven' | 'forest' | 'cave';

export type QualityLevel = 'low' | 'medium' | 'high';

export type GameScreenState = 'title' | 'playing' | 'paused';

export type ElementType = 'physical' | 'fire' | 'water' | 'wind' | 'lightning' | 'earth';

export type ElementalComboId =
  | 'fire_tornado'
  | 'ice_storm'
  | 'steam_explosion'
  | 'electro_charged'
  | 'overload'
  | 'crystallize';

export type ItemCategory = 'resource' | 'consumable' | 'material' | 'equipment' | 'quest';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic';

export type EquipSlot = 'weapon' | 'charm' | 'tool';

export interface ItemEquipBonus {
  maxHp?: number;
  maxMp?: number;
  atk?: number;
  def?: number;
  critRate?: number;
  speed?: number;
  elementResist?: number;
  gatherBonus?: number;
}

export interface EquippedItems {
  weapon: string | null;
  charm: string | null;
  tool: string | null;
}

export type CropStage = 'empty' | 'seedling' | 'growing' | 'ripe';

export interface FarmPlotState {
  id: string;
  label: string;
  seedId: string | null;
  stage: CropStage;
  progress: number; // 0..1
  watered: boolean;
  updatedAt: number;
}

export interface ActiveBuffState {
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
  expiresAt: number;
}

export type SkillId =
  | 'fireball'
  | 'water_shield'
  | 'wind_dash'
  | 'chain_lightning'
  | 'crystal_quake';

export type MonsterKind =
  | 'slime'
  | 'starlight_slime'
  | 'forest_spirit'
  | 'wild_mushroom'
  | 'crystal_golem'
  | 'crystal_guardian';

export type MonsterAIState =
  | 'idle'
  | 'patrol'
  | 'detect'
  | 'chase'
  | 'attack'
  | 'hit'
  | 'retreat'
  | 'death'
  | 'respawn';

export type MonsterAttackType =
  | 'melee'
  | 'shockwave'
  | 'spikes'
  | 'spore'
  | 'nova'
  | 'crystal_barrage'
  | 'crystal_beam';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'fall'
  | 'landing'
  | 'dodge'
  | 'hit'
  | 'death'
  | 'attack_1'
  | 'attack_2'
  | 'attack_3'
  | 'cast_fireball'
  | 'cast_water'
  | 'cast_wind'
  | 'cast_lightning'
  | 'cast_earth';

export interface CharacterStats {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  def: number;
  speed: number;
  attackSpeed: number; // attacks per second multiplier (1.0 base)
  critRate: number; // 0..1
  critDamage: number; // e.g. 1.5
}

export interface InventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  rarity: ItemRarity;
  icon: string;
  quantity: number;
  stackLimit: number;
  description: string;
}

export interface SkillProgress {
  id: SkillId;
  level: number;
  unlocked: boolean;
}

export interface CodexProgress {
  discoveredCombos: ElementalComboId[];
  encounteredMonsters: MonsterKind[];
  claimedAchievements: string[];
}

export interface DailyChallengeProgress {
  sunberryHarvested: number;
  forestMonstersDefeated: number;
  fishCaught: number;
  completedCounts: Record<string, number>;
}

export interface PetData {
  id: 'ember_fox' | 'aqua_slime' | 'wind_spirit';
  name: string;
  unlocked: boolean;
  stage: 1 | 2;
  level: number;
  affection: number;
}

export interface QuestData {
  id: string;
  title: string;
  type: 'main' | 'side' | 'daily';
  description: string;
  completed: boolean;
  claimed: boolean;
  progress: number;
  target: number;
}

export interface PlacedBuilding {
  id: string;
  itemId: string;
  x: number;
  y: number;
  z: number;
  rotationY: number;
}

export interface SavedResourceNodeState {
  remaining: number;
  respawnAt: number; // epoch ms
}

export interface WorldProgress {
  currentZone: ZoneId;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  timeOfDay: number;
  discoveredZones: ZoneId[];
  openedChests: string[];
  talkedNpcs: string[];
  ancientTreeRestored: boolean;
  crystalShrineInspected: boolean;
  bossDefeated: boolean;
  monsterKills: Record<string, number>;
  resourceNodes: Record<string, SavedResourceNodeState>;
  claimedQuests: string[];
  farmPlots: FarmPlotState[];
  ancientTreeOfferings: number;
  ancientTreeTier: number;
  dailyChallengeProgress?: DailyChallengeProgress;
}

export interface ProfileSettings {
  preferredQuality: QualityLevel;
}

export interface SaveProfile {
  saveVersion: number;
  profileId: string;
  characterName: string;
  characterLevel: number;
  xp: number;
  xpToNext: number;
  skillPoints: number;
  maxInventorySlots: number;
  characterStats: CharacterStats;
  equippedItems: EquippedItems;
  activeBuffs: ActiveBuffState[];
  skills: SkillProgress[];
  equippedSkills: [SkillId, SkillId, SkillId];
  companionUnlocked: boolean;
  companionActive: boolean;
  codex: CodexProgress;
  inventory: InventoryItem[];
  pets: PetData[];
  quests: QuestData[];
  worldProgress: WorldProgress;
  buildingData: PlacedBuilding[];
  currency: {
    gold: number;
    manaShards: number;
  };
  settings: ProfileSettings;
  createdAt: number;
  lastSavedAt: number;
  lastIdleCalculationAt: number;
}

export interface UISettings {
  quality: QualityLevel;
  vfxQuality: QualityLevel;
  cameraShake: boolean;
  screenEffects: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  cameraZoom: number;
  showControlsHint: boolean;
}

export interface InteractablePrompt {
  id: string;
  kind:
    | 'npc'
    | 'portal'
    | 'chest'
    | 'landmark'
    | 'resource'
    | 'crafting'
    | 'shop'
    | 'farm_plot'
    | 'ancient_tree'
    | 'inn'
    | 'codex'
    | 'fishing';
  label: string;
  actionText: string;
  targetZone?: ZoneId;
  spawnX?: number;
  spawnZ?: number;
  npcId?: string;
  chestId?: string;
  resourceNodeId?: string;
  plotId?: string;
  worldX: number;
  worldZ: number;
}

export interface MinimapLandmark {
  id: string;
  kind: 'npc' | 'portal' | 'chest' | 'landmark' | 'house' | 'boss' | 'fishing';
  label: string;
  x: number;
  z: number;
  color: string;
}

export interface MinimapEnemyDot {
  id: string;
  x: number;
  z: number;
  isBoss: boolean;
}

export interface ZoneMeta {
  id: ZoneId;
  name: string;
  subtitle: string;
  radius: number;
  accentColor: string;
}

export interface NpcDialogueLine {
  speaker: string;
  role: string;
  text: string;
}

export interface NpcDefinition {
  id: string;
  name: string;
  role: string;
  zone: ZoneId;
  x: number;
  z: number;
  yaw: number;
  lines: NpcDialogueLine[];
  firstTalkReward?: {
    gold: number;
    manaShards: number;
    item?: InventoryItem;
  };
}

export interface ProjectedEnemyHud {
  id: string;
  name: string;
  kind: MonsterKind;
  hp: number;
  maxHp: number;
  screenX: number;
  screenY: number;
  isBoss: boolean;
  elementPrime: ElementType | null;
  state: MonsterAIState;
}

export interface FloatingDamageNumber {
  id: number;
  amount: number | string;
  isCrit: boolean;
  isHeal?: boolean;
  element: ElementType | 'combo';
  worldX: number;
  worldY: number;
  worldZ: number;
  screenX: number;
  screenY: number;
  age: number;
  duration: number;
}

export interface TargetHudInfo {
  id: string;
  name: string;
  kind: MonsterKind;
  hp: number;
  maxHp: number;
  level: number;
  elementPrime: ElementType | null;
  isBoss: boolean;
  bossPhase?: 1 | 2;
}
