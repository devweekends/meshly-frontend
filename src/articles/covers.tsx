import { useRef } from "react";
import { lot } from "../lib/dither";
import { cn } from "../lib/utils";
import { again, Board, GREY, HALF, LIT, NONE, RING, twinkle, useInView, type Scene } from "./board";

// The covers of the guides that have no picture of their own to borrow from.

const COLS = 44, ROWS = 26;
const cover = (scene: Scene, still = 2.3) => function Cover({ className }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null), live = useInView(box);
  return <div ref={box} aria-hidden className={cn("ink overflow-hidden", className)}><Board cols={COLS} rows={ROWS} scene={scene} live={live} still={still} /></div>;
};

// A rack of three servers, each as busy as it is.
export const ServerCover = cover((pen, t) => {
  [0, 1, 2].forEach((n) => {
    const x = 7, y = 3 + n * 7, w = 30, h = 6;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const side = i === 0 || i === w - 1, edge = side || j === 0 || j === h - 1;
      if (side && (j === 0 || j === h - 1)) continue;
      pen.dot(x + i, y + j, edge ? GREY : NONE);
    }
    const busy = 12 + Math.round(4 * Math.sin(t * (0.5 + n * 0.17) + n * 2.1));
    for (let i = 0; i < 16; i++) for (const j of [2, 3]) pen.dot(x + 3 + i, y + j, i < busy ? again(LIT, twinkle(i, j + n * 9, t, 0.06)) : GREY);
    [0, 1, 2].forEach((i) => pen.fill(x + 22 + i * 2, y + 2, 1, 2, twinkle(i * 3, n * 5, t * 2.4, 0.4) ? LIT : RING));
  });
});

// An arrow that leaves its tray and keeps on rising.
export const DeployCover = cover((pen, t) => {
  const mid = 21, top = 3;
  for (let j = 0; j < 17; j++) for (let i = -8; i <= 8; i++) {
    const a = Math.abs(i), head = j < 9 && a <= j, shaft = j >= 9 && a <= 2;
    if (!head && !shaft) continue;
    const wave = (j + Math.floor(t * 7)) % 9;
    pen.dot(mid + i, top + j, wave === 0 ? RING : again(LIT, twinkle(i + 9, j, t, 0.05)));
  }
  for (const s of [-1, 1]) { pen.fill(mid + s * 13, 16, 1, 7, GREY); pen.fill(mid + s * 12, 16, 1, 7, GREY); }
  pen.fill(mid - 12, 22, 25, 2, GREY);
});

// The power sign. Its light goes round, and out, and comes back.
export const StopCover = cover((pen, t) => {
  const cx = 21.5, cy = 13.5, left = 0.5 + 0.5 * Math.cos(t * 0.45);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const u = x - cx, v = y - cy, r = Math.hypot(u, v), turn = (Math.atan2(u, -v) / Math.PI + 2) % 2; // 0 at the top, round to 2
    if (Math.abs(u) < 1.6 && v < 0 && v > -12) pen.dot(x, y, again(LIT, twinkle(x, y, t, 0.05)));
    else if (r > 7.6 && r < 10.4 && turn > 0.2 && turn < 1.8) pen.dot(x, y, (turn - 0.2) / 1.6 + (lot(x, y) - 0.5) * 0.06 < 0.25 + 0.75 * left ? again(LIT, twinkle(x, y, t, 0.05)) : RING);
    else if (Math.abs(u) < 3 && v < 0 && v > -12) pen.dot(x, y, NONE);
  }
}, 1.6);

// --- pause, stop or remove: what each leaves behind, as the three signs for it

const SIGN = 13;
export const signs: Record<"pause" | "stop" | "remove", Scene> = {
  pause: (pen, t) => { pen.fill(0, 0, SIGN, SIGN, NONE); for (const x of [2, 8]) for (let j = 0; j < 9; j++) for (let i = 0; i < 3; i++) pen.dot(x + i, 2 + j, again(LIT, twinkle(x + i, j, t, 0.07))); },
  stop: (pen, t) => { pen.fill(0, 0, SIGN, SIGN, NONE); for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) pen.dot(2 + i, 2 + j, again(RING, twinkle(i, j + 20, t, 0.07))); },
  // A square that falls apart, and the room it leaves.
  remove: (pen, t) => { pen.fill(0, 0, SIGN, SIGN, NONE); for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if (lot(i + 3, j + 41) < 0.3 + 0.16 * Math.sin(t * 0.6)) pen.dot(2 + i, 2 + j, HALF); },
};
export const Sign = ({ of, live }: { of: keyof typeof signs; live: boolean }) => <Board cols={SIGN} rows={SIGN} scene={signs[of]} live={live} still={2.3} className="max-w-[84px]" />;
