import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ditherDown } from "./dots";
import { cn } from "../lib/utils";

export interface Series {
  label: string;
  color: string; // a CSS colour, usually var(--token)
  pts: [number, number][]; // [time ms, value], oldest first
  fill?: boolean;
  dashed?: boolean; // a reference line, such as a size limit
}

const H = 200;
const T = 10, R = 10, B = 26;

// niceCeil rounds an axis top up to a step whose half is round too (the
// middle gridline), times a power of ten.
const steps = [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10];
function niceCeil(v: number) {
  if (!(v > 0)) return 1;
  const e = 10 ** Math.floor(Math.log10(v));
  return (steps.find((s) => v / e <= s + 1e-9) ?? 10) * e;
}

const num = (v: number) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString() : Math.abs(v) >= 10 ? `${+v.toFixed(1)}` : `${+v.toFixed(2)}`);

function ago(ms: number) {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}

function clock(t: number, window: number) {
  const d = new Date(t);
  if (window <= 2 * 3600000) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  if (window <= 2 * 86400000) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });
}

// nearest: the index of the point closest in time to t (points sorted by time).
function nearest(pts: [number, number][], t: number) {
  let lo = 0, hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid][0] < t) lo = mid;
    else hi = mid;
  }
  return Math.abs(pts[lo][0] - t) <= Math.abs(pts[hi][0] - t) ? lo : hi;
}

// gapOf: how far apart two readings may be and still be joined by a line.
// Further apart means the machine stopped reporting, so the line breaks.
function gapOf(pts: [number, number][]) {
  if (pts.length < 3) return Infinity;
  const d = pts.slice(1).map((p, i) => p[0] - pts[i][0]).sort((a, b) => a - b);
  return Math.max(4 * d[d.length >> 1], 20000);
}

// LineChart: a few series over a time window ending now. Hover or focus it and
// use the arrow keys to read every series at one moment.
export function LineChart({ series, window, max, unit = "", format = num, label, refetching, className }: {
  series: Series[];
  window: number; // ms back from now
  max?: number; // a fixed axis top, e.g. 100 for percentages
  unit?: string;
  format?: (v: number) => string;
  label: string; // what the chart shows, for screen readers
  refetching?: boolean;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [hover, setHover] = useState<number | null>(null); // a time
  const [now, setNow] = useState(Date.now());
  const clip = useId();
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => setNow(Date.now()), [series]);

  const t1 = now, t0 = now - window;
  const values = series.flatMap((s) => s.pts.map((p) => p[1]));
  const top = max && max > 0 ? max : niceCeil(Math.max(0, ...values) * 1.15 || 1);
  const tick = (v: number) => format(v) + unit;
  const L = Math.max(...[0, 0.5, 1].map((f) => tick(top * f).length)) * 6.6 + 12;
  const pw = Math.max(1, w - L - R), ph = H - T - B;
  const x = (t: number) => L + ((Math.max(t0, Math.min(t1, t)) - t0) / (t1 - t0)) * pw;
  const y = (v: number) => T + (1 - Math.max(0, Math.min(v, top)) / top) * ph;

  const drawn = useMemo(
    () =>
      series.map((s) => {
        const pts = s.pts.filter((p) => p[0] >= t0 - 60000);
        const gap = gapOf(pts);
        const segs: [number, number][][] = [];
        for (const p of pts) {
          const last = segs[segs.length - 1];
          if (last && p[0] - last[last.length - 1][0] <= gap) last.push(p);
          else segs.push([p]);
        }
        return { ...s, pts, gap, segs };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, t0],
  );
  const ref = drawn.find((s) => !s.dashed && s.pts.length) ?? drawn.find((s) => s.pts.length);
  const empty = !ref;

  const line = (seg: [number, number][]) => seg.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join("");
  const area = (seg: [number, number][]) => `${line(seg)}L${x(seg[seg.length - 1][0]).toFixed(1)},${y(0)}L${x(seg[0][0]).toFixed(1)},${y(0)}Z`;

  // The readout at the hovered moment: every series that has a reading near it.
  const at = hover == null || !ref ? null : ref.pts[nearest(ref.pts, hover)][0];
  const readout =
    at == null
      ? []
      : drawn.flatMap((s) => {
          if (!s.pts.length) return [];
          const p = s.pts[nearest(s.pts, at)];
          return Math.abs(p[0] - at) <= (s.dashed ? Infinity : s.gap) ? [{ s, v: p[1] }] : [];
        });

  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (!ref) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    if (px < L - 4 || px > w - R + 4) return setHover(null);
    setHover(t0 + ((px - L) / pw) * (t1 - t0));
  };
  const key = (e: KeyboardEvent) => {
    if (!ref) return;
    const i = at == null ? ref.pts.length - 1 : nearest(ref.pts, at);
    const go = (j: number) => {
      e.preventDefault();
      setHover(ref.pts[Math.max(0, Math.min(ref.pts.length - 1, j))][0]);
    };
    if (e.key === "ArrowLeft") go(i - (e.shiftKey ? 10 : 1));
    else if (e.key === "ArrowRight") go(i + (e.shiftKey ? 10 : 1));
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(ref.pts.length - 1);
    else if (e.key === "Escape") setHover(null);
  };

  const hx = at == null ? 0 : x(at);
  const tipLeft = hx > w - 200;

  // The shade under a line starts at the line's own peak, so a low line has one too.
  const shades = drawn.map((s) => { const from = y(Math.max(0, ...s.pts.map((p) => p[1]))); return { from, rows: Math.ceil((y(0) - from) / 5) + 1 }; });
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div
        ref={box}
        className={cn("relative rounded-md outline-none focus-visible:shadow-[0_0_0_3px_var(--ring)]", refetching && "refetching")}
        style={{ height: H }}
        tabIndex={empty ? -1 : 0}
        role="img"
        aria-label={`${label}. ${empty ? "No readings yet." : "Use the left and right arrow keys to read values."}`}
        onKeyDown={key}
        onBlur={() => setHover(null)}
      >
        {w > 0 && (
          <svg width={w} height={H} className="block touch-pan-y select-none" onPointerMove={move} onPointerLeave={() => setHover(null)} aria-hidden>
            <defs>
              <clipPath id={clip}>
                <rect x={L} y={0} width={pw} height={T + ph + 1} />
              </clipPath>
              {drawn.map((s, k) => ditherDown(shades[k].rows).map((d, n) => (
                <pattern key={`${s.label}-${n}`} id={`${clip}-g${k}-${n}`} x={L} y={shades[k].from} width={40} height={shades[k].rows * 5} patternUnits="userSpaceOnUse">
                  <path d={d} transform="translate(2.5 2.5) scale(5)" stroke={s.color} strokeWidth={0.5} strokeLinecap="round" opacity={s.fill ? 0.75 : 0.45} />
                </pattern>
              )))}
            </defs>
            {[0, 0.5, 1].map((f) => {
              const yy = Math.round(y(top * f)) + 0.5;
              return (
                <g key={f}>
                  <line x1={L} x2={w - R} y1={yy} y2={yy} stroke={f === 0 ? "var(--chart-axis)" : "var(--chart-grid)"} strokeWidth={1} />
                  <text x={L - 8} y={yy} dy="0.32em" textAnchor="end" className="fill-fg-3 text-[11px] tnum">{tick(top * f)}</text>
                </g>
              );
            })}
            <text x={L} y={H - 6} className="fill-fg-3 text-[11px]">{ago(window)}</text>
            <text x={L + pw / 2} y={H - 6} textAnchor="middle" className="fill-fg-3 text-[11px]">{ago(window / 2)}</text>
            <text x={w - R} y={H - 6} textAnchor="end" className="fill-fg-3 text-[11px]">Now</text>
            <g clipPath={`url(#${clip})`}>
              {/* Under every solid line, a dither down to the axis; dashed ones (limits) stay lines. */}
              {drawn.map((s, k) =>
                s.segs.map((seg, i) =>
                  !s.dashed && seg.length > 1 ? [0, 1, 2].map((n) => <path key={`${s.label}-a${i}-${n}`} d={area(seg)} fill={`url(#${clip}-g${k}-${n})`} className={n ? "dot-sink" : undefined} style={{ ["--w" as string]: `${n * -1900 - k * 700}ms` }} />) : null,
                ),
              )}
              {drawn.map((s) =>
                s.segs.map((seg, i) =>
                  seg.length > 1 ? (
                    <path key={`${s.label}-l${i}`} d={line(seg)} fill="none" stroke={s.color} strokeWidth={s.dashed ? 1.5 : 2} strokeDasharray={s.dashed ? "4 4" : undefined} strokeLinejoin="round" strokeLinecap="round" />
                  ) : (
                    <circle key={`${s.label}-p${i}`} cx={x(seg[0][0])} cy={y(seg[0][1])} r={2} fill={s.color} />
                  ),
                ),
              )}
            </g>
            {at != null && (
              <g>
                <line x1={hx} x2={hx} y1={T} y2={T + ph} stroke="var(--fg-4)" strokeWidth={1} />
                {readout.filter((r) => !r.s.dashed).map((r) => (
                  <circle key={r.s.label} cx={hx} cy={y(r.v)} r={4} fill={r.s.color} stroke="var(--surface)" strokeWidth={2} />
                ))}
              </g>
            )}
          </svg>
        )}
        {empty && w > 0 && (
          <div className="pointer-events-none absolute flex items-center justify-center text-sm text-fg-3" style={{ left: L, right: R, top: T, height: ph }}>
            No readings yet
          </div>
        )}
        {at != null && readout.length > 0 && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-36 rounded-lg border border-border bg-surface px-3 py-2 shadow-md"
            style={tipLeft ? { right: w - hx + 12 } : { left: hx + 12 }}
          >
            <div className="mb-1.5 text-xs text-fg-3 tnum">{clock(at, window)}</div>
            <div className="flex flex-col gap-1">
              {readout.map((r) => (
                <div key={r.s.label} className="flex items-center gap-2 text-sm">
                  <LineKey color={r.s.color} dashed={r.s.dashed} />
                  <span className="font-semibold text-fg tnum">{format(r.v)}{unit}</span>
                  <span className="text-fg-3">{r.s.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {series.length > 1 && (
        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
          {drawn.map((s) => {
            const last = s.pts.length ? s.pts[s.pts.length - 1][1] : null;
            return (
              <span key={s.label} className="inline-flex items-center gap-2">
                <LineKey color={s.color} dashed={s.dashed} />
                <span className="text-fg-2">{s.label}</span>
                {last != null && <span className="font-medium text-fg tnum">{format(last)}{unit}</span>}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LineKey({ color, dashed }: { color: string; dashed?: boolean }) {
  return (
    <svg width="14" height="4" className="shrink-0" aria-hidden>
      <line x1="1" x2="13" y1="2" y2="2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeDasharray={dashed ? "3 3" : undefined} />
    </svg>
  );
}
