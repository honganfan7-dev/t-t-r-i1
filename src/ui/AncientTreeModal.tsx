import { CheckCircle2, MessageSquare, Sparkles, TreeDeciduous, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ANCIENT_TREE_MILESTONES } from '../game/crafting';
import { getItemQuantity } from '../game/items';
import { useGameStore } from '../state/useGameStore';

export function AncientTreeModal() {
  const {
    activeModal,
    activeProfile,
    setActiveModal,
    setScreenState,
    offerManaShard,
    restoreAncientTreeWithCore,
    openDialogue,
  } = useGameStore();

  if (activeModal !== 'ancient_tree' || !activeProfile) return null;

  const closeTree = () => {
    soundEngine.playUiClick();
    setActiveModal('none');
    setScreenState('playing');
  };

  const offerings = activeProfile.worldProgress.ancientTreeOfferings ?? 0;
  const currentTier = activeProfile.worldProgress.ancientTreeTier ?? 0;
  const maxRequired = ANCIENT_TREE_MILESTONES[ANCIENT_TREE_MILESTONES.length - 1].requiredTotalShards;
  const pct = Math.min(100, Math.round((offerings / maxRequired) * 100));
  const hasAncientCore = getItemQuantity(activeProfile.inventory, 'ancient_core') > 0;
  const isRestored = activeProfile.worldProgress.ancientTreeRestored;
  const shardsOwned = activeProfile.currency.manaShards;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c140f]/78 p-3 sm:p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-label="Cây Cổ Thụ Tâm Linh"
        data-testid="ancient-tree-modal"
        className="mx-auto my-auto w-full max-w-2xl rounded-2xl border border-[#f5e6c4]/30 bg-[#1b2c23] p-4 sm:p-6 shadow-2xl max-h-[88dvh] overflow-y-auto cozy-scroll"
      >
        <div className="flex items-center justify-between border-b border-[#f5e6c4]/15 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#273e31] text-[#7ce6d8]">
              <TreeDeciduous className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fbf4e4]">
                Cây Cổ Thụ Tâm Linh
              </h2>
              <p className="text-xs text-[#b9cdbe]">
                Mảnh Mana hiện có:{' '}
                <span className="font-mono-num font-bold text-[#7ce6d8]">{shardsOwned} Mảnh</span> ·
                Bậc Phước Lành: <span className="font-mono-num text-[#e3b963]">{currentTier}/3</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng Cây Cổ Thụ"
            onClick={closeTree}
            className="rounded-lg p-2 text-[#b9cdbe] hover:bg-[#274033] hover:text-[#fbf4e4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Quest 07 Ancient Core Restoration */}
        {hasAncientCore && !isRestored && (
          <div className="mt-4 rounded-xl border border-[#e3b963]/70 bg-[#2a3822] p-4">
            <h3 className="text-sm font-bold text-[#ffe699]">
              Bạn đang giữ Lõi Cổ Đại từ Boss Hộ Vệ Pha Lê!
            </h3>
            <p className="mt-1 text-xs text-[#e5e9cf]">
              Đặt Lõi Cổ Đại vào hốc sáng của Cây Cổ Thụ để đánh thức nguồn ma lực thuần khiết của đảo Elysia.
            </p>
            <button
              type="button"
              onClick={restoreAncientTreeWithCore}
              className="mt-3 w-full rounded-xl bg-[#e3b963] py-2.5 text-sm font-bold text-[#1f261e] hover:bg-[#ecc779]"
            >
              Đặt Lõi Cổ Đại & Khôi Phục Cây Cổ Thụ
            </button>
          </div>
        )}

        {isRestored && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#62c48c]/55 bg-[#1b3626] px-4 py-2.5 text-xs font-semibold text-[#9bf0bc]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Cây Cổ Thụ Tâm Linh đã được hồi sinh bằng Lõi Cổ Đại!</span>
          </div>
        )}

        {/* Mana Shard Offering Progress */}
        <div className="mt-4 rounded-xl border border-[#f5e6c4]/15 bg-[#15231b] p-4">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#fbf4e4]">Năng lượng đã cống hiến</span>
            <span className="font-mono-num text-[#7ce6d8]">
              {offerings} / {maxRequired} Mảnh Mana
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#0e1712]">
            <div
              className="h-full rounded-full bg-[#62c48c] transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={shardsOwned < 1 || offerings >= maxRequired}
              data-testid="offer-shard-1"
              onClick={() => offerManaShard(1)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold ${
                shardsOwned >= 1 && offerings < maxRequired
                  ? 'bg-[#62c48c] text-[#14221a] hover:bg-[#76d39d]'
                  : 'bg-[#23362b] text-[#7a9082] cursor-not-allowed'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Dâng 1 Mảnh Mana</span>
            </button>

            <button
              type="button"
              disabled={shardsOwned < 3 || offerings >= maxRequired}
              onClick={() => offerManaShard(3)}
              className={`rounded-lg px-4 py-2 text-xs font-bold ${
                shardsOwned >= 3 && offerings < maxRequired
                  ? 'border border-[#7ce6d8]/50 bg-[#1d3935] text-[#9ff4e8] hover:bg-[#274b46]'
                  : 'bg-[#23362b] text-[#7a9082] cursor-not-allowed'
              }`}
            >
              Dâng 3 Mảnh
            </button>
          </div>
        </div>

        {/* Milestones */}
        <div className="mt-4 space-y-2.5">
          {ANCIENT_TREE_MILESTONES.map((m) => {
            const unlocked = currentTier >= m.tier;
            return (
              <div
                key={m.tier}
                className={`rounded-xl border p-3.5 ${
                  unlocked
                    ? 'border-[#62c48c]/50 bg-[#193022]'
                    : 'border-[#f5e6c4]/15 bg-[#142019]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#fbf4e4]">
                    Bậc {m.tier}: {m.title}
                  </span>
                  <span
                    className={`font-mono-num text-xs font-semibold ${
                      unlocked ? 'text-[#7ef5a8]' : 'text-[#e3b963]'
                    }`}
                  >
                    {unlocked ? 'Đã Kích Hoạt' : `Cần ${m.requiredTotalShards} Mảnh`}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#b9cdbe]">{m.description}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setActiveModal('none');
              setScreenState('playing');
              openDialogue('ancient_tree');
            }}
            className="flex items-center gap-1.5 rounded-lg border border-[#f5e6c4]/25 bg-[#253b30] px-3.5 py-2 text-xs font-semibold text-[#fbf4e4] hover:bg-[#314e40]"
          >
            <MessageSquare className="h-3.5 w-3.5 text-[#e3b963]" />
            <span>Lắng Nghe Lời Thì Thầm Cây Cổ Thụ</span>
          </button>
        </div>
      </div>
    </div>
  );
}
