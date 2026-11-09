import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// cn joins class names and lets later Tailwind classes win over earlier ones.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// parseEnv reads NAME=value lines (a .env file), skipping comments and blanks.
export function parseEnv(text: string): [string, string][] {
  return text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && l.includes("=")).map((l) => {
    const at = l.indexOf("=");
    return [l.slice(0, at).replace(/^export\s+/, "").trim(), l.slice(at + 1).trim().replace(/^(['"])(.*)\1$/, "$2")] as [string, string];
  });
}
