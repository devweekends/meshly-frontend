import { useRef, useState } from "react";
import { Segmented } from "../components/ui/choice";
import { cn } from "../lib/utils";
import { again, Board, DIM, GREY, HALF, LIT, NONE, RING, twinkle, useInView, useWide, type Kind, type Pen, type Point, type Scene } from "./board";
import { Caption, Key } from "./parts";
import { Label, Stage, Telling, usePlayer, useStage, type Beat } from "./player";
import { box, chip, shell, shellTakes, word } from "./sprites";

// The pictures of "Real virtual machines on servers that don't offer them".

const lit = (x: number, y: number, t: number): Kind => again(LIT, twinkle(x, y, t, 0.05));

// --- the hero: the same lab, standing on a chip or on software

interface Tower { w: number; screen: number; plate: number; chip: number; gap: number; letters: number; top: number }
// What holds the lab up is lit: the CPU itself under KVM, PVM where the CPU doesn't help.
const tower = (pen: Pen, t: number, x: number, kind: "KVM" | "PVM", { w, screen, plate, chip: ch, gap, letters, top }: Tower) => {
  const soft = kind === "PVM", plateY = top + screen + gap, chipY = plateY + plate + gap, text = 15 + 2 * letters;
  const iw = w - 6, ih = screen - 4, round = shellTakes(iw, ih, 4) + 2.5;
  box(pen, x, top, w, screen, GREY, (u, v) => (u > 1 && v > 0 && v <= ih ? shell(u - 2, v - 1, iw, ih, t % round, 4) : NONE));
  // Light rises from what does the work, up to the lab.
  const from = soft ? plateY - 1 : chipY - 1, to = top + screen;
  const lanes = w > 25 ? [3, 5, w - 6, w - 4] : [3, 6, w - 7, w - 4];
  box(pen, x, plateY, w, plate, soft ? LIT : HALF, (u, v) => (soft && w > 25 && (u < 1 || v < 1 || u > w - 4 || v > plate - 4) ? lit(u + x, v, t) : NONE));
  for (const lane of lanes) for (let y = to; y <= from; y++) {
    if (!soft && y >= plateY && y < plateY + plate && w <= 25) continue; // no room beside the letters
    pen.dot(x + lane, y, (y + lane + Math.floor(t * 8)) % 4 === 0 ? LIT : NONE);
  }
  word(pen, kind, x + Math.round((w - text) / 2), plateY + Math.round((plate - 7) / 2), letters, soft ? LIT : HALF);
  chip(pen, x + Math.round(w * 0.14), chipY, w - 2 * Math.round(w * 0.14), ch, (u, v) => (soft ? GREY : lit(u + x, v + 40, t)));
};
const big: Tower = { w: 35, screen: 13, plate: 11, chip: 4, gap: 2, letters: 2, top: 2 }, small: Tower = { w: 21, screen: 10, plate: 11, chip: 3, gap: 2, letters: 1, top: 2 };
const wideHero: Scene = (pen, t) => { tower(pen, t, 7, "KVM", big); tower(pen, t, 48, "PVM", big); };
const narrowHero: Scene = (pen, t) => { tower(pen, t, 2, "KVM", small); tower(pen, t, 26, "PVM", small); };

export function Hero({ className }: { className?: string }) {
  const at = useRef<HTMLDivElement>(null), live = useInView(at), wide = useWide(at, 720);
  return (
    <div ref={at} role="img" aria-label="Two towers drawn in dots, each with the same terminal on top. The left one stands on a plate that says KVM and a lit chip: the processor does the work. The right one stands on a lit plate that says PVM and a grey chip: software does the work." className={cn("ink overflow-hidden", className)}>
      {wide ? <Board key="wide" cols={90} rows={36} scene={wideHero} live={live} still={6} /> : <Board key="narrow" cols={49} rows={32} scene={narrowHero} live={live} still={6} />}
    </div>
  );
}

// --- two roads: what happens when a program in the lab asks its kernel for something

type Leg = "straight" | "to switcher" | "to kernel";
interface Chapter extends Beat { leg?: Leg; back?: boolean; asks?: boolean; works?: boolean; page?: boolean; list?: "read" | "copied" }
const roads: Record<"kvm" | "pvm", Chapter[]> = {
  kvm: [
    { secs: 3.4, title: "A program wants to open a file", text: "For that it needs its kernel. So it makes a system call, as every program does many times a second.", asks: true },
    { secs: 3.6, title: "The CPU hands it over", text: "The CPU knows that this is a virtual machine. It goes from the program to the lab's kernel by itself. The server's kernel hears nothing of it.", leg: "straight", works: true },
    { secs: 3.4, title: "The answer goes back", text: "The same short way.", leg: "straight", back: true, asks: true },
    { secs: 4, title: "Now it wants more memory", text: "The lab's kernel writes a new line in its page table, the list that says where each piece of memory is.", works: true, page: true },
    { secs: 4.6, title: "The CPU reads two lists", text: "The server has a list of its own, for the machine as a whole. The CPU reads both together, so nobody has to copy anything.", page: true, list: "read" },
  ],
  pvm: [
    { secs: 3.4, title: "A program wants to open a file", text: "For that it needs its kernel. So it makes a system call, as every program does many times a second.", asks: true },
    { secs: 3.8, title: "The call lands in the server", text: "To this CPU, the whole lab machine is an ordinary program, its kernel too. So the call goes to the server's kernel, to a small piece of PVM called the switcher.", leg: "to switcher" },
    { secs: 3.6, title: "The switcher passes it on", text: "It enters the lab's kernel, and that does the work. The rest of the server's kernel isn't needed.", leg: "to kernel", works: true },
    { secs: 4, title: "The answer takes the same road", text: "From the lab's kernel to the switcher, and from there to the program. That is the detour every call makes.", leg: "to kernel", back: true, asks: true },
    { secs: 4, title: "Now it wants more memory", text: "The lab's kernel writes a new line in its page table, as before. But this CPU never reads that table.", works: true, page: true },
    { secs: 4.8, title: "PVM keeps a shadow", text: "It sees the change, and writes it into a second table, the shadow. That is the one the CPU reads. Every change is made twice.", page: true, list: "copied" },
  ],
};

interface Plan { cols: number; rows: number; lab: number[]; program: number[]; kernel: number[]; server: number[]; switcher: number[]; chip: number[]; table: Point; list: Point; cells: Point }
const widePlan: Plan = { cols: 81, rows: 48, lab: [2, 2, 77, 19], program: [7, 6, 26, 12], kernel: [48, 6, 26, 12], server: [2, 26, 77, 12], switcher: [33, 29, 15, 6], chip: [24, 42, 33, 5], table: [55, 9], list: [55, 29], cells: [7, 4] };
const narrowPlan: Plan = { cols: 45, rows: 52, lab: [0, 2, 45, 19], program: [3, 6, 16, 12], kernel: [26, 6, 16, 12], server: [0, 27, 45, 13], switcher: [12, 30, 11, 7], chip: [10, 45, 25, 5], table: [29, 9], list: [29, 31], cells: [6, 4] };

// A table: a grid of lines, some written. The one that is new comes last.
const written = (i: number, j: number) => (i * 5 + j * 3) % 7 < 4;
const NEW: Point = [3, 1];
const table = (pen: Pen, [x, y]: Point, [cw, ch]: Point, t: number, full: Kind, fresh?: Kind) => {
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const isNew = i === NEW[0] && j === NEW[1];
    pen.dot(x + i * 2, y + j * 2, isNew ? fresh ?? DIM : written(i, j) ? again(full, twinkle(i + x, j + y, t, 0.04)) : DIM);
  }
};

function paint(pen: Pen, t: number, p: Plan, road: "kvm" | "pvm", now: Chapter, spent: number) {
  const soft = road === "pvm", run = (i: number) => (i - Math.floor(t * 16)) % 7 === 0, reach = spent * 34;
  const [kx, ky, kw, kh] = p.kernel, [px, py, pw, ph] = p.program, [sx, sy, sw, sh] = p.switcher;
  box(pen, p.lab[0], p.lab[1], p.lab[2], p.lab[3], HALF);
  box(pen, p.server[0], p.server[1], p.server[2], p.server[3], GREY);
  box(pen, px, py, pw, ph, now.asks ? LIT : GREY, (u, v) => (u > 0 && v > 0 && v < ph - 3 ? shell(u - 1, v - 1, pw - 4, ph - 4, 99, 2) : NONE));
  box(pen, kx, ky, kw, kh, now.works ? LIT : GREY);
  if (soft) box(pen, sx, sy, sw, sh, now.leg ? LIT : RING, (u, v) => (now.leg && (u + v + Math.floor(t * 10)) % 4 === 0 ? LIT : NONE));
  chip(pen, p.chip[0], p.chip[1], p.chip[2], p.chip[3], (u, v) => (soft ? GREY : lit(u, v, t)));

  // The system call, on its way there or back.
  const mid = py + Math.floor(ph / 2), down = px + Math.floor(pw / 2), in1 = sy + Math.floor(sh / 2), up = Math.max(kx + 1, sx + sw + 1);
  const straight: Point[] = [[px + pw, mid], [kx - 1, mid]], there: Point[] = [[down, py + ph], [down, in1], [sx - 1, in1]], on: Point[] = [[sx + sw, in1], [up, in1], [up, ky + kh]];
  const walk = (points: Point[], from = 0) => pen.line(points, (i) => (i + from > reach ? undefined : run(i + from) ? LIT : HALF));
  const turn = (points: Point[]) => [...points].reverse();
  if (now.leg === "straight") walk(now.back ? turn(straight) : straight);
  if (now.leg === "to switcher") walk(there);
  if (now.leg === "to kernel") { if (now.back) { walk(turn(on)); walk(turn(there), 24); } else { pen.line(there, () => HALF); walk(on); } }

  // Page tables: the lab's own, and the server's, which is PVM's shadow of it or a list of its own.
  const [tx, ty] = p.table, ly = p.list[1], [cw, ch] = p.cells, spine = tx + 2 * (cw - 1) - 2, foot = ly + 2 * (ch - 1) + 1, [cx, cy, cpw] = p.chip;
  const blink = Math.floor(t * 3) % 2 ? LIT : RING;
  table(pen, p.table, p.cells, t, RING, now.page ? (now.list ? LIT : spent > 0.8 ? blink : undefined) : undefined);
  const copied = soft && now.list === "copied" && spent > 1.6;
  table(pen, p.list, p.cells, t, soft ? RING : HALF, copied ? LIT : undefined);
  if (now.list) {
    const toCPU: Point[] = [[spine, foot + 1], [spine, cy + 1], [cx + cpw, cy + 1]];
    pen.line([[spine, ty + 2 * ch], [spine, ly - 2]], (i) => (soft && i > spent * 14 ? undefined : run(i) ? LIT : HALF));
    if (!soft || spent > 2.2) pen.line(toCPU, (i) => (run(i) ? LIT : HALF));
  }
}

export function TwoRoads() {
  const { box: frame, stage } = useStage(), wide = useWide(frame, 600), plan = wide ? widePlan : narrowPlan;
  const [road, setRoad] = useState<"kvm" | "pvm">("kvm"), story = roads[road], player = usePlayer(story, stage), { part, live, start } = player;
  const other = road === "kvm" ? "pvm" : "kvm", to = (r: "kvm" | "pvm") => { setRoad(r); start(); };
  return (
    <figure>
      <div ref={frame} className="ink rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented className="on-mesh pointer-coarse:[&>button]:h-11" label="The server has" value={road} onChange={to} options={[["kvm", "KVM"], ["pvm", "PVM"]]} />
          <Key items={[["lit", "at work"], ["grey", "not involved"]]} />
        </div>
        <Stage of={stage} className="mt-6">
          <Board key={wide ? "wide" : "narrow"} cols={plan.cols} rows={plan.rows} scene={(pen, t) => paint(pen, t, plan, road, story[part], player.spent())} live={live} still={2.3} />
          <Label plan={plan} x={plan.lab[0] + 2} y={plan.lab[1] - 0.6}>The lab's machine</Label>
          <Label plan={plan} x={plan.program[0] + 1.5} y={plan.program[1] - 0.6}>Program</Label>
          <Label plan={plan} x={plan.kernel[0] + 1.5} y={plan.kernel[1] - 0.6}>Its kernel</Label>
          <Label plan={plan} x={plan.server[0] + 2} y={plan.server[1] - 0.6}>The server's kernel</Label>
          {road === "pvm" && <Label plan={plan} x={plan.switcher[0] + plan.switcher[2] / 2} y={plan.switcher[1] + plan.switcher[3] + 0.3} center>Switcher</Label>}
          <Label plan={plan} x={plan.table[0] + plan.cells[0] - 0.5} y={plan.table[1] + plan.cells[1] * 2 - 0.6} center>Page table</Label>
          <Label plan={plan} x={plan.list[0] + plan.cells[0] - 0.5} y={plan.list[1] + plan.cells[1] * 2 - 0.4} center>{road === "pvm" ? "Shadow" : "Its own list"}</Label>
          <Label plan={plan} x={plan.chip[0] + plan.chip[2] / 2} y={plan.chip[1] - 2.6} center>{road === "pvm" ? "CPU, no virtualization" : "CPU, with virtualization"}</Label>
        </Stage>
        <Telling player={player} main={[`See it with ${other.toUpperCase()}`, () => to(other)]} />
      </div>
      <Caption>Simplified: a real call touches more than this. What matters is the road it takes, and how many tables have to change.</Caption>
    </figure>
  );
}

// --- what the agent finds on a computer, and what it makes of it

const finds: { title: string; runs: string; text: string; chip: Kind; plate: Kind; lab: boolean }[] = [
  { title: "The CPU helps", runs: "KVM and Firecracker", text: "On many laptops, on physical servers, and on rented ones whose provider passes it on. Labs go here first.", chip: LIT, plate: HALF, lab: true },
  { title: "Only PVM is there", runs: "PVM and Cloud Hypervisor", text: "On a rented server whose owner has installed PVM's kernel.", chip: GREY, plate: LIT, lab: true },
  { title: "Neither", runs: "No labs here", text: "Apps run as before. The agent says what is missing, and what would help.", chip: GREY, plate: DIM, lab: false },
];
export function OneLook() {
  const at = useRef<HTMLUListElement>(null), live = useInView(at);
  return (
    <figure>
      <ul ref={at} className="ink m-0! grid overflow-hidden rounded-2xl sm:grid-cols-3">
        {finds.map(({ title, runs, text, chip: c, plate, lab }, n) => (
          <li key={title} className={cn("grid min-w-0 grid-cols-[88px_minmax(0,1fr)] gap-x-5 border-white/10 p-5 sm:block", n && "border-t sm:border-l sm:border-t-0")}>
            <Board cols={17} rows={17} live={live} still={4} className="max-w-[128px]" scene={(pen, t) => {
              pen.fill(0, 0, 17, 17, NONE);
              if (lab) box(pen, 1, 0, 15, 8, GREY, (u, v) => (u && v ? shell(u - 1, v - 1, 10, 4, (t + n * 2) % 6, 5 + n) : NONE));
              for (let j = 0; j < 2; j++) for (let i = 0; i < 15; i++) pen.dot(1 + i, 9 + j, again(plate, twinkle(i, j + n * 7, t, 0.05)));
              chip(pen, 3, 13, 11, 4, (u, v) => again(c, twinkle(u, v + n * 7, t, 0.05)));
            }} />
            <div className="sm:mt-5">
              <p className="m-0! text-lg font-semibold leading-6">{title}</p>
              <p className="m-0! text-sm font-medium leading-5 text-[var(--mesh-dot)]">{runs}</p>
              <p className="mt-2! text-sm leading-5 text-white/75">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}
