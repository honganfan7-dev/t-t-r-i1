import { useRef, useState } from 'react';
import { mobileControlRef } from '../state/useGameStore';

export function VirtualJoystick() {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const maxRadius = 38;

  const updateFromPointer = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    mobileControlRef.moveX = dx / maxRadius;
    mobileControlRef.moveZ = dy / maxRadius;
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    mobileControlRef.moveX = 0;
    mobileControlRef.moveZ = 0;
  };

  return (
    <div
      ref={baseRef}
      aria-label="Cần Điều Khiển Di Chuyển"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pointerIdRef.current = e.pointerId;
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current === e.pointerId) {
          updateFromPointer(e.clientX, e.clientY);
        }
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current === e.pointerId) {
          resetStick();
        }
      }}
      onPointerCancel={resetStick}
      className="relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-full border-2 border-[#f5e6c4]/35 bg-[#1b2c23]/75 shadow-lg pointer-events-auto touch-none shrink-0"
    >
      <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-full border border-[#f5e6c4]/20 bg-[#274033]/50" />
      <div
        style={{
          transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
        }}
        className="absolute h-9 w-9 sm:h-11 sm:w-11 rounded-full border-2 border-[#f7e7ba] bg-[#e3b963]/90 shadow-md"
      />
    </div>
  );
}
