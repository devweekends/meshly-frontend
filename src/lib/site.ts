import { useEffect, useState } from "react";

// Site: what the control plane turns on for the web app (GET /api/v1/site):
// which analytics to load, and the bot check's site key. One build of the
// web app serves any control plane, so none of it is built in; an older
// control plane without the endpoint means everything off.
export type Site = {
  analytics: { google?: string; posthog?: { key: string; host: string } };
  turnstile?: string;
};

const off: Site = { analytics: {} };
let known: Site | null = null;
let asked: Promise<Site> | null = null;

export function loadSite(): Promise<Site> {
  asked ??= fetch("/api/v1/site", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : off))
    .catch(() => off)
    .then((s: Site | null) => (known = { ...off, ...s, analytics: { ...s?.analytics } }));
  return asked;
}

// useSite: null until the control plane has answered.
export function useSite(): Site | null {
  const [site, setSite] = useState(known);
  useEffect(() => {
    if (!known) loadSite().then(setSite);
  }, []);
  return site;
}
