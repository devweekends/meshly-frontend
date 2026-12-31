import { useEffect, useReducer } from "react";
import type { Who } from "../lib/who";
import { begin, demo, find, lostFor, newApp, newMachine, pending, wants, WARM, type App, type Kind, type Machine, type Mode, type State } from "./demo-state";

// The machines game: a cloud that starts with three machines and one app too
// many. Machines come from a tray, join the network and take work; apps go
// where the scheduler puts them (demo-state.ts). Four goals, the last a storm:
// machines drop at random, and the score is the share of visits answered.
// Only the page plays: no visit, machine or storm here is real.

export const MAX = 10, MOST_APPS = 8, STORM = 20000;
const JOIN = 1500, AWAY = 6500;

// holds: how many small copies fit in what its owner shares.
export const devices: Record<Kind, { word: string; label: string; gb: number; holds: number }> = {
  laptop: { word: "laptop", label: "Laptop", gb: 8, holds: 2 },
  dark: { word: "laptop", label: "Laptop", gb: 8, holds: 2 },
  mini: { word: "mini", label: "Mini PC", gb: 8, holds: 2 },
  tower: { word: "desktop", label: "Desktop", gb: 16, holds: 3 },
  server: { word: "server", label: "Server", gb: 32, holds: 4 },
  rack: { word: "rack", label: "Rack", gb: 64, holds: 6 },
};
export const tray: Record<Who, Kind[]> = { individuals: ["laptop", "mini", "tower", "server"], businesses: ["server", "rack", "tower", "mini"] };

export interface Spot { x: number; y: number } // shares of the board's width and height
export type Place = number | Spot; // one of the board's own places, or where it was dropped
export interface Storm { left: number; next: number; asked: number; answered: number; down: Record<string, number> }
// Tile: one copy of an app, as something to look at. on: its machine, or null
// while no machine has it: then it is with the network.
export interface Tile { id: string; app: string; on: string | null }
export interface Game {
  who: Who; cloud: State; tiles: Tile[]; places: Record<string, Place>; joining: Record<string, number>;
  made: number; goal: number; dropped: boolean; storm: Storm | null; score: number | null; best: number; seed: number;
}
export type Play =
  | { do: "add"; kind: Kind; place: Place }
  | { do: "remove"; name: string }
  | { do: "move"; name: string; place: Place }
  | { do: "power"; name: string }
  | { do: "app" }
  | { do: "mode"; app: string; mode: Mode }
  | { do: "storm" }
  | { do: "reset" }
  | { do: "tick"; ms: number };

const start: Record<Who, { machines: [string, Kind, number][]; apps: App[]; more: [string, Mode][] }> = {
  individuals: {
    machines: [["laptop-1", "laptop", 2], ["laptop-2", "dark", 1], ["server-3", "server", 2]],
    apps: [newApp("storefront", "", "standby", ["laptop-1", "server-3"]), newApp("photo-api", "", "active", ["laptop-2", "server-3"]), newApp("chat-bot", "", "spot", ["laptop-1"]), { ...newApp("notes", "", "spot", []), state: "waiting" }],
    more: [["game-hub", "standby"], ["blog", "spot"], ["invoices", "active"], ["forum", "standby"]],
  },
  businesses: {
    machines: [["rack-01", "rack", 2], ["server-02", "server", 1], ["server-03", "server", 2]],
    apps: [newApp("payments", "", "standby", ["rack-01", "server-03"]), newApp("portal", "", "active", ["server-02", "server-03"]), newApp("reports", "", "spot", ["rack-01"]), { ...newApp("wiki", "", "spot", []), state: "waiting" }],
    more: [["crm", "standby"], ["intranet", "spot"], ["hr-app", "active"], ["status", "standby"]],
  },
};

const device = (name: string, kind: Kind, holds = devices[kind].holds): Machine => newMachine(name, kind, name, "", devices[kind].gb, devices[kind].gb - holds / 4);
export const holds = (m: Machine) => Math.round((m.gb - m.own) * 4);

export const fresh = (who: Who): Game => seat({
  tiles: start[who].apps.flatMap((a) => a.copies.map((c, i) => ({ id: `${a.name}-${i}`, app: a.name, on: c.on }))),
  who, cloud: { ...begin(who), machines: start[who].machines.map(([n, k, h]) => device(n, k, h)), apps: structuredClone(start[who].apps) },
  places: Object.fromEntries(start[who].machines.map(([n], i) => [n, i])),
  joining: {}, made: 3, goal: 0, dropped: false, storm: null, score: null, best: 0, seed: Math.floor(Math.random() * 1e9) + 1,
});

const short = (a: App) => a.copies.length < wants(a);
const up = (g: Game) => g.cloud.apps.every((a) => a.state === "serving") && !pending(g.cloud) && !Object.keys(g.joining).length;
export const moving = (g: Game) => !!g.storm || !!Object.keys(g.joining).length || pending(g.cloud);
export const lastJoined = (g: Game) => Object.keys(g.joining).at(-1);

const cloud = (g: Game, a: Parameters<typeof demo>[1]): Game => ({ ...g, cloud: demo(g.cloud, a) });

function arrive(g: Game): Game {
  const next = start[g.who].more.find(([n]) => !find(g.cloud, n));
  return next && g.cloud.apps.length < MOST_APPS ? cloud(g, { do: "run", name: next[0], mode: next[1] }) : g;
}

// flip switches a machine off or on. What happened before is history then.
function flip(g: Game, name: string): Game {
  const apps = g.cloud.apps.map((a) => ({ ...a, moves: a.moves.map((m) => ({ ...m, when: "earlier" })) }));
  return cloud({ ...g, cloud: { ...g.cloud, apps } }, { do: "power", machine: name });
}
const isOn = (g: Game, name: string) => !!g.cloud.machines.find((m) => m.name === name)?.on;
const without = <T,>(of: Record<string, T>, name: string) => Object.fromEntries(Object.entries(of).filter(([k]) => k !== name));

function weather(g: Game, ms: number): Game {
  const s = g.storm!, apps = g.cloud.apps, serving = apps.filter((a) => a.state === "serving").length;
  const storm = { ...s, left: s.left - ms, next: s.next - ms, asked: s.asked + apps.length * ms, answered: s.answered + serving * ms, down: Object.fromEntries(Object.entries(s.down).map(([k, t]) => [k, t - ms])) };
  let next: Game = { ...g, storm };
  const back = Object.keys(storm.down).filter((n) => storm.left <= 0 || storm.down[n] <= 0);
  for (const n of back) { if (!isOn(next, n)) next = flip(next, n); storm.down = without(storm.down, n); }
  if (storm.left <= 0) {
    const score = Math.round((storm.answered / Math.max(1, storm.asked)) * 1000) / 10;
    return { ...next, storm: null, score, best: Math.max(score, g.best), goal: g.goal === 3 ? 4 : g.goal };
  }
  if (storm.next <= 0 && storm.left > 2500) {
    const seed = (g.seed * 48271) % 2147483647, r = seed / 2147483647, open = next.cloud.machines.filter((m) => m.on);
    storm.next = 1500 + r * 1000;
    if (open.length > 2) { const m = open[Math.floor(r * 997) % open.length]; storm.down = { ...storm.down, [m.name]: AWAY }; next = flip(next, m.name); }
    next = { ...next, seed };
  }
  return { ...next, storm };
}

function tick(g: Game, ms: number): Game {
  let next = cloud(g, { do: "tick", ms });
  for (const [n, t] of Object.entries(g.joining)) next = t + ms < JOIN ? { ...next, joining: { ...next.joining, [n]: t + ms } } : cloud({ ...next, joining: without(next.joining, n) }, { do: "power", machine: n });
  return next.storm ? weather(next, ms) : next;
}

// goals: each is met by what the cloud does, not by which button was pressed.
function goals(g: Game): Game {
  if (g.storm) return g;
  if (g.goal === 0 && up(g)) return arrive(arrive({ ...g, goal: 1 }));
  if (g.goal === 1 && up(g) && !g.cloud.apps.some(short)) return { ...g, goal: 2, dropped: false };
  if (g.goal === 2 && g.dropped && up(g)) return { ...g, goal: 3 };
  return g;
}

export const play = (g: Game, a: Play): Game => { const next = act(g, a); return next === g ? g : seat(next); };

// seat gives every copy its tile. A tile whose machine went away goes to the
// app's next copy; with no copy to go to, one waits at the network. New tiles
// start there too, and leave with the next tick.
function seat(g: Game): Game {
  const tiles = g.cloud.apps.flatMap((a): Tile[] => {
    const mine = g.tiles.filter((t) => t.app === a.name), free = a.copies.map((c) => c.on).filter((m) => !mine.some((t) => t.on === m));
    const out = mine.flatMap((t): Tile[] => (t.on && a.copies.some((c) => c.on === t.on) ? [t] : free.length ? [{ ...t, on: free.shift()! }] : a.state === "moving" || a.state === "waiting" ? [{ ...t, on: null }] : []));
    const ids = new Set(out.map((t) => t.id)), id = () => { let i = 0; while (ids.has(`${a.name}-${i}`)) i++; ids.add(`${a.name}-${i}`); return `${a.name}-${i}`; };
    for (const _ of free) out.push({ id: id(), app: a.name, on: null });
    if (!out.length) out.push({ id: id(), app: a.name, on: null });
    // One is enough to wait for a machine.
    let waits = 0;
    return a.copies.length ? out : out.filter((t) => t.on || !waits++);
  });
  return { ...g, tiles };
}

function act(g: Game, a: Play): Game {
  switch (a.do) {
    case "add": {
      if (g.cloud.machines.length >= MAX) return g;
      const made = g.made + 1, name = `${devices[a.kind].word}-${g.who === "businesses" ? String(made).padStart(2, "0") : made}`;
      return { ...g, made, places: { ...g.places, [name]: a.place }, joining: { ...g.joining, [name]: 0 }, cloud: { ...g.cloud, machines: [...g.cloud.machines, { ...device(name, a.kind), on: false }] } };
    }
    case "remove": {
      const off = isOn(g, a.name) ? flip(g, a.name) : g;
      return { ...off, places: without(off.places, a.name), joining: without(off.joining, a.name), storm: off.storm && { ...off.storm, down: without(off.storm.down, a.name) }, cloud: { ...off.cloud, machines: off.cloud.machines.filter((m) => m.name !== a.name) } };
    }
    case "move": return { ...g, places: { ...g.places, [a.name]: a.place } };
    case "power": {
      if (a.name in g.joining) return g;
      const off = isOn(g, a.name);
      return goals({ ...flip(g, a.name), dropped: g.dropped || off, storm: g.storm && { ...g.storm, down: without(g.storm.down, a.name) } });
    }
    case "app": return arrive(g);
    case "mode": return cloud(g, { do: "save", app: a.app, patch: { mode: a.mode } });
    case "storm": return g.storm ? g : { ...g, storm: { left: STORM, next: 900, asked: 0, answered: 0, down: {} } };
    case "reset": return { ...fresh(g.who), best: g.best };
    case "tick": return goals(tick(g, a.ms));
  }
}

export const goalText = (g: Game) => {
  const what = g.who === "businesses" ? "server" : "machine", late = g.cloud.apps.find((a) => a.state === "waiting");
  if (g.storm) return `${g.who === "businesses" ? "Servers" : "Machines"} are dropping. Click them back on.`;
  return [late ? `${late.name} needs a ${what}. Drag one in.` : "Your new machine is taking work.", "Two more apps came in. Make room.", `Switch a ${what} off. Its apps move.`, "Now survive a storm.", `You answered ${g.score}% of visits.`][g.goal];
};

// news: the last thing that happened, and its seconds when a warm copy took over.
export function news(g: Game): [string, string] {
  const { apps } = g.cloud, [joining] = Object.keys(g.joining).slice(-1), [down] = Object.keys(g.storm?.down ?? {});
  const warm = (a: App) => (a.mode === "standby" ? "warm copy" : "second copy");
  if (g.storm) return [down ? `${down} dropped.` : "Every machine is on.", ""];
  if (joining) return [`${joining} is joining.`, ""];
  for (const a of apps) if (a.state === "moving") return [`${a.lost} is gone. ${lostFor(a) ? `${a.name}'s warm copy takes over.` : `${a.name} starts again elsewhere, shown sped up.`}`, lostFor(a) && `${lostFor(a)} s`];
  for (const a of apps) if (a.state === "starting") return [`${a.name} starts on ${a.copies.find((c) => c.primary)?.on}.`, ""];
  for (const a of apps) if (a.state === "waiting") return [`${a.name} waits for room.`, ""];
  for (const a of apps) if (short(a)) return [`${a.name} has no room for its ${warm(a)}.`, ""];
  for (const a of apps) { const m = a.moves[0]; if (m?.when === "just now") return m.took === "0 s" ? [`${m.from} is gone. ${a.name} never stopped.`, "0 s"] : m.how === "Standby took over" ? [`${a.name} is back on ${m.to}.`, m.took] : [`${a.name} is back on ${m.to}.`, ""]; }
  for (const a of apps) { const c = a.copies.find((x) => x.t < WARM); if (c) return [`${a.name}'s ${warm(a)} starts on ${c.on}.`, ""]; }
  return ["Every app is up.", ""];
}

// nextMove: what the demo does when it plays itself. after: ms to wait first.
export type Turn = { do: "wait"; after: number } | { do: "add"; kind: Kind; after: number } | { do: "power"; name: string; after: number } | { do: "storm"; after: number } | { do: "reset"; after: number };
export function nextMove(g: Game, keep: boolean): Turn {
  const { machines, apps } = g.cloud, off = machines.find((m) => !m.on && !(m.name in g.joining));
  if (g.storm) return off ? { do: "power", name: off.name, after: 250 } : { do: "wait", after: 200 };
  if (moving(g)) return { do: "wait", after: 250 };
  if (apps.some(short)) {
    if (off) return { do: "power", name: off.name, after: 900 };
    if (machines.length < MAX) return { do: "add", kind: tray[g.who][[0, 2, 1, 3][Math.max(0, machines.length - 3) % 4]], after: 900 };
    return { do: "reset", after: 3000 };
  }
  if (off) return { do: "power", name: off.name, after: 2600 };
  if (g.goal === 2) return { do: "power", name: apps[0].copies.find((c) => c.primary)!.on, after: 1200 };
  // It goes into its storm with a few machines to spare.
  if (g.goal === 3) return machines.length < 7 ? { do: "add", kind: tray[g.who][machines.length % 4], after: 500 } : { do: "storm", after: 1200 };
  return keep ? { do: "storm", after: 6000 } : { do: "reset", after: 5000 };
}

export function useGame(who: Who) {
  const [g, act] = useReducer(play, who, fresh), busy = moving(g);
  useEffect(() => {
    if (!busy) return;
    let last = performance.now();
    const t = setInterval(() => { const now = performance.now(); act({ do: "tick", ms: Math.min(200, now - last) }); last = now; }, 80);
    return () => clearInterval(t);
  }, [busy]);
  return [g, act] as const;
}
