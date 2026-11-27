'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Counts the number in `value` (for example "500K+") up from zero when it scrolls
 * into view. Server-renders the final value, so it reads correctly without JS,
 * with reduced motion, and for screen readers (which always get the final value).
 */
export default function CountUp({ value }: { value: string }) {
  const match = /^(\D*)(\d+)(.*)$/.exec(value);
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const el = ref.current;
    if (!match || !el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const [, prefix, digits, suffix] = match;
    const target = Number(digits);
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const frame = (now: number) => {
          const t = Math.min((now - start) / 900, 1);
          const eased = 1 - Math.pow(1 - t, 3);
          setShown(`${prefix}${Math.round(target * eased)}${suffix}`);
          if (t < 1) raf = requestAnimationFrame(frame);
        };
        setShown(`${prefix}0${suffix}`);
        raf = requestAnimationFrame(frame);
      },
      { threshold: 0.6 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <span ref={ref} className="tabular-nums">
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
