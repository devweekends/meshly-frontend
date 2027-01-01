import { AlertTriangle, CheckCircle2, Info, RotateCw, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../lib/utils";
import { DitherField } from "../dither-field";
import { DotLoader } from "../dots";
import { Button } from "./button";

export function Skeleton({ className }: { className?: string }) {
  return <div data-quiet className={cn("skeleton", className)} aria-hidden />;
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

// EmptyState: what is missing, why, and the one thing to do next. Its icon
// sits in a dither of dots; a page's first step can bring a picture (art).
export function EmptyState({ icon, art, title, description, action, className }: { icon?: ReactNode; art?: ReactNode; title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      {art ? <div className="mb-6" aria-hidden>{art}</div> : icon && (
        <div className="relative mb-4 grid h-[84px] w-[216px] max-w-full place-items-center" aria-hidden>
          <DitherField shape="ring" className="absolute inset-0" />
          <span className="relative grid size-12 place-items-center rounded-full border border-border bg-surface text-accent [&_svg]:size-5 [&_svg]:stroke-[1.5]">{icon}</span>
        </div>
      )}
      <h3 className="text-md font-medium text-fg">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-fg-3">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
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
        "flex items-start gap-3 rounded-lg border px-4 py-3 text-sm max-sm:flex-wrap",
        tone === "bad" && "border-bad/25 bg-bad-soft text-fg",
        tone === "warn" && "border-warn/30 bg-warn-soft text-fg",
        tone === "ok" && "border-ok/25 bg-ok-soft text-fg",
        tone === "info" && "border-border bg-surface-2/60 text-fg",
        className,
      )}
    >
      <Icon className={cn("mt-px size-4 shrink-0", tone === "bad" ? "text-bad-fg" : tone === "warn" ? "text-warn-fg" : tone === "ok" ? "text-ok-fg" : "text-fg-3")} aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 max-sm:basis-[calc(100%-28px)]">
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
  return <DotLoader className={className} />;
}
