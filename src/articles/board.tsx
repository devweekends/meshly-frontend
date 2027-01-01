import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { lot } from "../lib/dither";

// Board: a wall of dots that plays a small scene, for the pictures in the guides
// and the blog. A scene is a function that says, for a moment in time, which
// kind each dot is; the board turns one kind into another with a pop, and only
// paints the dots that changed. The kinds mean the same in every picture:
//
//   lit    it serves
//   ring   it is warm: ready, and waiting
//   half   it is on its way, or it is a line
//   grey   a machine that is on
//   dim    a machine that is off
//   off    nothing
//
// A board plays while half of it is in view, and rests otherwise. For people who
// ask for less motion it is a still picture that only changes when they press something.

export const NONE = 0, OFF = 1, DIM = 2, GREY = 3, HALF = 4, RING = 5, LIT = 6;
export type Kind = typeof NONE | typeof OFF | typeof DIM | typeof GREY | typeof HALF | typeof RING | typeof LIT;
export type Point = [x: number, y: number];

// again is the same kind, seen anew: turning from one to the other, a dot pops
// and stays what it was.
const AGAIN = 8;
export const again = (kind: Kind, odd: boolean) => (odd ? kind + AGAIN : kind) as Kind;

// Pen is what a scene draws with. Dots outside the board are ignored.
export class Pen {
  constructor(readonly cols: number, readonly rows: number, private readonly cells: Uint8Array) {}
  dot(x: number, y: number, kind: Kind) {
    x = Math.round(x); y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.cols && y < this.rows) this.cells[y * this.cols + x] = kind;
  }
  fill(x: number, y: number, w: number, h: number, kind: Kind) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, kind);
  }
  // art draws a picture from rows of text; key says what each letter is.
  art(rows: string[], x: number, y: number, key: Record<string, Kind>) {
    rows.forEach((row, j) => [...row].forEach((c, i) => c in key && this.dot(x + i, y + j, key[c])));
  }
  // tube is a line with a wall on both sides, as far as it reaches.
  tube(points: Point[], wall: Kind, reach: number, inside: (i: number) => Kind) {
    const on = (i: number) => i <= reach;
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) if (dx || dy) this.line(points.map(([x, y]) => [x + dx, y + dy]), (i) => (on(i) ? wall : undefined));
    this.line(points, (i) => (on(i) ? inside(i) : undefined));
  }
  // line walks along straight runs, one dot at a time; i counts from its start.
  line(points: Point[], kind: (i: number) => Kind | undefined) {
    let n = 0;
    points.forEach(([x, y], p) => {
      const [nx, ny] = points[p + 1] ?? [x, y], steps = Math.max(Math.abs(nx - x), Math.abs(ny - y));
      for (let i = 0; i < steps || (p === points.length - 1 && i === 0); i++) {
        const k = kind(n++);
        if (k !== undefined) this.dot(x + Math.sign(nx - x) * i, y + Math.sign(ny - y) * i, k);
      }
    });
  }
}

export type Scene = (pen: Pen, t: number) => void; // t: seconds it has played

// twinkle: now and then one dot goes its own way, as everywhere on the site.
export const twinkle = (x: number, y: number, t: number, often = 0.03) =>
  0.5 + 0.5 * Math.sin(t * (0.8 + lot(x, y) * 0.9) + lot(x + 31, y + 17) * 6.283) > 1 - often;

// useCalm: the person asked for less motion.
export function useCalm() {
  const [calm, setCalm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)"), on = () => setCalm(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return calm;
}

// useInView: at least half of it is on the screen, or half of the screen is full of it.
export function useInView(ref: RefObject<Element>) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => setSeen(e.intersectionRect.height >= 0.5 * Math.min(e.boundingClientRect.height, innerHeight)),
      { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return seen;
}

// useWide: the element has room for the wide layout of a picture.
export function useWide(ref: RefObject<Element>, from: number) {
  const [wide, setWide] = useState(() => innerWidth >= from);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const look = () => setWide(el.clientWidth >= from);
    look();
    const ro = new ResizeObserver(look);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, from]);
  return wide;
}

// useScript goes through the parts of a story, each for its own number of
// seconds, while live, and starts again after the last. With hold it stays at
// the end of the present part. spent is how long that part has played.
export function useScript(lengths: number[], live: boolean, hold: boolean) {
  const [part, setPart] = useState(0);
  const spent = useRef(0);
  useEffect(() => {
    if (!live) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      if (!document.hidden) spent.current += Math.min(0.2, (now - last) / 1000);
      last = now;
      if (spent.current < lengths[part]) return;
      if (hold) { spent.current = lengths[part]; return; }
      spent.current = 0;
      setPart((part + 1) % lengths.length);
    }, 50);
    return () => clearInterval(t);
  }, [live, hold, part, lengths]);
  const go = (to: number) => { spent.current = 0; setPart(to); };
  return { part, spent, go };
}

const TICK_MS = 33, POP_S = 0.3;
// pop: how large a dot is on its way in. It goes a little too far, then back.
const pop = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;

export function Board({ cols, rows, scene, live, still = 0, className }: {
  cols: number;
  rows: number;
  scene: Scene;
  live: boolean;
  still?: number; // the moment a still picture shows
  className?: string;
}) {
  const sheet = useRef<HTMLCanvasElement>(null);
  const now = useRef({ scene, live, wake: () => {} });
  now.current.scene = scene;
  now.current.live = live;
  const calm = useCalm();

  useEffect(() => {
    const cv = sheet.current, g = cv?.getContext("2d");
    if (!cv || !g) return;
    const n = cols * rows, goal = new Uint8Array(n), shown = new Uint8Array(n), before = new Uint8Array(n), grown = new Float32Array(n).fill(1);
    const pen = new Pen(cols, rows, goal);
    const css = getComputedStyle(cv), ink = (name: string) => css.getPropertyValue(name).trim();
    const blue = ink("--mesh-dot"), fills = ["", ink("--mesh-line"), "#37426b", "#66719a", blue, blue, blue];
    let step = 0, t = still, last = 0, raf = 0, whole = true;

    const dot = (x: number, y: number, of: number, size: number) => {
      const kind = of % AGAIN;
      if (kind === NONE || size <= 0) return;
      const r = step * (kind === OFF ? 0.25 : 0.32) * size, ring = kind === RING, w = Math.max(1, step * 0.11);
      g.globalAlpha = kind === OFF ? 0.65 : kind === HALF ? 0.5 : ring ? 0.85 : 1;
      g.beginPath();
      g.arc((x + 0.5) * step, (y + 0.5) * step, ring ? Math.max(0.5, r - w / 2) : r, 0, 7);
      if (ring) { g.strokeStyle = fills[kind]; g.lineWidth = w; g.stroke(); } else { g.fillStyle = fills[kind]; g.fill(); }
    };

    const frame = (at: number) => {
      raf = 0;
      if (!whole && at - last < TICK_MS) return wake();
      const dt = Math.min(0.1, last ? (at - last) / 1000 : 0), playing = now.current.live && !calm;
      last = at;
      if (playing) t += dt;
      goal.fill(OFF);
      now.current.scene(pen, t);
      let moving = false;
      for (let i = 0; i < n; i++) {
        let dirty = whole;
        if (goal[i] !== shown[i]) { before[i] = shown[i]; shown[i] = goal[i]; grown[i] = calm || whole ? 1 : 0; dirty = true; }
        if (grown[i] < 1) { grown[i] = Math.min(1, grown[i] + dt / POP_S); dirty = moving = true; }
        if (!dirty) continue;
        const x = i % cols, y = Math.floor(i / cols), left = Math.round(x * step), top = Math.round(y * step);
        g.clearRect(left, top, Math.round((x + 1) * step) - left, Math.round((y + 1) * step) - top);
        if (grown[i] < 1) dot(x, y, before[i], 1 - grown[i]);
        dot(x, y, shown[i], grown[i] < 1 ? pop(grown[i]) : 1);
      }
      whole = false;
      if (playing || moving) wake(); else last = 0;
    };
    const wake = () => { raf ||= requestAnimationFrame(frame); };
    now.current.wake = wake;

    const ro = new ResizeObserver(() => {
      const wide = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio));
      if (!wide || wide === cv.width) return;
      step = wide / cols;
      cv.width = wide; cv.height = Math.round(step * rows);
      whole = true;
      wake();
    });
    ro.observe(cv);
    return () => { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); };
  }, [cols, rows, calm, still]);

  // Whatever changed around it may change the picture, also while it rests.
  useEffect(() => now.current.wake());

  return <canvas ref={sheet} aria-hidden className={className} style={{ display: "block", width: "100%", aspectRatio: `${cols} / ${rows}` }} />;
}
