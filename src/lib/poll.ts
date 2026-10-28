import { useEffect, useRef, useState } from "react";

// usePoll loads data now and every `every` ms while the page is open. It skips
// the requests while the tab is hidden and catches up the moment it is shown.
export function usePoll<T>(load: () => Promise<T>, every: number, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const loadRef = useRef(load);
  loadRef.current = load;
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    const run = () => {
      if (document.hidden) return;
      setBusy(true);
      loadRef
        .current()
        .then((d) => live && (setData(d), setError("")))
        .catch((e) => live && setError(e.message))
        .finally(() => live && setBusy(false));
    };
    run();
    const t = setInterval(run, every);
    const shown = () => !document.hidden && run();
    document.addEventListener("visibilitychange", shown);
    return () => {
      live = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", shown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, every]);
  return { data, error, busy, loading: data === null && !error, reload: () => setTick((x) => x + 1) };
}
