import { useState } from "react";
import { lot } from "../lib/dither";
import { Unit } from "./dots";
import { WELCOME } from "../lib/prices";
import { cn } from "../lib/utils";
import { perHour } from "../pages/deploy";
import { sizes, type Size } from "./demo-state";
import { Count } from "./motion";
import { Segmented } from "./ui/choice";

// The landing page's price finder: what an app costs, by the platform's own rule.

// Dots: a field of dots, in the colours given. One dot, one unit.
export function Dots({ colors, cols, size = "size-1.5", className }: { colors: string[]; cols: number; size?: string; className?: string }) {
  return (
    <span className={cn("grid w-fit gap-1", className)} style={{ gridTemplateColumns: `repeat(${cols}, auto)` }} aria-hidden>
      {colors.map((c, i) => <span key={i} className={cn("rounded-full transition-colors duration-200", size, c, lot(i, cols) < 0.24 && "dot-sink")} style={{ transitionDelay: `${(i % cols) * 8}ms`, ["--w" as string]: `${-Math.round(lot(cols, i) * 4600)}ms`, ["--sink" as string]: 0.5 }} />)}
    </span>
  );
}

// PriceFinder: what an app costs, from the same rule the platform bills by.
export function PriceFinder() {
  const [size, setSize] = useState<Size>("small");
  const [mode, setMode] = useState<"spot" | "standby" | "active">("standby");
  const { units, about: spec } = sizes[size];
  const cost = perHour(units, mode, 2);
  const hours = WELCOME / cost;
  const lit = Math.min(100, Math.round(((cost * 24) / WELCOME) * 100));
  return (
    <div className="grid overflow-hidden rounded-2xl border border-border bg-surface md:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <h3 className="text-lg font-medium">What would your app cost?</h3>
        <div className="flex flex-col items-start gap-2">
          <Segmented label="Size" value={size} onChange={setSize} options={(Object.keys(sizes) as Size[]).map((k) => [k, sizes[k].label])} />
          <span className="text-sm text-fg-3">{spec}</span>
        </div>
        <div className="flex flex-col items-start gap-2">
          <Segmented label="Reliability" value={mode} onChange={setMode} options={[["spot", "Spot"], ["standby", "Standby"], ["active", "Active"]]} />
          <span className="text-sm text-fg-3">{mode === "spot" ? "One copy, started again if its machine goes" : mode === "standby" ? "One copy, and a warm one at a quarter of the price" : "Two copies serving at once"}</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-6 border-border bg-surface-2/60 p-6 max-md:border-t sm:p-8 md:border-l">
        <div className="flex flex-col gap-6" aria-live="polite">
          <span className="flex flex-col gap-2"><Count value={String(cost)} className="text-[64px] leading-[0.8]" /><span className="text-base text-fg-3"><Unit>credits</Unit> an hour</span></span>
          <span className="flex flex-col gap-2"><Count value={hours >= 1 ? `${+hours.toFixed(1)}` : `${Math.round(hours * 60)}`} className="text-[36px] leading-[0.8]" /><span className="text-base text-fg-3">{hours < 1 ? "minutes" : +hours.toFixed(1) === 1 ? "hour" : "hours"} on the welcome credits</span></span>
        </div>
        <figure className="flex flex-col gap-3">
          <Dots cols={10} size="size-2.5" colors={Array.from({ length: 100 }, (_, i) => (i < lit ? "bg-accent" : "bg-dot"))} />
          <figcaption className="text-xs text-fg-3">One dot is {WELCOME / 100} of your {WELCOME.toLocaleString("en-US")}.<br />Lit: the first day.</figcaption>
        </figure>
      </div>
    </div>
  );
}
