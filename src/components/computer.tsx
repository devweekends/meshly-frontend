import { memo, useId, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { SceneArt } from "./app-face";
import type { Kind } from "./demo-state";

// Computers for the reliability demo: laptops, a mini PC, a tower, a server and
// a rack, built from flat faces placed in space, so a lid really closes. Every length
// is in cqw (a hundredth of the computer's own width), so they scale together.

export type Screen = "app" | "warm" | "starting" | "none";

const words: Record<Screen, string> = { app: "Serving", warm: "Warm copy", starting: "Starting", none: "" };

const rows = (n: number) => Array.from({ length: n }, (_, i) => i);

// Keys: five rows, each shifted a little as on a real keyboard, and a space bar.
const keys = [
  ...rows(14).map((i) => [36 + i * 13.5, 16, 11.6, 6]),
  ...rows(14).map((i) => [36 + i * 13.5, 24.5, 11.6, 11.6]),
  [36, 38.5, 18, 11.6], ...rows(12).map((i) => [56 + i * 13.5, 38.5, 11.6, 11.6]), [218, 38.5, 5, 11.6],
  [36, 52.5, 22, 11.6], ...rows(11).map((i) => [60 + i * 13.5, 52.5, 11.6, 11.6]), [208.5, 52.5, 14.5, 11.6],
  [36, 66.5, 28, 11.6], ...rows(10).map((i) => [66 + i * 13.5, 66.5, 11.6, 11.6]), [201, 66.5, 22, 11.6],
  ...rows(4).map((i) => [36 + i * 14.5, 80.5, 12.6, 11.6]), [94, 80.5, 66, 11.6], ...rows(4).map((i) => [162 + i * 15.4, 80.5, 13.4, 11.6]),
];

function Deck({ dark }: { dark: boolean }) {
  const id = useId();
  return (
    <svg viewBox="0 0 260 176" className="block size-full" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          {dark ? <><stop offset="0" stopColor="#4b4f59" /><stop offset="1" stopColor="#33363e" /></> : <><stop offset="0" stopColor="#dfe2e7" /><stop offset="1" stopColor="#b7bbc4" /></>}
        </linearGradient>
      </defs>
      <rect width="260" height="176" rx="9" fill={`url(#${id})`} />
      <rect x="32" y="12" width="195" height="84" rx="4" fill={dark ? "#1b1d22" : "#8f949e"} />
      {keys.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} rx="1.8" fill={dark ? "#0d0e11" : "#1d1f25"} />)}
      {[10, 237].map((x) => rows(33).map((i) => <circle key={`${x}-${i}`} cx={x + (i % 3) * 5} cy={18 + Math.floor(i / 3) * 7} r="1" fill="#000" opacity={dark ? 0.5 : 0.35} />))}
      <rect x="82" y="104" width="96" height="62" rx="5" fill={dark ? "#3d4049" : "#cbced5"} stroke="#000" strokeOpacity="0.18" />
    </svg>
  );
}

// What is on a laptop's screen: its owner's own work, and Meshly's window when
// it runs a copy of the app.
function Display({ dark, show, app }: { dark: boolean; show: Screen; app: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 240 150" className="block size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {dark ? <><stop offset="0" stopColor="#12283a" /><stop offset="1" stopColor="#2c6573" /></> : <><stop offset="0" stopColor="#9cc4ec" /><stop offset="1" stopColor="#f3dcc2" /></>}
        </linearGradient>
      </defs>
      <rect width="240" height="150" fill={`url(#${id})`} />
      {dark
        ? <><path d="M0 104 C40 84 70 116 116 98 S196 76 240 96 V150 H0Z" fill="#1c4b59" /><path d="M0 126 C50 106 96 134 146 118 S214 112 240 122 V150 H0Z" fill="#103240" /></>
        : <><path d="M0 104 L44 66 L74 92 L112 50 L158 100 L188 78 L240 116 V150 H0Z" fill="#7f9cba" /><path d="M0 128 C40 112 84 132 128 120 S206 116 240 130 V150 H0Z" fill="#4d6a86" /></>}
      <rect width="240" height="8" fill="#000" opacity="0.22" />

      {/* The owner's own work, always in front of nothing it needs. */}
      <g transform="translate(14 22)">
        <rect width="112" height="92" rx="4" fill={dark ? "#1b1e25" : "#fff"} stroke="#000" strokeOpacity="0.15" />
        <path d="M0 4a4 4 0 0 1 4-4h104a4 4 0 0 1 4 4v7H0z" fill={dark ? "#282c35" : "#eceef1"} />
        {["#ec6a5e", "#f4bf4f", "#61c554"].map((c, i) => <circle key={c} cx={7 + i * 6} cy="5.6" r="1.8" fill={c} />)}
        {(dark ? [40, 62, 54, 30, 70, 48, 58, 26] : [66, 88, 80, 92, 54, 84, 90, 40]).map((w, i) => (
          <rect key={i} x={dark ? 10 + [0, 6, 12, 12, 6, 6, 12, 0][i] : 10} y={18 + i * 8.6} width={w} height="3.4" rx="1.7" fill={dark ? ["#7aa2f7", "#8b93a5", "#9ece6a", "#8b93a5"][i % 4] : i ? "#c3c8d1" : "#6d7482"} />
        ))}
      </g>

      <g style={{ opacity: show === "none" ? 0 : show === "app" ? 1 : 0.9, transform: show === "none" ? "translateY(8px)" : "none" }} className="transition-[opacity,transform] duration-500 ease-out">
        <g transform="translate(56 26)">
          <rect x="1" y="3" width="176" height="112" rx="7" fill="#000" opacity="0.28" />
          <rect width="176" height="112" rx="7" fill="#1b2a55" />
          <circle cx="12" cy="10.500" r="3.400" fill={show === "warm" ? "none" : "#60a5fa"} stroke="#60a5fa" strokeWidth="1.400" className={show === "starting" ? "dot-pulse" : undefined} />
          <text x="21" y="15" fontSize="12.500" fontWeight="600" fill="#fff">{app}</text>
          <svg x="4" y="21" width="168" height="87" viewBox="0 0 240 120" preserveAspectRatio="xMidYMid slice" className="quiet">{app && <SceneArt name={app} />}</svg>
          {show !== "app" && <><rect x="4" y="21" width="168" height="87" fill="#0d1730" opacity="0.720" /><text x="88" y="70" fontSize="17" fontWeight="600" textAnchor="middle" fill="#cfe0ff">{words[show]}</text></>}
        </g>
      </g>
    </svg>
  );
}

const face = "absolute left-1/2 top-1/2 block";

// A laptop is 78 wide and 52 deep; its hinge is at the back of the deck.
function LaptopModel({ dark = false, off: closed, show, app, turn }: Look & { dark?: boolean }) {
  const W = 78, D = 52, Y = 17, edge = dark ? "#2a2c33" : "#9ea3ad", shell = dark ? "linear-gradient(150deg,#50545f,#363943 60%,#2d3038)" : "linear-gradient(150deg,#eceef1,#c3c7cf 60%,#afb3bd)";
  const flat = { width: `${W}cqw`, height: `${D}cqw`, marginLeft: `${-W / 2}cqw`, marginTop: `${-D / 2}cqw`, borderRadius: "2.7cqw" };
  return (
    <Stage turn={turn}>
      <span className={face} style={{ ...flat, transform: `translateY(${Y + 3}cqw) rotateX(90deg) scale(1.22)`, background: "radial-gradient(closest-side, rgb(0 0 0 / 0.75), transparent)" }} />
      {rows(5).map((i) => <span key={i} className={face} style={{ ...flat, background: i === 4 ? edge : dark ? "#3a3d46" : "#b9bdc6", transform: `translateY(${Y + 2.2 - i * 0.5}cqw) rotateX(90deg)` }} />)}
      <span className={face} style={{ ...flat, transform: `translateY(${Y}cqw) rotateX(90deg)` }}><Deck dark={dark} /></span>
      {/* The light of the screen on the keys. */}
      <span className={cn(face, "transition-opacity duration-500")} style={{ ...flat, opacity: closed ? 0 : 1, transform: `translateY(${Y - 0.1}cqw) rotateX(90deg)`, background: "linear-gradient(rgb(170 205 255 / 0.3), transparent 45%)" }} />
      <span className="lid absolute left-1/2 block" style={{ width: `${W}cqw`, height: `${D}cqw`, marginLeft: `${-W / 2}cqw`, bottom: "50%", transform: `translateY(${Y - 0.5}cqw) translateZ(${-D / 2}cqw) rotateX(${closed ? -90 : 13}deg)` }}>
        {rows(3).map((i) => <span key={i} className="absolute inset-0 block" style={{ borderRadius: "2.7cqw", background: dark ? "#3a3d46" : "#b9bdc6", transform: `translateZ(${-0.35 - i * 0.35}cqw)` }} />)}
        <span className="absolute inset-0 block overflow-hidden bg-[#08090c]" style={{ borderRadius: "2.7cqw", padding: "1.9cqw", boxShadow: `inset 0 0 0 0.35cqw ${edge}`, backfaceVisibility: "hidden" }}>
          <span className="absolute left-1/2 block rounded-full bg-[#2c3038]" style={{ top: "0.65cqw", width: "0.8cqw", height: "0.8cqw" }} />
          <span className={cn("block size-full overflow-hidden transition-opacity duration-300", closed && "opacity-0")} style={{ borderRadius: "1.1cqw" }}><Display dark={dark} show={show} app={app} /></span>
        </span>
        <span className="absolute inset-0 block" style={{ borderRadius: "2.7cqw", background: shell, transform: "translateZ(-1.4cqw) rotateY(180deg)", backfaceVisibility: "hidden" }} />
      </span>
    </Stage>
  );
}

// Case: a box of any size standing on the floor, with its front drawn on it.
// Off is dark, not gone.
function Case({ w, h, d, floor, turn, off, front, side = "linear-gradient(#30343e,#1a1d24)", top = "linear-gradient(#5a5f6b,#434752)", round = 0 }: { w: number; h: number; d: number; floor: number; turn: number; off: boolean; front: ReactNode; side?: string; top?: string; round?: number }) {
  const at = (a: number, b: number) => ({ width: `${a}cqw`, height: `${b}cqw`, marginLeft: `${-a / 2}cqw`, marginTop: `${-b / 2}cqw`, borderRadius: `${round}cqw` }), y = floor - h / 2;
  return (
    <Stage turn={turn}>
      <span className={face} style={{ ...at(w, d), transform: `translateY(${floor + 0.6}cqw) rotateX(90deg) scale(1.2)`, background: "radial-gradient(closest-side, rgb(0 0 0 / 0.75), transparent)" }} />
      {[-1, 1].map((s) => <span key={s} className={face} style={{ ...at(d, h), transform: `translate(${(s * w) / 2}cqw, ${y}cqw) rotateY(${s * 90}deg)`, background: side }} />)}
      <span className={face} style={{ ...at(w, d), transform: `translateY(${floor - h}cqw) rotateX(90deg)`, background: top }} />
      <span className={cn(face, "overflow-hidden")} style={{ ...at(w, h), transform: `translateY(${y}cqw) translateZ(${d / 2}cqw)` }}>{front}</span>
      <span className={cn(face, "bg-[#05070f] transition-opacity duration-500")} style={{ ...at(w, h), opacity: off ? 0.5 : 0, transform: `translateY(${y}cqw) translateZ(${d / 2 + 0.1}cqw)` }} />
    </Stage>
  );
}

const vents = "repeating-linear-gradient(90deg, rgb(0 0 0 / 0.28) 0 0.5cqw, transparent 0.5cqw 2cqw) 50% 60% / 60% 46% no-repeat, linear-gradient(#5a5f6b,#434752)";
const blink = (n: number) => ({ ["--d" as string]: `${(n * 370) % 1400 - 1400}ms` });
const Steel = ({ id }: { id: string }) => (
  <defs>
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a4e59" /><stop offset="0.12" stopColor="#333741" /><stop offset="1" stopColor="#21242b" /></linearGradient>
    <pattern id={`${id}v`} width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.7" fill="#07080b" /><circle cx="5.500" cy="5.500" r="1.7" fill="#07080b" /></pattern>
  </defs>
);

// Nine: Meshly's nine dots on a small screen, lit while a copy runs there.
function Nine({ x, y, show, off, gap = 6, r = 2 }: { x: number; y: number; show: Screen; off: boolean; gap?: number; r?: number }) {
  const lit = !off && show !== "none", ring = lit && show === "warm";
  return <>{rows(9).map((i) => <circle key={i} cx={x + (i % 3) * gap} cy={y + Math.floor(i / 3) * gap} r={ring ? r * 0.78 : r} fill={ring ? "none" : lit ? "#60a5fa" : "#3a3f4a"} stroke={ring ? "#60a5fa" : "none"} strokeWidth={r * 0.4} className={show === "starting" && !off ? "dot-pulse" : undefined} style={blink(i)} />)}</>;
}

// The server is a stack of three units.
function ServerModel({ off, show, app, turn }: Look) {
  const id = useId(), work = !off && show !== "none";
  return (
    <Case w={70} h={50} d={44} floor={25} turn={turn} off={off} top={vents} front={
      <svg viewBox="0 0 280 200" className="block size-full" aria-hidden>
        <Steel id={id} />
        <rect width="280" height="200" fill="#0c0d11" />
        {rows(3).map((u) => (
          <g key={u} transform={`translate(4 ${4 + u * 65})`}>
            <rect width="272" height="62" rx="3" fill={`url(#${id})`} />
            <rect x="6" y="8" width="7" height="46" rx="3" fill="#6b707c" /><rect x="259" y="8" width="7" height="46" rx="3" fill="#6b707c" />
            {rows(5).map((b) => (
              <g key={b} transform={`translate(${21 + b * 26} 8)`}>
                <rect width="23" height="46" rx="2" fill="#14161b" stroke="#525763" strokeWidth="1" />
                <rect x="4" y="5" width="15" height="25" fill={`url(#${id}v)`} />
                <rect x="4" y="33" width="15" height="4" rx="1" fill="#3a3e48" />
                <circle cx="6" cy="42" r="1.7" fill={off ? "#2a2d35" : "#cfd4dd"} />
                <circle cx="12" cy="42" r="1.7" fill={work ? "#60a5fa" : "#2a2d35"} className={work ? "dot-pulse" : undefined} style={blink(u * 5 + b)} />
              </g>
            ))}
            {u === 1 ? (
              <g transform="translate(156 11)">
                <rect width="96" height="40" rx="3" fill={off ? "#0a0b0e" : "#0b1a33"} stroke="#525763" />
                <g className="transition-opacity duration-300" opacity={work ? 1 : 0}>
                  <text x="9" y="17" fontSize="12.500" fontWeight="600" fill="#dbe8ff">{app}</text>
                  <circle cx="12" cy="28.500" r="2.600" fill={show === "warm" ? "none" : "#60a5fa"} stroke="#60a5fa" strokeWidth={show === "warm" ? 1 : 0} />
                  <text x="19" y="32" fontSize="10" fill="#9fb4d8">{words[show]}</text>
                </g>
              </g>
            ) : <rect x="156" y="11" width="96" height="40" rx="3" fill={`url(#${id}v)`} />}
          </g>
        ))}
      </svg>
    } />
  );
}

// The rack is a cabinet of nine units; its screen is in the fourth.
function RackModel({ off, show, turn }: Look) {
  const id = useId(), work = !off && show !== "none";
  return (
    <Case w={46} h={68} d={42} floor={33} turn={turn} off={off} top={vents} front={
      <svg viewBox="0 0 184 272" className="block size-full" aria-hidden>
        <Steel id={id} />
        <rect width="184" height="272" fill="#2b2f38" />
        <rect x="9" y="9" width="166" height="254" rx="2" fill="#0a0b0e" />
        {[14, 170].map((x) => rows(18).map((i) => <circle key={`${x}-${i}`} cx={x} cy={18 + i * 14} r="1.300" fill="#444955" />))}
        {rows(9).map((u) => (
          <g key={u} transform={`translate(20 ${13 + u * 27.600})`}>
            <rect width="144" height="24" rx="2" fill={`url(#${id})`} />
            {u === 3 ? (
              <>
                <rect x="5" y="3" width="134" height="18" rx="2" fill={off ? "#0a0b0e" : "#0b1a33"} stroke="#525763" strokeWidth="0.800" />
                <Nine x={12} y={7} gap={5} r={1.700} show={show} off={off} />
                <text x="30" y="16" fontSize="10.500" fontWeight="600" fill="#dbe8ff" className="transition-opacity duration-300" opacity={work ? 1 : 0}>{words[show]}</text>
              </>
            ) : u === 6 || u === 0 ? (
              <>
                {rows(10).map((i) => <rect key={i} x={7 + i * 10} y="8" width="7.500" height="8" rx="1" fill="#0b0c10" stroke="#525763" strokeWidth="0.700" />)}
                {rows(3).map((i) => <circle key={i} cx={118 + i * 7} cy="12" r="1.800" fill={off ? "#2a2d35" : work ? "#60a5fa" : "#cfd4dd"} className={work ? "dot-pulse" : undefined} style={blink(u + i * 3)} />)}
              </>
            ) : (
              <>
                {rows(4).map((i) => <rect key={i} x={6 + i * 25} y="4" width="22" height="16" rx="1.500" fill={`url(#${id}v)`} stroke="#525763" strokeWidth="0.700" />)}
                <circle cx="118" cy="12" r="1.800" fill={off ? "#2a2d35" : "#cfd4dd"} />
                <circle cx="126" cy="12" r="1.800" fill={work ? "#60a5fa" : "#2a2d35"} className={work ? "dot-pulse" : undefined} style={blink(u * 4)} />
              </>
            )}
          </g>
        ))}
      </svg>
    } />
  );
}

// The tower is a desktop computer's case: a mesh front and a power button.
function TowerModel({ off, show, turn }: Look) {
  const id = useId();
  return (
    <Case w={27} h={58} d={52} floor={27} turn={turn} off={off} round={0.6} side="linear-gradient(120deg,#3b3f4a,#1d2027)" front={
      <svg viewBox="0 0 108 232" className="block size-full" aria-hidden>
        <Steel id={id} />
        <rect width="108" height="232" fill={`url(#${id})`} />
        <rect x="10" y="44" width="88" height="140" rx="4" fill="#14161b" stroke="#525763" strokeWidth="1" />
        <rect x="12" y="46" width="84" height="136" rx="3" fill={`url(#${id}v)`} />
        <circle cx="54" cy="22" r="8" fill="#14161b" stroke={off ? "#525763" : "#cfd4dd"} strokeWidth="1.600" />
        <path d="M54 17v5" stroke={off ? "#525763" : "#cfd4dd"} strokeWidth="1.600" strokeLinecap="round" />
        <rect x="20" y="194" width="30" height="26" rx="3" fill={off ? "#0a0b0e" : "#0b1a33"} stroke="#525763" strokeWidth="0.800" />
        <Nine x={28} y={200} gap={7} r={2.300} show={show} off={off} />
        {[62, 78].map((x) => <rect key={x} x={x} y="202" width="11" height="6" rx="1.500" fill="#07080b" stroke="#525763" strokeWidth="0.800" />)}
      </svg>
    } />
  );
}

// The mini PC is a small box with a button, two ports and its lights.
function MiniModel({ off, show, turn }: Look) {
  return (
    <Case w={52} h={15} d={50} floor={20} turn={turn} off={off} round={1.4} side="linear-gradient(#a6abb6,#7f8490)" top="radial-gradient(closest-side, rgb(255 255 255 / 0.16) 34%, transparent 35%), linear-gradient(150deg,#d5d8de,#a9adb7)" front={
      <svg viewBox="0 0 208 60" className="block size-full" aria-hidden>
        <rect width="208" height="60" fill="#15171c" />
        <rect y="0" width="208" height="3" fill="#8f949f" />
        <circle cx="180" cy="31" r="10" fill="#1f2229" stroke={off ? "#525763" : "#cfd4dd"} strokeWidth="1.800" />
        <path d="M180 25v6" stroke={off ? "#525763" : "#cfd4dd"} strokeWidth="1.800" strokeLinecap="round" />
        {[86, 112].map((x) => <rect key={x} x={x} y="26" width="19" height="9" rx="2" fill="#050608" stroke="#525763" />)}
        <circle cx="146" cy="31" r="4" fill="#050608" stroke="#525763" />
        <rect x="16" y="13" width="40" height="36" rx="4" fill={off ? "#0a0b0e" : "#0b1a33"} stroke="#525763" />
        <Nine x={26} y={21} gap={10} r={3.200} show={show} off={off} />
      </svg>
    } />
  );
}

// Computer: any of them, drawn again only when something about it changes.
interface Look { off: boolean; show: Screen; app: string; turn: number }
export const Computer = memo(function Computer({ kind, ...look }: Look & { kind: Kind }) {
  switch (kind) {
    case "laptop": return <LaptopModel {...look} />;
    case "dark": return <LaptopModel {...look} dark />;
    case "mini": return <MiniModel {...look} />;
    case "tower": return <TowerModel {...look} />;
    case "server": return <ServerModel {...look} />;
    case "rack": return <RackModel {...look} />;
  }
});

// Stage: the room a computer stands in, seen from a little above. It turns a
// few degrees with the pointer (--px and --py, from -1 to 1).
function Stage({ turn, children }: { turn: number; children: ReactNode }) {
  return (
    <span className="block w-full" style={{ containerType: "inline-size" }} aria-hidden>
      <span className="relative block" style={{ height: "84cqw", perspective: "300cqw" }}>
        <span className="stage absolute inset-0 block" style={{ ["--turn" as string]: `${turn}deg` }}>{children}</span>
      </span>
    </span>
  );
}
