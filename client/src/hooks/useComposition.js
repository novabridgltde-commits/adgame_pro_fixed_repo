import { useRef } from "react";
import { usePersistFn } from "./usePersistFn";

/**
 * useComposition — gère les événements IME (composition) pour les inputs.
 * Empêche la soumission accidentelle via Enter ou Escape pendant la saisie IME.
 *
 * @param {object} options
 * @param {Function} [options.onKeyDown]
 * @param {Function} [options.onCompositionStart]
 * @param {Function} [options.onCompositionEnd]
 * @returns {{ onCompositionStart, onCompositionEnd, onKeyDown, isComposing }}
 */
export function useComposition(options = {}) {
  const {
    onKeyDown: originalOnKeyDown,
    onCompositionStart: originalOnCompositionStart,
    onCompositionEnd: originalOnCompositionEnd,
  } = options;

  const c = useRef(false);
  const timer = useRef(null);
  const timer2 = useRef(null);

  const onCompositionStart = usePersistFn((e) => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (timer2.current) {
      clearTimeout(timer2.current);
      timer2.current = null;
    }
    c.current = true;
    originalOnCompositionStart?.(e);
  });

  const onCompositionEnd = usePersistFn((e) => {
    // Deux setTimeout imbriqués pour gérer le bug Safari où compositionEnd
    // se déclenche avant onKeyDown.
    timer.current = setTimeout(() => {
      timer2.current = setTimeout(() => {
        c.current = false;
      });
    });
    originalOnCompositionEnd?.(e);
  });

  const onKeyDown = usePersistFn((e) => {
    // En état de composition, bloquer la propagation de ESC et Enter (sans Shift)
    if (
      c.current &&
      (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey))
    ) {
      e.stopPropagation();
    }
    originalOnKeyDown?.(e);
  });

  const isComposing = usePersistFn(() => {
    return c.current;
  });

  return {
    onCompositionStart,
    onCompositionEnd,
    onKeyDown,
    isComposing,
  };
}
