import { Check } from "lucide-react";
import type { Capacity, CapacityStatus } from "../api";
import { mem } from "../format";
import { cn } from "../lib/utils";

// The life of a capacity promise: promised → provisioned → usable → used,
// and offline when its machine stops checking in.
const steps: { s: CapacityStatus; label: string; hint: string }[] = [
  { s: "promised", label: "Promised", hint: "Waiting for the machine to join" },
  { s: "provisioned", label: "Provisioned", hint: "Joined, getting ready" },
  { s: "usable", label: "Usable", hint: "Taking work" },
  { s: "used", label: "Used", hint: "Running apps" },
];

export function Lifecycle({ status, detail }: { status: CapacityStatus; detail?: string }) {
  const offline = status === "offline";
  const at = offline ? -1 : steps.findIndex((x) => x.s === status);
  return (
    <div className="flex flex-col gap-4">
      <ol className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4" aria-label={`Status: ${status}`}>
        {steps.map((x, i) => {
          const done = i < at, now = i === at;
          return (
            <li key={x.s} className="flex min-w-0 flex-col gap-2" aria-current={now ? "step" : undefined}>
              <div className={cn("h-1 rounded-full", done || now ? "bg-primary" : "bg-surface-3", offline && "bg-surface-3")} />
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded-full border",
                    done && "border-primary bg-primary text-primary-fg",
                    now && "border-accent bg-accent-soft",
                    !done && !now && "border-border-strong",
                  )}
                >
                  {done && <Check className="size-2.5" strokeWidth={3} aria-hidden />}
                  {now && <span className="size-1.5 rounded-full bg-accent" />}
                </span>
                <span className={cn("text-sm font-medium", done || now ? "text-fg" : "text-fg-3")}>{x.label}</span>
              </div>
              <span className="pl-6 text-xs text-fg-3">{x.hint}</span>
            </li>
          );
        })}
      </ol>
      {(offline || detail) && (
        <div className={cn("flex items-start gap-2 rounded-md px-3 py-2 text-sm", offline ? "bg-bad-soft text-fg" : "bg-surface-2 text-fg-2")}>
          {offline && <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-bad" aria-hidden />}
          <span>
            {offline && <b className="font-medium">Offline. </b>}
            {detail ?? "The machine stopped checking in. Its apps moved to other machines."}
          </span>
        </div>
      )}
    </div>
  );
}

// MemoryBar: how much of the shared memory apps can still get. The fill is
// what is taken (by apps, or by the owner's own programs).
export function MemoryBar({ free, total, className }: { free: number; total: number; className?: string }) {
  const taken = Math.max(0, total - free);
  const pct = total ? Math.min(100, (100 * taken) / total) : 0;
  return (
    <div className={cn("flex min-w-32 flex-col gap-1.5", className)} title={`${mem(free)} of ${mem(total)} free`}>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-3" role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={taken} aria-label="Memory in use">
        <div className={cn("h-full rounded-full", pct > 90 ? "bg-warn" : "bg-info")} style={{ width: `${pct}%` }} />
      </div>
      <div className="text-xs text-fg-3 tnum">
        <span className="text-fg-2">{mem(free)}</span> free of {mem(total)}
      </div>
    </div>
  );
}

// CapacityMemory: a promise's free memory, or what it shares while it takes no work.
export function CapacityMemory({ c }: { c: Capacity }) {
  if (c.status === "usable" || c.status === "used") return <MemoryBar free={c.free_mem_mb} total={c.alloc_mem_mb} />;
  return <span className="text-xs text-fg-3 tnum">{mem(c.alloc_mem_mb)} {c.status === "promised" ? "promised" : "shared · not taking work"}</span>;
}

export const taking = (c: Capacity) => c.status === "usable" || c.status === "used";
