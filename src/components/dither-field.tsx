import { useEffect, useRef } from "react";
import { MARK } from "./logo";
import { bayer, lot } from "../lib/dither";
import { cn } from "../lib/utils";

// DitherField: Meshly's dots, alive. They come in three kinds, a faint one, a
// ring and a solid one, and keep turning from one kind into another. Besides the
// wave, each dot has a beat of its own, so no part of a page ever stands still. It
// rests while it is out of view, and with reduced motion it is a still picture.
//
//   page, logo  behind a page, edge to edge or in the shape of the Meshly mark.
//               A slow wave passes through, with more solid dots where it is
//               high and a little more under the pointer. data-quiet on an
//               element clears the dots behind its words; data-quiet="0.2" keeps
//               a fifth of them.
//   edges, top  along the head and foot of a box, or its head only.
//   ring        a cloud around what stands in the middle of a box.
//   art         a picture from rows of text (see DotArt).
//
// Backdrop is the one background of the whole site: the same dots, fixed behind
// every section while the page moves over them. calm is for the dashboard, where
// people work all day: the same, but fainter, with more dots that pop, because its
// cards leave only strips of it to see.

const STEP = 12, TICK_MS = 66, SCROLL_MS = 32, REACH = 150, QUIET = 0, NEAR = 72;
// The beat: every BEAT seconds a dot may pop or drop for a moment (POP, a share of
// the beat). pops is how many do. The wave alone leaves a part of the page without a
// change for up to half a minute, and between the dashboard's cards that looks as if
// the dots had stopped.
const BEAT = 6, POP = 0.14;
// How strongly each kind shows.
const RING = 0.62, SOLID = 0.92;

const clamp = (n: number) => Math.min(1, Math.max(0, n));

// The mark's own box, and whether a point of it is inside the mark.
const BOX = { x: 1, y: 5, w: 103, h: 87 };
function inMark() {
  const g = document.createElement("canvas").getContext("2d")!, path = new Path2D(MARK);
  return (x: number, y: number) => g.isPointInPath(path, BOX.x + x * BOX.w, BOX.y + y * BOX.h);
}

// The wave, from 0 to 1, at a point of the page and a time in seconds.
const wave = (x: number, y: number, t: number) =>
  0.5 + (Math.sin(x * 0.0042 + t * 0.2) + Math.sin(y * 0.0062 - t * 0.15 + x * 0.0021) + Math.sin((x + y) * 0.0031 + t * 0.11 + 2)) / 6;

export type Shape = "page" | "logo" | "edges" | "top" | "ring" | "art";
const FADE = 144; // how far the dots of an edge reach into the box

// shade: how dark a box is at one of its points, from 0 to 1.
const shade: Partial<Record<Shape, (x: number, y: number, w: number, h: number) => number>> = {
  edges: (_, y, __, h) => clamp(1 - Math.min(y, h - y) / FADE),
  top: (_, y) => clamp(1 - y / FADE),
  ring: (x, y, w, h) => clamp(1.2 - Math.hypot(x / w - 0.5, y / h - 0.5) * 2),
};

// r and s: what is this dot's own, its kind and its time. part: how dark it is
// there, or in a picture which kind it is (0 unlit, 1 half lit, 2 lit).
interface Cell { at: number; x: number; y: number; b: number; r: number; s: number; part: number }
type Rect = [left: number, top: number, right: number, bottom: number, part: number];

export function Backdrop({ view, calm }: { view?: string; calm?: boolean }) {
  return <DitherField shape="page" view={view} pops={calm ? 0.2 : 0.08} className={cn("pointer-events-none fixed -z-10", calm && "opacity-50")} />;
}

// view is what the page shows: when it changes, the dots look again at where the words are.
export function DitherField({ view = "", shape, art, size: dot = STEP, pops = 0.08, className }: { view?: string; shape: Shape; art?: string[]; size?: number; pops?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const settle = useRef<() => void>(() => {});

  // Two canvases with one pixel for each dot, seen through a mask: round holes
  // for the filled dots, rings for the others.
  useEffect(() => {
    const cv = box.current, host = cv?.parentElement, sheets = [...(cv?.querySelectorAll("canvas") ?? [])], [g, gr] = sheets.map((c) => c.getContext("2d"));
    if (!cv || !g || !gr || !host) return;
    const page = shape === "page", logo = shape === "logo", behind = page || logo; // behind words, which need room
    const less = matchMedia("(prefers-reduced-motion: reduce)");
    let still = less.matches;
    let words: Rect[] = [], bar: Rect[] = [], quiet = new Float32Array(0), cols = 0, rows = 0, step = STEP, left = 0, top = 0, moved = false;
    let cells: Cell[] = [], now = new Float32Array(0), image: ImageData | null = null, rings: ImageData | null = null, grey: number[] = [], blue: number[] = [];
    let w = 0, h = 0, raf = 0, last = 0, seen = true;
    let mouse: { x: number; y: number } | null = null, lift = 0;

    const paint = () => {
      const s = getComputedStyle(cv), x = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      [grey, blue] = ["--dither-lo", "--dither-mid"].map((n) => { x.fillStyle = s.getPropertyValue(n).trim(); x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; });
    };

    // Where the words are on the page. The header stays, the rest scrolls.
    const measure = () => {
      if (!behind) { last = 0; wake(); return; }
      const o = host.getBoundingClientRect(), header = document.querySelector("header"), h0 = header?.getBoundingClientRect();
      words = [...host.querySelectorAll("[data-quiet]")].filter((el) => !el.closest("[data-off]")).map((el) => {
        const r = el.getBoundingClientRect();
        return [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top, Number(el.getAttribute("data-quiet")) || QUIET];
      });
      bar = header && h0 ? [...header.querySelectorAll("a,button")].map((el) => el.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left - h0.left, r.top - h0.top, r.right - h0.left, r.bottom - h0.top, QUIET]) : [];
      // A header that does not stay scrolls away with the words.
      if (page && header && h0 && getComputedStyle(header).position !== "sticky") { words.push(...bar.map(([l, t, r, b, q]): Rect => [l + h0.left - o.left, t + h0.top - o.top, r + h0.left - o.left, b + h0.top - o.top, q])); bar = []; }
      hush();
      last = 0;
      wake();
    };

    // How much of the wave shows behind them, for each dot.
    const hush = () => {
      quiet.fill(1);
      const down = page ? host.getBoundingClientRect().top : 0;
      const put = ([l, t, r, b, part]: Rect, dy: number) => {
        const x0 = Math.max(0, Math.floor((l - left - NEAR) / step)), x1 = Math.min(cols - 1, Math.ceil((r - left + NEAR) / step));
        const y0 = Math.max(0, Math.floor((t + dy - top - NEAR) / step)), y1 = Math.min(rows - 1, Math.ceil((b + dy - top + NEAR) / step));
        for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
          const x = left + (cx + 0.5) * step, y = top + (cy + 0.5) * step, i = cy * cols + cx;
          const far = Math.hypot(Math.max(l - x, 0, x - r), Math.max(t + dy - y, 0, y - b - dy));
          quiet[i] = Math.min(quiet[i], part + (1 - part) * clamp(far / NEAR));
        }
      };
      words.forEach((w) => put(w, down));
      bar.forEach((w) => put(w, 0));
    };

    const size = () => {
      const nw = page ? document.documentElement.clientWidth : host.clientWidth, nh = page ? innerHeight : host.clientHeight;
      if (!nw || !nh) return;
      if (nw !== w || nh !== h) {
        w = nw; h = nh;
        // The mark is as large as the first screen allows, with dots to match.
        const tall = Math.min(h, innerHeight), bw = logo ? Math.min(w * 0.94, ((tall - 56) * BOX.w) / BOX.h) : w, bh = logo ? (bw * BOX.h) / BOX.w : h;
        step = logo ? Math.max(6, Math.round(bw / 82)) : dot; cols = art ? Math.max(...art.map((r) => r.length)) : Math.ceil(bw / step); rows = art ? art.length : Math.ceil(bh / step);
        quiet = new Float32Array(cols * rows).fill(1);
        left = Math.round((w - cols * step) / 2); top = logo ? Math.round(tall / 2 + 16 - (rows * step) / 2) : 0;
        const r = step * (art ? 0.32 : 0.29), px = (n: number) => `${n.toFixed(2)}px`, tile = `0 0 / ${step}px ${step}px`;
        const holes = [`radial-gradient(circle, #000 ${px(r - 0.3)}, transparent ${px(r + 0.4)}) ${tile}`, `radial-gradient(circle, transparent ${px(r - 1.5)}, #000 ${px(r - 0.95)}, #000 ${px(r - 0.3)}, transparent ${px(r + 0.4)}) ${tile}`];
        Object.assign(cv.style, { left: `${left}px`, top: `${top}px`, width: `${cols * step}px`, height: `${rows * step}px` });
        sheets.forEach((c, i) => { c.width = cols; c.height = rows; Object.assign(c.style, { imageRendering: "pixelated", mask: holes[i], webkitMask: holes[i] }); });
        image = g.createImageData(cols, rows);
        rings = gr.createImageData(cols, rows);
        const inside = logo ? inMark() : null;
        cells = [];
        for (let i = 0; i < cols * rows; i++) {
          const cx = i % cols, cy = Math.floor(i / cols), x = left + (cx + 0.5) * step, y = top + (cy + 0.5) * step;
          if (inside && !inside((cx + 0.5) / cols, (cy + 0.5) / rows)) continue;
          const part = art ? " .o#".indexOf(art[cy][cx] ?? " ") - 1 : shade[shape]?.(x, y, w, h) ?? 1;
          if (art ? part < 0 : !part) continue;
          cells.push({ at: i, x, y, b: bayer(cx, cy), r: lot(cx, cy), s: lot(cx + 31, cy + 17), part });
        }
        now = new Float32Array(cells.length * 3);
      }
      measure();
    };

    function draw(at: number) {
      raf = 0;
      if (!still) wake();
      if (!image || !rings || (last && at - last < (moved ? SCROLL_MS : TICK_MS))) return;
      // While the page scrolls, the dots make room for the words at once.
      const ease = moved ? 0.6 : 0.3;
      if (moved) { moved = false; hush(); }
      last = at;
      lift += ((mouse ? 1 : 0) - lift) * 0.25;
      const t = still ? 9 : at / 1000, px = image.data, rx = rings.data;
      cells.forEach((c, i) => {
        const q = quiet[c.at];
        let v = behind ? wave(c.x, c.y, t) : art ? 0 : wave(c.x * 3, c.y * 3, t * 3), kind = -1; // -1 none, 0 faint, 1 ring, 2 solid
        if (mouse && lift > 0.02) { const far = Math.hypot(c.x - mouse.x, c.y - mouse.y); if (far < REACH) v += lift * 0.34 * (1 - far / REACH); }
        if (art) {
          // A picture stays what it is: now and then one of its dots drops, and an unlit one pops.
          const beat = still ? 0.4 : 0.5 + 0.5 * Math.sin(t * (0.8 + c.r * 0.9) + c.s * 6.283);
          kind = c.part === 2 ? (beat > 0.97 ? 1 : 2) : c.part === 1 ? (beat > 0.5 ? 2 : 1) : beat > 0.992 ? 2 : beat > 0.965 ? 1 : 0;
        }
        else if (!behind) {
          const up = c.part * (0.3 + 0.7 * clamp(v * 1.9 - 0.45));
          if (up * 1.35 > c.b) kind = c.r < up * 0.5 ? 2 : c.r < 0.34 + up * 0.36 ? 1 : 0;
        }
        else if (logo) { const up = clamp((v - 0.3) * 1.5) * (0.35 + 0.65 * q); kind = c.r < up * 0.5 ? 2 : c.r < up * 0.5 + 0.34 ? 1 : 0; }
        else {
          const up = clamp((v - 0.45) / 0.4);
          if (up * 1.35 * q > c.b) kind = c.r < up * 0.36 * q ? 2 : c.r < 0.3 + up * 0.36 ? 1 : 0;
        }
        if (!art && !still) {
          const turn = t / BEAT + c.s, n = Math.floor(turn);
          if (turn - n < POP && lot(c.at, n) < pops * q * c.part) kind = kind === 2 ? 0 : kind === 1 || c.r < 0.4 ? 2 : 1;
        }
        // Three shares, each on its way to where it should be: grey fill, ring, blue fill.
        const k = i * 3, o = c.at * 4;
        for (let n = 0; n < 3; n++) { const goal = kind === n ? 1 : 0; now[k + n] = still ? goal : now[k + n] + (goal - now[k + n]) * ease; }
        const full = now[k + 2], fill = Math.max(now[k], full);
        for (let n = 0; n < 3; n++) { px[o + n] = grey[n] + (blue[n] - grey[n]) * (fill ? full / fill : 0); rx[o + n] = blue[n]; }
        px[o + 3] = 255 * (now[k] * (1 - full) + full * SOLID);
        rx[o + 3] = 255 * now[k + 1] * RING;
      });
      g!.putImageData(image, 0, 0);
      gr!.putImageData(rings, 0, 0);
    }
    const wake = () => { if (!raf && seen) raf = requestAnimationFrame(draw); };

    settle.current = measure;
    paint();
    const ro = new ResizeObserver(size);
    ro.observe(host);
    if (behind) host.querySelectorAll("[data-quiet]").forEach((el) => ro.observe(el));
    // Several reports can come at once: the last one is how it is now.
    const io = new IntersectionObserver((all) => { seen = all[all.length - 1].isIntersecting; wake(); });
    io.observe(host);
    // Words that slide into place are measured again once they are there.
    const landed = (e: Event) => { const el = e.target as Element; if (el.matches("[data-quiet]") || el.querySelector("[data-quiet]")) measure(); };
    if (behind) { host.addEventListener("transitionend", landed); host.addEventListener("animationend", landed); }
    const scroll = () => { moved = true; wake(); };
    if (page) { addEventListener("scroll", scroll, { passive: true }); addEventListener("resize", size); }
    const recolor = () => { paint(); last = 0; wake(); };
    const mo = new MutationObserver(recolor);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const dark = matchMedia("(prefers-color-scheme: dark)");
    dark.addEventListener("change", recolor);
    const calmer = () => { still = less.matches; last = 0; wake(); };
    less.addEventListener("change", calmer);
    // Once the headline has risen into place and its font is in.
    const settled = window.setTimeout(measure, 700);
    document.fonts?.ready.then(() => settle.current());

    const track = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || still || !behind) return;
      const r = page ? { left: 0, top: 0 } : host.getBoundingClientRect();
      mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const leave = () => { mouse = null; };
    host.addEventListener("pointermove", track);
    host.addEventListener("pointerleave", leave);
    return () => {
      settle.current = () => {};
      cancelAnimationFrame(raf);
      clearTimeout(settled);
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("transitionend", landed); host.removeEventListener("animationend", landed);
      removeEventListener("scroll", scroll);
      removeEventListener("resize", size);
      mo.disconnect();
      dark.removeEventListener("change", recolor);
      less.removeEventListener("change", calmer);
      host.removeEventListener("pointermove", track);
      host.removeEventListener("pointerleave", leave);
    };
  }, [shape, art, dot, pops]);

  useEffect(() => settle.current(), [view]);

  return <div ref={box} className={className} aria-hidden><canvas className="absolute inset-0 size-full" /><canvas className="absolute inset-0 size-full" /></div>;
}
