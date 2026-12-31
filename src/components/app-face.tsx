import { useState, type CSSProperties, type FC, type ReactNode } from "react";
import balloon from "../assets/demo/balloon.webp";
import boat from "../assets/demo/boat.webp";
import bridge from "../assets/demo/bridge.webp";
import cactus from "../assets/demo/cactus.webp";
import canal from "../assets/demo/canal.webp";
import cup from "../assets/demo/cup.webp";
import dog from "../assets/demo/dog.webp";
import hills from "../assets/demo/hills.webp";
import honey from "../assets/demo/honey.webp";
import island from "../assets/demo/island.webp";
import peaks from "../assets/demo/peaks.webp";
import { cn } from "../lib/utils";
import type { Screen } from "./computer";

// The demos' apps look like other people's products, not like Meshly: each has
// a logo, a colour and a website of its own, with real words and photos
// (assets/demo). A name picks them, so the same app looks the same in a list, on a
// machine and on a laptop's screen. The brands are made up.

interface Brand { back: string; ink: string; edge: string; mark: ReactNode; site: FC<{ name: string; play: boolean }> }

// --- the websites, 480 by 240

const SANS = "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif", SERIF = "Georgia, 'Times New Roman', serif", MONO = "ui-monospace, Menlo, monospace";
const each = (count: number) => Array.from({ length: count }, (_, i) => i);
const late = (ms: number) => ({ ["--d" as string]: `${ms}ms` }) as CSSProperties;
const T = ({ x, y, s = 12, w = 400, c = "#1c1c1f", f = SANS, end, mid, children }: { x: number; y: number; s?: number; w?: number; c?: string; f?: string; end?: boolean; mid?: boolean; children: ReactNode }) =>
  <text x={x} y={y} fontSize={s} fontWeight={w} fill={c} fontFamily={f} textAnchor={end ? "end" : mid ? "middle" : "start"}>{children}</text>;
const R = ({ x, y, w, h, r = 6, c, line }: { x: number; y: number; w: number; h: number; r?: number; c: string; line?: string }) => <rect x={x} y={y} width={w} height={h} rx={r} fill={c} stroke={line} />;
const Photo = ({ src, x, y, w, h, r = 6 }: { src: string; x: number; y: number; w: number; h: number; r?: number }) =>
  <svg x={x} y={y} width={w} height={h}><image href={src} width={w} height={h} preserveAspectRatio="xMidYMid slice" style={{ clipPath: `inset(0 round ${r}px)` }} /></svg>;
const Logo = ({ of, x, y, s = 22 }: { of: Brand; x: number; y: number; s?: number }) => <svg x={x} y={y} width={s} height={s} viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill={of.back} /><g color={of.ink}>{of.mark}</g></svg>;
const Who = ({ x, y, r = 11, c, children }: { x: number; y: number; r?: number; c: string; children: string }) => <g><circle cx={x} cy={y} r={r} fill={c} /><T x={x} y={y + r * 0.36} s={r * 0.95} w={600} c="#fff" mid>{children}</T></g>;

// Marlow, a small homeware shop. Its bag works.
const goods = [["Stoneware cup", 24, cup], ["Wildflower honey", 12, honey], ["Potted cactus", 18, cactus]] as const;
const Shop: Brand["site"] = ({ play }) => {
  const [bag, setBag] = useState<number[]>([]);
  return (
    <>
      <rect width="480" height="240" fill="#faf6ee" />
      <Logo of={marlow} x={20} y={13} /><T x={49} y={30} s={17} w={600} c="#1f3d2b" f={SERIF}>Marlow</T>
      {["Kitchen", "Plants", "Gifts"].map((l, i) => <T key={l} x={196 + i * 58} y={28} c="#4b5a4f">{l}</T>)}
      <R x={392} y={13} w={68} h={23} r={11.5} c="#1f3d2b" /><T x={426} y={28.500} s={11.500} w={600} c="#fff" mid>Bag ({bag.length})</T>
      <T x={20} y={63} s={16} f={SERIF} c="#1f3d2b">Slow mornings</T><T x={460} y={63} s={11} c="#6f7a70" end>{bag.length ? `Total $${bag.reduce((a, i) => a + goods[i][1], 0)}` : "Free delivery over $40"}</T>
      {goods.map(([label, price, src], i) => {
        const x = 20 + i * 150, inBag = bag.includes(i), buy = () => setBag((b) => (b.includes(i) ? b.filter((n) => n !== i) : [...b, i]));
        return (
          <g key={label} {...(play && { role: "button", tabIndex: 0, "aria-pressed": inBag, "aria-label": `${label}, $${price}: add to bag`, "data-auto": `buy-${i}`, className: "cursor-pointer outline-none [&:focus-visible>rect]:stroke-[#1f3d2b] [&:focus-visible>rect]:stroke-2", onClick: buy, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); buy(); } } })}>
            <rect x={x - 3} y={71} width="146" height="164" rx="9" fill="transparent" />
            <Photo src={src} x={x} y={74} w={140} h={116} /><T x={x} y={207} w={600}>{label}</T><T x={x} y={224} c="#6f7a70">${price}</T>
            <circle cx={x + 128} cy={216} r="11" fill={inBag ? "#1f3d2b" : "#fff"} stroke="#1f3d2b" /><path d={inBag ? `M${x + 123} 216l3.500 3.500 6.500-7` : `M${x + 123} 216h10M${x + 128} 211v10`} fill="none" stroke={inBag ? "#fff" : "#1f3d2b"} strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      })}
    </>
  );
};

const Photos: Brand["site"] = () => (
  <>
    <rect width="480" height="240" fill="#fff" />
    <Logo of={daylight} x={18} y={12} /><T x={47} y={28} s={15} w={700}>Daylight</T><R x={150} y={12} w={190} h={23} r={11.500} c="#f1f3f4" /><T x={164} y={28} s={11} c="#7a7f87">Search your photos</T>
    <R x={394} y={12} w={68} h={23} r={6} c="#0f9d8a" /><T x={428} y={28} s={11.500} w={600} c="#fff" mid>Upload</T>
    <T x={18} y={57} s={13} w={600}>Summer, 128 photos</T><T x={462} y={57} s={11} c="#7a7f87" end>June to August</T>
    <Photo src={bridge} x={18} y={66} w={158} h={160} r={4} />
    <Photo src={balloon} x={181} y={66} w={100} h={78} r={4} /><Photo src={island} x={286} y={66} w={84} h={78} r={4} /><Photo src={dog} x={375} y={66} w={87} h={78} r={4} />
    <Photo src={peaks} x={181} y={149} w={84} h={77} r={4} /><Photo src={hills} x={270} y={149} w={106} h={77} r={4} /><Photo src={boat} x={381} y={149} w={81} h={77} r={4} />
  </>
);

const Chat: Brand["site"] = () => (
  <>
    <rect width="480" height="240" fill="#fff" /><rect width="150" height="240" fill="#f6f3ff" />
    <Logo of={parley} x={14} y={12} /><T x={43} y={28} s={15} w={700}>Parley</T>
    {([["MO", "Mona", "See you at six", "#e8590c"], ["TK", "Theo", "Sent a photo", "#0b7285"], ["SR", "Sara", "Thanks!", "#2b8a3e"]] as const).map(([a, who, last, c], i) => (
      <g key={who} transform={`translate(0 ${46 + i * 46})`}>{i === 1 && <rect x="6" width="138" height="42" rx="8" fill="#e5dbff" />}<Who x={26} y={21} r={12} c={c}>{a}</Who><T x={46} y={18} w={600}>{who}</T><T x={46} y={33} s={10.500} c="#6b6780">{last}</T></g>
    ))}
    <T x={168} y={28} s={14} w={600}>Theo</T><circle cx="211" cy="23.500" r="3.500" fill="#37b24d" /><path d="M150 42h330" stroke="#eceaf3" />
    <Photo src={dog} x={168} y={54} w={104} h={72} r={10} /><R x={168} y={132} w={128} h={26} r={13} c="#f1f0f5" /><T x={181} y={149}>He learned to sit!</T>
    <R x={330} y={98} w={132} h={26} r={13} c="#6741d9" /><T x={343} y={115} c="#fff">Who is this? So cute</T>
    <R x={352} y={164} w={110} h={26} r={13} c="#6741d9" /><T x={365} y={181} c="#fff">Bring him Friday</T>
    <R x={168} y={166} w={46} h={24} r={12} c="#f1f0f5" />{each(3).map((i) => <circle key={i} className="dot-pulse" style={late(i * 160)} cx={181 + i * 10} cy="178" r="2.800" fill="#8d88a3" />)}
    <R x={168} y={203} w={294} h={26} r={13} c="#fff" line="#d9d5e6" /><T x={182} y={220} s={11.500} c="#8d88a3">Message Theo</T><path d="m443 210 11 6-11 6 2-6z" fill="#6741d9" />
  </>
);

const Notes: Brand["site"] = () => (
  <>
    <rect width="480" height="240" fill="#fffdf7" /><rect width="150" height="240" fill="#fbf3dc" />
    <Logo of={jot} x={14} y={12} /><T x={43} y={28} s={15} w={700}>Jot</T>
    {[["Trip to Lisbon", "Today"], ["Reading list", "Tuesday"], ["Flat viewing", "28 May"]].map(([a, b], i) => <g key={a} transform={`translate(0 ${46 + i * 46})`}>{!i && <rect x="6" width="138" height="42" rx="8" fill="#f5e0a3" />}<T x={16} y={18} w={600}>{a}</T><T x={16} y={33} s={10.500} c="#80744f">{b}</T></g>)}
    <T x={172} y={42} s={22} w={700}>Trip to Lisbon</T><T x={172} y={62} s={11} c="#80744f">12 to 16 June, with Mona</T>
    {["Book the night train", "Museum tickets", "Pack the film camera", "Ask about breakfast"].map((l, i) => (
      <g key={l} transform={`translate(172 ${80 + i * 30})`}><rect width="16" height="16" rx="4.500" fill={i < 2 ? "#f0b429" : "none"} stroke={i < 2 ? "#f0b429" : "#b9ab7e"} strokeWidth="1.500" />{i < 2 && <path d="m4 8 3 3 5.500-6" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}<T x={26} y={13} s={13} c={i < 2 ? "#a59a78" : "#1c1c1f"}>{l}</T></g>
    ))}
    <Photo src={island} x={354} y={80} w={108} h={106} r={8} /><rect className="dot-pulse" x="318" y="172" width="1.800" height="15" fill="#1c1c1f" />
  </>
);

const creature = ["..#...#..", "...###...", ".#######.", "##.###.##", "#########", "#.#...#.#", "..##.##.."];
const Creature = ({ x, y, c }: { x: number; y: number; c: string }) => <g fill={c}>{creature.flatMap((r, j) => [...r].flatMap((ch, i) => (ch === "#" ? [<rect key={`${i}-${j}`} x={x + i * 5} y={y + j * 5} width="5.200" height="5.200" />] : [])))}</g>;
const Game: Brand["site"] = () => (
  <>
    <rect width="480" height="240" fill="#140b2e" />
    {each(26).map((i) => <circle key={i} cx={(i * 137) % 476} cy={36 + ((i * 71) % 170)} r={i % 4 ? 0.9 : 1.6} fill="#8f7fc4" />)}
    <T x={20} y={27} s={13} w={700} c="#c0f04a" f={MONO}>SCORE 04820</T><T x={240} y={27} s={13} w={700} c="#ff7ac6" f={MONO} mid>LEVEL 3</T><T x={460} y={27} s={13} w={700} c="#fff" f={MONO} end>BEST 12400</T>
    <g className="app-march">{each(5).map((i) => <Creature key={i} x={62 + i * 76} y={50} c="#ff7ac6" />)}{each(5).map((i) => <Creature key={i} x={62 + i * 76} y={98} c="#5ce1e6" />)}</g>
    <rect className="app-shot" x="238" y="172" width="4" height="14" fill="#fff" />
    {[70, 340].map((x) => <path key={x} d={`M${x} 196v-14l8-8h44l8 8v14h-14v-8h-32v8z`} fill="#3b2a78" />)}
    <path d="M236 190h8v8h16v14h-40v-14h16z" fill="#c0f04a" /><path d="M0 220h480" stroke="#3b2a78" strokeWidth="2" />{each(3).map((i) => <rect key={i} x={20 + i * 18} y="226" width="12" height="6" fill={i < 2 ? "#c0f04a" : "#3b2a78"} />)}
  </>
);

const Pay: Brand["site"] = () => (
  <>
    <rect width="480" height="240" fill="#fff" /><rect width="214" height="240" fill="#f5f6fa" />
    <Logo of={tally} x={20} y={14} /><T x={49} y={30} s={15} w={700}>Tally</T>
    <T x={20} y={62} s={11.500} c="#697086">Pay Marlow</T><T x={20} y={90} s={26} w={700}>$36.00</T>
    {([[cup, "Stoneware cup", "$24.00"], [honey, "Wildflower honey", "$12.00"]] as const).map(([src, a, b], i) => <g key={a} transform={`translate(0 ${108 + i * 42})`}><Photo src={src} x={20} y={0} w={32} h={32} r={5} /><T x={62} y={20}>{a}</T><T x={196} y={20} w={600} end>{b}</T></g>)}
    <path d="M20 198h176" stroke="#dfe2ea" /><T x={20} y={219} w={600}>Total</T><T x={196} y={219} w={600} end>$36.00</T>
    <T x={238} y={32} s={11.500} w={600} c="#4a5064">Card number</T><R x={238} y={40} w={222} h={32} c="#fff" line="#cfd4e0" /><T x={250} y={60.500} s={12.500}>4242 4242 4242 4242</T><circle cx="438" cy="56" r="7" fill="#f59f00" /><circle cx="447" cy="56" r="7" fill="#364fc7" opacity="0.800" />
    <T x={238} y={94} s={11.500} w={600} c="#4a5064">Expires</T><R x={238} y={102} w={106} h={32} c="#fff" line="#cfd4e0" /><T x={250} y={122.500} s={12.500}>08 / 29</T>
    <T x={354} y={94} s={11.500} w={600} c="#4a5064">Code</T><R x={354} y={102} w={106} h={32} c="#fff" line="#cfd4e0" /><T x={366} y={122.500} s={12.500}>•••</T>
    <R x={238} y={154} w={222} h={38} r={8} c="#364fc7" /><T x={349} y={178} s={14} w={600} c="#fff" mid>Pay $36.00</T><T x={349} y={215} s={11} c="#697086" mid>Test mode. No card is charged.</T>
  </>
);

const Status: Brand["site"] = () => (
  <>
    <rect width="480" height="240" fill="#fff" /><Logo of={uptick} x={24} y={14} /><T x={53} y={30} s={15} w={700}>Uptick</T><T x={456} y={30} s={11.500} c="#6b7280" end>Last 30 days</T>
    <R x={24} y={48} w={432} h={36} r={8} c="#e6f6ee" /><circle className="dot-pulse" cx="44" cy="66" r="5.500" fill="#12925a" /><T x={60} y={70.500} s={14} w={600} c="#0b6b41">All systems are running</T>
    {([["API", "99.98%", 17], ["Website", "100%", -1], ["Email queue", "99.91%", 8]] as const).map(([a, b, bad], r) => (
      <g key={a} transform={`translate(24 ${104 + r * 46})`}><T x={0} y={4} s={12.500} w={600}>{a}</T><T x={432} y={4} c="#6b7280" end>{b}</T>{each(30).map((i) => <rect key={i} x={i * 14.500} y="12" width="11" height="17" rx="2" fill={i === bad ? "#f0b429" : "#2fb67c"} />)}</g>
    ))}
  </>
);

const Report: Brand["site"] = () => {
  const line = [62, 70, 58, 76, 72, 88, 80, 96, 92, 112, 104, 124].map((v, i) => [20 + i * 25.500, 214 - v * 0.82]);
  return (
    <>
      <rect width="480" height="240" fill="#fff" /><Logo of={tide} x={20} y={12} /><T x={49} y={28} s={15} w={700}>Tide</T><T x={96} y={28} c="#6b7280">Sales, May</T><R x={382} y={11} w={78} h={23} c="#fff" line="#dcdfe5" /><T x={421} y={27} s={11.500} mid>Export</T>
      {[["Revenue", "$48,210", "+12%"], ["Orders", "1,204", "+8%"], ["Average order", "$40.04", "+3%"]].map(([a, b, c], i) => <g key={a} transform={`translate(${20 + i * 150} 48)`}><T x={0} y={8} s={11} c="#6b7280">{a}</T><T x={0} y={31} s={19} w={700}>{b}</T><T x={i ? (i === 1 ? 62 : 72) : 84} y={31} s={11} w={600} c="#0b7a4e">{c}</T></g>)}
      {[118, 150, 182, 214].map((y) => <path key={y} d={`M20 ${y}h282`} stroke="#eef0f3" />)}
      <path d={`M20 214L${line.map((p) => p.join(" ")).join("L")}V214Z`} fill="#fff0e6" /><path d={`M${line.map((p) => p.join(" ")).join("L")}`} fill="none" stroke="#e8590c" strokeWidth="2.500" strokeLinejoin="round" strokeLinecap="round" /><circle className="dot-pulse" cx={line[11][0]} cy={line[11][1]} r="4.500" fill="#e8590c" />
      {["1 May", "15 May", "31 May"].map((d, i) => <T key={d} x={20 + i * 141} y={231} s={10} c="#8b919c" mid={i === 1} end={i === 2}>{d}</T>)}
      <T x={326} y={112} w={600}>Where from</T>{([["Search", 96], ["Newsletter", 68], ["Friends", 41]] as const).map(([a, v], i) => <g key={a} transform={`translate(326 ${126 + i * 34})`}><T x={0} y={8} s={11} c="#4b5563">{a}</T><T x={134} y={8} s={11} end>{v * 6}</T><R x={0} y={14} w={134} h={7} r={3.500} c="#eef0f3" /><R x={0} y={14} w={v * 1.300} h={7} r={3.500} c="#f59f5f" /></g>)}
    </>
  );
};

const People: Brand["site"] = () => (
  <>
    <rect width="480" height="240" fill="#fff" /><Logo of={kin} x={20} y={12} /><T x={49} y={28} s={15} w={700}>Kin</T>{["People", "Teams", "Leave"].map((l, i) => <T key={l} x={110 + i * 56} y={28} w={i ? 400 : 600} c={i ? "#6b7280" : "#c2255c"}>{l}</T>)}
    <R x={378} y={11} w={82} h={23} c="#c2255c" /><T x={419} y={27} s={11.500} w={600} c="#fff" mid>Add person</T><path d="M0 44h480" stroke="#eceef1" />
    {([["ID", "Ines Duarte", "Design", "In today", "#0b7285"], ["JO", "Jonas Okafor", "Engineering", "Remote", "#e8590c"], ["PL", "Priya Lal", "Support", "On leave", "#6741d9"], ["MW", "Max Winter", "Finance", "In today", "#2b8a3e"]] as const).map(([a, who, team, st, c], i) => (
      <g key={who} transform={`translate(0 ${50 + i * 46})`}><Who x={36} y={22} r={14} c={c}>{a}</Who><T x={62} y={27} s={13} w={600}>{who}</T><T x={226} y={27} c="#6b7280">{team}</T><R x={382} y={12} w={78} h={21} r={10.500} c={st === "On leave" ? "#fff3d6" : st === "Remote" ? "#e7f0ff" : "#e6f6ee"} /><T x={421} y={26.500} s={11} w={600} c={st === "On leave" ? "#8a5a00" : st === "Remote" ? "#1d4fd0" : "#0b6b41"} mid>{st}</T>{i < 3 && <path d="M20 45h440" stroke="#f1f2f4" />}</g>
    ))}
  </>
);

const Portal: Brand["site"] = () => (
  <>
    <rect width="480" height="240" fill="#f4f6f7" /><rect width="118" height="240" fill="#0c3b47" /><Logo of={northfield} x={14} y={14} /><T x={43} y={30} s={13.500} w={700} c="#fff">Northfield</T>
    {["Home", "Rooms", "Holidays", "Payslips", "Help desk"].map((l, i) => <g key={l}>{!i && <rect x="8" y="50" width="102" height="25" rx="6" fill="#155767" />}<T x={18} y={67 + i * 29} c={i ? "#a9c6cd" : "#fff"} w={i ? 400 : 600}>{l}</T></g>)}
    <T x={138} y={36} s={18} w={700}>Good morning, Priya</T><T x={138} y={54} s={11.500} c="#64737a">Tuesday, 12 May</T><Who x={446} y={33} r={14} c="#e8590c">PL</Who>
    <R x={138} y={68} w={204} h={92} r={9} c="#fff" line="#e2e7e9" /><T x={152} y={88} w={600}>Rooms today</T>
    {[["10:00", "Oak room", "Design review"], ["13:30", "Pine room", "Interview"], ["15:00", "Oak room", "Weekly call"]].map(([a, b, c], i) => <g key={a} transform={`translate(152 ${106 + i * 18})`}><T x={0} y={0} s={11} w={600} c="#0b7285">{a}</T><T x={40} y={0} s={11}>{b}</T><T x={176} y={0} s={11} c="#64737a" end>{c}</T></g>)}
    <R x={352} y={68} w={110} h={92} r={9} c="#0b7285" /><T x={366} y={88} w={600} c="#d5eef3">Holiday left</T><T x={366} y={124} s={30} w={700} c="#fff">14</T><T x={404} y={124} c="#d5eef3">days</T><T x={366} y={146} s={11} w={600} c="#fff">Ask for time off</T>
    <R x={138} y={170} w={324} h={54} r={9} c="#fff" line="#e2e7e9" /><Photo src={canal} x={146} y={177} w={52} h={40} r={6} /><T x={210} y={193} w={600}>Summer party, 19 June</T><T x={210} y={210} s={11} c="#64737a">On the canal this year. Tell us if you come.</T>
  </>
);

const Blog: Brand["site"] = () => (
  <>
    <rect width="480" height="240" fill="#fffefb" /><T x={20} y={32} s={19} w={700} f={SERIF}>The Slow Road</T>{["Places", "Food", "About"].map((l, i) => <T key={l} x={344 + i * 46} y={31} s={11.500} c="#5f5a52">{l}</T>)}<path d="M20 46h440" stroke="#1c1c1f" />
    <Photo src={canal} x={272} y={60} w={188} h={164} r={3} />
    <T x={20} y={74} s={11} w={600} c="#a8481a">Belgium</T><T x={20} y={100} s={23} w={700} f={SERIF}>Two quiet days</T><T x={20} y={126} s={23} w={700} f={SERIF}>on the canals</T>
    {["We came for the weekend and", "missed our train home. Nobody", "minded. The boats leave at nine,", "and the best bread is gone by ten."].map((l, i) => <T key={l} x={20} y={152 + i * 17} s={12.500} f={SERIF} c="#3d3a35">{l}</T>)}
    <T x={20} y={226} s={11} c="#8a847a">6 minutes to read</T>
  </>
);

const Docs: Brand["site"] = ({ name }) => (
  <>
    <rect width="480" height="240" fill="#fff" /><rect width="128" height="240" fill="#f7f7f8" /><Logo of={folio} x={14} y={13} /><T x={43} y={29} s={14} w={700}>{name.replace(/-site$/, "").replace(/^./, (c) => c.toUpperCase()).slice(0, 10)}</T>
    {["Quick start", "Install", "Sign in", "Send an order", "Errors"].map((l, i) => <g key={l}>{!i && <rect x="8" y="48" width="112" height="24" rx="6" fill="#e9e9ec" />}<T x={18} y={64 + i * 27} s={11.500} w={i ? 400 : 600} c={i ? "#5c5c66" : "#1c1c1f"}>{l}</T></g>)}
    <T x={150} y={42} s={21} w={700}>Quick start</T><T x={150} y={66} s={12.500} c="#4b4b55">Send your first order in two minutes.</T>
    <R x={150} y={80} w={308} h={76} r={8} c="#17171b" />{[["npm install @marlow/orders", "#d6d6dd"], ["", ""], ["await orders.send({ item: \"cup\" })", "#9ad8a5"]].map(([l, c], i) => <T key={i} x={164} y={104 + i * 17} s={11.500} f={MONO} c={c}>{l}</T>)}
    <T x={150} y={182} s={14} w={600}>Next</T>{["Keep your key safe", "Read the errors"].map((l, i) => <g key={l}><R x={150 + i * 157} y={192} w={151} h={34} r={7} c="#fff" line="#dedee3" /><T x={162 + i * 157} y={213} s={11.500} w={600}>{l}</T></g>)}
  </>
);

// --- the logos, 24 by 24, drawn in the brand's ink

const fill = (d: string) => <path d={d} fill="currentColor" />;
const marlow: Brand = { back: "#1f3d2b", ink: "#f6e7c8", edge: "#7fb08f", site: Shop, mark: <path d="M5.500 18v-6.500a3.250 3.250 0 0 1 6.500 0V18m0-6.500a3.250 3.250 0 0 1 6.500 0V18" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" /> };
const daylight: Brand = { back: "#0f9d8a", ink: "#fff", edge: "#4fd1bf", site: Photos, mark: <><circle cx="12" cy="11.500" r="4" fill="#ffd43b" /><path d="M4.500 15.500h15M7 18.800h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></> };
const parley: Brand = { back: "#6741d9", ink: "#fff", edge: "#a78bfa", site: Chat, mark: <>{fill("M5 9.500A4.500 4.500 0 0 1 9.500 5h5a4.500 4.500 0 0 1 0 9H10l-3.600 3.200c-.5.400-1.400.100-1.400-.700z")}<circle cx="10" cy="9.600" r="1.100" fill="#6741d9" /><circle cx="14" cy="9.600" r="1.100" fill="#6741d9" /></> };
const jot: Brand = { back: "#f5b82e", ink: "#3b2c05", edge: "#f5b82e", site: Notes, mark: <path d="M14 5.500v9a3.700 3.700 0 0 1-7.400.300M17.300 17.800h.01" fill="none" stroke="currentColor" strokeWidth="2.800" strokeLinecap="round" /> };
const arcade: Brand = { back: "#2a1760", ink: "#c0f04a", edge: "#c0f04a", site: Game, mark: fill("M9 5h2v2h2V5h2v2h2v2h2v6h-2v-2h-1v2h-2v2h-1v-2h-2v2H9v-2H7v-2H6v2H5V9h2V7h2zM8.500 9.500v2h2v-2zm5 0v2h2v-2z") };
const tally: Brand = { back: "#364fc7", ink: "#fff", edge: "#91a7ff", site: Pay, mark: <path d="M7 6v12M10.300 6v12M13.700 6v12M17 6v12M5 15.500 19 8.500" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" /> };
const uptick: Brand = { back: "#12925a", ink: "#fff", edge: "#4ade9b", site: Status, mark: <path d="M4.500 12.500h3l2.300-5.500 4 10.500 2.500-5h3.200" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" /> };
const tide: Brand = { back: "#e8590c", ink: "#fff", edge: "#ffa36b", site: Report, mark: <path d="M4.500 10q2.500-3.500 5 0t5 0 5 0M4.500 15.500q2.500-3.500 5 0t5 0 5 0" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" /> };
const kin: Brand = { back: "#c2255c", ink: "#fff", edge: "#f783ac", site: People, mark: <><circle cx="9.200" cy="12" r="4.600" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="14.800" cy="12" r="4.600" fill="none" stroke="currentColor" strokeWidth="2" /></> };
const northfield: Brand = { back: "#0b7285", ink: "#fff", edge: "#66d9e8", site: Portal, mark: fill("M6 18V6h2.600l6.800 7.800V6H18v12h-2.600L8.600 10.200V18z") };
const slow: Brand = { back: "#f7efe2", ink: "#1c1c1f", edge: "#e6d3b3", site: Blog, mark: <path d="M16.500 8.300c-.8-1.500-2.400-2.300-4.500-2.300-2.600 0-4.300 1.200-4.300 3 0 4.300 9 1.700 9 6 0 1.900-1.900 3.100-4.600 3.100-2.400 0-4.100-1-4.900-2.700" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" /> };
const folio: Brand = { back: "#f1f1f4", ink: "#1c1c1f", edge: "#c9c9d2", site: Docs, mark: <path d="M12 7.500C10.500 6 8 5.700 5 6v11c3-.300 5.500 0 7 1.500 1.500-1.500 4-1.800 7-1.500V6c-3-.300-5.500 0-7 1.500zm0 0v11" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinejoin="round" /> };

const brands: [RegExp, Brand][] = [
  [/shop|store|cart/, marlow], [/photo|image|pic/, daylight], [/chat|bot/, parley], [/note|todo/, jot], [/game|play/, arcade], [/pay|bill|checkout|invoice/, tally],
  [/status|queue|worker|monitor/, uptick], [/report|chart|metric/, tide], [/^hr|crm|forum|people|user/, kin], [/intranet|portal|admin|dash/, northfield], [/blog|news/, slow],
];
const brandOf = (name: string) => brands.find(([is]) => is.test(name))?.[1] ?? folio;

// AppIcon: the app's logo. Solid while it serves, an outline in its colour while
// it waits warm, with a pulsing ring while it starts, and grey when nothing runs
// it. Its size comes from className.
export function AppIcon({ name, is = "app", className }: { name: string; is?: Screen; className?: string }) {
  const b = brandOf(name), full = is === "app" || is === "starting";
  return (
    <span key={is} aria-hidden style={full ? { background: b.back, color: b.ink } : is === "warm" ? { borderColor: b.edge, color: b.edge } : undefined}
      className={cn("app-pop relative grid size-7 shrink-0 place-items-center rounded-[28%]",
        is === "warm" && "border-2 bg-[#0e1530]", is === "none" && "border-2 border-dashed border-[#5b6a92] bg-[#1a2340] text-[#aab6d3]", className)}>
      {is === "starting" && <span className="dot-pulse absolute -inset-1 rounded-[32%] border-2 border-[#60a5fa]" />}
      <svg viewBox="0 0 24 24" className={cn("size-full", is === "starting" && "opacity-70", !full && b === daylight && "[&_circle]:fill-current")}>{b.mark}</svg>
    </span>
  );
}

// SceneArt goes inside another drawing, 240 by 120; AppScene stands by itself, and
// with play its buttons work.
export const SceneArt = ({ name, play = false }: { name: string; play?: boolean }) => { const Site = brandOf(name).site; return <g transform="scale(0.5)"><Site name={name} play={play} /></g>; };
export function AppScene({ name, live = true, play = false, className }: { name: string; live?: boolean; play?: boolean; className?: string }) {
  return <svg viewBox="0 0 240 120" preserveAspectRatio="xMidYMid slice" className={cn("block w-full select-none bg-white", !live && "quiet", className)} {...(play ? { role: "group", "aria-label": `${name}, as a visitor sees it` } : { "aria-hidden": true })}><SceneArt name={name} play={play} /></svg>;
}
