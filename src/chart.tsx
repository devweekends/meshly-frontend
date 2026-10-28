import { useEffect, useRef } from "react";

export interface Series {
  label: string;
  color: string; // a CSS variable, e.g. "--accent"
  pts: [number, number][];
  fill?: boolean;
  dashed?: boolean;
}

// LineChart draws a few series on a canvas with colors from the theme; window
// is how far back the x axis goes (ms), max fixes the y axis top.
export function LineChart({ series, unit, window, max }: { series: Series[]; unit: string; window: number; max?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const draw = () => {
      const canvas = ref.current;
      if (!canvas) return;
      const css = getComputedStyle(document.documentElement);
      const col = (v: string) => css.getPropertyValue(v).trim();
      const dpr = window_dpr();
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      const ctx = canvas.getContext("2d")!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const t1 = Date.now(), t0 = t1 - window;
      const top = max && max > 0 ? max : Math.max(0.1, ...series.flatMap((s) => s.pts.map((p) => p[1]))) * 1.2;
      const label = (v: number) => (v >= 100 ? Math.round(v) : Math.round(v * 100) / 100) + unit;
      ctx.font = "11px " + col("--ui");
      const L = 8 + Math.max(...[0, 0.5, 1].map((f) => ctx.measureText(label(top * f)).width));
      const R = 6, T = 8, B = 20;
      const x = (t: number) => L + ((Math.max(t0, Math.min(t1, t)) - t0) / (t1 - t0)) * (w - L - R);
      const y = (v: number) => T + (1 - Math.min(v, top) / top) * (h - T - B);
      ctx.fillStyle = col("--muted");
      ctx.strokeStyle = col("--line");
      ctx.lineWidth = 1;
      for (const f of [0, 0.5, 1]) {
        const yy = Math.round(y(top * f)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(L, yy);
        ctx.lineTo(w - R, yy);
        ctx.stroke();
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(label(top * f), L - 6, yy);
      }
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left";
      ctx.fillText(span(window) + " ago", L, h - 4);
      ctx.textAlign = "right";
      ctx.fillText("now", w - R, h - 4);
      for (const s of series) {
        if (!s.pts.length) continue;
        const c = col(s.color);
        ctx.setLineDash(s.dashed ? [5, 4] : []);
        ctx.beginPath();
        s.pts.forEach((p, i) => (i ? ctx.lineTo(x(p[0]), y(p[1])) : ctx.moveTo(x(p[0]), y(p[1]))));
        ctx.strokeStyle = c;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
        if (s.fill && s.pts.length > 1) {
          ctx.lineTo(x(s.pts[s.pts.length - 1][0]), y(0));
          ctx.lineTo(x(s.pts[0][0]), y(0));
          ctx.closePath();
          ctx.globalAlpha = 0.14;
          ctx.fillStyle = c;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    };
    draw();
    addEventListener("resize", draw);
    return () => removeEventListener("resize", draw);
  }, [series, unit, window, max]);
  return (
    <>
      <div className="chart">
        <canvas ref={ref} />
      </div>
      <div className="legend">
        {series.map((s) => {
          const last = s.pts.length ? s.pts[s.pts.length - 1][1] : null;
          return (
            <span key={s.label}>
              <i style={{ background: `var(${s.color})` }} />
              {s.label}
              {last == null ? "" : `: ${Math.round(last * 100) / 100}${unit}`}
            </span>
          );
        })}
        {series.every((s) => !s.pts.length) && <span>No readings yet.</span>}
      </div>
    </>
  );
}

const window_dpr = () => globalThis.devicePixelRatio || 1;

function span(ms: number) {
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.round(m / 60)} h` : `${m} min`;
}
