import { ArrowRight, Boxes, Check, ChevronDown, Clock, Container, Download, ExternalLink, Eye, EyeOff, GitCommitHorizontal, LayoutGrid, List, Plus, RefreshCw, Repeat, Search, ShieldCheck, Trash2, X, Zap } from "lucide-react";
import { FormEvent, ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { api, Build, Deployment, Failover, HealthCheck, ImageInspect, Point, Pool, RedeployResult, SecretInfo, TrafficPoint } from "../api";
import { LineChart } from "../components/chart";
import { BrandFrame, Details, PageGrid, PageHeader, RailCard, RailLinks, RailList, Stat, Stats } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardFooter, CardHeader } from "../components/ui/card";
import { ChoiceCard, ChoiceCards, Segmented } from "../components/ui/choice";
import { useConfirm } from "../components/ui/confirm";
import { InlineCopy } from "../components/ui/copy";
import { EmptyState, Notice, Skeleton, TableSkeleton } from "../components/ui/feedback";
import { Field, Input, InputAffix } from "../components/ui/input";
import { Select } from "../components/ui/select";
import { Switch } from "../components/ui/switch";
import { StatusBadge, Tag, toneOf } from "../components/ui/status";
import { Table, Td, Th, Tr, Cell2 } from "../components/ui/table";
import { Tooltip } from "../components/ui/tooltip";
import { TabList, TabPanel, Tabs } from "../components/ui/tabs";
import { ago, build, cores, credits, mem, secs, stamp, when } from "../format";
import { usePoll } from "../lib/poll";
import { runway } from "../lib/credits";
import { cn, gradientFor, parseEnv, publicName } from "../lib/utils";
import { inOrg, useCloud, useSession } from "../session";
import { Domains } from "./domains";

export const modeText: Record<string, [string, string]> = {
  spot: ["Spot", "One copy. If its machine goes away the app restarts elsewhere (seconds to minutes). Cheapest."],
  standby: ["Standby", "One copy serves, a warm copy waits on another provider's machine and takes over in seconds."],
  active: ["Active", "Several copies serve at once; losing one keeps the app up. Costs one copy each."],
};
const modeIcon: Record<string, ReactNode> = { spot: <Zap />, standby: <ShieldCheck />, active: <Repeat /> };

// Cost, as the control plane bills it (createWorkload, leases.go): a copy pays
// 1 credit a minute for every ¼ core or 256 MB its size reserves, whichever
// needs more; a warm standby copy a quarter of that.
export const unitsFor = (cpuMilli: number, memMB: number) => Math.max(1, Math.ceil(cpuMilli / 250), Math.ceil(memMB / 256));
export const perHour = (units: number, mode: string, replicas: number) =>
  units * 60 * (mode === "active" ? replicas : 1) + (mode === "standby" ? units * 15 : 0);

// costParts says how an hourly price is made up, in words: "60 to serve,
// 15 for the warm standby".
export function costParts(units: number, mode: string, replicas: number) {
  const one = units * 60;
  if (mode === "standby") return `${one} an hour to serve, ${units * 15} for the warm standby.`;
  if (mode === "active") return `${one} an hour for each of the ${replicas} copies.`;
  return `${one} an hour, nothing more.`;
}

// machinesWithRoom: how many machines could take a copy of this size now.
// Every copy needs a machine of its own (the scheduler's rule), so a standby
// needs two and an active app one per copy.
function machinesWithRoom(p: Pool | null | undefined, spec: { cpu_milli: number; mem_mb: number }, size: string) {
  if (!p) return undefined;
  if (p.free) return p.free.filter((f) => f.cpu_milli >= spec.cpu_milli && f.mem_mb >= spec.mem_mb).length;
  return size === "custom" ? undefined : Math.min(p.machines, p.fits[size] ?? 0); // an older server
}

const liveCopy = (c: { state: string }) => ["running", "starting", "assigned"].includes(c.state);
const modeLabel = (d: Pick<Deployment, "mode" | "replicas">) => (modeText[d.mode]?.[0] ?? d.mode) + (d.mode === "active" ? ` × ${d.replicas}` : "");

// --- overview: the cloud's free capacity and your apps

export function DeployHome() {
  const { cloud, name } = useCloud();
  const { me } = useSession();
  const pool = usePoll(() => api<Pool>("/api/v1/pool"), 5000);
  const deps = usePoll(() => api<Deployment[]>("/api/v1/deployments"), 4000);
  const [view, setView] = useStoredView();
  const [q, setQ] = useState("");
  const p = pool.data;
  const fits = p ? Object.entries(p.fits).filter(([, n]) => n > 0).sort((a, b) => (p.sizes[a[0]]?.cpu_milli ?? 0) - (p.sizes[b[0]]?.cpu_milli ?? 0)) : [];
  const where = cloud === "all" ? "every cloud has" : cloud === "community" ? "the community cloud has" : `${name}'s servers have`;
  const all = deps.data ?? [];
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? all.filter((d) => `${d.name} ${d.image} ${d.source?.repo ?? ""} ${d.project ?? ""} ${d.status} ${d.url ?? ""}`.toLowerCase().includes(needle))
    : all;
  const serving = all.filter((d) => d.status === "serving").length;
  const failing = all.filter((d) => toneOf(d.status) === "bad").length;
  return (
    <>
      <PageHeader
        title="Deployments"
        description={`Your apps, and what ${where} free for them.`}
        actions={
          // With no apps yet, the empty state carries the one main action. A
          // GitHub repository starts from New deployment too (decision 0030).
          deps.data?.length === 0 ? undefined : (
            <>
              {me?.builds && (
                <Button variant="secondary" asChild>
                  <Link to="/deploy/import"><GitHubMark className="size-4" />Import repository</Link>
                </Button>
              )}
              <Button asChild>
                <Link to="/deploy/new"><Plus />New deployment</Link>
              </Button>
            </>
          )
        }
      />
      <PageGrid
        rail={
          <>
            <RailCard title="Your apps">
              {deps.loading ? <Skeleton className="h-16 w-full" /> : (
                <RailList items={[
                  ["Apps", all.length],
                  ["Serving", <span key="s" className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-ok" aria-hidden />{serving}</span>],
                  ["Failing", <span key="f" className={cn("inline-flex items-center gap-1.5", failing > 0 && "text-bad-fg")}><span className={cn("size-1.5 rounded-full", failing > 0 ? "bg-bad" : "bg-neutral")} aria-hidden />{failing}</span>],
                ]} />
              )}
            </RailCard>
            <RailCard title="Free capacity">
              {pool.loading ? <Skeleton className="h-20 w-full" /> : p ? (
                <div className="flex flex-col gap-3">
                  <RailList items={[
                    ["Machines taking work", p.machines],
                    ["Memory free", mem(p.mem_free_mb)],
                    ["Room for now", fits.length ? `${fits[0][1]} ${fits[0][0]}` : "None"],
                  ]} />
                  <MemBar free={p.mem_free_mb} total={p.mem_total_mb} />
                  <p className="text-xs text-fg-3">{p.machines ? (fits.length > 1 ? `Also ${fits.slice(1).map(([s, n]) => `${n} ${s}`).join(", ")}.` : fits.length ? "The most apps of the smallest size that fit now." : "Every machine is full right now.") : "No machine is sharing right now."}</p>
                </div>
              ) : <p className="text-sm text-fg-3">Not available.</p>}
            </RailCard>
            {me && !inOrg(me.user) && (
              <RailCard title="Credits" more={{ to: "/credits", label: "View" }}>
                <RailList items={[["Balance", credits(me.credits.balance)], ...(runway(me.credits).spend > 0 ? [["Lasts", runway(me.credits).out ? "Run out" : `~${runway(me.credits).left}`] as [string, string]] : [])]} />
              </RailCard>
            )}
            <RailCard title="Get started">
              <RailLinks items={[
                { to: "/deploy/new", label: "Deploy a container image", icon: <Container /> },
                ...(me?.builds ? [{ to: "/deploy/import", label: "Import a GitHub repository", icon: <GitHubMark className="size-4" /> }] : []),
                { to: "/jobs/new", label: "Run a job on a schedule", icon: <Clock /> },
                ...(me && !inOrg(me.user) ? [{ to: "/provide/add", label: "Share a machine, earn credits", icon: <Plus /> }] : []),
              ]} />
            </RailCard>
          </>
        }
      >
        {deps.error && <Notice tone="bad" title="Could not load your deployments" onRetry={deps.reload}>{deps.error}</Notice>}
        {deps.loading ? (
          <CardGridSkeleton list={view === "list"} />
        ) : deps.data && deps.data.length === 0 ? (
          <div className="flex flex-col gap-6">
          <BrandFrame>
          <Card>
            <EmptyState
              icon={<Boxes />}
              title="Deploy your first app"
              description={me?.builds ? "Deploy a container image or a GitHub repository. It gets a public address as soon as it starts." : "Deploy any container image. It gets a public address as soon as it starts."}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  {me?.builds && <Button variant="secondary" asChild><Link to="/deploy/import"><GitHubMark className="size-4" />Import repository</Link></Button>}
                  <Button asChild><Link to="/deploy/new"><Plus />New deployment</Link></Button>
                </div>
              }
            />
          </Card>
          </BrandFrame>
          <StarterCards />
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 basis-60">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-4" aria-hidden />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search apps, images and repositories…" className="pl-9" aria-label="Search deployments" />
              </div>
              <Segmented
                label="View"
                value={view}
                onChange={setView}
                options={[
                  ["grid", <span className="flex items-center gap-1.5" key="g"><LayoutGrid className="size-4" aria-hidden /><span className="sr-only sm:not-sr-only">Grid</span></span>],
                  ["list", <span className="flex items-center gap-1.5" key="l"><List className="size-4" aria-hidden /><span className="sr-only sm:not-sr-only">List</span></span>],
                ]}
              />
            </div>
            {shown.length === 0 ? (
              <Card><EmptyState icon={<Search />} title="No apps match" description={`Nothing has “${q.trim()}” in its name, image or repository.`} action={<Button variant="secondary" onClick={() => setQ("")}>Clear search</Button>} /></Card>
            ) : view === "grid" ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {shown.map((d) => <AppCard key={d.name} d={d} />)}
              </div>
            ) : (
              <Card><DeploymentTable deps={shown} /></Card>
            )}
          </div>
        )}
      </PageGrid>
    </>
  );
}

// The grid or the list, as this browser last chose.
function useStoredView(): ["grid" | "list", (v: "grid" | "list") => void] {
  const [v, setV] = useState<"grid" | "list">(() => {
    try {
      return localStorage.getItem("deployView") === "grid" ? "grid" : "list";
    } catch {
      return "list";
    }
  });
  return [v, (next) => {
    setV(next);
    try {
      localStorage.setItem("deployView", next);
    } catch {
      /* storage blocked: the choice lasts this visit */
    }
  }];
}

function MemBar({ free, total }: { free: number; total: number }) {
  const used = total ? Math.min(100, Math.max(0, ((total - free) / total) * 100)) : 0;
  return (
    <span className="flex flex-col gap-1.5 text-xs text-fg-3">
      <span>{Math.round(used)}% of {mem(total)} in use</span>
      <span className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3" aria-hidden>
        <span className="block h-full rounded-full bg-accent" style={{ width: `${used}%` }} />
      </span>
    </span>
  );
}

function CardGridSkeleton({ list }: { list?: boolean }) {
  if (list) return <Card><TableSkeleton /></Card>;
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-xs">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-lg" />
            <div className="flex flex-1 flex-col gap-1.5"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-3 w-40" /></div>
          </div>
          <Skeleton className="h-3 w-48" />
          <Skeleton className="h-3 w-full" />
        </div>
      ))}
    </div>
  );
}

// AppAvatar: an app's first letter on its own gradient.
export function AppAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg text-sm font-semibold uppercase text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.15),0_1px_2px_rgb(0_0_0/0.15)]", className)}
      style={{ background: gradientFor(name) }}
      aria-hidden
    >
      {name.replace(/[^a-z0-9]/gi, "").charAt(0) || "?"}
    </span>
  );
}

export function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

// AppCard: one app at a glance, as a card: what it is, where it answers,
// where it comes from, and how it runs. The whole card opens it.
function AppCard({ d }: { d: Deployment }) {
  const { me } = useSession();
  const paid = !inOrg(me?.user);
  const copies = d.copies.filter(liveCopy);
  const host = d.url?.replace(/^https?:\/\//, "");
  const repo = d.source?.repo.replace("https://github.com/", "");
  const bad = toneOf(d.status) === "bad";
  return (
    <div className={cn("card-link group relative flex min-w-0 flex-col rounded-xl border border-border bg-surface shadow-xs", bad && "border-bad/30")}>
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <AppAvatar name={d.name} />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <Link to={`/deploy/${d.name}`} className="truncate font-semibold tracking-[-0.01em] text-fg outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:shadow-[0_0_0_2px_var(--ring)]">
              {d.name}
            </Link>
            {host ? (
              <a href={d.url} target="_blank" rel="noreferrer" className="relative z-10 flex w-fit max-w-full items-center gap-1 truncate text-sm text-fg-3 hover:text-fg hover:underline underline-offset-2">
                <span className="truncate">{host}</span>
              </a>
            ) : (
              <span className="truncate text-sm text-fg-4">No public address</span>
            )}
          </div>
          <StatusBadge s={d.status} />
        </div>
        <div className="flex min-w-0 flex-col gap-1.5 text-sm">
          {d.source ? (
            <span className="flex min-w-0 items-center gap-2 text-fg-2">
              <GitHubMark className="size-3.5 shrink-0 text-fg" />
              <span className="truncate font-medium">{repo}</span>
            </span>
          ) : (
            <span className="flex min-w-0 items-center gap-2 text-fg-2">
              <Container className="size-3.5 shrink-0 text-fg-3" aria-hidden />
              <span className="truncate font-mono text-[12.5px]">{d.image}</span>
            </span>
          )}
          {d.build ? (
            <span className="flex min-w-0 items-center gap-2 text-fg-3">
              <GitCommitHorizontal className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">
                <span className="font-mono text-[12px] text-fg-2">{d.build.commit.slice(0, 7)}</span>
                {d.source?.branch && <> on <span className="text-fg-2">{d.source.branch}</span></>}
                {" · "}{d.build.status === "building" ? "building now" : d.build.status === "queued" ? "queued" : ago(d.build.finished ?? d.build.created)}
              </span>
            </span>
          ) : (
            <span className="flex min-w-0 items-center gap-2 text-fg-3">
              <Clock className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">Created {ago(d.created)}</span>
            </span>
          )}
          {d.detail && <span className={cn("truncate text-xs", bad ? "text-bad-fg" : "text-fg-3")} title={d.detail}>{d.detail}</span>}
        </div>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border px-5 py-3 text-xs text-fg-3">
        <span className="flex items-center gap-1.5 [&_svg]:size-3.5">{modeIcon[d.mode]}{modeLabel(d)}</span>
        <span className="text-border-strong" aria-hidden>·</span>
        <span className="capitalize">{d.size || "custom"}</span>
        <span className="ml-auto flex items-center gap-2">
          {copies.length > 0 && (
            <Tooltip content={copies.map((c) => `${c.machine} (${c.role})`).join(", ")}>
              <span tabIndex={0} className="relative z-10 flex items-center gap-1.5 tnum">
                <span className="flex -space-x-1">
                  {copies.slice(0, 3).map((c) => (
                    <span key={c.id} className={cn("size-2 rounded-full ring-2 ring-surface", c.role === "primary" ? "bg-ok" : "bg-info")} />
                  ))}
                </span>
                {copies.length} {copies.length === 1 ? "copy" : "copies"}
              </span>
            </Tooltip>
          )}
          {paid && <span className="tnum text-fg-2">{credits(d.credits)} cr</span>}
        </span>
      </div>
    </div>
  );
}

// StarterCards: sample apps that deploy in two clicks, for a first look.
function StarterCards() {
  return (
    <section aria-labelledby="starters" className="flex flex-col gap-3">
      <div>
        <h2 id="starters" className="text-sm font-semibold">Or start with a sample app</h2>
        <p className="text-sm text-fg-3">Everything is filled in: check it and press Create deployment. Delete it whenever you like.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {starters.map((x) => (
          <Link key={x.key} to="/deploy/new" state={{ starter: x.key }}
            className="card-link group flex flex-col gap-2 rounded-lg border border-border bg-surface p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="flex items-center justify-between">
              <span className="text-sm font-medium">{x.title}</span>
              <ArrowRight className="size-4 text-fg-4 transition-colors group-hover:text-fg-2" aria-hidden />
            </span>
            <span className="text-sm text-fg-3">{x.description}</span>
            <span className="mt-auto truncate font-mono text-[11.5px] text-fg-4">{x.image.replace("docker.io/", "")}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

// LaunchProgress: where a new or redeployed app is on its way to serving,
// in steps and plain words, and a short "it's live" once it gets there.
function LaunchProgress({ d }: { d: Deployment }) {
  const was = useRef(d.status);
  const [justLive, setJustLive] = useState(false);
  useEffect(() => {
    if (was.current !== d.status && d.status === "serving" && was.current !== "serving") setJustLive(true);
    was.current = d.status;
  }, [d.status]);
  const service = d.kind === "service";
  if (justLive && d.status === "serving")
    return (
      <Notice tone="ok" title={service ? "Your app is live" : "It's running"} action={
        <div className="flex items-center gap-2">
          {d.url && <Button size="sm" asChild><a href={d.url} target="_blank" rel="noreferrer">Visit<ExternalLink /></a></Button>}
          <Button size="sm" variant="ghost" onClick={() => setJustLive(false)}>Dismiss</Button>
        </div>
      }>
        {d.url ? <>Anyone can open it at <span className="font-mono text-[12.5px]">{d.url.replace(/^https?:\/\//, "")}</span>.</> : "Its first copy started."}
      </Notice>
    );
  const on = ["building", "waiting", "starting", "retrying"].includes(d.status);
  if (!on) return null;
  const steps: [string, string][] = [
    ...(d.source ? [["building", "Build"] as [string, string]] : []),
    ["waiting", "Find a machine"],
    ["starting", "Start"],
    ["serving", service ? "Live" : "Running"],
  ];
  const at = d.status === "retrying" ? "starting" : d.status;
  const now = Math.max(0, steps.findIndex(([k]) => k === at));
  const machine = d.copies.find((c) => c.role === "primary" && c.state !== "stopped")?.machine;
  const words: Record<string, string> = {
    building: "Turning your code into an image. This usually takes one to three minutes; the build log is below.",
    waiting: "Waiting for a machine with room for this size. It starts by itself as soon as one has room.",
    starting: `Downloading the image and starting your app${machine ? ` on ${machine}` : ""}. This takes a few seconds to a minute.`,
    retrying: "It didn't start on the first try, so Meshly is trying again. The logs tab shows what the app printed.",
  };
  return (
    <Card aria-live="polite">
      <div className="flex flex-col gap-4 p-5">
        <ol className="flex items-center gap-2" aria-label="Progress">
          {steps.map(([k, label], i) => {
            const done = i < now, current = i === now;
            return (
              <li key={k} className="flex min-w-0 flex-1 items-center gap-2" aria-current={current ? "step" : undefined}>
                <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tnum",
                  done && "border-accent bg-accent text-primary-fg",
                  current && (d.status === "retrying" ? "border-warn text-warn-fg" : "border-accent text-accent"),
                  !done && !current && "border-border-strong text-fg-4")}>
                  {done ? <Check className="size-3.5" strokeWidth={2.5} aria-hidden /> : current ? <span className="size-2 animate-pulse rounded-full bg-current motion-reduce:animate-none" aria-hidden /> : i + 1}
                </span>
                <span className={cn("truncate text-sm", current ? "font-medium text-fg" : done ? "text-fg-2" : "text-fg-3")}>{label}</span>
                {i < steps.length - 1 && <span className={cn("h-px min-w-4 flex-1", done ? "bg-accent" : "bg-border")} aria-hidden />}
              </li>
            );
          })}
        </ol>
        <p className="text-sm text-fg-2">{words[d.status]}</p>
      </div>
    </Card>
  );
}

export function DeploymentTable({ deps, owner }: { deps: Deployment[]; owner?: boolean }) {
  const nav = useNavigate();
  const { me, cloud } = useSession();
  const paid = !inOrg(me?.user); // nobody pays inside an organization
  const showCloud = !!me?.user.is_admin && cloud === "all"; // one cloud: the column would repeat itself
  return (
    <Table>
      <thead>
        <tr>
          <Th>App</Th>
          <Th>Status</Th>
          <Th className="hidden @[920px]:table-cell">Reliability</Th>
          <Th>Size</Th>
          <Th className="hidden @[560px]:table-cell">Running on</Th>
          {owner && <Th className="hidden @[700px]:table-cell">Owner</Th>}
          {showCloud && <Th className="hidden @[820px]:table-cell">Cloud</Th>}
          {paid && <Th num>Credits</Th>}
        </tr>
      </thead>
      <tbody>
        {deps.map((d) => {
          const copies = d.copies.filter(liveCopy);
          return (
            <Tr key={d.name} onClick={() => nav(`/deploy/${d.name}`)}>
              <Td className="max-w-52">
                <Cell2 top={<Link to={`/deploy/${d.name}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{d.name}</Link>} sub={d.project ? `Project ${d.project}` : d.image} mono />
              </Td>
              <Td>
                <div className="flex flex-col items-start gap-1">
                  <StatusBadge s={d.status} />
                  {d.detail && <span className="max-w-48 truncate text-xs text-fg-3" title={d.detail}>{d.detail}</span>}
                </div>
              </Td>
              <Td className="hidden whitespace-nowrap text-fg-2 @[920px]:table-cell">{modeLabel(d)}</Td>
              <Td><Cell2 top={<span className="capitalize">{d.size || "custom"}</span>} sub={`${cores(d.cpu_milli)} core · ${mem(d.mem_mb)}`} /></Td>
              <Td className="hidden @[560px]:table-cell"><RunningOn copies={copies} /></Td>
              {owner && <Td className="hidden text-fg-2 @[700px]:table-cell">{d.owner}</Td>}
              {showCloud && <Td className="hidden text-fg-2 @[820px]:table-cell">{d.org_name || "Community"}</Td>}
              {paid && <Td num>{credits(d.credits)}</Td>}
            </Tr>
          );
        })}
      </tbody>
    </Table>
  );
}

// RunningOn: the first machine an app runs on, and how many more, so every
// row stays one line tall. The rest are in the tooltip.
function RunningOn({ copies }: { copies: Deployment["copies"] }) {
  if (!copies.length) return <span className="text-fg-4">—</span>;
  const [first, ...rest] = copies;
  const tag = (c: Deployment["copies"][number]) => (
    <Tag className="gap-1.5">
      <span className={cn("size-1.5 rounded-full", c.role === "primary" ? "bg-ok" : "bg-info")} aria-hidden />
      {c.machine}
      <span className="sr-only"> ({c.role})</span>
    </Tag>
  );
  return (
    <div className="flex items-center gap-1">
      {tag(first)}
      {rest.length > 0 && (
        <Tooltip content={rest.map((c) => `${c.machine} (${c.role})`).join(", ")}>
          <span tabIndex={0} className="inline-flex h-5 items-center rounded-sm border border-border bg-surface-2 px-1.5 text-xs text-fg-2 tnum" aria-label={`and ${rest.map((c) => c.machine).join(", ")}`}>
            +{rest.length}
          </span>
        </Tooltip>
      )}
    </div>
  );
}

// --- secrets: where each one goes depends on the cloud (internal/cp/secrets.go).
// An organization's servers get every secret in the container. In the community
// cloud an API key stays in Meshly (the app gets a stand-in key and its calls go
// through /egress); a secret the app uses itself goes in, readable by the
// machine's owner.

// suggested: it came from looking at the repository, and an empty one is
// simply left out rather than refused.
interface SecretRow { name: string; value: string; api: boolean; host: string; urlEnv: string; urlPath: string; suggested?: boolean }

const blankSecret = (api: boolean): SecretRow => ({ name: "", value: "", api, host: "", urlEnv: "", urlPath: "" });

// Well-known APIs: the usual name of their key, their host, and the variable
// their SDK reads for its address (where it has one).
const keyPresets: [string, Omit<SecretRow, "value" | "api">][] = [
  ["OpenAI", { name: "OPENAI_API_KEY", host: "api.openai.com", urlEnv: "OPENAI_BASE_URL", urlPath: "/v1" }],
  ["Anthropic", { name: "ANTHROPIC_API_KEY", host: "api.anthropic.com", urlEnv: "ANTHROPIC_BASE_URL", urlPath: "" }],
  ["Gemini", { name: "GEMINI_API_KEY", host: "generativelanguage.googleapis.com", urlEnv: "", urlPath: "" }],
  ["Stripe", { name: "STRIPE_SECRET_KEY", host: "api.stripe.com", urlEnv: "", urlPath: "" }],
];

const varName = /^[A-Za-z_][A-Za-z0-9_]*$/;
const hostName = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const cleanHost = (h: string) => h.trim().toLowerCase().replace(/^https:\/\//, "").replace(/\/$/, "");

function secretProblem(rows: SecretRow[], envNames: string[]): string {
  const taken = new Set(envNames);
  for (const r of rows) {
    const n = r.name.trim();
    if (!varName.test(n)) return `"${n || "(empty)"}" is not a valid secret name.`;
    if (taken.has(n)) return `${n} is set twice.`;
    taken.add(n);
    if (!r.value) return `${n} has no value.`;
    if (!r.api) continue;
    if (!hostName.test(cleanHost(r.host))) return `${n}: enter the API's host, such as api.openai.com.`;
    const v = r.urlEnv.trim();
    if (!v) continue;
    if (!varName.test(v)) return `"${v}" is not a valid variable name.`;
    if (taken.has(v)) return `${v} is set twice.`;
    taken.add(v);
    if (r.urlPath.trim() && !/^\/\S*$/.test(r.urlPath.trim())) return `${n}: the address path starts with /, such as /v1.`;
  }
  return "";
}

const secretBody = (rows: SecretRow[]) =>
  rows.map((r) => ({
    name: r.name.trim(),
    value: r.value,
    ...(r.api ? { host: cleanHost(r.host), ...(r.urlEnv.trim() ? { url_env: r.urlEnv.trim(), url_path: r.urlPath.trim() } : {}) } : {}),
  }));

function SecretsEditor({ rows, onChange, toOrg, cloudName, egress, children }: {
  rows: SecretRow[];
  onChange: (rows: SecretRow[]) => void;
  toOrg: boolean;
  cloudName: string;
  egress: string;
  children?: ReactNode; // secrets the app already has, above the new ones
}) {
  const set = (i: number, patch: Partial<SecretRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-sm font-medium">Secrets</h2>
        <p className="text-sm text-fg-3">
          {toOrg
            ? `Stored encrypted and never shown again. They go into your app's container on ${cloudName}'s own servers.`
            : "Stored encrypted and never shown again. An API key stays in Meshly: your app gets a stand-in key, and Meshly adds the real one to its calls. A secret your app uses itself, such as a signing key or a database password, goes into the container."}
        </p>
      </div>
      {children}
      {rows.map((r, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-lg border border-border bg-surface-2/50 p-4">
          <div className="flex items-center gap-2">
            <Segmented label={`Secret ${i + 1}: kind`} value={r.api ? "api" : "app"} onChange={(v) => set(i, { api: v === "api" })}
              options={[["api", "API key"], ["app", "Used by the app"]]} />
            <Button variant="ghost" size="icon" className="ml-auto" onClick={() => onChange(rows.filter((_, j) => j !== i))} aria-label={`Remove secret ${i + 1}`}>
              <X />
            </Button>
          </div>
          {r.api && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-fg-3">
              Fill in for
              {keyPresets.map(([label, p]) => (
                <Button key={label} variant="secondary" size="sm" onClick={() => set(i, p)}>{label}</Button>
              ))}
            </div>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input aria-label={`Secret ${i + 1} name`} placeholder="NAME" className="font-mono text-[13px] sm:flex-[2]" value={r.name} spellCheck={false} autoComplete="off"
              onChange={(e) => set(i, { name: e.target.value })} />
            <Input aria-label={`Secret ${i + 1} value`} type="password" placeholder="value" className="font-mono text-[13px] sm:flex-[3]" value={r.value} spellCheck={false} autoComplete="new-password"
              onChange={(e) => set(i, { value: e.target.value })} />
          </div>
          {r.api && (
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="API host" htmlFor={`secret-host-${i}`} hint="The only place this key is ever sent." className="sm:col-span-3">
                <Input id={`secret-host-${i}`} placeholder="api.openai.com" className="font-mono text-[13px]" value={r.host} spellCheck={false} autoComplete="off"
                  onChange={(e) => set(i, { host: e.target.value })} />
              </Field>
              <Field label="Address variable" optional htmlFor={`secret-urlenv-${i}`} hint="Set to the API's address, for SDKs that read one." className="sm:col-span-2">
                <Input id={`secret-urlenv-${i}`} placeholder="OPENAI_BASE_URL" className="font-mono text-[13px]" value={r.urlEnv} spellCheck={false} autoComplete="off"
                  onChange={(e) => set(i, { urlEnv: e.target.value })} />
              </Field>
              <Field label="Path" optional htmlFor={`secret-urlpath-${i}`}>
                <Input id={`secret-urlpath-${i}`} placeholder="/v1" className="font-mono text-[13px]" value={r.urlPath} spellCheck={false} autoComplete="off"
                  onChange={(e) => set(i, { urlPath: e.target.value })} />
              </Field>
            </div>
          )}
          {r.api && !toOrg && (
            <p className="text-xs text-fg-3 [overflow-wrap:anywhere]">
              Your app sees a stand-in key.{" "}
              {r.urlEnv.trim()
                ? <><span className="font-mono">{r.urlEnv.trim()}</span> is set to <span className="font-mono">{egress}{r.urlPath.trim()}</span>, so its calls reach the API through Meshly.</>
                : <>Point your SDK at <span className="font-mono">{egress}</span> instead of <span className="font-mono">https://{cleanHost(r.host) || "the API's host"}</span>.</>}
            </p>
          )}
          {!r.api && !toOrg && (
            <Notice tone="warn">The owner of the machine running your app can read this value. For private data, deploy to an organization's own servers.</Notice>
          )}
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => onChange([...rows, blankSecret(true)])}><Plus />Add API key</Button>
        <Button variant="secondary" size="sm" onClick={() => onChange([...rows, blankSecret(false)])}><Plus />Add secret</Button>
      </div>
    </div>
  );
}

const secretWhere: Record<SecretInfo["where"], string> = {
  "control-plane": "Kept in Meshly",
  container: "In the container",
  visible: "Readable by the machine's owner",
};

// knownPorts names ports images often list, to help pick the web one. Only a
// hint: an image may use any port for anything.
const knownPorts: Record<number, string> = {
  // The address brings plain HTTP to the app, so a port that expects TLS won't answer it.
  80: "web", 443: "HTTPS: won't work here", 3000: "web", 5000: "web", 8000: "web", 8080: "web", 8443: "HTTPS: won't work here",
  15672: "web UI", 15671: "web UI over HTTPS: won't work here", 15692: "metrics", 15691: "metrics over HTTPS", 5672: "AMQP, not web", 5671: "AMQP, not web",
  4369: "Erlang, not web", 25672: "Erlang, not web", 5432: "PostgreSQL, not web", 3306: "MySQL, not web",
  6379: "Redis, not web", 27017: "MongoDB, not web", 9200: "web API", 9300: "not web",
};

// --- new deployment: a short wizard with a live summary beside it

const wizardSteps = ["Basics", "Size & reliability", "Environment", "Review"];

// Starter apps: public images built for x86 that serve a web page on their
// port, so someone new can see an app go live without knowing an image name.
export interface Starter { key: string; title: string; description: string; image: string; port: number }
export const starters: Starter[] = [
  { key: "hello", title: "Hello world", description: "A tiny page that echoes the request it got.", image: "docker.io/traefik/whoami:v1.10", port: 80 },
  { key: "nginx", title: "Nginx", description: "The web server's welcome page.", image: "docker.io/library/nginx:1.27", port: 80 },
  { key: "httpbin", title: "httpbin", description: "An HTTP request and response tester.", image: "docker.io/kennethreitz/httpbin:latest", port: 80 },
];
// An app's address must be unique, so a starter's name gets a short suffix.
const suffix = () => Math.random().toString(36).slice(2, 6).replace(/^[0-9]/, "a");

// nameFrom turns an image or a repository into a valid app name, so the name
// is filled in until its owner types one: "ghcr.io/you/my_api:v2" → "my-api".
export function nameFrom(source: string): string {
  const last = source.trim().replace(/\.git\/?$/, "").replace(/\/+$/, "").split("/").pop() ?? "";
  const bare = last.split("@")[0].split(":")[0].toLowerCase();
  const clean = bare.replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+/g, "-").slice(0, 30).replace(/-+$/, "");
  return clean;
}

// What the import page hands over when one app is imported on its own.
export interface Imported {
  name: string;
  mode?: "spot" | "standby" | "active"; // what was picked on the import page
  replicas?: number;
  lease?: number;
  repo: string;
  branch: string;
  folder: string;
  port: number;
  size: string;
  framework: string;
  build?: string; // what we predict the build will run, shown as a hint
  start?: string;
  buildCmd: string; // what the owner wrote instead, if anything
  startCmd: string;
  env: [string, string][];
  secrets: [string, string][];
}

export function DeployNew() {
  const { me } = useSession();
  const { target, targetName } = useCloud();
  const nav = useNavigate();
  const loc = useLocation();
  const arrived = loc.state as { imported?: Imported; manual?: boolean; starter?: string } | null;
  const imported = arrived?.imported;
  const byHand = !!arrived?.manual;
  // A starter picked on the Deployments page arrives filled in, at the review.
  // or from a link: /deploy/new?starter=hello
  const starter = starters.find((x) => x.key === (arrived?.starter ?? new URLSearchParams(loc.search).get("starter")));
  const [step, setStep] = useState(starter ? 4 : 1);
  const [name, setNameRaw] = useState(imported?.name ?? (starter ? `${starter.key}-${suffix()}` : ""));
  // The name follows the image or repository until its owner types one.
  const nameTyped = useRef(!!imported || !!starter);
  const setName = (v: string) => { nameTyped.current = true; setNameRaw(v); };
  const [from, setFrom] = useState<"image" | "github">(imported || byHand ? "github" : "image");
  // An image can arrive from a link too (the landing page's box): /deploy/new?image=…
  const [image, setImage] = useState(starter?.image ?? new URLSearchParams(loc.search).get("image") ?? "");
  const [repo, setRepo] = useState(imported?.repo ?? "");
  const [branch, setBranch] = useState(imported?.branch ?? "");
  const [folder, setFolder] = useState(imported?.folder ?? "");
  const [buildCmd, setBuildCmd] = useState(imported?.buildCmd ?? "");
  const [startCmd, setStartCmd] = useState(imported?.startCmd ?? "");
  const [port, setPort] = useState(imported?.port ?? starter?.port ?? (byHand ? 8080 : 80));
  const github = from === "github";
  useEffect(() => {
    if (nameTyped.current) return;
    setNameRaw(nameFrom(github ? repo : image));
  }, [github, repo, image]);
  // Fill in a starter from the Basics step.
  const useStarter = (x: Starter) => {
    setImage(x.image); setPort(x.port); setFilled(x.port); portTyped.current = false;
    if (!nameTyped.current || !name) { setNameRaw(`${x.key}-${suffix()}`); nameTyped.current = true; }
    setErr("");
  };
  // What the image says about itself, read from its registry as it is typed:
  // the port its app listens on (EXPOSE) and whether it runs on our machines.
  const [inspected, setInspected] = useState<ImageInspect | null>(null);
  const [looking, setLooking] = useState(false);
  const [filled, setFilled] = useState(0); // the port filled in from the image
  const portTyped = useRef(false); // a port the owner typed is never replaced
  const wanted = github ? "" : image.trim();
  useEffect(() => {
    setInspected(null);
    if (!wanted) {
      setLooking(false);
      return;
    }
    setLooking(true);
    let live = true;
    const t = setTimeout(() => {
      api<ImageInspect>(`/api/v1/images/inspect?image=${encodeURIComponent(wanted)}`)
        .then((v) => {
          if (!live) return;
          setInspected(v);
          if (v.port && !portTyped.current) {
            setPort(v.port);
            setFilled(v.port);
          }
        })
        .catch(() => live && setInspected(null)) // only advice: the deploy checks again
        .finally(() => live && setLooking(false));
    }, 600);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [wanted]);
  const known = !github && inspected?.image === wanted && inspected.checked ? inspected : null;
  const exposed = known?.ports.filter((p) => p.protocol === "tcp").map((p) => p.port) ?? [];
  const cantRun = known && !known.runs_here ? known.problem || "This image has no build for our machines (x86, amd64)." : "";
  // A port the image doesn't list goes on only once its owner says so (decision 0031).
  const [portOk, setPortOk] = useState(false);
  useEffect(() => setPortOk(false), [port, wanted]);
  const portMismatch = exposed.length > 0 && !exposed.includes(port)
    ? `This image says its app listens on ${exposed.length === 1 ? `port ${exposed[0]}` : `ports ${exposed.join(", ")}`}, not ${port}. If nothing answers on port ${port}, visitors get 502 Bad Gateway.`
    : "";
  const portHint = github
    ? "Your app should listen on the port in $PORT, which is set to this. A PORT in its variables replaces it."
    : filled && filled === port && exposed.includes(port) ? `Filled in from the image: it says its app listens on port ${port}.`
    : exposed.includes(port) ? `The image says its app listens on ${exposed.length === 1 ? "this port" : `ports ${exposed.join(", ")}`}.`
    : looking ? "The port your app listens on inside the container. Reading the image's details…"
    : "The port your app listens on inside the container.";
  const [size, setSize] = useState(imported?.size ?? "small");
  const [customCores, setCustomCores] = useState(0.5);
  const [customMem, setCustomMem] = useState(768);
  const [mode, setMode] = useState<"spot" | "standby" | "active">(imported?.mode ?? (starter ? "spot" : "standby"));
  const [replicas, setReplicas] = useState(imported?.replicas ?? 2);
  const [env, setEnv] = useState<[string, string][]>(imported?.env.length ? imported.env : [["", ""]]);
  const [secrets, setSecrets] = useState<SecretRow[]>(imported?.secrets.map(([n, value]) => ({ ...blankSecret(false), name: n, value, suggested: true })) ?? []);
  const [lease, setLease] = useState(imported?.lease ?? 0);
  const [health, setHealth] = useState<HealthCheck>(defaultHealth);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const sizes = me?.sizes ?? {};
  const lim = me?.custom_size;
  const spec = size === "custom"
    ? { cpu_milli: Math.round(customCores * 1000), mem_mb: Math.round(customMem) }
    : { cpu_milli: sizes[size]?.cpu_milli ?? 250, mem_mb: sizes[size]?.mem_mb ?? 256 };
  const toOrg = target !== "community"; // organization apps are free, and may have a lease
  const units = unitsFor(spec.cpu_milli, spec.mem_mb);
  const cost = perHour(units, mode, replicas);
  const priced = (u: number, m: string) => (toOrg ? undefined : `${perHour(u, m, replicas)} credits / h`);
  const run = runway(me?.credits, cost); // how long the balance lasts with this app too
  // Whether it can start now: said before it is created, not after.
  const pool = usePoll(() => api<Pool>("/api/v1/pool"), 10000);
  const roomFor = machinesWithRoom(pool.data, spec, size);
  const need = mode === "active" ? replicas : mode === "standby" ? 2 : 1;
  const where = toOrg ? `${targetName}'s servers` : "the community cloud";
  const room = roomFor === undefined ? null
    : roomFor === 0 ? (
      <Notice tone="warn" title="It won't start yet">
        {pool.data?.machines
          ? `No machine in ${where} has room for this size right now. It will wait and start when one has room, or pick a smaller size.`
          : `No machine in ${where} is online right now. It will wait and start as soon as one joins.`}
      </Notice>
    ) : roomFor < need ? (
      <Notice>
        {mode === "standby"
          ? "It starts now. Its warm standby needs a second machine and waits until one has room."
          : `${roomFor} of the ${replicas} copies can start now: each needs a machine of its own. The rest start when more machines have room.`}
      </Notice>
    ) : null;
  // A variable suggested by the import and left empty is not sent at all.
  const envObj = Object.fromEntries(env.filter(([k, v]) => k.trim() && (v || !imported)).map(([k, v]) => [k.trim(), v]));
  const usedSecrets = secrets.filter((r) => r.value || !r.suggested);
  // An app from source listens on $PORT, so a PORT of its own is where it gets traffic.
  const appPort = github && envObj.PORT?.trim() ? envObj.PORT.trim() : port;
  // A new step moves focus to its content, so keyboard and screen reader
  // users start at the top of it (not on first load: the first field has it).
  const head = useRef<HTMLDivElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current !== step) head.current?.focus({ preventScroll: true });
    shown.current = step;
  }, [step]);

  const validate = (s: number) => {
    if (s === 1) {
      if (!/^[a-z]([a-z0-9-]{0,28}[a-z0-9])?$/.test(name)) return "Name: 1–30 lowercase letters, digits or dashes, starting with a letter. It becomes the app's address.";
      if (github && !/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?(\.git)?\/?$/.test(repo.trim())) return "Enter a GitHub repository, e.g. https://github.com/you/app";
      if (!github && !image.trim()) return "Enter an image, e.g. docker.io/library/nginx:1.27";
      if (cantRun) return "Pick an image built for x86 (amd64): this one can't run on our machines.";
      if (portMismatch && !portOk) return `Pick one of the image's ports above, or tick "Keep port ${port}" if you know the app listens there.`;
      if (!(port > 0 && port < 65536)) return "Enter the port the container listens on.";
    }
    if (s === 2) {
      const problem = healthProblem(health);
      if (problem) return problem;
    }
    if (s === 2 && size === "custom" && lim) {
      if (!(spec.cpu_milli >= lim.min_cpu_milli && spec.cpu_milli <= lim.max_cpu_milli)) return `CPU: ${cores(lim.min_cpu_milli)} to ${cores(lim.max_cpu_milli)} cores.`;
      if (!(spec.mem_mb >= lim.min_mem_mb && spec.mem_mb <= lim.max_mem_mb)) return `Memory: ${lim.min_mem_mb} MB to ${mem(lim.max_mem_mb)}.`;
    }
    if (s === 3) {
      const bad = env.find(([k]) => k.trim() && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(k.trim()));
      if (bad) return `"${bad[0]}" is not a valid variable name.`;
      const problem = secretProblem(usedSecrets, Object.keys(envObj));
      if (problem) return problem;
    }
    return "";
  };
  // Skip the remaining steps and keep their defaults: each is still checked,
  // and the first with a problem opens instead.
  const toReview = () => {
    for (let s = step; s < 4; s++) {
      const problem = validate(s);
      if (problem) { setStep(s); setErr(problem); return; }
    }
    setErr(""); setStep(4);
  };
  const next = (e: FormEvent) => {
    e.preventDefault();
    const problem = validate(step);
    setErr(problem);
    if (problem) return;
    if (step < 4) return setStep(step + 1);
    create();
  };
  const create = async () => {
    setBusy(true);
    const what = github
      ? { source: { repo: repo.trim(), branch: branch.trim() || undefined, folder: folder.trim() || undefined, build_cmd: buildCmd.trim() || undefined, start_cmd: startCmd.trim() || undefined } }
      : { image: image.trim() };
    try {
      const d = await api<Deployment>("/api/v1/deployments", {
        method: "POST",
        body: { name, ...what, port, size, ...(size === "custom" ? spec : {}), mode, replicas, env: envObj, secrets: secretBody(usedSecrets), lease_minutes: lease, health: healthBody(health) },
      });
      if (roomFor === 0) toast(`${name} is waiting for a machine with room`);
      else toast.success(github ? `${name} is building` : `${name} is deploying`);
      // Warnings come only now: the app's page shows them until dismissed.
      nav(`/deploy/${name}`, { state: d.warnings?.length ? { warnings: d.warnings } : undefined });
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  // Pasting NAME=value lines (a .env file) into a name fills the rows.
  const pasteEnv = (i: number, text: string) => {
    const parsed = parseEnv(text);
    if (!parsed.length) return false;
    const next = [...env.slice(0, i), ...parsed, ...env.slice(i + 1)].filter(([k, v]) => k || v);
    setEnv(next.length ? next : [["", ""]]);
    return true;
  };
  const url = me?.app_url.replace("{name}", name || "your-app") ?? "";
  const sizeLabel = `${size === "custom" ? "Custom" : size.charAt(0).toUpperCase() + size.slice(1)} · ${cores(spec.cpu_milli)} core · ${mem(spec.mem_mb)}`;

  return (
    <>
      <PageHeader title="New deployment" back={{ to: "/deploy", label: "Deployments" }} description={`Into ${targetName}${toOrg ? "'s servers" : ""}.`} />
      <div className={cn("grid items-start gap-6", step < 4 && "lg:grid-cols-[minmax(0,1fr)_300px]")}>
        <Card>
          <form onSubmit={next} noValidate>
            <ol className="flex flex-wrap gap-x-6 gap-y-2 border-b border-border px-5 py-4">
              {wizardSteps.map((s, i) => {
                const n = i + 1, done = n < step, now = n === step;
                return (
                  <li key={s}>
                    <button
                      type="button"
                      disabled={!done}
                      onClick={() => { setErr(""); setStep(n); }}
                      className={cn("flex items-center gap-2 rounded-sm text-sm", now ? "font-medium text-fg" : done ? "text-fg-2 hover:text-fg" : "text-fg-3")}
                      aria-current={now ? "step" : undefined}
                    >
                      <span className={cn("flex size-5 items-center justify-center rounded-full border text-xs font-medium tnum", now && "border-accent bg-accent text-primary-fg", done && "border-border-strong bg-surface-2 text-fg-2", !now && !done && "border-border-strong text-fg-3")}>
                        {done ? <Check className="size-3" strokeWidth={2.5} aria-hidden /> : n}
                      </span>
                      {s}
                    </button>
                  </li>
                );
              })}
            </ol>
            <div ref={head} tabIndex={-1} className="flex flex-col gap-6 p-5 outline-none sm:p-6">
              {step === 1 && (
                <>
                  {me?.builds && (
                    <Field label="Deploy from">
                      <Segmented label="Deploy from" value={from} onChange={(v) => {
                        // A repository starts at the import page, unless one was already chosen there.
                        if (v === "github" && !imported && !byHand) return nav("/deploy/import");
                        setFrom(v); setPort(v === "github" ? 8080 : 80); setErr("");
                        portTyped.current = false;
                      }}
                        options={[["image", "Container image"], ["github", "GitHub repository"]]} className="self-start" />
                    </Field>
                  )}
                  {github ? (
                    <>
                      {imported && <Notice>Found by reading the repository: {imported.framework}{imported.folder ? `, in ${imported.folder}/` : ""}. Change anything that looks wrong.</Notice>}
                      <Field label="Repository" htmlFor="repo" hint="A GitHub repository: public, or private once you have connected GitHub on the import page. Its Dockerfile is used if it has one; otherwise the language and framework are worked out for you.">
                        <Input id="repo" value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="https://github.com/you/app" className="font-mono text-[13px]" autoFocus autoComplete="off" spellCheck={false} />
                      </Field>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Branch" htmlFor="branch" hint="Empty: the repository's default branch.">
                          <Input id="branch" value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="main" className="font-mono text-[13px]" autoComplete="off" spellCheck={false} />
                        </Field>
                        <Field label="Folder" htmlFor="folder" hint="Only when the app is in a subfolder.">
                          <Input id="folder" value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="apps/web" className="font-mono text-[13px]" autoComplete="off" spellCheck={false} />
                        </Field>
                      </div>
                      <details className="rounded-lg border border-border px-4 py-3" open={!!(buildCmd || startCmd)}>
                        <summary className="cursor-pointer text-sm font-medium">Build and start commands</summary>
                        <p className="mt-2 text-sm text-fg-3">Only when the ones worked out are wrong. A Dockerfile has its own.</p>
                        <div className="mt-3 grid gap-4 sm:grid-cols-2">
                          <Field label="Build command" htmlFor="build-cmd">
                            <Input id="build-cmd" value={buildCmd} onChange={(e) => setBuildCmd(e.target.value)} placeholder={imported ? imported.build : "npm run build"} className="font-mono text-[13px]" autoComplete="off" spellCheck={false} />
                          </Field>
                          <Field label="Start command" htmlFor="start-cmd">
                            <Input id="start-cmd" value={startCmd} onChange={(e) => setStartCmd(e.target.value)} placeholder={imported ? imported.start : "node dist/main.js"} className="font-mono text-[13px]" autoComplete="off" spellCheck={false} />
                          </Field>
                        </div>
                      </details>
                    </>
                  ) : (
                    <>
                      <Field label="Container image" htmlFor="image" hint="Any public image built for x86 (amd64), e.g. docker.io/library/nginx:1.27 or ghcr.io/you/api:v2">
                        <Input id="image" value={image} onChange={(e) => setImage(e.target.value)} placeholder="docker.io/traefik/whoami:v1.10" className="font-mono text-[13px]" autoFocus autoComplete="off" spellCheck={false} />
                      </Field>
                      {!image.trim() && (
                        <div className="-mt-3 flex flex-wrap items-center gap-2 text-sm text-fg-3">
                          <span>Or try one:</span>
                          {starters.map((x) => (
                            <Button key={x.key} size="sm" variant="secondary" onClick={() => useStarter(x)} title={x.image}>{x.title}</Button>
                          ))}
                        </div>
                      )}
                      {cantRun && <Notice tone="bad" title="This image can't run here">{cantRun}</Notice>}
                      {inspected?.image === wanted && !inspected.checked && inspected.note && <Notice>{inspected.note}</Notice>}
                    </>
                  )}
                  <Field label="Name" htmlFor="name" hint={<>{!nameTyped.current && name ? "Filled in from the " + (github ? "repository" : "image") + ". " : ""}Becomes the address: <span className="font-mono text-[12.5px] text-fg-2">{url}</span></>}>
                    <Input id="name" value={name} onChange={(e) => setName(e.target.value.toLowerCase())} placeholder="my-api" autoComplete="off" spellCheck={false} />
                  </Field>
                  <Field label="Port" htmlFor="port" hint={portHint}>
                    <Input id="port" type="number" inputMode="numeric" value={port} onChange={(e) => { portTyped.current = true; setPort(+e.target.value); }} className="max-w-36 tnum" />
                  </Field>
                  {!github && portMismatch && (
                    <Notice tone="warn" title={`Nothing may answer on port ${port}`}>
                      <div className="flex flex-col gap-3">
                        <span>
                          {exposed.length === 1
                            ? `This image says its app listens on port ${exposed[0]}.`
                            : "This image says its app listens on these ports. Pick the one people open in a browser: the app's address carries web traffic (HTTP) only."}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {exposed.map((x) => (
                            <Button key={x} size="sm" variant="secondary" onClick={() => { portTyped.current = true; setPort(x); setFilled(x); setErr(""); }}>
                              Use {x}{knownPorts[x] && <span className="font-normal text-fg-3">· {knownPorts[x]}</span>}
                            </Button>
                          ))}
                        </div>
                        <label className="flex items-center gap-2 text-fg">
                          <input type="checkbox" checked={portOk} onChange={(e) => { setPortOk(e.target.checked); setErr(""); }} className="size-4 accent-[var(--accent)]" />
                          Keep port {port}: I know the app listens there
                        </label>
                      </div>
                    </Notice>
                  )}
                </>
              )}
              {step === 2 && (
                <>
                  <fieldset className="flex flex-col gap-3">
                    <legend className="mb-3 text-sm font-medium">Size</legend>
                    <ChoiceCards value={size} onChange={setSize} label="Size">
                      {Object.entries(sizes).sort((a, b) => a[1].cpu_milli - b[1].cpu_milli).map(([k, s]) => (
                        <ChoiceCard key={k} value={k} title={<span className="capitalize">{k}</span>} description={`${cores(s.cpu_milli)} core · ${mem(s.mem_mb)}`}
                          meta={priced(unitsFor(s.cpu_milli, s.mem_mb), mode)} />
                      ))}
                      <ChoiceCard value="custom" title="Custom" description="Set the CPU and memory yourself."
                        meta={size === "custom" ? priced(units, mode) : undefined} />
                    </ChoiceCards>
                    {size === "custom" && lim && (
                      <div className="grid gap-4 rounded-lg border border-border bg-surface-2/50 p-4 sm:grid-cols-2">
                        <Field label="CPU" htmlFor="cpu" hint={`${cores(lim.min_cpu_milli)} to ${cores(lim.max_cpu_milli)} cores`}>
                          <InputAffix suffix="cores">
                            <Input id="cpu" type="number" min={lim.min_cpu_milli / 1000} max={lim.max_cpu_milli / 1000} step={0.05} value={customCores} onChange={(e) => setCustomCores(+e.target.value)} className="pr-14 tnum" />
                          </InputAffix>
                        </Field>
                        <Field label="Memory" htmlFor="mem" hint={`${lim.min_mem_mb} MB to ${mem(lim.max_mem_mb)}${customMem >= 1024 ? ` · this is ${mem(customMem)}` : ""}`}>
                          <InputAffix suffix="MB">
                            <Input id="mem" type="number" min={lim.min_mem_mb} max={lim.max_mem_mb} step={64} value={customMem} onChange={(e) => setCustomMem(+e.target.value)} className="pr-12 tnum" />
                          </InputAffix>
                        </Field>
                      </div>
                    )}
                  </fieldset>
                  <fieldset className="flex flex-col gap-3">
                    <legend className="mb-3 text-sm font-medium">Reliability</legend>
                    <ChoiceCards value={mode} onChange={setMode} label="Reliability" className="sm:grid-cols-1">
                      {(["spot", "standby", "active"] as const).map((m) => (
                        <ChoiceCard key={m} value={m} icon={modeIcon[m]} title={<span className="flex items-center gap-2">{modeText[m][0]}{m === "standby" && <Tag>Default</Tag>}</span>} description={modeText[m][1]} meta={priced(units, m)} />
                      ))}
                    </ChoiceCards>
                    {mode === "active" && (
                      <Field label="Copies" htmlFor="copies" hint="2 to 5 copies serve at once.">
                        <Input id="copies" type="number" min={2} max={5} value={replicas} onChange={(e) => setReplicas(Math.min(5, Math.max(2, +e.target.value)))} className="max-w-24 tnum" />
                      </Field>
                    )}
                  </fieldset>
                  {room}
                  <HealthEditor value={health} onChange={setHealth} port={appPort} />
                  {toOrg && (
                    <Field label="Lease" hint="Organization apps can hold capacity for a set time; the app stops when the lease ends.">
                      <Select label="Lease" value={String(lease)} onChange={(v) => setLease(+v)} className="max-w-60"
                        options={[["0", "No end"], ["60", "1 hour"], ["120", "2 hours"], ["480", "8 hours"], ["1440", "1 day"]].map(([value, label]) => ({ value, label }))} />
                    </Field>
                  )}
                </>
              )}
              {step === 3 && (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1">
                    <h2 className="text-sm font-medium">Environment variables</h2>
                    <p className="text-sm text-fg-3">
                      Values your app reads at start, such as a database URL. They reach the container as a file, never on its command line. Paste a .env file to fill several at once.
                      {github && " They are also there while it builds (for NEXT_PUBLIC_… and the like); secrets never are, since a build keeps what it is given."}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    {env.map(([k, v], i) => (
                      <div className="flex items-center gap-2" key={i}>
                        <Input aria-label={`Variable ${i + 1} name`} placeholder="NAME" className="flex-[2] font-mono text-[13px]" value={k} spellCheck={false} autoComplete="off"
                          onPaste={(e) => pasteEnv(i, e.clipboardData.getData("text")) && e.preventDefault()}
                          onChange={(e) => setEnv(env.map((x, j) => (j === i ? [e.target.value, x[1]] : x)))} />
                        <Input aria-label={`Variable ${i + 1} value`} placeholder="value" className="flex-[3] font-mono text-[13px]" value={v} spellCheck={false} autoComplete="off"
                          onChange={(e) => setEnv(env.map((x, j) => (j === i ? [x[0], e.target.value] : x)))} />
                        <Button variant="ghost" size="icon" onClick={() => setEnv(env.length > 1 ? env.filter((_, j) => j !== i) : [["", ""]])} aria-label={`Remove variable ${i + 1}`}>
                          <X />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <div>
                    <Button variant="secondary" size="sm" onClick={() => setEnv([...env, ["", ""]])}><Plus />Add variable</Button>
                  </div>
                  <div className="mt-2 border-t border-border pt-6">
                    <SecretsEditor rows={secrets} onChange={setSecrets} toOrg={toOrg} cloudName={targetName} egress={`${me?.public_url ?? ""}/egress`} />
                  </div>
                </div>
              )}
              {step === 4 && starter && image === starter.image && (
                <Notice title={`${starter.title}, ready to deploy`}>{starter.description} The defaults are filled in: press Create deployment, or go back to change anything.</Notice>
              )}
              {step === 4 && (
                <Details
                  items={[
                    ["Name", name],
                    ["Address", <span className="font-mono text-[12.5px]">{url}</span>],
                    (github
                      ? ["Source", <span className="font-mono text-[12.5px] [overflow-wrap:anywhere]">{[repo.trim(), branch.trim(), folder.trim()].filter(Boolean).join(" · ")}</span>]
                      : ["Image", <span className="font-mono text-[12.5px]">{image}</span>]) as [string, ReactNode],
                    ...(github && (buildCmd || startCmd) ? [["Commands", <span className="font-mono text-[12.5px]">{[buildCmd && `build: ${buildCmd}`, startCmd && `start: ${startCmd}`].filter(Boolean).join(" · ")}</span>] as [string, ReactNode]] : []),
                    ["Port", appPort],
                    ["Size", sizeLabel],
                    ["Reliability", modeLabel({ mode, replicas })],
                    ["Health check", healthLabel(health, appPort)],
                    ["Environment", Object.keys(envObj).length ? <span className="font-mono text-[12.5px]">{Object.keys(envObj).join(", ")}</span> : <span className="text-fg-3">None</span>],
                    ["Secrets", usedSecrets.length ? (
                      <div className="flex flex-col gap-1">
                        {usedSecrets.map((r) => (
                          <div key={r.name} className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[12.5px]">{r.name.trim()}</span>
                            <Tag>{toOrg ? secretWhere.container : r.api ? secretWhere["control-plane"] : secretWhere.visible}</Tag>
                          </div>
                        ))}
                      </div>
                    ) : <span className="text-fg-3">None</span>],
                    ...(toOrg ? [["Lease", lease ? `${lease / 60} h` : "No end"] as [string, ReactNode]] : []),
                    ["Estimated cost", toOrg ? "None · organization servers" : (
                      <div className="flex flex-col gap-0.5">
                        <span>{cost} credits an hour</span>
                        <span className="text-fg-3">{costParts(units, mode, replicas)}{run.left && ` Your ${credits(me?.credits.balance ?? 0)} credits last about ${run.left}${run.spend > cost ? " with your other apps" : ""}.`}</span>
                      </div>
                    )],
                  ]}
                />
              )}
              {step === 4 && room}
              {step === 4 && !github && portMismatch && (
                <Notice tone="warn" title={`Port ${port} isn't one the image lists`}>You chose to keep it. If nothing answers there, visitors get 502 Bad Gateway.</Notice>
              )}
              {err && <Notice tone="bad">{err}</Notice>}
            </div>
            <CardFooter>
              {step > 1 ? <Button variant="secondary" onClick={() => { setErr(""); setStep(step - 1); }}>Back</Button> : <span />}
              <div className="flex items-center gap-2">
                {step < 4 && <Button variant="ghost" onClick={toReview} title="Keep the defaults for the remaining steps">Skip to review</Button>}
                <Button type="submit" loading={busy}>
                  {step < 4 ? <>Continue<ArrowRight /></> : "Create deployment"}
                </Button>
              </div>
            </CardFooter>
          </form>
        </Card>
        {/* The review step says all of this itself, so the summary steps aside. */}
        {step < 4 && <Card className="lg:sticky lg:top-10">
          <CardHeader title="Summary" />
          <CardBody className="flex flex-col gap-4 pt-4">
            <dl className="flex flex-col gap-3 text-sm">
              <SummaryRow stack k="Address" v={<span className="font-mono text-[12px] [overflow-wrap:anywhere]">{url.replace(/^https?:\/\//, "")}</span>} />
              <SummaryRow stack k={github ? "Source" : "Image"} v={(github ? repo : image) ? <span className="font-mono text-[12px] [overflow-wrap:anywhere]">{github ? repo : image}</span> : <span className="text-fg-4">Not set</span>} />
              <SummaryRow k="Size" v={sizeLabel} />
              <SummaryRow k="Reliability" v={modeLabel({ mode, replicas })} />
              <SummaryRow k="Variables" v={Object.keys(envObj).length || <span className="text-fg-4">None</span>} />
              <SummaryRow k="Secrets" v={usedSecrets.length || <span className="text-fg-4">None</span>} />
            </dl>
            <div className="border-t border-border pt-4">
              {toOrg ? (
                <p className="text-sm text-fg-3">No credits: it runs on {targetName}'s own servers. What it uses is recorded for your organization's admin.</p>
              ) : (
                <>
                  <div className="text-sm text-fg-3">Estimated cost</div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="font-display text-3xl font-semibold tracking-[-0.04em]">{cost}</span>
                    <span className="text-sm text-fg-3">credits / hour</span>
                  </div>
                  <p className="mt-2 text-xs text-fg-3">
                    {costParts(units, mode, replicas)}
                    {run.left && ` Your ${credits(me?.credits.balance ?? 0)} credits last about ${run.left}${run.spend > cost ? " with your other apps" : ""}.`}
                  </p>
                </>
              )}
            </div>
          </CardBody>
        </Card>}
      </div>
    </>
  );
}

function SummaryRow({ k, v, stack }: { k: string; v: ReactNode; stack?: boolean }) {
  return (
    <div className={cn("grid gap-3", stack ? "grid-cols-1 gap-1" : "grid-cols-[88px_1fr]")}>
      <dt className="text-fg-3">{k}</dt>
      <dd className="min-w-0 text-fg">{v}</dd>
    </div>
  );
}

// --- one deployment

// PortCheck compares the app's port with what its app really listens on, as
// the machine running it sees (decision 0032): the image's EXPOSE list is only
// what its author declared. It speaks up when the port is wrong, or when the
// app listens only inside its container (127.0.0.1), where nothing reaches it.
function PortCheck({ d, onChanged }: { d: Deployment; onChanged: () => void }) {
  const [busy, setBusy] = useState(0);
  if (d.kind !== "service" || !d.port || d.rollout) return null;
  // A running copy first; else the newest that ran: an app on the wrong port
  // fails its checks and stops, and what it listened on is the clue.
  const known = (c: Deployment["copies"][number]) => !!c.listening && c.listening.length > 0;
  const seen = d.copies.find((c) => c.state === "running" && known(c)) ?? d.copies.find(known);
  if (!seen?.listening) return null;
  const ports = seen.listening;
  const mine = ports.find((p) => p.port === d.port);
  const outside = ports.filter((p) => !p.loopback);
  const fromSource = !!d.source;
  const use = async (port: number) => {
    setBusy(port);
    try {
      await api(`/api/v1/deployments/${d.name}/config`, { method: "PUT", body: { port } });
      toast.success(`${d.name} moves to port ${port}, one copy at a time`);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(0);
  };
  if (mine && !mine.loopback) return null; // all is well
  if (mine?.loopback)
    return (
      <Notice tone="warn" title={`The app listens on port ${d.port} only inside its container`}>
        It is bound to 127.0.0.1, so nothing from outside the container reaches it and visitors get 502 Bad Gateway. Make it listen on 0.0.0.0
        (for example <span className="font-mono text-[12.5px]">--host 0.0.0.0</span>, or <span className="font-mono text-[12.5px]">HOST=0.0.0.0</span>), then redeploy.
      </Notice>
    );
  if (!outside.length) return null;
  const list = outside.map((p) => p.port);
  return (
    <Notice tone="warn" title={`The app listens on ${list.length === 1 ? `port ${list[0]}` : `ports ${list.join(", ")}`}, not on ${d.port}`}>
      <div className="flex flex-col gap-3">
        <span>
          {seen.machine} sees it. Visitors are sent to port {d.port}, where nothing answers.
          {fromSource ? ` An app from source should listen on the port in $PORT (${d.port}).` : " Pick the port people should reach: the address carries web traffic (HTTP) only."}
        </span>
        {!fromSource && (
          <div className="flex flex-wrap gap-2">
            {outside.map((p) => (
              <Button key={p.port} size="sm" variant="secondary" loading={busy === p.port} disabled={!!busy} onClick={() => use(p.port)}>
                Use {p.port}{knownPorts[p.port] && <span className="font-normal text-fg-3">· {knownPorts[p.port]}</span>}
              </Button>
            ))}
          </div>
        )}
      </div>
    </Notice>
  );
}

export function DeploymentPage() {
  const { name = "" } = useParams();
  const { me } = useSession();
  const nav = useNavigate();
  const location = useLocation();
  // What the deploy warned about (DeployNew passes it along), until dismissed.
  const warnings = (location.state as { warnings?: string[] } | null)?.warnings ?? [];
  const [tab, setTab] = useState("overview");
  const dep = usePoll(() => api<Deployment>(`/api/v1/deployments/${name}`), 3000, [name]);
  const d = dep.data;
  if (dep.error && !d)
    return (
      <Card>
        <EmptyState icon={<Boxes />} title="Deployment not found" description={dep.error} action={<Button variant="secondary" asChild><Link to="/deploy">Back to deployments</Link></Button>} />
      </Card>
    );
  if (!d)
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  const fo = d.failovers?.length ?? 0;
  const tone = toneOf(d.status);
  const service = d.kind === "service"; // only a service has an address, so only it gets domains
  const canRedeploy = service && d.status !== "expired";
  // The Domains tab, unless this server has custom domains off (an older one doesn't say: show it).
  const domainsTab = service && (me?.domains?.on ?? true);
  return (
    <>
      <PageHeader
        back={{ to: "/deploy", label: "Deployments" }}
        title={<><AppAvatar name={d.name} className="size-9 rounded-[10px]" />{d.name}<StatusBadge s={d.status} /></>}
        meta={
          <>
            {d.url && (
              <span className="flex items-center gap-0.5">
                <a href={d.url} target="_blank" rel="noreferrer" className="link font-mono text-[12.5px]">{d.url.replace(/^https?:\/\//, "")}</a>
                <InlineCopy text={d.url} label="Copy address" />
              </span>
            )}
            {d.source ? (
              <a href={d.source.repo} target="_blank" rel="noreferrer" className="link font-mono text-[12.5px]">
                {d.source.repo.replace("https://github.com/", "")}{d.source.branch && ` · ${d.source.branch}`}{d.source.folder && ` · ${d.source.folder}`}
                {d.source.private && " · private"}
              </a>
            ) : <span className="font-mono text-[12.5px]">{d.image}</span>}
            <span>Created {ago(d.created)}</span>
          </>
        }
        actions={(canRedeploy || d.url) && (
          <>
            {canRedeploy && <RedeployButton d={d} />}
            {d.url && (
              // Blue only once it serves: before that the address answers with an error.
              <Button asChild variant={d.status === "serving" ? "primary" : "secondary"}>
                <a href={d.url} target="_blank" rel="noreferrer">Visit<ExternalLink /></a>
              </Button>
            )}
          </>
        )}
      />
      {d.detail && <Notice tone={tone === "bad" ? "bad" : tone === "warn" || d.update_error ? "warn" : "info"}>{d.detail}</Notice>}
      <LaunchProgress d={d} />
      <PortCheck d={d} onChanged={dep.reload} />
      {warnings.map((w) => (
        <Notice key={w} tone="warn" title="Check the port" action={
          <Button size="sm" variant="ghost" onClick={() => nav(location.pathname, { replace: true, state: null })}>Dismiss</Button>
        }>{w}</Notice>
      ))}
      <Tabs value={tab} onValueChange={setTab} className="flex flex-col gap-6">
        <TabList tabs={[
          ["overview", "Overview"],
          ...(d.source ? [["builds", "Builds"] as [string, ReactNode]] : []),
          ["metrics", "Metrics"],
          ["logs", "Logs"],
          ["events", <>Failovers{fo > 0 && <span className="rounded-full bg-surface-3 px-1.5 text-xs text-fg-2 tnum">{fo}</span>}</>],
          ...(domainsTab ? [["domains", "Domains"] as [string, ReactNode]] : []),
          ["settings", "Settings"],
        ]} />
        <TabPanel value="overview"><Overview d={d} /></TabPanel>
        {d.source && <TabPanel value="builds"><Builds d={d} /></TabPanel>}
        <TabPanel value="metrics"><Metrics d={d} /></TabPanel>
        <TabPanel value="logs"><Logs d={d} /></TabPanel>
        <TabPanel value="events"><FailoverTable fos={d.failovers ?? []} /></TabPanel>
        {domainsTab && <TabPanel value="domains"><Domains name={d.name} /></TabPanel>}
        <TabPanel value="settings"><Settings d={d} onSaved={dep.reload} /></TabPanel>
      </Tabs>
    </>
  );
}

// The health check form: TCP (the port accepts connections) by default, or an
// HTTP path that must answer 2xx/3xx. The numbers are the agent's rules.
const defaultHealth: HealthCheck = { type: "tcp", path: "/healthz", interval_s: 10, timeout_s: 2, failures: 3, grace_s: 60 };

function healthProblem(h: HealthCheck) {
  if (h.type === "http" && !/^\/[^\s#]{0,199}$/.test(h.path ?? "")) return "Health check path: starts with / and has no spaces, e.g. /healthz";
  if (!(h.interval_s >= 1 && h.interval_s <= 300)) return "Health check: check every 1 to 300 seconds.";
  if (!(h.timeout_s >= 1 && h.timeout_s <= h.interval_s)) return "Health check: the timeout is 1 second up to the interval.";
  if (!(h.failures >= 1 && h.failures <= 10)) return "Health check: 1 to 10 failed checks in a row.";
  if (!(h.grace_s >= 0 && h.grace_s <= 1800)) return "Health check: a start-up grace of 0 to 1800 seconds.";
  return "";
}

const healthBody = (h: HealthCheck) => ({ ...h, path: h.type === "http" ? h.path : undefined });

function healthLabel(h: HealthCheck | undefined, port?: number | string) {
  if (!h) return "—";
  const what = h.type === "http" ? `GET ${h.path}` : `TCP port ${port ?? ""}`.trim();
  return `${what} · every ${h.interval_s} s · restart after ${h.failures} failures`;
}

function HealthEditor({ value: h, onChange, port }: { value: HealthCheck; onChange: (h: HealthCheck) => void; port: number | string }) {
  const set = (p: Partial<HealthCheck>) => onChange({ ...h, ...p });
  const num = (id: keyof HealthCheck, label: string, unit: string, min: number, max: number) => (
    <Field label={label} htmlFor={`hc-${id}`}>
      <InputAffix suffix={unit}>
        <Input id={`hc-${id}`} type="number" min={min} max={max} value={h[id] as number} onChange={(e) => set({ [id]: +e.target.value })} className="pr-16 tnum" />
      </InputAffix>
    </Field>
  );
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium">Health check</legend>
      <p className="text-sm text-fg-3">
        Each copy is checked while it runs. It gets visitors only after a check passes. After {h.failures} failed checks in a row it is restarted, and after 3 restarts it moves to another machine.
      </p>
      <Segmented label="Health check type" value={h.type} onChange={(type) => set({ type })}
        options={[["tcp", `TCP: port ${port} accepts connections`], ["http", "HTTP: a path answers 2xx or 3xx"]]} />
      {h.type === "http" && (
        <Field label="Path" htmlFor="hc-path" hint="Requested on the app's port, e.g. /healthz. Any 2xx or 3xx passes; 4xx, 5xx or no answer fails.">
          <Input id="hc-path" value={h.path ?? ""} onChange={(e) => set({ path: e.target.value })} className="max-w-72 font-mono text-[13px]" spellCheck={false} autoComplete="off" />
        </Field>
      )}
      <div className="grid gap-4 rounded-lg border border-border bg-surface-2/50 p-4 sm:grid-cols-2">
        {num("interval_s", "Check every", "seconds", 1, 300)}
        {num("timeout_s", "Timeout", "seconds", 1, 300)}
        {num("failures", "Unhealthy after", "failures", 1, 10)}
        {num("grace_s", "Start-up grace", "seconds", 0, 1800)}
      </div>
    </fieldset>
  );
}

// CopyHealth: what the agent's checks say about one copy, with the last failure.
function CopyHealth({ c }: { c: Deployment["copies"][number] }) {
  if (!c.health) return <span className="text-fg-4">—</span>;
  return (
    <div className="flex flex-col items-start gap-1">
      <StatusBadge s={c.health} />
      {!!c.restarts && <span className="text-xs text-fg-3">{c.restarts} {c.restarts === 1 ? "restart" : "restarts"}</span>}
      {c.health_error && (c.health === "healthy"
        ? <span className="max-w-60 text-xs text-fg-3">last failure: {c.health_error}</span>
        : <span className="max-w-60 text-xs text-bad-fg">{c.health_error}</span>)}
    </div>
  );
}

function Overview({ d }: { d: Deployment }) {
  const live = d.copies.filter(liveCopy);
  const serving = live.filter((c) => c.tunnel).length;
  // A standby waits warm and never serves, so it isn't counted: "1 of 2" read
  // as a fault when all was well.
  const servers = live.filter((c) => c.role === "primary").length || (d.mode === "active" ? d.replicas : 1);
  const standbyReady = live.some((c) => c.role === "standby" && c.state === "running");
  const building = d.build && (d.build.status === "queued" || d.build.status === "building");
  // The copies that run come first (the serving one first of all); copies that
  // stopped are history, folded away unless nothing runs.
  const current = [...live].sort((a, b) => (a.role === "primary" ? 0 : 1) - (b.role === "primary" ? 0 : 1));
  const earlier = d.copies.filter((c) => !liveCopy(c));
  const [showEarlier, setShowEarlier] = useState(false);
  const rows = showEarlier || !current.length ? [...current, ...earlier] : current;
  return (
    <PageGrid rail={<DeploymentRail d={d} />}>
      {building && <BuildLog name={d.name} id={d.build!.id} />}
      <Stats>
        <Stat label="Serving visitors" value={`${serving} of ${servers}`}
          hint={d.mode === "standby" ? (standbyReady ? "and a warm standby, ready" : "its warm standby isn't running yet") : "copies serving now"} />
        {d.health && <Stat label="Health check" value={d.health.type === "http" ? `GET ${d.health.path}` : "TCP"} hint={`every ${d.health.interval_s} s, restart after ${d.health.failures} fails`} />}
        {!d.org_id && <Stat label="Credits spent" value={credits(d.credits)} />}
        {d.lease_until ? <Stat label="Lease ends" value={stamp(d.lease_until)} /> : null}
      </Stats>
      <Card>
        <CardHeader title="Copies" description="Where this app runs. A primary serves visitors; a standby waits warm to take over." />
        <div className="mt-4">
          {!d.copies.length ? (
            <EmptyState title="Not running yet" description="It's waiting for a machine with room for this size, and starts as soon as one has room." className="py-10" />
          ) : (
            <>
              <Table>
                <thead><tr><Th>Copy</Th><Th>Role</Th><Th>Machine</Th><Th className="hidden md:table-cell">Build</Th><Th>State</Th><Th>Health</Th><Th>Traffic</Th><Th>Started</Th></tr></thead>
                <tbody>
                  {rows.map((c, i) => (
                    <Tr key={c.id} className={cn(i === current.length && current.length > 0 && "border-t-2 border-border")}>
                      <Td className="font-mono text-[12px] text-fg-2">{c.id}</Td>
                      <Td>{liveCopy(c) ? <StatusBadge s={c.role} /> : <span className="text-xs text-fg-4">was {c.role}</span>}</Td>
                      <Td className="font-medium">{c.machine}</Td>
                      <Td className="hidden md:table-cell">
                        {c.digest ? (
                          <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-fg-2" title={c.digest}>
                            {build(c.digest)}
                            {d.rollout && c.current && liveCopy(c) && <Tag>new</Tag>}
                          </span>
                        ) : <span className="text-fg-4">—</span>}
                      </Td>
                      <Td>
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge s={c.state} />
                          {c.error && <span className="max-w-72 text-xs text-bad-fg">{c.error}</span>}
                        </div>
                      </Td>
                      <Td><CopyHealth c={c} /></Td>
                      <Td className="text-fg-2">{c.tunnel ? <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-ok" aria-hidden />Serving</span> : c.role === "standby" && c.state === "running" ? "Warm, waiting" : <span className="text-fg-4">—</span>}</Td>
                      <Td className="whitespace-nowrap text-fg-3">{c.started ? ago(c.started) : "—"}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
              {current.length > 0 && earlier.length > 0 && (
                <div className="border-t border-border px-4 py-2.5">
                  <Button variant="ghost" size="sm" aria-expanded={showEarlier} onClick={() => setShowEarlier(!showEarlier)}>
                    <ChevronDown className={cn("transition-transform", showEarlier && "rotate-180")} />
                    {showEarlier ? "Hide earlier copies" : `Show ${earlier.length} earlier ${earlier.length === 1 ? "copy" : "copies"}`}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </Card>
    </PageGrid>
  );
}

// DeploymentRail: the Cloudflare-style side column of an app: where visitors
// reach it, where its code comes from and where it runs, and its settings.
function DeploymentRail({ d }: { d: Deployment }) {
  const host = d.url?.replace(/^https?:\/\//, "");
  const repo = d.source?.repo.replace("https://github.com/", "");
  const live = d.copies.filter(liveCopy);
  return (
    <>
      <RailCard title="Domain">
        {d.url ? (
          <span className="flex min-w-0 items-center gap-1 text-sm">
            <a href={d.url} target="_blank" rel="noreferrer" className="link flex min-w-0 items-center gap-1 font-medium">
              <span className="truncate">{host}</span>
              <ExternalLink className="size-3.5 shrink-0" aria-hidden />
            </a>
            <InlineCopy text={d.url} label="Copy address" />
          </span>
        ) : <p className="text-sm text-fg-3">None: only services get an address.</p>}
      </RailCard>
      <RailCard title="Source">
        <div className="flex flex-col gap-2 text-sm">
          {d.source ? (
            <>
              <a href={d.source.repo} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-2 font-medium text-fg hover:underline underline-offset-2">
                <GitHubMark className="size-4 shrink-0" />
                <span className="truncate">{repo}{d.source.folder && ` / ${d.source.folder}`}</span>
              </a>
              {d.build && (
                <span className="flex min-w-0 items-center gap-2 text-fg-3">
                  <GitCommitHorizontal className="size-4 shrink-0" aria-hidden />
                  <span className="truncate"><span className="font-mono text-[12px] text-fg-2">{d.build.commit.slice(0, 7)}</span>{d.source.branch && ` on ${d.source.branch}`}</span>
                </span>
              )}
            </>
          ) : (
            <span className="flex min-w-0 items-center gap-2">
              <Container className="size-4 shrink-0 text-fg-3" aria-hidden />
              <span className="truncate font-mono text-[12.5px] text-fg">{d.image}</span>
            </span>
          )}
          <span className="flex items-center gap-2 text-fg-3">
            <span className="text-xs">Build</span>
            {d.digest ? <span className="font-mono text-[12px] text-fg-2" title={d.digest}>{build(d.digest)}</span> : d.build ? <StatusBadge s={d.build.status} /> : <span className="text-xs">image as pulled</span>}
          </span>
        </div>
      </RailCard>
      <RailCard title="Details">
        <RailList items={[
          ["Status", <StatusBadge key="s" s={d.status} />],
          ["Reliability", modeLabel(d)],
          ["Size", <span key="z"><span className="capitalize">{d.size || "custom"}</span><span className="font-normal text-fg-3"> · {cores(d.cpu_milli)} core · {mem(d.mem_mb)}</span></span>],
          ["Created", ago(d.created)],
          ...(d.owner ? [["Owner", d.owner] as [string, string]] : []),
        ]} />
      </RailCard>
      <RailCard title="Running on">
        {live.length ? (
          <span className="flex flex-wrap gap-1">
            {live.map((c) => (
              <Tag key={c.id} className="gap-1.5">
                <span className={cn("size-1.5 rounded-full", c.role === "primary" ? "bg-ok" : "bg-info")} aria-hidden />
                {c.machine}
                <span className="text-fg-3">{c.role}</span>
              </Tag>
            ))}
          </span>
        ) : <p className="text-sm text-fg-3">No machine yet.</p>}
      </RailCard>
    </>
  );
}

const windows: [string, string][] = [["30", "30 min"], ["360", "6 h"], ["1440", "24 h"], ["10080", "7 d"]];

// ms: an answer's time as people read it.
const ms = (v: number) => (v < 1000 ? `${Math.round(v)} ms` : `${(v / 1000).toFixed(1)} s`);

// copyLabel tells a copy apart: where it runs, and what it is or was.
const copyLabel = (c: { machine: string; role: string; state: string }) =>
  liveCopy(c) ? `${c.machine || "No machine"} · ${c.role}` : `${c.machine || "No machine"} · was ${c.role} · ${c.state}`;

function Metrics({ d }: { d: Deployment }) {
  const [minutes, setMinutes] = useState("30");
  const [copy, setCopy] = useState("all");
  const started = [...d.copies.filter((c) => c.started)].sort((a, b) => +liveCopy(b) - +liveCopy(a));
  const one = copy !== "all" && started.some((c) => c.id === copy) ? copy : "all";
  const m = usePoll(
    () => api<{ usage: Point[]; traffic?: TrafficPoint[]; cpu_milli: number; mem_mb: number }>(
      `/api/v1/deployments/${d.name}/metrics?minutes=${minutes}${one !== "all" ? `&instance=${one}` : ""}`),
    10000, [minutes, one]);
  const pts = m.data?.usage ?? [];
  const tr = m.data?.traffic ?? [];
  const win = +minutes * 60000;
  const sizeLine = (v: number): [number, number][] => [[Date.now() - win, v], [Date.now(), v]];
  // Each traffic point is a step's rate a minute; the step is the gap between points.
  const stepMin = tr.length > 1 ? (tr[1].t - tr[0].t) / 60000 : 0;
  const total = tr.reduce((a, p) => a + p.requests * stepMin, 0);
  const failed = tr.reduce((a, p) => a + p.errors * stepMin, 0);
  const timed = tr.filter((p) => p.ms_avg != null);
  const weight = timed.reduce((a, p) => a + p.requests, 0);
  const avg = weight ? timed.reduce((a, p) => a + (p.ms_avg ?? 0) * p.requests, 0) / weight : 0;
  const busy = m.busy && !!m.data;
  const rate = (v: number) => (v >= 100 ? `${Math.round(v)}` : `${Math.round(v * 10) / 10}`);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Time window" value={minutes} onChange={setMinutes} options={windows} />
        {started.length > 1 && (
          <Select label="Which copy" value={one} onChange={setCopy} className="w-auto min-w-56"
            options={[{ value: "all", label: "All copies together" }, ...started.map((c) => ({ value: c.id, label: copyLabel(c) }))]} />
        )}
      </div>
      {m.error && <Notice tone="warn" title="Metrics are unavailable">{m.error}</Notice>}
      {m.data && (total > 0 ? (
        <>
          <Stats>
            <Stat label="Requests" value={Math.round(total).toLocaleString()} hint={`in the last ${windows.find(([k]) => k === minutes)?.[1]}`} />
            <Stat label="Failed" value={Math.round(failed).toLocaleString()} hint={`${Math.round((failed / total) * 1000) / 10}% of requests: 5xx, or no answer`} />
            <Stat label="Average answer" value={avg ? ms(avg) : "—"} hint="time to the first line, on its machine" />
          </Stats>
          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader title="Requests" description="A minute: all of them, and those that failed" />
              <CardBody>
                <LineChart label="Requests a minute" window={win} refetching={busy} format={rate} series={[
                  { label: "All", color: "var(--accent)", fill: true, pts: tr.map((p) => [p.t, p.requests]) },
                  { label: "Failed (5xx, or no answer)", color: "var(--bad)", pts: tr.map((p) => [p.t, p.errors]) },
                  { label: "Not found and other 4xx", color: "var(--warn)", pts: tr.map((p) => [p.t, p.client_errors]) },
                ]} />
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Time to answer" description="From a request reaching the app's machine to the first line of its answer" />
              <CardBody>
                <LineChart label="Time to answer in milliseconds" unit=" ms" window={win} refetching={busy} format={(v) => `${Math.round(v)}`} series={[
                  { label: "Average", color: "var(--accent)", fill: true, pts: timed.map((p) => [p.t, p.ms_avg ?? 0]) },
                  ...(tr.some((p) => p.ms_p95 != null)
                    ? [{ label: "95 in 100 within", color: "var(--chart-muted)", pts: tr.filter((p) => p.ms_p95 != null).map((p) => [p.t, p.ms_p95 ?? 0] as [number, number]) }]
                    : []),
                ]} />
              </CardBody>
            </Card>
          </div>
        </>
      ) : (
        <Card>
          <EmptyState title="No web requests in this window" description="Requests show here once visitors open the app's address. Apps that don't speak HTTP, such as a database or a message queue, have no request numbers, and nor do machines on an agent from before 22 November 2026." />
        </Card>
      ))}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="CPU" description="Cores in use" />
          <CardBody>
            <LineChart label="CPU in cores" window={win} refetching={busy} series={[
              { label: "Used", color: "var(--accent)", fill: true, pts: pts.map((p) => [p.t, p.cpu_milli / 1000]) },
              { label: "Limit a copy", color: "var(--chart-muted)", dashed: true, pts: sizeLine(d.cpu_milli / 1000) },
            ]} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Memory" description="Megabytes in use" />
          <CardBody>
            <LineChart label="Memory in MB" unit=" MB" window={win} refetching={busy} series={[
              { label: "Used", color: "var(--accent)", fill: true, pts: pts.map((p) => [p.t, p.mem_mb]) },
              { label: "Limit a copy", color: "var(--chart-muted)", dashed: true, pts: sizeLine(d.mem_mb) },
            ]} />
          </CardBody>
        </Card>
      </div>
    </>
  );
}

interface LogBlock { instance: string; role: string; machine: string; state: string; logs: string; updated: number }
interface LogLine { at: number; instance: string; machine: string; text: string }

// saveText hands the viewer a text file.
function saveText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const fileStamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");

function Logs({ d }: { d: Deployment }) {
  const [view, setView] = useState<"live" | "history">("live");
  return (
    <>
      <Segmented label="Logs view" value={view} onChange={setView} options={[["live", "Live"], ["history", "History"]]} className="self-start" />
      {view === "live" ? <LiveLogs name={d.name} /> : <LogHistory name={d.name} copies={d.copies} />}
    </>
  );
}

function LiveLogs({ name }: { name: string }) {
  // follow=1: while this view is open, the agents send new lines every few seconds.
  const logs = usePoll(() => api<LogBlock[]>(`/api/v1/deployments/${name}/logs?follow=1`), 2500, [name]);
  const [pick, setPick] = useState("running");
  const [find, setFind] = useState("");
  const blocks = logs.data ?? [];
  const running = blocks.filter(liveCopy);
  const earlier = blocks.length - running.length;
  const chosen = pick !== "running" && blocks.some((b) => b.instance === pick) ? pick : "running";
  const shown = chosen === "running" ? running : blocks.filter((b) => b.instance === chosen);
  const needle = find.trim().toLowerCase();
  const save = () => saveText(`${name}-logs-${fileStamp()}.txt`,
    shown.map((b) => `== ${b.machine}, copy ${b.instance} (${b.role}, ${b.state}) ==\n${keep(b.logs, needle)}`).join("\n\n"));
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        {blocks.length > 1 && (
          <Select label="Which copy" value={chosen} onChange={setPick} className="w-auto min-w-56" options={[
            { value: "running", label: running.length === 1 ? "The running copy" : `Running copies (${running.length})` },
            ...blocks.map((b) => ({ value: b.instance, label: copyLabel(b) })),
          ]} />
        )}
        <Input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Show lines containing…" aria-label="Show lines containing" className="min-w-0 flex-1 basis-48 sm:max-w-xs" />
        <Button variant="secondary" onClick={save} disabled={!shown.length}><Download />Download</Button>
      </div>
      <div className="flex items-center gap-2 text-sm text-fg-3">
        <span className="relative flex size-2" aria-hidden>
          <span className="absolute inset-0 animate-ping rounded-full bg-ok opacity-60 motion-reduce:hidden" />
          <span className="relative size-2 rounded-full bg-ok" />
        </span>
        Live while this view is open: each copy's latest lines, new ones every few seconds.
        {chosen === "running" && earlier > 0 && ` ${earlier} earlier ${earlier === 1 ? "copy's" : "copies'"} last lines are in the list above.`}
      </div>
      {logs.loading && <Skeleton className="h-64 w-full rounded-xl" />}
      {shown.map((l) => <LogView key={l.instance} l={l} find={needle} />)}
      {logs.data && !shown.length && (
        <Card><EmptyState title={blocks.length ? "No copy is running" : "No logs yet"} description={blocks.length ? "Pick an earlier copy above to see its last lines." : "Lines appear here as soon as a copy writes to its output."} /></Card>
      )}
    </>
  );
}

// keep: the lines that contain the text (already lower case), or all of them.
const keep = (text: string, needle: string) =>
  needle ? text.split("\n").filter((l) => l.toLowerCase().includes(needle)).join("\n") : text;

// LogView follows new lines while you are at the bottom, and stays put when
// you scroll up to read.
function LogView({ l, find = "" }: { l: LogBlock; find?: string }) {
  const ref = useRef<HTMLPreElement>(null);
  const stick = useRef(true);
  const text = keep(l.logs, find);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [text]);
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
        <span className="text-sm font-medium">{l.machine}</span>
        {l.role && <StatusBadge s={l.role} />}
        <StatusBadge s={l.state} />
        <span className="ml-auto font-mono text-[11.5px] text-fg-3">{l.instance}</span>
      </div>
      <pre
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
        }}
        className="max-h-[440px] min-h-24 overflow-auto whitespace-pre-wrap break-words bg-surface-2/50 px-4 py-3 font-mono text-[12px] leading-5 text-fg-2"
        tabIndex={0}
        aria-label={`Logs from ${l.machine}`}
      >
        {text || <span className="text-fg-4">{find ? "No lines match." : "No output yet."}</span>}
      </pre>
    </Card>
  );
}

// took: how long a build ran, in plain words.
const took = (b: Build) => {
  if (!b.started) return "—";
  const s = Math.round(((b.finished || Date.now()) - b.started) / 1000);
  return s < 90 ? `${s} s` : `${Math.round(s / 60)} min`;
};

// Builds: an app built from source's builds, newest first. Any finished one
// can be deployed again (the same rollout as a new build).
function Builds({ d }: { d: Deployment }) {
  const list = usePoll(() => api<Build[]>(`/api/v1/deployments/${d.name}/builds`), 4000, [d.name]);
  const [open, setOpen] = useState("");
  const [busy, setBusy] = useState("");
  const bs = list.data ?? [];
  const shown = open || bs[0]?.id;
  const src = d.source!;
  const deployBuild = async (b: Build) => {
    setBusy(b.id);
    try {
      const r = await api<RedeployResult>(`/api/v1/deployments/${d.name}/builds/${b.id}/deploy`, { method: "POST" });
      if (r.updated) toast.success(`${d.name} is moving to build ${b.id}`, { description: "Each new copy serves before an old one stops, at the same address." });
      else toast(`${d.name} already runs build ${b.id}`);
      list.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy("");
  };
  return (
    <>
      <Card>
        <CardHeader title="Builds" description={<>From <a href={src.repo} target="_blank" rel="noreferrer" className="link">{src.repo.replace("https://github.com/", "")}</a>{src.branch ? `, branch ${src.branch}` : ", its default branch"}. Redeploy builds the newest commit.</>} />
        <div className="mt-4">
          {list.loading ? <TableSkeleton /> : !bs.length ? (
            <EmptyState title="No builds yet" className="py-10" />
          ) : (
            <Table>
              <thead><tr><Th>Build</Th><Th>Commit</Th><Th>Status</Th><Th className="hidden md:table-cell">Started</Th><Th className="hidden md:table-cell">Took</Th><Th className="hidden lg:table-cell">Image</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
              <tbody>
                {bs.map((b) => (
                  <Tr key={b.id} className={cn(b.id === shown && "bg-surface-2/60")}>
                    <Td className="font-mono text-[12px] text-fg-2">{b.id}</Td>
                    <Td><a href={`${src.repo}/commit/${b.commit}`} target="_blank" rel="noreferrer" className="link font-mono text-[12px]">{b.commit.slice(0, 7)}</a></Td>
                    <Td>
                      <div className="flex flex-col items-start gap-1">
                        <span className="flex items-center gap-1.5"><StatusBadge s={b.status} />{b.current && <Tag>running</Tag>}</span>
                        {b.error && <span className="max-w-80 text-xs text-bad-fg">{b.error}</span>}
                      </div>
                    </Td>
                    <Td className="hidden whitespace-nowrap text-fg-3 md:table-cell">{b.started ? ago(b.started) : "—"}</Td>
                    <Td className="hidden whitespace-nowrap text-fg-3 tnum md:table-cell">{took(b)}</Td>
                    <Td className="hidden whitespace-nowrap text-fg-3 tnum lg:table-cell">{b.size_mb ? `${b.size_mb} MB` : "—"}</Td>
                    <Td>
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => setOpen(b.id)} aria-pressed={b.id === shown}>Log</Button>
                        {b.status === "done" && !b.current && (
                          <Button variant="secondary" size="sm" loading={busy === b.id} onClick={() => deployBuild(b)}>Deploy</Button>
                        )}
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>
      </Card>
      {shown && <BuildLog name={d.name} id={shown} />}
    </>
  );
}

// BuildLog is one build's latest lines, followed while it runs.
function BuildLog({ name, id }: { name: string; id: string }) {
  const b = usePoll(() => api<Build>(`/api/v1/deployments/${name}/builds/${id}`), 2500, [name, id]);
  if (!b.data) return b.loading ? <Skeleton className="h-48 w-full rounded-xl" /> : null;
  const state = b.data.status;
  return <LogView l={{ instance: b.data.commit.slice(0, 7), role: "", machine: `Build ${id}`, state, updated: 0,
    logs: b.data.logs || (state === "queued" ? "Waiting for a builder…" : "") }} />;
}

const logWindows: [string, string][] = [["15", "15 min"], ["60", "1 h"], ["360", "6 h"], ["1440", "24 h"], ["10080", "7 d"]];

// clock: a line's time to the second, with the day when the window is a day or more.
const clock = (ms: number, withDay: boolean) =>
  new Date(ms).toLocaleString([], { ...(withDay ? { month: "short", day: "numeric" } : {}), hour: "2-digit", minute: "2-digit", second: "2-digit" });

// LogHistory searches every line the app's copies wrote (kept 7 days on the
// server): the newest in the window, oldest first.
function LogHistory({ name, copies: all }: { name: string; copies: Deployment["copies"] }) {
  const [minutes, setMinutes] = useState("60");
  const [draft, setDraft] = useState("");
  const [q, setQ] = useState("");
  const [copy, setCopy] = useState("all");
  const h = usePoll(
    () => api<{ lines: LogLine[]; limit: number }>(
      `/api/v1/deployments/${name}/logs/history?minutes=${minutes}&q=${encodeURIComponent(q)}${copy !== "all" ? `&instance=${copy}` : ""}`),
    30000,
    [name, minutes, q, copy],
  );
  const lines = h.data?.lines ?? [];
  const full = !!h.data && lines.length === h.data.limit;
  const copies = new Set(lines.map((l) => l.instance)).size;
  const find = (e: FormEvent) => {
    e.preventDefault();
    setQ(draft.trim());
  };
  const save = () => saveText(`${name}-history-${fileStamp()}.txt`,
    lines.map((l) => `${new Date(l.at).toISOString()} ${l.machine} ${l.instance} ${l.text}`).join("\n"));
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="Time window" value={minutes} onChange={setMinutes} options={logWindows} />
        {all.length > 1 && (
          <Select label="Which copy" value={copy} onChange={setCopy} className="w-auto min-w-56"
            options={[{ value: "all", label: "All copies" }, ...all.map((c) => ({ value: c.id, label: copyLabel(c) }))]} />
        )}
        <form onSubmit={find} role="search" className="flex min-w-0 flex-1 basis-64 items-center gap-2 sm:max-w-md">
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Find text in the lines" aria-label="Find text in the lines" maxLength={200} className="min-w-0 flex-1" />
          <Button type="submit" variant="secondary"><Search />Find</Button>
        </form>
        <Button variant="secondary" onClick={save} disabled={!lines.length}><Download />Download</Button>
      </div>
      {h.error &&
        (h.error.includes("no log history") ? (
          <Notice title="No log history on this server">It keeps only each copy's latest lines: see Live.</Notice>
        ) : (
          <Notice tone="warn" title="The log history is unavailable" onRetry={h.reload}>{h.error}</Notice>
        ))}
      {h.loading && <Skeleton className="h-64 w-full rounded-xl" />}
      {h.data &&
        (lines.length ? (
          <Card className="overflow-hidden">
            <div className="border-b border-border px-4 py-2.5 text-sm text-fg-3">
              {full ? `The newest ${lines.length} lines` : `${lines.length} ${lines.length === 1 ? "line" : "lines"}`}
              {q && <> containing “{q}”</>} from {copies} {copies === 1 ? "copy" : "copies"}
              {full && ". Narrow the window or search to see others."}
            </div>
            <div role="log" tabIndex={0} aria-label="Log history" className="max-h-[560px] overflow-auto bg-surface-2/50 py-2 font-mono text-[12px] leading-5">
              {lines.map((l, i) => (
                <div key={i} className="grid grid-cols-[auto_1fr] gap-x-3 px-4 hover:bg-surface-2 sm:grid-cols-[auto_8rem_1fr]">
                  <time className="whitespace-nowrap text-fg-3 tabular-nums" dateTime={new Date(l.at).toISOString()} title={when(l.at)}>
                    {clock(l.at, +minutes >= 1440)}
                  </time>
                  <span className="hidden truncate text-fg-3 sm:block" title={`${l.machine}, copy ${l.instance}`}>{l.machine}</span>
                  <span className="min-w-0 whitespace-pre-wrap break-words text-fg-2">{l.text}</span>
                </div>
              ))}
            </div>
          </Card>
        ) : (
          <Card>
            <EmptyState
              title={q ? "No lines match" : "No lines in this window"}
              description={q ? `Nothing containing “${q}” in this window. Try a longer one.` : "Lines show up here a few seconds after a copy writes them."}
            />
          </Card>
        ))}
    </>
  );
}

export function FailoverTable({ fos }: { fos: Failover[] }) {
  if (!fos.length)
    return (
      <Card>
        <EmptyState icon={<Repeat />} title="No failovers" description="Every copy that served kept serving." />
      </Card>
    );
  return (
    <Card>
      <Table>
        <thead><tr><Th>App</Th><Th>From → to</Th><Th>How</Th><Th>Why</Th><Th>When</Th><Th num>Back in</Th></tr></thead>
        <tbody>
          {fos.map((f, i) => (
            <Tr key={i}>
              <Td className="font-medium">{f.app}{f.app_state === "removed" && <Tag className="ml-2">Deleted</Tag>}</Td>
              <Td className="whitespace-nowrap">
                <span className="inline-flex items-center gap-1.5">
                  {f.from_machine}
                  <ArrowRight className="size-3.5 text-fg-4" aria-label="to" />
                  {f.to_machine || <span className="text-fg-4">—</span>}
                </span>
              </Td>
              <Td className="text-fg-2">{f.how || "Waiting for room"}</Td>
              <Td className="max-w-72 text-fg-2">{f.reason}</Td>
              <Td className="whitespace-nowrap text-fg-3" title={when(f.detected_at)}>{ago(f.detected_at)}</Td>
              <Td num>
                {f.seconds != null && f.serving_at ? secs(f.seconds)
                  : f.app_state === "failed" ? <span className="text-fg-3">Never: the app failed</span>
                  : f.app_state === "removed" ? <span className="text-fg-3">Never: deleted</span>
                  : f.app_state === "expired" ? <span className="text-fg-3">Never: its lease ended</span>
                  : <StatusBadge s="waiting" label="Not yet" />}
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

// RedeployButton asks the registry again what the image's tag points to: a new
// build replaces the copies one at a time, at the same address.
function RedeployButton({ d }: { d: Deployment }) {
  const [busy, setBusy] = useState(false);
  const redeploy = async () => {
    setBusy(true);
    try {
      const r = await api<RedeployResult>(`/api/v1/deployments/${d.name}/redeploy`, { method: "POST" });
      if (r.build)
        toast.success(`Building ${d.name} from the newest commit`, {
          description: "When the build is done its copies are replaced one at a time, at the same address. If it fails, the app keeps the build it runs.",
        });
      else if (r.updated && r.rolling)
        toast.success(`Updating ${d.name} to build ${build(r.digest)}`, {
          description: "Each new copy serves before an old one stops, at the same address. If the new build fails, the app stays on the old one.",
        });
      else if (r.updated) toast.success(`${d.name} starts on build ${build(r.digest)}`);
      else if (r.rolling) toast(`${d.name} is already updating to build ${build(r.digest)}`);
      else toast(`${d.name} already runs the newest build of ${d.image}`);
      r.warnings?.forEach((w) => toast.warning("Check the port", { description: w, duration: 20000 }));
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <Tooltip content={d.source ? "Build the branch's newest commit and switch to it at the same address" : "Check the image again: if its tag points to a new build, switch to it at the same address"}>
      <Button variant="secondary" onClick={redeploy} loading={busy}><RefreshCw />Redeploy</Button>
    </Tooltip>
  );
}

// ConfigEditor changes a running app's variables and secrets. New copies start
// with the new values, and the old ones stop once the new ones serve.
function ConfigEditor({ d, onSaved }: { d: Deployment; onSaved: () => void }) {
  const { me } = useSession();
  const [env, setEnv] = useState<[string, string][]>(() => {
    const rows = Object.entries(d.env ?? {});
    return rows.length ? rows : [["", ""]];
  });
  const [show, setShow] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({}); // new values for secrets it has
  const [removed, setRemoved] = useState<string[]>([]);
  const [added, setAdded] = useState<SecretRow[]>([]);
  const [rebuild, setRebuild] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const existing = d.secrets ?? [];
  const kept = existing.filter((x) => !removed.includes(x.name));
  const before = d.env ?? {};
  const envObj = Object.fromEntries(env.filter(([k]) => k.trim()).map(([k, v]) => [k.trim(), v]));
  const changed = [...new Set([...Object.keys(envObj), ...Object.keys(before)])].filter((k) => envObj[k] !== before[k]);
  const dirty = changed.length > 0 || added.length > 0 || removed.length > 0 || Object.values(values).some(Boolean);
  const building = d.build?.status === "queued" || d.build?.status === "building";
  const locked = !!d.rollout || building;
  const builtIn = changed.filter((k) => publicName.test(k));
  const needsBuild = !!d.source && (builtIn.length > 0 || rebuild || !d.digest);
  const pasteEnv = (i: number, text: string) => {
    const parsed = parseEnv(text);
    if (!parsed.length) return false;
    const next = [...env.slice(0, i), ...parsed, ...env.slice(i + 1)].filter(([k, v]) => k || v);
    setEnv(next.length ? next : [["", ""]]);
    return true;
  };
  const save = async () => {
    const bad = env.find(([k]) => k.trim() && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(k.trim()));
    const problem = bad ? `"${bad[0]}" is not a valid variable name.` : secretProblem(added, [...Object.keys(envObj), ...kept.map((x) => x.name)]);
    setErr(problem);
    if (problem) return;
    setBusy(true);
    try {
      const r = await api<{ changed: boolean; rolling: boolean; build?: string }>(`/api/v1/deployments/${d.name}/config`, {
        method: "PUT",
        body: {
          env: envObj,
          secrets: [
            ...kept.map((x) => ({ name: x.name, value: values[x.name] ?? "", host: x.host, url_env: x.url_env, url_path: x.url_path })),
            ...secretBody(added),
          ],
          rebuild,
        },
      });
      toast.success(!r.changed ? "Nothing to change" : r.build ? "Building the app with the new values" : r.rolling ? "Applying the new values" : "Saved");
      setValues({});
      setRemoved([]);
      setAdded([]);
      setRebuild(false);
      onSaved(); // so the page shows the change under way at once
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  const toOrg = !!d.org_id;
  return (
    <Card>
      <CardHeader title="Variables and secrets" description="Change them while the app runs. Paste a .env file into a name to fill several at once." />
      <CardBody className="flex flex-col gap-6 pt-4">
        {locked && <Notice>{d.rollout ? "A change is being applied." : "A build is running."} You can make another change when it finishes.</Notice>}
        <fieldset disabled={locked} className="flex flex-col gap-2">
          {env.map(([k, v], i) => (
            <div className="flex items-center gap-2" key={i}>
              <Input aria-label={`Variable ${i + 1} name`} placeholder="NAME" className="flex-[2] font-mono text-[13px]" value={k} spellCheck={false} autoComplete="off"
                onPaste={(e) => pasteEnv(i, e.clipboardData.getData("text")) && e.preventDefault()}
                onChange={(e) => setEnv(env.map((x, j) => (j === i ? [e.target.value, x[1]] : x)))} />
              <Input aria-label={`Variable ${i + 1} value`} type={show ? "text" : "password"} placeholder="value" className="flex-[3] font-mono text-[13px]" value={v} spellCheck={false} autoComplete="off"
                onChange={(e) => setEnv(env.map((x, j) => (j === i ? [x[0], e.target.value] : x)))} />
              <Button variant="ghost" size="icon" onClick={() => setEnv(env.length > 1 ? env.filter((_, j) => j !== i) : [["", ""]])} aria-label={`Remove variable ${i + 1}`}>
                <X />
              </Button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEnv([...env, ["", ""]])}><Plus />Add variable</Button>
            <Button variant="ghost" size="sm" onClick={() => setShow(!show)}>{show ? <EyeOff /> : <Eye />}{show ? "Hide values" : "Show values"}</Button>
          </div>
        </fieldset>
        <fieldset disabled={locked} className="border-t border-border pt-6">
          <SecretsEditor rows={added} onChange={setAdded} toOrg={toOrg} cloudName={d.org_name ?? ""} egress={`${me?.public_url ?? ""}/egress`}>
            {existing.map((x) => {
              const gone = removed.includes(x.name);
              return (
                <div key={x.name} className="flex flex-col gap-2 rounded-lg border border-border bg-surface-2/50 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("font-mono text-[12.5px] text-fg", gone && "text-fg-3 line-through")}>{x.name}</span>
                    <Tag className={x.where === "visible" ? "border-warn/40 text-warn-fg" : undefined}>{secretWhere[x.where]}</Tag>
                    {x.host && <span className="font-mono text-[12px] text-fg-3">{x.host}</span>}
                    {x.where === "control-plane" && (
                      <span className="text-xs text-fg-3">{x.uses} {x.uses === 1 ? "call" : "calls"}{x.last_used ? ` · last ${ago(x.last_used)}` : ""}</span>
                    )}
                    <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setRemoved(gone ? removed.filter((n) => n !== x.name) : [...removed, x.name])}>
                      {gone ? "Keep it" : "Remove"}
                    </Button>
                  </div>
                  {!gone && (
                    <Input type="password" aria-label={`New value for ${x.name}`} placeholder="Leave empty to keep the current value" className="font-mono text-[13px]"
                      value={values[x.name] ?? ""} autoComplete="new-password" onChange={(e) => setValues({ ...values, [x.name]: e.target.value })} />
                  )}
                </div>
              );
            })}
          </SecretsEditor>
        </fieldset>
        {d.source && (
          <label className="flex items-start gap-3 text-sm text-fg-2">
            <Switch aria-label="Build the app again" className="mt-0.5" checked={rebuild} disabled={locked} onCheckedChange={setRebuild} />
            <span>Build the app again, from the commit it runs now. Turn this on if its build reads one of these values.</span>
          </label>
        )}
        {dirty && !locked && (
          <p className="text-sm text-fg-3">
            {needsBuild
              ? `${builtIn.length ? `${builtIn.join(", ")} ${builtIn.length === 1 ? "is" : "are"} built into the app, so it` : "The app"} is built again first, from the commit it runs now. Nothing changes unless the build succeeds.`
              : "New copies start with these values, and the old ones stop once the new ones serve. If a new copy fails, the app goes back to the old values."}
          </p>
        )}
        {err && <Notice tone="bad">{err}</Notice>}
      </CardBody>
      <CardFooter>
        <span />
        <Button onClick={save} loading={busy} disabled={!dirty || locked}>Save changes</Button>
      </CardFooter>
    </Card>
  );
}

function Settings({ d, onSaved }: { d: Deployment; onSaved: () => void }) {
  const nav = useNavigate();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    const ok = await confirm({
      title: `Delete ${d.name}?`,
      description: "Every copy stops, billing stops, and the address frees up for anyone to take. This cannot be undone.",
      confirmLabel: "Delete deployment",
      destructive: true,
      typeToConfirm: d.name,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api(`/api/v1/deployments/${d.name}`, { method: "DELETE" });
      toast.success(`${d.name} was deleted`);
      nav("/deploy");
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <>
      {/* New from the server (applied, or put back): start from what the app has now. */}
      <ConfigEditor key={JSON.stringify([d.env, d.secrets?.map((x) => x.name)])} d={d} onSaved={onSaved} />
      <Card>
        <CardHeader title="Configuration" />
        <CardBody>
          <Details
            items={[
              ["Image", <span className="font-mono text-[12.5px]">{d.image}</span>],
              [
                "Build",
                d.digest ? (
                  <span className="flex flex-wrap items-center gap-x-2">
                    <span className="flex items-center gap-0.5">
                      <span className="font-mono text-[12.5px]" title={d.digest}>{build(d.digest)}</span>
                      <InlineCopy text={d.digest} label="Copy digest" />
                    </span>
                    {d.digest_at ? <span className="text-fg-3">since {when(d.digest_at)}</span> : null}
                  </span>
                ) : <span className="text-fg-3">Not pinned: machines run the image's tag</span>,
              ],
              ["Port", d.port ?? "—"],
              ["Cloud", d.org_name || "Community cloud"],
              ["Created", when(d.created)],
            ]}
          />
        </CardBody>
      </Card>
      <Card className="border-bad/25">
        <CardHeader title="Delete this deployment" description="Stops every copy and frees the name. Billing stops at once." />
        <CardBody>
          <Button variant="danger-outline" onClick={remove} loading={busy}><Trash2 />Delete {d.name}</Button>
        </CardBody>
      </Card>
    </>
  );
}
