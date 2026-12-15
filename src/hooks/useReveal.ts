import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Reveal-on-scroll: returns a ref callback and whether the element has entered
 * the viewport. Once revealed it stays revealed (matches the original `.rv.in`).
 */
export function useReveal<T extends Element>(threshold = 0.12) {
  const [shown, setShown] = useState(false);
  const observer = useRef<IntersectionObserver | null>(null);

  const ref = useCallback(
    (el: T | null) => {
      observer.current?.disconnect();
      observer.current = null;
      if (!el) return;
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setShown(true);
            io.disconnect();
          }
        },
        { threshold },
      );
      io.observe(el);
      observer.current = io;
    },
    [threshold],
  );

  useEffect(() => () => observer.current?.disconnect(), []);

  return [ref, shown] as const;
}

/** Joins class names, skipping falsy values. */
export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');
