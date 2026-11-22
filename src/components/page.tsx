import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "../lib/utils";
import { Skeleton } from "./ui/feedback";

// PageHeader: where you are, what this page is for, and its one main action.
export function PageHeader({ title, description, back, actions, meta }: {
  title: ReactNode;
  description?: ReactNode;
  back?: { to: string; label: string };
  actions?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3">
      {back && (
        <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-fg-3">
          <Link to={back.to} className="rounded-sm hover:text-fg">{back.label}</Link>
          <ChevronRight className="size-3.5 text-fg-4" aria-hidden />
        </nav>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 font-display text-2xl font-bold tracking-[-0.02em] text-fg">{title}</h1>
          {description && <p className="max-w-[70ch] text-base text-fg-3">{description}</p>}
          {meta && <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-3">{meta}</div>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

// Stats: key figures in one card, split by hairlines that survive wrapping.
export function Stats({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-px overflow-hidden rounded-xl border border-border bg-border shadow-xs", "grid-cols-2 max-lg:[&>*:last-child:nth-child(odd)]:col-span-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none", className)}>
      {children}
    </div>
  );
}

export function Stat({ label, value, hint, loading, icon }: { label: ReactNode; value: ReactNode; hint?: ReactNode; loading?: boolean; icon?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-surface px-5 py-4">
      <div className="flex items-center gap-1.5 text-sm text-fg-3 [&_svg]:size-3.5">
        {icon}
        {label}
      </div>
      {loading ? <Skeleton className="my-1 h-6 w-20" /> : <div className="truncate font-display text-2xl font-bold tracking-[-0.02em] text-fg">{value}</div>}
      {/* A hint wraps rather than losing its end: "restart after 3 fails" matters. */}
      {hint && <div className="text-xs text-fg-3">{hint}</div>}
    </div>
  );
}

// Details: label/value pairs (an app's settings, a review step).
export function Details({ items, className }: { items: [ReactNode, ReactNode][]; className?: string }) {
  return (
    <dl className={cn("divide-y divide-border", className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(120px,180px)_1fr] sm:gap-8">
          <dt className="text-sm text-fg-3">{k}</dt>
          <dd className="min-w-0 text-sm text-fg [overflow-wrap:anywhere]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

// Section: a titled block of a page without a card around it.
export function Section({ title, description, actions, children, className }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-md font-semibold tracking-[-0.01em]">{title}</h2>
          {description && <p className="text-sm text-fg-3">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

// StepList: numbered instructions joined by a line, such as joining a server.
export function StepList({ steps }: { steps: { title: ReactNode; body?: ReactNode; done?: boolean }[] }) {
  return (
    <ol className="flex flex-col">
      {steps.map((s, i) => (
        <li key={i} className="relative flex gap-4 pb-7 last:pb-0">
          {i < steps.length - 1 && <span className="absolute bottom-1 left-3 top-8 w-px bg-border" aria-hidden />}
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tnum",
              s.done ? "border-primary bg-primary text-primary-fg" : "border-border-strong bg-surface text-fg-2",
            )}
          >
            {i + 1}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-2.5 pt-0.5">
            <div className="text-sm font-medium text-fg">{s.title}</div>
            {s.body && <div className="flex flex-col gap-2.5 text-sm text-fg-2">{s.body}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
