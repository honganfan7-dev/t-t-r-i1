import { useCallback, useEffect, useRef, useState } from 'react';
import { Anchor, Fish, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ITEM_CATALOG } from '../game/items';
import { useGameStore } from '../state/useGameStore';
import type { ZoneId } from '../types/game';

type FishingPhase = 'ready' | 'reeling' | 'caught' | 'missed';

function pickFishForZone(zone: ZoneId | null, timeOfDay: number): string {
  const isNight = timeOfDay >= 0.78 || timeOfDay < 0.2;
  const r = Math.random();
  if (zone === 'forest') {
    if (isNight) {
      if (r < 0.44) return 'starlight_salmon';
      if (r < 0.88) return 'glowing_koi';
      return 'silver_perch';
    }
    if (r < 0.16) return 'starlight_salmon';
    if (r < 0.68) return 'glowing_koi';
    return 'silver_perch';
  }
  if (r < 0.08) return 'starlight_salmon';
  if (r < 0.3) return 'glowing_koi';
  return 'silver_perch';
}

export function FishingModal() {
  const {
    activeModal,
    activeFishingZone,
    timeOfDay,
    setActiveModal,
    setScreenState,
    completeFishingCatch,
  } = useGameStore();

  const [phase, setPhase] = useState<FishingPhase>('ready');
  const [cursorPct, setCursorPct] = useState(50);
  const [sweetStart, setSweetStart] = useState(36);
  const [sweetWidth] = useState(26);
  const [lastCatchId, setLastCatchId] = useState<string | null>(null);

  const cursorRef = useRef(50);
  const dirRef = useRef(1);
  const sweetStartRef = useRef(36);
  const rafRef = useRef(0);

  const closeFishing = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    soundEngine.playUiClick();
    setPhase('ready');
    setActiveModal('none');
    setScreenState('playing');
  }, [setActiveModal, setScreenState]);

  const startCast = useCallback(() => {
    soundEngine.playFishingCast();
    const nextSweet = 18 + Math.round(Math.random() * 52);
    sweetStartRef.current = nextSweet;
    setSweetStart(nextSweet);
    cursorRef.current = 8;
    dirRef.current = 1;
    setCursorPct(8);
    setLastCatchId(null);
    setPhase('reeling');
  }, []);

  const pullRod = useCallback(() => {
    if (phase !== 'reeling') return;
    cancelAnimationFrame(rafRef.current);
    const pos = cursorRef.current;
    const min = sweetStartRef.current;
    const max = min + sweetWidth;
    if (pos >= min && pos <= max) {
      const fishId = pickFishForZone(activeFishingZone, timeOfDay);
      setLastCatchId(fishId);
      setPhase('caught');
      completeFishingCatch(fishId);
    } else {
      soundEngine.playUiClick();
      setPhase('missed');
    }
  }, [activeFishingZone, completeFishingCatch, phase, sweetWidth, timeOfDay]);

  useEffect(() => {
    if (activeModal !== 'fishing') {
      cancelAnimationFrame(rafRef.current);
      setPhase('ready');
      return;
    }
    if (phase !== 'reeling') return;

    let lastTs = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const speed = activeFishingZone === 'forest' ? 115 : 95;
      let next = cursorRef.current + dirRef.current * speed * dt;
      if (next >= 96) {
        next = 96;
        dirRef.current = -1;
      } else if (next <= 4) {
        next = 4;
        dirRef.current = 1;
      }
      cursorRef.current = next;
      setCursorPct(next);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);

    return () => cancelAnimationFrame(rafRef.current);
  }, [activeFishingZone, activeModal, phase]);

  useEffect(() => {
    if (activeModal !== 'fishing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (phase === 'reeling') pullRod();
        else startCast();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal, phase, pullRod, startCast]);

  if (activeModal !== 'fishing') return null;

  const zoneLabel =
    activeFishingZone === 'forest' ? 'Hồ Rừng Thì Thầm' : 'Bến Nước Làng Thiên Đường';
  const caughtTpl = lastCatchId ? ITEM_CATALOG[lastCatchId] : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c140f]/78 p-3 sm:p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-label="Câu Cá Thư Giãn"
        data-testid="fishing-modal"
        className="mx-auto my-auto w-full max-w-lg rounded-2xl border border-[#f5e6c4]/30 bg-[#1b2c23] p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#f5e6c4]/15 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#273e31] text-[#63d5ff]">
              <Anchor className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#fbf4e4]">
                Cầu Gỗ Câu Cá
              </h2>
              <p className="text-xs text-[#b9cdbe]">{zoneLabel}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng Câu Cá"
            onClick={closeFishing}
            className="rounded-lg p-2 text-[#b9cdbe] hover:bg-[#274033] hover:text-[#fbf4e4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3.5 text-xs leading-relaxed text-[#cde0d1]">
          Thả cần và nhấn <strong className="text-[#e3b963]">Giật Cần!</strong> (hoặc phím{' '}
          <kbd className="rounded bg-[#101b15] px-1.5 py-0.5 font-mono-num text-[11px]">Space</kbd>)
          đúng lúc con trỏ đi vào vùng sáng màu xanh ngọc.
        </p>

        {/* Timing Gauge */}
        <div className="mt-4 rounded-xl border border-[#f5e6c4]/20 bg-[#132018] p-4">
          <div className="relative h-8 w-full overflow-hidden rounded-full border border-[#f5e6c4]/20 bg-[#0d1711]">
            {/* Sweet spot */}
            <div
              className="absolute inset-y-0 rounded-full bg-[#62c48c]/45 border-x-2 border-[#9bf0bc]"
              style={{ left: `${sweetStart}%`, width: `${sweetWidth}%` }}
            />
            {/* Moving cursor */}
            <div
              className="absolute top-1 bottom-1 w-2.5 -translate-x-1/2 rounded-full bg-[#ffe066] shadow-[0_0_10px_rgba(255,224,102,0.85)]"
              style={{ left: `${cursorPct}%` }}
            />
          </div>

          <div className="mt-3 min-h-[44px] flex items-center justify-center text-center text-xs">
            {phase === 'ready' && (
              <span className="text-[#b9cdbe]">Mặt nước đang yên ả. Sẵn sàng thả câu!</span>
            )}
            {phase === 'reeling' && (
              <span className="font-semibold text-[#7ce6d8]">
                Cá đang cắn câu! Canh đúng vùng sáng để giật cần!
              </span>
            )}
            {phase === 'caught' && caughtTpl && (
              <span className="flex items-center gap-1.5 font-bold text-[#9bf0bc]">
                <Sparkles className="h-4 w-4 text-[#ffe066]" />
                <span>Tuyệt vời! Bạn vừa câu được {caughtTpl.name}!</span>
              </span>
            )}
            {phase === 'missed' && (
              <span className="font-semibold text-[#f29182]">
                Chậm một nhịp rồi, chú cá đã tuột mất. Thử lại nhé!
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 flex gap-2.5">
          {phase === 'reeling' ? (
            <button
              type="button"
              data-testid="fishing-pull-btn"
              onClick={pullRod}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#e3b963] py-3 text-sm font-bold text-[#1f261e] hover:bg-[#ecc779]"
            >
              <Fish className="h-4 w-4" />
              <span>Giật Cần!</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="fishing-cast-btn"
              onClick={startCast}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#62c48c] py-3 text-sm font-bold text-[#14221a] hover:bg-[#76d39d]"
            >
              <Anchor className="h-4 w-4" />
              <span>{phase === 'ready' ? 'Thả Cần Câu' : 'Thả Cần Lần Nữa'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
