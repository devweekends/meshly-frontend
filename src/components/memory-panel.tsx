import { Link } from "react-router-dom";
import type { Capacity } from "../api";
import { mem } from "../format";
import { cn } from "../lib/utils";
import { taking } from "./capacity";
import { DotMeter } from "./dots";
import { Card, CardHeader } from "./ui/card";

// MemoryPanel: how full each machine is, the fullest first, as a bar. Machines
// that take no work have nothing to measure: they are named under the bars,
// with the reason.

const MOST = 10; // bars shown; the rest have more room, and are a click away

const nameOf = (c: Capacity) => c.machine_name || c.name;
const usedOf = (c: Capacity) => Math.max(0, c.alloc_mem_mb - c.free_mem_mb);
const part = (c: Capacity) => (c.alloc_mem_mb ? Math.min(1, usedOf(c) / c.alloc_mem_mb) : 0);

function Row({ c }: { c: Capacity }) {
  const p = part(c);
  return (
    <li className="flex min-w-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span className="truncate font-medium text-fg">{nameOf(c)}</span>
        <span className="shrink-0 text-fg-3"><span className="font-medium text-fg">{mem(usedOf(c))}</span> of {mem(c.alloc_mem_mb)}</span>
      </div>
      <DotMeter value={p} tone={p > 0.9 ? "warn" : "accent"} label={`${nameOf(c)}: memory in use`} text={`${mem(usedOf(c))} of ${mem(c.alloc_mem_mb)}`} />
    </li>
  );
}

export function MemoryPanel({ to, all: every, kind }: { to: string; all: Capacity[]; kind: "machine" | "server" }) {
  const all = every.filter((c) => c.role !== "builder"); // builders run no apps, so they have no room to show
  if (!all.length) return null;
  const on = all.filter(taking).sort((a, b) => part(b) - part(a) || b.alloc_mem_mb - a.alloc_mem_mb);
  const off = all.filter((c) => !taking(c)).map((c) => ({
    c,
    why: c.status === "offline" ? "offline" : c.status === "promised" ? "not joined yet" : c.runtime_error ? "can't run apps" : "getting ready",
    tone: c.status === "offline" ? "bg-bad" : c.status === "promised" ? "bg-fg-4" : "bg-warn",
  }));
  return (
    <Card>
      <CardHeader title={`Memory by ${kind}`} description={on.length > 1 ? "In use now, the fullest first." : on.length ? "In use now." : undefined}
        actions={<Link to={to} className="link text-sm">See all</Link>} />
      {on.length > 0 && (
        <ul className="grid gap-x-12 gap-y-5 px-5 pb-5 pt-5 md:grid-cols-2">
          {on.slice(0, MOST).map((c) => <Row key={c.id} c={c} />)}
        </ul>
      )}
      {on.length > MOST && <p className="px-5 pb-5 text-sm text-fg-3">{on.length - MOST} more have more room than these.</p>}
      {off.length > 0 && (
        <div className={cn("flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border px-5 py-3.5 text-sm", !on.length && "mt-4")}>
          <span className="text-fg-3">Not taking work</span>
          {off.slice(0, 6).map(({ c, why, tone }) => (
            <span key={c.id} className="flex items-center gap-2"><span className={cn("size-2 shrink-0 rounded-full", tone)} aria-hidden /><span className="text-fg">{nameOf(c)}</span><span className="text-fg-3">{why}</span></span>
          ))}
          {off.length > 6 && <span className="text-fg-3">and {off.length - 6} more</span>}
        </div>
      )}
    </Card>
  );
}
