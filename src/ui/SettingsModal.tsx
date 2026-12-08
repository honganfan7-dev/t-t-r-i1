import { useRef } from 'react';
import { FolderOpen, Home, Save, ShieldCheck, Upload, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { useGameStore } from '../state/useGameStore';
import type { QualityLevel } from '../types/game';

export function SettingsModal() {
  const {
    activeModal,
    screenState,
    uiSettings,
    activeProfile,
    setActiveModal,
    updateUISettings,
    manualSave,
    backupActiveProfile,
    importProfile,
    showToast,
    returnToTitle,
    setScreenState,
  } = useGameStore();

  const importInputRef = useRef<HTMLInputElement | null>(null);

  if (activeModal !== 'settings') return null;

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      await importProfile(text);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Nhập thất bại: tệp lưu không hợp lệ.',
        'warning'
      );
    }
  };

  const closeSettings = () => {
    soundEngine.playUiClick();
    setActiveModal('none');
    if (screenState === 'paused') {
      setScreenState('playing');
    }
  };

  const qualities: { id: QualityLevel; label: string }[] = [
    { id: 'low', label: 'Thấp' },
    { id: 'medium', label: 'Trung Bình' },
    { id: 'high', label: 'Cao' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c140f]/75 p-3 sm:p-4">
      <div
        role="dialog"
        aria-label="Cài Đặt Trò Chơi"
        data-testid="settings-modal"
        className="w-full max-w-lg rounded-2xl border border-[#f5e6c4]/30 bg-[#1b2c23] p-4 sm:p-6 shadow-2xl max-h-[88dvh] overflow-y-auto cozy-scroll"
      >
        <div className="flex items-center justify-between border-b border-[#f5e6c4]/15 pb-3.5">
          <h2 className="font-display text-2xl font-bold text-[#fbf4e4]">
            {screenState === 'paused' ? 'Tạm Dừng & Cài Đặt' : 'Cài Đặt'}
          </h2>
          <button
            type="button"
            aria-label="Đóng Cài Đặt"
            onClick={closeSettings}
            className="rounded-lg p-2 text-[#b9cdbe] hover:bg-[#274033] hover:text-[#fbf4e4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <div className="flex items-center justify-between text-sm font-semibold text-[#fbf4e4]">
              <span>Chất Lượng Đồ Họa</span>
              <span className="text-xs font-normal text-[#b9cdbe]">Bóng đổ & độ phân giải</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-[#132018] p-1">
              {qualities.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    updateUISettings({ quality: q.id });
                  }}
                  className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                    uiSettings.quality === q.id
                      ? 'bg-[#e3b963] text-[#1f261e]'
                      : 'text-[#cde0d1] hover:bg-[#22372b]'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-sm font-semibold text-[#fbf4e4]">
              <span>Chất Lượng Hiệu Ứng VFX</span>
              <span className="text-xs font-normal text-[#b9cdbe]">Số lượng hạt & ánh sáng</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-[#132018] p-1">
              {qualities.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  data-testid={`vfx-quality-${q.id}`}
                  onClick={() => {
                    soundEngine.playUiClick();
                    updateUISettings({ vfxQuality: q.id });
                  }}
                  className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                    uiSettings.vfxQuality === q.id
                      ? 'bg-[#62c48c] text-[#14221a]'
                      : 'text-[#cde0d1] hover:bg-[#22372b]'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#fbf4e4]">Âm Thanh</span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  updateUISettings({ muted: !uiSettings.muted });
                }}
                className="rounded-lg border border-[#f5e6c4]/20 bg-[#253b30] px-3 py-1 text-xs font-semibold text-[#f5eedc] hover:bg-[#314e40]"
              >
                {uiSettings.muted ? 'Bật Âm Thanh' : 'Tắt Tiếng'}
              </button>
            </div>

            <label className="block">
              <div className="flex justify-between text-xs text-[#cde0d1]">
                <span>Âm Lượng Tổng</span>
                <span className="font-mono-num">{Math.round(uiSettings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={uiSettings.masterVolume}
                onChange={(e) => {
                  soundEngine.unlock();
                  updateUISettings({ masterVolume: parseFloat(e.target.value) });
                }}
                className="mt-1 w-full accent-[#e3b963]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-[#cde0d1]">
                <span>Nhạc Nền</span>
                <span className="font-mono-num">{Math.round(uiSettings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={uiSettings.musicVolume}
                onChange={(e) => {
                  soundEngine.unlock();
                  updateUISettings({ musicVolume: parseFloat(e.target.value) });
                }}
                className="mt-1 w-full accent-[#e3b963]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-[#cde0d1]">
                <span>Hiệu Ứng Chiến Đấu</span>
                <span className="font-mono-num">{Math.round(uiSettings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={uiSettings.sfxVolume}
                onChange={(e) => {
                  soundEngine.unlock();
                  updateUISettings({ sfxVolume: parseFloat(e.target.value) });
                }}
                className="mt-1 w-full accent-[#e3b963]"
              />
            </label>
          </div>

          <div className="space-y-3 border-t border-[#f5e6c4]/15 pt-4">
            <label className="block">
              <div className="flex justify-between text-xs text-[#cde0d1]">
                <span>Khoảng Cách Camera</span>
                <span className="font-mono-num">{uiSettings.cameraZoom.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.65}
                max={1.5}
                step={0.05}
                value={uiSettings.cameraZoom}
                onChange={(e) => updateUISettings({ cameraZoom: parseFloat(e.target.value) })}
                className="mt-1 w-full accent-[#62c48c]"
              />
            </label>

            <label className="flex items-center justify-between text-sm text-[#dce5dc]">
              <span>Rung Camera Khi Va Chạm</span>
              <input
                type="checkbox"
                data-testid="toggle-camera-shake"
                checked={uiSettings.cameraShake}
                onChange={(e) => updateUISettings({ cameraShake: e.target.checked })}
                className="h-4 w-4 accent-[#e3b963]"
              />
            </label>

            <label className="flex items-center justify-between text-sm text-[#dce5dc]">
              <span>Hiệu Ứng Chạm Đòn & Làm Chậm</span>
              <input
                type="checkbox"
                data-testid="toggle-screen-effects"
                checked={uiSettings.screenEffects}
                onChange={(e) => updateUISettings({ screenEffects: e.target.checked })}
                className="h-4 w-4 accent-[#e3b963]"
              />
            </label>

            <label className="flex items-center justify-between text-sm text-[#dce5dc]">
              <span>Hiện Gợi Ý Phím Tắt</span>
              <input
                type="checkbox"
                checked={uiSettings.showControlsHint}
                onChange={(e) => updateUISettings({ showControlsHint: e.target.checked })}
                className="h-4 w-4 accent-[#e3b963]"
              />
            </label>
          </div>

          <div className="border-t border-[#f5e6c4]/15 pt-4 space-y-2.5">
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            {screenState === 'paused' && activeProfile && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void manualSave()}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#62c48c] px-4 py-2.5 text-sm font-bold text-[#14221a] hover:bg-[#76d39d] whitespace-nowrap"
                >
                  <Save className="h-4 w-4" />
                  <span>Lưu Ngay</span>
                </button>

                <button
                  type="button"
                  data-testid="settings-backup-btn"
                  onClick={() => void backupActiveProfile()}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#f5e6c4]/25 bg-[#253b30] px-4 py-2.5 text-sm font-semibold text-[#fbf4e4] hover:bg-[#314e40] whitespace-nowrap"
                >
                  <ShieldCheck className="h-4 w-4 text-[#7ce6d8]" />
                  <span>Tạo Sao Lưu</span>
                </button>
              </div>
            )}

            <button
              type="button"
              data-testid="settings-import-btn"
              onClick={() => {
                soundEngine.playUiClick();
                importInputRef.current?.click();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#f5e6c4]/25 bg-[#203429] px-4 py-2 text-xs font-semibold text-[#dce5dc] hover:bg-[#2c4739]"
            >
              <Upload className="h-3.5 w-3.5 text-[#e3b963]" />
              <span>Nhập Sao Lưu JSON</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setActiveModal('profiles');
                }}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#f5e6c4]/25 bg-[#253b30] px-4 py-2.5 text-sm font-semibold text-[#fbf4e4] hover:bg-[#314e40] whitespace-nowrap"
              >
                <FolderOpen className="h-4 w-4 text-[#e3b963]" />
                <span>Hồ Sơ</span>
              </button>

              {screenState === 'paused' ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    void returnToTitle();
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#f5e6c4]/25 bg-[#253b30] px-4 py-2.5 text-sm font-semibold text-[#fbf4e4] hover:bg-[#314e40] whitespace-nowrap"
                >
                  <Home className="h-4 w-4 text-[#f4a261]" />
                  <span>Màn Hình Chính</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={closeSettings}
                  className="rounded-xl bg-[#e3b963] px-4 py-2.5 text-sm font-bold text-[#1f261e] hover:bg-[#ecc779] whitespace-nowrap"
                >
                  Xong
                </button>
              )}
            </div>

            {screenState === 'paused' && (
              <button
                type="button"
                onClick={closeSettings}
                className="w-full rounded-xl bg-[#e3b963] py-2.5 text-sm font-bold text-[#1f261e] hover:bg-[#ecc779]"
              >
                Tiếp Tục Khám Phá
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
