import { useEffect, useReducer } from "react";
import type { Who } from "../lib/who";

// The landing page's two demos, as a small cloud in memory: machines with room, apps
// with copies on them, and a scheduler that puts each copy on a machine of its
// own. Nothing leaves the page. The rules, prices and warnings are Meshly's;
// the names are examples, and waits are shown sped up.

export type Mode = "spot" | "standby" | "active";
export type Size = "small" | "medium" | "large";
export type Page = "apps" | "new" | "app" | "machines" | "credits" | "usage" | "jobs" | "vps" | "sandboxes";
export type Step = "paste" | "fix" | "live" | "lose";
export type AppState = "building" | "starting" | "serving" | "moving" | "waiting" | "failed";

export const sizes: Record<Size, { label: string; about: string; mb: number; units: number }> = {
  small: { label: "Small", about: "0.5 core, 512 MB", mb: 512, units: 2 },
  medium: { label: "Medium", about: "1 core, 1 GB", mb: 1024, units: 4 },
  large: { label: "Large", about: "2 cores, 2 GB", mb: 2048, units: 8 },
};
export const modes: Record<Mode, { label: string; about: string }> = {
  spot: { label: "Spot", about: "One copy. It starts again elsewhere." },
  standby: { label: "Standby", about: "A warm copy takes over in seconds." },
  active: { label: "Active", about: "Two copies serve at once." },
};

export type Kind = "laptop" | "dark" | "mini" | "tower" | "server" | "rack";
export interface Machine { name: string; kind: Kind; at: string; os: string; gb: number; own: number; on: boolean; earned: number }
export interface Copy { on: string; primary: boolean; t: number } // t: ms since it was placed
export interface Move { from: string; to: string; took: string; how: string; when: string }
export interface App {
  name: string; src: string; repo: boolean; mode: Mode; size: Size; state: AppState; t: number;
  copies: Copy[]; moves: Move[]; start: string; db: string | null; lost: string; // db: null when it needs none
}
export interface Draft { link: string; error: string; reading: number; found: boolean; repo: string; own: boolean; name: string; start: string; db: string; size: Size; mode: Mode }
export interface State { who: Who; page: Page; app: string; mine: string; machines: Machine[]; apps: App[]; draft: Draft }

export type Act =
  | { do: "go"; page: Page; app?: string }
  | { do: "type"; link: string }
  | { do: "read" }
  | { do: "draft"; patch: Partial<Draft> }
  | { do: "deploy" }
  | { do: "save"; app: string; patch: Partial<Pick<App, "size" | "mode" | "db">> }
  | { do: "power"; machine: string }
  | { do: "run"; name: string; mode: Mode }
  | { do: "jump"; step: Step }
  | { do: "restart" }
  | { do: "tick"; ms: number };

const READ = 1200, LINE = 430, START = 1100;
export const WARM = 1300; // until a new copy is up
// TAKEOVER: the seconds a warm copy needs to take over, as measured again (the
// first test took 16.9 s). The demos play it at its real speed.
export const TAKEOVER = 3.5;
const MOVE = { warm: { play: TAKEOVER * 1000 }, cold: { play: TAKEOVER * 1000 } }; // ms. A cold start depends on the image, so it is shown without a number

export const samples: Record<Who, string> = { individuals: "github.com/marlow-goods/shop", businesses: "github.com/northfield/portal" };

export const newApp = (name: string, src: string, mode: Mode, on: string[], moves: Move[] = []): App => ({
  name, src, repo: false, mode, size: "small", state: "serving", t: 0, start: "", db: null, lost: "", moves,
  copies: on.map((m, i) => ({ on: m, primary: i === 0 || mode === "active", t: WARM })),
});
export const newMachine = (name: string, kind: Kind, at: string, os: string, gb: number, own: number, earned = 0): Machine => ({ name, kind, at, os, gb, own, earned, on: true });

const clouds: Record<Who, { machines: Machine[]; apps: App[] }> = {
  individuals: {
    machines: [
      newMachine("laptop-1", "laptop", "Home", "Windows 11", 8, 4.6, 1120), newMachine("den-nuc", "mini", "Home", "Fedora 43", 4, 1.4, 610), newMachine("server-3", "server", "Home", "Debian 13", 16, 6.1, 750),
      newMachine("laptop-2", "dark", "Dorm", "Ubuntu 24.04", 8, 3.9, 860), newMachine("game-pc", "tower", "Dorm", "Windows 11", 16, 8.4, 520), newMachine("old-thinkpad", "dark", "Dorm", "Linux Mint 22", 4, 2.2, 190),
      newMachine("macbook-air", "laptop", "Studio", "macOS 26", 16, 7.5, 330), newMachine("studio-pc", "tower", "Studio", "Windows 11", 16, 9.2, 940),
    ],
    apps: [
      newApp("checkout-api", "ghcr.io/marlow-goods/checkout:2.1", "standby", ["laptop-1", "server-3"], [
        { from: "den-nuc", to: "laptop-1", took: `${TAKEOVER} s`, how: "Standby took over", when: "2 h ago" },
        { from: "laptop-2", to: "den-nuc", took: `${TAKEOVER} s`, how: "Standby took over", when: "3 d ago" }]),
      newApp("docs-site", "library/nginx:1.27", "spot", ["den-nuc"]),
      newApp("image-resizer", "ghcr.io/marlow-goods/resizer:0.9", "active", ["server-3", "studio-pc"]),
      newApp("worker-queue", "ghcr.io/marlow-goods/worker:1.4", "spot", ["laptop-2"]),
    ],
  },
  businesses: {
    machines: [
      newMachine("rack-01", "rack", "Room A", "Debian 13", 64, 21), newMachine("rack-02", "rack", "Room A", "Debian 13", 64, 34), newMachine("server-05", "server", "Room A", "Debian 13", 32, 9),
      newMachine("rack-03", "rack", "Room B", "Ubuntu 24.04", 32, 12), newMachine("rack-04", "rack", "Room B", "Ubuntu 24.04", 32, 17.5), newMachine("server-06", "server", "Room B", "Ubuntu 24.04", 32, 11),
      newMachine("lab-server", "tower", "Office", "Fedora 43", 16, 6), newMachine("office-nuc", "mini", "Office", "Ubuntu 24.04", 8, 3.2),
    ],
    apps: [
      newApp("billing-api", "ghcr.io/northfield/billing:5.0", "active", ["rack-01", "rack-03"]),
      newApp("wiki", "ghcr.io/northfield/wiki:1.8", "standby", ["rack-02", "rack-04"], [{ from: "rack-01", to: "rack-02", took: `${TAKEOVER} s`, how: "Standby took over", when: "6 d ago" }]),
      newApp("reports", "ghcr.io/northfield/reports:3.2", "spot", ["lab-server"]),
      newApp("status-page", "library/nginx:1.27", "spot", ["office-nuc"]),
    ],
  },
};

const blank: Draft = { link: "", error: "", reading: -1, found: false, repo: "", own: false, name: "", start: "next dev", db: "", size: "small", mode: "standby" };

export const begin = (who: Who): State => ({ who, page: "new", app: "", mine: "", ...structuredClone(clouds[who]), draft: blank });

export const find = (s: State, name: string) => s.apps.find((a) => a.name === name);
const put = (s: State, name: string, patch: Partial<App>): State => ({ ...s, apps: s.apps.map((a) => (a.name === name ? { ...a, ...patch } : a)) });

// free: the memory a machine still has for apps, in MB.
export const free = (s: State, m: Machine) => Math.max(0, (m.gb - m.own) * 1024 - s.apps.reduce((sum, a) => sum + a.copies.filter((c) => c.on === m.name).length * sizes[a.size].mb, 0));
export const poolFree = (s: State) => s.machines.filter((m) => m.on).reduce((sum, m) => sum + free(s, m), 0);

// pick: a machine that is on, fits this size and has no copy of the app yet
// (every copy needs a machine of its own). As in the real scheduler
// (scheduler.go), one in a place without a copy wins; then a serving copy goes
// to a machine already in use, and a warm one to the emptiest.
function pick(s: State, size: Size, not: string[], primary = true) {
  const near = s.machines.filter((m) => not.includes(m.name)).map((m) => m.at);
  const score = (m: Machine) => (near.includes(m.at) ? -30 : 0) + (primary ? 10 * (1 - free(s, m) / (m.gb * 1024)) : free(s, m) / 4096);
  return s.machines.filter((m) => m.on && !not.includes(m.name) && free(s, m) >= sizes[size].mb).sort((a, b) => score(b) - score(a))[0]?.name;
}

// aged: what just happened to an app is history once something else does.
const aged = (a: App) => a.moves.map((m) => (m.when === "just now" ? { ...m, when: "earlier" } : m));

// copiesOf: serving and warm copies of each mode.
const copiesOf: Record<Mode, [number, number]> = { spot: [1, 0], standby: [1, 1], active: [2, 0] };
export const wants = (a: App) => copiesOf[a.mode][0] + copiesOf[a.mode][1];

// fill gives an app the copies its mode wants, as far as there is room.
function fill(s: State, name: string): State {
  const a = find(s, name);
  if (!a || !["starting", "serving", "waiting"].includes(a.state)) return s;
  const want = copiesOf[a.mode];
  let copies = a.copies, next = s;
  for (const primary of [true, false]) {
    while (copies.filter((c) => c.primary === primary).length < want[primary ? 0 : 1]) {
      const on = pick(next, a.size, copies.map((c) => c.on), primary);
      if (!on) break;
      copies = [...copies, { on, primary, t: 0 }];
      next = put(next, name, { copies });
    }
  }
  const up = copies.some((c) => c.primary);
  return put(next, name, up ? (a.state === "waiting" ? { state: "starting", t: 0 } : {}) : { state: "waiting", t: 0, moves: aged(a) });
}

// lose switches machines off, all at the same moment.
function lose(s: State, names: string[]): State {
  let next: State = { ...s, machines: s.machines.map((m) => (names.includes(m.name) ? { ...m, on: false } : m)) };
  for (const a of s.apps) {
    const gone = a.copies.filter((c) => names.includes(c.on)), first = gone.find((c) => c.primary);
    if (!gone.length) continue;
    const copies = a.copies.filter((c) => !names.includes(c.on)), other = copies.find((c) => c.primary && c.t >= WARM);
    if (!first || a.state !== "serving") next = fill(put(next, a.name, { copies }), a.name);
    else if (other) next = fill(put(next, a.name, { copies, lost: first.on, moves: [{ from: first.on, to: other.on, took: "0 s", how: "The other copy kept serving", when: "just now" }, ...a.moves] }), a.name);
    else next = put(next, a.name, { copies, state: "moving", t: 0, lost: first.on });
  }
  return next;
}

const back = (s: State, names: string[]): State => s.apps.reduce((next, a) => fill(next, a.name), { ...s, machines: s.machines.map((m) => (names.includes(m.name) ? { ...m, on: true } : m)) });

// moveOf: how a lost app comes back: its warm copy takes over, or a new one starts.
export const moveOf = (a: App) => (a.copies.some((c) => !c.primary && c.t >= WARM) ? MOVE.warm : MOVE.cold);

// lostFor: the seconds a moving app has been away, when a warm copy takes over.
export const lostFor = (a: App) => { const m = moveOf(a); return m === MOVE.warm ? Math.min(TAKEOVER, a.t / 1000).toFixed(1) : ""; };

function recover(s: State, a: App): State {
  const warm = a.copies.find((c) => !c.primary && c.t >= WARM), on = warm?.on ?? pick(s, a.size, []);
  if (!on) return put(s, a.name, { state: "waiting", t: 0, copies: [], moves: aged(a) });
  const move: Move = { from: a.lost, to: on, took: warm ? `${TAKEOVER} s` : "-", how: warm ? "Standby took over" : "A new copy started", when: "just now" };
  return fill(put(s, a.name, { state: "serving", t: 0, moves: [move, ...a.moves], copies: [{ on, primary: true, t: WARM }] }), a.name);
}

const build = (a: App) => [
  `Cloning ${a.src}, branch main`,
  "Found Next.js on Node 22, with npm",
  "$ npm ci",
  "added 312 packages in 9s",
  "$ npm run build",
  "Compiled successfully",
  "Image ready: 214 MB",
];

// visits: what its visitors ask for once it serves, one after the other.
const visits: [RegExp, string[]][] = [
  [/shop/, ["GET / 200 14 ms", "GET /photos/stoneware-cup.webp 200 3 ms", "GET /plants 200 11 ms", "POST /bag 201 22 ms", "GET /bag 200 9 ms", "GET /photos/honey.webp 200 3 ms", "POST /checkout 303 41 ms"]],
  [/portal/, ["GET /home 200 18 ms", "GET /rooms/today 200 12 ms", "POST /holidays 201 27 ms", "GET /news 200 9 ms", "GET /payslips/may 200 31 ms"]],
  [/./, ["GET / 200 8 ms", "GET /health 200 1 ms", "GET /api/items 200 16 ms", "POST /api/items 201 24 ms"]],
];
export const visitOf = (name: string, i: number) => { const v = visits.find(([is]) => is.test(name))![1]; return v[i % v.length]; };

// logOf: what the app's log says so far.
export function logOf(a: App): string[] {
  const lines = a.repo ? build(a) : [];
  if (a.state === "building") return lines.slice(0, Math.floor(a.t / LINE) + 1);
  const first = a.moves.at(-1)?.from ?? a.copies.find((c) => c.primary)?.on;
  if (a.state === "waiting" && !a.moves.length) return [...lines, "Waiting for a machine with room"];
  lines.push(`Starting${first && a.state !== "failed" ? ` on ${first}` : ""}`);
  if (a.start) lines.push(`$ ${a.start}`);
  if (a.state === "starting") return lines;
  if (a.state === "failed") return [...lines, "Error: DATABASE_URL is not set", "Exited with code 1"];
  lines.push("Listening on 0.0.0.0:8080");
  for (const m of [...a.moves].reverse()) lines.push(`${m.from} went offline`, `Serving from ${m.to}${m.how === "A new copy started" ? "" : ` after ${m.took}`}`);
  if (a.state === "moving") lines.push(`${a.lost} went offline`);
  if (a.state === "waiting") lines.push("Waiting for a machine with room");
  return lines;
}

function tick(s: State, ms: number): State {
  let next = s;
  if (s.draft.reading >= 0) {
    const reading = s.draft.reading + ms;
    next = { ...s, draft: { ...s.draft, ...(reading < READ ? { reading } : { reading: -1, found: true }) } };
  }
  for (const { name } of s.apps) {
    let a = find(next, name)!;
    const busy = ["building", "starting", "moving"].includes(a.state);
    if (!busy && a.copies.every((c) => c.t >= WARM)) continue;
    next = put(next, name, { t: busy ? a.t + ms : a.t, copies: a.copies.map((c) => (c.t < WARM ? { ...c, t: c.t + ms } : c)) });
    a = find(next, name)!;
    if (a.state === "building" && a.t >= LINE * build(a).length) next = fill(put(next, name, { state: "starting", t: 0 }), name);
    else if (a.state === "starting" && a.t >= START) {
      next = a.db === "" ? put(next, name, { state: "failed", t: 0, copies: [] }) : put(next, name, { state: "serving", t: 0, copies: a.copies.map((c) => (c.primary ? { ...c, t: WARM } : c)) });
    } else if (a.state === "moving" && a.t >= moveOf(a).play) next = recover(next, a);
  }
  return next;
}

export const pending = (s: State) => s.draft.reading >= 0 || s.apps.some((a) => ["building", "starting", "moving"].includes(a.state) || a.copies.some((c) => c.t < WARM));

// repoOf: owner/name from what people paste: an address, or just owner/name.
export function repoOf(link: string) {
  const m = /^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/.*)?$/i.exec(link.trim());
  return m && !/\./.test(m[1]) ? `${m[1]}/${m[2]}` : "";
}

const nameRe = /^[a-z]([a-z0-9-]{0,28}[a-z0-9])?$/;
export function nameProblem(s: State) {
  const n = s.draft.name;
  if (!nameRe.test(n)) return "Lowercase letters, digits or dashes, starting with a letter.";
  return n !== s.mine && find(s, n) ? `${n} is taken.` : "";
}

export const startFixed = (d: Draft) => !!d.start.trim() && !/\bdev\b/.test(d.start);
export const toFix = (d: Draft) => (startFixed(d) ? 0 : 1) + (d.db.trim() ? 0 : 1);

function read(s: State): State {
  const repo = repoOf(s.draft.link);
  if (!repo) return { ...s, draft: { ...s.draft, error: "Paste a GitHub link, like github.com/you/app." } };
  const name = repo.split("/")[1].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^[^a-z]+/, "").slice(0, 30).replace(/-+$/, "") || "app";
  return { ...s, draft: { ...blank, link: s.draft.link, repo, own: repo !== repoOf(samples[s.who]), name, reading: 0 } };
}

function deploy(s: State): State {
  if (nameProblem(s)) return s;
  const d = s.draft;
  const mine: App = { name: d.name, src: `github.com/${d.repo}`, repo: true, mode: d.mode, size: d.size, state: "building", t: 0, copies: [], moves: [], start: d.start, db: d.db.trim(), lost: "" };
  return { ...s, page: "app", app: mine.name, mine: mine.name, apps: [mine, ...s.apps.filter((a) => a.name !== s.mine && a.name !== mine.name)] };
}

// save changes a running app: a new copy serves before the old one stops, so
// an app that serves keeps serving.
function save(s: State, name: string, patch: Partial<App>): State {
  const a = find(s, name)!, stopped = a.state === "failed" || a.state === "waiting";
  const first = a.copies.find((c) => c.primary && c.t >= WARM) ?? a.copies.find((c) => c.primary);
  return fill(put(s, name, { ...patch, moves: aged(a), ...(stopped ? { state: "waiting", copies: [] } : a.state === "moving" ? {} : { copies: first ? [first] : [] }) }), name);
}

function jump(s: State, step: Step): State {
  const link = repoOf(s.draft.link) ? s.draft.link : samples[s.who];
  let next = begin(s.who);
  if (step === "paste") return { ...next, draft: { ...blank, link } };
  next = read({ ...next, draft: { ...blank, link } });
  next = { ...next, draft: { ...next.draft, reading: -1, found: true } };
  if (nameProblem(next)) next = { ...next, draft: { ...next.draft, name: `${next.draft.name}-2` } };
  if (step === "fix") return next;
  next = deploy({ ...next, draft: { ...next.draft, start: "next start", db: "postgres://demo" } });
  if (step === "live") return next;
  next = fill(put(next, next.mine, { state: "starting" }), next.mine);
  next = put(next, next.mine, { state: "serving", copies: find(next, next.mine)!.copies.map((c) => ({ ...c, t: WARM })) });
  return lose(next, [find(next, next.mine)!.copies[0].on]);
}

export function stepOf(s: State): Step | "" {
  if (s.page === "new") return s.draft.found ? "fix" : "paste";
  const a = s.page === "app" && s.app === s.mine ? find(s, s.mine) : undefined;
  return !a ? "" : a.moves.length || a.state === "moving" ? "lose" : "live";
}

export function demo(s: State, a: Act): State {
  switch (a.do) {
    case "tick": return tick(s, a.ms);
    case "type": return { ...s, draft: { ...s.draft, link: a.link, error: "" } };
    case "go": return { ...s, page: a.page, app: a.app ?? s.app, draft: a.page === "new" && s.page !== "new" ? blank : a.page === "new" ? { ...s.draft, found: false, reading: -1 } : s.draft };
    case "read": return read(s);
    case "draft": return { ...s, draft: { ...s.draft, ...a.patch } };
    case "deploy": return deploy(s);
    case "save": return save(s, a.app, a.patch);
    case "power": return (s.machines.find((m) => m.name === a.machine)?.on ? lose : back)(s, [a.machine]);
    case "run": return find(s, a.name) ? s : fill({ ...s, apps: [...s.apps, { ...newApp(a.name, "", a.mode, []), state: "waiting" }] }, a.name);
    case "jump": return jump(s, a.step);
    case "restart": return begin(s.who);
  }
}

// useCloud runs the app demo. Time passes only while something is on its way.
export function useCloud(who: Who) {
  const [s, act] = useReducer(demo, who, begin), busy = pending(s);
  useEffect(() => {
    if (!busy) return;
    let last = performance.now();
    const t = setInterval(() => { const now = performance.now(); act({ do: "tick", ms: Math.min(200, now - last) }); last = now; }, 80);
    return () => clearInterval(t);
  }, [busy]);
  return [s, act] as const;
}
