import { useRef, useState } from "react";
import { Button } from "../components/ui/button";
import { Segmented } from "../components/ui/choice";
import { cn } from "../lib/utils";
import { again, Board, DIM, GREY, HALF, LIT, NONE, RING, twinkle, useCalm, useInView, useWide, type Kind, type Pen, type Point, type Scene } from "./board";
import { Caption, Key } from "./parts";
import { Label, Stage, Telling, usePlayer, useStage, type Beat } from "./player";
import { box, MARK, shell } from "./sprites";

// The pictures of "How an app on a laptop gets a public address".

// wall is a router's side to the street: bricks, with a hole from one row to another.
const wall = (pen: Pen, x: number, w: number, from: number, to: number, hole?: [number, number], hit?: (y: number) => boolean) => {
  for (let y = from; y <= to; y++) {
    if (hole && y >= hole[0] && y <= hole[1]) continue;
    const row = y - from, split = Math.floor(row / 3) % 2 === 1;
    for (let i = 0; i < w; i++) pen.dot(x + i, y, row % 3 === 2 || (split && i === Math.floor(w / 2)) ? NONE : hit?.(y) ? LIT : GREY);
  }
};

// --- the hero: the whole world on one side, a house on the other, and a tunnel between them

// A globe that turns: its land is made of a few waves.
const globe = (pen: Pen, cx: number, cy: number, r: number, t: number) => {
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
    const u = (x - cx) / r, v = (y - cy) / r, d = Math.hypot(u, v);
    if (d > 1 + 0.5 / r) continue;
    if (d > 1 - 0.8 / r) { pen.dot(x, y, HALF); continue; }
    const lon = Math.atan2(u, Math.sqrt(1 - u * u - v * v)) + t * 0.28, lat = Math.asin(v);
    const land = Math.sin(lon * 2 + 0.6) * Math.cos(lat * 2.2 + 0.4) + 0.8 * Math.sin(lon * 3 - lat * 2.4 + 1.9) + 0.35 * Math.sin(lon * 5 + lat * 6);
    pen.dot(x, y, land > 0.28 ? again(LIT, twinkle(x, y, t, 0.03)) : land > 0.05 ? RING : NONE);
  }
};
// A house whose lit window is the app. h is its height, and about its width.
const house = (pen: Pen, x: number, y: number, w: number, h: number, t: number) => {
  const mid = (w - 1) / 2, roof = Math.round(h * 0.45), side = 2;
  for (let j = 0; j < roof; j++) for (let i = 0; i < w; i++) {
    const half = ((j + 1) / roof) * (mid + 0.5), d = Math.abs(i - mid);
    if (d <= half) pen.dot(x + i, y + j, d > half - 1.6 || j === roof - 1 ? GREY : NONE);
  }
  for (let j = roof; j < h; j++) for (let i = side; i < w - side; i++) pen.dot(x + i, y + j, i === side || i === w - 1 - side || j === h - 1 ? GREY : NONE);
  const ww = Math.max(5, Math.round(w * 0.32)), wh = Math.max(4, Math.round(h * 0.26));
  for (let j = 0; j < wh; j++) for (let i = 0; i < ww; i++) pen.dot(x + side + 2 + i, y + roof + 2 + j, again(LIT, twinkle(i, j + 60, t, 0.08)));
  const dw = Math.max(3, Math.round(w * 0.16)), dh = h - roof - 3;
  for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) pen.dot(x + w - side - 2 - dw + i, y + h - 1 - dh + j, i === 0 || i === dw - 1 || j === 0 ? GREY : NONE);
};
// Requests go to the house, answers come back: two in three are on their way in.
const traffic = (t: number) => (i: number): Kind => ((i - Math.floor(t * 13)) % 9 === 0 || (i + Math.floor(t * 9)) % 23 === 0 ? LIT : NONE);
const wideHero: Scene = (pen, t) => {
  globe(pen, 17.5, 17.5, 14, t);
  wall(pen, 55, 5, 1, 34, [14, 20]);
  pen.line([[33, 17], [37, 17]], (i) => ((i - Math.floor(t * 13)) % 4 === 0 ? LIT : HALF));
  pen.art(MARK, 39, 11, { "#": LIT });
  pen.tube([[55, 17], [66, 17]], HALF, 999, traffic(t));
  house(pen, 63, 6, 25, 25, t);
};
const narrowHero: Scene = (pen, t) => {
  globe(pen, 9, 15, 8, t);
  wall(pen, 21, 5, 1, 28, [12, 18]);
  pen.tube([[19, 15], [31, 15]], HALF, 999, traffic(t));
  house(pen, 29, 6, 16, 18, t);
};

export function Hero({ className }: { className?: string }) {
  const at = useRef<HTMLDivElement>(null), live = useInView(at), wide = useWide(at, 720);
  return (
    <div ref={at} role="img" aria-label="A turning globe on the left and a house with a lit window on the right, drawn in dots, with a brick wall between them. A tunnel goes from the house through the wall, and requests from the world travel in it." className={cn("ink overflow-hidden", className)}>
      {wide ? <Board key="wide" cols={90} rows={36} scene={wideHero} live={live} still={2.3} /> : <Board key="narrow" cols={46} rows={30} scene={narrowHero} live={live} still={2.3} />}
    </div>
  );
}

// --- turn it around: a call from outside ends at the router, one from inside doesn't

type Side = "outside" | "inside";
interface Chapter extends Beat { knocks?: "comes" | "dropped"; tunnel?: "opens" | "open" | "moved"; visit?: "asks" | "answered" }
const sides: Record<Side, Chapter[]> = {
  outside: [
    { secs: 4, title: "A visitor looks for the laptop", text: "The laptop has an address, but it only works at home. From outside there is just the router.", knocks: "comes" },
    { secs: 4.2, title: "The router drops the call", text: "Nobody at home asked for this, and the router can't know which device it is for. So it throws it away. That is its job.", knocks: "dropped" },
    { secs: 4.6, title: "You could open a port by hand", text: "That works on some routers, for people who know how. Where the internet provider shares one address among many homes, it doesn't work at all.", knocks: "dropped" },
  ],
  inside: [
    { secs: 3.8, title: "The laptop calls out", text: "It opens a connection to Meshly, as it does for every website. The router lets it through, and lets the answers back in.", tunnel: "opens" },
    { secs: 3.8, title: "The line stays open", text: "Over it, the laptop says which app it serves. This is a tunnel now: a road into the home that was opened from inside.", tunnel: "open" },
    { secs: 3.8, title: "A visitor comes to Meshly", text: "The app's address leads to Meshly, not to the laptop. Meshly looks for the tunnel that belongs to this name.", tunnel: "open", visit: "asks" },
    { secs: 4.4, title: "Down the tunnel and back", text: "The request goes down to the app, and the answer comes up the same way. Nothing in it tells the visitor where the laptop is.", tunnel: "open", visit: "answered" },
    { secs: 5, title: "The app moves, the address stays", text: "The laptop is gone, and another computer opens a tunnel under the same name. The next request goes there.", tunnel: "moved", visit: "answered" },
  ],
};

interface Plan { cols: number; rows: number; mark: Point; visitor: number[]; homes: [number[], number[]]; wall: number; walls: [Point, Point]; knock: Point[]; visit: Point[]; tunnels: [Point[], Point[]] }
const widePlan: Plan = {
  cols: 81, rows: 46, mark: [17, 4], visitor: [1, 26, 21, 13], homes: [[58, 7, 21, 13], [58, 29, 21, 13]], wall: 49, walls: [[4, 22], [26, 44]],
  knock: [[23, 32], [39, 32], [39, 13], [47, 13]], visit: [[11, 24], [11, 10], [15, 10]], tunnels: [[[57, 13], [34, 13]], [[57, 35], [43, 35], [43, 13], [34, 13]]],
};
const narrowPlan: Plan = {
  cols: 45, rows: 46, mark: [0, 4], visitor: [0, 28, 16, 13], homes: [[30, 7, 15, 12], [30, 29, 15, 12]], wall: 24, walls: [[4, 21], [26, 43]],
  knock: [[17, 33], [20, 33], [20, 13], [22, 13]], visit: [[7, 26], [7, 19]], tunnels: [[[29, 13], [17, 13]], [[29, 35], [20, 35], [20, 13], [17, 13]]],
};

function paint(pen: Pen, t: number, p: Plan, now: Chapter, spent: number) {
  const { tunnel, visit, knocks } = now, moved = tunnel === "moved", at = p.knock[3][1], served = moved ? 1 : 0;
  const open = (n: number) => tunnel !== undefined && n === served;
  p.walls.forEach(([from, to], n) => {
    const y = p.tunnels[n][0][1];
    wall(pen, p.wall, 3, from, to, open(n) ? [y - 2, y + 2] : undefined, (row) => !n && knocks === "dropped" && Math.abs(row - at) < 4 && Math.floor(t * 2.2) % 2 === 1);
  });
  pen.art(MARK, p.mark[0], p.mark[1], { "#": tunnel ? LIT : DIM });

  const [vx, vy, vw, vh] = p.visitor, happy = visit === "answered" && (!moved || spent > 1.8);
  box(pen, vx, vy, vw, vh, knocks || visit ? LIT : GREY, (u, v) => (v === 1 ? (u > 0 && u < 6 && u % 2 === 1 ? GREY : NONE) : happy && v > 2 && v < vh - 3 && u > 1 && u < vw - 4 ? (v % 2 ? again(LIT, twinkle(u, v, t, 0.06)) : NONE) : NONE));

  p.homes.forEach(([x, y, w, h], n) => {
    const here = n === served, off = moved ? n === 0 : n === 1 && !moved;
    // The app is a lit square on the screen of the computer that has it.
    box(pen, x, y, w, h, off ? DIM : here && (tunnel || knocks) ? (tunnel ? LIT : GREY) : GREY, (u, v) => {
      const a = Math.floor(w * 0.28), b = Math.floor(h * 0.25);
      if (u < a || u >= w - 2 - a || v < b || v >= h - 2 - b) return NONE;
      return n === 0 ? (moved ? NONE : again(LIT, twinkle(u, v, t, 0.06))) : moved ? again(LIT, twinkle(u, v, t, 0.06)) : NONE;
    });
  });

  // A call from outside: it gets as far as the router, and no further.
  if (knocks) pen.line(p.knock, (i) => (knocks === "comes" && i > spent * 26 ? undefined : (i - Math.floor(t * 15)) % 7 === 0 ? LIT : HALF));
  if (tunnel) {
    const fresh = tunnel === "opens" || moved, reach = fresh ? Math.max(0, spent - 0.5) * 26 : 999;
    pen.tube(p.tunnels[served], HALF, reach, (i) => (happy ? ((i + Math.floor(t * 14)) % 8 === 0 || (i - Math.floor(t * 14)) % 8 === 3 ? LIT : NONE) : tunnel === "opens" ? ((i - Math.floor(t * 14)) % 8 === 0 ? LIT : NONE) : NONE));
  }
  if (visit) pen.line(p.visit, (i) => ((i - Math.floor(t * 14)) % 7 === 0 || (happy && (i + Math.floor(t * 14)) % 7 === 3) ? LIT : HALF));
}

export function TurnAround() {
  const { box: frame, stage } = useStage(), wide = useWide(frame, 600), plan = wide ? widePlan : narrowPlan;
  const [side, setSide] = useState<Side>("outside"), story = sides[side], player = usePlayer(story, stage), { part, live, start } = player;
  const to = (s: Side) => { setSide(s); start(); };
  return (
    <figure>
      <div ref={frame} className="ink rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented className="on-mesh pointer-coarse:[&>button]:h-11" label="The call comes" value={side} onChange={to} options={[["outside", "From outside"], ["inside", "From inside"]]} />
          <Key items={[["lit", "a request, or what has it"], ["dim", "off"]]} />
        </div>
        <Stage of={stage}>
          <Board key={wide ? "wide" : "narrow"} cols={plan.cols} rows={plan.rows} scene={(pen, t) => paint(pen, t, plan, story[part], player.spent())} live={live} still={2.3} />
          <Label plan={plan} x={plan.mark[0] + 4} y={plan.mark[1] - 3}>Meshly</Label>
          <Label plan={plan} x={plan.visitor[0] + 1.5} y={plan.visitor[1] + plan.visitor[3] + 0.4}>Visitor</Label>
          <Label plan={plan} x={plan.wall + 1.5} y={0.6} center>Router</Label>
          <Label plan={plan} x={plan.homes[0][0] + 1} y={plan.homes[0][1] - 2.8}>Laptop</Label>
          <Label plan={plan} x={plan.homes[1][0] + 1} y={plan.homes[1][1] - 2.8}>{wide ? "Another computer" : "Another one"}</Label>
        </Stage>
        <Telling player={player} main={side === "outside" ? ["Call from inside instead", () => to("inside")] : ["Try it from outside", () => to("outside")]} />
      </div>
      <Caption>The order is the real one. The speed is not: each step is held long enough to read.</Caption>
    </figure>
  );
}

// --- the swap: a new tunnel opens before the old one closes

const SWAP = 12;
const swap = (cols: number): Scene => (pen, t) => {
  const s = t % SWAP, turn = Math.floor(t / SWAP) % 2, end = cols - 3, len = end - 2;
  [0, 1].forEach((n) => {
    const old = n === turn, y = 3 + n * 7;
    // The old one: no new requests from 6.5 s on, closed at 9. The new one: opens at 2.5 s, serves from 4.
    const reach = old ? (s < 9 ? 999 : len - (s - 9) * 60) : (s - 2.5) * 50;
    if (reach < 0) return;
    pen.tube([[2, y], [end, y]], old && s > 6.5 ? DIM : HALF, reach, (i) => {
      const born = t - i / 15, when = born - Math.floor(t / SWAP) * SWAP; // when this request was sent
      const sent = Math.floor(i - t * 15) % 7 === 0;
      return sent && (old ? when < 6.5 : when > 4) ? LIT : NONE;
    });
  });
};
export function Swap() {
  const at = useRef<HTMLDivElement>(null), live = useInView(at), cols = useWide(at, 560) ? 81 : 45;
  return (
    <figure>
      <div ref={at} className="ink rounded-2xl p-4 sm:p-6">
        <div className="flex justify-between text-sm leading-5 text-white/70" aria-hidden><span>Meshly</span><span>The computer</span></div>
        <p className="sr-only">Requests travel through one tunnel. A second tunnel opens next to it, and both carry requests. Then the first gets no new ones, empties, and closes.</p>
        <Board key={cols} className="mt-3" cols={cols} rows={14} scene={swap(cols)} live={live} still={5.6} />
      </div>
      <Caption>Each lit dot is a request. The new tunnel opens first. The old one gets no new requests, finishes those it has, and only then closes.</Caption>
    </figure>
  );
}

// --- a private network: your own servers, joined by a hub

interface Net { cols: number; rows: number; hub: number[]; size: [number, number]; web: Point; safe: Point; other: Point; data: [Point, Point]; spokes: { web: Point[]; safe: Point[]; other: Point[]; data: [Point[], Point[]] } }
const wideNet: Net = {
  cols: 81, rows: 46, hub: [33, 17, 15, 12], size: [21, 11], web: [1, 3], safe: [1, 18], other: [1, 33], data: [[59, 3], [59, 33]],
  spokes: { web: [[23, 8], [37, 8], [37, 15]], safe: [[23, 23], [31, 23]], other: [[23, 38], [37, 38], [37, 30]], data: [[[43, 15], [43, 8], [57, 8]], [[43, 30], [43, 38], [57, 38]]] },
};
const narrowNet: Net = {
  cols: 45, rows: 46, hub: [17, 17, 11, 12], size: [14, 11], web: [0, 3], safe: [0, 18], other: [0, 33], data: [[31, 3], [31, 33]],
  spokes: { web: [[15, 8], [19, 8], [19, 15]], safe: [[14, 23], [15, 23]], other: [[15, 38], [19, 38], [19, 30]], data: [[[25, 15], [25, 8], [29, 8]], [[25, 30], [25, 38], [29, 38]]] },
};

const join = (pen: Pen, t: number, net: Net, moved: boolean, since: number) => {
  const { spokes, size: [w, h], hub } = net, ready = since > 1.6, spot = moved ? 1 : 0;
  // A question goes from the website to the database, and its answer comes back.
  const ask = Math.floor(t / 1.6) % 2 === 0, far = spokes.web.length ? 21 : 0;
  const flow = (i: number, from: number) => ((ask ? i + from - Math.floor(t * 15) : i + from + Math.floor(t * 15)) % 9 === 0 ? LIT : NONE);
  pen.tube(spokes.web, HALF, 999, (i) => (ready ? flow(i, 0) : NONE));
  pen.tube(spokes.data[spot], HALF, (since - 0.5) * 40, (i) => (ready ? flow(i, far) : NONE));
  pen.tube(spokes.safe, HALF, 999, (i) => ((i + Math.floor(t * 7)) % 13 === 0 ? LIT : NONE));
  // Somebody else's server has a tunnel too, and its calls end at the gateway.
  pen.tube(spokes.other, DIM, 999, (i) => ((i - Math.floor(t * 9)) % 11 === 0 ? RING : NONE));
  box(pen, hub[0], hub[1], hub[2], hub[3], LIT, (u, v) => {
    const a = u - (hub[2] - 3) / 2, b = v - (hub[3] - 3) / 2, r = Math.hypot(a, b), turn = (Math.atan2(b, a) / Math.PI + 1 + t * 0.35) % 0.5;
    return r < 1.2 || (r > 2.4 && r < 4 && turn < 0.3) ? LIT : NONE;
  });
  const server = ([x, y]: Point, kind: "on" | "empty" | "other" | "moving", seed: number) => box(pen, x, y, w, h, kind === "on" ? LIT : kind === "other" ? GREY : kind === "moving" ? RING : DIM, (u, v) =>
    kind === "empty" || kind === "moving" || u < 2 || v < 2 || v > h - 4 ? NONE : kind === "other" ? (shell(u - 2, v - 2, w - 6, h - 5, 99, seed) ? GREY : NONE) : shell(u - 2, v - 2, w - 6, h - 5, 99, seed));
  server(net.web, "on", 3); server(net.safe, "on", 9); server(net.other, "other", 14);
  server(net.data[spot], since > 0.9 ? "on" : "moving", 6);
  server(net.data[1 - spot], "empty", 6);
};

export function OwnNetwork() {
  const { box: frame, stage } = useStage(), wide = useWide(frame, 600), live = useInView(stage), calm = useCalm(), net = wide ? wideNet : narrowNet;
  const [moved, setMoved] = useState(false), at = useRef<number | undefined>(-99), spot = net.data[moved ? 1 : 0];
  const scene: Scene = (pen, t) => { at.current ??= t; join(pen, t, net, moved, calm ? 99 : t - at.current); };
  const name = (p: Point, text: string) => <Label plan={net} x={p[0] + 1} y={p[1] - 2.7}>{text}</Label>;
  return (
    <figure>
      <div ref={frame} className="ink rounded-2xl p-4 sm:p-6">
        <Key items={[["lit", "your servers"], ["grey", "somebody else's"], ["dim", "a free computer"]]} />
        <p className="sr-only">Three servers of one owner, a website, a database and a backup, are each connected to a gateway in the middle. Requests from the website reach the database through it. Somebody else's server is connected to the same gateway, and reaches none of them.</p>
        <Stage of={stage}>
          <Board key={wide ? "wide" : "narrow"} cols={net.cols} rows={net.rows} scene={scene} live={live} still={2.3} />
          {name(net.web, "Website")}{name(net.safe, "Backup")}{name(net.other, wide ? "Somebody else's" : "Not yours")}{name(spot, "Database")}
          <Label plan={net} x={net.hub[0] + net.hub[2] + 0.5} y={net.hub[1] + 5}>Gateway</Label>
        </Stage>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-white/10 pt-5">
          <Button size="lg" className="min-h-11" onClick={() => { at.current = undefined; setMoved(!moved); }}>{moved ? "Move it back" : "Move the database"}</Button>
          <p className="m-0! flex min-h-[72px] min-w-0 flex-1 basis-56 items-center text-md leading-6 text-white/75 sm:min-h-12" aria-live="polite">{moved ? "It runs on another computer now, with a new tunnel. Its private address is the same, so the website finds it as before." : "The website finds the database at its private address."}</p>
        </div>
      </div>
    </figure>
  );
}
