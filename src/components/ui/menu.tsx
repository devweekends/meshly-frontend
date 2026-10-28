import * as DM from "@radix-ui/react-dropdown-menu";
import { Check } from "lucide-react";
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from "react";
import { cn } from "../../lib/utils";

export const Menu = DM.Root;
export const MenuTrigger = DM.Trigger;
export const MenuGroup = DM.Group;
export const MenuRadioGroup = DM.RadioGroup;
export const MenuSub = DM.Sub;

export const MenuContent = forwardRef<ElementRef<typeof DM.Content>, ComponentPropsWithoutRef<typeof DM.Content>>(function MenuContent(
  { className, sideOffset = 6, ...props },
  ref,
) {
  return (
    <DM.Portal>
      <DM.Content ref={ref} sideOffset={sideOffset} className={cn("ui-pop z-50 min-w-52 overflow-hidden rounded-lg border border-border bg-surface p-1 text-fg shadow-lg", className)} {...props} />
    </DM.Portal>
  );
});

const itemClass =
  "relative flex h-8 cursor-default select-none items-center gap-2 rounded-md px-2 text-sm outline-none data-[highlighted]:bg-surface-2 data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-3 pointer-coarse:h-11";

export const MenuItem = forwardRef<ElementRef<typeof DM.Item>, ComponentPropsWithoutRef<typeof DM.Item> & { danger?: boolean }>(function MenuItem(
  { className, danger, ...props },
  ref,
) {
  return <DM.Item ref={ref} className={cn(itemClass, danger && "text-bad-fg data-[highlighted]:bg-bad-soft [&_svg]:text-bad-fg", className)} {...props} />;
});

export const MenuRadioItem = forwardRef<ElementRef<typeof DM.RadioItem>, ComponentPropsWithoutRef<typeof DM.RadioItem>>(function MenuRadioItem(
  { className, children, ...props },
  ref,
) {
  return (
    <DM.RadioItem ref={ref} className={cn(itemClass, "pr-8", className)} {...props}>
      {children}
      <DM.ItemIndicator className="absolute right-2 flex">
        <Check className="!text-fg" aria-hidden />
      </DM.ItemIndicator>
    </DM.RadioItem>
  );
});

export function MenuLabel({ className, ...props }: ComponentPropsWithoutRef<typeof DM.Label>) {
  return <DM.Label className={cn("px-2 pb-1 pt-1.5 text-xs font-medium text-fg-3", className)} {...props} />;
}

export function MenuSeparator({ className, ...props }: ComponentPropsWithoutRef<typeof DM.Separator>) {
  return <DM.Separator className={cn("-mx-1 my-1 h-px bg-border", className)} {...props} />;
}
