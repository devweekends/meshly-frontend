import { ArrowRight, ArrowUpRight, Banknote, Boxes, Building2, ChartColumn, Check, ChevronDown, Cpu, Globe, Hammer, Layers, MemoryStick, Plus, Receipt, Repeat, Search, Server, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api, Capacity, CapacityStatus, CloudSummary, Deployment, Failover, Lease, Org, OrgDetail, Payment, SecurityRow, ServerKey, TrendPoint, UserRow } from "../api";
import { CapacityMemory, MemoryBar } from "../components/capacity";
import { LineChart, Series } from "../components/chart";
import { BrandFrame, PageGrid, PageHeader, RailCard, RailLinks, RailList, Stat, Stats } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { Segmented } from "../components/ui/choice";
import { useConfirm } from "../components/ui/confirm";
import { EmptyState, Notice, Skeleton, Spinner, TableSkeleton } from "../components/ui/feedback";
import { CopyField } from "../components/ui/copy";
import { Dialog } from "../components/ui/dialog";
import { Field, Input } from "../components/ui/input";
import { Select } from "../components/ui/select";
import { StatusBadge, Tag, toneVar } from "../components/ui/status";
import { Switch } from "../components/ui/switch";
import { Cell2, PersonCell, Table, Td, Th, Tr } from "../components/ui/table";
import { ago, cores, credits, day, mem, secs, stamp, when } from "../format";
import { usePoll } from "../lib/poll";
import { cn, gradientFor } from "../lib/utils";
import { orgRoleName, useSession } from "../session";
// The payments' methodName is renamed: methodName here names sign-in methods.
import { methodName as payMethodName, paymentStateName } from "./credits";
import { DeploymentTable, FailoverTable } from "./deploy";

const statuses: CapacityStatus[] = ["promised", "provisioned", "usable", "used", "offline"];
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Overview: each cloud's capacity through its lifecycle, what runs on it, and
// trends over time. The platform admin sees every cloud; an organization's
// admin sees theirs. Headline figures first, each a link to its page; a cloud
// with nothing in it yet gets the steps to get going instead of rows of zeros.
export function AdminOverview() {
  const { me } = useSession();
  const platform = !!me?.user.is_admin;
  const ov = usePoll(() => api<{ clouds: CloudSummary[]; failovers: number }>("/api/v1/admin/overview"), 4000);
  const tr = usePoll(() => api<{ mem_mb: Record<string, TrendPoint[]>; deployments: Record<string, TrendPoint[]> }>("/api/v1/admin/trends?minutes=360"), 60000);
  const clouds = ov.data?.clouds ?? [];
  const sum = (f: (c: CloudSummary) => number) => clouds.reduce((a, c) => a + f(c), 0);
  const appsBy = (st: string) => sum((c) => c.deployments[st] ?? 0);
  const allApps = sum((c) => Object.values(c.deployments).reduce((x, n) => x + n, 0));
  const online = sum((c) => (c.capacity.usable ?? 0) + (c.capacity.used ?? 0));
  const shared = sum((c) => (c.mem_mb.usable ?? 0) + (c.mem_mb.used ?? 0));
  const free = sum((c) => c.mem_free_mb);
  const failing = appsBy("failed");
  const servers = sum((c) => c.machines);
  const members = sum((c) => c.members);
  const empty = !!ov.data && !platform && servers === 0;
  // The setup guide stays until its three steps are done, or it is hidden.
  const [setupHidden, setSetupHidden] = useState(() => localStorage.getItem("setupHidden") === "1");
  const setup = !!ov.data && !platform && !setupHidden && (servers === 0 || members <= 1 || allApps === 0);
  const links = platform
    ? { servers: "/admin/capacity", people: "/admin/users", apps: "/admin/deployments" }
    : { servers: "/org/servers", people: "/org/members", apps: "/org/deployments" };
  return (
    <>
      <PageHeader
        title={platform ? "Platform overview" : `${me?.user.org_name} overview`}
        description={platform ? "Capacity by status in each cloud, updated live." : "Your servers by status, their memory and your members' apps, updated live."}
        actions={!platform && (
          <>
            <Button variant="secondary" asChild><Link to="/org/members"><UserPlus />Invite people</Link></Button>
            <Button asChild><Link to="/org/servers"><Plus />Add a server</Link></Button>
          </>
        )}
      />
      {ov.error && <Notice tone="bad" title="Could not load the overview" onRetry={ov.reload}>{ov.error}</Notice>}
      {ov.data && ov.data.failovers > 0 && (
        <Notice
          tone="warn"
          title={`${ov.data.failovers} ${ov.data.failovers === 1 ? "app is" : "apps are"} waiting for room`}
          action={<Button size="sm" variant="secondary" asChild><Link to={platform ? "/admin/failovers" : "/org/deployments"}>{platform ? "See failovers" : "See the apps"}<ArrowRight /></Link></Button>}
        >
          {ov.data.failovers === 1 ? "It" : "Each"} lost its machine, and no other machine has room for it yet. Apps that failed or were deleted since aren't counted.
        </Notice>
      )}
      <PageGrid rail={<OverviewRail platform={platform} clouds={clouds} failovers={ov.data?.failovers ?? 0} loading={ov.loading} />}>
        {setup && <GettingStarted servers={servers} apps={allApps} members={members} onHide={() => { localStorage.setItem("setupHidden", "1"); setSetupHidden(true); }} />}
        <div className={cn(empty && "hidden", "grid grid-cols-1 overflow-hidden rounded-lg border border-border bg-surface sm:grid-cols-2 2xl:grid-cols-4 [&>*]:border-border max-sm:[&>*+*]:border-t sm:[&>*:nth-child(n+3)]:border-t 2xl:[&>*:nth-child(n+3)]:border-t-0 sm:[&>*:nth-child(even)]:border-l 2xl:[&>*+*]:border-l")}>
          <Kpi to={links.servers} icon={<Server />} label={platform ? "Machines online" : "Servers online"} loading={ov.loading}
            value={online} sub={`of ${sum((c) => c.machines)} taking part`} />
          <Kpi to={links.servers} icon={<MemoryStick />} label="Memory free" loading={ov.loading}
            value={mem(free)} sub={<Meter value={shared ? (shared - free) / shared : 0} label={`of ${mem(shared)} shared`} />} />
          <Kpi to={links.apps} icon={<Boxes />} label="Apps" loading={ov.loading} value={allApps}
            sub={
              <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-ok" aria-hidden />{appsBy("active")} serving</span>
                {failing > 0 && <span className="flex items-center gap-1.5 text-bad-fg"><span className="size-1.5 rounded-full bg-bad" aria-hidden />{failing} failed</span>}
              </span>
            } />
          <Kpi to={links.people} icon={<Users />} label="People" loading={ov.loading} value={sum((c) => c.members)}
            sub={platform ? `in ${clouds.length} ${clouds.length === 1 ? "cloud" : "clouds"}` : "members and consumers"} />
        </div>
        {ov.loading && <Skeleton className="h-56 w-full rounded-xl" />}
        {ov.data && !empty && (clouds.length > 1
          ? <CloudsTable clouds={clouds} />
          : clouds.map((c) => <CloudCard key={c.org_id || "community"} c={c} />))}
        {!empty && (
          <div className="grid gap-4 2xl:grid-cols-2">
            <Card>
              <CardHeader title="Memory shared by status" description="Gigabytes, last 6 hours" />
              <CardBody>
                <LineChart label="Memory shared by status, in GB" unit=" GB" window={6 * 3600000} series={trend(tr.data?.mem_mb, 1 / 1024)} />
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Apps by status" description="Count, last 6 hours" />
              <CardBody>
                <LineChart label="Apps by status" window={6 * 3600000} format={(v) => `${Math.round(v * 10) / 10}`} series={trend(tr.data?.deployments)} />
              </CardBody>
            </Card>
          </div>
        )}
      </PageGrid>
      {tr.error && <p className="text-sm text-fg-3">Trends come from VictoriaMetrics: {tr.error}</p>}
    </>
  );
}

// Kpi: one headline figure in a card that opens its page.
function Kpi({ to, icon, label, value, sub, loading }: { to: string; icon: ReactNode; label: string; value: ReactNode; sub?: ReactNode; loading?: boolean }) {
  return (
    <Link to={to} className="group flex min-w-0 flex-col gap-2 px-5 py-4 transition-colors duration-100 hover:bg-surface-2/60">
      <span className="flex items-center justify-between gap-2 text-sm text-fg-3">
        <span className="flex items-center gap-2 [&_svg]:size-4">{icon}{label}</span>
        <ArrowUpRight className="size-4 text-fg-4 opacity-0 transition-opacity duration-150 group-hover:opacity-100" aria-hidden />
      </span>
      {loading ? <Skeleton className="h-8 w-20" /> : <span className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-fg tnum">{value}</span>}
      {sub && <span className="text-xs text-fg-3">{sub}</span>}
    </Link>
  );
}

// OverviewRail: the Cloudflare-style side column: who this is for, and the
// next things to do.
function OverviewRail({ platform, clouds, failovers, loading }: { platform: boolean; clouds: CloudSummary[]; failovers: number; loading: boolean }) {
  const { me } = useSession();
  const u = me!.user;
  const orgs = clouds.filter((c) => c.org_id).length;
  return (
    <>
      <RailCard title={platform ? "Platform" : "Organization"}>
        {loading ? <Skeleton className="h-20 w-full" /> : (
          <RailList items={platform ? [
            ["Clouds", clouds.length],
            ["Organizations", orgs],
            ["Machines", clouds.reduce((a, c) => a + c.machines, 0)],
            ["Waiting for room", failovers],
          ] : [
            ["Name", u.org_name],
            ["Your role", orgRoleName(u)],
            ["Servers", clouds.reduce((a, c) => a + c.machines, 0)],
            ["People", clouds.reduce((a, c) => a + c.members, 0)],
          ]} />
        )}
      </RailCard>
      <RailCard title="Quick actions">
        <RailLinks items={platform ? [
          { to: "/admin/capacity", label: "See capacity by machine", icon: <Server /> },
          { to: "/admin/builders", label: "Manage builders", icon: <Hammer /> },
          { to: "/admin/failovers", label: "Review failovers", icon: <Repeat /> },
          { to: "/admin/users", label: "Find a person", icon: <Users /> },
        ] : [
          { to: "/org/servers", label: "Add a server", icon: <Server /> },
          { to: "/org/members", label: "Invite people", icon: <UserPlus /> },
          { to: "/deploy/new", label: "Deploy an app", icon: <Boxes /> },
          { to: "/org/usage", label: "See usage", icon: <ChartColumn /> },
        ]} />
      </RailCard>
      <RailCard title="Good to know">
        <p className="text-sm text-fg-2">{platform
          ? "Each organization's servers serve only its own people; the community cloud is shared by everyone, who pay in credits."
          : "Nobody pays inside an organization. Your servers run only your people's apps, and an app moves to another server if one goes down."}</p>
      </RailCard>
    </>
  );
}

function Meter({ value, label }: { value: number; label: ReactNode }) {
  const pct = Math.min(100, Math.max(0, value * 100));
  return (
    <span className="flex flex-col gap-1.5">
      <span>{label}</span>
      <span className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3" aria-hidden>
        <span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </span>
    </span>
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
            <h2 className="text-lg font-semibold tracking-[-0.02em]">Set up your cloud</h2>
            <p className="text-sm text-fg-3">Three steps from an empty organization to your first app on your own servers.</p>
          </div>
          <div className="flex items-center gap-3 text-sm text-fg-3">
            <span className="tnum">{done} of {steps.length} done</span>
            <span className="h-1.5 w-28 overflow-hidden rounded-full bg-surface-3" aria-hidden>
              <span className="block h-full rounded-full bg-accent" style={{ width: `${(done / steps.length) * 100}%` }} />
            </span>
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

// CloudsTable: every cloud on one line, for the platform admin, the busiest
// first and the community on top, with a search: a card each stopped working
// once test organizations piled up (decision 0031). Clouds with no machine and
// no app are folded away. Opening one narrows the whole dashboard to it, where
// its full card shows; the cloud switcher goes back to all of them.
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
  const total = (c: CloudSummary) => statuses.reduce((a, st) => a + (c.mem_mb[st] ?? 0), 0);
  return (
    <Card>
      <CardHeader
        title="Clouds"
        description={`The community cloud and ${clouds.length - 1} ${clouds.length === 2 ? "organization" : "organizations"}. Open one to see its capacity in detail.`}
        actions={
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-fg-4" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a cloud" aria-label="Find a cloud" className="w-56 pl-8" />
          </div>
        }
      />
      <div className="mt-4">
        {!rows.length ? (
          <EmptyState title="No cloud matches" description={`Nothing named like “${q.trim()}”.`} />
        ) : (
          <Table>
            <thead><tr><Th>Cloud</Th><Th num>People</Th><Th num>Machines</Th><Th>Memory shared</Th><Th>Free</Th><Th>Apps</Th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <Tr key={c.org_id || "community"} onClick={() => switchCloud(c.org_id || "community")}>
                  {/* The row opens with a click; the name is the button for keyboards and screen readers. */}
                  <Td className="font-medium">
                    <button type="button" className="flex items-center gap-2.5 rounded-sm text-left hover:underline" onClick={(e) => { e.stopPropagation(); switchCloud(c.org_id || "community"); }}>
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold uppercase text-white" style={{ background: community(c) ? "var(--brand)" : gradientFor(label(c)) }} aria-hidden>
                        {community(c) ? <Globe className="size-3.5" /> : label(c).charAt(0)}
                      </span>
                      {label(c)}
                    </button>
                  </Td>
                  <Td num>{c.members}</Td>
                  <Td num>{c.machines}</Td>
                  <Td className="min-w-40">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-sm tnum">{mem(total(c))}</span>
                      <StatusBar c={c} total={total(c)} />
                    </div>
                  </Td>
                  <Td className="whitespace-nowrap text-fg-2 tnum">{mem(c.mem_free_mb)}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1.5">
                      {apps(c) ? Object.entries(c.deployments).map(([st, n]) => <StatusBadge key={st} s={st} label={`${n} ${st}`} />) : <span className="text-sm text-fg-3">None</span>}
                    </div>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        {!needle && idle.length > 0 && (
          <div className="border-t border-border px-4 py-2.5">
            <Button variant="ghost" size="sm" aria-expanded={showIdle} onClick={() => setShowIdle(!showIdle)}>
              <ChevronDown className={cn("transition-transform", showIdle && "rotate-180")} />
              {showIdle ? "Hide clouds with no machines or apps" : `Show ${idle.length} ${idle.length === 1 ? "cloud" : "clouds"} with no machines or apps`}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}

// StatusBar: a cloud's shared memory by capacity status, as one bar.
function StatusBar({ c, total, tall }: { c: CloudSummary; total: number; tall?: boolean }) {
  return (
    <div className={cn("flex gap-0.5 overflow-hidden rounded-full bg-surface-2", tall ? "h-3" : "h-2")} role="img" aria-label={statuses.map((st) => `${st}: ${mem(c.mem_mb[st] ?? 0)}`).join(", ")}>
      {total > 0 && statuses.filter((st) => (c.mem_mb[st] ?? 0) > 0).map((st) => (
        <span key={st} className="h-full first:rounded-l-full last:rounded-r-full" style={{ flexGrow: c.mem_mb[st], flexBasis: 0, background: toneVar(st), minWidth: 3 }} title={`${sentence(st)}: ${mem(c.mem_mb[st] ?? 0)}`} />
      ))}
    </div>
  );
}

function CloudCard({ c }: { c: CloudSummary }) {
  const total = statuses.reduce((a, s) => a + (c.mem_mb[s] ?? 0), 0);
  const apps = Object.entries(c.deployments);
  return (
    <Card>
      <CardHeader
        title="Capacity"
        description={`${c.cloud === "community" ? "Community cloud" : c.cloud}: ${c.members} ${c.members === 1 ? "person" : "people"} · ${c.machines} ${c.machines === 1 ? "machine" : "machines"} taking part`}
        actions={<span className="text-sm text-fg-3">Memory shared <span className="font-semibold text-fg tnum">{mem(total)}</span></span>}
      />
      <CardBody className="flex flex-col gap-6">
        {/* A part-to-whole bar: segments sized by memory, 2px apart. */}
        <StatusBar c={c} total={total} tall />
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {statuses.map((s) => (
            <div key={s} className="flex flex-col gap-1 rounded-lg border border-border bg-surface-2/40 px-3.5 py-3">
              <dt className="flex items-center gap-1.5 text-xs text-fg-3">
                <span className="size-2 rounded-[3px]" style={{ background: toneVar(s) }} aria-hidden />
                {sentence(s)}
              </dt>
              <dd className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-semibold tracking-[-0.03em] tnum">{c.capacity[s] ?? 0}</span>
                <span className="text-xs text-fg-3 tnum">{mem(c.mem_mb[s] ?? 0)}</span>
              </dd>
            </div>
          ))}
        </dl>
        <div className="grid gap-6 border-t border-border pt-5 md:grid-cols-2">
          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-medium">Free memory</span>
            <MemoryBar free={c.mem_free_mb} total={(c.mem_mb.usable ?? 0) + (c.mem_mb.used ?? 0)} />
          </div>
          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-medium">Apps</span>
            <div className="flex flex-wrap gap-1.5">
              {apps.length ? apps.map(([s, n]) => <StatusBadge key={s} s={s} label={`${n} ${s}`} />) : <span className="text-sm text-fg-3">None yet</span>}
            </div>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

// trend: one series per status, coloured by what the status means.
function trend(data: Record<string, TrendPoint[]> | undefined, scale = 1): Series[] {
  return Object.entries(data ?? {}).map(([k, pts]) => ({
    label: k ? sentence(k) : "All",
    color: k === "active" ? toneVar("serving") : toneVar(k),
    pts: pts.map((p) => [p.t, p.v * scale] as [number, number]),
  }));
}

// unnamed: a machine that joined with no name is called by its id, which the
// table already shows under the name.
const unnamed = (c: Capacity) => (c.machine_name || c.name) === (c.machine_id || c.id);

export function AdminCapacity() {
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity"), 4000);
  const confirm = useConfirm();
  const [filter, setFilter] = useState("all");
  const all = caps.data ?? [];
  const list = all.filter((c) => filter === "all" || c.status === filter);
  const remove = async (c: Capacity) => {
    if (!c.machine_id) return;
    const ok = await confirm({ title: `Remove ${c.machine_name}?`, description: "It leaves the pool and its apps move elsewhere.", confirmLabel: "Remove machine", destructive: true });
    if (!ok) return;
    try {
      await api(`/api/v1/admin/machines/${c.machine_id}`, { method: "DELETE" });
      toast.success(`${c.machine_name} was removed`);
      caps.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const count = (s: string) => all.filter((c) => c.status === s).length;
  return (
    <>
      <PageHeader title="Capacity" description="Every promise and its machine, through promised → provisioned → usable → used → offline." />
      <div className="overflow-x-auto">
        <Segmented
          label="Filter by status"
          value={filter}
          onChange={setFilter}
          options={[["all", <>All <span className="text-fg-4 tnum">{all.length}</span></>], ...statuses.map((s) => [s, <>{sentence(s)} <span className="text-fg-4 tnum">{count(s)}</span></>] as [string, JSX.Element])]}
        />
      </div>
      {caps.error && <Notice tone="bad" title="Could not load capacity" onRetry={caps.reload}>{caps.error}</Notice>}
      <Card>
        {caps.loading ? (
          <TableSkeleton rows={4} cols={7} />
        ) : !list.length ? (
          <EmptyState icon={<Cpu />} title={filter === "all" ? "No capacity yet" : `Nothing ${filter}`} description={filter === "all" ? "Machines appear here once someone promises one." : "No machine is in this state right now."} />
        ) : (
          <Table>
            <thead><tr><Th>Machine</Th><Th>Provider</Th><Th>Cloud</Th><Th>Status</Th><Th>Free memory</Th><Th>OS</Th><Th>Last check-in</Th><Th num>Earned</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {list.map((c) => (
                <Tr key={c.id}>
                  <Td><Cell2 top={<span className="inline-flex items-center gap-1.5">{unnamed(c) ? <span className="font-normal text-fg-3">No name</span> : c.machine_name || c.name}{c.role === "builder" && <Link to="/admin/builders" className="rounded-full"><Tag>Builder</Tag></Link>}{c.sandbox_trusted && <Link to="/sandboxes" className="rounded-full"><Tag>Sandboxes{c.sandbox_count ? ` · ${c.sandbox_count}` : ""}</Tag></Link>}</span>} sub={c.machine_id || c.id} mono /></Td>
                  <Td className="text-fg-2">{c.provider || <span className="text-fg-3">Nobody</span>}</Td>
                  <Td className="text-fg-2">{c.org_name || "Community"}</Td>
                  <Td>
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge s={c.status} />
                      {c.detail && <span className="max-w-56 truncate text-xs text-fg-3" title={c.detail}>{c.detail}</span>}
                    </div>
                  </Td>
                  <Td>{c.role === "builder" ? <span className="text-fg-3">Runs no apps</span> : <CapacityMemory c={c} />}</Td>
                  <Td className="text-fg-2">{c.os || "—"}</Td>
                  <Td className="whitespace-nowrap text-fg-3">{ago(c.last_seen)}</Td>
                  <Td num>{credits(c.earned)}</Td>
                  <Td className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      {c.machine_id && c.status !== "offline" && (
                        <Button variant="ghost" size="icon-sm" aria-label={`Remove ${c.machine_name}`} onClick={() => remove(c)}><Trash2 /></Button>
                      )}
                    </div>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}

export function AdminDeployments() {
  const deps = usePoll(() => api<Deployment[]>("/api/v1/deployments?all=1"), 4000);
  return (
    <>
      <PageHeader title="Deployments" description="Every app in this cloud, with its copies and where they run." />
      {deps.error && <Notice tone="bad" title="Could not load deployments" onRetry={deps.reload}>{deps.error}</Notice>}
      <Card>
        {deps.loading ? <TableSkeleton rows={4} cols={6} /> : deps.data && !deps.data.length ? <EmptyState icon={<Layers />} title="No apps yet" description="Apps appear here as soon as anyone in this cloud deploys one." /> : <DeploymentTable deps={deps.data ?? []} owner />}
      </Card>
    </>
  );
}

export function AdminLeases() {
  const leases = usePoll(() => api<Lease[]>("/api/v1/leases"), 10000);
  return (
    <>
      <PageHeader title="Leases" description="Who used which machine's CPU and memory, from when to when, and what it cost." />
      {leases.error && <Notice tone="bad" title="Could not load leases" onRetry={leases.reload}>{leases.error}</Notice>}
      <Card>
        {leases.loading ? (
          <TableSkeleton rows={4} cols={8} />
        ) : leases.data && !leases.data.length ? (
          <EmptyState icon={<Receipt />} title="No leases yet" description="A lease starts when an app's copy runs on a machine." />
        ) : (
          <Table>
            <thead><tr><Th>App</Th><Th>Role</Th><Th>Machine</Th><Th>Consumer</Th><Th>Provider</Th><Th>Cloud</Th><Th>Size</Th><Th>From</Th><Th>To</Th><Th num>Credits</Th></tr></thead>
            <tbody>
              {(leases.data ?? []).map((l) => (
                <Tr key={l.id}>
                  <Td className="font-medium">{l.app}</Td><Td><StatusBadge s={l.role} /></Td><Td>{l.machine}</Td>
                  <Td className="text-fg-2">{l.consumer}</Td><Td className="text-fg-2">{l.provider}</Td>
                  <Td className="text-fg-2">{l.org || "Community"}</Td>
                  <Td className="whitespace-nowrap text-fg-2 tnum">{cores(l.cpu_milli)} core · {mem(l.mem_mb)}</Td>
                  <Td className="whitespace-nowrap text-fg-3" title={when(l.start)}>{stamp(l.start)}</Td>
                  <Td className="whitespace-nowrap text-fg-3">{l.end ? <span title={when(l.end)}>{stamp(l.end)}</span> : <StatusBadge s="running" label="Open" />}</Td>
                  <Td num>{credits(l.credits)}</Td>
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
      <PageHeader title="Failovers" description="When a serving copy was lost, how the app came back, and how long it took." />
      <Stats>
        <Stat label="Failovers" value={fos.data?.length ?? "—"} loading={fos.loading} />
        <Stat label="Average time back to serving" value={done.length ? secs(avg) : "—"} loading={fos.loading} />
        <Stat label="Fastest" value={done.length ? secs(Math.min(...done.map((f) => f.seconds ?? 0))) : "—"} loading={fos.loading} />
      </Stats>
      {fos.error && <Notice tone="bad" title="Could not load failovers" onRetry={fos.reload}>{fos.error}</Notice>}
      {fos.loading ? <Card><TableSkeleton rows={3} cols={6} /></Card> : <FailoverTable fos={fos.data ?? []} />}
    </>
  );
}

export function AdminUsers() {
  const users = usePoll(() => api<UserRow[]>("/api/v1/admin/users"), 15000);
  const { me } = useSession();
  const [log, setLog] = useState<LogScope | null>(null);
  const [giving, setGiving] = useState<UserRow | null>(null);
  const set = async (u: UserRow, body: Record<string, unknown>, done: string) => {
    try {
      await api("/api/v1/admin/users", { method: "PUT", body: { user_id: u.id, ...body } });
      toast.success(done);
    } catch (e) {
      toast.error((e as Error).message);
    }
    users.reload();
  };
  return (
    <>
      <PageHeader title="People" description="Everyone in this cloud, their role and credits, and where they sign in from." />
      {users.error && <Notice tone="bad" title="Could not load people" onRetry={users.reload}>{users.error}</Notice>}
      <Card>
        {users.loading ? (
          <TableSkeleton rows={4} cols={9} />
        ) : !(users.data ?? []).length ? (
          <EmptyState icon={<Users />} title="Nobody here yet" />
        ) : (
          <Table>
            <thead><tr><Th>Name</Th><Th>Cloud</Th><Th>Role</Th><Th>Platform admin</Th><Th num>Balance</Th><Th>Joined</Th><Th>Signed up from</Th><Th>Last sign-in</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {(users.data ?? []).map((u) => (
                <Tr key={u.id}>
                  <Td><PersonCell name={u.name} email={u.email} /></Td>
                  <Td className="text-fg-2">{u.org_name || "Community"}</Td>
                  <Td>
                    {u.org_id ? (
                      <span className="text-fg-2">Organization {u.org_role}</span>
                    ) : (
                      <Select size="sm" label={`${u.name}'s role`} value={u.role} className="w-32"
                        options={[{ value: "consumer", label: "Consumer" }, { value: "provider", label: "Provider" }]}
                        onChange={(v) => set(u, { role: v }, `${u.name} is now a ${v}`)} />
                    )}
                  </Td>
                  <Td>
                    <Switch checked={u.is_admin} disabled={u.id === me?.user.id} aria-label={`${u.name} is a platform admin`}
                      onCheckedChange={(on) => set(u, { admin: on }, on ? `${u.name} is now a platform admin` : `${u.name} is no longer a platform admin`)} />
                  </Td>
                  <Td num>{credits(u.credits.balance)}</Td>
                  <Td className="whitespace-nowrap text-fg-3">{day(u.created)}</Td>
                  <Td><IPLink ip={u.signup_ip} onOpen={setLog} /></Td>
                  <Td className="whitespace-nowrap">
                    {u.last_signin ? <Cell2 top={<IPLink ip={u.last_ip} onOpen={setLog} none="address unknown" />} sub={ago(u.last_signin)} /> : <span className="text-fg-3">—</span>}
                  </Td>
                  <Td className="whitespace-nowrap text-right">
                    <span className="inline-flex gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setLog({ user: u })}>
                        <ShieldCheck /> Security log
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => setGiving(u)}><Plus />Credits</Button>
                    </span>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <SecurityLog scope={log} onScope={setLog} />
      <GiveCredits user={giving} onClose={() => setGiving(null)} onDone={users.reload} />
    </>
  );
}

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

type PayAction = "confirm" | "cancel" | "refund";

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
      <PageHeader title="Payments" description="Credits people bought. A bank transfer waits here until you see the money in the account with its reference; confirming adds the credits and emails a receipt." />
      <Segmented label="Show" value={show} onChange={setShow} options={[["waiting", "Waiting"], ["all", "All"]]} />
      {pays.error && <Notice tone="bad" title="Could not load payments" onRetry={pays.reload}>{pays.error}</Notice>}
      <Card>
        {pays.loading ? (
          <TableSkeleton rows={4} cols={7} />
        ) : !list.length ? (
          <EmptyState icon={<Banknote />} title={show === "waiting" ? "Nothing waiting" : "No payments yet"}
            description="A payment appears here when someone picks a pack on their Credits page. You get an email when they say they've sent the money." />
        ) : (
          <Table>
            <thead><tr><Th>When</Th><Th>Who</Th><Th num>Credits</Th><Th>Amount</Th><Th>Reference</Th><Th>State</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {list.map((p) => (
                <Tr key={p.id}>
                  <Td className="whitespace-nowrap text-fg-3" title={when(p.created)}>{stamp(p.created)}</Td>
                  <Td><PersonCell name={p.name || p.email || "?"} email={p.email ?? ""} /></Td>
                  <Td num>{credits(p.credits)}</Td>
                  <Td className="whitespace-nowrap"><Cell2 top={p.amount} sub={payMethodName(p.method)} /></Td>
                  <Td><Cell2 top={<span className="font-mono text-[12px]">{p.reference}</span>} sub={p.their_ref ? `Their id: ${p.their_ref}` : undefined} /></Td>
                  <Td>
                    <Cell2 top={<StatusBadge s={p.state} label={paymentStateName[p.state]} />}
                      sub={p.receipt ? `${p.receipt}${p.note ? ` · ${p.note}` : ""}` : p.state === "waiting" && p.claimed ? `Sent ${ago(p.claimed)}` : p.note || undefined} />
                  </Td>
                  <Td className="whitespace-nowrap text-right">
                    {p.state === "paid" ? (
                      <Button variant="secondary" size="sm" onClick={() => setAct({ p, action: "refund" })}>Refund</Button>
                    ) : p.state !== "refunded" ? (
                      <span className="inline-flex gap-2">
                        <Button size="sm" onClick={() => setAct({ p, action: "confirm" })}><Check />Confirm</Button>
                        {p.state === "waiting" && <Button variant="ghost" size="sm" onClick={() => setAct({ p, action: "cancel" })}>Cancel</Button>}
                      </span>
                    ) : null}
                  </Td>
                </Tr>
              ))}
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
  }
  return r.kind;
}

// IPLink: an address that opens everything done from it.
function IPLink({ ip, onOpen, none = "—" }: { ip?: string; onOpen: (s: LogScope) => void; none?: string }) {
  if (!ip) return <span className="font-normal text-fg-3">{none}</span>;
  return (
    <button type="button" className="font-mono text-[12.5px] text-link underline-offset-4 hover:underline" onClick={() => onOpen({ ip })}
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
                  <Td>{byIP ? <span className="font-mono text-[12.5px]">{r.ip || "—"}</span> : <IPLink ip={r.ip} onOpen={onScope} />}</Td>
                  <Td className="text-fg-2" title={r.user_agent}>{r.browser || (r.client === "cli" ? "CLI" : "—")}</Td>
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
// them; picking one shows its cloud.
export function AdminOrgs() {
  const orgs = usePoll(() => api<Org[]>("/api/v1/orgs"), 15000);
  const { switchCloud } = useSession();
  return (
    <>
      <PageHeader title="Organizations" description="Each organization has its own cloud: its servers run only its members' apps. People create one when they sign up." />
      {orgs.error && <Notice tone="bad" title="Could not load organizations" onRetry={orgs.reload}>{orgs.error}</Notice>}
      <Card>
        {orgs.loading ? (
          <TableSkeleton rows={3} cols={4} />
        ) : orgs.data && !orgs.data.length ? (
          <EmptyState icon={<Building2 />} title="No organizations yet" description="An organization appears here when someone picks New organization at sign-up." />
        ) : (
          <Table>
            <thead><tr><Th>Name</Th><Th num>People</Th><Th num>Servers</Th><Th>Id</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {(orgs.data ?? []).map((o) => (
                <Tr key={o.id}>
                  <Td className="font-medium">{o.name}</Td><Td num>{o.members}</Td><Td num>{o.machines}</Td>
                  <Td className="font-mono text-[12px] text-fg-3">{o.id}</Td>
                  <Td className="text-right"><Button variant="secondary" size="sm" onClick={() => switchCloud(o.id)}>View its cloud<ArrowRight /></Button></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
