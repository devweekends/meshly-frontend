import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";
import { cn } from "../lib/utils";

// Motion for the landing page. Each of these happens once, when its part of
// the page is first seen, and not at all for people who ask for less motion.

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// useSeen turns true the first time the element is on the screen.
export function useSeen<T extends Element>(threshold = 0.2) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, seen] as const;
}

// Reveal: a short rise and fade. delay staggers things that arrive together.
export function Reveal({ as: Tag = "div", delay = 0, className, children, ...rest }: { as?: ElementType; delay?: number; className?: string; children: ReactNode; id?: string }) {
  const [ref, seen] = useSeen<HTMLElement>(0.12);
  return <Tag ref={ref} {...rest} className={cn("reveal", className)} data-seen={seen || undefined} style={{ ["--d" as string]: `${delay}ms` } as CSSProperties}>{children}</Tag>;
}

// Count: a number in the dot matrix face. It counts up when first seen, and
// rolls to its new value when that changes. Text around the number stays.
export function Count({ value, className }: { value: string; className?: string }) {
  const [, before = "", digits, after = ""] = /^([^\d]*)([\d,]*\.?\d+)(.*)$/.exec(value) ?? [];
  const goal = digits ? Number(digits.replace(/,/g, "")) : NaN;
  const places = digits?.split(".")[1]?.length ?? 0;
  const [ref, seen] = useSeen<HTMLSpanElement>(0.6);
  const [shown, setShown] = useState(() => (calm() ? goal : 0));
  const now = useRef(shown);
  const started = useRef(false);
  useEffect(() => {
    if (!seen || Number.isNaN(goal)) return;
    const from = now.current, ms = started.current ? 320 : 1000;
    started.current = true;
    if (calm() || from === goal) { now.current = goal; setShown(goal); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const u = Math.min(1, Math.max(0, t - t0) / ms);
      now.current = u < 1 ? from + (goal - from) * (1 - (1 - u) ** 3) : goal;
      setShown(now.current);
      if (u < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, goal]);
  if (Number.isNaN(goal)) return <span className={cn("figure", className)}>{value}</span>;
  const text = `${before}${shown.toLocaleString("en-US", { minimumFractionDigits: places, maximumFractionDigits: places })}${after}`;
  return (
    <span ref={ref} className={cn("figure inline-grid whitespace-nowrap", className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="invisible col-start-1 row-start-1">{value}</span>
      <span aria-hidden className="col-start-1 row-start-1">{text}</span>
    </span>
  );
}
