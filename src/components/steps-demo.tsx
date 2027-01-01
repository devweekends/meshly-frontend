import { Check } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { useWho, type Who } from "../lib/who";
import { UNIT_HOUR } from "../lib/prices";
import { perHour } from "../pages/deploy";
import { modes, sizes, TAKEOVER, type Mode, type Size } from "./demo-state";
import { DotMeter, DotRange, Unit } from "./dots";
import { Count, Reveal } from "./motion";
import { Button } from "./ui/button";
import { Segmented } from "./ui/choice";

// StepsDemo: the three steps, each one a thing to do, and each feeding the next:
// what is shared decides how many apps fit, and how the app is kept decides what
// happens when its computer goes. Prices and room follow the platform's rules (a
// unit is a quarter of a core and 256 MB: lib/prices.ts). It moves only when
// the visitor does something.

const computers: Record<Who, { names: [string, string]; cores: number; min: number; max: number; step: number; share: string; off: string; see: string }> = {
  individuals: { names: ["laptop-1", "laptop-2"], cores: 8, min: 1, max: 7, step: 1, share: "Share a computer", off: "Close", see: "Close a laptop and see." },
  businesses: { names: ["server-1", "server-2"], cores: 32, min: 4, max: 28, step: 4, share: "Add a server", off: "Switch off", see: "Lose a server and see." },
};
const BACK = 2600; // ms until the lost computer is there again

export function StepsDemo() {
  const [who] = useWho();
  return <Steps key={who} who={who} />;
}

function Steps({ who }: { who: Who }) {
  const c = computers[who], org = who === "businesses";
  const [cores, setCores] = useState(c.step * 4), [size, setSize] = useState<Size>("medium"), [mode, setMode] = useState<Mode>("standby");
  const [at, setAt] = useState(0), [lost, setLost] = useState(-1), [t, setT] = useState(0), [told, setTold] = useState("");

  const fits = Math.floor((cores * 4) / sizes[size].units), need = mode === "active" ? 0 : TAKEOVER * 1000;
  const away = lost >= 0 && t < need;

  // Another takes over, then the lost computer comes back.
  useEffect(() => {
    if (lost < 0) return;
    const from = performance.now();
    let moved = false;
    const clock = setInterval(() => {
      const ms = performance.now() - from;
      setT(ms);
      if (ms >= need && !moved) { moved = true; setAt(1 - lost); setTold(mode === "active" ? "No gap. Same address." : mode === "standby" ? `Back in ${TAKEOVER} s. Same address.` : "Started again. Same address."); }
      if (ms >= need + BACK) { setLost(-1); setT(0); }
    }, 90);
    return () => clearInterval(clock);
  }, [lost, need, mode]);

  const card = "relative flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:p-6";
  const head = (n: number, title: string, line: ReactNode) => (
    <>
      {n > 1 && <i aria-hidden className="dots-x flow absolute -left-9 top-10 w-8 max-lg:hidden" style={{ ["--line" as string]: "var(--accent)" }} />}
      <span className="figure text-[40px] leading-none text-accent" aria-hidden>{n}</span>
      <h3 className="mt-1 text-xl font-medium">{title}</h3>
      <p className="text-base leading-[22px] text-fg-2">{line}</p>
    </>
  );
  const foot = "flex min-h-11 items-center justify-between rounded-lg border border-border bg-surface-2/60 px-3 text-sm text-fg-2";
  return (
    <ol className="grid gap-4 lg:grid-cols-3 lg:gap-10">
      <Reveal as="li" className={card}>
        {head(1, c.share, "You pick how much.")}
        <div className="mt-auto flex flex-col gap-4 pt-4">
          <span className="flex items-end justify-between gap-3"><span className="text-base"><span className="figure text-[36px] leading-none">{cores}</span> of {c.cores} cores</span><span className="text-sm text-fg-2">{cores * 2} of {c.cores * 2} GB</span></span>
          <span className="flex min-h-11 items-center"><DotRange min={c.min} max={c.max} step={c.step} value={cores} onChange={setCores} label="Cores to share" /></span>
          <p className={foot}>{org ? "Yours alone. No credits." : <span>Earns up to <span className="font-medium text-fg">{(cores * 4 * UNIT_HOUR).toLocaleString("en-US")}</span> <Unit>credits</Unit> an hour</span>}</p>
        </div>
      </Reveal>

      <Reveal as="li" delay={90} className={card}>
        {head(2, "Deploy an app", "Pick a size and a safety net.")}
        <div className="mt-auto flex flex-col gap-3 pt-4">
          <Segmented label="Size" value={size} onChange={setSize} options={(Object.keys(sizes) as Size[]).map((k) => [k, sizes[k].label])} />
          <p className="text-sm text-fg-2">{sizes[size].about}. {fits ? <>{fits} fit{fits === 1 ? "s" : ""} on what you share.</> : "Share more to fit one."}</p>
          <Segmented label="If its computer goes" value={mode} onChange={(m) => { if (lost < 0) { setMode(m); setTold(""); } }} options={(Object.keys(modes) as Mode[]).map((k) => [k, modes[k].label])} />
          <p className={foot}>{org ? "No credits in your own cloud" : <><span>Costs</span><span><Count value={String(perHour(sizes[size].units, mode, 2))} className="text-xl font-medium text-fg" /> <Unit>credits</Unit> an hour</span></>}</p>
        </div>
      </Reveal>

      <Reveal as="li" delay={180} className={card}>
        {head(3, "It stays up", c.see)}
        <div className="mt-auto flex flex-col gap-3 pt-4">
          <ul className="divide-y divide-border rounded-lg border border-border">
            {c.names.map((name, i) => {
              const gone = lost === i, runs = !gone && (mode === "active" || (at === i && !away)), next = !gone && !runs && mode === "standby";
              return (
                <li key={name} className="flex min-h-12 items-center gap-3 px-3">
                  <i aria-hidden className={cn("size-2.5 shrink-0 rounded-full transition-colors duration-200", runs ? "bg-accent" : next || (away && !gone) ? "border-2 border-accent" : "border-2 border-border-strong")} />
                  <span className={cn("font-mono text-sm", gone ? "text-fg-3" : "text-fg")}>{name}</span>
                  <span className={cn("ml-auto text-sm", runs ? "font-medium text-accent-fg" : "text-fg-2")}>{gone ? "Off" : runs ? "Serving" : away ? "Taking over" : next ? "Standby" : "Free"}</span>
                </li>
              );
            })}
          </ul>
          <span className="flex min-h-6 items-center gap-3" aria-hidden>
            <DotMeter value={lost < 0 || !need ? 1 : t / need} className="flex-1" />
            <span className="min-w-14 text-right text-sm text-fg-2">{lost >= 0 && need ? <><span className="figure text-2xl leading-none text-fg">{Math.min(TAKEOVER, t / 1000).toFixed(1)}</span> <Unit>s</Unit></> : "Up"}</span>
          </span>
          <Button variant="secondary" className="min-h-11 w-full" disabled={lost >= 0} onClick={() => { setTold(""); setT(0); setLost(at); }}>{lost >= 0 ? (away ? "Moving the app" : <><Check aria-hidden />{told}</>) : `${c.off} ${c.names[at]}`}</Button>
        </div>
      </Reveal>
      <li className="sr-only" aria-live="polite">{told}</li>
    </ol>
  );
}
