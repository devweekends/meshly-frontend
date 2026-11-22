import * as T from "@radix-ui/react-tabs";
import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

export const Tabs = T.Root;
export const TabPanel = ({ value, children, className }: { value: string; children: ReactNode; className?: string }) => (
  <T.Content value={value} className={cn("flex flex-col gap-6 outline-none", className)}>{children}</T.Content>
);

// TabList: underlined tabs. Switching is instant: people switch tabs often.
// The list scrolls sideways on a narrow screen. The underline sits inside each
// tab (bottom-0): one pixel below it made the list a pixel taller than itself,
// and browsers then drew a vertical scrollbar beside the tabs.
export function TabList({ tabs, className }: { tabs: [string, ReactNode][]; className?: string }) {
  return (
    <T.List className={cn("-mb-px flex gap-5 overflow-x-auto overflow-y-hidden border-b border-border", className)}>
      {tabs.map(([k, label]) => (
        <T.Trigger
          key={k}
          value={k}
          className="relative flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm text-sm font-medium text-fg-3 outline-none hover:text-fg-2 focus-visible:text-fg data-[state=active]:text-fg after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary after:opacity-0 data-[state=active]:after:opacity-100 pointer-coarse:h-11"
        >
          {label}
        </T.Trigger>
      ))}
    </T.List>
  );
}
