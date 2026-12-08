import { BedDouble, Moon, Sun, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { formatTimePhase, recalculateStats } from '../game/crafting';
import { useGameStore } from '../state/useGameStore';

export function InnModal() {
  const { activeModal, activeProfile, timeOfDay, setActiveModal, setScreenState, restAtInn } =
    useGameStore();

  if (activeModal !== 'inn' || !activeProfile) return null;

  const effStats = recalculateStats(activeProfile);
  const closeInn = () => {
    soundEngine.playUiClick();
    setActiveModal('none');
    setScreenState('playing');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c140f]/78 p-3 sm:p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-label={`Nhà Nghỉ Của ${activeProfile.characterName}`}
        data-testid="inn-modal"
        className="mx-auto my-auto w-full max-w-lg rounded-2xl border border-[#f5e6c4]/30 bg-[#1b2c23] p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#f5e6c4]/15 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#273e31] text-[#e3b963]">
              <BedDouble className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#fbf4e4]">
                Nhà Nghỉ Của {activeProfile.characterName}
              </h2>
              <p className="text-xs text-[#b9cdbe]">
                Thời điểm hiện tại: <strong className="text-[#e3b963]">{formatTimePhase(timeOfDay)}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng Nhà Nghỉ"
            onClick={closeInn}
            className="rounded-lg p-2 text-[#b9cdbe] hover:bg-[#274033] hover:text-[#fbf4e4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-[#f5e6c4]/15 bg-[#15231b] p-3.5 text-xs text-[#dce5dc]">
          <div className="flex items-center justify-between">
            <span>Thể lực hiện tại:</span>
            <span className="font-mono-num font-semibold text-[#9bf0bc]">
              HP {Math.round(activeProfile.characterStats.hp)}/{effStats.maxHp} · MP{' '}
              {Math.round(activeProfile.characterStats.mp)}/{effStats.maxMp}
            </span>
          </div>
          <p className="mt-1.5 leading-relaxed text-[#b9cdbe]">
            Ngả lưng trên chiếc giường ấm áp để hồi phục hoàn toàn HP & MP miễn phí, hoặc chọn thời điểm khởi hành tiếp theo.
          </p>
        </div>

        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            data-testid="inn-rest-now"
            onClick={() => restAtInn()}
            className="flex w-full items-center justify-between rounded-xl bg-[#62c48c] px-4 py-3 text-left text-sm font-bold text-[#14221a] hover:bg-[#76d39d] transition-colors"
          >
            <span className="flex items-center gap-2">
              <BedDouble className="h-4 w-4" />
              <span>Nghỉ Ngơi Ngay (Miễn Phí)</span>
            </span>
            <span className="text-xs font-semibold">Đầy HP & MP</span>
          </button>

          <button
            type="button"
            data-testid="inn-skip-morning"
            onClick={() => restAtInn('morning')}
            className="flex w-full items-center justify-between rounded-xl border border-[#e3b963]/45 bg-[#263727] px-4 py-3 text-left text-sm font-bold text-[#f7e7ba] hover:bg-[#324732] transition-colors"
          >
            <span className="flex items-center gap-2">
              <Sun className="h-4 w-4 text-[#ffd266]" />
              <span>Ngủ Đến Bình Minh</span>
            </span>
            <span className="text-xs font-normal text-[#d8c499]">Sáng sớm · Đầy HP & MP</span>
          </button>

          <button
            type="button"
            data-testid="inn-skip-night"
            onClick={() => restAtInn('night')}
            className="flex w-full items-center justify-between rounded-xl border border-[#7ce6d8]/45 bg-[#1b2d38] px-4 py-3 text-left text-sm font-bold text-[#d7f5ff] hover:bg-[#243c4a] transition-colors"
          >
            <span className="flex items-center gap-2">
              <Moon className="h-4 w-4 text-[#7ce6d8]" />
              <span>Chờ Đến Đêm Sao</span>
            </span>
            <span className="text-xs font-normal text-[#a5d7e8]">
              Mở sự kiện Rừng Đêm · Đầy HP & MP
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
