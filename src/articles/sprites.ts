import { lot } from "../lib/dither";
import { again, DIM, GREY, HALF, LIT, NONE, RING, twinkle, type Kind, type Pen } from "./board";

// What the boards are drawn from: a laptop whose lid closes, a heart for an app
// that is alive, and the Meshly mark.

// laptop stands on rows y + h and y + h + 1. open is how far its lid is up, from 0 to 1; a lid
// on its way down shows its picture folded. screen gives a dot of its picture,
// with w - 4 by h - 2 dots.
export function laptop(pen: Pen, x: number, y: number, w: number, h: number, open: number, screen: (x: number, y: number) => Kind) {
  const tall = Math.max(1, Math.round(h * open)), top = y + h - tall, on = open > 0.1 ? GREY : DIM;
  for (let j = 0; j < tall; j++) for (let i = 1; i < w - 1; i++) {
    const side = i === 1 || i === w - 2, edge = side || j === 0 || j === tall - 1;
    if (side && j === 0 && tall > 2) continue; // round corners
    pen.dot(x + i, top + j, edge ? on : screen(i - 2, tall > 2 ? Math.round(((j - 1) / (tall - 2)) * (h - 2)) : 0));
  }
  pen.fill(x, y + h, w, 1, on);
  pen.fill(x - 1, y + h + 1, w + 2, 1, on);
  const notch = Math.round(w / 6) | 1;
  pen.fill(x + (w - notch) / 2, y + h + 1, notch, 1, NONE);
}

// Small hearts are drawn by hand, large ones are the dots inside a curve.
const HEARTS = [
  [" ###   ### ", "##### #####", "###########", "###########", " ######### ", "  #######  ", "   #####   ", "    ###    ", "     #     "],
  [" ## ## ", "#######", "#######", " ##### ", "  ###  ", "   #   "],
];
const inCurve = (x: number, y: number) => (x * x + y * y - 1) ** 3 - x * x * y * y * y <= 0;

// heart gives the dot at x, y of a w by h screen: solid where the app serves, a
// ring where it waits, nothing where there is no app. lit, from 0 to 1, fills a
// waiting heart from its middle. On a beat a large heart grows, a small one pops.
export function heart(x: number, y: number, w: number, h: number, t: number, { lit, beat = 0 }: { lit: number; beat?: number }): Kind {
  const u = x - (w - 1) / 2, v = (h - 1) / 2 - y, art = h > 14 ? undefined : HEARTS.find((a) => a.length < h);
  const size = h * 0.37 + (art ? 0 : beat * h * 0.05);
  const inside = art ? art[y - Math.floor((h - art.length) / 2)]?.[x - (w - art[0].length) / 2] === "#" : inCurve(u / size, v / size + 0.12);
  if (!inside) return NONE;
  if (!lit || Math.hypot(u, v) > lit * size * 1.5) return again(RING, twinkle(x, y, t));
  return twinkle(x, y, t, 0.02) ? RING : again(LIT, !!art && beat > 0.5);
}

// pulse: two beats and a rest, from 0 to 1.
export const pulse = (t: number) => {
  const at = (t / 1.3) % 1, bump = (from: number) => Math.max(0, 1 - Math.abs(at - from) / 0.09);
  return Math.max(bump(0.1), 0.7 * bump(0.32));
};

// The Meshly mark, as in components/dots.tsx.
export const MARK = [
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

// box draws a frame with round corners and what is in it: in gives a dot of its
// inside, with w - 2 by h - 2 dots.
export function box(pen: Pen, x: number, y: number, w: number, h: number, frame: Kind, inside: (x: number, y: number) => Kind = () => NONE) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const side = i === 0 || i === w - 1, end = j === 0 || j === h - 1;
    if (!(side && end)) pen.dot(x + i, y + j, side || end ? frame : inside(i - 1, j - 1));
  }
}

// shell is what a terminal shows at x, y after it was typed in for t seconds:
// a prompt and a command, and under it what came back. Every seed types its own.
const KEY_S = 0.09, REPLY_S = 0.35;
export function shell(x: number, y: number, w: number, h: number, t: number, seed: number): Kind {
  let left = t;
  for (let row = 0; row < h; row += 2) {
    const own = (row / 2) % 2 === 0, len = Math.round((own ? 0.35 : 0.5) * w + lot(row + seed * 7, seed + 3) * w * 0.35), takes = own ? len * KEY_S + 0.5 : REPLY_S;
    const typed = Math.floor(left / KEY_S);
    if (y === row && (own || left > REPLY_S * 0.3)) {
      if (!own) return x < len && lot(x + 5, row + seed) > 0.16 ? HALF : NONE;
      if (x === 0) return LIT;
      if (x > 1 && x < Math.min(typed, len) + 2) return lot(x, row + seed) > 0.14 ? LIT : NONE;
      if (x === Math.min(typed, len) + 2 && left < takes) return Math.floor(t * 2.4) % 2 ? LIT : NONE;
      return NONE;
    }
    left -= takes;
    if (left < 0) return NONE;
  }
  return NONE;
}
// shellTakes: how long shell types until its h rows are full.
export const shellTakes = (w: number, h: number, seed: number) => {
  let sum = 0;
  for (let row = 0; row < h; row += 2) sum += (row / 2) % 2 === 0 ? Math.round(0.35 * w + lot(row + seed * 7, seed + 3) * w * 0.35) * KEY_S + 0.5 : REPLY_S;
  return sum;
};

// Letters, as large as they need to be to stand on a plate.
const LETTERS: Record<string, string[]> = {
  K: ["#   #", "#  # ", "# #  ", "##   ", "# #  ", "#  # ", "#   #"],
  P: ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "],
  V: ["#   #", "#   #", "#   #", "#   #", " # # ", " # # ", "  #  "],
  M: ["#   #", "## ##", "# # #", "# # #", "#   #", "#   #", "#   #"],
};
export function word(pen: Pen, text: string, x: number, y: number, gap: number, kind: Kind) {
  [...text].forEach((c, n) => pen.art(LETTERS[c], x + n * (5 + gap), y, { "#": kind }));
}
// A chip, seen from its side: its body, and its pins under it.
export function chip(pen: Pen, x: number, y: number, w: number, h: number, kind: (x: number, y: number) => Kind) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (j === h - 1) { if (i % 3 === 1) pen.dot(x + i, y + j, GREY); } else pen.dot(x + i, y + j, kind(i, j));
  }
}

// A tick, for a check that passed, and an open book, for lessons.
export const TICK = ["        #", "       ##", "      ## ", "#    ##  ", "##  ##   ", " ####    ", "  ##     "];
export const BOOK = [" ####   #### ", "#    # #    #", "# ##  #  ## #", "#     #     #", "# ##  #  ## #", " #### # #### ", "     ###     "];
