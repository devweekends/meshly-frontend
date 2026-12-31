import type { CSSProperties, ReactNode } from "react";
import { cn } from "../lib/utils";

// Meshly's dot matrix. One dot is one computer, or one unit of what it has; a
// lit dot is in use. Everything drawn with dots starts here (the backdrops and
// the meter's looks are in index.css).

type Cell = [x: number, y: number];

// dotPath draws round dots as one path (stroked, with round caps), so a
// picture of a thousand dots is still one element per colour.
export const dotPath = (cells: Cell[]) => cells.map(([x, y]) => `M${x} ${y}h.01`).join("");

// bayer: when a dot turns on as a shade gets darker, from 0 to 1. An ordered
// dither: the same 8 by 8 pattern everywhere (the still
// ones are in src/assets/dither).
export function bayer(x: number, y: number) {
  let v = 0;
  for (let i = 0; i < 3; i++) { const a = (x >> i) & 1, b = (y >> i) & 1; v += ((a ^ b) * 2 + b) << (2 * (2 - i)); }
  return (v + 0.5) / 64;
}

// ditherDown: a strip eight dots wide that thins out from its top to its foot.
const drawnDown = new Map<number, string>();
export function ditherDown(rows: number) {
  let d = drawnDown.get(rows);
  if (d == null) drawnDown.set(rows, (d = dotPath(Array.from({ length: rows * 8 }, (_, i): Cell => [i % 8, Math.floor(i / 8)]).filter(([x, y]) => 0.92 - 0.84 * (y / rows) > bayer(x, y)))));
  return d;
}

// DotArt: a picture from rows of text. "#" is lit, "o" is half lit, "." is
// unlit, and a space is no dot.
export function DotArt({ rows, className, lit = "var(--accent)", half = "color-mix(in oklab, var(--accent) 45%, var(--dot))", off = "var(--dot)", size = 0.62 }: {
  rows: string[];
  className?: string;
  lit?: string;
  half?: string;
  off?: string;
  size?: number; // a dot's width, where 1 is the distance between two dots
}) {
  const of = (ch: string) => rows.flatMap((r, y) => [...r].flatMap((c, x): Cell[] => (c === ch ? [[x, y]] : [])));
  const w = Math.max(...rows.map((r) => r.length));
  return (
    <svg viewBox={`-0.5 -0.5 ${w} ${rows.length}`} className={cn("block shrink-0", className)} fill="none" strokeLinecap="round" strokeWidth={size} aria-hidden>
      <path d={dotPath(of("."))} stroke={off} />
      <path d={dotPath(of("o"))} stroke={half} />
      <path d={dotPath(of("#"))} stroke={lit} />
    </svg>
  );
}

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

export function DotMark({ className, color = "var(--brand)" }: { className?: string; color?: string }) {
  return <DotArt rows={MARK} lit={color} size={0.74} className={className} />;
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

// DotMeter: the one progress bar, and how much of something is taken, from 0 to
// 1. It is DotRange's track without the handle, since nobody drags it.
export function DotMeter({ value, tone = "accent", label, text, className }: { value: number; tone?: "accent" | "warn" | "ok"; label?: string; text?: string; className?: string }) {
  const pct = Math.min(100, Math.max(0, value * 100));
  const a11y = label ? { role: "meter", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round(pct), "aria-valuetext": text } : { "aria-hidden": true };
  return (
    <span {...a11y} className={cn("dotbar", className)} style={{ ["--lit" as string]: `var(--${tone})` }}>
      <i style={{ ["--v" as string]: `${pct}%` } as CSSProperties} />
    </span>
  );
}

// DotRange: a slider whose track is a line of dots, lit up to its value.
export function DotRange({ min, max, step = 1, value, onChange, label }: { min: number; max: number; step?: number; value: number; onChange: (v: number) => void; label: string }) {
  return <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} className="dot-range" style={{ ["--p" as string]: `${(100 * (value - min)) / (max - min)}%` }} />;
}

// Figure: a key number in the dot matrix face. Its unit, or a word in its
// place, keeps the text face.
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
