import { MessageSquare, Sparkles, X } from 'lucide-react';
import { DAILY_CHALLENGES } from '../game/quests';
import { useGameStore } from '../state/useGameStore';
import { resolveDynamicNpcLines } from '../world/npcs';

export function DialogueModal() {
  const {
    activeDialogue,
    activeProfile,
    advanceDialogue,
    closeDialogue,
    claimDailyChallengeReward,
  } = useGameStore();
  if (!activeDialogue) return null;

  const lines = resolveDynamicNpcLines(activeDialogue.npcId, activeProfile);
  const line = lines[activeDialogue.lineIndex];
  if (!line) return null;

  const isLast = activeDialogue.lineIndex + 1 >= lines.length;
  const npcChallenges = activeProfile
    ? DAILY_CHALLENGES.filter((c) => c.npcId === activeDialogue.npcId)
    : [];

  return (
    <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4 pointer-events-none">
      <div
        role="dialog"
        aria-label={`Hội thoại với ${line.speaker}`}
        className="pointer-events-auto w-full max-w-2xl rounded-2xl border border-[#f5e6c4]/35 bg-[#1b2c23]/95 p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#274033] text-[#e3b963]">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#fbf4e4] leading-tight">
                {line.speaker}
              </h2>
              <p className="text-xs font-medium text-[#b9cdbe]">{line.role}</p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Đóng hội thoại"
            onClick={closeDialogue}
            className="rounded-lg p-1.5 text-[#b9cdbe] hover:bg-[#274033] hover:text-[#fbf4e4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3.5 text-sm sm:text-base leading-relaxed text-[#f2ede0]">{line.text}</p>

        {npcChallenges.length > 0 && activeProfile && (
          <div className="mt-3.5 space-y-2 border-t border-[#f5e6c4]/15 pt-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-[#e3b963]">
              Thử Thách Tuần Hoàn
            </div>
            {npcChallenges.map((ch) => {
              const prog = ch.getProgress(activeProfile);
              const ready = prog >= ch.target;
              const timesDone =
                activeProfile.worldProgress.dailyChallengeProgress?.completedCounts?.[ch.id] ?? 0;
              return (
                <div
                  key={ch.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f5e6c4]/15 bg-[#142019] px-3 py-2 text-xs"
                >
                  <div className="min-w-[180px] flex-1">
                    <div className="font-semibold text-[#fbf4e4]">
                      {ch.title}{' '}
                      <span className="font-mono-num text-[11px] text-[#7ce6d8]">
                        ({Math.min(prog, ch.target)}/{ch.target})
                      </span>
                      {timesDone > 0 && (
                        <span className="ml-1.5 text-[10px] text-[#9bf0bc]">
                          · Đã xong {timesDone} lần
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#b9cdbe]">{ch.description}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!ready}
                    data-testid={`claim-daily-${ch.id}`}
                    onClick={() => claimDailyChallengeReward(ch.id)}
                    className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                      ready
                        ? 'bg-[#62c48c] text-[#14221a] hover:bg-[#76d39d]'
                        : 'bg-[#223429] text-[#7f9688] cursor-not-allowed'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {ready ? `Nhận +${ch.rewardGold}V · +${ch.rewardShards}M` : 'Đang làm'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between">
          <span className="font-mono-num text-xs text-[#9cb3a3]">
            {activeDialogue.lineIndex + 1} / {lines.length}
          </span>

          <button
            type="button"
            onClick={advanceDialogue}
            className="rounded-xl bg-[#e3b963] px-5 py-2 text-sm font-bold text-[#1f261e] hover:bg-[#ecc779] transition-colors whitespace-nowrap"
          >
            {isLast ? 'Hoàn Tất' : 'Tiếp Theo'}
          </button>
        </div>
      </div>
    </div>
  );
}
