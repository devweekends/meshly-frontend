import { ArrowRight, CloudLightning, Plus, RotateCcw, X } from "lucide-react";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Unit } from "./dots";
import { cn } from "../lib/utils";
import type { Who } from "../lib/who";
import { AppIcon, AppScene } from "./app-face";
import { AutopilotButton, useAutopilot, useTime } from "./autopilot";
import { Computer, type Screen } from "./computer";
import { DitherField } from "./dither-field";
import { lostFor, modes, WARM, type App, type Copy, type Kind, type Machine, type Mode } from "./demo-state";
import { Logo } from "./logo";
import { devices, goalText, holds, MAX, MOST_APPS, moving, news, nextMove, tray, useGame, type Place, type Spot } from "./mesh-game";
import { Segmented } from "./ui/choice";

// The machines game (its rules are in mesh-game.ts). Take a machine from the
// tray, drop it on the board, and it joins the network and takes work. Click a
// machine to switch it off or on; drag it to move it, or back to the tray to
// remove it. Every drag has a click or a key that does the same. Apps are tiles:
// each copy sits on its machine, and travels when that machine goes away.

const turns: Record<Kind, number> = { laptop: 18, dark: -14, mini: -20, tower: 24, server: -20, rack: 20 };

// The board's own places: around the network, in the order they fill up.
const wide: Spot[] = [[0.15, 0.17], [0.85, 0.17], [0.5, 0.83], [0.15, 0.83], [0.85, 0.83], [0.325, 0.17], [0.675, 0.17], [0.11, 0.5], [0.89, 0.5], [0.325, 0.83], [0.675, 0.83], [0.5, 0.17]].map(([x, y]) => ({ x, y }));
const slim: Spot[] = [[0.15, 0.125], [0.85, 0.125], [0.5, 0.875], [0.15, 0.875], [0.85, 0.875], [0.5, 0.125], [0.15, 0.37], [0.85, 0.37], [0.15, 0.625], [0.85, 0.625]].map(([x, y]) => ({ x, y }));

const doing = (c: Copy): Screen => (c.t < WARM ? "starting" : c.primary ? "app" : "warm");
const said: Record<Screen, string> = { app: "serving", warm: "warm copy", starting: "starting", none: "" };

// shelf: the places for apps under a machine, one for each copy it has room for.
const GAP = 4, TILE = 36;
const shelf = (n: number, thin: boolean) => { const [size, cols] = thin ? (n <= 2 ? [28, 2] : n === 4 ? [22, 2] : [22, 3]) : n <= 3 ? [36, 3] : n === 4 ? [31, 4] : [25, 3], c = Math.min(n, cols), r = Math.ceil(n / cols); return { size, cols: c, w: c * size + (c - 1) * GAP, h: r * size + (r - 1) * GAP }; };

// Tile: one copy of an app. When its place changes for another reason than
// somebody moving the machine, it travels there.
function Tile({ x, y, size, seat, name, is, label, dim }: { x: number; y: number; size: number; seat: string; name: string; is: Screen; label?: string; dim: boolean }) {
  const el = useRef<HTMLSpanElement>(null), was = useRef({ seat, x, y, s: size / TILE }), s = size / TILE;
  useLayoutEffect(() => {
    const o = was.current, e = el.current;
    was.current = { seat, x, y, s };
    if (!e || o.seat === seat || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const run = e.getAnimations()[0], m = run && new DOMMatrix(getComputedStyle(e).transform), a = m ? { x: m.e, y: m.f, s: m.a } : o;
    run?.cancel();
    const far = Math.hypot(x - a.x, y - a.y), at = (px: number, py: number, k: number) => `translate(${px}px, ${py}px) scale(${k})`;
    e.animate([{ transform: at(a.x, a.y, a.s) }, { transform: at((a.x + x) / 2, (a.y + y) / 2 - far * 0.12, Math.max(a.s, s) * (far > 60 ? 1.35 : 1)) }, { transform: at(x, y, s) }], { duration: far > 60 ? 820 : 260, easing: "cubic-bezier(0.45, 0, 0.2, 1)" });
  });
  return (
    <span ref={el} aria-hidden className={cn("pointer-events-none absolute left-0 top-0 z-10 block transition-opacity duration-200", dim && "opacity-30")} style={{ width: TILE, height: TILE, margin: -TILE / 2, transform: `translate(${x}px, ${y}px) scale(${s})` }}>
      <span className={cn("relative block", seat === "net" && "app-wait")}>
        <AppIcon name={name} is={is} className="size-9" />
        {label && <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#0a0f20] px-1.5 text-xs font-medium text-white">{label}</span>}
      </span>
    </span>
  );
}

// named sets machines' names in the code face, as everywhere else.
function named(text: string, names: string[]): ReactNode {
  if (!names.length) return text;
  return text.split(new RegExp(`(${[...names].sort((a, b) => b.length - a.length).join("|")})`)).map((t, i) => (i % 2 ? <span key={i} className="font-mono text-[0.92em]">{t}</span> : t));
}

const chip = "press inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-white/15 px-3 text-sm font-medium text-white outline-none hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[var(--mesh-dot)] disabled:opacity-40 pointer-coarse:h-11 [&_svg]:size-3.5";

interface Drag { kind: Kind; name?: string; x: number; y: number; bx: number; by: number; over: boolean } // x, y in the whole game; bx, by on the board

export function MeshDemo({ who }: { who: Who }) {
  const [g, act] = useGame(who);
  const [picked, pick] = useState(""), [drag, setDrag] = useState<Drag | null>(null), [size, setSize] = useState({ w: 0, h: 0 });
  const box = useRef<HTMLDivElement>(null), board = useRef<HTMLUListElement>(null);
  const touched = useRef(false), dropped = useRef(false);
  const { machines, apps } = g.cloud, org = who === "businesses", full = machines.length >= MAX;

  useLayoutEffect(() => {
    const el = board.current;
    if (!el) return;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Where things are, in pixels of the board.
  const thin = size.w < 640, slots = thin ? slim : wide, cell = thin ? { w: 88, h: 148 } : { w: 148, h: 184 };
  const pic = (thin ? cell.w : cell.w - 16) * 0.84, tall = (m: Machine) => 4 + pic + 26 + shelf(holds(m), thin).h + 6;
  const hub = { x: size.w / 2, y: size.h / 2 };
  const at = (p: Place): Spot => { const s = typeof p === "number" ? slots[p % slots.length] : p; return { x: Math.min(size.w - cell.w / 2, Math.max(cell.w / 2, s.x * size.w)), y: s.y * size.h }; };
  const spot = (m: Machine) => (drag?.name === m.name ? { x: drag.bx, y: drag.by } : at(g.places[m.name] ?? 0));
  const near = (a: Spot, b: Spot) => Math.abs(a.x - b.x) < cell.w * 0.86 && Math.abs(a.y - b.y) < cell.h * 0.8;
  const inHub = (a: Spot) => Math.abs(a.x - hub.x) < cell.w / 2 + 34 && Math.abs(a.y - hub.y) < cell.h / 2 + 26;
  const others = (name?: string) => machines.filter((m) => m.name !== name).map((m) => at(g.places[m.name] ?? 0));
  // free: the board's nearest empty place, or the next one in its order.
  const free = (from?: Spot, name?: string) => {
    const open = slots.map((_, i) => i).filter((i) => !others(name).some((o) => near(at(i), o)));
    return (from ? open.sort((a, b) => Math.hypot(at(a).x - from.x, at(a).y - from.y) - Math.hypot(at(b).x - from.x, at(b).y - from.y)) : open)[0] ?? 0;
  };
  // land: where a machine dropped here ends up. Never on another one.
  const land = (p: Spot, name?: string): Place => {
    const c = { x: Math.min(size.w - cell.w / 2, Math.max(cell.w / 2, p.x)), y: Math.min(size.h - cell.h / 2, Math.max(cell.h / 2, p.y)) };
    return inHub(c) || others(name).some((o) => near(c, o)) ? free(c, name) : { x: c.x / size.w, y: c.y / size.h };
  };

  // grab starts a drag: at once with a mouse, after a short hold with a finger
  // (so that a swipe still scrolls the page).
  const grab = (e: PointerEvent<HTMLElement>, kind: Kind, name?: string) => {
    if (e.button || !box.current || !board.current) return;
    const touch = e.pointerType !== "mouse", id = e.pointerId, x0 = e.clientX, y0 = e.clientY;
    const b0 = board.current.getBoundingClientRect(), from = name ? at(g.places[name]) : null;
    const dx = from ? b0.left + from.x - x0 : 0, dy = from ? b0.top + from.y - y0 : 0;
    let last: Drag | null = null;
    const show = (x: number, y: number) => {
      const b = board.current!.getBoundingClientRect(), p = box.current!.getBoundingClientRect();
      last = { kind, name, x: x - p.left, y: y - p.top, bx: x + dx - b.left, by: y + dy - b.top, over: x > b.left && x < b.right && y > b.top && y < b.bottom };
      setDrag(last);
    };
    const hold = touch ? setTimeout(() => show(x0, y0), 220) : undefined;
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== id) return;
      if (!last && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      if (!last && touch) return end();
      show(ev.clientX, ev.clientY);
    };
    const still = (ev: TouchEvent) => { if (last) ev.preventDefault(); };
    const end = () => {
      clearTimeout(hold);
      removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", end); removeEventListener("touchmove", still);
      setDrag(null);
    };
    const up = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== id) return;
      const d = last;
      end();
      if (!d) return;
      dropped.current = true; // the click that follows is the end of the drag
      setTimeout(() => { dropped.current = false; }, 60);
      if (d.over) act(name ? { do: "move", name, place: land({ x: d.bx, y: d.by }, name) } : { do: "add", kind, place: land({ x: d.bx, y: d.by }) });
      else if (name) act({ do: "remove", name });
    };
    addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", end); addEventListener("touchmove", still, { passive: false });
  };
  const click = (f: () => void) => () => { if (!dropped.current) f(); };
  const keys = (e: KeyboardEvent, m: Machine) => {
    const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key], p = spot(m);
    if (step) { e.preventDefault(); const to = { x: p.x + step[0] * 24, y: p.y + step[1] * 24 }; act({ do: "move", name: m.name, place: { x: Math.min(1 - cell.w / 2 / size.w, Math.max(cell.w / 2 / size.w, to.x / size.w)), y: Math.min(1 - cell.h / 2 / size.h, Math.max(cell.h / 2 / size.h, to.y / size.h)) } }); }
    else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); act({ do: "remove", name: m.name }); }
  };

  // Left alone, it plays itself. A board that somebody built is never cleared.
  // On a screen too small for all of it, the board is what has to be in view.
  const auto = useAutopilot(box, [box, board], async (hand) => {
    const t = nextMove(live.current.g, touched.current);
    await hand.wait(t.after);
    if (t.do === "add") {
      await hand.go(`[data-kind=${t.kind}]`);
      hand.carry(<span className="block w-24"><Computer kind={t.kind} off={false} show="none" app="" turn={turns[t.kind]} /></span>);
      await hand.wait(200);
      const place = live.current.free(), p = live.current.at(place), b = board.current!.getBoundingClientRect();
      await hand.go({ x: b.left + p.x, y: b.top + p.y });
      act({ do: "add", kind: t.kind, place });
      hand.carry(null);
      await hand.wait(700);
    } else if (t.do === "power") await hand.press(`[data-machine="${t.name}"]`);
    else if (t.do === "storm") await hand.press("[data-auto=storm]");
    else if (t.do === "reset") act({ do: "reset" });
  });
  useTime(auto.live && moving(g), act);
  const live = useRef({ g, free, at });
  live.current = { g, free, at };

  // How each machine is joined: the best of what it does.
  const links = machines.map((m) => {
    const p = spot(m), here = apps.flatMap((a) => a.copies.filter((c) => c.on === m.name).map((c) => ({ app: a.name, is: doing(c), serving: c.primary && c.t >= WARM && a.state === "serving" })));
    const cy = p.y - tall(m) / 2 + 4 + pic * 0.55, dx = p.x - hub.x, dy = cy - hub.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, r = thin ? 34 : 46;
    // A cable ends where it meets the machine and its shelf, not on them.
    const edge = p.y + (dy < 0 ? 1 : -1) * (tall(m) / 2 + 4) - hub.y, share = Math.max((Math.abs(dx) - cell.w * (thin ? 0.46 : 0.42)) / (Math.abs(dx) || 1), dy ? edge / dy : 0);
    const q = Math.max(r + 4, len * Math.min(1, share));
    const mine = !picked || here.some((h) => h.app === picked);
    return { m, p, here, mine, x1: hub.x + ux * r, y1: hub.y + uy * r, x2: hub.x + ux * q, y2: hub.y + uy * q, joining: m.name in g.joining };
  });
  // Where the tiles are: on their machine's shelf, or above the network.
  const loose = g.tiles.filter((t) => !t.on);
  const tiles = g.tiles.map((t) => {
    const dim = !!picked && picked !== t.app, m = t.on ? machines.find((x) => x.name === t.on) : undefined;
    if (!m) { const i = loose.indexOf(t), gap = loose.length > 3 ? 38 : 62; return { t, dim, is: "none" as Screen, seat: "net", size: thin ? 28 : 36, x: hub.x + (i - (loose.length - 1) / 2) * gap, y: hub.y - (thin ? 54 : 68), label: loose.length > 3 ? undefined : t.app }; }
    const p = spot(m), s = shelf(holds(m), thin), i = g.tiles.filter((x) => x.on === m.name).indexOf(t), c = apps.find((a) => a.name === t.app)?.copies.find((x) => x.on === m.name);
    return { t, dim, is: c ? doing(c) : "none" as Screen, seat: `${m.name} ${i}`, size: s.size, x: p.x - s.w / 2 + s.size / 2 + (i % s.cols) * (s.size + GAP), y: p.y - tall(m) / 2 + 4 + pic + 26 + s.size / 2 + Math.floor(i / s.cols) * (s.size + GAP) };
  });
  const [text, figure] = news(g), upNow = apps.filter((a) => a.state === "serving").length, names = machines.map((m) => m.name);
  const score = g.storm && g.storm.asked ? Math.round((g.storm.answered / g.storm.asked) * 100) : 100;

  return (
    <div ref={box} data-rest={!auto.live || undefined} className="relative select-none rounded-2xl border border-white/12 bg-[#0a0f20] text-white" onPointerDownCapture={(e) => { if (!(e.target as Element).closest("[data-autopilot]")) touched.current = true; }} onKeyDownCapture={(e) => { if (e.key !== "Tab" && !(e.target as Element).closest("[data-autopilot]")) touched.current = true; }}>
      <div className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-3 border-b border-white/12 px-4 py-3 sm:px-5">
        <span className="flex shrink-0 gap-1.5" role="img" aria-label={`Goal ${Math.min(4, g.goal + 1)} of 4`}>{[0, 1, 2, 3].map((i) => <span key={i} className={cn("size-2 rounded-full", i < g.goal ? "bg-[var(--mesh-dot)]" : i === g.goal ? "border-[1.5px] border-[var(--mesh-dot)]" : "bg-[var(--mesh-off)]")} />)}</span>
        <p className="min-w-0 text-base font-medium max-sm:flex-1 sm:text-md" aria-live={auto.on ? "off" : "polite"}>{goalText(g)}</p>
        <div className="flex items-center gap-2 max-sm:w-full sm:ml-auto">
          {g.storm ? (
            <span className="flex items-baseline gap-4 pr-1 text-sm text-white/70" role="timer"><span><span className="figure text-2xl leading-none text-[var(--mesh-dot)]">{Math.ceil(g.storm.left / 1000)}</span> <Unit>s</Unit> left</span><span><span className="figure text-2xl leading-none text-white">{score}%</span> answered</span></span>
          ) : (
            <>
              {g.goal === 4 && <Link to={org ? "/signup?org=" : "/signup"} className={cn(chip, "border-transparent bg-accent hover:bg-primary-hover")}>{org ? "Create your cloud" : "Get started"}<ArrowRight aria-hidden /></Link>}
              <button type="button" data-auto="storm" onClick={() => act({ do: "storm" })} className={cn(chip, g.goal === 3 && "border-transparent bg-accent hover:bg-primary-hover")}><CloudLightning aria-hidden />{g.score == null ? "Storm" : "Storm again"}</button>
            </>
          )}
          <span className="ml-auto flex gap-2 sm:ml-0">
            <button type="button" onClick={() => { act({ do: "reset" }); pick(""); touched.current = false; }} aria-label="Start over" title="Start over" className={cn(chip, "w-8 justify-center px-0 pointer-coarse:w-11")}><RotateCcw aria-hidden /></button>
            <AutopilotButton auto={auto} className="border-white/15 text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[var(--mesh-dot)]" />
          </span>
        </div>
      </div>

      <div className="grid md:grid-cols-[212px_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)]">
        <div className="relative border-white/12 p-3 max-md:border-b md:border-r md:p-4">
          <p className="mb-3 flex items-baseline justify-between text-sm font-medium">{org ? "Servers" : "Machines"}<span className="text-xs font-normal text-white/60">{full ? "The board is full" : <><span className="pointer-coarse:hidden">Drag one in</span><span className="hidden pointer-coarse:inline">Tap or drag</span></>}</span></p>
          <div className="grid grid-cols-4 gap-2 md:grid-cols-2">
            {tray[who].map((k) => (
              <button key={k} type="button" data-kind={k} disabled={full} onPointerDown={(e) => grab(e, k)} onContextMenu={(e) => e.preventDefault()} onClick={click(() => act({ do: "add", kind: k, place: free() }))} aria-label={`Add a ${devices[k].label.toLowerCase()}, room for ${devices[k].holds} copies`}
                className="press group flex cursor-grab flex-col items-center gap-1 rounded-xl border border-white/12 bg-white/[0.03] px-1 pb-2.5 pt-1 text-xs outline-none [-webkit-touch-callout:none] hover:border-[var(--mesh-dot)] hover:bg-white/[0.07] focus-visible:outline-2 focus-visible:outline-[var(--mesh-dot)] disabled:cursor-default disabled:opacity-40">
                <span className="block w-14 md:w-16"><Computer kind={k} off={false} show="none" app="" turn={turns[k]} /></span>
                <span className="font-medium">{devices[k].label}</span>
                <span className="flex gap-1" aria-hidden>{Array.from({ length: devices[k].holds }, (_, i) => <span key={i} className="size-1.5 rounded-full bg-[var(--mesh-dot)]/60" />)}</span>
              </button>
            ))}
          </div>
          {drag?.name && <div className={cn("absolute inset-2 grid items-end justify-center rounded-xl border border-dashed pb-3 bg-[#0a0f20]/90 text-sm font-medium", drag.over ? "border-white/25 text-white/70" : "border-[var(--mesh-dot)] text-white")} aria-hidden>Drop here to remove</div>}
        </div>

        <div className="relative flex flex-col md:col-start-2 md:row-span-2 md:row-start-1">
          <ul ref={board} aria-label="The network" className="mesh-board relative min-h-[640px] flex-1 lg:min-h-[600px]">
            {g.storm && <li aria-hidden className="pointer-events-none absolute inset-0"><DitherField shape="top" className="dither-mesh absolute" /></li>}
            <svg aria-hidden className="pointer-events-none absolute inset-0 size-full" fill="none" strokeWidth="3.4" strokeLinecap="round" strokeDasharray="0 8">
              {links.map((l) => <line key={l.m.name} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} className={cn("transition-opacity duration-200", !l.mine && "opacity-25")} stroke={l.here.some((h) => h.serving) ? "#3b6fd8" : l.here.length ? "#3a4f86" : "var(--mesh-off)"} opacity={l.m.on || l.joining ? 1 : 0.35} />)}
              {drag && !drag.name && drag.over && <line x1={hub.x} y1={hub.y} x2={drag.bx} y2={drag.by} stroke="var(--mesh-dot)" />}
            </svg>
            {links.flatMap((l, i) => (l.joining ? [{ app: "join", back: true }] : l.here.filter((h) => h.serving).map((h) => ({ app: h.app, back: false }))).map((h, k) => (
              <i key={`${l.m.name}-${h.app}`} aria-hidden className={cn("packet", !l.mine && "opacity-0!")} style={{ left: h.back ? l.x2 : l.x1, top: h.back ? l.y2 : l.y1, ["--dx" as string]: `${(h.back ? -1 : 1) * (l.x2 - l.x1)}px`, ["--dy" as string]: `${(h.back ? -1 : 1) * (l.y2 - l.y1)}px`, animationDelay: `${-((i * 530 + k * 910) % 2600)}ms` }} />
            )))}
            <li className="pointer-events-none absolute grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl border border-white/15 bg-[#0e1530] sm:size-[72px]" style={{ left: hub.x, top: hub.y }}>
              <Logo className="size-7 sm:size-9" /><span className="sr-only">Meshly</span>
            </li>
            {size.w > 0 && links.map(({ m, p, here, mine, joining }) => {
              const lap = m.kind === "laptop" || m.kind === "dark", main = here.find((h) => h.app === picked) ?? here.find((h) => h.is === "app") ?? here[0], held = drag?.name === m.name, room = holds(m), s = shelf(room, thin);
              return (
                <li key={m.name} className={cn("absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-200", held && "z-20", !mine && "opacity-40", held && !drag!.over && "opacity-50")} style={{ left: p.x, top: p.y, width: cell.w, height: tall(m) }}>
                  <button type="button" data-machine={m.name} aria-pressed={m.on} aria-describedby="mesh-keys" onPointerDown={(e) => grab(e, m.kind, m.name)} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => keys(e, m)} onClick={click(() => act({ do: "power", name: m.name }))}
                    aria-label={`${m.name}: ${joining ? "joining" : m.on ? here.map((x) => `${x.app} ${said[x.is]}`).join(", ") || "has room" : "off"}`}
                    className={cn("rise group flex size-full flex-col items-center rounded-2xl pt-1 text-xs outline-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-[var(--mesh-dot)]", !thin && "px-2", held ? "cursor-grabbing" : "cursor-pointer")}>
                    <span className="block w-full"><Computer kind={m.kind} off={!m.on && !joining} show={main?.is ?? "none"} app={main?.app ?? ""} turn={turns[m.kind]} /></span>
                    <span className={cn("mb-1.5 max-w-full truncate rounded-full bg-[#0a0f20] px-1 font-mono leading-5 transition-colors duration-150 group-hover:bg-accent group-hover:text-white", !thin && "px-2", m.on || joining ? "text-white" : "text-white/60")}>{m.name}</span>
                    <span className="relative grid" style={{ width: s.w, height: s.h, gap: GAP, gridTemplateColumns: `repeat(${s.cols}, ${s.size}px)` }} aria-hidden>
                      {Array.from({ length: room }, (_, i) => <span key={i} className={cn("rounded-[28%] border border-dashed bg-[#0a0f20] transition-opacity duration-200", m.on ? "border-[#33457a]" : "border-[#33457a] opacity-40")} style={{ width: s.size, height: s.size }} />)}
                      {!m.on && <span className="absolute inset-0 grid place-items-center"><span className="rounded-full bg-[#0a0f20] px-2 leading-5 text-white/75">{joining ? "Joining" : lap ? "Closed" : "Off"}</span></span>}
                    </span>
                  </button>
                  {!m.on && !joining && !held && <button type="button" onClick={() => act({ do: "remove", name: m.name })} aria-label={`Remove ${m.name}`} title="Remove" className="absolute right-0 top-0 grid size-7 place-items-center rounded-full border border-white/20 bg-[#0e1530] text-white/80 outline-none hover:bg-accent hover:text-white focus-visible:outline-2 focus-visible:outline-[var(--mesh-dot)] pointer-coarse:size-11 pointer-coarse:-right-2 pointer-coarse:-top-3"><X className="size-3.5" aria-hidden /></button>}
                </li>
              );
            })}
            {size.w > 0 && tiles.map(({ t, ...at }) => <Tile key={t.id} name={t.app} {...at} />)}
          </ul>
          <p id="mesh-keys" className="sr-only">Press Enter to switch it off or on, the arrow keys to move it, Delete to remove it.</p>
          <div className="flex min-h-14 items-center gap-3 border-t border-white/12 px-4 py-2 sm:px-5">
            {figure && <span className="figure shrink-0 text-2xl leading-8 text-[var(--mesh-dot)]">{figure}</span>}
            <p className="min-w-0 text-sm text-white/75" aria-live={auto.on || g.storm ? "off" : "polite"}>{named(text, names)}</p>
          </div>
        </div>

        <div className="border-white/12 p-3 max-md:border-t md:col-start-1 md:row-start-2 md:border-r md:border-t md:p-4">
          <p className="mb-2 flex items-baseline justify-between text-sm font-medium">Apps up<span className="figure text-2xl leading-none">{upNow}/{apps.length}</span></p>
          <ul className="flex flex-col gap-0.5">
            {apps.map((a) => (
              <li key={a.name}>
                <button type="button" aria-expanded={picked === a.name} onClick={() => pick(picked === a.name ? "" : a.name)} className={cn("flex h-9 w-full items-center gap-2.5 rounded-lg px-1.5 text-left text-sm outline-none hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[var(--mesh-dot)] pointer-coarse:h-11", picked === a.name && "bg-white/8")}>
                  <AppIcon name={a.name} is={a.state === "serving" ? "app" : a.state === "starting" ? "starting" : "none"} className="size-6" /><span className="truncate font-medium">{a.name}</span><span className="ml-auto shrink-0 text-xs text-white/60">{status(a)}</span>
                </button>
                {picked === a.name && (
                  <div className="flex flex-col items-start gap-2 px-1 py-2">
                    <AppScene name={a.name} live={a.state === "serving"} className={cn("h-[88px] rounded-lg transition-opacity duration-200", a.state !== "serving" && "opacity-30")} />
                    <Segmented label={`Reliability of ${a.name}`} value={a.mode} onChange={(mode) => act({ do: "mode", app: a.name, mode })} className="on-mesh [&>button]:px-2.5" options={(Object.keys(modes) as Mode[]).map((m) => [m, modes[m].label])} />
                    <span className="px-1 text-xs text-white/65">{modes[a.mode].about}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {apps.length < MOST_APPS && <button type="button" onClick={() => act({ do: "app" })} className={cn(chip, "mt-2")}><Plus aria-hidden />Add an app</button>}
        </div>
      </div>

      {drag && !drag.name && <span aria-hidden className="pointer-events-none absolute left-0 top-0 z-30 block w-28" style={{ transform: `translate(${drag.x}px, ${drag.y}px) translate(-50%, -50%)`, opacity: drag.over ? 1 : 0.7 }}><Computer kind={drag.kind} off={false} show="none" app="" turn={turns[drag.kind]} /></span>}
      {auto.pointer}
    </div>
  );
}

const status = (a: App) => ({ serving: "Serving", waiting: "Waiting", starting: "Starting", moving: lostFor(a) ? `${lostFor(a)} s` : "Moving", building: "", failed: "" })[a.state];
