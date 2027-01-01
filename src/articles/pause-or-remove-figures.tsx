import { useRef } from "react";
import { useInView } from "./board";
import { Sign } from "./covers";

// Three ways to stop, and what each leaves behind.

const facts = ["Apps here", "Your list", "Its files", "To come back"];
const ways: { sign: "pause" | "stop" | "remove"; name: string; text: string; says: string[] }[] = [
  { sign: "pause", name: "Pause", text: "For an evening, or a busy week.", says: ["Move away", "Still on it", "Stay", "Press Resume"] },
  { sign: "stop", name: "Stop sharing", text: "For good, but Meshly stays.", says: ["Move away", "Gone from it", "Stay", "Join again"] },
  { sign: "remove", name: "Remove", text: "Meshly leaves this computer.", says: ["Move away", "Gone from it", "Deleted", "Install again"] },
];

export function WaysOut() {
  const box = useRef<HTMLUListElement>(null), live = useInView(box);
  return (
    <figure>
      <ul ref={box} className="ink m-0! grid overflow-hidden rounded-2xl sm:grid-cols-3">
        {ways.map(({ sign, name, text, says }, n) => (
          <li key={name} className={`grid min-w-0 grid-cols-[72px_minmax(0,1fr)] gap-x-4 border-white/10 p-5 sm:block ${n ? "border-t sm:border-l sm:border-t-0" : ""}`}>
            <Sign of={sign} live={live} />
            <div>
              <p className="m-0! sm:mt-5! text-lg font-semibold leading-6">{name}</p>
              <p className="m-0! text-sm leading-5 text-white/70">{text}</p>
            </div>
            <dl className="col-span-2 mt-4 grid gap-y-1.5 text-sm leading-5">
              {facts.map((f, i) => <div key={f} className="flex justify-between gap-3 border-t border-white/10 pt-1.5"><dt className="text-white/70">{f}</dt><dd className="text-right font-medium">{says[i]}</dd></div>)}
            </dl>
          </li>
        ))}
      </ul>
    </figure>
  );
}
