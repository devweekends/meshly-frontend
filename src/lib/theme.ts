import { useEffect, useState } from "react";

// The theme: the person's choice (system, light or dark), applied as
// <html data-theme>. index.html sets it before the first paint, so pages never
// flash the wrong colours; this keeps it in step afterwards.
export type ThemePref = "system" | "light" | "dark";

const query = "(prefers-color-scheme: dark)";

function stored(): ThemePref {
  try {
    const t = localStorage.getItem("theme");
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

const resolve = (p: ThemePref) => (p === "system" ? (matchMedia(query).matches ? "dark" : "light") : p);

export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(stored);
  const [resolved, setResolved] = useState<"light" | "dark">(() => resolve(stored()));
  useEffect(() => {
    const apply = () => {
      const r = resolve(pref);
      document.documentElement.dataset.theme = r;
      setResolved(r);
    };
    apply();
    try {
      if (pref === "system") localStorage.removeItem("theme");
      else localStorage.setItem("theme", pref);
    } catch {
      /* storage blocked: the choice lasts this visit */
    }
    if (pref !== "system") return;
    const mq = matchMedia(query);
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [pref]);
  return { pref, setPref, resolved };
}
