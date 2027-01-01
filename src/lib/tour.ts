import { useCallback, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import type { Me } from "../api";

// The product tour starts by itself once, after an account is made in this
// browser, and from the account menu whenever someone asks for it. Signing up
// leaves the new account's id here; finishing or closing the tour takes it
// away. It holds the id, not a yes, so someone else who logs in on the same
// computer doesn't get it, and accounts older than the tour never do.
const KEY = "meshly-tour-due";

export function rememberTour(id: string) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // no storage (a private window, say): the account menu still has the tour
  }
}

function tourDue(id: string) {
  try {
    return localStorage.getItem(KEY) === id;
  } catch {
    return false;
  }
}

function tourSeen() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}

// useTour runs the tour over the shell and returns what starts it by hand. The
// tour itself (components/tour.ts, with driver.js) loads only when it runs, so
// everyone else's page stays as light as it was.
export function useTour(me: Me | null) {
  const { pathname } = useLocation();
  const latest = useRef(me); // `me` is fetched again every 15 s: that must not restart the tour
  latest.current = me;
  const stop = useRef<(() => void) | null>(null);
  const run = useRef(0); // the newest start; an older one still loading gives up

  const start = useCallback(async () => {
    const mine = ++run.current;
    stop.current?.();
    stop.current = null;
    const { runTour } = await import("../components/tour");
    if (mine !== run.current || !latest.current) return;
    stop.current = runTour(latest.current, tourSeen);
  }, []);

  // Leaving the shell stops the tour but doesn't count as seeing it.
  useEffect(
    () => () => {
      run.current++;
      stop.current?.();
      stop.current = null;
    },
    [],
  );

  // Someone in the middle of activating a device finishes that first.
  const id = me?.user.id;
  const busy = pathname === "/activate";
  useEffect(() => {
    if (!id || busy || !tourDue(id)) return;
    start().catch(() => {}); // didn't load: it is still due, so the next visit tries again
  }, [id, busy, start]);

  return useCallback(() => {
    start().catch(() => toast.error("The tour didn't load. Check your connection and try again."));
  }, [start]);
}
