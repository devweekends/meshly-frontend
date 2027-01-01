import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "../lib/utils";
import { BrandDots, Figure } from "./dots";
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
    <header className="relative flex flex-col gap-3">
      {back && (
        // The top bar carries the full breadcrumb; this is the one-click way back.
        <nav aria-label="Back" className="flex items-center text-sm text-fg-3">
          <Link to={back.to} className="group flex items-center gap-1 rounded-sm hover:text-fg">
            <ArrowLeft className="size-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" aria-hidden />
            {back.label}
          </Link>
        </nav>
      )}
      <div className="relative flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div data-quiet className="flex min-w-0 flex-col gap-1.5">
          <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 font-display text-[24px] font-medium leading-8 tracking-[-0.02em] text-fg">{title}</h1>
          {description && <p className="max-w-[64ch] text-base text-fg-3 md:max-w-[min(64ch,50vw)]">{description}</p>}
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
    <div className={cn("grid gap-px overflow-hidden rounded-lg border border-border bg-border", "grid-cols-2 max-lg:[&>*:last-child:nth-child(odd)]:col-span-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none", className)}>
      {children}
    </div>
  );
}

export function Stat({ label, value, hint, loading, icon }: { label: ReactNode; value: ReactNode; hint?: ReactNode; loading?: boolean; icon?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 bg-surface px-5 py-4">
      <div className="flex items-center gap-1.5 text-sm text-fg-3 [&_svg]:size-3.5">
        {icon}
        {label}
      </div>
      {loading ? <Skeleton className="my-1 h-6 w-20" /> : <Figure className="truncate text-[26px] leading-8 text-fg">{value}</Figure>}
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
          <h2 className="text-lg font-medium">{title}</h2>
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
          {i < steps.length - 1 && <span className="dots-y absolute bottom-0 left-2.5 top-8" aria-hidden />}
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tnum",
              s.done ? "border-accent bg-accent text-white" : "border-border-strong bg-surface text-fg-2",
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

// PageGrid: a Cloudflare overview: the page's main column, and on wide
// screens a rail of side cards (account details, help, quick actions).
export function PageGrid({ children, rail }: { children: ReactNode; rail: ReactNode }) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
      <aside className="flex min-w-0 flex-col gap-4">{rail}</aside>
    </div>
  );
}

// RailCard: one card of the rail: a small title, an optional link to more,
// and its content.
export function RailCard({ title, more, children, className }: { title: ReactNode; more?: { to: string; label: string }; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border border-border bg-surface", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="text-sm font-medium text-fg">{title}</h2>
        {more && <Link to={more.to} className="link text-sm">{more.label}</Link>}
      </div>
      <div className="px-4 py-3">{children}</div>
    </section>
  );
}

// RailList: label/value rows inside a RailCard.
export function RailList({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <dl className="flex flex-col gap-2.5 text-sm">
      {items.map(([k, v], i) => (
        <div key={i} className="flex items-baseline justify-between gap-4">
          <dt className="shrink-0 text-fg-3">{k}</dt>
          <dd className="min-w-0 truncate text-right font-medium text-fg tnum">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

// RailLinks: a list of links with icons (docs, next steps).
export function RailLinks({ items }: { items: { to: string; label: string; icon: ReactNode; external?: boolean }[] }) {
  return (
    <ul className="-mx-2 flex flex-col">
      {items.map((it) => (
        <li key={it.to}>
          {it.external ? (
            <a href={it.to} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-link hover:bg-surface-2 [&_svg]:size-4 [&_svg]:text-fg-3">{it.icon}{it.label}</a>
          ) : (
            <Link to={it.to} className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-link hover:bg-surface-2 [&_svg]:size-4 [&_svg]:text-fg-3">{it.icon}{it.label}</Link>
          )}
        </li>
      ))}
    </ul>
  );
}

// BrandFrame: Meshly blue and its dither around the page's first step.
export function BrandFrame({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("surface-brand brand-frame", className)}><BrandDots />{children}</div>;
}
