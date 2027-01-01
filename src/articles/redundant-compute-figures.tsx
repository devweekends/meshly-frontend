import { useRef, useState } from "react";
import { Segmented } from "../components/ui/choice";
import { cn } from "../lib/utils";
import { again, Board, DIM, HALF, LIT, NONE, OFF, RING, twinkle, useCalm, useInView, useWide, type Kind, type Pen, type Point, type Scene } from "./board";
import { Caption, Key } from "./parts";
import { Label, Stage, Telling, usePlayer, useStage, type Beat } from "./player";
import { heart, laptop, MARK, pulse } from "./sprites";

const clamp = (n: number) => Math.min(1, Math.max(0, n));
// How far a move that starts at from and takes ms is, eased.
const move = (t: number, from: number, takes: number) => { const k = clamp((t - from) / takes); return k * k * (3 - 2 * k); };

// --- the hero: one app, two laptops. When one closes, the other's heart goes on.

const TURN = 11; // seconds until the two have changed places
const pair = (w: number, h: number, xs: [number, number], y: number): Scene => (pen, t) => {
  const turn = Math.floor(t / TURN) % 2, s = t % TURN;
  xs.forEach((x, i) => {
    const first = i === turn;
    const open = first ? 1 - move(s, 4.4, 0.6) + move(s, 9, 0.6) : 1;
    const lit = first ? (s < 7 ? 1 : 0) : clamp((s - 5.8) / 0.9);
    const beat = lit === 1 ? pulse(t) : 0;
    laptop(pen, x, y, w, h, open, (u, v) => heart(u, v, w - 4, h - 2, t, { lit, beat }));
  });
};
const wideHero = pair(37, 24, [5, 48], 5), narrowHero = pair(19, 13, [2, 25], 5);

export function Hero({ className }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null), live = useInView(box), wide = useWide(box, 720);
  const still = useCalm() ? 8 : 2.3; // a picture that stands still shows the moment after the lid closed
  return (
    <div ref={box} role="img" aria-label="Two laptops drawn in dots, each with the same heart on its screen. One heart is solid, the other an outline. When the first laptop closes, the outline fills and the heart goes on beating on the second." className={cn("ink overflow-hidden", className)}>
      {wide ? <Board key="wide" cols={90} rows={36} scene={wideHero} live={live} still={still} /> : <Board key="narrow" cols={46} rows={24} scene={narrowHero} live={live} still={still} />}
    </div>
  );
}

// --- close the laptop: what Meshly does, one thing at a time

type State = "serves" | "warm" | "gone" | "free" | "loading" | "starting";
interface Chapter extends Beat { at: [State, State, State]; tunnel?: number }

const withStandby: Chapter[] = [
  { secs: 4, title: "One serves, one waits", text: "Laptop A answers your visitors. Laptop B runs the same app, warm, with nobody visiting it.", at: ["serves", "warm", "free"], tunnel: 0 },
  { secs: 2.6, title: "The lid closes", text: "Laptop A goes quiet and its tunnel is gone. It had no time to say so. Visitors get no answer.", at: ["gone", "warm", "free"] },
  { secs: 2.6, title: "Meshly is sure", text: "The laptop is quiet and its tunnel is gone: two signs that agree. Its copy counts as lost.", at: ["gone", "warm", "free"] },
  { secs: 1.8, title: "The standby becomes the primary", text: "Nothing is downloaded and nothing starts. The copy on laptop B was running all along.", at: ["gone", "serves", "free"] },
  { secs: 3.6, title: "Same address, next answer", text: "Laptop B opens the tunnel under the same name. Visitors are answered again.", at: ["gone", "serves", "free"], tunnel: 1 },
  { secs: 4.4, title: "A new standby", text: "The app has no spare copy now, so Meshly warms one up on a third laptop.", at: ["gone", "serves", "starting"], tunnel: 1 },
  { secs: 4.4, title: "Laptop A comes back", text: "The app is not on its list any more. It removes the old copy and is free for other work.", at: ["free", "serves", "warm"], tunnel: 1 },
];
const withoutStandby: Chapter[] = [
  { secs: 4, title: "One copy serves", text: "Laptop A answers your visitors. There is no second copy.", at: ["serves", "free", "free"], tunnel: 0 },
  { secs: 2.6, title: "The lid closes", text: "Laptop A goes quiet and its tunnel is gone. Visitors get no answer.", at: ["gone", "free", "free"] },
  { secs: 2.6, title: "Meshly is sure", text: "The laptop is quiet and its tunnel is gone. Up to here, nothing is different.", at: ["gone", "free", "free"] },
  { secs: 6, title: "The download", text: "Meshly picks another computer with room, and that one downloads the app's image over its own internet.", at: ["gone", "loading", "free"] },
  { secs: 3.6, title: "The start", text: "The app starts there. No visitor is sent to it before it answers its health check.", at: ["gone", "starting", "free"] },
  { secs: 4, title: "Same address, much later", text: "Laptop B opens the tunnel. Visitors are answered again, after a longer gap.", at: ["gone", "serves", "free"], tunnel: 1 },
  { secs: 4, title: "Laptop A comes back", text: "It removes the old copy and is free for other work.", at: ["free", "serves", "free"], tunnel: 1 },
];
const stories = { standby: withStandby, spot: withoutStandby };
type Story = keyof typeof stories;

const says: Record<State, string> = { serves: "Serves", warm: "Warm", gone: "Gone", free: "Free", loading: "Downloading", starting: "Starting" };
const dotOf: Record<State, string> = { serves: "lit", warm: "ring", gone: "dim", free: "grey", loading: "half", starting: "half" };

interface Plan { cols: number; rows: number; w: number; h: number; xs: number[]; top: number; mark: Point; ticker: number }
const wideBoard: Plan = { cols: 81, rows: 48, w: 21, h: 13, xs: [2, 30, 58], top: 25, mark: [33, 5], ticker: 45 };
const narrowBoard: Plan = { cols: 45, rows: 44, w: 13, h: 9, xs: [1, 16, 31], top: 24, mark: [15, 5], ticker: 41 };

const ASKS = 2; // visitors' requests a second

// The scene at a moment: which part of the story plays, and for how long it has.
function paint(pen: Pen, t: number, { cols, w, h, xs, top, mark: [mx, my], ticker }: Plan, story: Chapter[], part: number, spent: number) {
  const now = story[part], before = story[part - 1], middle = mx + 7, foot = my + MARK.length;

  // Visitors come in at the top, always at the same address.
  pen.line([[middle, 0], [middle, my - 2]], (i) => ((i - Math.floor(t * 9)) % 5 === 0 ? LIT : HALF));
  pen.art(MARK, mx, my, { "#": HALF });

  // The tunnel: from Meshly down to the computer that serves, with requests in it.
  if (now.tunnel !== undefined) {
    const x = xs[now.tunnel] + (w - 1) / 2, fresh = now.tunnel !== before?.tunnel && part > 0, long = fresh ? spent * 46 : 999;
    pen.tube([[middle, foot], [middle, foot + 3], [x, foot + 3], [x, top - 1]], HALF, long, (i) => ((i - Math.floor(t * 14)) % 6 === 0 ? LIT : NONE));
  }

  xs.forEach((x, n) => {
    const state = now.at[n], was = before?.at[n], turned = state !== was && part > 0;
    const open = state === "gone" ? (turned ? 1 - move(spent, 0.2, 0.55) : 0) : was === "gone" ? move(spent, 0.2, 0.55) : 1;
    const shown = state === "gone" ? was ?? "gone" : state;
    laptop(pen, x, top, w, h, open, (u, v) => {
      const iw = w - 4, ih = h - 2, kind = heart(u, v, iw, ih, t, { lit: shown === "serves" ? (was === "warm" ? clamp(spent / 0.7) : 1) : 0, beat: pulse(t) });
      if (shown === "serves" || shown === "warm") return kind;
      // An image comes in from the bottom up; an app that starts flickers until it is warm.
      if (shown === "loading") return v > ih - 1 - (spent / now.secs) * ih ? HALF : NONE;
      if (shown === "starting") return kind === NONE ? NONE : twinkle(u, v, t * 4, 0.35 + 0.5 * clamp(spent / now.secs)) ? RING : DIM;
      return NONE;
    });
  });

  // Each dot of the last row is one request, the newest on the right.
  pen.fill(0, ticker - 1, cols, 3, NONE);
  const done = story.slice(0, part).reduce((a, c) => a + c.secs, 0) + spent, last = Math.floor(done * ASKS);
  for (let x = 1; x < cols - 1; x++) {
    let at = (last - (cols - 2 - x)) / ASKS, i = 0;
    while (at >= story[i].secs && i < part) at -= story[i++].secs;
    pen.dot(x, ticker, at < 0 || story[i].tunnel !== undefined ? LIT : DIM);
  }
}

export function CloseTheLaptop() {
  const { box, stage } = useStage(), wide = useWide(box, 600);
  const [name, setName] = useState<Story>("standby"), story = stories[name];
  const player = usePlayer(story, stage), { part, live, start } = player, plan = wide ? wideBoard : narrowBoard, now = story[part];

  return (
    <figure>
      <div ref={box} className="ink rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented className="on-mesh pointer-coarse:[&>button]:h-11" label="The app has" value={name} onChange={(v) => { setName(v); start(); }} options={[["standby", "With a standby"], ["spot", "Without one"]]} />
          <Key items={[["lit", "answered"], ["ring", "warm"], ["dim", "no answer"]]} />
        </div>
        <Stage of={stage}>
          <Board key={wide ? "wide" : "narrow"} cols={plan.cols} rows={plan.rows} scene={(pen, t) => paint(pen, t, plan, story, part, player.spent())} live={live} still={2.3} />
          <Label plan={plan} x={plan.mark[0] + 9} y={0}>Visitors</Label>
          <Label plan={plan} x={plan.mark[0] + 17} y={plan.mark[1] + 5}>Meshly</Label>
          <Label plan={plan} x={1} y={plan.ticker - 3}>Visitors' requests, the newest on the right</Label>
        </Stage>
        <ul className="relative mt-4 m-0! grid grid-cols-3 gap-2 text-center text-sm leading-5" aria-hidden>
          {["Laptop A", "Laptop B", "Laptop C"].map((who, i) => (
            <li key={who} className="min-w-0">
              <span className="block font-medium">{who}</span>
              <span className="inline-flex items-center gap-1.5 text-white/70"><i className="key-dot size-2!" data-kind={dotOf[now.at[i]]} />{says[now.at[i]]}</span>
            </li>
          ))}
        </ul>
        <Telling player={player} main={part === 0 ? ["Close the laptop", () => start(1)] : ["Open it and start again", () => start()]} />
      </div>
      <Caption>The order of events is the real one. The speed is not: each step is held long enough to read.</Caption>
    </figure>
  );
}

// --- two signs: what Meshly makes of silence, and of a tunnel that is gone

const signs: { quiet: boolean; cut: boolean; title: string; text: string }[] = [
  { quiet: false, cut: false, title: "All is well", text: "It serves." },
  { quiet: true, cut: false, title: "A hiccup, perhaps", text: "Nothing moves yet. Meshly waits longer." },
  { quiet: false, cut: true, title: "The line dropped", text: "It is there, and opens a new tunnel." },
  { quiet: true, cut: true, title: "It is gone", text: "Its apps move now." },
];
const DISC = [" ### ", "#####", "#####", "#####", " ### "];

export function TwoSigns() {
  const box = useRef<HTMLUListElement>(null), live = useInView(box);
  return (
    <figure>
      <ul ref={box} className="ink m-0! grid grid-cols-2 overflow-hidden rounded-2xl md:grid-cols-4">
        {signs.map(({ quiet, cut, title, text }, n) => (
          <li key={title} className={cn("min-w-0 border-white/10 p-4 max-[359px]:p-3 sm:p-5", n % 2 && "border-l", n > 1 && "border-t md:border-t-0", n > 0 && "md:border-l", n === 3 ? "bg-[#2563eb] text-white" : "text-white/80")}>
            <Board cols={17} rows={7} live={live} className="max-w-[170px]" scene={(pen, t) => {
              pen.fill(0, 0, 17, 7, NONE);
              [quiet, cut].forEach((out, i) => {
                const x = 1 + i * 9;
                DISC.forEach((row, v) => [...row].forEach((c, u) => c === "#" && pen.dot(x + u, 1 + v, out ? DIM : twinkle(x + u, v, t) ? RING : LIT)));
              });
            }} />
            <p className="m-0! mt-1! grid max-w-[170px] grid-cols-2 whitespace-nowrap text-xs leading-4 max-[359px]:text-[11px]"><span>{quiet ? "Quiet" : "Checks in"}</span><span className="pl-1">{cut ? "No tunnel" : "Tunnel"}</span></p>
            <p className="mt-5! text-md font-semibold leading-5 text-white">{title}</p>
            <p className="mt-1! text-sm leading-5">{text}</p>
          </li>
        ))}
      </ul>
      <Caption>Two signs of life, on two separate connections. Only when both are missing does Meshly act at once.</Caption>
    </figure>
  );
}

// --- three ways to be ready, over time

const STEPS = 40, SHUT = 13;
type Lane = (x: number, t: number, y: number) => Kind;
const busy: Lane = (x, t, y) => again(LIT, twinkle(x, y, t, 0.06)), warm: Lane = (x, t, y) => again(RING, twinkle(x, y, t, 0.06));
// A lane: what a computer does before the lid closes, and the turns after it.
const then = (...turns: [from: number, lane: Lane | Kind][]): Lane => (x, t, y) => { const at = [...turns].reverse().find(([from]) => x >= from)?.[1] ?? OFF; return typeof at === "function" ? at(x, t, y) : at; };
const loads: Lane = (x, t, y) => again(HALF, twinkle(x, y, t * 3, 0.3));

const ways: { name: string; text: string; alt: string; lanes: [string, Lane][] }[] = [
  { name: "Spot", text: "One copy. The cheapest, and the longest gap.", alt: "The first computer closes. Later a second one downloads and starts the app. Visitors get no answer until it serves.", lanes: [["Computer 1", then([0, busy], [SHUT, OFF])], ["Computer 2", then([0, OFF], [17, loads], [31, busy])], ["Visitors", then([0, busy], [SHUT, DIM], [31, busy])]] },
  { name: "Standby", text: "One serves, one waits. The gap is as long as it takes to be sure.", alt: "The first computer closes. The second was warm all along and serves soon after. Visitors get no answer for a short moment. A third computer then downloads the app and becomes the new standby.", lanes: [["Computer 1", then([0, busy], [SHUT, OFF])], ["Computer 2", then([0, warm], [17, busy])], ["Computer 3", then([0, OFF], [19, loads], [33, warm])], ["Visitors", then([0, busy], [SHUT, DIM], [17, busy])]] },
  { name: "Active", text: "Two to five copies all serve. Only requests sent to the lost copy fail.", alt: "The first computer closes and the second goes on serving. For a short moment some visitors get no answer. A third computer then downloads the app and serves too.", lanes: [["Computer 1", then([0, busy], [SHUT, OFF])], ["Computer 2", then([0, busy])], ["Computer 3", then([0, OFF], [19, loads], [33, busy])], ["Visitors", then([0, busy], [SHUT, (x, t, y) => (x % 2 ? DIM : busy(x, t, y))], [17, busy])]] },
];

export function ThreeWays() {
  const box = useRef<HTMLDivElement>(null), live = useInView(box), cols = useWide(box, 480) ? STEPS : 27; // fewer and larger dots on a phone
  return (
    <figure>
      <div ref={box} className="ink rounded-2xl p-4 sm:p-6">
        <Key items={[["lit", "serves, or answered"], ["ring", "warm"], ["half", "downloads and starts"], ["dim", "no answer"]]} />
        {ways.map(({ name, text, alt, lanes }) => (
          <div key={name} className="mt-5 border-t border-white/10 pt-5">
            <p className="m-0! flex flex-wrap items-baseline gap-x-3"><span className="text-lg font-semibold">{name}</span><span className="text-sm leading-5 text-white/70">{text}</span></p>
            <p className="sr-only">{alt}</p>
            <div className="mt-3 flex flex-col gap-1" aria-hidden>
              {lanes.map(([who, lane], y) => (
                <div key={who} className={cn("grid grid-cols-[76px_minmax(0,1fr)] items-center gap-3 text-xs sm:grid-cols-[92px_minmax(0,1fr)] sm:text-sm", who === "Visitors" ? "mt-1.5 font-medium text-white" : "text-white/70")}>
                  <span>{who}</span>
                  {/* The line writes itself once, from left to right. */}
                  <Board cols={cols} rows={1} live={live} still={99} scene={(pen, t) => { for (let i = 0; i < cols; i++) { const x = Math.floor((i * STEPS) / cols); pen.dot(i, 0, x < t * 16 ? lane(x, t, y * 9) : OFF); } }} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Caption>Time runs to the right. In each of the three, the first computer closes at the same moment. Not to scale: how long a download takes depends on the app and on the line.</Caption>
    </figure>
  );
}
