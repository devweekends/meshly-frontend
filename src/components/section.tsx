import { ChevronRight, Search } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "../lib/utils";
import { useSession } from "../session";
import { navGroups, sectionOf } from "./nav";
import { PageHeader } from "./page";
import { Input } from "./ui/input";
import { Td, Th } from "./ui/table";

// SectionHeader: the header of a page in the sidebar: the section's name, one
// line about this page, its action, and the section's other pages as tabs. A
// page some people reach without a sidebar entry gives its own title.
export function SectionHeader({ title, description, actions }: { title?: string; description?: ReactNode; actions?: ReactNode }) {
  const { me } = useSession();
  const { pathname } = useLocation();
  const at = me && sectionOf(navGroups(me.user), pathname);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={at?.item.label ?? title} description={description} actions={actions} />
      {at?.item.tabs && (
        <nav data-quiet aria-label={`${at.item.label} pages`} className="relative flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border">
          {at.item.tabs.map((t) => {
            const on = t.to === at.page.to;
            return (
              <Link key={t.to} to={t.to} aria-current={on ? "page" : undefined}
                className={cn("group relative flex h-11 shrink-0 items-center whitespace-nowrap px-0.5 text-sm font-medium outline-none after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 after:rounded-full after:bg-fg", on ? "text-fg" : "text-fg-3 after:opacity-0 hover:text-fg focus-visible:text-fg")}>
                <span className="flex h-8 items-center rounded-md px-2.5 transition-colors duration-100 group-hover:bg-surface-2 group-focus-visible:shadow-[0_0_0_2px_var(--ring)]">{t.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

// Toolbar: what narrows a table: a filter at the left, a search at the right.
export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3">{children}</div>;
}

export function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="relative w-full sm:w-64">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-4" aria-hidden />
      <Input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} aria-label={label} className="w-full pl-9" />
    </div>
  );
}

// A row that opens something: the row takes a click anywhere, its name is the
// button for keyboards and screen readers, and an arrow at the end says so.
export function RowName({ children, sub, onOpen }: { children: ReactNode; sub?: ReactNode; onOpen: () => void }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(); }} className="w-fit max-w-full truncate rounded-sm text-left font-medium text-fg hover:underline">{children}</button>
      {sub && <span className="truncate text-xs text-fg-3">{sub}</span>}
    </div>
  );
}
export const OpenTh = () => <Th className="w-10"><span className="sr-only">Open</span></Th>;
export const OpenTd = () => <Td className="w-10 text-fg-4"><ChevronRight className="ml-auto size-4" aria-hidden /></Td>;

// Facts: a titled group of label and value rows in a side panel.
export function Facts({ title, items, children }: { title?: ReactNode; items?: [ReactNode, ReactNode][]; children?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      {title && <h3 className="text-sm font-medium text-fg">{title}</h3>}
      {items && (
        <dl className="flex flex-col gap-2.5 text-sm">
          {items.map(([k, v], i) => (
            <div key={i} className="flex items-baseline justify-between gap-6">
              <dt className="shrink-0 text-fg-3">{k}</dt>
              <dd className="min-w-0 text-right text-fg [overflow-wrap:anywhere]">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
    </section>
  );
}

// Fold: something needed now and then, one click away instead of always open.
export function Fold({ title, children, className }: { title: ReactNode; children: ReactNode; className?: string }) {
  return (
    <details className={cn("group/fold", className)}>
      <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 rounded-md pr-2 text-sm font-medium text-fg-2 hover:text-fg [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4 text-fg-4 transition-transform duration-150 group-open/fold:rotate-90" aria-hidden />
        {title}
      </summary>
      <div className="pt-2">{children}</div>
    </details>
  );
}
