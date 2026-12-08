import { useState } from 'react';
import { Award, BookOpen, CheckCircle2, Flame, Skull, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  ACHIEVEMENT_DEFINITIONS,
  CODEX_MONSTER_INFO,
  COMBO_DEFINITIONS,
} from '../game/combatMath';
import { MONSTER_ARCHETYPES } from '../game/monsters';
import { useGameStore } from '../state/useGameStore';

type CodexTab = 'combos' | 'monsters' | 'achievements';

export function CodexModal() {
  const { activeModal, activeProfile, setActiveModal, setScreenState, claimAchievement } =
    useGameStore();
  const [tab, setTab] = useState<CodexTab>('combos');

  if (activeModal !== 'codex' || !activeProfile) return null;

  const codex = activeProfile.codex ?? {
    discoveredCombos: [],
    encounteredMonsters: [],
    claimedAchievements: [],
  };

  const closeCodex = () => {
    soundEngine.playUiClick();
    setActiveModal('none');
    setScreenState('playing');
  };

  const combosList = Object.values(COMBO_DEFINITIONS);
  const readyAchCount = ACHIEVEMENT_DEFINITIONS.filter(
    (a) => a.isUnlocked(activeProfile) && !codex.claimedAchievements.includes(a.id)
  ).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c140f]/78 p-3 sm:p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-label="Thư Viện Sổ Tay Elysia"
        data-testid="codex-modal"
        className="mx-auto my-auto flex w-full max-w-3xl flex-col rounded-2xl border border-[#f5e6c4]/30 bg-[#1b2c23] p-4 sm:p-6 shadow-2xl max-h-[88dvh]"
      >
        <div className="flex items-center justify-between border-b border-[#f5e6c4]/15 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#273e31] text-[#7ce6d8]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fbf4e4]">
                Thư Viện Sổ Tay Elysia
              </h2>
              <p className="text-xs text-[#b9cdbe]">
                Phản ứng:{' '}
                <span className="font-mono-num text-[#e3b963]">
                  {codex.discoveredCombos.length}/{combosList.length}
                </span>{' '}
                · Quái vật:{' '}
                <span className="font-mono-num text-[#7ce6d8]">
                  {codex.encounteredMonsters.length}/{CODEX_MONSTER_INFO.length}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng Sổ Tay"
            onClick={closeCodex}
            className="rounded-lg p-2 text-[#b9cdbe] hover:bg-[#274033] hover:text-[#fbf4e4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-xl bg-[#132018] p-1">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              setTab('combos');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs sm:text-sm font-semibold transition-colors ${
              tab === 'combos'
                ? 'border-[#ffe8ad] bg-[#e3b963] text-[#1f261e]'
                : 'border-transparent text-[#cde0d1] hover:bg-[#22372b]'
            }`}
          >
            <Flame className="h-4 w-4" />
            <span>Phản Ứng ({codex.discoveredCombos.length}/6)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              setTab('monsters');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs sm:text-sm font-semibold transition-colors ${
              tab === 'monsters'
                ? 'border-[#ffe8ad] bg-[#e3b963] text-[#1f261e]'
                : 'border-transparent text-[#cde0d1] hover:bg-[#22372b]'
            }`}
          >
            <Skull className="h-4 w-4" />
            <span>Quái Vật ({codex.encounteredMonsters.length}/6)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              setTab('achievements');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs sm:text-sm font-semibold transition-colors ${
              tab === 'achievements'
                ? 'border-[#ffe8ad] bg-[#e3b963] text-[#1f261e]'
                : 'border-transparent text-[#cde0d1] hover:bg-[#22372b]'
            }`}
          >
            <Award className="h-4 w-4" />
            <span>Thành Tựu{readyAchCount > 0 ? ` (+${readyAchCount})` : ''}</span>
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto cozy-scroll pr-1">
          {tab === 'combos' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {combosList.map((cb) => {
                const discovered = codex.discoveredCombos.includes(cb.id);
                return (
                  <div
                    key={cb.id}
                    className={`rounded-xl border p-3.5 ${
                      discovered
                        ? 'border-[#62c48c]/55 bg-[#182c21]'
                        : 'border-[#f5e6c4]/15 bg-[#142019]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#fbf4e4]">{cb.name}</span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          discovered
                            ? 'bg-[#2a4a37] text-[#9bf0bc]'
                            : 'bg-[#24322a] text-[#92a899]'
                        }`}
                      >
                        {discovered ? 'Đã Kích Hoạt' : 'Chưa Thử'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[#e3b963]">
                      Công thức: {cb.pairLabel}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#b9cdbe]">
                      {cb.description}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'monsters' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CODEX_MONSTER_INFO.map((info) => {
                const arch = MONSTER_ARCHETYPES[info.kind];
                const kills = activeProfile.worldProgress.monsterKills[info.kind] ?? 0;
                const seen = codex.encounteredMonsters.includes(info.kind) || kills > 0;
                return (
                  <div
                    key={info.kind}
                    className={`rounded-xl border p-3.5 ${
                      seen
                        ? 'border-[#7ce6d8]/45 bg-[#162722]'
                        : 'border-[#f5e6c4]/15 bg-[#142019]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#fbf4e4]">
                        {arch.name} (Cấp {arch.level})
                      </span>
                      <span className="font-mono-num text-xs font-semibold text-[#e3b963]">
                        Đã hạ: {kills}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-[#7ce6d8]">
                      Nơi xuất hiện: {info.habitat}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#b9cdbe]">{info.lore}</p>
                    <p className="mt-1.5 text-[11px] text-[#f7d894]">
                      Mẹo khắc chế: {info.weakness}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'achievements' && (
            <div className="space-y-2.5">
              {ACHIEVEMENT_DEFINITIONS.map((ach) => {
                const unlocked = ach.isUnlocked(activeProfile);
                const claimed = codex.claimedAchievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                      claimed
                        ? 'border-[#f5e6c4]/10 bg-[#132018] opacity-75'
                        : unlocked
                        ? 'border-[#e3b963]/65 bg-[#23382c]'
                        : 'border-[#f5e6c4]/15 bg-[#15231b]'
                    }`}
                  >
                    <div className="flex-1 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        {claimed && <CheckCircle2 className="h-4 w-4 text-[#62c48c]" />}
                        <span className="text-sm font-bold text-[#fbf4e4]">{ach.title}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#b9cdbe]">{ach.description}</p>
                      <p className="mt-1 text-[11px] font-semibold text-[#d8c499]">
                        Thưởng: +{ach.rewardGold} Vàng · +{ach.rewardShards} Mảnh Mana
                      </p>
                    </div>

                    {claimed ? (
                      <span className="rounded-lg bg-[#1d3427] px-3 py-1.5 text-xs font-semibold text-[#8ed9aa]">
                        Đã Nhận
                      </span>
                    ) : unlocked ? (
                      <button
                        type="button"
                        data-testid={`claim-ach-${ach.id}`}
                        onClick={() => claimAchievement(ach.id)}
                        className="flex items-center gap-1.5 rounded-lg bg-[#e3b963] px-3.5 py-2 text-xs font-bold text-[#1f261e] hover:bg-[#ecc779]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Nhận Thưởng</span>
                      </button>
                    ) : (
                      <span className="rounded-lg bg-[#1a2921] px-3 py-1.5 text-xs font-semibold text-[#7f9688]">
                        Chưa Đạt
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
