import { ArrowRight, Building2, Cpu, Layers, Receipt, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api, Capacity, CapacityStatus, CloudSummary, Deployment, Failover, Lease, Org, TrendPoint, UserRow } from "../api";
import { CapacityMemory, MemoryBar } from "../components/capacity";
import { LineChart, Series } from "../components/chart";
import { PageHeader, Stat, Stats } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { Segmented } from "../components/ui/choice";
import { useConfirm } from "../components/ui/confirm";
import { EmptyState, Notice, Skeleton, TableSkeleton } from "../components/ui/feedback";
import { Select } from "../components/ui/select";
import { StatusBadge, Tag, toneVar } from "../components/ui/status";
import { Switch } from "../components/ui/switch";
import { Cell2, Table, Td, Th, Tr } from "../components/ui/table";
import { ago, cores, credits, day, mem, stamp, when } from "../format";
import { usePoll } from "../lib/poll";
import { useSession } from "../session";
import { DeploymentTable, FailoverTable } from "./deploy";

const statuses: CapacityStatus[] = ["promised", "provisioned", "usable", "used", "offline"];
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Overview: each cloud's capacity through its lifecycle, what runs on it, and
// trends over time. The platform admin sees every cloud; an organization's
// admin sees theirs.
export function AdminOverview() {
  const { me } = useSession();
  const platform = !!me?.user.is_admin;
  const ov = usePoll(() => api<{ clouds: CloudSummary[]; failovers: number }>("/api/v1/admin/overview"), 4000);
  const tr = usePoll(() => api<{ mem_mb: Record<string, TrendPoint[]>; deployments: Record<string, TrendPoint[]> }>("/api/v1/admin/trends?minutes=360"), 60000);
  return (
    <>
      <PageHeader
        title={platform ? "Platform overview" : `${me?.user.org_name} overview`}
        description={platform ? "Capacity by status in each cloud, updated live." : "Your servers by status, their memory and your members' apps, updated live."}
      />
      {ov.error && <Notice tone="bad" title="Could not load the overview" onRetry={ov.reload}>{ov.error}</Notice>}
      {ov.data && ov.data.failovers > 0 && (
        <Notice
          tone="warn"
          title={`${ov.data.failovers} ${ov.data.failovers === 1 ? "failover is" : "failovers are"} waiting for room`}
          action={<Button size="sm" variant="secondary" asChild><Link to={platform ? "/admin/failovers" : "/org/deployments"}>{platform ? "See failovers" : "See the apps"}<ArrowRight /></Link></Button>}
        >
          An app lost its machine and no other machine has room for it yet.
        </Notice>
      )}
      {ov.loading && <Skeleton className="h-56 w-full rounded-xl" />}
      {(ov.data?.clouds ?? []).map((c) => <CloudCard key={c.org_id || "community"} c={c} />)}
      <div className="grid gap-6 xl:grid-cols-2">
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
      {tr.error && <p className="text-sm text-fg-3">Trends come from VictoriaMetrics: {tr.error}</p>}
    </>
  );
}

function CloudCard({ c }: { c: CloudSummary }) {
  const total = statuses.reduce((a, s) => a + (c.mem_mb[s] ?? 0), 0);
  const apps = Object.entries(c.deployments);
  return (
    <Card>
      <CardHeader
        title={c.cloud === "community" ? "Community cloud" : c.cloud}
        description={`${c.members} ${c.members === 1 ? "person" : "people"} · ${c.machines} ${c.machines === 1 ? "machine" : "machines"} taking part`}
      />
      <CardBody className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium">Memory shared, by status</span>
            <span className="text-fg-3 tnum">{mem(total)}</span>
          </div>
          {/* A part-to-whole bar: segments sized by memory, 2px apart. */}
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={statuses.map((s) => `${s}: ${mem(c.mem_mb[s] ?? 0)}`).join(", ")}>
            {total > 0 && statuses.filter((s) => (c.mem_mb[s] ?? 0) > 0).map((s) => (
              <span key={s} className="h-full first:rounded-l-full last:rounded-r-full" style={{ flexGrow: c.mem_mb[s], flexBasis: 0, background: toneVar(s), minWidth: 3 }} title={`${sentence(s)}: ${mem(c.mem_mb[s] ?? 0)}`} />
            ))}
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
            {statuses.map((s) => (
              <div key={s} className="flex flex-col gap-0.5">
                <dt className="flex items-center gap-1.5 text-xs text-fg-3">
                  <span className="size-2 rounded-[3px]" style={{ background: toneVar(s) }} aria-hidden />
                  {sentence(s)}
                </dt>
                <dd className="flex flex-col">
                  <span className="text-xl font-semibold tracking-[-0.02em]">{c.capacity[s] ?? 0}</span>
                  <span className="text-xs text-fg-3">{mem(c.mem_mb[s] ?? 0)}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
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

export function AdminCapacity() {
  const { me } = useSession();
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
  // A builder turns apps' source into images and runs no apps: only the
  // platform admin makes one, of a community machine it trusts like the platform.
  const setRole = async (c: Capacity, role: "" | "builder") => {
    if (!c.machine_id) return;
    const ok = await confirm(role
      ? { title: `Make ${c.machine_name} a builder?`, description: "It builds apps from source and runs no apps: the apps it runs move elsewhere. What it builds runs on every machine, so make only a machine you trust like the platform itself a builder.", confirmLabel: "Make builder" }
      : { title: `Let ${c.machine_name} run apps again?`, description: "It stops building; a build it was running goes to another builder.", confirmLabel: "Run apps" });
    if (!ok) return;
    try {
      await api(`/api/v1/admin/machines/${c.machine_id}/role`, { method: "PUT", body: { role } });
      toast.success(role ? `${c.machine_name} is a builder` : `${c.machine_name} runs apps again`);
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
                  <Td><Cell2 top={<span className="inline-flex items-center gap-1.5">{c.machine_name || c.name}{c.role === "builder" && <Tag>Builder</Tag>}</span>} sub={c.machine_id || c.id} mono /></Td>
                  <Td className="text-fg-2">{c.provider || <span className="text-fg-3">Nobody</span>}</Td>
                  <Td className="text-fg-2">{c.org_name || "Community"}</Td>
                  <Td>
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge s={c.status} />
                      {c.detail && <span className="max-w-56 truncate text-xs text-fg-3" title={c.detail}>{c.detail}</span>}
                    </div>
                  </Td>
                  <Td><CapacityMemory c={c} /></Td>
                  <Td className="text-fg-2">{c.os || "—"}</Td>
                  <Td className="whitespace-nowrap text-fg-3">{ago(c.last_seen)}</Td>
                  <Td num>{credits(c.earned)}</Td>
                  <Td className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      {me?.user.is_admin && c.machine_id && !c.org_name && (
                        <Button variant="ghost" size="sm" onClick={() => setRole(c, c.role === "builder" ? "" : "builder")}>
                          {c.role === "builder" ? "Run apps" : "Make builder"}
                        </Button>
                      )}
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
        <Stat label="Average time back to serving" value={done.length ? `${avg.toFixed(1)} s` : "—"} loading={fos.loading} />
        <Stat label="Fastest" value={done.length ? `${Math.min(...done.map((f) => f.seconds ?? 0)).toFixed(1)} s` : "—"} loading={fos.loading} />
      </Stats>
      {fos.error && <Notice tone="bad" title="Could not load failovers" onRetry={fos.reload}>{fos.error}</Notice>}
      {fos.loading ? <Card><TableSkeleton rows={3} cols={6} /></Card> : <FailoverTable fos={fos.data ?? []} />}
    </>
  );
}

export function AdminUsers() {
  const users = usePoll(() => api<UserRow[]>("/api/v1/admin/users"), 15000);
  const { me } = useSession();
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
      <PageHeader title="People" description="Everyone in this cloud, their role and credits." />
      {users.error && <Notice tone="bad" title="Could not load people" onRetry={users.reload}>{users.error}</Notice>}
      <Card>
        {users.loading ? (
          <TableSkeleton rows={4} cols={6} />
        ) : !(users.data ?? []).length ? (
          <EmptyState icon={<Users />} title="Nobody here yet" />
        ) : (
          <Table>
            <thead><tr><Th>Name</Th><Th>Cloud</Th><Th>Role</Th><Th>Platform admin</Th><Th num>Balance</Th><Th>Joined</Th></tr></thead>
            <tbody>
              {(users.data ?? []).map((u) => (
                <Tr key={u.id}>
                  <Td><Cell2 top={u.name} sub={u.email} /></Td>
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
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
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
