import { cn } from "../lib/utils";

// Handover: an app leaving one machine for another, and how long that took.
// The one mark Meshly uses for a failover, wherever one is shown: a run of
// dots that lights up towards the machine it went to. With no machine to go to
// yet, the dots stay unlit.
export function Handover({ from, to, time, className }: { from: string; to?: string; time?: string; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2 font-mono text-xs", className)}>
      <span className="truncate text-fg-3">{from}</span>
      <span className="sr-only">to</span>
      <svg aria-hidden viewBox="0 0 34 8" className="h-2 w-[34px] shrink-0" fill={to ? "var(--accent)" : "var(--fg-4)"}>
        {[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={2 + i * 6} cy={4} r={1.8} opacity={to ? 0.2 + i * 0.16 : 0.5} />)}
      </svg>
      {to ? <span className="truncate font-medium text-fg">{to}</span> : <span className="truncate font-sans text-warn-fg">no room yet</span>}
      {time && <span className="shrink-0 font-sans text-sm font-medium text-fg">{time}</span>}
    </span>
  );
}
