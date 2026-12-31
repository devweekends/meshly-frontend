import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

// Tables: hairline rows, quiet headers, numbers right-aligned in tabular figures.
// The scroller is a size container, so columns can drop by the table's own
// width (beside a rail it is narrower than the window). It is positioned, so screen-reader-only labels inside stay inside it
// instead of widening the page on a phone.
export function Table({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className="@container relative overflow-x-auto">
      <table className={cn("w-full border-collapse text-sm", className)}>{children}</table>
    </div>
  );
}

export function Th({ className, num, ...props }: ThHTMLAttributes<HTMLTableCellElement> & { num?: boolean }) {
  return <th className={cn("h-10 whitespace-nowrap border-b border-border bg-surface-2/40 px-2.5 text-left text-xs font-medium text-fg-3 first:pl-5 last:pr-5 @[480px]:px-4 @[480px]:first:pl-5 @[480px]:last:pr-5", num && "text-right", className)} {...props} />;
}

export function Td({ className, num, ...props }: TdHTMLAttributes<HTMLTableCellElement> & { num?: boolean }) {
  return <td className={cn("border-b border-border px-2.5 py-3 align-middle text-fg first:pl-5 last:pr-5 @[480px]:px-4 @[480px]:first:pl-5 @[480px]:last:pr-5 [tr:last-child>&]:border-b-0", num && "tnum whitespace-nowrap text-right", className)} {...props} />;
}

export function Tr({ className, onClick, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn(onClick && "cursor-pointer transition-colors duration-100 hover:bg-surface-2/70", className)} onClick={onClick} {...props} />;
}

// Two lines in one cell: what it is, and a quieter detail beneath.
export function Cell2({ top, sub, mono }: { top: ReactNode; sub?: ReactNode; mono?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="truncate font-medium text-fg">{top}</span>
      {sub && <span className={cn("truncate text-xs text-fg-3", mono && "font-mono text-xs")}>{sub}</span>}
    </div>
  );
}

// PersonCell: a person's avatar, name and email.
export function PersonCell({ name, email, extra }: { name: ReactNode; email: string; extra?: ReactNode }) {
  const label = typeof name === "string" ? name : email;
  const initials = label.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[11px] font-medium text-fg-2" aria-hidden>
        {initials}
      </span>
      <Cell2 top={<>{name}{extra}</>} sub={email} />
    </div>
  );
}
