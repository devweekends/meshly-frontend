import type { Site } from "./site";

// Analytics: Google Analytics and PostHog, each loaded only when the control
// plane names it (GET /api/v1/site), so a self-hosted Meshly sends nothing to
// either. Both are loaded from their own sites with a script tag, the way they
// recommend, so nothing of theirs is in this repository's dependencies.
//
// Both get a page's address without its hash or query (but for utm_ tags):
// device codes, sign-in state and reset tokens ride there. PostHog records sessions with every input
// masked, and with all text masked while someone is signed in or on a page
// that isn't public: the dashboard shows variables, SSH commands and keys.

type Gtag = (...args: unknown[]) => void;
type PostHogEvent = { properties?: Record<string, unknown> } | null;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
    posthog?: unknown;
  }
}

// The pages anyone sees. Text anywhere else is masked in replays.
const publicPages = new Set(["/", "/login", "/signup", "/forgot", "/privacy", "/terms", "/download"]);

// signedIn: true until the session says otherwise, so a replay never starts
// unmasked on a signed-in page (session.tsx sets it).
let signedIn = true;
export function setSignedIn(on: boolean) {
  signedIn = on;
}
const masked = () => signedIn || !publicPages.has(window.location.pathname);

// plainAddress: an address without its hash, and of its query only the
// utm_ campaign tags, so a post's link still shows where a visit came from.
function plainAddress(u: unknown): unknown {
  if (typeof u !== "string" || !u) return u;
  try {
    const x = new URL(u);
    const keep = new URLSearchParams();
    x.searchParams.forEach((v, k) => /^utm_(source|medium|campaign|term|content)$/.test(k) && keep.append(k, v.slice(0, 100)));
    const q = keep.toString();
    return x.origin + x.pathname + (q ? "?" + q : "");
  } catch {
    return u.split(/[?#]/)[0];
  }
}

function addScript(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

let google = "";

function startGoogle(id: string) {
  google = id;
  window.dataLayer = window.dataLayer || [];
  // gtag wants the arguments object itself, as Google's own snippet pushes it.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("js", new Date());
  // Page views are sent by hand (trackPage), with the plain address. Turn off
  // "Page changes based on browser history events" in the stream's enhanced
  // measurement, or Google counts each page twice, with its query.
  window.gtag("config", id, { send_page_view: false });
  addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`);
}

function startPostHog(key: string, host: string) {
  // PostHog's own snippet does this: a queue named posthog holding the init
  // call, which array.js picks up when it loads.
  const assets = host.replace(/^https:\/\/(us|eu)\.i\.posthog\.com$/, "https://$1-assets.i.posthog.com");
  const config = {
    api_host: host,
    defaults: "2026-08-30", // PostHog's settings of that date: page views on history changes, for an app like this one
    person_profiles: "identified_only",
    before_send(event: PostHogEvent) {
      const p = event?.properties;
      if (p) for (const k of ["$current_url", "$referrer", "$initial_current_url"]) if (k in p) p[k] = plainAddress(p[k]);
      return event;
    },
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: "*", // maskTextFn below decides for each piece of text
      maskTextFn: (text: string) => (masked() ? text.replace(/\S/g, "*") : text),
    },
  };
  const queue: unknown[] & { __SV?: number; _i?: unknown[] } = [];
  queue.__SV = 1;
  queue._i = [[key, config, "posthog"]];
  window.posthog = queue;
  addScript(`${assets}/static/array.js`);
}

let started = false;

// startAnalytics loads what the control plane turned on, once.
export function startAnalytics(site: Site) {
  if (started) return;
  started = true;
  const { google: ga, posthog } = site.analytics;
  if (ga) startGoogle(ga);
  if (posthog) startPostHog(posthog.key, posthog.host);
}

// trackPage reports a page view to Google Analytics (PostHog sees history
// changes itself). main.tsx calls it once analytics has started, and on every
// route change after that.
export function trackPage() {
  if (!google || !window.gtag) return;
  window.gtag("event", "page_view", { page_location: plainAddress(window.location.href), page_title: document.title });
}
