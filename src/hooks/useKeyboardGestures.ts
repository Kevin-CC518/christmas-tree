import { useEffect, useRef } from 'react';

interface KeyboardHandlers {
  onToggleMode?: () => void;
  onRotateLeft?: () => void;
  onRotateRight?: () => void;
  onResetCamera?: () => void;
  onToggleGesture?: () => void;
  onShowHelp?: () => void;
}

export function useKeyboardGestures(handlers: KeyboardHandlers, enabled: boolean = true) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!enabled) return;

    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          handlersRef.current.onToggleMode?.();
          break;
        case 'KeyQ':
        case 'ArrowLeft':
          e.preventDefault();
          handlersRef.current.onRotateLeft?.();
          break;
        case 'KeyW':
        case 'ArrowRight':
          e.preventDefault();
          handlersRef.current.onRotateRight?.();
          break;
        case 'KeyE':
          e.preventDefault();
          handlersRef.current.onResetCamera?.();
          break;
        case 'KeyF':
          e.preventDefault();
          handlersRef.current.onToggleGesture?.();
          break;
        case 'Slash':
          if (e.shiftKey) {
            e.preventDefault();
            handlersRef.current.onShowHelp?.();
          }
          break;
        case 'F1':
          e.preventDefault();
          handlersRef.current.onShowHelp?.();
          break;
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [enabled]);
}