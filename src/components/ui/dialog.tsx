import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

// Dialog: centred, on a solid scrim (no blur). Sheet: the phone-width nav.
export function Dialog({ open, onOpenChange, title, description, children, footer, className }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="ui-overlay fixed inset-0 z-50 bg-[var(--overlay)]" />
        <D.Content className={cn("ui-dialog fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface shadow-lg outline-none", className)}>
          <div className="flex flex-col gap-1.5 p-6 pb-0">
            <D.Title className="pr-8 text-lg font-semibold tracking-[-0.01em]">{title}</D.Title>
            {description ? <D.Description className="text-base text-fg-2">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
          </div>
          {children && <div className="px-6 pt-4">{children}</div>}
          <div className="mt-6 flex flex-col-reverse gap-2 rounded-b-xl border-t border-border bg-surface-2/60 px-6 py-4 sm:flex-row sm:justify-end">{footer}</div>
          <D.Close className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-md text-fg-3 hover:bg-surface-2 hover:text-fg" aria-label="Close">
            <X className="size-4" />
          </D.Close>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function Sheet({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="ui-overlay fixed inset-0 z-50 bg-[var(--overlay)]" />
        <D.Content className="ui-sheet fixed inset-y-0 left-0 z-50 flex w-[min(300px,85vw)] flex-col border-r border-border bg-bg shadow-lg outline-none">
          <D.Title className="sr-only">{title}</D.Title>
          <D.Description className="sr-only">{title}</D.Description>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
