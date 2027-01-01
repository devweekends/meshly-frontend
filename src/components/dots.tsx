import { useState, type CSSProperties, type ReactNode } from "react";
import { bayer, lot } from "../lib/dither";
import { cn } from "../lib/utils";
import { DitherField } from "./dither-field";

// Meshly's dot matrix. One dot is one computer, or one unit of what it has; a
// lit dot is in use. Dots never stand quite still: here and there one pops or
// drops, in every picture, frame, bar and shade. Only numbers hold still. What moves
// the pictures is dither-field.tsx; the bars and joins are in index.css.

type Cell = [x: number, y: number];

// dotPath draws round dots as one path (stroked, with round caps), so a
// picture of a thousand dots is still one element per colour.
export const dotPath = (cells: Cell[]) => cells.map(([x, y]) => `M${x} ${y}h.01`).join("");

// ditherDown: a strip eight dots wide that thins out from its top to its foot,
// in three parts: most of its dots, and two sets that come and go (.dot-sink).
const drawnDown = new Map<number, string[]>();
export function ditherDown(rows: number) {
  let d = drawnDown.get(rows);
  if (!d) {
    const cells = Array.from({ length: rows * 8 }, (_, i): Cell => [i % 8, Math.floor(i / 8)]).filter(([x, y]) => 0.92 - 0.84 * (y / rows) > bayer(x, y));
    const part = ([x, y]: Cell) => { const n = lot(x, y); return n < 0.64 ? 0 : n < 0.82 ? 1 : 2; };
    drawnDown.set(rows, (d = [0, 1, 2].map((k) => dotPath(cells.filter((c) => part(c) === k)))));
  }
  return d;
}

// DotArt: a picture from rows of text, alive. "#" is lit, "o" goes between lit
// and half lit, "." is unlit, and a space is no dot. size is from one dot to the next.
export function DotArt({ rows, size = 9, lit, className }: { rows: string[]; size?: number; lit?: string; className?: string }) {
  const style = { width: Math.max(...rows.map((r) => r.length)) * size, height: rows.length * size, ...(lit && { ["--dither-mid"]: lit }) } as CSSProperties;
  return <span className={cn("relative block shrink-0", className)} style={style} aria-hidden><DitherField shape="art" art={rows} size={size} className="absolute inset-0" /></span>;
}

// BrandDots: the paler dots along the head and foot of a blue surface (.surface-brand).
export const BrandDots = () => <DitherField shape="edges" className="dither-brand pointer-events-none absolute inset-0 -z-10" />;

// The Meshly mark, in dots.
const MARK = [
  "       ###     ",
  "     ######    ",
  "     #######   ",
  "   #  #######  ",
  "  ####  ###### ",
  " ######  ######",
  "  ####### #####",
  "   ####### ####",
  "#   ###### ####",
  "###  ##### ####",
  "####  #### ####",
  "####   ##  ####",
  "###         ## ",
];

export function DotMark({ className, color = "var(--brand)", size }: { className?: string; color?: string; size: number }) {
  return <DotArt rows={MARK} lit={color} size={size} className={className} />;
}

// DotLoader: the mark at work, nine dots lit in turn. It takes the text colour.
const around: [number, number, number][] = [[0, 0, 0], [1, 0, 1], [2, 0, 2], [2, 1, 3], [2, 2, 4], [1, 2, 5], [0, 2, 6], [0, 1, 7]];

export function DotLoader({ className }: { className?: string }) {
  return (
    <svg viewBox="-0.5 -0.5 3 3" className={cn("size-4 shrink-0", className)} fill="currentColor" aria-hidden>
      <circle cx={1} cy={1} r={0.34} opacity={0.35} />
      {around.map(([x, y, i]) => <circle key={i} cx={x} cy={y} r={0.34} className="dot-pulse" style={{ ["--d" as string]: `${i * 150 - 1200}ms` }} />)}
    </svg>
  );
}

// Every bar and slider pops in its own time.
const useOwnTime = () => useState(() => `${-Math.round(Math.random() * 9000)}ms`)[0];

// DotMeter: the one progress bar, and how much of something is taken, from 0 to
// 1. It is DotRange's track without the handle, since nobody drags it.
export function DotMeter({ value, tone = "accent", label, text, className }: { value: number; tone?: "accent" | "warn" | "ok"; label?: string; text?: string; className?: string }) {
  const pct = Math.min(100, Math.max(0, value * 100)), time = useOwnTime();
  const a11y = label ? { role: "meter", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round(pct), "aria-valuetext": text } : { "aria-hidden": true };
  return (
    <span {...a11y} className={cn("dotbar", className)} style={{ ["--lit" as string]: `var(--${tone})`, ["--w" as string]: time }}>
      <i style={{ ["--v" as string]: `${pct}%` } as CSSProperties} />
    </span>
  );
}

// DotRange: a slider whose track is a line of dots, lit up to its value.
export function DotRange({ min, max, step = 1, value, onChange, label }: { min: number; max: number; step?: number; value: number; onChange: (v: number) => void; label: string }) {
  const n = (value - min) / (max - min), time = useOwnTime();
  return (
    <span className="dot-track" style={{ ["--n" as string]: n, ["--p" as string]: `${100 * n}%`, ["--w" as string]: time }}>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} className="dot-range" />
    </span>
  );
}

// Unit: the unit of a number that stands in another element. Beside its number,
// in the same text, the font finds it by itself.
export const Unit = ({ children }: { children: ReactNode }) => <span className="unit">{children}</span>;

// Figure: a key number, with the unit that follows it, in the larger cut of the
// dots. A word in its place keeps the text face.
export function Figure({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("figure-num", className)}>{children}</span>;
}

// Pictures for the first step of a page.
export const laptopArt = [
  "  ##############  ",
  "  #............#  ",
  "  #.........oo.#  ",
  "  #........o##o#  ",
  "  #........o##o#  ",
  "  #.........oo.#  ",
  "  #............#  ",
  "  ##############  ",
  "##################",
];
export const appArt = [
  "   .........   ",
  " ............. ",
  "...####.####...",
  "...####.####...",
  "...####.####...",
  "...............",
  "...####.oooo...",
  "...####.oooo...",
  "...####.oooo...",
  " ............. ",
  "   .........   ",
];
