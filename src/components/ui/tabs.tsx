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
    <T.List data-quiet className={cn("-mb-px flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border", className)}>
      {tabs.map(([k, label]) => (
        <T.Trigger
          key={k}
          value={k}
          className="group relative flex h-11 shrink-0 items-center whitespace-nowrap px-0.5 text-sm font-medium text-fg-3 outline-none hover:text-fg focus-visible:text-fg data-[state=active]:text-fg after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 after:rounded-full after:bg-fg after:opacity-0 data-[state=active]:after:opacity-100"
        >
          <span className="flex h-8 items-center gap-1.5 rounded-md px-2.5 transition-colors duration-100 group-hover:bg-surface-2 group-focus-visible:shadow-[0_0_0_2px_var(--ring)]">{label}</span>
        </T.Trigger>
      ))}
    </T.List>
  );
}
