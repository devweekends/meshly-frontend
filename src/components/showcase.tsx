import { Activity, ArrowRight, Bot, Boxes, CalendarClock, Check, Coins, Globe, FolderGit2, GitBranch, Laptop, Plus, Server, SquareTerminal, TriangleAlert, type LucideIcon } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type Dispatch, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "../lib/utils";
import { useWho, type Who } from "../lib/who";
import { STANDBY_HOUR } from "../lib/prices";
import { perHour } from "../pages/deploy";
import { find, free, logOf, visitOf, lostFor, modes, nameProblem, pending, poolFree, repoOf, samples, sizes, startFixed, stepOf, toFix, useCloud, WARM, type Act, type App, type Mode, type Page, type Size, type State, type Step } from "./demo-state";
import { AppIcon, AppScene } from "./app-face";
import { AutopilotButton, useAutopilot, useTime, type Hand } from "./autopilot";
import { DitherField } from "./dither-field";
import { BrandDots, DotMeter, Figure, Unit } from "./dots";
import { Handover } from "./handover";
import { Logo } from "./logo";
import { Button } from "./ui/button";
import { Segmented } from "./ui/choice";
import { Input } from "./ui/input";
import { StatusBadge, Tag } from "./ui/status";
import { Switch } from "./ui/switch";

// Showcase: Meshly to try, right on the landing page. Paste a link, fix what it
// finds, watch it go live, then switch its machine off. The pages are the
// dashboard's own; the cloud behind them is demo-state.ts.

type Do = Dispatch<Act>;
interface P { s: State; act: Do }

const steps: Record<Who, [Step, string][]> = {
  individuals: [["paste", "Paste a link"], ["fix", "Fix"], ["live", "Go live"], ["lose", "Lose a machine"]],
  businesses: [["paste", "Paste a link"], ["fix", "Fix"], ["live", "Go live"], ["lose", "Lose a server"]],
};
const more: Partial<Record<Page, [LucideIcon, string, string]>> = {
  jobs: [CalendarClock, "Jobs", "Run a container to the end, now or on a schedule."],
  vps: [SquareTerminal, "VPS", "A Linux server with root access."],
  sandboxes: [Bot, "Sandboxes", "Throw-away Linux computers for AI agents."],
};
const nav = (who: Who): [string, [Page, string, LucideIcon][]][] => [
  ["Deploy", [["apps", "Deployments", Boxes], ["jobs", "Jobs", CalendarClock], ["vps", "VPS", SquareTerminal], ["sandboxes", "Sandboxes", Bot]]],
  ["Provide", [who === "businesses" ? ["machines", "Servers", Server] : ["machines", "Machines", Laptop]]],
  ["Account", who === "businesses" ? [["usage", "Usage", Activity]] : [["credits", "Credits", Coins], ["usage", "Usage", Activity]]],
];
const focus = "outline-none focus-visible:shadow-[0_0_0_2px_var(--ring)]";
const cost = (a: { size: Size; mode: Mode }) => perHour(sizes[a.size].units, a.mode, 2);
const gb = (mb: number) => (mb >= 1024 ? `${+(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`);

const Live = createContext(false); // time passes in the demo

export function Showcase() {
  const [who] = useWho();
  return <Demo key={who} who={who} />;
}

function Demo({ who }: { who: Who }) {
  const [s, act] = useCloud(who);
  const box = useRef<HTMLDivElement>(null), live = useRef(s);
  live.current = s;
  const view = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null), app = useRef<HTMLDivElement>(null);
  const org = who === "businesses";

  const auto = useAutopilot(box, [frame, app], (hand) => turn(live.current, act, hand));
  useTime(auto.live && pending(s), act);

  // A new page starts at its top, and takes the focus when the button that led
  // to it is gone.
  const place = `${s.page} ${s.app} ${s.draft.found}`, was = useRef(place);
  useEffect(() => {
    if (was.current === place) return;
    was.current = place;
    view.current?.scrollTo(0, 0);
    if (auto.on) return; // its reader may be somewhere else on the page
    // On a phone the pages are long: go back up to where the new one starts.
    if (innerWidth < 768 && frame.current && frame.current.getBoundingClientRect().top < 0) frame.current.scrollIntoView({ block: "start" });
    if (document.activeElement === document.body) view.current?.querySelector<HTMLElement>("[data-title]")?.focus({ preventScroll: true });
  }, [place, auto.on]);

  const step = stepOf(s), own = repoOf(s.draft.link) && repoOf(s.draft.link) !== repoOf(samples[who]);
  const crumb = s.page === "app" ? s.app : s.page === "new" ? "Import from GitHub" : nav(who).flatMap(([, i]) => i).find(([p]) => p === s.page)?.[1];
  return (
    <Live.Provider value={auto.live}><div ref={box} data-rest={!auto.live || undefined} data-locked={!auto.yours || undefined} className="relative">
      <div className="flex items-center justify-center gap-2">
        <Segmented label="Steps of the demo" value={step as Step} onChange={(k) => act({ do: "jump", step: k })} options={steps[who]} className="min-w-0 overflow-x-auto" />
        <AutopilotButton auto={auto} className="border-border text-fg-2 hover:bg-surface-2 hover:text-fg focus-visible:shadow-[0_0_0_2px_var(--ring)]" />
      </div>
      <div ref={frame} className="surface-brand mt-6 scroll-mt-20 rounded-[20px] p-3 sm:rounded-[28px] sm:p-6">
        <BrandDots />
        <div ref={app} role="group" aria-label="Meshly, a demo you can use" className="overflow-hidden rounded-xl bg-surface text-left text-fg shadow-lg">
          <div className="flex h-10 items-center border-b border-border bg-surface-2 px-4">
            <span className="flex w-16 gap-1.5" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className="size-2.5 rounded-full bg-border-strong" />)}</span>
            <span className="mx-auto truncate rounded-md bg-surface px-3 py-0.5 font-mono text-xs text-fg-3">meshlycloud.com</span>
            <span className="flex w-16 justify-end"><Tag>Demo</Tag></span>
          </div>
          <div className="flex md:h-[600px]">
            <div className="hidden w-52 shrink-0 flex-col border-r border-border bg-sidebar md:flex">
              <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-border px-4">
                <Logo className="size-5" />
                <span className="flex flex-col"><span className="text-sm font-medium leading-4">{org ? "Northfield" : "Community cloud"}</span><span className="text-xs text-fg-3">{org ? "Your own servers" : "Open to everyone"}</span></span>
              </div>
              <nav aria-label="Demo pages" className="flex flex-col pb-4">
                {nav(who).map(([group, items]) => (
                  <div key={group} className="flex flex-col gap-0.5 px-3 pt-4">
                    <span className="px-2 pb-1 text-xs text-fg-3">{group}</span>
                    {items.map(([p, l, Icon]) => {
                      const here = p === s.page || (p === "apps" && (s.page === "app" || s.page === "new"));
                      return <button key={p} type="button" data-auto={`page-${p}`} aria-current={here ? "page" : undefined} onClick={() => act({ do: "go", page: p })} className={cn("flex h-8 items-center gap-2 rounded-md px-2 text-left text-sm pointer-coarse:h-11", focus, here ? "bg-surface-3/80 font-medium text-fg" : "text-fg-2 hover:bg-surface-3/60 hover:text-fg")}><Icon className="size-3.5" aria-hidden />{l}</button>;
                    })}
                  </div>
                ))}
              </nav>
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4 text-sm sm:px-6">
                <span className="text-fg-3 max-lg:hidden">{org ? "Northfield" : "Community cloud"}</span><span className="text-fg-4 max-lg:hidden">/</span><span className="truncate font-medium">{crumb}</span>
                <Button size="sm" variant={s.page === "new" ? "secondary" : "primary"} className="ml-auto shrink-0" onClick={() => act({ do: "go", page: "new" })}><Plus />Add</Button>
                {!org && <button type="button" onClick={() => act({ do: "go", page: "credits" })} aria-label="1,240 credits" className={cn("flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border px-3 text-xs text-fg-2 hover:bg-surface-2 pointer-coarse:h-10", focus)}><Coins className="size-3.5" aria-hidden />1,240</button>}
              </div>
              <div className="flex gap-1 overflow-x-auto border-b border-border px-3 py-2 md:hidden">
                {nav(who).flatMap(([, items]) => items).filter(([p]) => !more[p]).map(([p, l]) => <button key={p} type="button" data-auto={`page-${p}`} onClick={() => act({ do: "go", page: p })} className={cn("h-10 shrink-0 rounded-md px-3 text-sm", focus, p === s.page || (p === "apps" && (s.page === "app" || s.page === "new")) ? "bg-surface-3/80 font-medium" : "text-fg-2")}>{l}</button>)}
              </div>
              <div ref={view} data-scroll key={`${s.page} ${s.app} ${s.draft.found}`} className="rise min-h-[520px] min-w-0 flex-1 p-4 sm:p-6 md:min-h-0 md:overflow-y-auto [scrollbar-gutter:stable]">
                {s.page === "new" && (s.draft.found ? <Review s={s} act={act} /> : <Paste s={s} act={act} />)}
                {s.page === "apps" && <Apps s={s} act={act} />}
                {s.page === "app" && find(s, s.app) && <AppPage s={s} act={act} a={find(s, s.app)!} />}
                {s.page === "machines" && <Machines s={s} act={act} />}
                {s.page === "credits" && <Credits s={s} />}
                {s.page === "usage" && <Usage s={s} />}
                {more[s.page] && <More what={more[s.page]!} />}
              </div>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-3 flex w-fit max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-3 sm:mt-5">
          <p className="rounded-full bg-[#2563eb] px-3 py-0.5 text-center text-base font-medium text-white" aria-live={auto.on ? "off" : "polite"}>{caption(s, step)}</p>
          <Link to={org ? "/signup?org=" : own ? `/deploy/import?repo=${encodeURIComponent(`https://github.com/${repoOf(s.draft.link)}`)}` : "/deploy/import"}
            className="press inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b0b0d] px-4 text-sm font-medium text-white outline-none hover:bg-[#1d1d22] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white pointer-coarse:h-11">
            {org ? "Create your cloud" : "Deploy yours"}<ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
      {auto.pointer}
    </div></Live.Provider>
  );
}

// turn: the next thing the demo does when it plays itself. It goes on from
// wherever the visitor left it.
async function turn(s: State, act: Do, hand: Hand) {
  const d = s.draft, a = find(s, s.app), sample = samples[s.who];
  if (s.page === "new" && !d.found) {
    if (d.reading >= 0) return hand.wait(300);
    if (sample.startsWith(d.link) && d.link !== sample) {
      await hand.go("#demo-repo");
      for (let n = d.link.length; n < sample.length; n++) { act({ do: "type", link: sample.slice(0, n + 1) }); await hand.wait(45); }
      return hand.wait(500);
    }
    return d.error || !repoOf(d.link) ? act({ do: "restart" }) : hand.press("[data-auto=find]");
  }
  if (s.page === "new") {
    await hand.wait(900);
    return nameProblem(s) ? act({ do: "restart" }) : hand.press(!startFixed(d) ? "[data-auto=start]" : !d.db.trim() ? "[data-auto=db]" : "[data-auto=deploy]");
  }
  if (s.page === "app" && a) {
    if (["building", "starting", "moving"].includes(a.state)) return hand.wait(300);
    await hand.wait(1600);
    if (a.state === "failed") { if (await hand.press("[data-auto=save]")) return; }
    else if (a.state === "serving" && !a.moves.length) {
      // The shop is a visitor's to use: two things go in the bag first.
      if (/shop/.test(a.name)) for (const i of [0, 1]) { await hand.press(`[data-auto=buy-${i}]`); await hand.wait(500); }
      if (await hand.press("[data-auto=off]")) return;
    }
    else if (a.moves.length) { await hand.wait(1800); if (await hand.press("[data-auto=page-machines]")) return; }
  }
  await hand.wait(3200);
  act({ do: "restart" });
}

function caption(s: State, step: Step | "") {
  const a = find(s, s.app), what = s.who === "businesses" ? "server" : "machine";
  if (step === "paste") return s.draft.reading >= 0 ? "Reading it. Nothing runs yet." : "Paste a GitHub link.";
  if (step === "fix") return toFix(s.draft) ? "It finds what would break. Fix it here." : "All fixed. Deploy it.";
  if (!a || s.page !== "app") return s.page === "machines" ? `Switch a ${what} off. Its apps move.` : "It all works. Click around.";
  if (a.state === "building") return "Your code becomes an app. Shown sped up.";
  if (a.state === "starting") return `Starting on a ${what} with room.`;
  if (a.state === "failed") return "Something is missing. Add it and it starts.";
  if (a.state === "waiting") return `No ${what} has room. Switch one on.`;
  if (a.state === "moving") return `Its ${what} is gone. ${lostFor(a) ? "Another takes over." : "A new copy starts, shown sped up."}`;
  if (a.moves[0]?.when === "just now") return a.moves[0].took === "0 s" ? "No gap. Same address." : a.moves[0].how === "Standby took over" ? `Back in ${a.moves[0].took}. Same address.` : "Back up. Same address.";
  return `It's live. Now switch its ${what} off.`;
}

const Title = ({ children }: { children: ReactNode }) => <h3 data-title tabIndex={-1} className="text-xl font-medium tracking-[-0.02em] outline-none">{children}</h3>;
const Box = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("rounded-lg border border-border", className)}>{children}</div>;
const Two = ({ a, b }: { a: string; b: string }) => <span className="flex min-w-0 flex-col"><span className="truncate font-medium">{a}</span><span className="truncate font-mono text-xs text-fg-3">{b}</span></span>;
const Hint = ({ children, onClick, auto }: { children: ReactNode; onClick: () => void; auto: string }) => <Button type="button" data-auto={auto} variant="secondary" size="sm" className="shrink-0" onClick={onClick}>{children}</Button>;

// Rows: a small table. On a phone the first column and the last stay.
function Rows({ cols, head, rows }: { cols: string; head: string[]; rows: { key: string; cells: ReactNode[]; open?: () => void }[] }) {
  return (
    <Box className="overflow-hidden">
      <div className={cn("grid gap-3 border-b border-border bg-surface-2/60 px-4 py-2 text-xs text-fg-3 max-sm:hidden", cols)}>{head.map((h) => <span key={h}>{h}</span>)}</div>
      {rows.map((r) => (
        <div key={r.key} onClick={r.open} className={cn("grid items-center gap-3 border-b border-border px-4 py-3 text-sm transition-colors duration-100 last:border-0 hover:bg-surface-2/70 max-sm:grid-cols-[minmax(0,1fr)_auto]", r.open && "cursor-pointer", cols)}>
          {r.cells.map((c, j) => <span key={j} className={cn("min-w-0", j > 0 && j < r.cells.length - 1 && "max-sm:hidden")}>{c}</span>)}
        </div>
      ))}
    </Box>
  );
}

// Paste: the link of a repository, and what is wrong with it if it isn't one.
function Paste({ s, act }: P) {
  const d = s.draft, reading = d.reading >= 0;
  return (
    <form className="mx-auto flex max-w-xl flex-col gap-5 sm:pt-16" onSubmit={(e) => { e.preventDefault(); if (!reading) act({ do: "read" }); }}>
      <Title>Import from GitHub</Title>
      <div className="flex flex-col gap-2">
        <label htmlFor="demo-repo" className="text-sm font-medium">Repository</label>
        <div className="flex gap-2 max-sm:flex-col">
          <Input id="demo-repo" value={d.link} onChange={(e) => act({ do: "type", link: e.target.value })} readOnly={reading}
            placeholder="github.com/you/app" aria-invalid={!!d.error} aria-describedby="demo-repo-note" className="h-11 font-mono text-sm" autoComplete="off" autoCapitalize="none" spellCheck={false} />
          <Button type="submit" size="lg" className="h-11 shrink-0" loading={reading} disabled={!d.link.trim()} data-auto="find">Find apps</Button>
        </div>
        <p id="demo-repo-note" role={d.error ? "alert" : undefined} className={cn("min-h-5 text-sm", d.error ? "text-bad-fg" : "text-fg-3")}>
          {d.error || (reading ? "Reading the repository…" : <>Yours, or <button type="button" className={cn("rounded-sm text-link underline-offset-4 hover:underline pointer-coarse:-my-3 pointer-coarse:py-3", focus)} onClick={() => act({ do: "type", link: samples[s.who] })}>use the sample</button>.</>)}
        </p>
      </div>
      <div className={cn("flex flex-col gap-3", !reading && "invisible")} aria-hidden>
        {[0, 1].map((i) => <span key={i} className="skeleton h-16 rounded-lg" />)}
      </div>
    </form>
  );
}

function Fix({ ok, title, file, children }: { ok: boolean; title: ReactNode; file: string; children: ReactNode }) {
  return (
    <li className="flex gap-3 border-b border-border p-4 last:border-0">
      <span className={cn("mt-px flex size-5 shrink-0 items-center justify-center rounded-full transition-colors duration-200", ok ? "bg-accent text-primary-fg" : "text-warn-fg")}>
        {ok ? <Check className="size-3" strokeWidth={3} aria-label="Fixed" /> : <TriangleAlert className="size-4" aria-label="To fix" />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <p className="text-sm text-fg-2">{title} <span className="font-mono text-xs text-fg-3">{file}</span></p>
        {children}
      </div>
    </li>
  );
}
const Mono = ({ children }: { children: ReactNode }) => <code className="font-mono text-xs text-fg">{children}</code>;

// Review: what Meshly found, with the two things that would break it, and what
// it will cost. It deploys either way, and then you see what happens.
function Review({ s, act }: P) {
  const d = s.draft, left = toFix(d), problem = nameProblem(s), set = (patch: Partial<typeof d>) => act({ do: "draft", patch });
  const need = sizes[d.size].mb * (d.mode === "spot" ? 1 : 2);
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_236px]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Title><span className="flex items-center gap-2 text-base"><FolderGit2 className="size-4" aria-hidden />{d.repo}</span></Title>
          <span className="flex items-center gap-1.5 font-mono text-xs text-fg-3"><GitBranch className="size-3.5" aria-hidden />main</span>
          <Tag>Next.js</Tag>
          <Button variant="link" size="sm" className="ml-auto" onClick={() => act({ do: "go", page: "new" })}>Change</Button>
        </div>
        {d.own && <p className="rounded-lg border border-border bg-surface-2/60 px-4 py-3 text-sm text-fg-2">A sample result: the demo can't read your code. <Link to={`/deploy/import?repo=${encodeURIComponent(`https://github.com/${d.repo}`)}`} className="link">Read it for real</Link></p>}
        <Box>
          <p className="border-b border-border px-4 py-2.5 text-sm font-medium" aria-live="polite">{left ? `${left} to fix` : "Ready to deploy"}</p>
          <ul>
            <Fix ok={startFixed(d)} file="package.json" title={<><Mono>next dev</Mono> is a development server: slow, and not meant for visitors.</>}>
              <div className="flex items-center gap-2">
                <Input value={d.start} onChange={(e) => set({ start: e.target.value })} aria-label="Start command" className="font-mono text-sm" autoComplete="off" autoCapitalize="none" spellCheck={false} />
                {!startFixed(d) && <Hint auto="start" onClick={() => set({ start: "next start" })}>Use next start</Hint>}
              </div>
            </Fix>
            <Fix ok={!!d.db.trim()} file="lib/db.ts" title={<><Mono>DATABASE_URL</Mono> has no value.</>}>
              <div className="flex items-center gap-2">
                <Input type="password" value={d.db} onChange={(e) => set({ db: e.target.value })} aria-label="DATABASE_URL, a secret" placeholder="Kept as a secret" className="font-mono text-sm" autoComplete="new-password" data-1p-ignore data-lpignore="true" />
                {!d.db.trim() && <Hint auto="db" onClick={() => set({ db: "postgres://shop:demo@db.example.com/shop" })}>Fill in</Hint>}
              </div>
            </Fix>
          </ul>
        </Box>
        <Box className="grid gap-4 p-4 sm:grid-cols-2">
          <Choice label="Size" value={d.size} onChange={(size) => set({ size })} options={sizes} />
          <Choice label="Reliability" value={d.mode} onChange={(mode) => set({ mode })} options={modes} />
        </Box>
      </div>
      <Box className="flex flex-col gap-4 p-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="demo-name" className="text-sm font-medium">Name</label>
          <Input id="demo-name" value={d.name} onChange={(e) => set({ name: e.target.value.toLowerCase() })} aria-invalid={!!problem} aria-describedby="demo-name-note" className="text-sm" autoComplete="off" autoCapitalize="none" spellCheck={false} />
          <p id="demo-name-note" className={cn("text-xs [overflow-wrap:anywhere]", problem ? "text-bad-fg" : "font-mono text-fg-3")}>{problem || `${d.name}.meshlycloud.com`}</p>
        </div>
        <div className="flex flex-col gap-1.5 border-t border-border pt-4" aria-live="polite">
          {s.who === "businesses" ? <><Figure className="text-3xl leading-none">Free</Figure><span className="text-xs text-fg-3">on your own servers</span></>
            : <><Figure className="text-3xl leading-none">{cost(d)}</Figure><span className="text-xs text-fg-3"><Unit>credits</Unit> an hour</span></>}
          <span className="text-xs text-fg-3">Needs {gb(need)} of the {gb(poolFree(s))} free.</span>
        </div>
        <Button data-auto="deploy" onClick={() => act({ do: "deploy" })} disabled={!!problem}>{left ? "Deploy anyway" : "Deploy"}</Button>
      </Box>
    </div>
  );
}

function Choice<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: Record<T, { label: string; about: string }> }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-2">
      <span className="text-sm font-medium">{label}</span>
      <Segmented label={label} value={value} onChange={onChange} options={(Object.keys(options) as T[]).map((k) => [k, options[k].label])} />
      <span className="text-xs text-fg-3">{options[value].about}</span>
    </div>
  );
}

const badge = (a: App) => (a.state === "moving" ? <StatusBadge s="retrying" label="Moving" /> : <StatusBadge s={a.state} />);

function Apps({ s, act }: P) {
  return (
    <div className="flex flex-col gap-4">
      <Title>Deployments</Title>
      <Rows cols="sm:grid-cols-[1.7fr_0.9fr_0.8fr_0.7fr_0.9fr]" head={["App", "Reliability", "Size", "Runs on", "Status"]}
        rows={s.apps.map((a) => ({ key: a.name, open: () => act({ do: "go", page: "app", app: a.name }), cells: [
          <button type="button" className={cn("flex w-full items-center gap-3 rounded-sm text-left", focus)}><Face a={a} className="size-9" /><Two a={a.name} b={a.src} /></button>,
          modes[a.mode].label, sizes[a.size].label, <span className="font-mono text-xs text-fg-2">{a.copies.find((c) => c.primary)?.on ?? "-"}</span>, badge(a)] }))} />
    </div>
  );
}

type Tab = "overview" | "logs" | "failovers" | "settings";

function AppPage({ s, act, a }: P & { a: App }) {
  const [tab, setTab] = useState<Tab>("overview");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Face a={a} className="size-11" />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="flex items-center gap-3"><Title>{a.name}</Title><span aria-live="polite">{badge(a)}</span></span>
            <span className="truncate font-mono text-xs text-fg-3">{a.name}.meshlycloud.com</span>
          </div>
        </div>
        <Segmented label={`${a.name}: pages`} value={tab} onChange={setTab} options={[["overview", "Overview"], ["logs", "Logs"], ["failovers", "Failovers"], ["settings", "Settings"]]} className="max-w-full overflow-x-auto" />
      </div>
      {tab === "overview" && <Overview s={s} act={act} a={a} />}
      {tab === "logs" && <Log a={a} />}
      {tab === "failovers" && (a.moves.length
        ? <Rows cols="sm:grid-cols-[1.7fr_1.2fr_0.7fr_0.6fr]" head={["Moved", "How", "When", "Took"]} rows={a.moves.map((m, i) => ({ key: `${a.moves.length - i}`, cells: [<Handover from={m.from} to={m.to} />, <span className="text-fg-2">{m.how}</span>, <span className="text-fg-3">{m.when}</span>, <span className="text-base font-medium">{m.took}</span>] }))} />
        : <Box className="px-4 py-12 text-center text-sm text-fg-3">No failovers yet. Switch its {s.who === "businesses" ? "server" : "machine"} off to see one.</Box>)}
      {tab === "settings" && <Settings key={a.name} a={a} act={act} onSaved={() => setTab("overview")} />}
    </div>
  );
}

const stages: [App["state"], string][] = [["building", "Build"], ["waiting", "Find room"], ["starting", "Start"], ["serving", "Live"]];

function Overview({ s, act, a }: P & { a: App }) {
  const [db, setDb] = useState("");
  const what = s.who === "businesses" ? "Server" : "Machine", off = s.machines.filter((m) => !m.on);
  const on = a.state === "serving" || a.state === "moving", at = stages.findIndex(([k]) => k === a.state);
  return (
    <>
      {at >= 0 && at < 3 && (
        <ol className="flex items-center gap-2 rounded-lg border border-border px-4 py-3.5" aria-label="Progress">
          {stages.map(([k, l], i) => (
            <li key={k} className="flex min-w-0 flex-1 items-center gap-2 last:flex-none" aria-current={i === at ? "step" : undefined}>
              <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border text-xs", i < at ? "border-accent bg-accent text-primary-fg" : i === at ? "border-accent text-accent" : "border-border-strong text-fg-3")} aria-hidden>{i < at ? <Check className="size-3" strokeWidth={3} /> : i === at ? <span className="dot-pulse size-2 rounded-full bg-current" /> : i + 1}</span>
              <span className={cn("text-sm", i === at ? "font-medium text-fg" : "text-fg-3 max-sm:sr-only")}>{l}</span>
              {i < 3 && <span className="dots-x relative min-w-3 flex-1" style={{ ["--line" as string]: i < at ? "var(--accent)" : "var(--dot)" }} aria-hidden />}
            </li>
          ))}
        </ol>
      )}
      {a.state === "failed" && (
        <form className="flex flex-col gap-3 rounded-lg border border-border-strong bg-surface-2/60 p-4" onSubmit={(e) => { e.preventDefault(); act({ do: "save", app: a.name, patch: { db: db.trim() || "postgres://demo" } }); }}>
          <p className="text-sm font-medium" role="alert">It stopped: <Mono>DATABASE_URL</Mono> is not set.</p>
          <div className="flex gap-2">
            <Input type="password" value={db} onChange={(e) => setDb(e.target.value)} aria-label="DATABASE_URL, a secret" placeholder="Anything works here" className="font-mono text-sm" autoComplete="new-password" data-1p-ignore data-lpignore="true" />
            <Button type="submit" className="shrink-0" data-auto="save">Save and start</Button>
          </div>
        </form>
      )}
      {on ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <Site a={a} />
          <Box>
            <p className="border-b border-border px-4 py-2.5 text-sm font-medium">Copies</p>
            <ul>
              {[...a.copies].sort((x, y) => Number(y.primary) - Number(x.primary)).map((c) => (
                <li key={c.on} className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 text-sm last:border-0">
                  <span className="flex min-w-0 flex-col gap-0.5"><span className="truncate font-mono text-xs text-fg">{c.on}</span><span className="flex items-center gap-1.5 text-xs text-fg-3"><span className={cn("size-1.5 rounded-full", c.t < WARM ? "dot-pulse bg-accent" : c.primary ? "bg-accent" : "bg-fg-3")} aria-hidden />{c.t < WARM ? "Starting" : c.primary ? "Serving" : "Warm, waiting"}</span></span>
                  <Button variant="secondary" size="sm" className="shrink-0" data-auto={c.primary ? "off" : undefined} onClick={() => act({ do: "power", machine: c.on })} aria-label={`Switch ${c.on} off`}>Switch off</Button>
                </li>
              ))}
              {off.map((m) => (
                <li key={m.name} className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 text-sm last:border-0">
                  <span className="flex min-w-0 flex-col gap-0.5"><span className="truncate font-mono text-xs text-fg-3">{m.name}</span><span className="flex items-center gap-1.5 text-xs text-fg-3"><span className="size-1.5 rounded-full border border-fg-4" aria-hidden />Off</span></span>
                  <Button variant="ghost" size="sm" className="shrink-0" onClick={() => act({ do: "power", machine: m.name })} aria-label={`Switch ${m.name} on`}>Switch on</Button>
                </li>
              ))}
            </ul>
          </Box>
        </div>
      ) : a.state === "waiting" && off.length ? (
        <Box className="flex flex-wrap items-center gap-2 p-4 text-sm">{what}s off:{off.map((m) => <Button key={m.name} variant="secondary" size="sm" onClick={() => act({ do: "power", machine: m.name })}>Switch {m.name} on</Button>)}</Box>
      ) : null}
      <Log a={a} short={on} />
    </>
  );
}

const doing = (c: App["copies"][number]) => (c.t < WARM ? "starting" : c.primary ? "app" : "warm");
const Face = ({ a, className }: { a: App; className?: string }) => <AppIcon name={a.name} is={a.state === "serving" ? "app" : a.state === "starting" || a.state === "building" ? "starting" : "none"} className={className} />;

// Site: what a visitor sees at the app's address, and which machine answered.
function Site({ a }: { a: App }) {
  const by = a.copies.find((c) => c.primary && c.t >= WARM)?.on, away = lostFor(a);
  return (
    <Box className="overflow-hidden">
      <div className="flex h-9 items-center gap-2 border-b border-border bg-surface-2/60 px-3 font-mono text-xs text-fg-3"><Globe className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{a.name}.meshlycloud.com</span></div>
      <div className="relative bg-bg">
        <div className={cn("transition-opacity duration-200", a.state === "moving" && "opacity-10")}>
          <AppScene name={a.name} play={a.state === "serving"} live={a.state === "serving"} className="aspect-[2/1]" />
          <p className="border-t border-border px-4 py-2 text-xs text-fg-3">Answered by <span className="font-mono text-fg">{by ?? "nobody"}</span></p>
        </div>
        {a.state === "moving" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center" aria-hidden>
            {away ? <Figure className="text-[40px] leading-none">{away}</Figure> : <span className="flex h-10 items-center gap-2">{[0, 1, 2].map((i) => <span key={i} className="dot-pulse size-2 rounded-full bg-accent" style={{ ["--d" as string]: `${i * 160}ms` }} />)}</span>}
            <span className="text-sm text-fg-3">{away ? "seconds without an answer" : "A new copy is starting"}</span>
          </div>
        )}
      </div>
    </Box>
  );
}

function Log({ a, short }: { a: App; short?: boolean }) {
  const said = logOf(a), end = useRef<HTMLPreElement>(null), up = a.state === "serving";
  // While it serves, its visitors show up here.
  const [seen, setSeen] = useState(3), on = useContext(Live) && up;
  useEffect(() => { if (!on) return; const t = setInterval(() => setSeen((n) => n + 1), 1700); return () => clearInterval(t); }, [on]);
  const lines = up ? [...said, ...Array.from({ length: Math.min(seen, 24) }, (_, i) => visitOf(a.name, Math.max(0, seen - 24) + i))] : said, many = said.length + seen;
  // A little later: with reduced motion the new height comes a frame late.
  // It follows its end, unless the visitor scrolled up to read.
  const follow = useRef(true);
  useEffect(() => { const t = setTimeout(() => { if (follow.current || end.current?.closest("[data-locked]")) end.current?.scrollTo(0, 1e6); }, 40); return () => clearTimeout(t); }, [many, short, up]);
  return (
    <pre ref={end} tabIndex={0} onScroll={(e) => { const l = e.currentTarget; follow.current = l.scrollHeight - l.scrollTop - l.clientHeight < 24; }} aria-label={`${a.name}: log`} className={cn("surface-mesh overflow-auto rounded-lg p-4 font-mono [scrollbar-gutter:stable] text-xs leading-5", focus, short ? "h-[108px]" : "h-[260px]")}>
      {lines.map((l, i) => <span key={i} className={cn("block whitespace-pre-wrap", l[0] === "$" ? "text-white" : /^Error|^Exited/.test(l) ? "font-medium text-white" : /^(Listening|Serving|Compiled|Image)/.test(l) ? "text-[var(--mesh-dot)]" : "text-white/60")}>{l}</span>)}
    </pre>
  );
}

function Settings({ a, act, onSaved }: { a: App; act: Do; onSaved: () => void }) {
  const [size, setSize] = useState(a.size), [mode, setMode] = useState(a.mode), [db, setDb] = useState("");
  const same = size === a.size && mode === a.mode && !db.trim(), locked = a.state === "building" || a.state === "starting" || a.state === "moving";
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); act({ do: "save", app: a.name, patch: { size, mode, ...(db.trim() ? { db: db.trim() } : {}) } }); onSaved(); }}>
      <Box className="grid gap-5 p-4 sm:grid-cols-2">
        <Choice label="Size" value={size} onChange={setSize} options={sizes} />
        <Choice label="Reliability" value={mode} onChange={setMode} options={modes} />
        {a.db !== null && (
          <div className="flex flex-col gap-2 sm:col-span-2">
            <label htmlFor="demo-db" className="font-mono text-xs">DATABASE_URL</label>
            <Input id="demo-db" type="password" value={db} onChange={(e) => setDb(e.target.value)} placeholder={a.db ? "Set. Type to change it." : "Not set"} className="max-w-md font-mono text-sm" autoComplete="new-password" data-1p-ignore data-lpignore="true" />
          </div>
        )}
      </Box>
      <Button type="submit" className="self-start" disabled={same || locked}>Save</Button>
    </form>
  );
}

function Machines({ s, act }: P) {
  const org = s.who === "businesses";
  return (
    <div className="flex flex-col gap-4">
      <Title>{org ? "Servers" : "Machines"}</Title>
      <Rows cols={org ? "sm:grid-cols-[1.3fr_1.8fr_1.3fr_auto]" : "sm:grid-cols-[1.3fr_1.6fr_1.2fr_0.6fr_auto]"} head={[org ? "Server" : "Machine", "Free memory", "Apps", ...(org ? [] : ["Earned"]), "On"]}
        rows={s.machines.map((m) => { const left = free(s, m), apps = s.apps.filter((a) => a.copies.some((c) => c.on === m.name)); return { key: m.name, cells: [
          <span className={cn("block transition-opacity duration-200", !m.on && "opacity-50")}><span className="flex min-w-0 flex-col"><span className="truncate font-mono text-xs leading-5 text-fg">{m.name}</span><span className="truncate text-xs text-fg-3">{m.os}</span></span></span>,
          m.on ? <span className="flex flex-col gap-1.5 pr-4"><DotMeter value={1 - left / (m.gb * 1024)} label={`${m.name}: memory in use`} /><span className="text-xs text-fg-3">{gb(left)} of {m.gb} GB</span></span> : <span className="text-fg-3">Off</span>,
          <span className="flex min-w-0 flex-wrap gap-1">{apps.length ? apps.map((a) => <span key={a.name} title={a.name}><AppIcon name={a.name} is={doing(a.copies.find((c) => c.on === m.name)!)} className="size-6" /><span className="sr-only">{a.name}</span></span>) : <span className="text-xs text-fg-3">-</span>}</span>,
          ...(org ? [] : [<span className="font-medium">{m.earned.toLocaleString("en-US")}</span>]),
          <span className="flex min-w-9 justify-end pointer-coarse:min-h-11 pointer-coarse:items-center"><Switch checked={m.on} onCheckedChange={() => act({ do: "power", machine: m.name })} aria-label={`${m.name} is on`} /></span>] }; })} />
    </div>
  );
}

function Credits({ s }: { s: State }) {
  const spend = s.apps.filter((a) => a.state !== "failed" && a.state !== "building").reduce((sum, a) => sum + cost(a), 0), earned = sizes.small.units * STANDBY_HOUR * s.machines.filter((m) => m.on).length, net = spend - earned;
  return (
    <div className="flex flex-col gap-4">
      <Title>Credits</Title>
      <div className="grid overflow-hidden rounded-lg border border-border sm:grid-cols-3">
        {[["Balance", "1,240", net > 0 ? `about ${Math.round(1240 / net)} h left at this rate` : "growing"], ["Earned by your machines", String(earned), "an hour now"], ["Spent on your apps", String(spend), "an hour now"]].map(([k, v, x], i) => (
          <span key={k} className={cn("flex flex-col gap-2 p-4", i > 0 && "border-border max-sm:border-t sm:border-l")}>
            <span className="text-xs text-fg-3">{k}</span><span className="figure text-3xl leading-none">{v}</span><span className="text-xs text-fg-3">{x}</span>
          </span>
        ))}
      </div>
      <Rows cols="sm:grid-cols-[1.4fr_1fr_0.5fr]" head={["App", "What it reserves", "An hour"]}
        rows={s.apps.map((a) => ({ key: a.name, cells: [<span className="font-medium">{a.name}</span>, <span className="text-fg-3">{sizes[a.size].label}, {modes[a.mode].label.toLowerCase()}</span>, <span className="font-medium">{cost(a)}</span>] }))} />
    </div>
  );
}

function Usage({ s }: { s: State }) {
  const total = s.apps.reduce((sum, a) => sum + a.copies.length * sizes[a.size].mb, 0);
  return (
    <div className="flex flex-col gap-4">
      <Title>Usage</Title>
      <Rows cols="sm:grid-cols-[1.4fr_0.6fr_1.4fr_0.8fr]" head={["App", "Copies", "Share of the memory apps hold", "Memory"]}
        rows={s.apps.map((a) => { const mb = a.copies.length * sizes[a.size].mb; return { key: a.name, cells: [<span className="font-medium">{a.name}</span>, a.copies.length, <span className="block pr-4"><DotMeter value={total ? mb / total : 0} label={`${a.name}: share of memory`} /></span>, <span className="font-medium">{gb(mb)}</span>] }; })} />
    </div>
  );
}

function More({ what: [Icon, title, line] }: { what: [LucideIcon, string, string] }) {
  return (
    <div className="flex h-full min-h-[420px] flex-col items-center justify-center gap-2 text-center">
      <span className="relative mb-2 grid h-[84px] w-[216px] place-items-center" aria-hidden><DitherField shape="ring" className="absolute inset-0" /><span className="relative grid size-12 place-items-center rounded-full border border-border bg-surface text-accent"><Icon className="size-5" strokeWidth={1.5} /></span></span>
      <Title>{title}</Title>
      <p className="text-sm text-fg-3">{line}</p>
      <Button variant="secondary" size="sm" className="mt-3" asChild><Link to="/signup">Try it in Meshly</Link></Button>
    </div>
  );
}
