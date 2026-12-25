"use client";
import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { formatMoney } from "@/lib/i18n";

const never = () => () => {};
const DURATION = 700;

/** Counts to the amount when the page is opened from inside the site. After a full page load the real amount is already on screen, so it stays. */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const loadedHere = useSyncExternalStore(never, () => true, () => false);
  const from = useRef(loadedHere ? 0 : value);
  useLayoutEffect(() => {
    const element = ref.current!;
    const start = from.current;
    if (start === value || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const began = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const left = (1 - Math.min(1, Math.max(0, now - began) / DURATION)) ** 3;
      // Whole lari while moving, the exact amount at the end.
      element.textContent = formatMoney(left ? Math.round((value - (value - start) * left) / 100) * 100 : value);
      if (left) frame = requestAnimationFrame(draw);
      else from.current = value;
    };
    draw(began);
    return () => {
      cancelAnimationFrame(frame);
      element.textContent = formatMoney(value);
    };
  }, [value]);
  return <span ref={ref} className="tabular-nums">{formatMoney(value)}</span>;
}
