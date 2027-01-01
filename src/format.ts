export const cores = (milli: number) => `${+(milli / 1000).toFixed(2)}`;
export const mem = (mb: number) => (mb >= 1024 ? `${+(mb / 1024).toFixed(1)} GB` : `${mb} MB`);
// credits: whole from 100 up, two decimals below, three under one credit (an
// hour of a gigabyte costs less than a tenth of one).
export const credits = (c: number) => {
  const a = Math.abs(c), to = a < 1 ? 1000 : 100;
  return a >= 100 ? Math.round(c).toLocaleString() : (Math.round(c * to) / to).toString();
};

export function ago(ms?: number) {
  if (!ms) return "never";
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 5) return "just now";
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

export function dur(ms: number) {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h ${m % 60} min`;
  return `${Math.floor(h / 24)} d ${h % 24} h`;
}

// secs: a duration given in seconds, as people read it ("5.9 s", "10 min", "1 h 19 min").
export const secs = (s: number) => (s < 60 ? `${s.toFixed(1)} s` : dur(s * 1000));

export const when = (ms?: number) => (ms ? new Date(ms).toLocaleString() : "-");
// build is an image digest as people read it: its first 12 hex digits.
export const build = (digest?: string) => (digest ? digest.replace(/^sha256:/, "").slice(0, 12) : "");

// stamp: a short date and time for tables ("Oct 29, 14:05").
export const stamp = (ms?: number) =>
  ms ? new Date(ms).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";

// day: a date without the time ("Oct 29, 2026").
export const day = (ms?: number) => (ms ? new Date(ms).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) : "-");

// signed: a credit amount with its sign, so direction never rests on colour.
export const signed = (c: number) => (c > 0 ? "+" : c < 0 ? "−" : "") + credits(Math.abs(c));
