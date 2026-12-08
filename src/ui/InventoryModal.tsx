import { useState } from 'react';
import {
  ArrowUpDown,
  Backpack,
  BookOpen,
  CheckCircle2,
  Circle,
  Compass,
  Droplets,
  Flame,
  Lock,
  Mountain,
  Shield,
  Sparkles,
  Swords,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  COMBO_DEFINITIONS,
  ELEMENT_LABELS_VI,
  SKILL_DEFINITIONS,
  SKILL_UNLOCK_SHARD_COST,
  getActiveLoadoutCombos,
  getSkillMultiplier,
} from '../game/combatMath';
import { getPlayerMpRegenPerSec, recalculateStats } from '../game/crafting';
import { ITEM_CATALOG } from '../game/items';
import { ELYSIA_QUEST_LINE, getQuestSubProgress } from '../game/quests';
import { useGameStore } from '../state/useGameStore';
import type { ElementType, EquipSlot, ItemCategory, ItemRarity, SkillId } from '../types/game';
import { ZONE_METADATA } from '../world/npcs';

type ModalTab = 'bag' | 'quests' | 'skills';

const EQUIP_SLOT_META: { slot: EquipSlot; label: string }[] = [
  { slot: 'weapon', label: 'Vũ Khí' },
  { slot: 'charm', label: 'Phụ Kiện / Bùa' },
  { slot: 'tool', label: 'Công Cụ / Đèn' },
];

const CATEGORY_LABELS: Record<'all' | ItemCategory, string> = {
  all: 'Tất Cả',
  consumable: 'Tiêu Hao',
  resource: 'Tài Nguyên',
  material: 'Nguyên Liệu',
  equipment: 'Trang Bị',
  quest: 'Nhiệm Vụ',
};

const RARITY_STYLES: Record<ItemRarity, string> = {
  common: 'border-[#f5e6c4]/15 text-[#fbf4e4]',
  uncommon: 'border-[#62c48c]/45 text-[#9bf0bc]',
  rare: 'border-[#63d5ff]/55 text-[#9ee9ff]',
  epic: 'border-[#e3b963]/75 text-[#ffe18c]',
};

export function InventoryModal() {
  const {
    activeModal,
    activeProfile,
    setActiveModal,
    setScreenState,
    useInventoryItem,
    equipItem,
    unequipItem,
    sortPlayerInventory,
    upgradeSkill,
    unlockSkill,
    equipSkillToSlot,
    toggleCompanion,
    claimQuest,
  } = useGameStore();

  const ELEMENT_CHIP_STYLE: Record<Exclude<ElementType, 'physical'>, string> = {
    fire: 'border-[#ff8b4d]/40 bg-[#472116] text-[#ff9f6e]',
    water: 'border-[#62dcff]/40 bg-[#143545] text-[#7be6ff]',
    wind: 'border-[#62c48c]/40 bg-[#163829] text-[#8ef7c5]',
    lightning: 'border-[#ffe666]/45 bg-[#3d3512] text-[#ffe970]',
    earth: 'border-[#f4b942]/45 bg-[#3d2b15] text-[#f7c96e]',
  };

  const [tab, setTab] = useState<ModalTab>('bag');
  const [catFilter, setCatFilter] = useState<'all' | ItemCategory>('all');
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<0 | 1 | 2 | null>(null);

  if (activeModal !== 'inventory' || !activeProfile) return null;

  const effStats = recalculateStats(activeProfile);
  const mpRegenPerSec = getPlayerMpRegenPerSec(effStats);
  const equipped = activeProfile.equippedItems ?? { weapon: null, charm: null, tool: null };
  const equippedSkills = activeProfile.equippedSkills ?? ['fireball', 'water_shield', 'wind_dash'];

  const formatBonusSummary = (itemId: string) => {
    const sb = ITEM_CATALOG[itemId]?.statBonus;
    if (!sb) return '';
    const parts: string[] = [];
    if (sb.atk) parts.push(`+${sb.atk} ATK`);
    if (sb.def) parts.push(`+${sb.def} DEF`);
    if (sb.maxHp) parts.push(`+${sb.maxHp} HP`);
    if (sb.maxMp) parts.push(`+${sb.maxMp} MP`);
    if (sb.critRate) parts.push(`+${Math.round(sb.critRate * 100)}% Chí mạng`);
    if (sb.speed) parts.push(`+${sb.speed} Tốc`);
    if (sb.elementResist) parts.push(`+${Math.round(sb.elementResist * 100)}% Kháng`);
    if (sb.gatherBonus) parts.push(`+${sb.gatherBonus} Sản lượng`);
    return parts.join(' · ');
  };

  const closeBag = () => {
    soundEngine.playUiClick();
    setSelectedSlotIdx(null);
    setActiveModal('none');
    setScreenState('playing');
  };

  const filteredItems =
    catFilter === 'all'
      ? activeProfile.inventory
      : activeProfile.inventory.filter((i) => i.category === catFilter);

  const readyClaimCount = activeProfile.quests.filter((q) => q.completed && !q.claimed).length;

  const renderSkillIcon = (id: SkillId) => {
    if (id === 'fireball') return <Flame className="h-5 w-5 text-[#ff8b4d]" />;
    if (id === 'water_shield') return <Droplets className="h-5 w-5 text-[#62dcff]" />;
    if (id === 'chain_lightning') return <Zap className="h-5 w-5 text-[#ffe666]" />;
    if (id === 'crystal_quake') return <Mountain className="h-5 w-5 text-[#f4b942]" />;
    return <Wind className="h-5 w-5 text-[#88f2bd]" />;
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c140f]/75 p-3 sm:p-4">
      <div
        role="dialog"
        aria-label="Túi Đồ, Nhiệm Vụ và Kỹ Năng"
        className="w-full max-w-3xl rounded-2xl border border-[#f5e6c4]/30 bg-[#1b2c23] p-4 sm:p-6 shadow-2xl max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#f5e6c4]/15 pb-3.5">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fbf4e4]">
              Hành Trang & Nhật Ký Elysia
            </h2>
            <p className="text-xs text-[#b9cdbe]">
              {activeProfile.characterName} · Cấp {activeProfile.characterLevel} ·{' '}
              <span className="font-mono-num text-[#e3b963]">{activeProfile.currency.gold} Vàng</span>{' '}
              ·{' '}
              <span className="font-mono-num text-[#7ce6d8]">
                {activeProfile.currency.manaShards} Mảnh Mana
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setSelectedSlotIdx(null);
                setActiveModal('codex');
              }}
              className="flex items-center gap-1.5 rounded-lg border border-[#7ce6d8]/35 bg-[#1b3129] px-3 py-1.5 text-xs font-semibold text-[#9ef2e4] hover:bg-[#254439]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Sổ Tay</span>
            </button>
            <button
              type="button"
              aria-label="Đóng Hành Trang"
              onClick={closeBag}
              className="rounded-lg p-2 text-[#b9cdbe] hover:bg-[#274033] hover:text-[#fbf4e4]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-xl bg-[#132018] p-1">
          <button
            type="button"
            data-testid="inv-tab-bag"
            aria-selected={tab === 'bag'}
            onClick={() => {
              soundEngine.playUiClick();
              setSelectedSlotIdx(null);
              setTab('bag');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs sm:text-sm font-semibold transition-colors ${
              tab === 'bag'
                ? 'border-[#ffe8ad] bg-[#e3b963] text-[#1f261e] shadow-sm'
                : 'border-transparent text-[#cde0d1] hover:bg-[#22372b]'
            }`}
          >
            <Backpack className="h-4 w-4" />
            <span>
              Túi Đồ ({activeProfile.inventory.length}/{activeProfile.maxInventorySlots})
            </span>
          </button>

          <button
            type="button"
            data-testid="inv-tab-quests"
            aria-selected={tab === 'quests'}
            onClick={() => {
              soundEngine.playUiClick();
              setSelectedSlotIdx(null);
              setTab('quests');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs sm:text-sm font-semibold transition-colors ${
              tab === 'quests'
                ? 'border-[#ffe8ad] bg-[#e3b963] text-[#1f261e] shadow-sm'
                : 'border-transparent text-[#cde0d1] hover:bg-[#22372b]'
            }`}
          >
            <Compass className="h-4 w-4" />
            <span>Nhiệm Vụ{readyClaimCount > 0 ? ` (${readyClaimCount})` : ''}</span>
          </button>

          <button
            type="button"
            data-testid="inv-tab-skills"
            aria-selected={tab === 'skills'}
            onClick={() => {
              soundEngine.playUiClick();
              setSelectedSlotIdx(null);
              setTab('skills');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs sm:text-sm font-semibold transition-colors ${
              tab === 'skills'
                ? 'border-[#ffe8ad] bg-[#e3b963] text-[#1f261e] shadow-sm'
                : 'border-transparent text-[#cde0d1] hover:bg-[#22372b]'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>
              Kỹ Năng{activeProfile.skillPoints > 0 ? ` (+${activeProfile.skillPoints})` : ''}
            </span>
          </button>
        </div>

        {/* Body */}
        <div className="mt-4 flex-1 overflow-y-auto cozy-scroll pr-1">
          {tab === 'bag' && (
            <div className="space-y-3">
              {/* Player Equipment Paper Doll */}
              <div
                data-testid="aria-equipment-panel"
                className="rounded-xl border border-[#f5e6c4]/20 bg-[#15231b] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#e8d5ab]">
                    <Shield className="h-4 w-4 text-[#62c48c]" />
                    <span>Trang Bị Của {activeProfile.characterName}</span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono-num text-[11px] text-[#cde0d1]">
                    <span>
                      ATK <strong className="text-[#e3b963]">{effStats.atk}</strong>
                    </span>
                    <span>
                      DEF <strong className="text-[#a8c5d9]">{effStats.def}</strong>
                    </span>
                    <span>
                      HP <strong className="text-[#62c48c]">{effStats.maxHp}</strong>
                    </span>
                    <span>
                      MP <strong className="text-[#63d5ff]">{effStats.maxMp}</strong>{' '}
                      <span className="text-[#7ee6ff]">(+{mpRegenPerSec.toFixed(1)}/s)</span>
                    </span>
                    {effStats.gatherBonus > 0 && (
                      <span>
                        Thu hoạch <strong className="text-[#9bf0bc]">+{effStats.gatherBonus}</strong>
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {EQUIP_SLOT_META.map(({ slot, label }) => {
                    const itemId = equipped[slot];
                    const tpl = itemId ? ITEM_CATALOG[itemId] : undefined;
                    return (
                      <div
                        key={slot}
                        data-testid={`equip-slot-${slot}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#f5e6c4]/15 bg-[#101b15] px-2.5 py-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-[#8ca393]">
                            {label}
                          </div>
                          {tpl ? (
                            <>
                              <div className="truncate text-xs font-bold text-[#fbf4e4]">
                                {tpl.name}
                              </div>
                              <div className="truncate text-[10px] text-[#7ce6d8]">
                                {formatBonusSummary(tpl.id)}
                              </div>
                            </>
                          ) : (
                            <div className="text-xs text-[#6f8577]">Chưa trang bị</div>
                          )}
                        </div>
                        {tpl && (
                          <button
                            type="button"
                            onClick={() => unequipItem(slot)}
                            className="shrink-0 rounded-md border border-[#f5e6c4]/20 bg-[#22362a] px-2 py-1 text-[11px] font-semibold text-[#dce5dc] hover:bg-[#314b3c]"
                          >
                            Tháo
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Leaf Spirit Companion Card */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#62c48c]/30 bg-[#15251d] p-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#9bf0bc]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Tinh Linh Lá Đồng Hành</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#b9cdbe]">
                    {activeProfile.companionUnlocked
                      ? 'Phát sáng ban đêm, tự nhặt mảnh pha lê rơi và hồi +1.5 MP/giây.'
                      : 'Chưa mở khóa: Dâng 3 Mảnh Mana cho Cây Cổ Thụ hoặc chế tạo Chuông Tinh Linh Lá.'}
                  </p>
                </div>
                {activeProfile.companionUnlocked && (
                  <button
                    type="button"
                    data-testid="toggle-companion-btn"
                    onClick={() => toggleCompanion()}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                      activeProfile.companionActive
                        ? 'bg-[#62c48c] text-[#14221a] hover:bg-[#76d39d]'
                        : 'border border-[#f5e6c4]/25 bg-[#24392c] text-[#dce5dc] hover:bg-[#314d3c]'
                    }`}
                  >
                    {activeProfile.companionActive ? 'Đang Đồng Hành' : 'Triệu Hồi'}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'consumable', 'resource', 'material', 'quest', 'equipment'] as const).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCatFilter(cat)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                          catFilter === cat
                            ? 'bg-[#62c48c] text-[#14221a]'
                            : 'bg-[#15231b] text-[#b9cdbe] hover:bg-[#22372b]'
                        }`}
                      >
                        {CATEGORY_LABELS[cat]}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={sortPlayerInventory}
                  className="flex items-center gap-1.5 rounded-lg border border-[#f5e6c4]/20 bg-[#253b30] px-3 py-1.5 text-xs font-semibold text-[#fbf4e4] hover:bg-[#314e40]"
                >
                  <ArrowUpDown className="h-3.5 w-3.5 text-[#e3b963]" />
                  <span>Sắp Xếp</span>
                </button>
              </div>

              {filteredItems.length === 0 ? (
                <div className="rounded-xl border border-[#f5e6c4]/15 bg-[#15231b] p-6 text-center text-sm text-[#b9cdbe]">
                  Chưa có vật phẩm nào trong nhóm này.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredItems.map((item, idx) => {
                    const tpl = ITEM_CATALOG[item.id];
                    const isConsumable =
                      item.category === 'consumable' || Boolean(tpl?.healHp || tpl?.restoreMp);
                    const equipSlot = tpl?.equipSlot;
                    const isEquipment = item.category === 'equipment' && Boolean(equipSlot);
                    const isEquipped = Boolean(equipSlot && equipped[equipSlot] === item.id);

                    return (
                      <div
                        key={`${item.id}-${idx}`}
                        className={`flex flex-col justify-between rounded-xl border bg-[#15231b] p-3 ${
                          RARITY_STYLES[item.rarity]
                        }`}
                      >
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-semibold">{item.name}</span>
                            <div className="flex items-center gap-1.5">
                              {isEquipped && (
                                <span className="rounded bg-[#2b4d39] px-1.5 py-0.5 text-[10px] font-bold text-[#9bf0bc]">
                                  Đang Mang
                                </span>
                              )}
                              <span className="font-mono-num text-xs font-bold text-[#e3b963]">
                                x{item.quantity}
                              </span>
                            </div>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#8ca393]">
                            {CATEGORY_LABELS[item.category]}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#b9cdbe]">
                            {item.description}
                          </p>
                        </div>

                        {isConsumable && (
                          <button
                            type="button"
                            onClick={() => useInventoryItem(item.id)}
                            className="mt-2.5 w-full rounded-lg bg-[#62c48c] py-1.5 text-xs font-bold text-[#14221a] hover:bg-[#76d39d]"
                          >
                            Sử Dụng
                          </button>
                        )}

                        {isEquipment && equipSlot && (
                          <button
                            type="button"
                            data-testid={`equip-item-${item.id}`}
                            onClick={() =>
                              isEquipped ? unequipItem(equipSlot) : equipItem(item.id)
                            }
                            className={`mt-2.5 w-full rounded-lg py-1.5 text-xs font-bold ${
                              isEquipped
                                ? 'border border-[#f5e6c4]/25 bg-[#24392c] text-[#dce5dc] hover:bg-[#314d3c]'
                                : 'bg-[#e3b963] text-[#1f261e] hover:bg-[#ecc779]'
                            }`}
                          >
                            {isEquipped ? 'Tháo Trang Bị' : 'Trang Bị'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'quests' && (
            <div className="space-y-2.5">
              {activeProfile.quests.map((q) => {
                const bp = ELYSIA_QUEST_LINE.find((b) => b.id === q.id);
                const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                return (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-3.5 ${
                      q.claimed
                        ? 'border-[#f5e6c4]/10 bg-[#132018] opacity-75'
                        : q.completed
                        ? 'border-[#e3b963]/55 bg-[#23382c]'
                        : 'border-[#f5e6c4]/15 bg-[#15231b]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 flex-1 min-w-[200px]">
                        {q.completed ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#62c48c]" />
                        ) : (
                          <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#8ca393]" />
                        )}
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[#fbf4e4]">{q.title}</span>
                            <span className="font-mono-num text-[11px] text-[#e3b963]">
                              {q.claimed
                                ? 'Đã nhận thưởng'
                                : q.completed
                                ? 'Hoàn thành!'
                                : `${q.progress}/${q.target}`}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#b9cdbe]">{q.description}</p>
                          {(() => {
                            const subCounters = getQuestSubProgress(activeProfile, q.id);
                            if (subCounters.length === 0) return null;
                            return (
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {subCounters.map((sc) => (
                                  <span
                                    key={sc.label}
                                    className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-semibold ${
                                      sc.done
                                        ? 'bg-[#254d38] text-[#9bf0bc]'
                                        : 'bg-[#101b15] text-[#cde0d1]'
                                    }`}
                                  >
                                    {sc.label}: {sc.current}/{sc.target}
                                  </span>
                                ))}
                              </div>
                            );
                          })()}
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#0f1913]">
                            <div
                              className="h-full rounded-full bg-[#62c48c] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          {bp && (
                            <p className="mt-1.5 text-[11px] text-[#d8c499]">
                              Thưởng: +{bp.rewardXp} EXP · +{bp.rewardGold} Vàng · +{bp.rewardShards} Mảnh Mana
                              {bp.rewardItemId && ITEM_CATALOG[bp.rewardItemId]
                                ? ` · ${ITEM_CATALOG[bp.rewardItemId].name} x${bp.rewardItemQty ?? 1}`
                                : ''}
                            </p>
                          )}
                        </div>
                      </div>

                      {q.completed && !q.claimed && (
                        <button
                          type="button"
                          onClick={() => claimQuest(q.id)}
                          className="rounded-lg bg-[#e3b963] px-3.5 py-2 text-xs font-bold text-[#1f261e] hover:bg-[#ecc779] whitespace-nowrap"
                        >
                          Nhận Thưởng
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#cde0d1] pt-2">
                <span className="font-semibold text-[#e8d5ab]">Khu vực đã khám phá:</span>
                {activeProfile.worldProgress.discoveredZones.map((z, idx) => (
                  <span key={z}>
                    {idx > 0 && <span className="mr-2 text-[#7e9686]">·</span>}
                    {ZONE_METADATA[z].name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {tab === 'skills' && (
            <div className="space-y-4">
              {/* Character Combat Attributes */}
              <div className="rounded-xl border border-[#f5e6c4]/15 bg-[#15231b] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#e8d5ab]">
                    <Swords className="h-4 w-4 text-[#e3b963]" />
                    <span>Chỉ Số Chiến Đấu</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono-num text-xs font-semibold">
                    <span className="text-[#9ef2e4]">
                      Mảnh Mana: {activeProfile.currency.manaShards}
                    </span>
                    <span className="text-[#7ce6d8]">
                      Điểm Kỹ Năng: {activeProfile.skillPoints}
                    </span>
                  </div>
                </div>
                <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-[#dce5dc]">
                  <div>
                    HP: <span className="font-mono-num text-[#62c48c]">{Math.round(activeProfile.characterStats.hp)}/{effStats.maxHp}</span>
                  </div>
                  <div>
                    MP: <span className="font-mono-num text-[#63d5ff]">{Math.round(activeProfile.characterStats.mp)}/{effStats.maxMp}</span>
                  </div>
                  <div>
                    Tấn Công: <span className="font-mono-num text-[#e3b963]">{effStats.atk}</span>
                  </div>
                  <div>
                    Phòng Thủ: <span className="font-mono-num text-[#a8c5d9]">{effStats.def}</span>
                  </div>
                  <div>
                    Chí Mạng: <span className="font-mono-num">{Math.round(effStats.critRate * 100)}%</span>
                  </div>
                  <div>
                    Kháng NT: <span className="font-mono-num text-[#7ce6d8]">{Math.round(effStats.elementResist * 100)}%</span>
                  </div>
                  <div>
                    Tốc Độ: <span className="font-mono-num">{effStats.speed.toFixed(1)}</span>
                  </div>
                  <div>
                    Hồi MP: <span className="font-mono-num text-[#7ee6ff]">+{mpRegenPerSec.toFixed(1)}/s</span>
                  </div>
                  <div>
                    EXP: <span className="font-mono-num">{activeProfile.xp}/{activeProfile.xpToNext}</span>
                  </div>
                </div>
              </div>

              {/* Active 3-Slot Skill Loadout */}
              <div
                data-testid="skill-loadout-panel"
                className="rounded-xl border border-[#e3b963]/35 bg-[#15231b] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#e3b963]">
                    Bộ Kỹ Năng Đang Trang Bị (Phím 1 · 2 · 3)
                  </div>
                  <div className="text-[11px] text-[#9eb5a6]">
                    Chọn 1 ô rồi chọn kỹ năng bên dưới, hoặc bấm Ô 1/2/3 ở từng kỹ năng
                  </div>
                </div>
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {([0, 1, 2] as const).map((slotIdx) => {
                    const skId = equippedSkills[slotIdx];
                    const def = SKILL_DEFINITIONS[skId];
                    const isSelected = selectedSlotIdx === slotIdx;
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        data-testid={`loadout-slot-${slotIdx + 1}`}
                        aria-pressed={isSelected}
                        onClick={() => {
                          soundEngine.playUiClick();
                          setSelectedSlotIdx(isSelected ? null : slotIdx);
                        }}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                          isSelected
                            ? 'border-[#ffe18c] bg-[#243c2e] ring-1 ring-[#ffe18c]/60'
                            : 'border-[#f5e6c4]/15 bg-[#101b15] hover:border-[#e3b963]/55 hover:bg-[#192b21]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#e3b963] font-mono-num text-xs font-bold text-[#1f261e]">
                            {slotIdx + 1}
                          </span>
                          <div className="flex items-center gap-1.5 min-w-0">
                            {renderSkillIcon(skId)}
                            <span className="truncate text-xs font-bold text-[#fbf4e4]">
                              {def.name}
                            </span>
                            <span
                              className={`shrink-0 rounded border px-1 py-0.5 text-[9px] font-bold ${ELEMENT_CHIP_STYLE[def.element]}`}
                            >
                              {ELEMENT_LABELS_VI[def.element]}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 text-[10px] font-semibold ${
                            isSelected ? 'text-[#ffe18c]' : 'text-[#8ca393]'
                          }`}
                        >
                          {isSelected ? 'Đang chọn' : 'Thay'}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {(() => {
                  const activeCombos = getActiveLoadoutCombos(equippedSkills);
                  return (
                    <div
                      data-testid="active-loadout-combos"
                      className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]"
                    >
                      <span className="font-semibold text-[#9eb5a6]">
                        Phản ứng có thể kết hợp:
                      </span>
                      {activeCombos.length > 0 ? (
                        activeCombos.map((cb) => (
                          <span
                            key={cb.id}
                            className="rounded-md border border-[#e3b963]/35 bg-[#1e3126] px-2 py-0.5 text-[10px] font-semibold text-[#ffe39b]"
                          >
                            {cb.name} ({cb.pairLabel})
                          </span>
                        ))
                      ) : (
                        <span className="text-[#7e9686]">
                          Gắn các nguyên tố khác nhau để tạo phản ứng!
                        </span>
                      )}
                    </div>
                  );
                })()}
                {selectedSlotIdx !== null && (
                  <div
                    data-testid="skill-replace-banner"
                    className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#62c48c]/45 bg-[#1a3325] px-3 py-2 text-xs text-[#d6f5e3]"
                  >
                    <span>
                      Đang chọn{' '}
                      <strong className="text-[#ffe18c]">
                        Ô Phím {selectedSlotIdx + 1} ({SKILL_DEFINITIONS[equippedSkills[selectedSlotIdx]].name})
                      </strong>{' '}
                      — chọn kỹ năng bên dưới để thay thế (hoặc mở khóa ngay nếu đủ Mảnh Mana).
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiClick();
                        setSelectedSlotIdx(null);
                      }}
                      className="rounded border border-[#f5e6c4]/25 bg-[#13251b] px-2 py-0.5 text-[11px] font-semibold text-[#fbf4e4] hover:bg-[#223c2d]"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                )}
              </div>

              {/* All 5 Elemental Skills */}
              <div className="space-y-2.5">
                {activeProfile.skills.map((sk) => {
                  const def = SKILL_DEFINITIONS[sk.id];
                  const mult = getSkillMultiplier(sk.id, sk.level);
                  const canUpgrade = sk.unlocked && activeProfile.skillPoints > 0 && sk.level < 5;
                  const equippedAt = equippedSkills.indexOf(sk.id);
                  const isInSelectedSlot = selectedSlotIdx !== null && equippedAt === selectedSlotIdx;
                  return (
                    <div
                      key={sk.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                        sk.unlocked
                          ? 'border-[#f5e6c4]/15 bg-[#15231b]'
                          : 'border-[#f5e6c4]/10 bg-[#111b15] opacity-85'
                      }`}
                    >
                      <div className="flex items-start gap-3 flex-1 min-w-[210px]">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#22362a]">
                          {sk.unlocked ? renderSkillIcon(sk.id) : <Lock className="h-4 w-4 text-[#8ca393]" />}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#fbf4e4]">
                              {def.name}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${ELEMENT_CHIP_STYLE[def.element]}`}
                            >
                              {ELEMENT_LABELS_VI[def.element]}
                            </span>
                            {sk.unlocked ? (
                              <span className="font-mono-num text-xs text-[#e3b963]">
                                Cấp {sk.level}/5
                              </span>
                            ) : (
                              <span className="rounded bg-[#24322a] px-1.5 py-0.5 text-[10px] font-semibold text-[#9eb5a6]">
                                Chưa mở khóa
                              </span>
                            )}
                            {equippedAt !== -1 && (
                              <span className="rounded bg-[#2b4d39] px-1.5 py-0.5 text-[10px] font-bold text-[#9bf0bc]">
                                Ô Phím {equippedAt + 1}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-[#b9cdbe]">{def.description}</p>
                          <p className="mt-1 font-mono-num text-[11px] text-[#8ec9b8]">
                            {sk.unlocked
                              ? `Hệ số: ${Math.round(mult * 100)}% ATK · ${def.manaCost} MP · Hồi chiêu ${def.cooldown}s`
                              : `Cách mở: ${def.unlockHint}`}
                          </p>
                        </div>
                      </div>

                      {sk.unlocked ? (
                        <div className="flex flex-col items-end gap-1.5">
                          {selectedSlotIdx !== null && (
                            <button
                              type="button"
                              data-testid={`replace-with-${sk.id}`}
                              disabled={isInSelectedSlot}
                              onClick={() => {
                                equipSkillToSlot(selectedSlotIdx, sk.id);
                                setSelectedSlotIdx(null);
                              }}
                              className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
                                isInSelectedSlot
                                  ? 'bg-[#253b30] text-[#8ca393] cursor-not-allowed'
                                  : 'bg-[#62c48c] text-[#14221a] hover:bg-[#7ad8a2]'
                              }`}
                            >
                              {isInSelectedSlot
                                ? `Đang ở Ô ${selectedSlotIdx + 1}`
                                : `Thay vào Ô ${selectedSlotIdx + 1}`}
                            </button>
                          )}
                          <div className="flex items-center gap-1">
                            {([0, 1, 2] as const).map((slotIdx) => {
                              const isHere = equippedAt === slotIdx;
                              return (
                                <button
                                  key={slotIdx}
                                  type="button"
                                  data-testid={`assign-${sk.id}-slot-${slotIdx + 1}`}
                                  onClick={() => {
                                    equipSkillToSlot(slotIdx, sk.id);
                                    setSelectedSlotIdx(null);
                                  }}
                                  className={`rounded-md px-2 py-1 text-[11px] font-bold transition-colors ${
                                    isHere
                                      ? 'bg-[#62c48c] text-[#14221a]'
                                      : 'border border-[#f5e6c4]/20 bg-[#22362a] text-[#dce5dc] hover:bg-[#304b3b]'
                                  }`}
                                >
                                  Ô {slotIdx + 1}
                                </button>
                              );
                            })}
                          </div>
                          <button
                            type="button"
                            disabled={!canUpgrade}
                            onClick={() => upgradeSkill(sk.id)}
                            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold whitespace-nowrap ${
                              canUpgrade
                                ? 'bg-[#e3b963] text-[#1f261e] hover:bg-[#ecc779]'
                                : 'bg-[#253b30] text-[#7e9686] cursor-not-allowed'
                            }`}
                          >
                            {sk.level >= 5 ? 'Tối Đa' : 'Nâng Cấp (1 ĐKN)'}
                          </button>
                        </div>
                      ) : (
                        (() => {
                          const shardCost = SKILL_UNLOCK_SHARD_COST[sk.id];
                          const canAfford =
                            shardCost !== undefined &&
                            activeProfile.currency.manaShards >= shardCost;
                          return (
                            <div className="flex flex-col items-end gap-1.5 text-right">
                              {shardCost !== undefined && (
                                <>
                                  <button
                                    type="button"
                                    data-testid={`unlock-skill-${sk.id}`}
                                    onClick={() => {
                                      const ok = unlockSkill(
                                        sk.id,
                                        selectedSlotIdx !== null ? selectedSlotIdx : undefined
                                      );
                                      if (ok && selectedSlotIdx !== null) {
                                        setSelectedSlotIdx(null);
                                      }
                                    }}
                                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                                      canAfford
                                        ? 'bg-[#7ce6d8] text-[#11241e] hover:bg-[#9af2e6]'
                                        : 'border border-[#f5e6c4]/20 bg-[#1a2b22] text-[#9eb5a6] hover:bg-[#22372c]'
                                    }`}
                                  >
                                    {selectedSlotIdx !== null
                                      ? `Mở & Gắn Ô ${selectedSlotIdx + 1} (${shardCost} Mảnh Mana)`
                                      : `Mở Khóa (${shardCost} Mảnh Mana)`}
                                  </button>
                                  <div className="flex items-center gap-1">
                                    {([0, 1, 2] as const).map((slotIdx) => (
                                      <button
                                        key={slotIdx}
                                        type="button"
                                        data-testid={`unlock-assign-${sk.id}-slot-${slotIdx + 1}`}
                                        onClick={() => {
                                          const ok = unlockSkill(sk.id, slotIdx);
                                          if (ok) setSelectedSlotIdx(null);
                                        }}
                                        className={`rounded-md px-2 py-1 text-[10px] font-bold transition-colors ${
                                          canAfford
                                            ? 'border border-[#7ce6d8]/35 bg-[#19332b] text-[#9ef2e4] hover:bg-[#244a3f]'
                                            : 'border border-[#f5e6c4]/15 bg-[#16231c] text-[#7e9686]'
                                        }`}
                                      >
                                        Mở & Ô {slotIdx + 1}
                                      </button>
                                    ))}
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })()
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Elemental Combo Guide */}
              <div className="rounded-xl border border-[#f5e6c4]/15 bg-[#15231b] p-3.5">
                <h3 className="text-sm font-semibold text-[#e8d5ab]">
                  Cộng Hưởng Nguyên Tố (Elemental Combos)
                </h3>
                <div className="mt-2 space-y-2 text-xs text-[#cde0d1]">
                  {Object.values(COMBO_DEFINITIONS).map((cb) => (
                    <div key={cb.id} className="rounded-lg bg-[#111c15] px-3 py-2">
                      <span className="font-bold text-[#f7e7ba]">{cb.name}:</span>{' '}
                      <span className="text-[#b9cdbe]">{cb.description}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
