import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

// One colour per meaning, the same everywhere: in badges and on chart lines.
type Tone = "ok" | "info" | "warn" | "bad" | "neutral";

const tones: Record<string, Tone> = {
  // capacity
  promised: "neutral", provisioned: "warn", usable: "ok", used: "info", offline: "bad",
  // deployments
  serving: "ok", starting: "info", waiting: "warn", retrying: "warn", failed: "bad", expired: "neutral", done: "neutral",
  // builds
  building: "info", queued: "neutral",
  // job runs
  timed_out: "bad", skipped: "neutral", cancelled: "neutral", on: "ok", off: "neutral",
  // machines and copies
  online: "ok", unhealthy: "bad", running: "ok", assigned: "info", lost: "bad", evicted: "warn", stopped: "neutral", exited: "neutral",
  primary: "ok", standby: "info", paused: "neutral",
  // health checks (unhealthy is above, with machines)
  healthy: "ok",
  // custom domains
  pending: "warn", verified: "ok", taken: "bad",
  // VPSs (waiting, running, stopped, failed and lost are above)
  creating: "info", deleting: "neutral", host_offline: "warn",
};

// States still on their way somewhere get a soft pulse.
const moving = new Set(["starting", "assigned", "retrying", "provisioned", "building", "creating", "deleting"]);

const dot: Record<Tone, string> = {
  ok: "bg-ok", info: "bg-info", warn: "bg-warn", bad: "bg-bad", neutral: "bg-neutral",
};

export const toneOf = (s: string): Tone => tones[s] ?? "neutral";
export const toneVar = (s: string) => `var(--${toneOf(s) === "neutral" ? "neutral" : toneOf(s)})`;

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");

// StatusBadge: a dot and a word, never colour alone. Failures get a red wash
// so they stand out in a long table; everything else stays calm.
export function StatusBadge({ s, label, className }: { s: string; label?: string; className?: string }) {
  const t = toneOf(s);
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full border px-2 text-xs font-medium",
        t === "bad" ? "border-transparent bg-bad-soft text-bad-fg" : "border-border bg-surface text-fg-2",
        className,
      )}
    >
      <span className="relative flex size-1.5">
        {moving.has(s) && <span className={cn("absolute inset-0 animate-ping rounded-full opacity-60 motion-reduce:hidden", dot[t])} />}
        <span className={cn("relative size-1.5 rounded-full", dot[t])} />
      </span>
      {label ?? sentence(s)}
    </span>
  );
}

// Tag: a quiet label, such as "deleted" or a machine name.
export function Tag({ children, className, mono }: { children: ReactNode; className?: string; mono?: boolean }) {
  return (
    <span className={cn("inline-flex h-5 items-center whitespace-nowrap rounded-sm border border-border bg-surface-2 px-1.5 text-xs text-fg-2", mono && "font-mono text-[11.5px]", className)}>
      {children}
    </span>
  );
}
