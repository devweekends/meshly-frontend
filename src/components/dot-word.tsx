import { useEffect, useRef, useState } from "react";
import { DotArt } from "./dots";

// The mark and the name in dots, for the foot of the page. The tail of the "y" is
// left out: the picture stands on the edge below it.
const WORD = [
  "          ##",
  "        ######",
  "       ########             #####      #####                         ##          ##",
  "       ##########           #####      #####                        ###         ###",
  "        ##########          ######    ######                        ###         ###",
  "    ###  ##########         ######    ######                        ###         ###",
  "  ######  ###########       ######    ######      ##         #      ###   #     ###",
  " #########  #########       #######  #######    ######    #######   #########   ###  ###    ###",
  " ##########  ########       ### ###  ### ###   ########  #########  ##########  ###  ####   ###",
  "  ###########  ######       ### ###  ### ###  ###   #### ####  ###  ####  ####  ###   ###  ####",
  "   ###########  #####       ### ######## ###  ###    ### #####      ####   ###  ###   ###  ###",
  " ### #########  #####       ###  ######  ###  ##########  #######   ###    ###  ###   #### ###",
  "##### ######### #####       ###  ######  ###  ##########   #######  ###    ###  ###    #######",
  "######  ####### #####       ###  ######  ###  ###              #### ###    ###  ###    ######",
  "######   #####  #####       ###   ####   ###  ####  #### ####  #### ###    ###  ###    ######",
  "######    ####  #####       ###   ####   ###   ########   ########  ###    ###  ###     ####",
  "#####           #####       ###   ####   ###    ######     ######   ###    ###  ###     ####",
  " ###             ###                                                                    ####",
];
const COLS = Math.max(...WORD.map((r) => r.length));

// DotWord: as wide as its place, in whole pixels so that the dots stay round.
export function DotWord({ className }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null), [size, setSize] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize(Math.max(3, Math.min(11, Math.floor(el.clientWidth / COLS)))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <div ref={box} className={className} aria-hidden>{size > 0 && <DotArt rows={WORD} size={size} className="mx-auto" />}</div>;
}
