"use client";

import { useEffect, useRef, useState } from "react";
import { formatBRL } from "@/lib/money";

/** Valor em reais que "sobe" até o número certo ao aparecer (e quando muda). */
export function CountUp({ cents, className }: { cents: number; className?: string }) {
  const [shown, setShown] = useState(cents);
  const from = useRef(0);

  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return setShown(cents);
    const start = performance.now();
    const a = from.current;
    const dur = 700;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(a + (cents - a) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = cents;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cents]);

  return (
    <span className={className} aria-label={formatBRL(cents)}>
      <span aria-hidden>{formatBRL(shown)}</span>
    </span>
  );
}
