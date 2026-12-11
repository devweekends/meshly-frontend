import { useEffect, useRef } from "react";
import { cn } from "../lib/utils";

// Dither: a slow field of light, drawn as ordered (Bayer 4×4) dither in the
// primary colour, for the landing hero. It renders at one pixel per `cell`
// CSS pixels and is scaled up with nearest-neighbour, so it stays crisp and
// cheap. It draws at ~24 fps only while on screen and the tab is visible,
// and holds one still frame for people who ask for reduced motion.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

export function Dither({ className, cell = 4 }: { className?: string; cell?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, img: ImageData | null = null;
    let rgb = [37, 99, 235], alpha = 70;
    let raf = 0, last = 0, prev = 0, visible = true;

    const readColour = () => {
      const st = getComputedStyle(canvas);
      const m = st.color.match(/\d+(\.\d+)?/g);
      if (m) rgb = m.slice(0, 3).map(Number);
      alpha = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches) ? 100 : 56;
    };
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = Math.max(1, Math.round(r.width / cell));
      h = Math.max(1, Math.round(r.height / cell));
      canvas.width = w;
      canvas.height = h;
      img = ctx.createImageData(w, h);
      readColour();
    };
    const draw = (t: number) => {
      if (!img) return;
      const d = img.data;
      const cx = w * 0.62, cy = h * 0.45, rr = Math.max(w, h) * 0.55;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          // Two slow interfering waves, brightest around the drawing.
          const wave = 0.5 + 0.25 * Math.sin(x * 0.07 + t * 0.9) * Math.cos(y * 0.09 - t * 0.6) + 0.25 * Math.sin((x + y) * 0.035 - t * 0.4);
          const dx = (x - cx) / rr, dy = (y - cy) / rr;
          const fall = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
          const v = wave * fall * 1.15;
          const i = (y * w + x) * 4;
          const on = v > BAYER[(y & 3) * 4 + (x & 3)];
          d[i] = rgb[0];
          d[i + 1] = rgb[1];
          d[i + 2] = rgb[2];
          d[i + 3] = on ? alpha : 0;
        }
      }
      ctx.putImageData(img, 0, 0);
    };

    resize();
    draw(0);
    const ro = new ResizeObserver(() => {
      resize();
      draw(last / 1000);
    });
    ro.observe(canvas);
    const mo = new MutationObserver(() => {
      readColour();
      draw(last / 1000);
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    if (still) return () => {
      ro.disconnect();
      mo.disconnect();
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - prev < 1000 / 24) return;
      last += Math.min(now - prev, 100);
      prev = now;
      draw(last / 1000);
    };
    const start = () => {
      if (!raf && visible && !document.hidden) {
        prev = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(canvas);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    start();
    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [cell]);
  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none text-primary [image-rendering:pixelated]", className)} />;
}
