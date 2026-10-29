import * as T from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";

// Tooltips wait 400 ms the first time; once one is open, the next opens at
// once (Radix skips the delay), so scanning a toolbar stays quick.
export const TooltipProvider = ({ children }: { children: ReactNode }) => (
  <T.Provider delayDuration={400} skipDelayDuration={300}>{children}</T.Provider>
);

export function Tooltip({ content, children, side = "top" }: { content: ReactNode; children: ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content side={side} sideOffset={6} className="ui-pop z-50 max-w-xs rounded-md bg-inverse px-2 py-1 text-xs font-medium text-inverse-fg shadow-md">
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
