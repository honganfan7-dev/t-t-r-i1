import { useState } from 'react';
import {
  Backpack,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Droplets,
  Flame,
  Mountain,
  Pause,
  Save,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { SKILL_DEFINITIONS } from '../game/combatMath';
import { formatTimePhase, getPlayerMpRegenPerSec, recalculateStats } from '../game/crafting';
import { makeItem } from '../game/items';
import {
  getActiveQuestForTracker,
  getQuestObjectiveLocation,
  getQuestSubProgress,
} from '../game/quests';
import { mobileControlRef, useGameStore } from '../state/useGameStore';
import type { ElementType, SkillId } from '../types/game';
import { ZONE_METADATA } from '../world/npcs';
import { VirtualJoystick } from './VirtualJoystick';

const RING_CIRCUMFERENCE = 2 * Math.PI * 16;

const ELEMENT_BADGE: Record<ElementType, { label: string; color: string }> = {
  physical: { label: '', color: '' },
  fire: { label: 'Hỏa', color: 'bg-[#ff6b2b] text-white' },
  water: { label: 'Thủy', color: 'bg-[#38c4f5] text-[#10222d]' },
  wind: { label: 'Phong', color: 'bg-[#5ae0a8] text-[#10281e]' },
  lightning: { label: 'Lôi', color: 'bg-[#ffe055] text-[#1f2012]' },
  earth: { label: 'Thổ', color: 'bg-[#e6a447] text-[#1f1910]' },
};

export function GameplayHud() {
  const {
    activeProfile,
    currentZone,
    timeOfDay,
    activePrompt,
    activeDialogue,
    uiSettings,
    playerHudPos,
    minimapLandmarks,
    minimapEnemies,
    dodgeCooldownRatio,
    isTouchViewport,
    projectedEnemies,
    targetEnemyHud,
    bossHud,
    damageNumbers,
    skillCooldowns,
    waterShieldRemaining,
    gatherState,
    levelUpBanner,
    bossIntroText,
    autoAttackEnabled,
    autoCombatStatus,
    questGuideEnabled,
    defeatCountdown,
    spawnInvulnRemaining,
    crystalShieldHp,
    togglePause,
    toggleMute,
    setActiveModal,
    openFarmPlot,
    openFishingPier,
    manualSave,
    setCurrentZone,
    openDialogue,
    openChest,
    claimQuest,
    toggleAutoAttack,
    toggleQuestGuide,
  } = useGameStore();

  const [sprintHeld, setSprintHeld] = useState(false);
  const [questExpanded, setQuestExpanded] = useState(true);

  if (!activeProfile) return null;

  const effStats = recalculateStats(activeProfile);
  const mpRegenPerSec = getPlayerMpRegenPerSec(effStats);
  const equippedSkills = activeProfile.equippedSkills ?? ['fireball', 'water_shield', 'wind_dash'];
  const isStarlightNight = currentZone !== 'cave' && (timeOfDay >= 0.78 || timeOfDay < 0.2);
  const zoneMeta = ZONE_METADATA[currentZone];
  const minimapSpan = currentZone === 'haven' ? 30 : currentZone === 'forest' ? 36 : 28;
  const hpPct = Math.max(
    0,
    Math.min(100, (activeProfile.characterStats.hp / effStats.maxHp) * 100)
  );
  const mpPct = Math.max(
    0,
    Math.min(100, (activeProfile.characterStats.mp / effStats.maxMp) * 100)
  );
  const xpPct = Math.max(0, Math.min(100, (activeProfile.xp / activeProfile.xpToNext) * 100));

  const activeQuest = getActiveQuestForTracker(activeProfile);
  const activeQuestSubCounters = activeQuest
    ? getQuestSubProgress(activeProfile, activeQuest.id)
    : [];
  const questObj = getQuestObjectiveLocation(activeProfile);
  const readyClaimCount = activeProfile.quests.filter((q) => q.completed && !q.claimed).length;

  const handlePromptClick = () => {
    if (!activePrompt) return;
    soundEngine.unlock();
    if (activePrompt.kind === 'portal' && activePrompt.targetZone) {
      setCurrentZone(
        activePrompt.targetZone,
        activePrompt.spawnX ?? 0,
        activePrompt.spawnZ ?? 0,
        0
      );
    } else if ((activePrompt.kind === 'npc' || activePrompt.kind === 'landmark') && activePrompt.npcId) {
      openDialogue(activePrompt.npcId);
    } else if (activePrompt.kind === 'crafting') {
      setActiveModal('crafting');
    } else if (activePrompt.kind === 'shop') {
      setActiveModal('shop');
    } else if (activePrompt.kind === 'inn') {
      setActiveModal('inn');
    } else if (activePrompt.kind === 'codex') {
      setActiveModal('codex');
    } else if (activePrompt.kind === 'fishing') {
      openFishingPier(currentZone);
    } else if (activePrompt.kind === 'farm_plot' && activePrompt.plotId) {
      openFarmPlot(activePrompt.plotId);
    } else if (activePrompt.kind === 'ancient_tree') {
      setActiveModal('ancient_tree');
    } else if (activePrompt.kind === 'chest' && activePrompt.chestId) {
      if (activePrompt.chestId === 'forest_secret_chest') {
        openChest(activePrompt.chestId, 45, 2, makeItem('whisper_blossom', 1));
      } else {
        openChest(activePrompt.chestId, 75, 4, makeItem('prism_shard', 1));
      }
    } else if (activePrompt.kind === 'resource') {
      mobileControlRef.interactQueued = true;
    }
  };

  const mapToSvg = (wx: number, wz: number) => {
    const scale = 44 / minimapSpan;
    return {
      cx: 56 + wx * scale,
      cy: 56 + wz * scale,
    };
  };
  const playerSvg = mapToSvg(playerHudPos.x, playerHudPos.z);
  const questSvg =
    questObj && questObj.zone === currentZone ? mapToSvg(questObj.x, questObj.z) : null;

  const renderSkillIcon = (id: SkillId, size = 'h-4 w-4') => {
    if (id === 'fireball') return <Flame className={`${size} text-[#ff8b4d]`} />;
    if (id === 'water_shield') return <Droplets className={`${size} text-[#62dcff]`} />;
    if (id === 'chain_lightning') return <Zap className={`${size} text-[#ffe666]`} />;
    if (id === 'crystal_quake') return <Mountain className={`${size} text-[#f4b942]`} />;
    return <Wind className={`${size} text-[#88f2bd]`} />;
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* 3D World-Projected Enemy HP Bars & Floating Damage Numbers */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {projectedEnemies.map((en) => {
          const pct = Math.max(0, Math.min(100, (en.hp / en.maxHp) * 100));
          const prime = en.elementPrime ? ELEMENT_BADGE[en.elementPrime] : null;
          return (
            <div
              key={en.id}
              style={{
                left: `${en.screenX}px`,
                top: `${en.screenY}px`,
                transform: 'translate(-50%, -100%)',
              }}
              className="absolute flex flex-col items-center gap-0.5"
            >
              <div className="flex items-center gap-1 rounded bg-[#14221a]/88 px-1.5 py-0.5 text-[10px] font-semibold text-[#fbf4e4] shadow">
                <span>{en.name}</span>
                {prime && prime.label && (
                  <span className={`rounded px-1 text-[9px] font-bold ${prime.color}`}>
                    {prime.label}
                  </span>
                )}
              </div>
              <div className="h-1.5 w-16 overflow-hidden rounded-full border border-black/50 bg-[#1a1414]">
                <div
                  className="h-full bg-[#e85d5d] transition-all duration-100"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}

        {damageNumbers.map((dn) => {
          const progress = Math.min(1, dn.age / dn.duration);
          const opacity = progress > 0.65 ? Math.max(0, (1 - progress) * 2.8) : 1;
          const colorCls =
            dn.element === 'combo'
              ? 'text-[#ffe066] text-base sm:text-lg font-extrabold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]'
              : dn.isHeal
              ? 'text-[#7ef5a8] text-sm font-bold'
              : dn.element === 'fire'
              ? 'text-[#ff8a47] font-bold'
              : dn.element === 'water'
              ? 'text-[#6ce2ff] font-bold'
              : dn.element === 'wind'
              ? 'text-[#8cf5c6] font-bold'
              : dn.element === 'lightning'
              ? 'text-[#ffe869] font-bold'
              : dn.element === 'earth'
              ? 'text-[#f5c26b] font-bold'
              : String(dn.amount).startsWith('-')
              ? 'text-[#ff6b6b] font-bold'
              : dn.isCrit
              ? 'text-[#ffd75e] text-base font-extrabold'
              : 'text-[#fbf4e4] text-sm font-bold';

          const scale = dn.age < 0.14 ? 0.85 + (dn.age / 0.14) * 0.35 : dn.isCrit ? 1.15 : 1;

          return (
            <div
              key={dn.id}
              style={{
                left: `${dn.screenX}px`,
                top: `${dn.screenY}px`,
                opacity,
                transform: `translate(-50%, -50%) scale(${scale.toFixed(2)})`,
              }}
              className={`damage-pop absolute font-mono-num whitespace-nowrap drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)] ${colorCls}`}
            >
              {dn.amount}
              {dn.isCrit && dn.element !== 'combo' ? '!' : ''}
            </div>
          );
        })}
      </div>

      {/* Top Row: Left Status + Quest Tracker | Center Boss / Target HP | Right Minimap & Controls */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left Character + Quest Tracker */}
        <div className="flex flex-col gap-2 pointer-events-auto">
          <div className="rounded-2xl border border-[#f5e6c4]/25 bg-[#1b2c23]/92 px-3 py-2 sm:px-4 sm:py-3 shadow-lg min-w-[168px] max-w-[205px] sm:min-w-[220px] sm:max-w-[265px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-display text-sm sm:text-lg font-bold text-[#fbf4e4] truncate">
                {activeProfile.characterName}
              </span>
              <span className="font-mono-num text-[11px] sm:text-xs font-semibold text-[#e3b963] whitespace-nowrap">
                Cấp {activeProfile.characterLevel}
              </span>
            </div>

            {/* HP, MP & XP Bars */}
            <div className="mt-1.5 space-y-1">
              <div>
                <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#dce5dc]">
                  <span>HP</span>
                  <span className="font-mono-num">
                    {Math.round(activeProfile.characterStats.hp)}/{effStats.maxHp}
                  </span>
                </div>
                <div className="mt-0.5 h-1.5 sm:h-2 w-full overflow-hidden rounded-full bg-[#111d16]">
                  <div
                    className="h-full rounded-full bg-[#59c487] transition-all duration-150"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#c7e6f5]">
                  <span>MP</span>
                  <span data-testid="hud-mp-value" className="font-mono-num">
                    {Math.round(activeProfile.characterStats.mp)}/{effStats.maxMp}{' '}
                    <span className="text-[#7ee6ff]">(+{mpRegenPerSec.toFixed(1)}/s)</span>
                  </span>
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-[#111d16]">
                  <div
                    className="h-full rounded-full bg-[#4cc3f0] transition-all duration-150"
                    style={{ width: `${mpPct}%` }}
                  />
                </div>
              </div>

              <div className="h-1 w-full overflow-hidden rounded-full bg-[#111d16]">
                <div
                  className="h-full rounded-full bg-[#e3b963] transition-all duration-200"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>

            {waterShieldRemaining > 0 && (
              <div className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-[#6ee0ff]">
                <Shield className="h-3.5 w-3.5" />
                <span>Khiên Nước ({waterShieldRemaining.toFixed(1)}s)</span>
              </div>
            )}

            {crystalShieldHp > 0 && (
              <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#f7d87c]">
                <Shield className="h-3.5 w-3.5" />
                <span>Khiên Pha Lê ({Math.round(crystalShieldHp)} HP)</span>
              </div>
            )}

            {spawnInvulnRemaining > 0 && (
              <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#ffe18c]">
                <Shield className="h-3.5 w-3.5" />
                <span>Hộ Thể ({spawnInvulnRemaining.toFixed(1)}s)</span>
              </div>
            )}

            {activeProfile.companionUnlocked && activeProfile.companionActive && (
              <div className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-[#9bf0bc]">
                <Sparkles className="h-3 w-3" />
                <span>Tinh Linh Lá (+1.5 MP/s)</span>
              </div>
            )}

            {effStats.activeBuffs.map((buff) => (
              <div key={buff.id} className="mt-1 text-[10px] font-semibold text-[#9bf0bc]">
                Buff: {buff.name}
              </div>
            ))}

            <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-[#e8d5ab]">
              <span className="font-mono-num">{activeProfile.currency.gold} Vàng</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-[#7ce6d8]">
                {activeProfile.currency.manaShards} Mảnh
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] sm:text-[11px] text-[#b9cdbe]">
              <span className="font-semibold text-[#d7eadc] truncate">{zoneMeta.name}</span>
              <span aria-hidden="true">·</span>
              <span className={isStarlightNight ? 'font-semibold text-[#9be7ff] whitespace-nowrap' : 'whitespace-nowrap'}>
                {currentZone === 'cave' ? 'Hang Động' : formatTimePhase(timeOfDay)}
              </span>
            </div>
          </div>

          {/* Collapsible Quest Tracker */}
          {activeQuest && (
            <div className="hidden sm:block rounded-2xl border border-[#f5e6c4]/20 bg-[#18271f]/90 px-3.5 py-2.5 shadow-md max-w-[265px]">
              <button
                type="button"
                onClick={() => setQuestExpanded((v) => !v)}
                className="flex w-full items-center justify-between gap-2 text-xs font-bold text-[#e3b963]"
              >
                <span className="flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5" />
                  <span>Nhiệm Vụ Hiện Tại</span>
                </span>
                {questExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {questExpanded && (
                <div className="mt-1.5 space-y-1.5">
                  <div className="text-xs font-semibold text-[#fbf4e4]">{activeQuest.title}</div>
                  <p className="text-[11px] leading-snug text-[#b9cdbe]">{activeQuest.description}</p>
                  {activeQuestSubCounters.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {activeQuestSubCounters.map((sc) => (
                        <span
                          key={sc.label}
                          className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-semibold ${
                            sc.done
                              ? 'bg-[#254d38] text-[#9bf0bc]'
                              : 'bg-[#121f18] text-[#dce5dc]'
                          }`}
                        >
                          {sc.label}: {sc.current}/{sc.target}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num text-[#8ad1ad]">
                    <span>
                      Tiến độ: {activeQuest.progress}/{activeQuest.target}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        data-testid="toggle-quest-guide"
                        onClick={() => {
                          soundEngine.playUiClick();
                          toggleQuestGuide();
                        }}
                        className={`rounded border px-1.5 py-0.5 font-sans text-[10px] font-semibold transition-colors ${
                          questGuideEnabled
                            ? 'border-[#ffd43b]/55 bg-[#2e3a24] text-[#ffe985]'
                            : 'border-[#f5e6c4]/20 bg-[#14221a] text-[#9ab0a1]'
                        }`}
                      >
                        Dẫn đường: {questGuideEnabled ? 'Bật' : 'Tắt'}
                      </button>
                      {activeQuest.completed && !activeQuest.claimed && (
                        <button
                          type="button"
                          onClick={() => claimQuest(activeQuest.id)}
                          className="rounded bg-[#e3b963] px-2 py-0.5 font-sans text-[10px] font-bold text-[#1f261e] hover:bg-[#ecc779]"
                        >
                          Nhận Thưởng
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Boss HP Bar, Selected Target HP Bar, & Banners */}
        <div className="hidden md:flex flex-col items-center gap-2 max-w-md flex-1 px-2">
          {bossHud && (
            <div
              data-testid="boss-hp-bar"
              className="w-full rounded-2xl border border-[#ff5c8a]/55 bg-[#241620]/94 px-4 py-2.5 shadow-xl"
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-[#ffd6e4]">
                  {bossHud.name} · Giai Đoạn {bossHud.bossPhase ?? 1}
                </span>
                <span className="font-mono-num text-[#ff9ebb]">
                  {Math.round(bossHud.hp)} / {bossHud.maxHp}
                </span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#140b11]">
                <div
                  className={`h-full transition-all duration-150 ${
                    bossHud.bossPhase === 2 ? 'bg-[#ff3d77]' : 'bg-[#5be8ff]'
                  }`}
                  style={{ width: `${Math.max(0, (bossHud.hp / bossHud.maxHp) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {!bossHud && targetEnemyHud && (
            <div
              data-testid="target-hp-bar"
              className="w-64 rounded-xl border border-[#f5e6c4]/25 bg-[#1b2c23]/92 px-3.5 py-2 shadow-lg"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-[#fbf4e4]">
                <span>
                  {targetEnemyHud.name} (Cấp {targetEnemyHud.level})
                </span>
                <span className="font-mono-num text-[#ff9b9b]">
                  {Math.round(targetEnemyHud.hp)}/{targetEnemyHud.maxHp}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#111d16]">
                <div
                  className="h-full bg-[#e85d5d] transition-all duration-150"
                  style={{ width: `${Math.max(0, (targetEnemyHud.hp / targetEnemyHud.maxHp) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {bossIntroText && (
            <div className="rounded-xl border border-[#ff5c8a]/65 bg-[#331624]/95 px-4 py-2 text-center text-sm font-bold tracking-wide text-[#ffe0ea] shadow-xl">
              {bossIntroText}
            </div>
          )}

          {levelUpBanner && (
            <div className="rounded-xl border border-[#e3b963]/70 bg-[#2a3b22]/95 px-4 py-2 text-center text-sm font-bold text-[#ffe699] shadow-xl">
              THĂNG CẤP! Cấp {levelUpBanner.level} · +1 Điểm Kỹ Năng
            </div>
          )}
        </div>

        {/* Top-Right Utility Buttons + Live Minimap */}
        <div className="flex flex-col items-end gap-2 pointer-events-auto shrink-0">
          <div className="flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              aria-label="Mở Sổ Tay Elysia"
              data-testid="hud-codex-btn"
              title="Thư Viện Sổ Tay Elysia"
              onClick={() => {
                soundEngine.playUiClick();
                setActiveModal('codex');
              }}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-[#f5e6c4]/25 bg-[#1b2c23]/92 text-[#fbf4e4] hover:bg-[#274033] transition-colors"
            >
              <BookOpen className="h-4 w-4 text-[#7ce6d8]" />
            </button>

            <button
              type="button"
              aria-label="Mở Hành Trang"
              title="Hành Trang & Nhiệm Vụ (I)"
              onClick={() => {
                soundEngine.playUiClick();
                setActiveModal('inventory');
              }}
              className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-[#f5e6c4]/25 bg-[#1b2c23]/92 text-[#fbf4e4] hover:bg-[#274033] transition-colors"
            >
              <Backpack className="h-4 w-4 text-[#e3b963]" />
              {(readyClaimCount > 0 || activeProfile.skillPoints > 0) && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e3b963] px-1 text-[10px] font-bold text-[#1f261e]">
                  {readyClaimCount + activeProfile.skillPoints}
                </span>
              )}
            </button>

            <button
              type="button"
              aria-label="Lưu Tiến Trình"
              title="Lưu Tiến Trình"
              onClick={() => {
                soundEngine.unlock();
                void manualSave();
              }}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-[#f5e6c4]/25 bg-[#1b2c23]/92 text-[#fbf4e4] hover:bg-[#274033] transition-colors"
            >
              <Save className="h-4 w-4 text-[#7ee8a6]" />
            </button>

            <button
              type="button"
              aria-label={uiSettings.muted ? 'Bật Âm Thanh' : 'Tắt Âm Thanh'}
              title="Tắt/Bật Tiếng (M)"
              onClick={() => {
                soundEngine.unlock();
                toggleMute();
              }}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-[#f5e6c4]/25 bg-[#1b2c23]/92 text-[#fbf4e4] hover:bg-[#274033] transition-colors"
            >
              {uiSettings.muted ? (
                <VolumeX className="h-4 w-4 text-[#f29182]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#7ce6d8]" />
              )}
            </button>

            <button
              type="button"
              aria-label="Tạm Dừng và Cài Đặt"
              title="Tạm Dừng / Cài Đặt (Esc)"
              onClick={() => {
                soundEngine.playUiClick();
                togglePause();
              }}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-[#f5e6c4]/25 bg-[#1b2c23]/92 text-[#fbf4e4] hover:bg-[#274033] transition-colors"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {/* Minimap & Legend */}
          <div
            aria-label="Bản Đồ Khu Vực"
            data-testid="minimap-panel"
            data-zone={currentZone}
            data-player-x={playerHudPos.x.toFixed(1)}
            data-player-z={playerHudPos.z.toFixed(1)}
            className="hidden sm:flex flex-col items-center gap-1 rounded-2xl border border-[#f5e6c4]/30 bg-[#17261e]/92 p-1.5 shadow-lg"
          >
            <svg viewBox="0 0 112 112" className="h-24 w-24">
              <defs>
                <clipPath id="minimap-clip">
                  <circle cx="56" cy="56" r="48" />
                </clipPath>
              </defs>
              <circle
                cx="56"
                cy="56"
                r="48"
                fill={currentZone === 'cave' ? '#1e2c3d' : '#254231'}
                stroke="#d6be8a"
                strokeOpacity="0.35"
                strokeWidth="1.5"
              />
              <g clipPath="url(#minimap-clip)">
                {currentZone === 'haven' && (
                  <circle cx="56" cy="56" r="3.4" fill="#38bdf8" stroke="#0c2633" strokeWidth="0.8">
                    <title>Đài Phun Nước Hồi Máu</title>
                  </circle>
                )}
                {minimapLandmarks.map((lm) => {
                  const pt = mapToSvg(lm.x, lm.z);
                  return (
                    <circle
                      key={lm.id}
                      cx={pt.cx}
                      cy={pt.cy}
                      r={lm.kind === 'boss' ? 4.2 : lm.kind === 'portal' ? 3.5 : 2.8}
                      fill={lm.color}
                    >
                      <title>{lm.label}</title>
                    </circle>
                  );
                })}
                {minimapEnemies.map((en) => {
                  const pt = mapToSvg(en.x, en.z);
                  return (
                    <circle
                      key={en.id}
                      cx={pt.cx}
                      cy={pt.cy}
                      r={en.isBoss ? 4.2 : 2.5}
                      fill={en.isBoss ? '#ff3d77' : '#ef4444'}
                    >
                      <title>{en.isBoss ? 'Boss' : 'Quái vật'}</title>
                    </circle>
                  );
                })}
                {questSvg && (
                  <g>
                    <circle
                      cx={questSvg.cx}
                      cy={questSvg.cy}
                      r="7"
                      fill="none"
                      stroke="#ffd43b"
                      strokeWidth="1.4"
                      strokeOpacity="0.85"
                    >
                      <animate
                        attributeName="r"
                        values="4;8;4"
                        dur="1.6s"
                        repeatCount="indefinite"
                      />
                      <animate
                        attributeName="stroke-opacity"
                        values="0.95;0.2;0.95"
                        dur="1.6s"
                        repeatCount="indefinite"
                      />
                      <title>{questObj?.label ?? 'Mục tiêu nhiệm vụ'}</title>
                    </circle>
                    <circle cx={questSvg.cx} cy={questSvg.cy} r="3.1" fill="#ffd43b">
                      <title>{questObj?.label ?? 'Mục tiêu nhiệm vụ'}</title>
                    </circle>
                  </g>
                )}
                <g
                  transform={`translate(${playerSvg.cx}, ${playerSvg.cy}) rotate(${
                    (-playerHudPos.yaw * 180) / Math.PI + 180
                  })`}
                >
                  <polygon
                    points="0,-5.5 4,4.5 0,2.5 -4,4.5"
                    fill="#fff8e1"
                    stroke="#18261e"
                    strokeWidth="1"
                  />
                </g>
              </g>
            </svg>
            <div
              data-testid="minimap-legend"
              className="grid grid-cols-2 gap-x-2.5 gap-y-0.5 px-1 pb-0.5 text-[9px] font-medium text-[#cde0d1]"
            >
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#8ce99a]" />
                <span>NPC</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#ffd43b]" />
                <span>Quest</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#ef4444]" />
                <span>Quái</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#38bdf8]" />
                <span>Hồi</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Boss / Target HP Bar */}
      {isTouchViewport && bossHud && (
        <div className="mx-auto w-full max-w-xs rounded-xl border border-[#ff5c8a]/55 bg-[#241620]/94 px-3 py-1.5 shadow-lg">
          <div className="flex justify-between text-[11px] font-bold text-[#ffd6e4]">
            <span>{bossHud.name} (GĐ {bossHud.bossPhase ?? 1})</span>
            <span className="font-mono-num">{Math.round(bossHud.hp)}/{bossHud.maxHp}</span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#140b11]">
            <div
              className="h-full bg-[#ff4d88]"
              style={{ width: `${Math.max(0, (bossHud.hp / bossHud.maxHp) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {isTouchViewport && !bossHud && targetEnemyHud && (
        <div className="mx-auto w-56 rounded-xl border border-[#f5e6c4]/25 bg-[#1b2c23]/92 px-3 py-1.5 shadow-lg">
          <div className="flex justify-between text-[11px] font-semibold text-[#fbf4e4]">
            <span className="truncate">{targetEnemyHud.name}</span>
            <span className="font-mono-num text-[#ff9b9b]">
              {Math.round(targetEnemyHud.hp)}/{targetEnemyHud.maxHp}
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#111d16]">
            <div
              className="h-full bg-[#e85d5d] transition-all duration-150"
              style={{ width: `${Math.max(0, (targetEnemyHud.hp / targetEnemyHud.maxHp) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* 2-Second Defeat Countdown Overlay */}
      {defeatCountdown !== null && (
        <div
          data-testid="defeat-countdown-banner"
          className="mx-auto rounded-2xl border border-[#ff7a7a]/60 bg-[#2b1518]/95 px-5 py-3 text-center shadow-2xl"
        >
          <div className="font-display text-base sm:text-lg font-bold text-[#ffd2d2]">
            {activeProfile.characterName} Đã Kiệt Sức
          </div>
          <div className="mt-0.5 text-xs text-[#f5b7b7]">
            Đang đưa về Đài Phun Nước Làng Thiên Đường ({defeatCountdown.toFixed(1)}s)
          </div>
        </div>
      )}

      {/* Bottom Area: Gather Progress, Interact Prompt, Combat Skill Bar & Mobile Controls */}
      <div className="flex flex-col items-center gap-2.5">
        {gatherState && (
          <div className="w-60 rounded-xl border border-[#62c48c]/55 bg-[#1b2c23]/95 px-3.5 py-2 shadow-xl">
            <div className="flex justify-between text-xs font-semibold text-[#fbf4e4]">
              <span>Đang thu thập {gatherState.label}...</span>
              <span className="font-mono-num">{Math.round(gatherState.progress * 100)}%</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#111d16]">
              <div
                className="h-full bg-[#62c48c] transition-all duration-75"
                style={{ width: `${gatherState.progress * 100}%` }}
              />
            </div>
          </div>
        )}

        {activePrompt && !activeDialogue && !gatherState && (
          <button
            type="button"
            data-testid="interact-prompt-btn"
            onClick={handlePromptClick}
            className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-[#f5e6c4]/45 bg-[#1b2c23]/92 px-4 py-2 text-xs sm:text-sm font-semibold text-[#fbf4e4] shadow-xl hover:bg-[#274033] active:scale-[0.98] transition-transform"
          >
            <span className="flex h-6 min-w-6 items-center justify-center rounded-md bg-[#e3b963] px-1.5 font-mono-num text-xs font-bold text-[#1f261e]">
              E
            </span>
            <span>{activePrompt.actionText}</span>
          </button>
        )}

        {/* Mobile Touch Controls (>= 48x48px touch targets) */}
        {isTouchViewport && !activeDialogue && (
          <div className="flex w-full items-end justify-between gap-2 pb-1">
            <VirtualJoystick />

            <div className="flex flex-col items-end gap-2 pointer-events-auto">
              {/* Row 1: Sprint + Elemental Skills 1, 2, 3 */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Chạy nhanh"
                  onPointerDown={() => {
                    mobileControlRef.sprint = true;
                    setSprintHeld(true);
                  }}
                  onPointerUp={() => {
                    mobileControlRef.sprint = false;
                    setSprintHeld(false);
                  }}
                  onPointerCancel={() => {
                    mobileControlRef.sprint = false;
                    setSprintHeld(false);
                  }}
                  className={`flex h-12 w-12 items-center justify-center rounded-full border text-[11px] font-bold shadow-lg ${
                    sprintHeld
                      ? 'border-[#f7e7ba] bg-[#e3b963] text-[#1f261e]'
                      : 'border-[#f5e6c4]/35 bg-[#1b2c23]/88 text-[#fbf4e4]'
                  }`}
                >
                  Chạy
                </button>

                {equippedSkills.map((sk) => {
                  const def = SKILL_DEFINITIONS[sk];
                  const cd = skillCooldowns[sk] ?? 0;
                  const cdRatio = Math.max(0, Math.min(1, cd / def.cooldown));
                  const dashOffset = RING_CIRCUMFERENCE * (1 - cdRatio);
                  return (
                    <button
                      key={sk}
                      type="button"
                      aria-label={def.name}
                      onClick={() => {
                        soundEngine.unlock();
                        mobileControlRef.skillQueued = sk;
                      }}
                      className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border border-[#f5e6c4]/40 bg-[#1b2c23]/90 shadow-md active:scale-95"
                    >
                      {cd > 0 && (
                        <svg
                          viewBox="0 0 36 36"
                          className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                        >
                          <circle
                            cx="18"
                            cy="18"
                            r="16"
                            fill="rgba(0,0,0,0.45)"
                            stroke="#e3b963"
                            strokeWidth="2.8"
                            strokeDasharray={RING_CIRCUMFERENCE}
                            strokeDashoffset={dashOffset}
                            strokeLinecap="round"
                          />
                        </svg>
                      )}
                      {renderSkillIcon(sk, 'h-5 w-5 relative')}
                    </button>
                  );
                })}
              </div>

              {/* Row 2: Jump, Dodge, Attack, Interact */}
              <div className="flex items-end gap-1.5">
                <button
                  type="button"
                  aria-label="Nhảy"
                  onClick={() => {
                    soundEngine.unlock();
                    mobileControlRef.jumpQueued = true;
                  }}
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-[#f5e6c4]/35 bg-[#1b2c23]/88 text-[11px] font-bold text-[#fbf4e4] shadow-lg active:scale-95"
                >
                  Nhảy
                </button>

                <button
                  type="button"
                  aria-label="Né đòn"
                  onClick={() => {
                    soundEngine.unlock();
                    mobileControlRef.dodgeQueued = true;
                  }}
                  className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-[#7ce6d8]/65 bg-[#1b2c23]/92 text-[11px] font-bold text-[#fbf4e4] shadow-lg active:scale-95"
                >
                  {dodgeCooldownRatio > 0 && (
                    <div
                      className="absolute inset-x-0 bottom-0 bg-[#7ce6d8]/30"
                      style={{ height: `${dodgeCooldownRatio * 100}%` }}
                    />
                  )}
                  <span className="relative">Né</span>
                </button>

                <button
                  type="button"
                  aria-label="Tấn Công"
                  onClick={() => {
                    soundEngine.unlock();
                    mobileControlRef.attackQueued = true;
                  }}
                  className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#ff9b70] bg-[#a33b2e] text-white shadow-lg active:scale-95"
                >
                  <Swords className="h-6 w-6" />
                </button>

                <button
                  type="button"
                  aria-label="Tương Tác"
                  disabled={!activePrompt}
                  onClick={() => {
                    soundEngine.unlock();
                    if (activePrompt) handlePromptClick();
                    else mobileControlRef.interactQueued = true;
                  }}
                  className={`flex h-12 w-12 items-center justify-center rounded-full border-2 text-[11px] font-bold shadow-lg active:scale-95 ${
                    activePrompt
                      ? 'border-[#f7e7ba] bg-[#e3b963] text-[#1f261e]'
                      : 'border-[#f5e6c4]/25 bg-[#1b2c23]/75 text-[#8ea394]'
                  }`}
                >
                  Dùng
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Desktop Combat & Elemental Skill Bar */}
        {!isTouchViewport && !activeDialogue && (
          <div className="pointer-events-auto flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-2 rounded-2xl border border-[#f5e6c4]/25 bg-[#1b2c23]/92 px-3 py-2 shadow-xl">
              <button
                type="button"
                data-testid="skill-attack-btn"
                onClick={() => {
                  soundEngine.unlock();
                  mobileControlRef.attackQueued = true;
                }}
                className="flex items-center gap-1.5 rounded-xl border border-[#ff9b70]/45 bg-[#3b221e] px-3 py-1.5 text-xs font-bold text-[#ffe2d6] hover:bg-[#4e2d28]"
              >
                <Swords className="h-4 w-4 text-[#ff9b70]" />
                <span>Đánh</span>
                <kbd className="rounded bg-black/35 px-1 font-mono-num text-[10px]">J</kbd>
              </button>

              {equippedSkills.map((sk, idx) => {
                const def = SKILL_DEFINITIONS[sk];
                const cd = skillCooldowns[sk] ?? 0;
                const cdRatio = Math.max(0, Math.min(1, cd / def.cooldown));
                const dashOffset = RING_CIRCUMFERENCE * (1 - cdRatio);
                return (
                  <button
                    key={`${sk}-${idx}`}
                    type="button"
                    data-testid={`skill-${sk}-btn`}
                    title={`${def.name} (${def.manaCost} MP)`}
                    onClick={() => {
                      soundEngine.unlock();
                      mobileControlRef.skillQueued = sk;
                    }}
                    className="relative flex items-center gap-1.5 overflow-hidden rounded-xl border border-[#f5e6c4]/25 bg-[#23372b] px-2.5 py-1.5 text-xs font-semibold text-[#fbf4e4] hover:bg-[#2f4b3b]"
                  >
                    <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-[#15231b]">
                      {cd > 0 && (
                        <svg
                          viewBox="0 0 36 36"
                          className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                        >
                          <circle
                            cx="18"
                            cy="18"
                            r="16"
                            fill="rgba(0,0,0,0.45)"
                            stroke="#e3b963"
                            strokeWidth="3.2"
                            strokeDasharray={RING_CIRCUMFERENCE}
                            strokeDashoffset={dashOffset}
                            strokeLinecap="round"
                          />
                        </svg>
                      )}
                      {renderSkillIcon(sk, 'h-3.5 w-3.5 relative')}
                    </span>
                    <span>{cd > 0 ? `${cd.toFixed(1)}s` : def.name}</span>
                    <kbd className="rounded bg-black/35 px-1 font-mono-num text-[10px]">
                      {idx + 1}
                    </kbd>
                  </button>
                );
              })}

              <button
                type="button"
                data-testid="auto-combat-toggle"
                onClick={toggleAutoAttack}
                className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  autoAttackEnabled
                    ? 'border-[#62c48c] bg-[#2a4a37] text-[#a3f5c0]'
                    : 'border-[#f5e6c4]/20 bg-[#17261e] text-[#9cb3a3] hover:text-[#fbf4e4]'
                }`}
              >
                Tự Đánh: {autoAttackEnabled ? 'Bật' : 'Tắt'}
              </button>

              {autoAttackEnabled && autoCombatStatus && (
                <span
                  data-testid="auto-combat-status"
                  className="rounded-lg border border-[#62c48c]/45 bg-[#15291f] px-2 py-1 text-[11px] font-semibold text-[#9bf0bc] whitespace-nowrap"
                >
                  {autoCombatStatus}
                </span>
              )}
            </div>

            {uiSettings.showControlsHint && (
              <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 rounded-xl border border-[#f5e6c4]/20 bg-[#16241d]/85 px-3.5 py-1 text-[11px] text-[#dce5dc] shadow">
                <span>WASD Di chuyển</span>
                <span aria-hidden="true">·</span>
                <span>Z/C hoặc Chuột phải Xoay camera (R Đặt lại)</span>
                <span aria-hidden="true">·</span>
                <span>F Nhảy</span>
                <span aria-hidden="true">·</span>
                <span>E Tương tác</span>
                <span aria-hidden="true">·</span>
                <span>J Đánh</span>
                <span aria-hidden="true">·</span>
                <span>Space Né{dodgeCooldownRatio > 0 ? ' (Hồi)' : ''}</span>
                <span aria-hidden="true">·</span>
                <span>1-3 Kỹ năng</span>
                <span aria-hidden="true">·</span>
                <span>I Hành trang</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
