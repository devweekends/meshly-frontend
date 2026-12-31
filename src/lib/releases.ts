import { useEffect, useState } from "react";

// Where Meshly's own files come from. The apps on GitHub are built for
// meshlycloud.com, so only its pages link to them: a server someone runs
// themselves hands out its own.
export const MESHLY = "https://meshlycloud.com";
export const RELEASES = "https://github.com/devweekends/meshly-agent/releases";
const LATEST = "https://api.github.com/repos/devweekends/meshly-agent/releases/latest";

// installServer is the server an install command should name. A page opened
// from a developer's own computer names the live one: nobody else can reach
// localhost.
export function installServer(server: string): string {
  try {
    const { hostname } = new URL(server);
    return /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\])$/.test(hostname) ? MESHLY : server.replace(/\/$/, "");
  } catch {
    return MESHLY;
  }
}

export type Release = { version: string; url: string; published: number; sizes: Record<string, number> };

// fileURL is a file of that release, or of the newest one while GitHub hasn't
// said which that is.
export const fileURL = (name: string, r?: Release | null) => (r ? `${RELEASES}/download/${r.version}/${name}` : `${RELEASES}/latest/download/${name}`);

let asked: Promise<Release> | null = null;

function latest(): Promise<Release> {
  asked ??= fetch(LATEST, { headers: { Accept: "application/vnd.github+json" }, credentials: "omit", referrerPolicy: "no-referrer" })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`GitHub answered ${r.status}`))))
    .then((d: { tag_name?: string; published_at?: string; assets?: { name: string; size: number }[] }) => {
      if (!/^v\d+\.\d+\.\d+$/.test(d.tag_name ?? "")) throw new Error("not a release");
      return { version: d.tag_name!, url: `${RELEASES}/tag/${d.tag_name}`, published: Date.parse(d.published_at ?? "") || 0, sizes: Object.fromEntries((d.assets ?? []).map((a) => [a.name, a.size])) };
    })
    .catch((e) => {
      asked = null; // ask again on the next visit
      throw e;
    });
  return asked;
}

// useRelease is Meshly's newest release on GitHub, or null until it is known.
// The links work without it (fileURL): only its name, date and sizes are missing.
export function useRelease(on: boolean): Release | null {
  const [release, setRelease] = useState<Release | null>(null);
  useEffect(() => {
    if (!on) return;
    let here = true;
    latest().then((r) => here && setRelease(r)).catch(() => {});
    return () => {
      here = false;
    };
  }, [on]);
  return release;
}
