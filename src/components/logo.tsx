import { cn } from "../lib/utils";

// The mark: three machines joined into one mesh.
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-7 shrink-0", className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill="var(--primary)" />
      <path d="M16 8.75 9.25 20.5h13.5Z" fill="none" stroke="var(--primary-fg)" strokeOpacity="0.5" strokeWidth="1.6" strokeLinejoin="round" />
      <g fill="var(--primary-fg)">
        <circle cx="16" cy="8.75" r="2.9" />
        <circle cx="9.25" cy="20.5" r="2.9" />
        <circle cx="22.75" cy="20.5" r="2.9" />
      </g>
    </svg>
  );
}
