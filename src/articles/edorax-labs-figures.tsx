import { useRef } from "react";
import { Figure as Num } from "../components/dots";
import { lot } from "../lib/dither";
import { cn } from "../lib/utils";
import { again, Board, DIM, GREY, HALF, LIT, NONE, RING, twinkle, useInView, useWide, type Kind, type Pen, type Point, type Scene } from "./board";
import { Caption, Key } from "./parts";
import { Label, Stage, Telling, usePlayer, useStage, type Beat } from "./player";
import { BOOK, box, MARK, shell, shellTakes, TICK } from "./sprites";

// The pictures of "A fresh Linux machine for everyone who presses Start".

const marks = (rows: string[], x: number, y: number, w: number, h: number) => rows[y - Math.floor((h - rows.length) / 2)]?.[x - Math.floor((w - rows[0].length) / 2)] === "#";

// --- the hero: a wall of terminals. Each is used, passes its check, and makes room for a new one.

const wall = (xs: number[], ys: number[], w: number, h: number): Scene => (pen, t) => {
  ys.forEach((y, r) => xs.forEach((x, c) => {
    const n = r * xs.length + c, iw = w - 5, ih = h - 4, all = 12.5, at = t + 4 + ((n * 5) % 8) * 1.57, round = Math.floor(at / all), s = at % all;
    if (s > all - 0.9) return; // gone, before the next one comes
    const seed = n * 11 + round * 5, ends = all - 3.1, pace = shellTakes(iw, ih, seed) / (ends - 1.3), passed = s > ends;
    box(pen, x, y, w, h, s < 0.7 ? RING : passed ? LIT : GREY, (u, v) => {
      if (passed) return marks(TICK, u, v, w - 2, h - 2) ? again(LIT, twinkle(u, v, t, 0.05)) : NONE;
      return s > 0.7 && u > 0 && v > 0 ? shell(u - 1, v - 1, iw, ih, (s - 0.7) * pace, seed) : NONE;
    });
  }));
};
const wideHero = wall([4, 25, 46, 67], [3, 19], 19, 14), narrowHero = wall([2, 24], [2, 16], 20, 12);

export function Hero({ className }: { className?: string }) {
  const at = useRef<HTMLDivElement>(null), live = useInView(at), wide = useWide(at, 720);
  return (
    <div ref={at} role="img" aria-label="A wall of small terminals drawn in dots. Somebody types in each of them. When a check passes, a terminal shows a tick and disappears, and a new, empty one takes its place." className={cn("ink overflow-hidden", className)}>
      {wide ? <Board key="wide" cols={90} rows={36} scene={wideHero} live={live} still={3} /> : <Board key="narrow" cols={46} rows={30} scene={narrowHero} live={live} still={3} />}
    </div>
  );
}

// --- press Start: who talks to whom, from the button to the end of the lab

type Road = "start" | "ask" | "place" | "terminal";
interface Chapter extends Beat { roads: Road[]; page: "button" | "waits" | "types" | "passed"; lab?: "wakes" | "runs" }
const story: Chapter[] = [
  { secs: 3.6, title: "A learner presses Start", text: "The button is on Edorax's page. Edorax knows who the learner is and which lab this is, so it is the one that hears of it.", roads: ["start"], page: "button" },
  { secs: 3.8, title: "Edorax asks for a machine", text: "Its server sends Meshly a description of the lab's machine, and an id for the learner. No name, and no email.", roads: ["ask"], page: "waits" },
  { secs: 4.2, title: "Meshly picks a computer", text: "One whose owner shares it with labs, that has room, and that has this lab's downloads already. There, a copy of the prepared machine wakes up.", roads: ["place"], page: "waits", lab: "wakes" },
  { secs: 5.6, title: "The terminal opens", text: "Edorax gives the page an address that works once. What the learner types goes through Meshly, down to the machine, and the answers come back.", roads: ["terminal", "place"], page: "types", lab: "runs" },
  { secs: 4.6, title: "A check looks at the machine", text: "Edorax asks Meshly to run the step's check inside the machine. It looks at what is there, not at what was typed. The step is ticked.", roads: ["ask", "place", "start"], page: "passed", lab: "runs" },
  { secs: 3.8, title: "The lab ends", text: "The machine is thrown away, with everything in it. Its room is free for the next learner.", roads: ["ask"], page: "button" },
];

interface Plan { cols: number; rows: number; page: number[]; school: number[]; mark: Point; hosts: number[]; host: number[]; roads: Record<Road, Point[]> }
const widePlan: Plan = {
  cols: 81, rows: 51, page: [1, 3, 31, 19], school: [51, 3, 23, 11], mark: [55, 21], hosts: [3, 29, 55], host: [41, 19, 9],
  roads: { start: [[33, 8], [49, 8]], ask: [[62, 15], [62, 19]], place: [[62, 35], [62, 38], [38, 38], [38, 39]], terminal: [[33, 17], [42, 17], [42, 27], [53, 27]] },
};
const narrowPlan: Plan = {
  cols: 45, rows: 58, page: [0, 3, 24, 16], school: [30, 3, 15, 11], mark: [30, 22], hosts: [0, 16, 32], host: [46, 13, 10],
  roads: { start: [[25, 8], [28, 8]], ask: [[37, 15], [37, 20]], place: [[37, 36], [37, 41], [22, 41], [22, 44]], terminal: [[12, 20], [12, 28], [28, 28]] },
};

function paint(pen: Pen, t: number, p: Plan, now: Chapter, part: number, spent: number) {
  const on = (r: Road) => now.roads.includes(r), both = part === 3 || part === 4;
  (Object.keys(p.roads) as Road[]).forEach((r) => {
    if (!on(r)) return;
    // Requests go out, and where an answer matters it comes back on the same road.
    const back = both && Math.floor(t / 1.1) % 2 === 1;
    const walk = back ? [...p.roads[r]].reverse() : p.roads[r];
    pen.line(walk, (i) => ((i - Math.floor(t * 15)) % 6 === 0 ? LIT : HALF));
  });

  const [x, y, w, h] = p.page, iw = w - 2, ih = h - 2;
  box(pen, x, y, w, h, part === 0 || now.page === "types" ? LIT : GREY, (u, v) => {
    if (v === 1) return u > 0 && u < 6 && u % 2 === 1 ? GREY : NONE; // the browser's buttons
    if (now.page === "button") {
      const bw = Math.round(iw * 0.5), bx = Math.floor((iw - bw) / 2), by = Math.floor(ih / 2), inside = u >= bx && u < bx + bw && Math.abs(v - by) < 2;
      if (!inside) return NONE;
      const press = part === 0 && spent > 1.1 && spent < 1.5;
      return part ? RING : press ? RING : again(LIT, twinkle(u, v, t, 0.05));
    }
    if (now.page === "waits") { const k = u - Math.floor(iw / 2) + 4; return v === Math.floor(ih / 2) + 1 && k >= 0 && k < 9 && k % 2 === 0 ? (Math.floor(t * 4) % 5 === k / 2 ? LIT : DIM) : NONE; }
    if (now.page === "passed" && spent > 1.9) return marks(TICK, u, v - 1, iw, ih) ? again(LIT, twinkle(u, v, t, 0.05)) : NONE;
    return u > 1 && v > 3 ? shell(u - 2, v - 4, iw - 4, ih - 5, now.page === "passed" ? 99 : spent, 3) : NONE;
  });

  const [sx, sy, sw, sh] = p.school;
  box(pen, sx, sy, sw, sh, on("start") || on("ask") ? LIT : GREY, (u, v) => (marks(BOOK, u, v, sw - 2, sh - 2) ? again(on("start") || on("ask") ? LIT : HALF, twinkle(u, v, t, 0.05)) : NONE));
  pen.art(MARK, p.mark[0], p.mark[1], { "#": on("place") || on("terminal") || on("ask") ? LIT : HALF });

  // The shared computers: one is busy, one has room, one is off.
  const [hy, hw, hh] = p.host;
  p.hosts.forEach((hx, n) => {
    const chosen = n === 1, ready = chosen && now.lab, kind = n === 2 ? DIM : chosen && on("place") ? LIT : GREY;
    box(pen, hx, hy, hw, hh, kind, (u, v) => {
      const mw = hw - 6, mh = hh - 4, mu = u - 2, mv = v - 1, inside = mu >= 0 && mv >= 0 && mu < mw && mv < mh, rim = mu === 0 || mv === 0 || mu === mw - 1 || mv === mh - 1;
      if (!inside || (n && !ready)) return NONE;
      if (!n) return rim ? RING : lot(mu, mv) > 0.5 && twinkle(mu, mv, t * 2, 0.5) ? HALF : NONE;
      if (now.lab === "wakes") return spent < 1.4 ? NONE : rim ? RING : spent > 2.6 && mv % 2 === 1 ? HALF : NONE;
      return rim ? LIT : shell(mu - 1, mv - 1, mw - 2, mh - 2, part === 4 ? 99 : spent, 3);
    });
  });
}

export function PressStart() {
  const { box: frame, stage } = useStage(), wide = useWide(frame, 600), plan = wide ? widePlan : narrowPlan;
  const player = usePlayer(story, stage), { part, live, start } = player;
  return (
    <figure>
      <div ref={frame} className="ink rounded-2xl p-4 sm:p-6">
        <Key items={[["lit", "at work"], ["grey", "on"], ["dim", "off"]]} />
        <Stage of={stage}>
          <Board key={wide ? "wide" : "narrow"} cols={plan.cols} rows={plan.rows} scene={(pen, t) => paint(pen, t, plan, story[part], part, player.spent())} live={live} still={2.3} />
          <Label plan={plan} x={plan.page[0] + 1} y={0.4}>The learner's browser</Label>
          <Label plan={plan} x={plan.school[0] + 1} y={0.4}>Edorax</Label>
          <Label plan={plan} x={plan.mark[0] + (wide ? 16 : 4)} y={plan.mark[1] + (wide ? 5 : -2.4)}>Meshly</Label>
          <Label plan={plan} x={plan.hosts[0] + 1} y={plan.host[0] - 2.6}>Shared computers</Label>
        </Stage>
        <Telling player={player} main={part === 0 ? ["Press Start", () => start(1)] : ["Start another lab", () => start()]} />
      </div>
      <Caption>The order is the real one. The speed is not: each step is held long enough to read.</Caption>
    </figure>
  );
}

// --- prepare once, wake many

interface Herd { cols: number; rows: number; one: number[]; copies: Point[]; size: [number, number]; from: Point; into: (at: Point) => Point[] }
const wideHerd: Herd = { cols: 81, rows: 28, one: [1, 6, 21, 15], copies: [[36, 2], [52, 2], [68, 2], [36, 15], [52, 15], [68, 15]], size: [13, 11], from: [23, 13], into: ([x, y]) => [[23, 13], [29, 13], [29, y > 10 ? 27 : 0], [x + 6, y > 10 ? 27 : 0], [x + 6, y > 10 ? 26 : 1]] };
const narrowHerd: Herd = { cols: 45, rows: 46, one: [11, 2, 23, 14], copies: [[0, 22], [16, 22], [32, 22], [0, 35], [16, 35], [32, 35]], size: [13, 10], from: [22, 17], into: ([x, y]) => (y < 30 ? [[22, 17], [22, 19], [x + 6, 19], [x + 6, 21]] : [[22, 17], [22, 19], [x < 16 ? 14 : 30, 19], [x < 16 ? 14 : 30, 33], [x + 6, 33], [x + 6, 34]]) };
const WAKE_S = 1.5, HERD_S = 6 * WAKE_S + 5;

const herd = ({ one, copies, size: [w, h], into }: Herd): Scene => (pen, t) => {
  const s = t % HERD_S, now = Math.floor(s / WAKE_S), done = s > HERD_S - 0.9;
  const [x, y, ow, oh] = one;
  // The prepared machine is asleep: outlines, and nothing moves.
  box(pen, x, y, ow, oh, RING, (u, v) => (u > 1 && v > 1 && v < 6 && shell(u - 2, v - 2, 9, 4, 99, 6) !== NONE ? RING : NONE));
  copies.forEach((at, n) => {
    const age = s - n * WAKE_S;
    if (age < 0 || done) return;
    if (now === n && age < WAKE_S) pen.line(into(at), (i) => (i > age * 60 ? undefined : (i - Math.floor(t * 20)) % 6 === 0 ? LIT : HALF));
    if (age < 0.7) return;
    // A copy goes on from where the prepared machine fell asleep, each in its own way.
    box(pen, at[0], at[1], w, h, LIT, (u, v) => (u && v ? (v < 5 ? (v > 0 ? shell(u - 1, v - 1, 9, 4, 99, 6) : NONE) : shell(u - 1, v - 5, 8, h - 7, age - 1, n * 3 + Math.floor(t / HERD_S))) : NONE));
  });
};

export function OneOfMany() {
  const at = useRef<HTMLDivElement>(null), live = useInView(at), wide = useWide(at, 600), plan = wide ? wideHerd : narrowHerd;
  return (
    <figure>
      <div ref={at} className="ink rounded-2xl p-4 sm:p-6">
        <Key items={[["ring", "prepared, and asleep"], ["lit", "awake"]]} />
        <div className="relative mt-5">
          <p className="sr-only">One prepared machine sleeps. Six copies of it wake, one after the other. Each starts with the same two lines on its screen, and then goes its own way.</p>
          <Board key={wide ? "wide" : "narrow"} cols={plan.cols} rows={plan.rows} scene={herd(plan)} live={live} still={12} />
        </div>
      </div>
      <Caption>Every copy starts where the prepared machine fell asleep. From then on, it belongs to one learner.</Caption>
    </figure>
  );
}

// --- the downloads: a dot for every 0.1 GB

const sums: { gb: string; name: string; text: string; dots: number }[] = [
  { gb: "6 GB", name: "Each lab fetches its own", text: "Mostly the same things, again and again.", dots: 60 },
  { gb: "0.8 GB", name: "All labs share a cache", text: "Everything comes down once.", dots: 8 },
];
export function Downloads() {
  const at = useRef<HTMLDivElement>(null), live = useInView(at), cols = useWide(at, 560) ? 30 : 20;
  const kind = (n: number, t: number): Kind => again(n < 8 ? LIT : GREY, twinkle(n, 7, t, 0.05));
  return (
    <figure>
      <div ref={at} className="ink rounded-2xl p-4 sm:p-6">
        <Key items={[["lit", "needed once"], ["grey", "the same things again"]]} />
        {sums.map(({ gb, name, text, dots }) => (
          <div key={gb} className="mt-5 border-t border-white/10 pt-5">
            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
              <Num className="text-[40px] leading-10 text-[var(--mesh-dot)]">{gb}</Num>
              <p className="m-0! text-md leading-6"><span className="font-semibold">{name}.</span> <span className="text-white/70">{text}</span></p>
            </div>
            {/* The dots arrive one after the other, as downloads do. */}
            <Board key={cols} className="mt-3" cols={cols} rows={Math.ceil(dots / cols)} live={live} still={99} scene={(pen, t) => { pen.fill(0, 0, cols, 9, NONE); for (let n = 0; n < Math.min(dots, t * 24); n++) pen.dot(n % cols, Math.floor(n / cols), kind(n, t)); }} />
          </div>
        ))}
      </div>
      <Caption>What one computer downloads to be ready for all of Edorax's shell labs, measured on 14 December 2026. Each dot is 0.1 GB.</Caption>
    </figure>
  );
}
