import { useEffect, useRef } from 'react';

interface TrackpadGestureHandlers {
  onPinch?: (deltaFov: number) => void;
  onThreeFingerTap?: () => void;
}

interface Options extends TrackpadGestureHandlers {
  enabled?: boolean;
}

const PINCH_SENSITIVITY = 0.05;
const TAP_MAX_MOVE = 12;
const TAP_MAX_DURATION = 500;

export function useTrackpadGestures({ onPinch, onThreeFingerTap, enabled = true }: Options) {
  const handlersRef = useRef<TrackpadGestureHandlers>({ onPinch, onThreeFingerTap });
  handlersRef.current = { onPinch, onThreeFingerTap };

  useEffect(() => {
    if (!enabled) return;

    const handleWheel = (e: WheelEvent) => {
      // Windows / Chromium 把触控板双指捏合合成为 ctrlKey + wheel
      if (!e.ctrlKey) return;
      e.preventDefault();
      e.stopPropagation();
      handlersRef.current.onPinch?.(e.deltaY * PINCH_SENSITIVITY);
    };

    const pointers = new Map<number, { x: number; y: number }>();
    let maxPointerCount = 0;
    let gestureStart = 0;

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      if (pointers.size === 0) {
        maxPointerCount = 0;
        gestureStart = Date.now();
      }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      maxPointerCount = Math.max(maxPointerCount, pointers.size);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      const start = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (pointers.size !== 0) return;
      const moved = start ? Math.hypot(e.clientX - start.x, e.clientY - start.y) : Infinity;
      const duration = Date.now() - gestureStart;
      if (maxPointerCount === 3 && moved < TAP_MAX_MOVE && duration < TAP_MAX_DURATION) {
        handlersRef.current.onThreeFingerTap?.();
      }
      maxPointerCount = 0;
    };

    const handlePointerCancel = () => {
      pointers.clear();
      maxPointerCount = 0;
    };

    window.addEventListener('wheel', handleWheel, { passive: false, capture: true });
    window.addEventListener('pointerdown', handlePointerDown, { capture: true });
    window.addEventListener('pointerup', handlePointerUp, { capture: true });
    window.addEventListener('pointercancel', handlePointerCancel, { capture: true });

    return () => {
      window.removeEventListener('wheel', handleWheel, { capture: true });
      window.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      window.removeEventListener('pointerup', handlePointerUp, { capture: true });
      window.removeEventListener('pointercancel', handlePointerCancel, { capture: true });
    };
  }, [enabled]);
}
