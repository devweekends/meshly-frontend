import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// cn joins class names and lets later Tailwind classes win over earlier ones.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// A variable with one of these prefixes is built into the page, so it can't be
// a secret, and changing it needs a new build.
export const publicName = /^(VITE_|NEXT_PUBLIC_|NUXT_PUBLIC_|REACT_APP_|PUBLIC_|GATSBY_|EXPO_PUBLIC_|VUE_APP_)/;

// parseEnv reads NAME=value lines (a .env file), skipping comments and blanks.
export function parseEnv(text: string): [string, string][] {
  return text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && l.includes("=")).map((l) => {
    const at = l.indexOf("=");
    return [l.slice(0, at).replace(/^export\s+/, "").trim(), l.slice(at + 1).trim().replace(/^(['"])(.*)\1$/, "$2")] as [string, string];
  });
}

