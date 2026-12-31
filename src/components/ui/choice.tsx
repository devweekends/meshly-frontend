import * as RG from "@radix-ui/react-radio-group";
import * as TG from "@radix-ui/react-toggle-group";
import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

// ChoiceCards: a radio group shown as cards, for choices that need a sentence
// of explanation (app size, reliability, which cloud).
export function ChoiceCards<T extends string>({ value, onChange, children, label, className }: {
  value: T;
  onChange: (v: T) => void;
  children: ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <RG.Root value={value} onValueChange={(v) => onChange(v as T)} aria-label={label} className={cn("grid gap-3 sm:grid-cols-2", className)}>
      {children}
    </RG.Root>
  );
}

export function ChoiceCard({ value, title, description, icon, meta, disabled }: {
  value: string;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  meta?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <RG.Item
      value={value}
      disabled={disabled}
      className="press group relative flex w-full items-start gap-3 rounded-lg border border-border-strong bg-surface p-4 text-left shadow-xs outline-none hover:border-fg-4 focus-visible:shadow-[0_0_0_3px_var(--ring)] data-[state=checked]:border-accent data-[state=checked]:shadow-[0_0_0_1px_var(--accent)] data-[state=checked]:focus-visible:shadow-[0_0_0_1px_var(--accent),0_0_0_4px_var(--ring)] disabled:opacity-50 active:scale-[0.99]"
    >
      {icon && (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-fg-2 group-data-[state=checked]:border-transparent group-data-[state=checked]:bg-accent-soft group-data-[state=checked]:text-accent [&_svg]:size-4">
          {icon}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center justify-between gap-2 text-base font-medium text-fg">
          {title}
          {meta && <span className="text-sm font-normal text-fg-3 tnum">{meta}</span>}
        </span>
        {description && <span className="text-sm text-fg-3">{description}</span>}
      </span>
      <span aria-hidden className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface group-data-[state=checked]:border-accent group-data-[state=checked]:bg-accent">
        <span className="size-1.5 rounded-full bg-white opacity-0 group-data-[state=checked]:opacity-100" />
      </span>
    </RG.Item>
  );
}

// Segmented: a compact single choice, such as a chart's time window. Large, it
// switches what a whole page is about, and the choice is in blue.
export function Segmented<T extends string>({ value, onChange, options, label, className, large }: {
  value: T;
  onChange: (v: T) => void;
  options: [T, ReactNode][];
  label: string;
  className?: string;
  large?: boolean;
}) {
  return (
    <TG.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      aria-label={label}
      className={cn("inline-flex w-fit items-center gap-0.5 rounded-full border border-border p-0.5", large ? "bg-surface-2/50" : "bg-surface-2", className)}
    >
      {options.map(([k, l]) => (
        <TG.Item
          key={k}
          value={k}
          className={cn(
            "whitespace-nowrap rounded-full font-medium text-fg-3 outline-none transition-colors duration-100 hover:text-fg focus-visible:shadow-[0_0_0_2px_var(--ring)]",
            large
              ? "h-11 px-5 text-base sm:px-6 data-[state=on]:bg-primary data-[state=on]:text-primary-fg"
              : "h-7 px-3 text-sm data-[state=on]:bg-surface data-[state=on]:text-fg data-[state=on]:shadow-xs pointer-coarse:h-10",
          )}
        >
          {l}
        </TG.Item>
      ))}
    </TG.Root>
  );
}
