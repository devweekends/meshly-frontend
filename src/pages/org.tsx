import { Activity, RefreshCw, Server, Trash2, UserRound, Users } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api, Capacity, Member, OrgDetail, OrgRole, ServerKey, Usage } from "../api";
import { CapacityMemory, taking } from "../components/capacity";
import { PageHeader, Stat, Stats, StepList } from "../components/page";
import { SectionHeader } from "../components/section";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardFooter, CardHeader } from "../components/ui/card";
import { Segmented } from "../components/ui/choice";
import { useConfirm } from "../components/ui/confirm";
import { CopyField, InlineCopy } from "../components/ui/copy";
import { EmptyState, Notice, Skeleton, TableSkeleton } from "../components/ui/feedback";
import { Select } from "../components/ui/select";
import { StatusBadge, Tag } from "../components/ui/status";
import { Cell2, PersonCell, Table, Td, Th, Tr } from "../components/ui/table";
import { Tooltip } from "../components/ui/tooltip";
import { ago, cores, day, mem } from "../format";
import { usePoll } from "../lib/poll";
import { inOrg, runsOrg, useSession } from "../session";

// An organization. Its admin sees every server (whoever's key it joined with),
// every person (members, who bring servers, and consumers, who deploy: each
// joined through their invite link) and what everyone used. A member sees the
// servers they joined with their own key; the admin may bring servers too.
// The API calls members "maintainers" and consumers "members".

// ServerKeyCard: how a person adds their own servers, with their own key.
function ServerKeyCard({ description }: { description: string }) {
  const { me } = useSession();
  const confirm = useConfirm();
  const k = usePoll(() => api<ServerKey>("/api/v1/org/server-key"), 60000);
  const d = k.data;
  const replace = async () => {
    const ok = await confirm({
      title: "Replace your server key?",
      description: "Your servers that already joined stay. The old key stops working, so update any scripts that use it.",
      confirmLabel: "Replace key",
    });
    if (!ok) return;
    try {
      await api("/api/v1/org/server-key", { method: "POST" });
      toast.success("Your server key was replaced");
      k.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <Card>
      <CardHeader title="Add a server" description={description} />
      <CardBody className="p-6">
        {k.error ? (
          <Notice tone="bad" title="Could not load your server key" onRetry={k.reload}>{k.error}</Notice>
        ) : !d ? (
          <div className="flex flex-col gap-3"><Skeleton className="h-4 w-32" /><Skeleton className="h-10 w-full" /><Skeleton className="h-4 w-32" /><Skeleton className="h-10 w-full" /></div>
        ) : (
          <StepList
            steps={[
              {
                title: "Install the CLI",
                body: me?.downloads["meshly-linux-amd64"] ? <CopyField prompt text={d.download} label="Copy install command" /> : <p className="text-fg-3">This control plane has no CLI to download yet: build it with scripts/package-provider.sh.</p>,
              },
              { title: <>Join {d.org_name} with your key</>, body: <CopyField prompt text={d.join_command} label="Copy join command" /> },
            ]}
          />
        )}
      </CardBody>
      <CardFooter>
        <span className="text-sm text-fg-3">Your key works for any number of servers until you replace it. It is yours alone: don't share it.</span>
        <Button variant="secondary" size="sm" onClick={replace} disabled={!d}><RefreshCw />Replace my key</Button>
      </CardFooter>
    </Card>
  );
}

// ServersList: servers with their health and use; owners adds whose key each
// joined with. Rows open the server's page under base.
function ServersList({ list, loading, error, reload, base, owners }: {
  list: Capacity[];
  loading: boolean;
  error?: string;
  reload: () => void;
  base: string;
  owners?: boolean;
}) {
  const { me } = useSession();
  const nav = useNavigate();
  const confirm = useConfirm();
  const live = list.filter(taking);
  const remove = async (c: Capacity) => {
    const mine = c.provider === me?.user.email;
    const ok = await confirm({
      title: `Remove ${c.machine_name || c.name}?`,
      description: `Its apps move to the organization's other servers. To bring it back, join it again with ${mine ? "your" : `${c.provider_name || "its owner"}'s`} server key.`,
      confirmLabel: "Remove server",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/v1/capacity/${c.id}`, { method: "DELETE" });
      toast.success(`${c.machine_name || c.name} was removed`);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <>
      <Stats>
        <Stat label="Servers taking work" value={live.length} hint={`of ${list.length}`} loading={loading} />
        <Stat label="Memory free" value={mem(live.reduce((a, c) => a + c.free_mem_mb, 0))} hint={`of ${mem(live.reduce((a, c) => a + c.alloc_mem_mb, 0))} shared`} loading={loading} />
        <Stat label="App copies running" value={list.reduce((a, c) => a + c.apps, 0)} loading={loading} />
      </Stats>
      {error && <Notice tone="bad" title="Could not load the servers" onRetry={reload}>{error}</Notice>}
      <Card>
        {loading ? (
          <TableSkeleton rows={3} cols={owners ? 7 : 6} />
        ) : !list.length ? (
          <EmptyState icon={<Server />} title="No servers yet" description="Run the two commands above on a server. It shows up here as soon as it joins." />
        ) : (
          <Table>
            <thead><tr><Th>Server</Th>{owners && <Th>Maintained by</Th>}<Th>Status</Th><Th>Free memory</Th><Th>CPU shared</Th><Th num>Apps</Th><Th>Last check-in</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {list.map((c) => (
                <Tr key={c.id} onClick={() => nav(`${base}/${c.id}`)}>
                  <Td><Cell2 top={<Link to={`${base}/${c.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{c.machine_name || c.name}</Link>} sub={c.os || "Not joined yet"} /></Td>
                  {owners && (
                    <Td>
                      {c.provider ? (
                        <Cell2 top={<>{c.provider_name || c.provider}{c.provider === me?.user.email && <Tag className="ml-2">You</Tag>}</>} sub={c.provider} />
                      ) : (
                        <span className="text-fg-3">Nobody</span>
                      )}
                    </Td>
                  )}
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

// OrgServers: every server of the organization, for its admin, who can pick
// one person's.
export function OrgServers() {
  const { me } = useSession();
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity"), 4000);
  const [owner, setOwner] = useState("all");
  const all = caps.data ?? [];
  const owners = [...new Map(all.filter((c) => c.provider).map((c) => [c.provider, c.provider_name || c.provider])).entries()];
  const list = owner === "all" ? all : all.filter((c) => c.provider === owner);
  const org = me?.user.org_name ?? "Your organization";
  return (
    <>
      <PageHeader
        title="Servers"
        description={`${org}'s own pool: every server its people joined. Everyone's apps run only on these servers.`}
        actions={owners.length > 1 && (
          <Select size="sm" label="Whose servers" value={owner} onChange={setOwner} className="w-56"
            options={[{ value: "all", label: "Everyone's servers" }, ...owners.map(([email, name]) => ({ value: email, label: email === me?.user.email ? `${name} (you)` : name }))]} />
        )}
      />
      <ServerKeyCard description={`On any Linux server with Podman and systemd, as root: it asks how much CPU and memory to share and shows up below once it joins, as yours. Members add theirs with their own key: invite them under Members.`} />
      <ServersList list={list} loading={caps.loading} error={caps.error} reload={caps.reload} base="/org/servers" owners />
    </>
  );
}

// MyServers: a server maintainer's own servers, and their key to add more.
export function MyServers() {
  const { me } = useSession();
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity"), 4000);
  const org = me?.user.org_name ?? "your organization";
  return (
    <>
      <PageHeader title="My servers" description={`The servers you joined to ${org}. Everyone in ${org} deploys onto them, and onto its other servers.`} />
      <ServerKeyCard description="On any Linux server with Podman and systemd, as root: it asks how much CPU and memory to share and shows up below once it joins. Run it on each of your servers." />
      <ServersList list={caps.data ?? []} loading={caps.loading} error={caps.error} reload={caps.reload} base="/servers" />
    </>
  );
}

// What pages call each role: maintainers (who bring servers) are members, and
// members (who only deploy) are consumers.
const roleOptions: { value: OrgRole; label: string }[] = [
  { value: "member", label: "Consumer" },
  { value: "maintainer", label: "Member" },
  { value: "admin", label: "Admin" },
];

const roleDone: Record<OrgRole, string> = { member: "a consumer", maintainer: "a member", admin: "an admin" };

// InviteCard: one of the organization's invite links, which its admin can replace.
function InviteCard({ title, description, url, replacePath, onReplaced }: {
  title: string;
  description: string;
  url?: string;
  replacePath: string;
  onReplaced: () => void;
}) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const replace = async () => {
    const ok = await confirm({
      title: "Replace this invite link?",
      description: "People who joined stay. The old link stops working for anyone who has not used it yet.",
      confirmLabel: "Replace link",
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api(replacePath, { method: "POST" });
      toast.success("The invite link was replaced");
      onReplaced();
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <CardBody>{url ? <CopyField text={url} label="Copy invite link" /> : <Skeleton className="h-10 w-full" />}</CardBody>
      <CardFooter>
        <span className="text-sm text-fg-3">People who joined stay when you replace the link.</span>
        <Button variant="secondary" size="sm" onClick={replace} disabled={!url} loading={busy}><RefreshCw />Replace the link</Button>
      </CardFooter>
    </Card>
  );
}

// usePeople: the organization, its people, and what the admin does to them.
function usePeople() {
  const { me } = useSession();
  const confirm = useConfirm();
  const org = usePoll(() => api<OrgDetail>("/api/v1/org"), 60000);
  const people = usePoll(() => api<Member[]>("/api/v1/org/members"), 10000);
  const name = org.data?.name ?? "your organization";
  const act = async (f: () => Promise<unknown>, done: string) => {
    try {
      await f();
      toast.success(done);
    } catch (e) {
      toast.error((e as Error).message);
    }
    people.reload();
  };
  const setRole = async (m: Member, role: OrgRole) => {
    if (role === "member" && m.servers > 0) {
      const ok = await confirm({
        title: `Make ${m.name} a consumer?`,
        description: `Consumers bring no servers, so ${m.name}'s server key stops working. Their ${m.servers} ${m.servers === 1 ? "server stays" : "servers stay"} in the pool until you remove ${m.servers === 1 ? "it" : "them"} under Servers.`,
        confirmLabel: "Make consumer",
      });
      if (!ok) return;
    }
    act(() => api(`/api/v1/org/members/${m.id}`, { method: "PUT", body: { org_role: role } }), `${m.name} is now ${roleDone[role]}`);
  };
  const newKey = async (m: Member) => {
    const ok = await confirm({
      title: `Replace ${m.name}'s server key?`,
      description: `${m.name}'s servers that already joined stay. The old key stops working, so give ${m.name} the new join command.`,
      confirmLabel: "Replace key",
    });
    if (ok) act(() => api(`/api/v1/org/members/${m.id}/server-key`, { method: "POST" }), `${m.name} has a new server key`);
  };
  const remove = async (m: Member) => {
    const servers = m.servers ? ` Their ${m.servers === 1 ? "server leaves" : `${m.servers} servers leave`} the pool, and the apps on ${m.servers === 1 ? "it" : "them"} move to your other servers.` : "";
    const ok = await confirm({
      title: `Remove ${m.name}?`,
      description: `Their account is deleted and their apps stop.${servers} They can only come back through a new invite to ${name}.`,
      confirmLabel: "Remove person",
      destructive: true,
      typeToConfirm: m.name,
    });
    if (ok) act(() => api(`/api/v1/org/members/${m.id}`, { method: "DELETE" }), `${m.name} was removed`);
  };
  return { me, org, people, name, setRole, newKey, remove };
}

// PersonName, RoleSelect and RemoveButton: one person's cells in a people table.
function PersonName({ m, self }: { m: Member; self: boolean }) {
  return <PersonCell name={m.name} email={m.email} extra={self && <Tag className="ml-2">You</Tag>} />;
}

function RoleSelect({ m, onChange }: { m: Member; onChange: (v: OrgRole) => void }) {
  return <Select size="sm" label={`${m.name}'s role`} value={m.org_role ?? "member"} className="w-36" options={roleOptions} onChange={onChange} />;
}

function RemoveButton({ m, onClick }: { m: Member; onClick: () => void }) {
  return (
    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${m.name}`} onClick={onClick}>
      <Trash2 />
    </Button>
  );
}

// OrgMembers: the people who bring servers (the admin included), each with
// their own key, and the link that invites more.
export function OrgMembers() {
  const { me, org, people, name, setRole, newKey, remove } = usePeople();
  const list = (people.data ?? []).filter((m) => m.org_role === "admin" || m.org_role === "maintainer");
  return (
    <>
      <PageHeader title="Members" description={`The people who bring servers into ${name}, such as a lab's maintainer. Each has their own server key: servers that join with it are theirs.`} />
      <InviteCard
        title="Invite members"
        description={`Whoever signs up through this link joins ${name} as a member: they get their own server key, join their servers with it, and see them under My servers.`}
        url={org.data?.maintainer_url}
        replacePath="/api/v1/org/maintainer-invite"
        onReplaced={org.reload}
      />
      {people.error && <Notice tone="bad" title="Could not load the members" onRetry={people.reload}>{people.error}</Notice>}
      <Card>
        <CardHeader title="Members and their keys" description={people.data ? `${list.length} ${list.length === 1 ? "person" : "people"}. Give each one their own join command; it works on any number of their servers.` : undefined} />
        <div className="mt-4">
          {people.loading ? (
            <TableSkeleton rows={3} cols={6} />
          ) : !list.length ? (
            <EmptyState icon={<Users />} title="No members yet" description="Share the invite link above. People who sign up through it appear here, each with their own key." />
          ) : (
            <Table>
              <thead><tr><Th>Name</Th><Th>Role</Th><Th>Server key</Th><Th num>Servers</Th><Th num>Apps</Th><Th>Joined</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
              <tbody>
                {list.map((m) => {
                  const self = m.id === me?.user.id;
                  return (
                    <Tr key={m.id}>
                      <Td><PersonName m={m} self={self} /></Td>
                      <Td><RoleSelect m={m} onChange={(v) => setRole(m, v)} /></Td>
                      <Td>
                        {m.server_key ? (
                          <div className="flex items-center gap-1">
                            <code className="max-w-40 truncate font-mono text-xs text-fg-2" title={m.server_key}>{m.server_key}</code>
                            <InlineCopy text={m.join_command ?? m.server_key} label={`Copy ${m.name}'s join command`} />
                            <Tooltip content={`Replace ${m.name}'s key`}>
                              <Button variant="ghost" size="icon-sm" className="size-7" aria-label={`Replace ${m.name}'s key`} onClick={() => newKey(m)}>
                                <RefreshCw className="size-3.5" />
                              </Button>
                            </Tooltip>
                          </div>
                        ) : (
                          <span className="text-fg-3">None</span>
                        )}
                      </Td>
                      <Td num>{m.servers}</Td>
                      <Td num>{m.apps}</Td>
                      <Td className="whitespace-nowrap text-fg-3">{day(m.created)}</Td>
                      <Td className="text-right">{!self && <RemoveButton m={m} onClick={() => remove(m)} />}</Td>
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

// OrgConsumers: the people who only deploy apps, and the link that invites more.
export function OrgConsumers() {
  const { me, org, people, name, setRole, remove } = usePeople();
  const list = (people.data ?? []).filter((m) => m.org_role === "member");
  return (
    <>
      <PageHeader title="Consumers" description={`The people who deploy apps on ${name}'s servers, at no cost. They bring no servers and have no key.`} />
      <InviteCard
        title="Invite consumers"
        description={`Whoever signs up through this link joins ${name} as a consumer: they deploy apps on its servers and see their own apps, logs and usage.`}
        url={org.data?.invite_url}
        replacePath="/api/v1/org/invite"
        onReplaced={org.reload}
      />
      {people.error && <Notice tone="bad" title="Could not load the consumers" onRetry={people.reload}>{people.error}</Notice>}
      <Card>
        <CardHeader title="Consumers" description={people.data ? `${list.length} ${list.length === 1 ? "person" : "people"}` : undefined} />
        <div className="mt-4">
          {people.loading ? (
            <TableSkeleton rows={3} cols={5} />
          ) : !list.length ? (
            <EmptyState icon={<UserRound />} title="No consumers yet" description="Share the invite link above. People who sign up through it appear here." />
          ) : (
            <Table>
              <thead><tr><Th>Name</Th><Th>Role</Th><Th num>Apps</Th><Th>Joined</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
              <tbody>
                {list.map((m) => (
                  <Tr key={m.id}>
                    <Td><PersonName m={m} self={m.id === me?.user.id} /></Td>
                    <Td><RoleSelect m={m} onChange={(v) => setRole(m, v)} /></Td>
                    <Td num>{m.apps}</Td>
                    <Td className="whitespace-nowrap text-fg-3">{day(m.created)}</Td>
                    <Td className="text-right"><RemoveButton m={m} onClick={() => remove(m)} /></Td>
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

const hours = (h: number) => (h === 0 ? "0" : h < 0.01 ? "< 0.01" : h < 10 ? h.toFixed(2) : Math.round(h).toLocaleString());

// UsagePage: what apps used, from their leases. An admin sees everyone in
// their cloud, by person and by app; anyone else (or mine) their own apps.
export function UsagePage({ mine }: { mine?: boolean }) {
  const { me, cloud } = useSession();
  const [by, setBy] = useState<"person" | "app">("person");
  const u = me?.user;
  const everyone = !mine && (u?.is_admin || runsOrg(u));
  const r = usePoll(() => api<Usage[]>("/api/v1/usage" + (mine ? "?mine=1" : "")), 30000);
  const rows = r.data ?? [];
  const sum = (k: "core_hours" | "gb_hours" | "minutes" | "running", of = rows) => of.reduce((a, x) => a + x[k], 0);
  const people = [...new Set(rows.map((x) => x.owner))].map((owner) => {
    const of = rows.filter((x) => x.owner === owner);
    return { owner, apps: of.length, core: sum("core_hours", of), gb: sum("gb_hours", of), copyHours: sum("minutes", of) / 60 };
  });
  const about = inOrg(u) ? "Apps in an organization cost no credits: this is the record of what each one used." : everyone ? "How long everyone's apps ran, and what they held meanwhile." : "How long your apps ran, and what they held meanwhile.";
  const used = <><Th num>Running time</Th><Th num>CPU</Th><Th num className="hidden @[480px]:table-cell">Memory</Th></>;
  const usedBy = (copyHours: number, core: number, gb: number) => (
    <><Td num>{hours(copyHours)} <span className="text-fg-3">h</span></Td><Td num>{hours(core)} <span className="text-fg-3">core-h</span></Td><Td num className="hidden @[480px]:table-cell">{hours(gb)} <span className="text-fg-3">GB-h</span></Td></>
  );
  return (
    <>
      <SectionHeader title="My usage" description={about} />
      <Stats>
        <Stat label="Running time" value={hours(sum("minutes") / 60)} hint="hours, every copy added up" loading={r.loading} />
        <Stat label="CPU used" value={hours(sum("core_hours"))} hint="core-hours: 1 core for 1 hour" loading={r.loading} />
        <Stat label="Memory used" value={hours(sum("gb_hours"))} hint="GB-hours: 1 GB for 1 hour" loading={r.loading} />
      </Stats>
      {r.error && <Notice tone="bad" title="Could not load usage" onRetry={r.reload}>{r.error}</Notice>}
      {everyone && rows.length > 0 && <Segmented label="Add it up" value={by} onChange={setBy} options={[["person", "By person"], ["app", "By app"]]} />}
      <Card>
        {r.loading ? (
          <TableSkeleton rows={3} cols={4} />
        ) : !rows.length ? (
          <EmptyState icon={<Activity />} title="Nothing used yet" description={everyone ? "Usage starts when an app runs." : "Usage starts when one of your apps runs."} />
        ) : everyone && by === "person" ? (
          <Table>
            <thead><tr><Th>Person</Th><Th num className="hidden @[560px]:table-cell">Apps</Th>{used}</tr></thead>
            <tbody>
              {people.map((p) => (
                <Tr key={p.owner}>
                  <Td className="font-medium">{p.owner || <span className="font-normal text-fg-3">Removed member</span>}</Td><Td num className="hidden @[560px]:table-cell">{p.apps}</Td>
                  {usedBy(p.copyHours, p.core, p.gb)}
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Table>
            <thead><tr><Th>App</Th>{u?.is_admin && everyone && cloud === "all" && <Th className="hidden @[760px]:table-cell">Cloud</Th>}<Th className="hidden @[620px]:table-cell">Copies</Th>{used}</tr></thead>
            <tbody>
              {rows.map((x, i) => (
                <Tr key={i}>
                  <Td><Cell2 top={<span className="inline-flex items-center gap-2">{x.app}{x.removed && <Tag>Deleted</Tag>}</span>} sub={everyone ? x.owner || "Removed member" : undefined} /></Td>
                  {u?.is_admin && everyone && cloud === "all" && <Td className="hidden text-fg-2 @[760px]:table-cell">{x.org || "Community"}</Td>}
                  <Td className="hidden whitespace-nowrap text-fg-2 @[620px]:table-cell"><Cell2 top={<span className="font-normal text-fg-2">{x.running ? `${x.running} running` : `${x.copies} ended`}</span>} sub={`${cores(x.cpu_milli)} core, ${mem(x.mem_mb)} each`} /></Td>
                  {usedBy(x.minutes / 60, x.core_hours, x.gb_hours)}
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
