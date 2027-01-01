import { useCallback, useEffect, useRef, useState } from "react";
import { loadSite, useSite } from "../lib/site";

// BotCheck: Cloudflare Turnstile on the forms bots want (sign-up, a forgotten
// password, the front page's use case form), when the control plane has a site
// key (GET /api/v1/site). The widget stays invisible unless Cloudflare wants a
// click. A token works once and for 5 minutes, so token() waits for one and
// reset() asks for a fresh one after each try. Without a site key, token() is
// "" and the control plane asks for none.

type Turnstile = {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const blocked = "The bot check couldn't load. Allow challenges.cloudflare.com (a blocker may stop it), or try another browser.";
const unfinished = "The bot check didn't finish. Wait a moment and try again.";

// BotCheckError: the check couldn't give a token; its message says what to do.
export class BotCheckError extends Error {}

let loading: Promise<Turnstile> | null = null;

function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new BotCheckError(blocked)));
    s.onerror = () => reject(new BotCheckError(blocked));
    document.head.appendChild(s);
  }).catch((e) => {
    loading = null; // the next form may try again
    throw e;
  });
  return loading;
}

// useBotCheck: put `widget` inside the form. With lazy, the widget starts on
// start() (the form's first focus) or token(), so a page that only shows the
// form loads nothing from Cloudflare.
export function useBotCheck({ lazy = false } = {}) {
  const site = useSite();
  const key = site?.turnstile ?? "";
  const [armed, setArmed] = useState(!lazy);
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [round, setRound] = useState(0); // a new try after the script or the widget failed to load
  const [shown, setShown] = useState(false); // Cloudflare wants a click
  const id = useRef("");
  const token = useRef("");
  const failure = useRef("");
  const waiting = useRef<{ ok: (t: string) => void; no: (e: Error) => void }[]>([]);

  const settle = (t: string, why = "") => {
    token.current = t;
    failure.current = why;
    for (const w of waiting.current.splice(0)) {
      if (t) w.ok(t);
      else w.no(new BotCheckError(why || unfinished));
    }
  };

  useEffect(() => {
    if (!key || !armed || !box) return;
    let gone = false;
    loadTurnstile().then(
      (ts) => {
        if (gone) return;
        id.current = ts.render(box, {
          sitekey: key,
          theme: document.documentElement.dataset.theme === "dark" ? "dark" : "light",
          appearance: "interaction-only",
          size: "flexible",
          callback: (t: string) => settle(t),
          "expired-callback": () => {
            token.current = "";
          },
          "error-callback": () => {
            settle("", unfinished);
            return true; // handled here: no console error from the widget
          },
        });
      },
      (e: Error) => !gone && settle("", e.message),
    );
    return () => {
      gone = true;
      if (id.current) window.turnstile?.remove(id.current);
      id.current = "";
      token.current = "";
    };
  }, [key, armed, box, round]);

  // The widget is 0 pixels tall until Cloudflare wants a click, but would still
  // take a gap in the form. It stays out of the layout until it has a size:
  // clipped to nothing, never display: none, which stops the check.
  useEffect(() => {
    if (!box) return;
    const look = () => setShown([...box.querySelectorAll("*")].some((el) => el.getBoundingClientRect().height > 0));
    const sizes = new ResizeObserver(look);
    const added = new MutationObserver(() => {
      box.querySelectorAll("div, iframe").forEach((el) => sizes.observe(el));
      look();
    });
    added.observe(box, { childList: true, subtree: true });
    return () => {
      sizes.disconnect();
      added.disconnect();
    };
  }, [box]);

  const start = useCallback(() => setArmed(true), []);

  // token: the widget's token, once it has one (up to 30 seconds, for a
  // click); "" where the platform has no bot check.
  const get = useCallback(async () => {
    const s = await loadSite();
    if (!s.turnstile) return "";
    setArmed(true);
    if (token.current) return token.current;
    if (failure.current) throw new BotCheckError(failure.current);
    return new Promise<string>((ok, no) => {
      const t = setTimeout(() => no(new BotCheckError(unfinished)), 30000);
      waiting.current.push({ ok: (v) => (clearTimeout(t), ok(v)), no: (e) => (clearTimeout(t), no(e)) });
    });
  }, []);

  // reset: after each try, as a token works only once.
  const reset = useCallback(() => {
    token.current = "";
    failure.current = "";
    if (id.current) window.turnstile?.reset(id.current);
    else setRound((r) => r + 1);
  }, []);

  // The form shows token()'s errors with its own.
  const widget = key ? <div ref={setBox} className={shown ? "min-h-[65px]" : "pointer-events-none absolute size-0 overflow-hidden"} /> : null;
  return { widget, token: get, reset, start };
}
