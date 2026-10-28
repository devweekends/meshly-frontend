import { Activity, RefreshCw, Server, Trash2, Users } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api, Capacity, Member, OrgDetail, Usage } from "../api";
import { CapacityMemory, taking } from "../components/capacity";
import { PageHeader, Stat, Stats, StepList } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardFooter, CardHeader } from "../components/ui/card";
import { useConfirm } from "../components/ui/confirm";
import { CopyField } from "../components/ui/copy";
import { EmptyState, Notice, Skeleton, TableSkeleton } from "../components/ui/feedback";
import { Select } from "../components/ui/select";
import { StatusBadge, Tag } from "../components/ui/status";
import { Cell2, Table, Td, Th, Tr } from "../components/ui/table";
import { ago, cores, day, mem } from "../format";
import { usePoll } from "../lib/poll";
import { inOrg, runsOrg, useSession } from "../session";

// An organization's admin: its servers (joined with the server key through
// the CLI), its members (joined with the invite link), and what everyone used.

export function OrgServers() {
  const { me } = useSession();
  const nav = useNavigate();
  const confirm = useConfirm();
  const org = usePoll(() => api<OrgDetail>("/api/v1/org"), 60000);
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity"), 4000);
  const d = org.data;
  const list = caps.data ?? [];
  const live = list.filter(taking);
  const replace = async () => {
    const ok = await confirm({
      title: "Replace the server key?",
      description: "Servers that already joined stay. The old key stops working, so update any scripts that use it.",
      confirmLabel: "Replace key",
    });
    if (!ok) return;
    try {
      await api("/api/v1/org/server-key", { method: "POST" });
      toast.success("The server key was replaced");
      org.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const remove = async (c: Capacity) => {
    const ok = await confirm({
      title: `Remove ${c.machine_name || c.name}?`,
      description: "Its apps move to your other servers. To bring it back, join it again with the server key.",
      confirmLabel: "Remove server",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/v1/capacity/${c.id}`, { method: "DELETE" });
      toast.success(`${c.machine_name || c.name} was removed`);
      caps.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <>
      <PageHeader title="Servers" description={`${d?.name ?? "Your organization"}'s own pool: your members' apps run only on these servers.`} />
      <Card>
        <CardHeader
          title="Add a server"
          description="On any Linux server with Podman and systemd, as root. Give these commands to whoever runs the server: it asks how much CPU and memory to share, and shows up below once it joins."
        />
        <CardBody className="p-6">
          {!d ? (
            <div className="flex flex-col gap-3"><Skeleton className="h-4 w-32" /><Skeleton className="h-10 w-full" /><Skeleton className="h-4 w-32" /><Skeleton className="h-10 w-full" /></div>
          ) : (
            <StepList
              steps={[
                {
                  title: "Install the CLI",
                  body: me?.downloads["ccloud-linux-amd64"] ? <CopyField prompt text={d.download} label="Copy install command" /> : <p className="text-fg-3">This control plane has no CLI to download yet: build it with scripts/package-provider.sh.</p>,
                },
                { title: <>Join {d.name}</>, body: <CopyField prompt text={d.join_command} label="Copy join command" /> },
              ]}
            />
          )}
        </CardBody>
        <CardFooter>
          <span className="text-sm text-fg-3">The key works for any number of servers until you replace it.</span>
          <Button variant="secondary" size="sm" onClick={replace} disabled={!d}><RefreshCw />Replace the key</Button>
        </CardFooter>
      </Card>
      <Stats>
        <Stat label="Servers taking work" value={live.length} hint={`of ${list.length}`} loading={caps.loading} />
        <Stat label="Memory free" value={mem(live.reduce((a, c) => a + c.free_mem_mb, 0))} hint={`of ${mem(live.reduce((a, c) => a + c.alloc_mem_mb, 0))} shared`} loading={caps.loading} />
        <Stat label="App copies running" value={list.reduce((a, c) => a + c.apps, 0)} loading={caps.loading} />
      </Stats>
      {caps.error && <Notice tone="bad" title="Could not load the servers" onRetry={caps.reload}>{caps.error}</Notice>}
      <Card>
        {caps.loading ? (
          <TableSkeleton rows={3} cols={6} />
        ) : !list.length ? (
          <EmptyState icon={<Server />} title="No servers yet" description="Run the two commands above on a server. It shows up here as soon as it joins." />
        ) : (
          <Table>
            <thead><tr><Th>Server</Th><Th>Status</Th><Th>Free memory</Th><Th>CPU shared</Th><Th num>Apps</Th><Th>Last check-in</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {list.map((c) => (
                <Tr key={c.id} onClick={() => nav(`/org/servers/${c.id}`)}>
                  <Td><Cell2 top={<Link to={`/org/servers/${c.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{c.machine_name || c.name}</Link>} sub={c.os || "Not joined yet"} /></Td>
                  <Td>
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge s={c.status} />
                      {c.detail && <span className="max-w-64 truncate text-xs text-fg-3" title={c.detail}>{c.detail}</span>}
                    </div>
                  </Td>
                  <Td><CapacityMemory c={c} /></Td>
                  <Td className="whitespace-nowrap text-fg-2 tnum">{cores(c.offer_cpu_milli || c.promised_cpu_milli)} cores</Td>
                  <Td num>{c.apps}</Td>
                  <Td className="whitespace-nowrap text-fg-3">{ago(c.last_seen)}</Td>
                  <Td className="text-right">
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${c.machine_name || c.name}`} onClick={(e) => { e.stopPropagation(); remove(c); }}>
                      <Trash2 />
                    </Button>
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

export function OrgMembers() {
  const { me } = useSession();
  const confirm = useConfirm();
  const org = usePoll(() => api<OrgDetail>("/api/v1/org"), 60000);
  const members = usePoll(() => api<Member[]>("/api/v1/org/members"), 10000);
  const d = org.data;
  const act = async (f: () => Promise<unknown>, done: string) => {
    try {
      await f();
      toast.success(done);
    } catch (e) {
      toast.error((e as Error).message);
    }
    members.reload();
  };
  const replace = async () => {
    const ok = await confirm({
      title: "Replace the invite link?",
      description: "People who joined stay. The old link stops working for anyone who has not used it yet.",
      confirmLabel: "Replace link",
    });
    if (!ok) return;
    try {
      await api("/api/v1/org/invite", { method: "POST" });
      toast.success("The invite link was replaced");
      org.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const remove = async (m: Member) => {
    const ok = await confirm({
      title: `Remove ${m.name}?`,
      description: `Their account is deleted and their apps stop. They can only come back through a new invite to ${d?.name ?? "the organization"}.`,
      confirmLabel: "Remove member",
      destructive: true,
      typeToConfirm: m.name,
    });
    if (ok) act(() => api(`/api/v1/org/members/${m.id}`, { method: "DELETE" }), `${m.name} was removed`);
  };
  return (
    <>
      <PageHeader title="Members" description="People who deploy on your organization's servers. Admins also run its servers and members." />
      <Card>
        <CardHeader title="Invite people" description={`Whoever signs up through this link joins ${d?.name ?? "your organization"} as a member.`} />
        <CardBody>{d ? <CopyField text={d.invite_url} label="Copy invite link" /> : <Skeleton className="h-10 w-full" />}</CardBody>
        <CardFooter>
          <span className="text-sm text-fg-3">People who joined stay when you replace the link.</span>
          <Button variant="secondary" size="sm" onClick={replace} disabled={!d}><RefreshCw />Replace the link</Button>
        </CardFooter>
      </Card>
      {members.error && <Notice tone="bad" title="Could not load the members" onRetry={members.reload}>{members.error}</Notice>}
      <Card>
        <CardHeader title="People" description={members.data ? `${members.data.length} ${members.data.length === 1 ? "person" : "people"}` : undefined} />
        <div className="mt-4">
          {members.loading ? (
            <TableSkeleton rows={3} cols={5} />
          ) : !(members.data ?? []).length ? (
            <EmptyState icon={<Users />} title="Nobody yet" description="Share the invite link above. People who sign up through it appear here." />
          ) : (
            <Table>
              <thead><tr><Th>Name</Th><Th>Role</Th><Th num>Apps</Th><Th>Joined</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
              <tbody>
                {(members.data ?? []).map((m) => {
                  const self = m.id === me?.user.id;
                  return (
                    <Tr key={m.id}>
                      <Td><Cell2 top={<>{m.name}{self && <Tag className="ml-2">You</Tag>}</>} sub={m.email} /></Td>
                      <Td>
                        <Select size="sm" label={`${m.name}'s role`} value={m.org_role ?? "member"} className="w-32"
                          options={[{ value: "member", label: "Member" }, { value: "admin", label: "Admin" }]}
                          onChange={(v) => act(() => api(`/api/v1/org/members/${m.id}`, { method: "PUT", body: { org_role: v } }), `${m.name} is now ${v === "admin" ? "an admin" : "a member"}`)} />
                      </Td>
                      <Td num>{m.apps}</Td>
                      <Td className="whitespace-nowrap text-fg-3">{day(m.created)}</Td>
                      <Td className="text-right">
                        {!self && (
                          <Button variant="ghost" size="icon-sm" aria-label={`Remove ${m.name}`} onClick={() => remove(m)}>
                            <Trash2 />
                          </Button>
                        )}
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </div>
      </Card>
    </>
  );
}

const hours = (h: number) => (h === 0 ? "0" : h < 0.01 ? "< 0.01" : h < 10 ? h.toFixed(2) : Math.round(h).toLocaleString());

// UsagePage: what apps used, from their leases. An admin sees everyone in
// their cloud, by person and by app; anyone else (or mine) their own apps.
export function UsagePage({ mine }: { mine?: boolean }) {
  const { me } = useSession();
  const u = me?.user;
  const everyone = !mine && (u?.is_admin || runsOrg(u));
  const r = usePoll(() => api<Usage[]>("/api/v1/usage" + (mine ? "?mine=1" : "")), 30000);
  const rows = r.data ?? [];
  const sum = (k: "core_hours" | "gb_hours" | "minutes" | "running", of = rows) => of.reduce((a, x) => a + x[k], 0);
  const people = [...new Set(rows.map((x) => x.owner))].map((owner) => {
    const of = rows.filter((x) => x.owner === owner);
    return { owner, apps: of.length, running: sum("running", of), core: sum("core_hours", of), gb: sum("gb_hours", of), copyHours: sum("minutes", of) / 60 };
  });
  return (
    <>
      <PageHeader title={everyone ? "Usage" : "My usage"}
        description={inOrg(u) ? "Apps in an organization cost no credits: this is the record of what each one used." : "How long your apps' copies ran, and the CPU and memory they held meanwhile."} />
      <Stats>
        <Stat label="CPU core-hours" value={hours(sum("core_hours"))} loading={r.loading} />
        <Stat label="Memory GB-hours" value={hours(sum("gb_hours"))} loading={r.loading} />
        <Stat label="Copy-hours" value={hours(sum("minutes") / 60)} loading={r.loading} />
        <Stat label="Copies running now" value={sum("running")} loading={r.loading} />
      </Stats>
      {r.error && <Notice tone="bad" title="Could not load usage" onRetry={r.reload}>{r.error}</Notice>}
      {everyone && people.length > 0 && (
        <Card>
          <CardHeader title="By person" />
          <div className="mt-4">
            <Table>
              <thead><tr><Th>Person</Th><Th num>Apps</Th><Th num>Running copies</Th><Th num>Copy-hours</Th><Th num>CPU core-hours</Th><Th num>Memory GB-hours</Th></tr></thead>
              <tbody>
                {people.map((p) => (
                  <Tr key={p.owner}>
                    <Td className="font-medium">{p.owner || <span className="font-normal text-fg-3">Removed member</span>}</Td><Td num>{p.apps}</Td><Td num>{p.running}</Td>
                    <Td num>{hours(p.copyHours)}</Td><Td num>{hours(p.core)}</Td><Td num>{hours(p.gb)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        </Card>
      )}
      <Card>
        <CardHeader title="By app" />
        <div className="mt-4">
          {r.loading ? (
            <TableSkeleton rows={3} cols={6} />
          ) : !rows.length ? (
            <EmptyState icon={<Activity />} title="Nothing used yet" description="Usage starts when an app's copy runs." />
          ) : (
            <Table>
              <thead><tr><Th>App</Th>{everyone && <Th>Owner</Th>}{u?.is_admin && <Th>Cloud</Th>}<Th>Size a copy</Th><Th num>Copies</Th><Th num>Copy-hours</Th><Th num>CPU core-hours</Th><Th num>Memory GB-hours</Th></tr></thead>
              <tbody>
                {rows.map((x, i) => (
                  <Tr key={i}>
                    <Td><span className="font-medium">{x.app}</span>{x.removed && <Tag className="ml-2">Deleted</Tag>}</Td>
                    {everyone && <Td className="text-fg-2">{x.owner || <span className="text-fg-3">Removed member</span>}</Td>}
                    {u?.is_admin && <Td className="text-fg-2">{x.org || "Community"}</Td>}
                    <Td className="whitespace-nowrap text-fg-2 tnum">{cores(x.cpu_milli)} core · {mem(x.mem_mb)}</Td>
                    <Td num>{x.running ? <StatusBadge s="running" label={`${x.running} running`} /> : x.copies}</Td>
                    <Td num>{hours(x.minutes / 60)}</Td><Td num>{hours(x.core_hours)}</Td><Td num>{hours(x.gb_hours)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>
      </Card>
    </>
  );
}
