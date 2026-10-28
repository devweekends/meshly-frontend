import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, Capacity, Member, OrgDetail, Usage } from "../api";
import { ago, cores, mem, when } from "../format";
import { inOrg, runsOrg, useSession } from "../session";
import { CapacityMem, Chip, CopyBlock, Empty, PageHead, Stat, usePoll } from "../ui";

// An organization's admin: its servers (joined with the server key through
// the CLI), its members (joined with the invite link), and what everyone used.

const taking = (c: Capacity) => c.status === "usable" || c.status === "used";

export function OrgServers() {
  const { me } = useSession();
  const nav = useNavigate();
  const org = usePoll(() => api<OrgDetail>("/api/v1/org"), 60000);
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity"), 4000);
  const d = org.data;
  const list = caps.data ?? [];
  const live = list.filter(taking);
  const replace = async () => {
    if (!confirm("Replace the server key? Servers that already joined stay; the old key stops working.")) return;
    await api("/api/v1/org/server-key", { method: "POST" });
    org.reload();
  };
  const remove = async (c: Capacity) => {
    if (!confirm(`Remove ${c.machine_name || c.name}? Its apps move to your other servers.`)) return;
    await api(`/api/v1/capacity/${c.id}`, { method: "DELETE" });
    caps.reload();
  };
  return (
    <>
      <PageHead title="Servers" sub={`${d?.name ?? "Your organization"}'s own pool: your members' apps run only on these servers.`} />
      <div className="card form">
        <h2 style={{ margin: 0 }}>Add a server</h2>
        <p className="muted" style={{ margin: 0 }}>
          On any Linux server with Podman and systemd, as root. Give these commands to whoever runs the server: it asks how much CPU and
          memory to share, and appears below once it joins.
        </p>
        {d && (
          <>
            <h3 style={{ margin: "4px 0 0" }}>1. Install the CLI</h3>
            {me?.downloads["ccloud-linux-amd64"] ? <CopyBlock text={d.download} /> : <p className="note" style={{ margin: 0 }}>This control plane has no CLI to download yet: build it with scripts/package-provider.sh.</p>}
            <h3 style={{ margin: "4px 0 0" }}>2. Join {d.name}</h3>
            <CopyBlock text={d.join_command} />
          </>
        )}
        <div className="row">
          <button className="ghost" onClick={replace}>Replace the key</button>
          <span className="note" style={{ margin: 0 }}>The key works for any number of servers until you replace it.</span>
        </div>
      </div>
      <div className="stats">
        <Stat value={live.length} label={`servers taking work, of ${list.length}`} />
        <Stat value={mem(live.reduce((a, c) => a + c.free_mem_mb, 0))} label={`memory free, of ${mem(live.reduce((a, c) => a + c.alloc_mem_mb, 0))} shared`} />
        <Stat value={list.reduce((a, c) => a + c.apps, 0)} label="app copies running" />
      </div>
      <div className="card flush">
        {caps.data && !list.length ? (
          <Empty>No server yet: run the two commands above on one.</Empty>
        ) : (
          <table>
            <thead><tr><th>Server</th><th>Status</th><th>Free memory</th><th>CPU shared</th><th>Apps</th><th>Last check-in</th><th /></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="link" onClick={() => nav(`/org/servers/${c.id}`)}>
                  <td><b>{c.machine_name || c.name}</b><div className="small muted">{c.os || "not joined yet"}</div></td>
                  <td><Chip s={c.status} />{c.detail && <div className="small muted">{c.detail}</div>}</td>
                  <td style={{ minWidth: 150 }}><CapacityMem c={c} /></td>
                  <td className="small">{cores(c.offer_cpu_milli || c.promised_cpu_milli)} cores</td>
                  <td>{c.apps}</td>
                  <td className="small muted">{ago(c.last_seen)}</td>
                  <td>
                    <button className="danger" onClick={(e) => { e.stopPropagation(); remove(c); }}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

export function OrgMembers() {
  const { me } = useSession();
  const org = usePoll(() => api<OrgDetail>("/api/v1/org"), 60000);
  const members = usePoll(() => api<Member[]>("/api/v1/org/members"), 10000);
  const [err, setErr] = useState("");
  const d = org.data;
  const act = async (f: () => Promise<unknown>) => {
    setErr("");
    try {
      await f();
    } catch (e) {
      setErr((e as Error).message);
    }
    members.reload();
  };
  const replace = async () => {
    if (!confirm("Replace the invite link? People who joined stay; the old link stops working.")) return;
    await api("/api/v1/org/invite", { method: "POST" });
    org.reload();
  };
  const remove = (m: Member) => {
    if (!confirm(`Remove ${m.name} from ${d?.name ?? "the organization"}? Their account is deleted and their apps stop.`)) return;
    act(() => api(`/api/v1/org/members/${m.id}`, { method: "DELETE" }));
  };
  return (
    <>
      <PageHead title="Members" sub="People who deploy on your organization's servers. Admins also run its servers and members." />
      <div className="card form">
        <h2 style={{ margin: 0 }}>Invite people</h2>
        <p className="muted" style={{ margin: 0 }}>Whoever signs up through this link joins {d?.name ?? "your organization"} as a member.</p>
        {d && <CopyBlock text={d.invite_url} />}
        <div className="row">
          <button className="ghost" onClick={replace}>Replace the link</button>
          <span className="note" style={{ margin: 0 }}>People who joined stay; the old link stops working.</span>
        </div>
      </div>
      {err && <div className="err" role="alert">{err}</div>}
      <div className="card flush">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th className="num">Apps</th><th>Joined</th><th /></tr></thead>
          <tbody>
            {(members.data ?? []).map((m) => (
              <tr key={m.id}>
                <td>{m.name}{m.id === me?.user.id && <span className="muted small"> (you)</span>}</td>
                <td className="small">{m.email}</td>
                <td>
                  <select value={m.org_role} aria-label={`${m.name}'s role`}
                    onChange={(e) => act(() => api(`/api/v1/org/members/${m.id}`, { method: "PUT", body: { org_role: e.target.value } }))}>
                    <option value="member">member</option>
                    <option value="admin">admin</option>
                  </select>
                </td>
                <td className="num">{m.apps}</td>
                <td className="small muted">{when(m.created)}</td>
                <td>{m.id !== me?.user.id && <button className="danger" onClick={() => remove(m)}>Remove</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
      <PageHead title={everyone ? "Usage" : "My usage"}
        sub={inOrg(u) ? "Apps in an organization cost no credits: this is the record of what each one used." : "How long your apps' copies ran, and the CPU and memory they held meanwhile."} />
      <div className="stats">
        <Stat value={hours(sum("core_hours"))} label="CPU core-hours" />
        <Stat value={hours(sum("gb_hours"))} label="memory GB-hours" />
        <Stat value={hours(sum("minutes") / 60)} label="copy-hours" />
        <Stat value={sum("running")} label="copies running now" />
      </div>
      {everyone && people.length > 0 && (
        <div className="card flush">
          <table>
            <thead><tr><th>Person</th><th className="num">Apps</th><th className="num">Running copies</th><th className="num">Copy-hours</th><th className="num">CPU core-hours</th><th className="num">Memory GB-hours</th></tr></thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.owner}>
                  <td>{p.owner || <span className="muted">removed member</span>}</td><td className="num">{p.apps}</td><td className="num">{p.running}</td>
                  <td className="num">{hours(p.copyHours)}</td><td className="num">{hours(p.core)}</td><td className="num">{hours(p.gb)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="card flush">
        {r.data && !rows.length ? <Empty>Nothing used yet: usage starts when an app's copy runs.</Empty> : (
          <table>
            <thead><tr><th>App</th>{everyone && <th>Owner</th>}{u?.is_admin && <th>Cloud</th>}<th>Size a copy</th><th className="num">Copies</th><th className="num">Copy-hours</th><th className="num">CPU core-hours</th><th className="num">Memory GB-hours</th></tr></thead>
            <tbody>
              {rows.map((x, i) => (
                <tr key={i}>
                  <td>{x.app}{x.removed && <span className="tag" style={{ marginLeft: 6 }}>deleted</span>}</td>
                  {everyone && <td className="small">{x.owner || <span className="muted">removed member</span>}</td>}
                  {u?.is_admin && <td className="small">{x.org || "community"}</td>}
                  <td className="small">{cores(x.cpu_milli)} core · {mem(x.mem_mb)}</td>
                  <td className="num">{x.running ? <Chip s="running" label={`${x.running} running`} /> : x.copies}</td>
                  <td className="num">{hours(x.minutes / 60)}</td><td className="num">{hours(x.core_hours)}</td><td className="num">{hours(x.gb_hours)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
