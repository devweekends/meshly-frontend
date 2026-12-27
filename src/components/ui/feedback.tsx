import { AlertTriangle, CheckCircle2, Info, RotateCw, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../lib/utils";
import { Button } from "./button";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden />;
}

// TableSkeleton: rows shaped like the table that is loading.
export function TableSkeleton({ rows = 4, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="h-9 border-b border-border bg-surface-2/50" />
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-6 border-b border-border px-5 py-3.5 last:border-b-0">
          <div className="flex w-48 flex-col gap-1.5">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3 w-40" />
          </div>
          {Array.from({ length: cols - 1 }, (_, c) => (
            <Skeleton key={c} className={cn("h-3.5", c === 0 ? "w-16" : "w-20")} />
          ))}
        </div>
      ))}
    </div>
  );
}

// EmptyState: what is missing, why, and the one thing to do next.
export function EmptyState({ icon, title, description, action, className }: { icon?: ReactNode; title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("relative flex flex-col items-center overflow-hidden px-6 py-16 text-center", className)}>
      <div className="dots pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_50%_60%_at_50%_40%,#000_20%,transparent_70%)]" aria-hidden />
      {icon && (
        <div className="relative mb-5 flex size-12 items-center justify-center rounded-xl border border-border bg-surface text-fg-2 shadow-md [&_svg]:size-5">
          {icon}
        </div>
      )}
      <h3 className="relative text-lg font-semibold tracking-[-0.02em] text-fg">{title}</h3>
      {description && <p className="relative mt-1.5 max-w-sm text-sm text-fg-3">{description}</p>}
      {action && <div className="relative mt-6">{action}</div>}
    </div>
  );
}

// Notice: an inline message. Errors offer a retry when there is one.
export function Notice({ tone = "info", title, children, onRetry, className, action }: {
  tone?: "info" | "ok" | "warn" | "bad";
  title?: ReactNode;
  children?: ReactNode;
  onRetry?: () => void;
  className?: string;
  action?: ReactNode;
}) {
  const Icon = tone === "bad" ? XCircle : tone === "warn" ? AlertTriangle : tone === "ok" ? CheckCircle2 : Info;
  return (
    <div
      role={tone === "bad" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-lg border px-4 py-3 text-sm",
        tone === "bad" && "border-bad/25 bg-bad-soft text-fg",
        tone === "warn" && "border-warn/30 bg-warn-soft text-fg",
        tone === "ok" && "border-ok/25 bg-ok-soft text-fg",
        tone === "info" && "border-border bg-surface-2/60 text-fg",
        className,
      )}
    >
      <Icon className={cn("mt-px size-4 shrink-0", tone === "bad" ? "text-bad-fg" : tone === "warn" ? "text-warn-fg" : tone === "ok" ? "text-ok-fg" : "text-fg-3")} aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="text-fg-2 [overflow-wrap:anywhere]">{children}</div>}
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          <RotateCw /> Retry
        </Button>
      )}
      {action}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn("size-4 animate-spin text-fg-3", className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
