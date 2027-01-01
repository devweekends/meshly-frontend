import { Pause, Play } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Figure as Num } from "../components/dots";
import { Button } from "../components/ui/button";
import { useCalm, useInView, useScript } from "./board";

// A story told in parts, next to a board that shows each of them. It plays by
// itself while it is in view; a step that is pressed stays until you move on.

export interface Beat { secs: number; title: string; text: string }

export function usePlayer(story: Beat[], stage: RefObject<Element>) {
  const calm = useCalm(), seen = useInView(stage);
  // run: on to the end and round again; hold: one step, then stay there; stop: nothing moves.
  const [play, setPlay] = useState<"run" | "hold" | "stop">("run");
  const lengths = useMemo(() => story.map((b) => b.secs), [story]);
  const live = play !== "stop" && seen && !calm, { part, spent, go } = useScript(lengths, live, play === "hold");
  return {
    story, calm, live, play, setPlay, part,
    // How long the present part has played. A still picture shows a part as it ends.
    spent: () => (calm ? story[part].secs : spent.current),
    start: (at = 0) => { go(at); setPlay("run"); },
    show: (at: number) => { go(at); setPlay("hold"); },
  };
}

// Telling: the words of the part that plays, and what you can press. main is the
// one thing to do, and may depend on the part.
export function Telling({ player, main }: { player: ReturnType<typeof usePlayer>; main: [label: string, press: () => void] }) {
  const { story, part, play, setPlay, calm, show } = player, running = play === "run";
  return (
    <div className="mt-5 border-t border-white/10 pt-5">
      <div className="flex gap-4">
        <Num className="w-7 shrink-0 text-[34px] leading-8 text-[var(--mesh-dot)]">{part + 1}</Num>
        {/* Every part lies under the one that shows, so the longest sets the height and nothing jumps. */}
        <div className="grid min-w-0 flex-1 [&>*]:col-start-1 [&>*]:row-start-1">
          {story.map((b, i) => <Words key={i} beat={b} hidden />)}
          {/* Read out when someone picks a step, not while it plays by itself. */}
          <div aria-live={play === "hold" ? "polite" : "off"}><Words beat={story[part]} /></div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Button size="lg" className="min-h-11" onClick={main[1]}>{main[0]}</Button>
        {!calm && (
          <Button variant="ghost" size="icon" className="text-white/80 hover:bg-white/10 hover:text-white sm:ml-auto" onClick={() => setPlay(running ? "stop" : "run")} aria-label={running ? "Pause" : "Play"}>{running ? <Pause /> : <Play />}</Button>
        )}
        <div className="flex w-full sm:w-auto" role="group" aria-label="Steps">
          {story.map((b, i) => (
            <button key={i} type="button" onClick={() => show(i)} aria-label={`Step ${i + 1}: ${b.title}`} aria-current={i === part ? "step" : undefined} className="press grid h-11 flex-1 place-items-center rounded-md sm:w-9 sm:flex-none">
              <i className="key-dot" data-kind={i === part ? "lit" : i < part ? "half" : "dim"} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const Words = ({ beat, hidden }: { beat: Beat; hidden?: boolean }) => (
  <div aria-hidden={hidden} className={hidden ? "invisible" : undefined}>
    <p className="m-0! text-lg font-semibold">{beat.title}</p>
    <p className="mt-1! text-md leading-6 text-white/75">{beat.text}</p>
  </div>
);

// Stage: the board of a story, with words on it at some of its dots.
export const Stage = ({ of, className, children }: { of: RefObject<HTMLDivElement>; className?: string; children: ReactNode }) => <div ref={of} className={`relative ${className ?? "mt-5"}`}>{children}</div>;
export const Label = ({ plan, x, y, center, children }: { plan: { cols: number; rows: number }; x: number; y: number; center?: boolean; children: ReactNode }) => (
  <span aria-hidden className={`absolute whitespace-nowrap bg-mesh px-1 text-xs leading-4 text-white/70 sm:text-sm ${center ? "-translate-x-1/2" : ""}`} style={{ left: `${(x / plan.cols) * 100}%`, top: `${(y / plan.rows) * 100}%` }}>{children}</span>
);

// useStage: what a story's figure needs.
export const useStage = () => ({ box: useRef<HTMLDivElement>(null), stage: useRef<HTMLDivElement>(null) });
