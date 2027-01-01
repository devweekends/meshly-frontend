import { MousePointer2, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { cn } from "../lib/utils";

// Autopilot: a demo that nobody touches plays itself. A drawn pointer goes to
// the demo's own buttons and presses them, one turn at a time. It starts once half
// of the demo is on the screen, and stops when most of it has left: everything in
// it then stands still, and goes on from there when it is back. A click or a key
// gives the demo to the visitor, and it goes on by itself once they have left it
// alone for a while, or scrolled away from it and back; passing over it with the mouse does not stop it. It never
// runs by itself for people who ask for less motion, and it has a pause button.

const FIRST = 300; // ms in view before it starts
const HEADER = 64; // the page's header covers this much of the screen
const START = 0.5, AWAY = 0.25; // how much of it is in view when it starts, and when it has left
const FITS = 0.9; // the most of the screen it can take and still fit
const AGAIN = 8000, STAY = 4000; // ms it leaves the demo to the visitor: after a click or a key, and after each mouse move that follows
const GLIDE = 700;

export interface Hand {
  wait: (ms: number) => Promise<void>;
  go: (to: string | { x: number; y: number }) => Promise<boolean>; // false when there is no such button; x and y are in the window
  press: (button: string) => Promise<boolean>;
  carry: (what: ReactNode) => void;
}
// live: time passes in the demo; yours: the visitor has it
export interface Autopilot { on: boolean; live: boolean; yours: boolean; toggle: () => void; pointer: ReactNode }

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// inView: how much of a demo is on the screen, from 0 to 1. It goes by the
// largest of its parts that fits, or else by how much of the screen the last one fills.
function inView(parts: RefObject<HTMLElement>[]) {
  const room = (innerHeight - HEADER) * FITS, all = parts.flatMap((p) => (p.current ? [p.current.getBoundingClientRect()] : []));
  const r = all.find((x) => x.height <= room) ?? all.at(-1);
  if (!r || document.hidden) return 0;
  return Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, HEADER) + 1) / Math.min(r.height, room);
}

// useTime lets time pass in a demo while something in it is on its way.
export function useTime(on: boolean, act: (a: { do: "tick"; ms: number }) => void) {
  useEffect(() => {
    if (!on) return;
    let last = performance.now();
    const t = setInterval(() => { const now = performance.now(); act({ do: "tick", ms: Math.min(200, now - last) }); last = now; }, 80);
    return () => clearInterval(t);
  }, [on, act]);
}

// box is the whole demo; parts are what has to be in view, the largest first.
export function useAutopilot(box: RefObject<HTMLElement>, parts: RefObject<HTMLElement>[], turn: (hand: Hand) => Promise<unknown>): Autopilot {
  const [paused, setPaused] = useState(still), [on, setOn] = useState(false), [live, setLive] = useState(false), [yours, setYours] = useState(false);
  const [at, setAt] = useState({ x: 0, y: 0 }), [down, setDown] = useState(false), [load, setLoad] = useState<ReactNode>(null);
  const now = useRef(turn), stage = useRef(parts);
  const asked = useRef(false), theirs = useRef(false); // the visitor pressed play; the visitor has it
  now.current = turn;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    setAt((p) => (p.x || p.y ? p : { x: el.clientWidth / 2, y: el.clientHeight / 2 })); // it comes in from the middle
    let shown = false, until = 0, run: AbortController | null = null;
    const give = (v: boolean) => { theirs.current = v; setYours(v); };
    const hold = (ms: number) => { until = Math.max(until, performance.now() + ms); run?.abort(); run = null; };

    const start = async () => {
      const mine = (run = new AbortController()), { signal } = mine;
      const wait = (ms: number) => new Promise<void>((ok, stop) => {
        if (signal.aborted) return stop();
        const t = setTimeout(ok, ms);
        signal.addEventListener("abort", () => { clearTimeout(t); stop(); }, { once: true });
      });
      const seek = (q: string) => [...el.querySelectorAll<HTMLElement>(q)].find((x) => x.getClientRects().length);
      const go: Hand["go"] = async (to) => {
        let p = to as { x: number; y: number };
        if (typeof to === "string") {
          const x = seek(to);
          if (!x) { await wait(400); return false; }
          // A list inside the demo scrolls to its button; the page never moves.
          const list = x.closest<HTMLElement>("[data-scroll]"), l = list?.getBoundingClientRect(), r = x.getBoundingClientRect();
          if (list && l && list.scrollHeight > list.clientHeight + 1 && (r.bottom > l.bottom || r.top < l.top)) { list.scrollTo({ top: list.scrollTop + r.top - l.top - l.height / 2, behavior: "smooth" }); await wait(450); }
          const b = x.getBoundingClientRect();
          p = { x: b.left + b.width * 0.55, y: b.top + b.height * 0.6 };
        }
        const o = el.getBoundingClientRect();
        setAt({ x: p.x - o.left, y: p.y - o.top });
        await wait(GLIDE + 80);
        return true;
      };
      const press: Hand["press"] = async (q) => {
        if (!(await go(q))) return false;
        setDown(true);
        await wait(130);
        seek(q)?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); // also reaches a drawing's buttons, which have no click()
        setDown(false);
        await wait(170);
        return true;
      };
      give(false);
      setOn(true);
      try { while (!signal.aborted) await now.current({ wait, go, press, carry: setLoad }); } catch { /* the visitor took over */ }
      if (run === mine) run = null;
      if (!run) { setOn(false); setDown(false); setLoad(null); }
    };

    // Its own button is not a touch: it says what it does.
    const own = (e: Event) => !!(e.target as Element).closest?.("[data-autopilot]");
    const touch = (e: Event) => { if (e.isTrusted && !own(e)) { give(true); hold(AGAIN); } };
    const move = (e: PointerEvent) => { if (theirs.current && e.isTrusted && e.pointerType === "mouse" && (e.movementX || e.movementY)) hold(STAY); };
    const clock = setInterval(() => {
      const part = inView(stage.current), typing = theirs.current && el.contains(document.activeElement) && document.activeElement?.matches("input, textarea");
      if (part < (asked.current ? 0.01 : AWAY)) { shown = asked.current = false; if (theirs.current) { give(false); until = 0; } hold(FIRST); }
      // What a visitor started goes on with less of it in view.
      else if (part >= START || paused || theirs.current || asked.current) shown = true;
      setLive(shown);
      if (paused || run) return;
      if (part < START && !asked.current) hold(FIRST);
      else if (!typing && performance.now() >= until) void start();
    }, 200);
    // A click of its own, too: a screen reader presses without a pointer or a key.
    const touches = ["pointerdown", "keydown", "focusin", "click"];
    touches.forEach((k) => el.addEventListener(k, touch)); el.addEventListener("pointermove", move);
    return () => {
      hold(0); clearInterval(clock);
      touches.forEach((k) => el.removeEventListener(k, touch)); el.removeEventListener("pointermove", move);
    };
  }, [box, paused]);

  // Play starts at once, also in the quiet time after a click.
  const [again, setAgain] = useState(false);
  useEffect(() => { if (again) { setAgain(false); setPaused(false); } }, [again]);
  const toggle = () => { if (on) { asked.current = false; setPaused(true); } else { asked.current = true; setPaused(true); setAgain(true); } };

  const pointer = (
    <span aria-hidden className={cn("pointer-events-none absolute left-0 top-0 z-30 block transition-[transform,opacity] ease-[cubic-bezier(0.45,0,0.15,1)]", on ? "opacity-100" : "opacity-0")} style={{ transform: `translate(${at.x}px, ${at.y}px)`, transitionDuration: `${GLIDE}ms, 200ms` }}>
      {load && <span className="absolute block -translate-x-1/2 -translate-y-1/2">{load}</span>}
      <span className={cn("absolute -left-4 -top-4 block size-8 rounded-full border-2 border-[#60a5fa] transition-[transform,opacity] duration-150", down ? "scale-100 opacity-90" : "scale-50 opacity-0")} />
      <MousePointer2 className={cn("relative -left-1 -top-1 block size-6 fill-[#60a5fa] text-[#0b0b0d] transition-transform duration-150", down && "scale-90")} strokeWidth={1.5} />
    </span>
  );
  return { on, live, yours, toggle, pointer };
}

// AutopilotButton: pause while it plays, play otherwise.
export function AutopilotButton({ auto, className }: { auto: Autopilot; className?: string }) {
  return (
    <button type="button" data-autopilot onClick={auto.toggle} aria-label={auto.on ? "Pause the demo" : "Play the demo"} title={auto.on ? "Pause" : "Play it for me"}
      className={cn("press inline-flex size-8 shrink-0 items-center justify-center rounded-full border outline-none pointer-coarse:size-11 [&_svg]:size-3.5", className)}>
      {auto.on ? <Pause aria-hidden /> : <Play aria-hidden />}
    </button>
  );
}
