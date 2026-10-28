import * as S from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "../../lib/utils";
import { controlClass } from "./input";

export interface Option<T extends string> {
  value: T;
  label: string;
}

// Select: a styled single choice. Small sets only; long lists want a combobox.
export function Select<T extends string>({ value, onChange, options, label, className, size = "md", disabled }: {
  value: T;
  onChange: (v: T) => void;
  options: Option<T>[];
  label: string; // the accessible name
  className?: string;
  size?: "sm" | "md";
  disabled?: boolean;
}) {
  return (
    <S.Root value={value} onValueChange={(v) => onChange(v as T)} disabled={disabled}>
      <S.Trigger
        aria-label={label}
        className={cn(controlClass, "inline-flex items-center justify-between gap-2 text-left data-[placeholder]:text-fg-4", size === "sm" ? "h-8 text-sm" : "h-9", "pointer-coarse:h-11", className)}
      >
        <S.Value />
        <S.Icon><ChevronDown className="size-4 text-fg-3" aria-hidden /></S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content position="popper" sideOffset={4} className="ui-pop z-50 max-h-[var(--radix-select-content-available-height)] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-border bg-surface p-1 shadow-lg">
          <S.Viewport>
            {options.map((o) => (
              <S.Item key={o.value} value={o.value} className="relative flex h-8 cursor-default select-none items-center rounded-md pl-2 pr-8 text-sm text-fg outline-none data-[highlighted]:bg-surface-2 pointer-coarse:h-11">
                <S.ItemText>{o.label}</S.ItemText>
                <S.ItemIndicator className="absolute right-2"><Check className="size-4" aria-hidden /></S.ItemIndicator>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
