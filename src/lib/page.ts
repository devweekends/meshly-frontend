import { lazy, type ComponentType } from "react";

// page loads a page's code the first time it is opened, so a visitor doesn't
// download the whole dashboard. `pick` names the component in its file.
//
// After a release the old files are gone, so a window left open can't load
// the next page: it reloads once, which gets the new dashboard. Once a minute
// at most, so a broken connection ends at the crash screen, not in a loop.
export function page<M, K extends keyof M>(load: () => Promise<M>, pick: K) {
  return lazy(async () => {
    try {
      return { default: (await load())[pick] as ComponentType<PropsOf<M[K]>> };
    } catch (e) {
      if (reloadOnce()) return new Promise<never>(() => {}); // on its way out
      throw e;
    }
  });
}

type PropsOf<C> = C extends ComponentType<infer P> ? P : never;

function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem("pageReload") ?? 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem("pageReload", String(Date.now()));
  } catch {
    return false; // storage blocked: nothing would stop a loop
  }
  location.reload();
  return true;
}
