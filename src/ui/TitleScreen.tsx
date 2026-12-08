import { useEffect, useState } from 'react';
import { FolderOpen, Play, Settings, UserPlus } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { MAX_PROFILES } from '../db/saveValidation';
import { useGameStore } from '../state/useGameStore';
import { ZONE_METADATA } from '../world/npcs';

export function TitleScreen() {
  const {
    profiles,
    activeProfile,
    continueLastProfile,
    createAndPlayProfile,
    setActiveModal,
  } = useGameStore();

  const [creatingQuick, setCreatingQuick] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handlePrimaryStart = async () => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    if (activeProfile) {
      await continueLastProfile();
    } else {
      setCreatingQuick(true);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const st = useGameStore.getState();
      if (st.screenState !== 'title' || st.activeModal !== 'none' || creatingQuick) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        void handlePrimaryStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameError(null);
    const trimmed = quickName.trim();
    if (trimmed.length < 2) {
      setNameError('Vui lòng nhập tên có ít nhất 2 ký tự.');
      return;
    }
    setSubmitting(true);
    try {
      soundEngine.unlock();
      soundEngine.playUiClick();
      await createAndPlayProfile(trimmed);
      setCreatingQuick(false);
      setQuickName('');
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Không thể tạo hồ sơ.');
    } finally {
      setSubmitting(false);
    }
  };

  const zoneName = activeProfile
    ? ZONE_METADATA[activeProfile.worldProgress.currentZone].name
    : 'Làng Thiên Đường';

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between pointer-events-none p-5 sm:p-10">
      <div className="flex flex-col items-start max-w-md pointer-events-auto rounded-2xl border border-[#f5e6c4]/25 bg-[#1b2c23]/88 p-6 sm:p-7 shadow-2xl">
        <div className="flex items-center gap-3.5">
          <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" aria-hidden="true">
            <circle cx="24" cy="24" r="21" fill="#274234" stroke="#e4c279" strokeWidth="2.2" />
            <path
              d="M24 10 C18 16 15 22 18 29 C20 33 24 36 24 36 C24 36 28 33 30 29 C33 22 30 16 24 10 Z"
              fill="#62c48c"
              stroke="#f5e6c4"
              strokeWidth="1.5"
            />
            <path
              d="M24 16 L24 34 M24 23 L19 19 M24 27 L29 23"
              stroke="#f5e6c4"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="24" cy="12" r="2.2" fill="#ffd978" />
          </svg>
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#fbf4e4] leading-none">
              ELYSIA
            </h1>
            <p className="mt-1 text-xs sm:text-sm font-medium tracking-wide text-[#d8c499]">
              Thế Giới Nhỏ Bé
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#d9e5dc]">
          Khám phá Làng Thiên Đường ấm áp, chiến đấu bằng phép thuật nguyên tố trong Rừng Thì Thầm
          và đánh thức Cây Cổ Thụ Tâm Linh tại Hang Pha Lê.
        </p>

        {activeProfile && !creatingQuick && (
          <div className="mt-4 flex items-center gap-2 text-xs text-[#e8d5ab]">
            <span>{activeProfile.characterName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">Cấp {activeProfile.characterLevel}</span>
            <span aria-hidden="true">·</span>
            <span>{zoneName}</span>
          </div>
        )}

        {!creatingQuick ? (
          <div className="mt-6 flex w-full flex-col gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={handlePrimaryStart}
              className="flex items-center justify-center gap-2.5 rounded-xl bg-[#e3b963] px-5 py-3 text-sm font-bold text-[#1f261e] shadow-md transition-transform hover:bg-[#ecc779] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f7e7ba] whitespace-nowrap"
            >
              {activeProfile ? <Play className="h-4 w-4 fill-current" /> : <UserPlus className="h-4 w-4" />}
              <span>{activeProfile ? 'Tiếp Tục Hành Trình' : 'Cuộc Phiêu Lưu Mới'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setActiveModal('profiles');
                }}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#f5e6c4]/25 bg-[#253b30] px-4 py-2.5 text-sm font-semibold text-[#f5eedc] transition-colors hover:bg-[#2f4b3d] whitespace-nowrap"
              >
                <FolderOpen className="h-4 w-4 text-[#e3b963]" />
                <span>Hồ Sơ ({profiles.length}/{MAX_PROFILES})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setActiveModal('settings');
                }}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#f5e6c4]/25 bg-[#253b30] px-4 py-2.5 text-sm font-semibold text-[#f5eedc] transition-colors hover:bg-[#2f4b3d] whitespace-nowrap"
              >
                <Settings className="h-4 w-4 text-[#8ad1ad]" />
                <span>Cài Đặt</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateSubmit} className="mt-5 w-full space-y-3">
            <div>
              <label
                htmlFor="quick-character-name"
                className="block text-xs font-semibold text-[#e8d5ab]"
              >
                Tên Nhà Thám Hiểm
              </label>
              <input
                id="quick-character-name"
                type="text"
                autoFocus
                maxLength={20}
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder="VD: Minh, Linh, Kael"
                className="mt-1.5 w-full rounded-xl border border-[#f5e6c4]/30 bg-[#14221a] px-3.5 py-2.5 text-sm text-[#fbf7ee] placeholder-[#7e9686] focus:border-[#e3b963] focus:outline-none"
              />
              {nameError && <p className="mt-1.5 text-xs text-[#f29182]">{nameError}</p>}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="submit"
                data-start="true"
                disabled={submitting}
                className="flex-1 rounded-xl bg-[#e3b963] px-4 py-2.5 text-sm font-bold text-[#1f261e] hover:bg-[#ecc779] disabled:opacity-60 whitespace-nowrap"
              >
                {submitting ? 'Đang tạo...' : 'Vào Elysia'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatingQuick(false);
                  setNameError(null);
                }}
                className="rounded-xl border border-[#f5e6c4]/25 bg-[#253b30] px-4 py-2.5 text-sm font-semibold text-[#dce5dc] hover:bg-[#2f4b3d] whitespace-nowrap"
              >
                Hủy
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-[#f5eedc]">
        <span className="rounded-lg bg-[#16241d]/80 px-3 py-1 border border-[#f5e6c4]/15">
          WASD Di chuyển · J Đánh · 1/2/3 Kỹ năng · Space Né · E Tương tác · Esc Tạm dừng
        </span>
        <span className="hidden sm:inline rounded-lg bg-[#16241d]/80 px-3 py-1 text-[#d8c499] border border-[#f5e6c4]/15">
          Lưu cục bộ trên trình duyệt
        </span>
      </div>
    </div>
  );
}
