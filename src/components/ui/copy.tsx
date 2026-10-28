import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { cn } from "../../lib/utils";
import { Button } from "./button";
import { Tooltip } from "./tooltip";

export function useCopy() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = (text: string, what = "Copied to clipboard") =>
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(true);
        toast.success(what);
      },
      () => toast.error("Could not copy: select the text and copy it yourself."),
    );
  return { copied, copy };
}

// CopyField: a command, key or link to copy, in monospace with its own button.
export function CopyField({ text, label = "Copy", className, prompt }: { text: string; label?: string; className?: string; prompt?: boolean }) {
  const { copied, copy } = useCopy();
  return (
    <div className={cn("group flex items-start gap-2 rounded-lg border border-border bg-surface-2/70 py-1.5 pl-3.5 pr-1.5", className)}>
      <code className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere] py-1 font-mono text-[12.5px] leading-5 text-fg">
        {prompt && <span className="select-none text-fg-4">$ </span>}
        {text}
      </code>
      <Tooltip content={copied ? "Copied" : label}>
        <Button variant="ghost" size="icon-sm" onClick={() => copy(text)} aria-label={label}>
          {copied ? <Check className="text-ok-fg" /> : <Copy />}
        </Button>
      </Tooltip>
    </div>
  );
}

// InlineCopy: a small copy button beside a value (an app's address).
export function InlineCopy({ text, label = "Copy" }: { text: string; label?: string }) {
  const { copied, copy } = useCopy();
  return (
    <Tooltip content={copied ? "Copied" : label}>
      <Button variant="ghost" size="icon-sm" className="size-7" onClick={() => copy(text)} aria-label={label}>
        {copied ? <Check className="size-3.5 text-ok-fg" /> : <Copy className="size-3.5" />}
      </Button>
    </Tooltip>
  );
}
