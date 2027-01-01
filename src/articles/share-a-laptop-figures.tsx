import { useRef, useState } from "react";
import { Segmented } from "../components/ui/choice";
import { lot } from "../lib/dither";
import { again, Board, GREY, LIT, NONE, RING, twinkle, useInView, useWide, type Scene } from "./board";
import { Caption, Key } from "./parts";
import { laptop } from "./sprites";
import { cn } from "../lib/utils";

// How much to share: the app's three ready choices, as a part of one laptop.
// The app works them out as it does here (presetsFor in the desktop app): More
// is all it may share, Balanced half of that and Light a quarter.

type Choice = "light" | "balanced" | "more";
const MOST = 0.8; // of the picture's laptop: an example, the app works out the real one
const choices: Record<Choice, { name: string; part: number; text: string }> = {
  light: { name: "Light", part: 0.25, text: "You won't notice it. About a quarter of what this computer may share." },
  balanced: { name: "Balanced", part: 0.5, text: "The one Meshly recommends, and already picked. About half of what it may share." },
  more: { name: "More", part: 1, text: "For when you're away. All of what it may share. The rest always stays yours." },
};

// A laptop seen from the front; its screen is its memory, a dot for each piece.
const shares = (cols: number, w: number, h: number, part: number): Scene => (pen, t) => {
  const iw = w - 4, ih = h - 2, lent = Math.round((iw - 2) * MOST * part);
  laptop(pen, Math.round((cols - w) / 2), 2, w, h, 1, (u, v) => {
    if (!u || !v || u === iw - 1 || v === ih - 1) return NONE;
    return again(u >= iw - 1 - lent ? LIT : GREY, twinkle(u, v, t, 0.05));
  });
};

export function HowMuch() {
  const box = useRef<HTMLDivElement>(null), live = useInView(box), wide = useWide(box, 560);
  const [pick, setPick] = useState<Choice>("balanced"), cols = wide ? 62 : 38, w = wide ? 44 : 34, h = wide ? 18 : 15;
  return (
    <figure>
      <div ref={box} className="ink rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented className="on-mesh pointer-coarse:[&>button]:h-11" label="How much to share" value={pick} onChange={setPick} options={(Object.keys(choices) as Choice[]).map((k) => [k, choices[k].name])} />
          <Key items={[["lit", "shared"], ["grey", "yours"]]} />
        </div>
        <Board key={cols} className="mt-4" cols={cols} rows={h + 6} scene={shares(cols, w, h, choices[pick].part)} live={live} still={2.3} />
        <p className="mt-4! min-h-[72px] text-md sm:min-h-[24px] leading-6 text-white/80" aria-live="polite">{choices[pick].text}</p>
      </div>
      <Caption>An example, not your computer. The app works out the real amounts and shows them on each choice.</Caption>
    </figure>
  );
}

// The guide's cover: a laptop whose screen fills with what it shares.
const cover = (cols: number, rows: number, w: number, h: number): Scene => (pen, t) => {
  const iw = w - 4, x = Math.round((cols - w) / 2), y = Math.round((rows - h) / 2) - 1;
  laptop(pen, x, y, w, h, 1, (u, v) => {
    const edge = iw * (0.52 + 0.06 * Math.sin(t * 0.5)) + (lot(u, v) - 0.5) * 7;
    return u > iw - edge ? (twinkle(u, v, t, 0.06) ? RING : LIT) : lot(u + 7, v) > 0.86 ? GREY : NONE;
  });
};
const small = cover(44, 26, 32, 17);

export function ShareCover({ className }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null), live = useInView(box);
  return <div ref={box} aria-hidden className={cn("ink overflow-hidden", className)}><Board cols={44} rows={26} scene={small} live={live} still={2.3} /></div>;
}
