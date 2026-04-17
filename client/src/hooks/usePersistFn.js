import { useRef } from "react";

/**
 * usePersistFn — alternative à useCallback pour réduire la charge cognitive.
 * Retourne une fonction stable dont la référence ne change jamais,
 * mais qui appelle toujours la dernière version de fn.
 *
 * @param {Function} fn
 * @returns {Function}
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function usePersistFn(fn) {
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const persistFn = useRef(null);
  if (!persistFn.current) {
    persistFn.current = function (...args) {
      return fnRef.current.apply(this, args);
    };
  }

  return persistFn.current;
}
