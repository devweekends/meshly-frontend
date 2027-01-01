import { lazy, type ComponentType } from "react";
import { Backdrop } from "../components/dither-field";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { EmptyState } from "../components/ui/feedback";

// load fetches a page's code when the page is opened. An update of the site
// takes the old files away, so a tab from before it reloads once and then has
// the new ones. If that doesn't help either, the page says so.
const KEY = "meshly:reloaded";
const noted = (on?: boolean) => {
  try {
    if (on === undefined) return !!sessionStorage.getItem(KEY);
    if (on) sessionStorage.setItem(KEY, "1"); else sessionStorage.removeItem(KEY);
    return true;
  } catch {
    return on === undefined; // no storage: never reload by itself
  }
};

export const load = (get: () => Promise<{ default: ComponentType }>) =>
  lazy(() => get().then(
    (page) => { noted(false); return page; },
    () => {
      if (!noted() && noted(true)) { location.reload(); return new Promise<never>(() => {}); }
      noted(false);
      return { default: Missing };
    },
  ));

function Missing() {
  return (
    <div className="relative isolate grid min-h-full place-items-center px-4 py-10">
      <Backdrop />
      <Card className="w-full max-w-md">
        <EmptyState title="This page didn't load" description="Check your internet, then try again." action={<Button onClick={() => location.reload()}>Try again</Button>} />
      </Card>
    </div>
  );
}
