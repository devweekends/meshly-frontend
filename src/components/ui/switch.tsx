import * as Sw from "@radix-ui/react-switch";
import { cn } from "../../lib/utils";

export function Switch({ className, ...props }: Sw.SwitchProps) {
  return (
    <Sw.Root
      className={cn(
        "press inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent bg-surface-3 shadow-[inset_0_0_0_1px_var(--border-strong)] data-[state=checked]:bg-primary data-[state=checked]:shadow-none disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <Sw.Thumb className="block size-4 translate-x-0.5 rounded-full bg-surface shadow-sm transition-transform duration-150 ease-[var(--ease-out)] data-[state=checked]:translate-x-[18px] data-[state=checked]:bg-primary-fg" />
    </Sw.Root>
  );
}
