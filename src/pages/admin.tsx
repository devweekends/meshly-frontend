import { Banknote, Boxes, Building2, Check, ChevronDown, ChevronRight, Coins, Inbox, Layers, Plus, Receipt, Server, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { api, Capacity, CapacityStatus, CloudSummary, Deployment, Failover, LabsPage, Lease, Org, OrgDetail, Payment, SecurityRow, ServerKey, TrendPoint, UseCaseRequest, UserRow } from "../api";
import { MemoryBar, taking } from "../components/capacity";
import { LineChart, Series } from "../components/chart";
import { DotMeter, Figure } from "../components/dots";
import { Handover } from "../components/handover";
import { MemoryPanel } from "../components/memory-panel";
import { BrandFrame, PageHeader } from "../components/page";
import { Facts, OpenTd, OpenTh, RowName, SearchBox, SectionHeader, Toolbar } from "../components/section";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { Segmented } from "../components/ui/choice";
import { useConfirm } from "../components/ui/confirm";
import { CopyField } from "../components/ui/copy";
import { Dialog, Panel } from "../components/ui/dialog";
import { EmptyState, Notice, Skeleton, Spinner, TableSkeleton } from "../components/ui/feedback";
import { Field, Input } from "../components/ui/input";
import { Select } from "../components/ui/select";
import { StatusBadge, Tag, toneVar } from "../components/ui/status";
import { Switch } from "../components/ui/switch";
import { Cell2, Table, Td, Th, Tr } from "../components/ui/table";
import { ago, cores, credits, day, mem, secs, stamp, when } from "../format";
import { usePoll } from "../lib/poll";
import { cn } from "../lib/utils";
import { inOrg, orgRoleName, useSession } from "../session";
// The payments' methodName is renamed: methodName here names sign-in methods.
import { methodName as payMethodName, paymentStateName } from "./credits";
import { FailoverTable, liveCopy, RunningOn } from "./deploy";

const statuses: CapacityStatus[] = ["promised", "provisioned", "usable", "used", "offline"];
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Overview: what needs the admin first, then four figures, the machines
// themselves, and the clouds and moves behind them. The platform admin sees
// every cloud; an organization's admin sees theirs. A cloud with nothing in it
// yet gets the steps to get going instead of rows of zeros.
export function AdminOverview() {
  const { me, cloud } = useSession();
  const platform = !!me?.user.is_admin;
  const ov = usePoll(() => api<{ clouds: CloudSummary[]; failovers: number }>("/api/v1/admin/overview"), 4000);
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity"), 6000);
  const pays = usePoll(() => (platform ? api<Payment[]>("/api/v1/admin/payments?state=waiting") : Promise.resolve<Payment[]>([])), 30000, [platform]);
  const labs = usePoll(() => (platform ? api<LabsPage>("/api/v1/admin/labs") : Promise.resolve(undefined)), 30000, [platform]);
  const asks = usePoll(() => (platform ? api<UseCaseRequest[]>("/api/v1/admin/use-cases?state=new") : Promise.resolve<UseCaseRequest[]>([])), 30000, [platform]);
  const clouds = ov.data?.clouds ?? [];
  const sum = (f: (c: CloudSummary) => number) => clouds.reduce((a, c) => a + f(c), 0);
  const appsBy = (st: string) => sum((c) => c.deployments[st] ?? 0);
  const allApps = sum((c) => Object.values(c.deployments).reduce((x, n) => x + n, 0));
  const servers = sum((c) => c.machines);
  // Only the community pays, and a cloud with no lab machine, session or key doesn't use labs.
  const paying = cloud === "all" || cloud === "community";
  const usesLabs = !!labs.data && labs.data.machines.length + labs.data.sessions.length + labs.data.keys.length > 0;
  const members = sum((c) => c.members);
  const empty = !!ov.data && !platform && servers === 0;
  // The setup guide stays until its three steps are done, or it is hidden.
  const [setupHidden, setSetupHidden] = useState(() => localStorage.getItem("setupHidden") === "1");
  const setup = !!ov.data && !platform && !setupHidden && (servers === 0 || members <= 1 || allApps === 0);
  const links = platform
    ? { servers: "/admin/capacity", people: "/admin/users", apps: "/admin/deployments", moves: "/admin/failovers" }
    : { servers: "/org/servers", people: "/org/members", apps: "/org/deployments", moves: "/org/deployments" };
  return (
    <>
      <PageHeader
        title={platform ? "Overview" : `${me?.user.org_name} overview`}
        description={platform ? undefined : "Nobody pays inside an organization, and its servers run only its own people's apps."}
        actions={!platform && (
          <>
            <Button variant="secondary" asChild><Link to="/org/members"><UserPlus />Invite people</Link></Button>
            <Button asChild><Link to="/org/servers"><Plus />Add a server</Link></Button>
          </>
        )}
      />
      {ov.error && <Notice tone="bad" title="Could not load the overview" onRetry={ov.reload}>{ov.error}</Notice>}
      {setup && <GettingStarted servers={servers} apps={allApps} members={members} onHide={() => { localStorage.setItem("setupHidden", "1"); setSetupHidden(true); }} />}
      {!empty && !ov.error && (
        <>
          <NeedsYou
            loading={ov.loading || caps.loading || pays.loading || labs.loading || asks.loading}
            missing={[caps.error && "machines", pays.error && "payments", labs.error && "labs", asks.error && "use case requests"].filter(Boolean).join(", ")}
            items={toDo({ platform, links, waiting: ov.data?.failovers ?? 0, failed: appsBy("failed"), caps: caps.data ?? [], pays: paying ? pays.data ?? [] : [], labs: usesLabs ? labs.data ?? undefined : undefined, asks: asks.data ?? [] })}
          />
          <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-surface lg:grid-cols-4 [&>*]:border-border max-lg:[&>*:nth-child(n+3)]:border-t [&>*:nth-child(even)]:border-l lg:[&>*+*]:border-l">
            <Kpi to={links.servers} label={platform ? "Machines online" : "Servers online"} loading={ov.loading}
              value={sum((c) => (c.capacity.usable ?? 0) + (c.capacity.used ?? 0))} sub={`of ${servers}`} />
            <Kpi to={links.servers} label="Memory free" loading={ov.loading} value={mem(sum((c) => c.mem_free_mb))}
              sub={`of ${mem(sum((c) => (c.mem_mb.usable ?? 0) + (c.mem_mb.used ?? 0)))}`} />
            <Kpi to={links.apps} label="Apps serving" loading={ov.loading} value={appsBy("serving")} sub={`of ${allApps}`} />
            <Kpi to={links.people} label="People" loading={ov.loading} value={members}
              sub={!platform ? "members and consumers" : clouds.length > 1 ? `in ${clouds.length} clouds` : "in this cloud"} />
          </div>
          {caps.loading ? <Skeleton className="h-56 w-full rounded-lg" /> : <MemoryPanel to={links.servers} all={caps.data ?? []} kind={platform ? "machine" : "server"} />}
          <div className={cn("grid items-start gap-6", clouds.length > 1 && "xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")}>
            {clouds.length > 1 && <CloudsTable clouds={clouds} />}
            <LatestMoves to={links.moves} platform={platform} />
          </div>
          <Trends />
        </>
      )}
    </>
  );
}

interface ToDo { to: string; tone: "bad" | "warn"; title: ReactNode; detail: string }

// toDo: the things only an admin can put right, the broken ones first. A
// community laptop that is offline is not one of them: laptops come and go,
// and the figures below say how many are here. An organization's server is.
function toDo({ platform, links, waiting, failed, caps, pays, labs, asks }: {
  platform: boolean; links: { servers: string; apps: string; moves: string };
  waiting: number; failed: number; caps: Capacity[]; pays: Payment[]; labs?: LabsPage; asks: UseCaseRequest[];
}): ToDo[] {
  const names = (l: Capacity[]) => l.slice(0, 3).map((c) => c.machine_name || c.name).join(", ") + (l.length > 3 ? ` and ${l.length - 3} more` : "");
  const broken = caps.filter((c) => c.status === "provisioned" && c.runtime_error);
  const gone = platform ? [] : caps.filter((c) => c.status === "offline");
  const sent = pays.filter((p) => p.claimed).length;
  const kind = platform ? "machine" : "server";
  const out: ToDo[] = [];
  if (failed) out.push({ to: `${links.apps}?show=attention`, tone: "bad", title: failed === 1 ? "1 app failed" : `${failed} apps failed`, detail: "Stopped with an error, and not serving." });
  if (gone.length) out.push({ to: links.servers, tone: "bad", title: gone.length === 1 ? "1 server is offline" : `${gone.length} servers are offline`, detail: names(gone) });
  for (const x of labs?.checks ?? [])
    if (x.status === "bad" || x.status === "warn") out.push({ to: "/admin/labs?tab=health", tone: x.status, title: `Labs: ${x.title.toLowerCase()}`, detail: x.detail });
  if (waiting) out.push({ to: links.moves, tone: "warn", title: waiting === 1 ? "1 app is waiting for room" : `${waiting} apps are waiting for room`, detail: `Lost ${waiting === 1 ? "its machine" : "their machines"}, and no other has room yet.` });
  if (broken.length) out.push({ to: links.servers, tone: "warn", title: broken.length === 1 ? `1 ${kind} can't run apps` : `${broken.length} ${kind}s can't run apps`, detail: `${names(broken)}: the container runtime is not working.` });
  if (pays.length) out.push({ to: "/admin/payments", tone: "warn", title: pays.length === 1 ? "1 payment to confirm" : `${pays.length} payments to confirm`, detail: sent ? `${sent} ${sent === 1 ? "person says" : "people say"} the money is sent.` : "Nobody has said the money is sent yet." });
  if (asks.length) out.push({ to: "/admin/requests", tone: "warn", title: asks.length === 1 ? "1 use case request" : `${asks.length} use case requests`, detail: `From ${asks.slice(0, 2).map((x) => x.email).join(", ")}${asks.length > 2 ? ` and ${asks.length - 2} more` : ""}.` });
  return out.sort((a, b) => +(b.tone === "bad") - +(a.tone === "bad"));
}

// NeedsYou: the first thing on the overview: what to act on, each line a link
// to where. With nothing to do it is one quiet line.
function NeedsYou({ items, loading, missing }: { items: ToDo[]; loading: boolean; missing: string }) {
  if (loading) return <Skeleton className="h-14 w-full rounded-lg" />;
  return (
    <section aria-label="Needs you" className="rounded-lg border border-border bg-surface">
      {items.length > 0 && <h2 className="px-5 pb-1 pt-4 text-md font-medium">Needs you</h2>}
      {items.length > 0 ? (
        <ul className="divide-y divide-border">
          {items.map((x, i) => (
            <li key={i}>
              <Link to={x.to} className="group flex min-h-12 items-center gap-3 px-5 py-3 transition-colors duration-100 last:rounded-b-lg hover:bg-surface-2/60">
                <span className={cn("size-2 shrink-0 rounded-full", x.tone === "bad" ? "bg-bad" : "bg-warn")} aria-hidden />
                <span className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-0.5 sm:flex-row sm:items-baseline">
                  <span className="shrink-0 text-sm font-medium text-fg sm:w-60">{x.title}</span>
                  <span className="min-w-0 text-sm text-fg-3 sm:truncate">{x.detail}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-fg-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-3 px-5 py-4 text-sm text-fg-2"><span className="size-2 rounded-full bg-ok" aria-hidden />Nothing needs you right now.</p>
      )}
      {missing && <p className="border-t border-border px-5 py-3 text-sm text-fg-3">Could not check: {missing}.</p>}
    </section>
  );
}

// Kpi: one headline figure in a card that opens its page.
function Kpi({ to, label, value, sub, loading }: { to: string; label: string; value: ReactNode; sub: ReactNode; loading?: boolean }) {
  return (
    <Link to={to} className="flex min-w-0 flex-col gap-2 px-5 py-4 transition-colors duration-100 hover:bg-surface-2/60">
      <span className="text-sm text-fg-3">{label}</span>
      {loading ? <Skeleton className="h-8 w-20" /> : (
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <Figure className="text-[32px] leading-8 text-fg">{value}</Figure>
          <span className="text-sm text-fg-3">{sub}</span>
        </span>
      )}
    </Link>
  );
}

// LatestMoves: the last apps that had to change machine, and how long each was away.
function LatestMoves({ to, platform }: { to: string; platform: boolean }) {
  const fos = usePoll(() => api<Failover[]>("/api/v1/failovers"), 15000);
  const latest = (fos.data ?? []).slice(0, 4);
  return (
    <Card>
      <CardHeader title="Latest failovers" actions={platform && latest.length > 0 ? <Link to={to} className="link text-sm">See all</Link> : undefined} />
      {fos.loading ? <div className="p-5"><Skeleton className="h-32 w-full" /></div> : fos.error ? <p className="p-5 text-sm text-fg-3">Could not load them.</p> : !latest.length ? (
        <p className="p-5 text-sm text-fg-3">None so far. When a machine leaves, the app that moved shows here.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {latest.map((f, i) => (
            <li key={i} className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5">
              <span className="min-w-28 flex-1 truncate text-sm font-medium">{f.app}</span>
              <Handover from={f.from_machine} to={f.to_machine} time={f.serving_at && f.seconds != null ? secs(f.seconds) : undefined} />
              <span className="w-16 shrink-0 text-right text-xs text-fg-3" title={when(f.detected_at)}>{ago(f.detected_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// Trends: the last six hours, one question at a time.
function Trends() {
  const [show, setShow] = useState<"apps" | "memory">("apps");
  const tr = usePoll(() => api<{ mem_mb: Record<string, TrendPoint[]>; deployments: Record<string, TrendPoint[]> }>("/api/v1/admin/trends?minutes=360"), 60000);
  return (
    <Card>
      <CardHeader title={show === "apps" ? "Apps, last 6 hours" : "Memory shared, last 6 hours"}
        actions={<Segmented label="What to show" value={show} onChange={setShow} options={[["apps", "Apps"], ["memory", "Memory"]]} />} />
      <CardBody>
        {tr.error ? <p className="text-sm text-fg-3">Could not load it: {tr.error}</p>
          : show === "apps" ? <LineChart label="Apps by status" window={6 * 3600000} format={(v) => `${Math.round(v * 10) / 10}`} series={trend(tr.data?.deployments)} />
          : <LineChart label="Memory shared by status, in GB" unit=" GB" window={6 * 3600000} series={trend(tr.data?.mem_mb, 1 / 1024)} />}
      </CardBody>
    </Card>
  );
}

// GettingStarted: a new organization's three steps, each done right here
// (the commands and the invite links are on the card), ticked off as they
// happen. It stays until all three are done, or until its admin hides it.
function GettingStarted({ servers, apps, members, onHide }: { servers: number; apps: number; members: number; onHide: () => void }) {
  const { me } = useSession();
  const key = usePoll(() => api<ServerKey>("/api/v1/org/server-key"), 60000);
  const org = usePoll(() => api<OrgDetail>("/api/v1/org"), 60000);
  const steps = [
    { done: servers > 0, icon: <Server />, title: "Add your first server", sub: "Its CPU and memory become your private cloud." },
    { done: members > 1, icon: <UserPlus />, title: "Invite your team", sub: "People who bring servers, and people who only deploy." },
    { done: apps > 0, icon: <Boxes />, title: "Deploy an app", sub: "It gets a public address as soon as it starts." },
  ];
  const done = steps.filter((x) => x.done).length;
  const first = steps.findIndex((x) => !x.done);
  const [open, setOpen] = useState<number | null>(null);
  const shown = open ?? (first < 0 ? 0 : first);
  const body = [
    key.data ? (
      <div className="flex flex-col gap-3">
        <p>On a Linux server with Podman and systemd, as root:</p>
        {me?.downloads["meshly-linux-amd64"] && <CopyField prompt text={key.data.download} label="Copy install command" />}
        <CopyField prompt text={key.data.join_command} label="Copy join command" />
        {servers === 0 ? (
          <span className="flex items-center gap-2 text-fg-3" role="status"><Spinner />Waiting for your first server to join. This updates by itself.</span>
        ) : <span className="flex items-center gap-2 text-ok-fg"><Check className="size-4" />{servers === 1 ? "Your server joined." : `${servers} servers joined.`}</span>}
      </div>
    ) : key.error ? <Notice tone="bad" onRetry={key.reload}>{key.error}</Notice> : <Skeleton className="h-24 w-full" />,
    org.data ? (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5"><span className="font-medium text-fg">Members bring servers of their own</span><CopyField text={org.data.maintainer_url} label="Copy members' invite link" /></div>
        <div className="flex flex-col gap-1.5"><span className="font-medium text-fg">Consumers only deploy apps on your servers</span><CopyField text={org.data.invite_url} label="Copy consumers' invite link" /></div>
        <p className="text-fg-3">Anyone who signs up through a link joins {org.data.name}. Replace a link under <Link to="/org/members" className="link">Members</Link> if it gets out.</p>
      </div>
    ) : org.error ? <Notice tone="bad" onRetry={org.reload}>{org.error}</Notice> : <Skeleton className="h-24 w-full" />,
    <div className="flex flex-col gap-3">
      <p>Any container image or GitHub repository. Not sure what to try? Deploy a sample app in two clicks.</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild><Link to="/deploy/new"><Plus />New deployment</Link></Button>
        <Button variant="secondary" asChild><Link to="/deploy/new?starter=hello">Try a sample app</Link></Button>
      </div>
    </div>,
  ];
  return (
    <BrandFrame>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-6 py-5">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-medium">Set up your cloud</h2>
            <p className="text-sm text-fg-3">Three steps from an empty organization to your first app on your own servers.</p>
          </div>
          <div className="flex items-center gap-3 text-sm text-fg-3">
            <span className="tnum">{done} of {steps.length} done</span>
            <DotMeter value={done / steps.length} className="max-w-24" />
            <Button variant="ghost" size="sm" onClick={onHide}>Hide</Button>
          </div>
        </div>
        <ol className="divide-y divide-border">
          {steps.map((x, i) => {
            const isOpen = i === shown;
            return (
              <li key={x.title}>
                <button type="button" onClick={() => setOpen(isOpen ? -1 : i)} aria-expanded={isOpen}
                  className="flex w-full items-center gap-4 px-6 py-4 text-left hover:bg-surface-2/50">
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1 [&_svg]:size-4",
                    x.done ? "bg-accent text-white ring-accent" : i === first ? "bg-accent-soft text-accent-fg ring-accent/40" : "bg-surface-2 text-fg-2 ring-border")}>
                    {x.done ? <Check /> : i + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={cn("font-medium", x.done && "text-fg-3")}>{x.title}</span>
                    <span className="text-sm text-fg-3">{x.sub}</span>
                  </span>
                  <ChevronDown className={cn("size-4 text-fg-4 transition-transform", isOpen && "rotate-180")} aria-hidden />
                </button>
                {isOpen && <div className="px-6 pb-6 pl-[72px] text-sm text-fg-2">{body[i]}</div>}
              </li>
            );
          })}
        </ol>
      </Card>
    </BrandFrame>
  );
}

// CloudsTable: every cloud on one line, for the platform admin, the community
// on top and then the busiest: a card each stopped working once test
// organizations piled up (decision 0031). Clouds with no machine and no app
// are folded away. Opening one narrows the whole dashboard to it; the cloud
// switcher goes back to all of them.
function CloudsTable({ clouds }: { clouds: CloudSummary[] }) {
  const { switchCloud } = useSession();
  const [q, setQ] = useState("");
  const [showIdle, setShowIdle] = useState(false);
  const apps = (c: CloudSummary) => Object.values(c.deployments).reduce((a, n) => a + n, 0);
  const busy = (c: CloudSummary) => c.machines + apps(c);
  const label = (c: CloudSummary) => (c.cloud === "community" ? "Community cloud" : c.cloud);
  const community = (c: CloudSummary) => !c.org_id;
  const sorted = [...clouds].sort((a, b) =>
    +community(b) - +community(a) || busy(b) - busy(a) || b.members - a.members || label(a).localeCompare(label(b)));
  const needle = q.trim().toLowerCase();
  const matching = sorted.filter((c) => !needle || label(c).toLowerCase().includes(needle));
  const idle = matching.filter((c) => !community(c) && busy(c) === 0);
  const rows = showIdle || needle ? matching : matching.filter((c) => community(c) || busy(c) > 0);
  return (
    <Card>
      <CardHeader title="Clouds" actions={clouds.length > 8 ? <SearchBox value={q} onChange={setQ} label="Find a cloud" /> : undefined} />
      <div className="mt-3">
        {!rows.length ? (
          <EmptyState title="No cloud matches" description={`Nothing named like “${q.trim()}”.`} />
        ) : (
          <Table>
            <thead><tr><Th>Cloud</Th><Th num>Machines</Th><Th num>Serving</Th><Th num className="hidden @[440px]:table-cell">Memory free</Th><OpenTh /></tr></thead>
            <tbody>
              {rows.map((c) => {
                const open = () => switchCloud(c.org_id || "community");
                return (
                  <Tr key={c.org_id || "community"} onClick={open}>
                    <Td><RowName onOpen={open}>{label(c)}</RowName></Td>
                    <Td num>{c.machines}</Td>
                    <Td num>{c.deployments.serving ?? 0} <span className="text-fg-3">of {apps(c)}</span></Td>
                    <Td num className="hidden @[440px]:table-cell">{mem(c.mem_free_mb)}</Td>
                    <OpenTd />
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
        {!needle && idle.length > 0 && (
          <div className="border-t border-border px-3 py-1.5">
            <Button variant="ghost" size="sm" aria-expanded={showIdle} onClick={() => setShowIdle(!showIdle)}>
              <ChevronDown className={cn("transition-transform", showIdle && "rotate-180")} />
              {showIdle ? "Hide empty clouds" : `${idle.length} empty ${idle.length === 1 ? "cloud" : "clouds"}`}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}

// trend: one series per status, coloured by what the status means.
function trend(data: Record<string, TrendPoint[]> | undefined, scale = 1): Series[] {
  return Object.entries(data ?? {}).map(([k, pts]) => ({
    label: k ? sentence(k) : "All",
    color: k === "active" ? "var(--accent)" : toneVar(k),
    pts: pts.map((p) => [p.t, p.v * scale] as [number, number]),
  }));
}

// useLast: the last thing shown, so a panel keeps its text while it slides away.
function useLast<T>(now: T | undefined) {
  const last = useRef(now);
  if (now) last.current = now;
  return now ?? last.current;
}

const machineName = (c: Capacity) => c.machine_name || c.name;
const rank: Record<CapacityStatus, number> = { used: 0, usable: 0, provisioned: 1, promised: 2, offline: 3 };

// AdminCapacity: every machine: is it up, how much room it has, whose it is.
// The rest of what is known about one is in its panel.
export function AdminCapacity() {
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity"), 4000);
  const { cloud } = useSession();
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState("");
  const all = caps.data ?? [];
  const needle = q.trim().toLowerCase();
  const list = all
    .filter((c) => (filter === "all" || c.status === filter) && (!needle || `${machineName(c)} ${c.provider} ${c.org_name ?? ""}`.toLowerCase().includes(needle)))
    .sort((a, b) => rank[a.status] - rank[b.status]);
  const count = (s: string) => all.filter((c) => c.status === s).length;
  const filters = ["all", ...statuses.filter((s) => count(s) > 0 || s === filter)];
  return (
    <>
      <SectionHeader description="Every machine people share, and the room left on it." />
      {all.length > 0 && (
        <Toolbar>
          <div className="max-w-full overflow-x-auto">
            <Segmented label="Filter by status" value={filter} onChange={setFilter}
              options={filters.map((s) => [s, <>{sentence(s)} <span className="text-fg-4 tnum">{s === "all" ? all.length : count(s)}</span></>] as [string, JSX.Element])} />
          </div>
          <SearchBox value={q} onChange={setQ} label="Find a machine or owner" />
        </Toolbar>
      )}
      {caps.error && <Notice tone="bad" title="Could not load the machines" onRetry={caps.reload}>{caps.error}</Notice>}
      <Card>
        {caps.loading ? (
          <TableSkeleton rows={6} cols={4} />
        ) : !list.length ? (
          <EmptyState icon={<Server />} title={all.length ? "No machine matches" : "No machines yet"} description={all.length ? "Try another name or status." : "A machine appears here once someone shares one."} />
        ) : (
          <Table>
            <thead><tr><Th>Machine</Th><Th>Status</Th><Th className="hidden @[480px]:table-cell">Memory</Th><Th className="hidden @[620px]:table-cell">Owner</Th><OpenTh /></tr></thead>
            <tbody>
              {list.map((c) => {
                const open = () => setOpenId(c.id);
                return (
                  <Tr key={c.id} onClick={open}>
                    <Td><span className="flex items-center gap-2"><RowName onOpen={open}>{machineName(c)}</RowName>{c.role === "builder" && <Tag>Builder</Tag>}{c.role === "labs" && <Tag>Labs</Tag>}</span></Td>
                    <Td>
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <StatusBadge s={c.status} />
                        {c.status === "offline" && <span className="text-xs text-fg-3">{c.last_seen ? `since ${ago(c.last_seen)}` : ""}</span>}
                      </span>
                    </Td>
                    <Td className="hidden @[480px]:table-cell">{c.role === "builder" ? <span className="text-fg-3">Runs no apps</span> : taking(c) ? <MemoryBar free={c.free_mem_mb} total={c.alloc_mem_mb} className="max-w-48" /> : <span className="text-xs text-fg-3">{mem(c.alloc_mem_mb)}, not taking work</span>}</Td>
                    <Td className="hidden text-fg-2 @[620px]:table-cell">{c.provider || "Nobody"}{cloud === "all" && c.org_name && <span className="text-fg-3">, {c.org_name}</span>}</Td>
                    <OpenTd />
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
      <MachinePanel c={all.find((c) => c.id === openId)} onClose={() => setOpenId("")} onGone={caps.reload} />
    </>
  );
}

function MachinePanel({ c: shown, onClose, onGone }: { c?: Capacity; onClose: () => void; onGone: () => void }) {
  const c = useLast(shown);
  const confirm = useConfirm();
  const remove = async () => {
    if (!c?.machine_id) return;
    const ok = await confirm({ title: `Remove ${machineName(c)}?`, description: "It leaves the pool and its apps move elsewhere.", confirmLabel: "Remove machine", destructive: true });
    if (!ok) return;
    try {
      await api(`/api/v1/admin/machines/${c.machine_id}`, { method: "DELETE" });
      toast.success(`${machineName(c)} was removed`);
      onClose();
      onGone();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <Panel open={!!shown} onOpenChange={(o) => !o && onClose()} title={c && machineName(c)} description={c && `${c.provider || "Nobody"}, ${c.org_name || "Community cloud"}`}
      footer={c?.machine_id && c.status !== "offline" && <Button variant="secondary" onClick={remove}><Trash2 />Remove machine</Button>}>
      {c && (
        <>
          <div className="flex flex-col items-start gap-2">
            <StatusBadge s={c.status} />
            {c.detail && <p className="text-sm text-fg-2 first-letter:uppercase [overflow-wrap:anywhere]">{c.detail}</p>}
          </div>
          {taking(c) && c.role !== "builder" && <Facts title="Memory"><MemoryBar free={c.free_mem_mb} total={c.alloc_mem_mb} /></Facts>}
          <Facts title="Work" items={[
            ["Shares", `${cores(c.offer_cpu_milli || c.promised_cpu_milli)} cores, ${mem(c.alloc_mem_mb)}`],
            ["Apps running", c.apps],
            ...(c.sandbox_trusted ? [["Sandboxes", <Link to="/sandboxes" className="link">{c.sandbox_count ?? 0} here</Link>] as [string, ReactNode]] : []),
            ...(c.role === "builder" ? [["Builds images", <Link to="/admin/builders" className="link">See builders</Link>] as [string, ReactNode]] : []),
            ...(c.role === "labs" ? [["Lab sessions", <Link to="/admin/labs" className="link">{c.labs ?? 0} here</Link>] as [string, ReactNode]] : []),
            ["Credits earned", credits(c.earned)],
          ]} />
          <Facts title="The machine" items={[
            ["System", c.os || "Not known yet"],
            ["Last check-in", <span title={when(c.last_seen)}>{ago(c.last_seen)}</span>],
            ...(c.agent_version ? [["Agent", c.update_to ? `${c.agent_version}, ${c.update_to} is out` : c.agent_version] as [string, ReactNode]] : []),
            ["Id", <span className="font-mono text-xs">{c.machine_id || c.id}</span>],
          ]} />
        </>
      )}
    </Panel>
  );
}

// An app that needs someone: it stopped, or it can't start.
const attention = (d: Deployment) => d.status === "failed" || d.status === "waiting" || d.status === "retrying";

// AdminDeployments: every app: is it serving, whose it is and where it runs.
// Its size, image, reliability and copies are on its own page.
export function AdminDeployments() {
  const deps = usePoll(() => api<Deployment[]>("/api/v1/deployments?all=1"), 4000);
  const nav = useNavigate();
  const { me, cloud } = useSession();
  const [params] = useSearchParams();
  const [show, setShow] = useState<"all" | "attention">(params.get("show") === "attention" ? "attention" : "all");
  const [q, setQ] = useState("");
  const all = deps.data ?? [];
  const needle = q.trim().toLowerCase();
  const list = all
    .filter((d) => (show === "all" || attention(d)) && (!needle || `${d.name} ${d.owner} ${d.org_name ?? ""}`.toLowerCase().includes(needle)))
    .sort((a, b) => +attention(b) - +attention(a));
  const paid = !inOrg(me?.user); // nobody pays inside an organization
  const clouds = !!me?.user.is_admin && cloud === "all"; // one cloud: the column would repeat itself
  return (
    <>
      <SectionHeader description="Everyone's apps, the ones that need someone first." />
      {all.length > 0 && (
        <Toolbar>
          <Segmented label="Which apps" value={show} onChange={setShow}
            options={[["all", <>All <span className="text-fg-4 tnum">{all.length}</span></>], ["attention", <>Need attention <span className="text-fg-4 tnum">{all.filter(attention).length}</span></>]]} />
          <SearchBox value={q} onChange={setQ} label="Find an app or owner" />
        </Toolbar>
      )}
      {deps.error && <Notice tone="bad" title="Could not load the apps" onRetry={deps.reload}>{deps.error}</Notice>}
      <Card>
        {deps.loading ? <TableSkeleton rows={6} cols={4} /> : !list.length ? (
          <EmptyState icon={<Layers />} title={!all.length ? "No apps yet" : needle ? "No app matches" : "Every app is fine"}
            description={!all.length ? "Apps appear here as soon as anyone in this cloud deploys one." : needle ? "Try another name or owner." : "None has failed or waits for room."} />
        ) : (
          <Table>
            <thead><tr><Th>App</Th><Th>Status</Th><Th className="hidden @[560px]:table-cell">Running on</Th>{clouds && <Th className="hidden @[820px]:table-cell">Cloud</Th>}{paid && <Th num className="hidden @[700px]:table-cell">Credits</Th>}<OpenTh /></tr></thead>
            <tbody>
              {list.map((d) => {
                const open = () => nav(`/deploy/${d.name}`);
                return (
                  <Tr key={d.name} onClick={open}>
                    <Td><RowName onOpen={open} sub={d.owner}>{d.name}</RowName></Td>
                    <Td>
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge s={d.status} />
                        {attention(d) && d.detail && <span className="max-w-36 truncate text-xs text-fg-3 @[560px]:max-w-72" title={d.detail}>{d.detail}</span>}
                      </div>
                    </Td>
                    <Td className="hidden @[560px]:table-cell"><RunningOn copies={d.copies.filter(liveCopy)} /></Td>
                    {clouds && <Td className="hidden text-fg-2 @[820px]:table-cell">{d.org_name || "Community"}</Td>}
                    {paid && <Td num className="hidden @[700px]:table-cell">{d.org_name ? <span className="text-fg-4">-</span> : credits(d.credits)}</Td>}
                    <OpenTd />
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}

// AdminLeases: who used whose machine, for how long, and what it cost.
export function AdminLeases() {
  const leases = usePoll(() => api<Lease[]>("/api/v1/leases"), 10000);
  const [show, setShow] = useState<"all" | "open" | "ended">("all");
  const [q, setQ] = useState("");
  const all = leases.data ?? [];
  const needle = q.trim().toLowerCase();
  const list = all.filter((l) => (show === "all" || !l.end === (show === "open")) && (!needle || `${l.app} ${l.consumer} ${l.machine} ${l.provider} ${l.org ?? ""}`.toLowerCase().includes(needle)));
  return (
    <>
      <SectionHeader description="Who used whose machine, from when to when, and what it cost." />
      {all.length > 0 && (
        <Toolbar>
          <Segmented label="Which leases" value={show} onChange={setShow} options={[["all", "All"], ["open", "Running"], ["ended", "Ended"]]} />
          <SearchBox value={q} onChange={setQ} label="Find a lease" />
        </Toolbar>
      )}
      {leases.error && <Notice tone="bad" title="Could not load leases" onRetry={leases.reload}>{leases.error}</Notice>}
      <Card>
        {leases.loading ? (
          <TableSkeleton rows={6} cols={4} />
        ) : !list.length ? (
          <EmptyState icon={<Receipt />} title={all.length ? "No lease matches" : "No leases yet"} description={all.length ? "Try another name, or show all of them." : "A lease starts when an app's copy runs on a machine."} />
        ) : (
          <Table>
            <thead><tr><Th>App</Th><Th className="hidden @[560px]:table-cell">Machine</Th><Th className="hidden @[760px]:table-cell">Size</Th><Th>When</Th><Th num>Credits</Th></tr></thead>
            <tbody>
              {list.map((l) => (
                <Tr key={l.id}>
                  <Td><Cell2 top={<span className="inline-flex items-center gap-2">{l.app}{l.role === "standby" && <Tag>Standby</Tag>}</span>} sub={<><span className="hidden @[560px]:inline">{l.consumer}</span><span className="@[560px]:hidden">on {l.machine}</span></>} /></Td>
                  <Td className="hidden @[560px]:table-cell"><Cell2 top={<span className="font-normal">{l.machine}</span>} sub={l.provider} /></Td>
                  <Td className="hidden whitespace-nowrap text-fg-2 @[760px]:table-cell">{cores(l.cpu_milli)} core, {mem(l.mem_mb)}</Td>
                  <Td className="@[560px]:whitespace-nowrap">
                    <span className="flex flex-col gap-0.5"><span className="text-fg-2" title={when(l.start)}>{stamp(l.start)}</span><span className="text-xs text-fg-3">{l.end ? <span title={when(l.end)}>to {stamp(l.end)}</span> : "still running"}</span></span>
                  </Td>
                  <Td num>{l.org ? <span className="text-fg-4" title={`Nobody pays inside ${l.org}`}>-</span> : credits(l.credits)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}

export function AdminFailovers() {
  const fos = usePoll(() => api<Failover[]>("/api/v1/failovers"), 4000);
  const done = (fos.data ?? []).filter((f) => f.serving_at && f.seconds != null);
  const avg = done.length ? done.reduce((a, f) => a + (f.seconds ?? 0), 0) / done.length : 0;
  return (
    <>
      <SectionHeader description={done.length ? `Apps that lost their machine. On average they served again after ${secs(avg)}.` : "Apps that lost their machine, and how long until they served again."} />
      {fos.error && <Notice tone="bad" title="Could not load failovers" onRetry={fos.reload}>{fos.error}</Notice>}
      {fos.loading ? <Card><TableSkeleton rows={5} cols={5} /></Card> : <FailoverTable fos={fos.data ?? []} />}
    </>
  );
}

const roleOf = (u: UserRow) => (u.org_id ? orgRoleName(u) : sentence(u.role));

// AdminUsers: who is here, in which cloud, and when they last signed in. What
// can be changed about a person, and where they sign in from, is in their panel.
export function AdminUsers() {
  const users = usePoll(() => api<UserRow[]>("/api/v1/admin/users"), 15000);
  const { cloud } = useSession();
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState("");
  const all = users.data ?? [];
  const needle = q.trim().toLowerCase();
  const list = all.filter((u) => !needle || `${u.name} ${u.email} ${u.org_name ?? "community"}`.toLowerCase().includes(needle));
  return (
    <>
      <SectionHeader description="Open a person to change their role, give credits or see where they signed in." />
      {all.length > 0 && (
        <Toolbar>
          <SearchBox value={q} onChange={setQ} label="Find a person" />
          <span className="text-sm text-fg-3">{all.length} {all.length === 1 ? "person" : "people"}</span>
        </Toolbar>
      )}
      {users.error && <Notice tone="bad" title="Could not load people" onRetry={users.reload}>{users.error}</Notice>}
      <Card>
        {users.loading ? (
          <TableSkeleton rows={6} cols={4} />
        ) : !list.length ? (
          <EmptyState icon={<Users />} title={all.length ? "Nobody matches" : "Nobody here yet"} description={all.length ? "Try another name or email." : undefined} />
        ) : (
          <Table>
            <thead><tr><Th>Name</Th><Th className="hidden @[520px]:table-cell">Role</Th>{cloud === "all" && <Th className="hidden @[820px]:table-cell">Cloud</Th>}<Th num className="hidden @[680px]:table-cell">Credits</Th><Th num>Last sign-in</Th><OpenTh /></tr></thead>
            <tbody>
              {list.map((u) => {
                const open = () => setOpenId(u.id);
                return (
                  <Tr key={u.id} onClick={open}>
                    <Td><RowName onOpen={open} sub={u.email}>{u.name}{u.suspended_at ? <Tag className="ml-2">Suspended</Tag> : null}</RowName></Td>
                    <Td className="hidden text-fg-2 @[520px]:table-cell"><span className="flex items-center gap-2">{roleOf(u)}{u.is_admin && <Tag>Platform admin</Tag>}</span></Td>
                    {cloud === "all" && <Td className="hidden text-fg-2 @[820px]:table-cell">{u.org_name || "Community"}</Td>}
                    <Td num className="hidden @[680px]:table-cell">{u.org_id && !u.credits.balance ? <span className="text-fg-4">-</span> : credits(u.credits.balance)}</Td>
                    <Td num className="text-fg-3">{u.last_signin ? ago(u.last_signin) : "never"}</Td>
                    <OpenTd />
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
      <PersonPanel u={all.find((u) => u.id === openId)} onClose={() => setOpenId("")} onChanged={users.reload} />
    </>
  );
}

function PersonPanel({ u: shown, onClose, onChanged }: { u?: UserRow; onClose: () => void; onChanged: () => void }) {
  const u = useLast(shown);
  const { me } = useSession();
  const [log, setLog] = useState<LogScope | null>(null);
  const [giving, setGiving] = useState<UserRow | null>(null);
  const [suspending, setSuspending] = useState<UserRow | null>(null);
  const confirm = useConfirm();
  const restore = async () => {
    if (!(await confirm({
      title: `Restore ${u!.name}?`,
      description: "They can sign in again, and the apps and VPSs that suspending stopped start again. Sandboxes and job runs that ended stay ended.",
      confirmLabel: "Restore",
    }))) return;
    try {
      await api(`/api/v1/admin/users/${u!.id}/suspend`, { method: "DELETE" });
      toast.success(`${u!.name} is restored`);
    } catch (e) {
      toast.error((e as Error).message);
    }
    onChanged();
  };
  const set = async (body: Record<string, unknown>, done: string) => {
    try {
      await api("/api/v1/admin/users", { method: "PUT", body: { user_id: u!.id, ...body } });
      toast.success(done);
    } catch (e) {
      toast.error((e as Error).message);
    }
    onChanged();
  };
  return (
    <>
      <Panel open={!!shown} onOpenChange={(o) => !o && onClose()} title={u?.name} description={u?.email}>
        {u && (
          <>
            <Facts title="Access" items={[["Cloud", u.org_name || "Community cloud"], ...(u.org_id ? [["Role", roleOf(u)] as [string, ReactNode]] : [])]}>
              {!u.org_id && (
                <div className="flex items-center justify-between gap-6 text-sm">
                  <span className="text-fg-3">Role</span>
                  <Select size="sm" label={`${u.name}'s role`} value={u.role} className="w-36"
                    options={[{ value: "consumer", label: "Consumer" }, { value: "provider", label: "Provider" }]}
                    onChange={(v) => set({ role: v }, `${u.name} is now a ${v}`)} />
                </div>
              )}
              <div className="flex items-start justify-between gap-6 border-t border-border pt-4 text-sm">
                <span className="flex flex-col gap-0.5"><span className="text-fg">Platform admin</span><span className="text-fg-3">{u.id === me?.user.id ? "This is you: another admin can change it." : "Sees and changes everything here, Labs included."}</span></span>
                <Switch checked={u.is_admin} disabled={u.id === me?.user.id} aria-label={`${u.name} is a platform admin`}
                  onCheckedChange={(on) => set({ admin: on }, on ? `${u.name} is now a platform admin` : `${u.name} is no longer a platform admin`)} />
              </div>
            </Facts>
            <Facts title="Credits">
              <div className="flex items-center justify-between gap-4">
                <Figure className="text-[26px] leading-8 text-fg">{credits(u.credits.balance)}</Figure>
                <Button size="sm" variant="secondary" onClick={() => setGiving(u)}><Coins />Give or take</Button>
              </div>
            </Facts>
            <Facts title="Sign-ins" items={[
              ["Joined", <Seen at={day(u.created)} ip={u.signup_ip} onOpen={setLog} />],
              ["Last sign-in", u.last_signin ? <Seen at={ago(u.last_signin)} ip={u.last_ip} onOpen={setLog} /> : "Never"],
            ]}>
              <Button size="sm" variant="secondary" className="w-fit" onClick={() => setLog({ user: u })}><ShieldCheck />Security log</Button>
            </Facts>
            {u.suspended_at ? (
              <Facts title="Suspended" items={[["Since", stamp(u.suspended_at)], ["Why", u.suspended_why]]}>
                <Button size="sm" variant="secondary" className="w-fit" onClick={restore}>Restore</Button>
              </Facts>
            ) : !u.is_admin && (
              <Facts title="Suspend">
                <p className="text-sm text-fg-3">Signs them out and stops everything they run. Nothing is deleted, and you can undo it.</p>
                <Button size="sm" variant="secondary" className="w-fit" onClick={() => setSuspending(u)}>Suspend</Button>
              </Facts>
            )}
          </>
        )}
      </Panel>
      <SecurityLog scope={log} onScope={setLog} />
      <GiveCredits user={giving} onClose={() => setGiving(null)} onDone={onChanged} />
      <SuspendPerson user={suspending} onClose={() => setSuspending(null)} onDone={onChanged} />
    </>
  );
}

// Seen: when, and the address it was from, which opens everything done from it.
const Seen = ({ at, ip, onOpen }: { at: string; ip?: string; onOpen: (s: LogScope) => void }) => (
  <span className="flex flex-col items-end gap-0.5">{at}{ip && <span className="text-xs text-fg-3">from <IPLink ip={ip} onOpen={onOpen} /></span>}</span>
);

// GiveCredits: the admin gives a person credits, or takes some back with a
// negative amount, saying why; the person sees the reason in their history
// (decision 0052). A payment they made is a purchase, on the Payments page.
function GiveCredits({ user, onClose, onDone }: { user: UserRow | null; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const n = Number(amount);
  const close = () => { setAmount(""); setReason(""); setErr(""); onClose(); };
  const submit = async () => {
    setErr("");
    setBusy(true);
    try {
      await api(`/api/v1/admin/users/${user!.id}/credits`, { method: "POST", body: { credits: n, reason: reason.trim() } });
      toast.success(n > 0 ? `Gave ${user!.name} ${credits(n)} credits` : `Took ${credits(-n)} credits back from ${user!.name}`);
      onDone();
      close();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <Dialog
      open={!!user}
      onOpenChange={(o) => !o && close()}
      title={`Credits for ${user?.name ?? ""}`}
      description={`Balance now: ${credits(user?.credits.balance ?? 0)}. A negative number takes credits back.`}
      footer={
        <>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !n || !Number.isFinite(n) || !reason.trim()}>
            {busy && <Spinner />}{n < 0 ? "Take back" : "Give"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Credits" htmlFor="give-amount" hint="Up to 10,000,000 at once.">
          <Input id="give-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1000" autoFocus />
        </Field>
        <Field label="Why" htmlFor="give-reason" hint="They see this in their credit history." error={err}>
          <Input id="give-reason" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="Sorry about Tuesday's outage" />
        </Field>
      </div>
    </Dialog>
  );
}

// SuspendPerson: a platform admin stops someone (decision 0079), saying why.
function SuspendPerson({ user, onClose, onDone }: { user: UserRow | null; onClose: () => void; onDone: () => void }) {
  const shown = useLast(user ?? undefined);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const close = () => { setReason(""); setErr(""); onClose(); };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await api(`/api/v1/admin/users/${user!.id}/suspend`, { method: "POST", body: { reason: reason.trim() } });
      toast.success(`${user!.name} is suspended`);
      onDone();
      close();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <Dialog
      open={!!user}
      onOpenChange={(o) => !o && close()}
      title={`Suspend ${shown?.name ?? ""}?`}
      description="They are signed out everywhere and can't sign in. Their apps pause, their VPSs power off, and their job runs and running sandboxes end. Machines they share stay in the pool."
      footer={
        <>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button type="submit" form="suspend-form" variant="danger" loading={busy} disabled={!reason.trim()}>Suspend</Button>
        </>
      }
    >
      <form id="suspend-form" onSubmit={submit}>
        <Field label="Why" htmlFor="suspend-reason" hint="They see this when they try to sign in." error={err}>
          <Input id="suspend-reason" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="Sending spam from an app" autoFocus />
        </Field>
      </form>
    </Dialog>
  );
}

type PayAction = "confirm" | "cancel" | "refund";

// Shown once the table is wide enough for a column each.
const wide = "hidden @[720px]:table-cell";

// AdminRequests: what people asked for with the front page's form, the new ones
// first, each with the address to answer to.
export function AdminRequests() {
  const [show, setShow] = useState<"new" | "all">("new");
  const asks = usePoll(() => api<UseCaseRequest[]>(`/api/v1/admin/use-cases?state=${show}`), 15000, [show]);
  const confirm = useConfirm();
  const [busy, setBusy] = useState("");
  const list = asks.data ?? [];
  const change = async (x: UseCaseRequest, say: string, method: string, body?: unknown) => {
    setBusy(x.id);
    try {
      await api(`/api/v1/admin/use-cases/${x.id}`, { method, body });
      toast.success(say);
      asks.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy("");
  };
  const remove = async (x: UseCaseRequest) => {
    if (await confirm({ title: "Delete this request?", description: <>The request and {x.email} go for good.</>, confirmLabel: "Delete request", destructive: true })) await change(x, "Deleted", "DELETE");
  };
  return (
    <>
      <SectionHeader description="Use cases people asked for on the front page." />
      <Segmented label="Show" value={show} onChange={setShow} options={[["new", "New"], ["all", "All"]]} />
      {asks.error && <Notice tone="bad" title="Could not load the requests" onRetry={asks.reload}>{asks.error}</Notice>}
      <Card>
        {asks.loading ? <TableSkeleton rows={3} cols={2} /> : !list.length ? (!asks.error &&
          <EmptyState icon={<Inbox />} title={show === "new" ? "Nothing new" : "No requests yet"} description="When someone fills in the form under Use cases, it shows here with their email." />
        ) : (
          <ul className="divide-y divide-border">
            {list.map((x) => (
              <li key={x.id} className="flex flex-col gap-3 px-5 py-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <a href={`mailto:${x.email}`} className="link min-w-0 break-all text-base font-medium">{x.email}</a>
                  {x.member && <Tag>Member</Tag>}
                  {x.state === "done" && <Tag>Done</Tag>}
                  <span className="ml-auto text-sm text-fg-3" title={when(x.created)}>{ago(x.created)}</span>
                </div>
                <p className={cn("max-w-[75ch] whitespace-pre-line text-base leading-6 [overflow-wrap:anywhere]", x.state === "done" ? "text-fg-3" : "text-fg")}>{x.need}</p>
                <div className="flex flex-wrap gap-2">
                  {x.state === "new"
                    ? <Button size="sm" variant="secondary" disabled={busy === x.id} onClick={() => change(x, "Marked done", "PUT", { state: "done" })}><Check />Mark done</Button>
                    : <Button size="sm" variant="secondary" disabled={busy === x.id} onClick={() => change(x, "New again", "PUT", { state: "new" })}>Mark new</Button>}
                  <Button size="sm" variant="ghost" disabled={busy === x.id} onClick={() => remove(x)}><Trash2 />Delete</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

// AdminPayments: credits people bought (decision 0052). A bank transfer waits
// here until the money shows in the account: confirming adds the credits and
// emails a receipt. Money that came after a payment expired or was cancelled
// can still be confirmed. A refund takes the credits back; the money goes back
// by hand, the way it came.
export function AdminPayments() {
  const [show, setShow] = useState<"waiting" | "all">("waiting");
  const pays = usePoll(() => api<Payment[]>(`/api/v1/admin/payments?state=${show}`), 15000, [show]);
  const [act, setAct] = useState<{ p: Payment; action: PayAction } | null>(null);
  const list = pays.data ?? [];
  return (
    <>
      <SectionHeader description="Confirm a transfer once its reference shows in the bank account. That adds the credits." />
      <Segmented label="Show" value={show} onChange={setShow} options={[["waiting", "Waiting"], ["all", "All"]]} />
      {pays.error && <Notice tone="bad" title="Could not load payments" onRetry={pays.reload}>{pays.error}</Notice>}
      <Card>
        {pays.loading ? (
          <TableSkeleton rows={4} cols={4} />
        ) : !list.length ? (
          <EmptyState icon={<Banknote />} title={show === "waiting" ? "Nothing waiting" : "No payments yet"}
            description="A payment appears here when someone picks a pack on their Credits page. You get an email when they say they've sent the money." />
        ) : (
          <Table>
            <thead><tr><Th>Who</Th><Th className={wide}>Amount</Th><Th className={wide}>Reference</Th><Th className={wide}>State</Th><Th className={wide}><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {list.map((p) => {
                const amount = <Cell2 top={p.amount} sub={`${credits(p.credits)} credits, ${payMethodName(p.method).toLowerCase()}`} />;
                const reference = <Cell2 top={<span className="font-mono text-xs">{p.reference}</span>} sub={p.their_ref ? <>Their id <span className="font-mono">{p.their_ref}</span></> : undefined} />;
                const state = <Cell2 top={<StatusBadge s={p.state} label={paymentStateName[p.state]} />}
                  sub={p.receipt ? `${p.receipt}${p.note ? `, ${p.note}` : ""}` : p.state === "waiting" ? (p.claimed ? `Money sent ${ago(p.claimed)}` : `Asked ${ago(p.created)}`) : p.note || undefined} />;
                const actions = p.state === "paid" ? (
                  <Button variant="secondary" size="sm" onClick={() => setAct({ p, action: "refund" })}>Refund</Button>
                ) : p.state !== "refunded" ? (
                  <span className="inline-flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setAct({ p, action: "confirm" })}><Check />Confirm</Button>
                    {p.state === "waiting" && <Button variant="ghost" size="sm" onClick={() => setAct({ p, action: "cancel" })}>Cancel</Button>}
                  </span>
                ) : null;
                return (
                  <Tr key={p.id}>
                    <Td>
                      <Cell2 top={p.name || p.email || "?"} sub={p.name ? p.email : undefined} />
                      <div className="mt-3 flex flex-col items-start gap-3 @[720px]:hidden">{amount}{reference}{state}{actions}</div>
                    </Td>
                    <Td className={cn("whitespace-nowrap", wide)}>{amount}</Td>
                    <Td className={wide}>{reference}</Td>
                    <Td className={wide} title={`Started ${when(p.created)}`}>{state}</Td>
                    <Td className={cn("whitespace-nowrap text-right", wide)}>{actions}</Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
      <PaymentAction act={act} onClose={() => setAct(null)} onDone={pays.reload} />
    </>
  );
}

// PaymentAction: confirming, cancelling or refunding one payment, with a note
// for the records. A refund needs one: why the money went back.
function PaymentAction({ act, onClose, onDone }: { act: { p: Payment; action: PayAction } | null; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const p = act?.p;
  const who = p?.name || p?.email || "them";
  const close = () => { setNote(""); setErr(""); onClose(); };
  const submit = async () => {
    setErr("");
    setBusy(true);
    try {
      await api(`/api/v1/admin/payments/${p!.id}/${act!.action}`, { method: "POST", body: { note: note.trim() } });
      toast.success(act!.action === "confirm" ? `${who} has ${credits(p!.credits)} more credits` : act!.action === "refund" ? `Refunded: ${credits(p!.credits)} credits taken back` : "Payment cancelled");
      onDone();
      close();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  const say: Record<PayAction, { title: string; description: string; label: string; hint: string }> = {
    confirm: {
      title: `Confirm ${p?.amount ?? ""} from ${who}?`,
      description: `Only once the money is in the account, with ${p?.reference ?? ""} on the transfer. ${who} gets ${credits(p?.credits ?? 0)} credits and an emailed receipt.`,
      label: "Confirm payment",
      hint: "Optional, for your records: where you saw it.",
    },
    cancel: {
      title: "Cancel this payment?",
      description: "For money that isn't coming. Nothing changes on their balance, and they can start a new one.",
      label: "Cancel payment",
      hint: "Optional. They don't see this.",
    },
    refund: {
      title: `Refund ${p?.amount ?? ""} to ${who}?`,
      description: `This takes the ${credits(p?.credits ?? 0)} credits back and emails ${who}. Send the money back yourself, the way it came.`,
      label: "Refund",
      hint: "Required: they see this in their email and their history.",
    },
  };
  const s = act ? say[act.action] : say.confirm;
  return (
    <Dialog
      open={!!act}
      onOpenChange={(o) => !o && close()}
      title={s.title}
      description={s.description}
      footer={
        <>
          <Button variant="secondary" onClick={close}>Back</Button>
          <Button variant={act?.action === "confirm" ? "primary" : "danger"} onClick={submit} disabled={busy || (act?.action === "refund" && !note.trim())}>
            {busy && <Spinner />}{s.label}
          </Button>
        </>
      }
    >
      <Field label="Note" htmlFor="pay-note" hint={s.hint} error={err}>
        <Input id="pay-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder={act?.action === "refund" ? "Bought the wrong pack" : "In Meezan on 26 Dec"} autoFocus />
      </Field>
    </Dialog>
  );
}

// The security log (decision 0055): what one person did, or everything from
// one address, newest first. Platform admins only; rows go after a year.
type LogScope = { user: UserRow } | { ip: string };

const methodName: Record<string, string> = { password: "password", google: "Google", github: "GitHub", desktop: "the desktop app", cli: "the CLI" };

function eventName(r: SecurityRow) {
  const how = r.method ? methodName[r.method] ?? r.method : "";
  switch (r.kind) {
    case "signup": return `Signed up with ${how}`;
    case "signin": return `Signed in with ${how}`;
    case "signin_failed": return "Failed sign-in";
    case "password_set": return "Set a first password";
    case "password_changed": return "Changed their password";
    case "password_reset_requested": return "Asked for a password reset";
    case "password_reset": return "Reset their password";
    case "signin_method_added": return `Connected ${how}`;
    case "signin_method_removed": return `Disconnected ${how}`;
    case "admin_granted": return "Made a platform admin";
    case "admin_revoked": return "No longer a platform admin";
    case "role_changed": return "Role changed";
    case "email_confirmed": return "Confirmed their email";
    case "email_change_asked": return "Asked to change their email";
    case "email_changed": return "Changed their email";
    case "sessions_ended": return "Signed out other devices";
    case "suspended": return "Suspended";
    case "restored": return "Restored";
    case "account_deleted": return "Deleted their account";
  }
  return r.kind;
}

// IPLink: an address that opens everything done from it.
function IPLink({ ip, onOpen, none = "-" }: { ip?: string; onOpen: (s: LogScope) => void; none?: string }) {
  if (!ip) return <span className="font-normal text-fg-3">{none}</span>;
  return (
    <button type="button" className="font-mono text-xs text-link underline-offset-4 hover:underline" onClick={() => onOpen({ ip })}
      title={`Everything from ${ip}`}>
      {ip}
    </button>
  );
}

function SecurityLog({ scope, onScope }: { scope: LogScope | null; onScope: (s: LogScope | null) => void }) {
  const query = !scope ? "" : "user" in scope ? `user=${encodeURIComponent(scope.user.id)}` : `ip=${encodeURIComponent(scope.ip)}`;
  const rows = usePoll(() => (query ? api<SecurityRow[]>(`/api/v1/admin/security?${query}`) : Promise.resolve([] as SecurityRow[])), 30000, [query]);
  const byIP = !!scope && "ip" in scope;
  return (
    <Dialog open={!!scope} onOpenChange={(o) => !o && onScope(null)} className="max-w-4xl"
      title={!scope ? "" : "user" in scope ? `Security log: ${scope.user.name}` : `Everything from ${scope.ip}`}
      description={!scope ? "" : "user" in scope ? `${scope.user.email}. Sign-ins, failed sign-ins and account changes from the last year.` : "Every account's sign-ins, failed sign-ins and account changes from this address in the last year."}
      footer={<Button variant="secondary" onClick={() => onScope(null)}>Close</Button>}>
      {rows.error && <Notice tone="bad" title="Could not load the security log" onRetry={rows.reload}>{rows.error}</Notice>}
      <div className="max-h-[60vh] overflow-auto">
        {rows.loading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : !(rows.data ?? []).length ? (
          <EmptyState icon={<ShieldCheck />} title="Nothing in the last year" description="Sign-ins before the security log started are not in it." />
        ) : (
          <Table>
            <thead><tr><Th>When</Th>{byIP && <Th>Account</Th>}<Th>What</Th><Th>From</Th><Th>Browser or app</Th></tr></thead>
            <tbody>
              {(rows.data ?? []).map((r, i) => (
                <Tr key={`${r.at}-${i}`}>
                  <Td className="whitespace-nowrap text-fg-2">{stamp(r.at)}</Td>
                  {byIP && <Td className="text-fg-2">{r.email || <span className="text-fg-3">no account</span>}</Td>}
                  <Td>
                    <Cell2 top={<span className={r.kind === "signin_failed" ? "text-bad-fg" : undefined}>{eventName(r)}</span>} sub={r.detail} />
                  </Td>
                  <Td>{byIP ? <span className="font-mono text-xs">{r.ip || "-"}</span> : <IPLink ip={r.ip} onOpen={onScope} />}</Td>
                  <Td className="text-fg-2" title={r.user_agent}>{r.browser || (r.client === "cli" ? "CLI" : "-")}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </Dialog>
  );
}

// AdminOrgs: every organization. They are created at sign-up by whoever runs
// them; opening one narrows the whole dashboard to its cloud.
export function AdminOrgs() {
  const orgs = usePoll(() => api<Org[]>("/api/v1/orgs"), 15000);
  const { switchCloud } = useSession();
  const nav = useNavigate();
  return (
    <>
      <SectionHeader description="Each has a cloud of its own. Open one to look at only that cloud." />
      {orgs.error && <Notice tone="bad" title="Could not load organizations" onRetry={orgs.reload}>{orgs.error}</Notice>}
      <Card>
        {orgs.loading ? (
          <TableSkeleton rows={3} cols={3} />
        ) : orgs.data && !orgs.data.length ? (
          <EmptyState icon={<Building2 />} title="No organizations yet" description="An organization appears here when someone picks New organization at sign-up." />
        ) : (
          <Table>
            <thead><tr><Th>Name</Th><Th num>People</Th><Th num>Servers</Th><OpenTh /></tr></thead>
            <tbody>
              {(orgs.data ?? []).map((o) => {
                const open = () => { switchCloud(o.id); nav("/admin"); };
                return (
                  <Tr key={o.id} onClick={open} title={o.id}>
                    <Td><RowName onOpen={open}>{o.name}</RowName></Td><Td num>{o.members}</Td><Td num>{o.machines}</Td>
                    <OpenTd />
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
