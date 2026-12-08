import { Droplets, Sprout, Sun, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { CROP_DEFINITIONS, createInitialFarmPlots } from '../game/crafting';
import { ITEM_CATALOG } from '../game/items';
import { useGameStore } from '../state/useGameStore';

export function FarmPlotModal() {
  const {
    activeModal,
    activeProfile,
    activeFarmPlotId,
    openFarmPlot,
    setActiveModal,
    setScreenState,
    plantSeedInPlot,
    harvestPlayerPlot,
  } = useGameStore();

  if (activeModal !== 'farm' || !activeProfile) return null;

  const plots = activeProfile.worldProgress.farmPlots ?? createInitialFarmPlots();
  const currentPlot = plots.find((p) => p.id === activeFarmPlotId) ?? plots[0];

  const closeFarm = () => {
    soundEngine.playUiClick();
    setActiveModal('none');
    setScreenState('playing');
  };

  const ownedSeeds = activeProfile.inventory.filter((item) => ITEM_CATALOG[item.id]?.isSeed);
  const cropDef = currentPlot.seedId ? CROP_DEFINITIONS[currentPlot.seedId] : undefined;
  const pct = Math.min(100, Math.round(currentPlot.progress * 100));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c140f]/78 p-3 sm:p-4">
      <div
        role="dialog"
        aria-label="Vườn Trồng Trọt Của Mira"
        data-testid="farm-modal"
        className="w-full max-w-xl rounded-2xl border border-[#f5e6c4]/30 bg-[#1b2c23] p-4 sm:p-6 shadow-2xl max-h-[88dvh] overflow-y-auto cozy-scroll"
      >
        <div className="flex items-center justify-between border-b border-[#f5e6c4]/15 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#273e31] text-[#7ee8a6]">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fbf4e4]">
                Vườn Thảo Dược Của Mira
              </h2>
              <p className="text-xs text-[#b9cdbe]">
                Gieo hạt giống và dùng kỹ năng [2] Khiên Nước gần vườn để tưới nhanh!
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng Vườn"
            onClick={closeFarm}
            className="rounded-lg p-2 text-[#b9cdbe] hover:bg-[#274033] hover:text-[#fbf4e4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Plot selector */}
        <div className="mt-3.5 grid grid-cols-2 gap-2 rounded-xl bg-[#132018] p-1">
          {plots.map((plot) => (
            <button
              key={plot.id}
              type="button"
              onClick={() => openFarmPlot(plot.id)}
              className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
                plot.id === currentPlot.id
                  ? 'border-[#ffe8ad] bg-[#e3b963] text-[#1f261e]'
                  : 'border-transparent text-[#cde0d1] hover:bg-[#22372b]'
              }`}
            >
              {plot.label}
              {plot.stage === 'ripe' ? ' (Chín!)' : ''}
            </button>
          ))}
        </div>

        {/* Current Plot Details */}
        <div className="mt-4 rounded-xl border border-[#f5e6c4]/15 bg-[#15231b] p-4">
          {currentPlot.stage === 'empty' ? (
            <div>
              <h3 className="text-sm font-bold text-[#fbf4e4]">Luống Đất Trống — Chọn Hạt Để Gieo</h3>
              <p className="mt-1 text-xs text-[#b9cdbe]">
                Hạt giống có thể mua ở Sạp Finn hoặc nhặt từ Tinh Linh Rừng.
              </p>

              {ownedSeeds.length === 0 ? (
                <div className="mt-3 rounded-lg border border-[#f5e6c4]/15 bg-[#101913] p-3 text-xs text-[#d8c499]">
                  Bạn chưa có hạt giống nào trong túi đồ. Hãy ghé Sạp Hàng của Finn ở Làng Thiên Đường!
                </div>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {ownedSeeds.map((seed) => {
                    const def = CROP_DEFINITIONS[seed.id];
                    if (!def) return null;
                    return (
                      <div
                        key={seed.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#f5e6c4]/15 bg-[#111c16] p-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#fbf4e4]">
                            {seed.name}{' '}
                            <span className="font-mono-num text-xs text-[#e3b963]">
                              x{seed.quantity}
                            </span>
                          </div>
                          <div className="text-xs text-[#9ac2ab]">
                            Thu hoạch: {def.cropName} x{def.yieldQty} · Thời gian: {def.growthSeconds}s
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`plant-${seed.id}`}
                          onClick={() => plantSeedInPlot(currentPlot.id, seed.id)}
                          className="rounded-lg bg-[#62c48c] px-3.5 py-2 text-xs font-bold text-[#14221a] hover:bg-[#76d39d]"
                        >
                          Gieo Hạt
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#fbf4e4]">
                    {cropDef?.cropName ?? 'Cây Trồng'}
                  </h3>
                  <p className="text-xs text-[#b9cdbe]">
                    Trạng thái:{' '}
                    <span className="font-semibold text-[#9bf0bc]">
                      {currentPlot.stage === 'ripe'
                        ? 'Đã chín rộ — Sẵn sàng thu hoạch!'
                        : currentPlot.stage === 'growing'
                        ? 'Đang vươn chồi mạnh mẽ'
                        : 'Mầm non mới nhú'}
                    </span>
                  </p>
                </div>
                <span className="font-mono-num text-sm font-bold text-[#e3b963]">{pct}%</span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0e1712]">
                <div
                  className={`h-full transition-all duration-200 ${
                    currentPlot.stage === 'ripe' ? 'bg-[#e3b963]' : 'bg-[#62c48c]'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex items-center gap-2 text-xs">
                {currentPlot.watered ? (
                  <span className="flex items-center gap-1.5 text-[#6ee0ff] font-semibold">
                    <Droplets className="h-4 w-4" />
                    Đã tưới nước · Tốc độ phát triển x2.2
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-[#d8c499]">
                    <Sun className="h-4 w-4 text-[#e3b963]" />
                    Chưa tưới · Dùng kỹ năng [2] Khiên Nước cạnh vườn để tưới!
                  </span>
                )}
              </div>

              {currentPlot.stage === 'ripe' && (
                <button
                  type="button"
                  data-testid="harvest-plot-btn"
                  onClick={() => harvestPlayerPlot(currentPlot.id)}
                  className="w-full rounded-xl bg-[#e3b963] py-2.5 text-sm font-bold text-[#1f261e] hover:bg-[#ecc779]"
                >
                  Thu Hoạch {cropDef?.cropName} x{cropDef?.yieldQty}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
