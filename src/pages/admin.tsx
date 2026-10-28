import { useState } from "react";
import { Link } from "react-router-dom";
import { api, Capacity, CapacityStatus, CloudSummary, Deployment, Failover, Lease, Org, TrendPoint, UserRow } from "../api";
import { LineChart, Series } from "../chart";
import { ago, cores, credits, mem, when } from "../format";
import { useSession } from "../session";
import { CapacityMem, Chip, Empty, FreeMem, PageHead, Stat, usePoll } from "../ui";
import { DeploymentTable, FailoverTable } from "./deploy";

const statuses: CapacityStatus[] = ["promised", "provisioned", "usable", "used", "offline"];
const statusColor: Record<string, string> = { promised: "--you", provisioned: "--info", usable: "--ok", used: "--used", offline: "--bad" };

// Overview: each cloud's capacity through its lifecycle (what the mentor asked
// to watch at every step), what runs on it, and trends over time. The
// platform admin sees every cloud; an organization's admin sees theirs.
export function AdminOverview() {
  const { me } = useSession();
  const platform = !!me?.user.is_admin;
  const ov = usePoll(() => api<{ clouds: CloudSummary[]; failovers: number }>("/api/v1/admin/overview"), 4000);
  const tr = usePoll(() => api<{ mem_mb: Record<string, TrendPoint[]>; deployments: Record<string, TrendPoint[]> }>("/api/v1/admin/trends?minutes=360"), 60000);
  return (
    <>
      <PageHead title={platform ? "Platform overview" : `${me?.user.org_name} overview`}
        sub={platform ? "Capacity by status in each cloud, updated live." : "Your servers by status, their memory and your members' apps, updated live."} />
      {(ov.data?.clouds ?? []).map((c) => (
        <div className="card" key={c.org_id || "community"}>
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>{c.cloud === "community" ? "Community cloud" : c.cloud}</h2>
            <span className="muted small">{c.members} {c.members === 1 ? "person" : "people"} · {c.machines} {c.machines === 1 ? "machine" : "machines"} taking part</span>
          </div>
          <div className="stats five">
            {statuses.map((s) => (
              <div className="stat" key={s}>
                <b>{c.capacity[s] ?? 0}</b>
                <Chip s={s} />
                <span>{mem(c.mem_mb[s] ?? 0)}</span>
              </div>
            ))}
          </div>
          <div className="grid" style={{ marginTop: 14 }}>
            <div>
              <h3>Free memory</h3>
              <FreeMem free={c.mem_free_mb} total={(c.mem_mb.usable ?? 0) + (c.mem_mb.used ?? 0)} />
            </div>
            <div>
              <h3>Apps</h3>
              <div className="row">{Object.entries(c.deployments).map(([s, n]) => <Chip key={s} s={s} label={`${n} ${s}`} />)}
                {!Object.keys(c.deployments).length && <span className="muted small">none</span>}</div>
            </div>
          </div>
        </div>
      ))}
      {ov.data && ov.data.failovers > 0 && (
        <div className="card"><Chip s="warn" label={`${ov.data.failovers} failover(s) waiting for room`} /> <Link to={platform ? "/admin/failovers" : "/org/deployments"}>{platform ? "See failovers" : "See the apps"}</Link></div>
      )}
      <div className="grid two">
        <div className="card"><h2>Memory shared by status (GB) · 6 h</h2>
          <LineChart unit="" window={6 * 3600000} series={trend(tr.data?.mem_mb, statusColor, 1 / 1024)} /></div>
        <div className="card"><h2>Apps by status · 6 h</h2>
          <LineChart unit="" window={6 * 3600000} series={trend(tr.data?.deployments, { serving: "--ok", waiting: "--warn", starting: "--info", failed: "--bad", expired: "--you", active: "--ok" })} /></div>
      </div>
      {tr.error && <p className="note">Trends come from VictoriaMetrics: {tr.error}</p>}
    </>
  );
}

function trend(data: Record<string, TrendPoint[]> | undefined, colors: Record<string, string>, scale = 1): Series[] {
  return Object.entries(data ?? {}).map(([k, pts]) => ({ label: k || "all", color: colors[k] ?? "--accent", pts: pts.map((p) => [p.t, p.v * scale] as [number, number]) }));
}

export function AdminCapacity() {
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity"), 4000);
  const [filter, setFilter] = useState<string>("");
  const list = (caps.data ?? []).filter((c) => !filter || c.status === filter);
  const remove = async (c: Capacity) => {
    if (!c.machine_id || !confirm(`Remove ${c.machine_name} from the pool? Its apps move elsewhere.`)) return;
    await api(`/api/v1/admin/machines/${c.machine_id}`, { method: "DELETE" });
    caps.reload();
  };
  return (
    <>
      <PageHead title="Capacity" sub="Every promise and its machine: promised → provisioned → usable → used → offline." />
      <div className="row">
        <button className={filter ? "ghost" : ""} onClick={() => setFilter("")}>All {caps.data?.length ?? ""}</button>
        {statuses.map((s) => (
          <button key={s} className={filter === s ? "" : "ghost"} onClick={() => setFilter(s)}>
            {s} {(caps.data ?? []).filter((c) => c.status === s).length}
          </button>
        ))}
      </div>
      <div className="card flush">
        {!list.length ? <Empty>Nothing here.</Empty> : (
          <table>
            <thead><tr><th>Machine</th><th>Provider</th><th>Cloud</th><th>Status</th><th>Free memory</th><th>OS</th><th>Last check-in</th><th className="num">Earned</th><th /></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id}>
                  <td><b>{c.machine_name || c.name}</b><div className="small muted mono">{c.machine_id || c.id}</div></td>
                  <td className="small">{c.provider || <span className="muted">server key</span>}</td>
                  <td className="small">{c.org_name || "community"}</td>
                  <td><Chip s={c.status} />{c.detail && <div className="small muted">{c.detail}</div>}</td>
                  <td style={{ minWidth: 150 }}><CapacityMem c={c} /></td>
                  <td className="small">{c.os || "—"}</td>
                  <td className="small muted">{ago(c.last_seen)}</td>
                  <td className="num">{credits(c.earned)}</td>
                  <td>{c.machine_id && c.status !== "offline" && <button className="danger" onClick={() => remove(c)}>Remove</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

export function AdminDeployments() {
  const deps = usePoll(() => api<Deployment[]>("/api/v1/deployments?all=1"), 4000);
  return (
    <>
      <PageHead title="Deployments" sub="Every app in this cloud, with its copies and where they run." />
      <div className="card flush">{deps.data && !deps.data.length ? <Empty>No apps yet.</Empty> : <DeploymentTable deps={deps.data ?? []} owner />}</div>
    </>
  );
}

export function AdminLeases() {
  const leases = usePoll(() => api<Lease[]>("/api/v1/leases"), 10000);
  return (
    <>
      <PageHead title="Leases" sub="Who used which machine's CPU and memory, from when to when, and what it cost." />
      <div className="card flush">
        {leases.data && !leases.data.length ? <Empty>No leases yet: they start when an app's copy runs.</Empty> : (
          <table>
            <thead><tr><th>App</th><th>Role</th><th>Machine</th><th>Consumer</th><th>Provider</th><th>Cloud</th><th>Size</th><th>From</th><th>To</th><th className="num">Credits</th></tr></thead>
            <tbody>
              {(leases.data ?? []).map((l) => (
                <tr key={l.id}>
                  <td>{l.app}</td><td><Chip s={l.role} /></td><td>{l.machine}</td><td className="small">{l.consumer}</td><td className="small">{l.provider}</td>
                  <td className="small">{l.org || "community"}</td><td className="small">{cores(l.cpu_milli)} core · {mem(l.mem_mb)}</td>
                  <td className="small muted">{when(l.start)}</td><td className="small muted">{l.end ? when(l.end) : <Chip s="running" label="open" />}</td>
                  <td className="num">{credits(l.credits)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

export function AdminFailovers() {
  const fos = usePoll(() => api<Failover[]>("/api/v1/failovers"), 4000);
  const done = (fos.data ?? []).filter((f) => f.serving_at && f.seconds != null);
  const avg = done.length ? done.reduce((a, f) => a + (f.seconds ?? 0), 0) / done.length : 0;
  return (
    <>
      <PageHead title="Failovers" sub="When a serving copy was lost, how the app came back, and how long it took." />
      <div className="stats">
        <Stat value={fos.data?.length ?? "—"} label="failovers" />
        <Stat value={done.length ? `${avg.toFixed(1)} s` : "—"} label="average time back to serving" />
        <Stat value={done.length ? `${Math.min(...done.map((f) => f.seconds ?? 0)).toFixed(1)} s` : "—"} label="fastest" />
      </div>
      <FailoverTable fos={fos.data ?? []} />
    </>
  );
}

export function AdminUsers() {
  const users = usePoll(() => api<UserRow[]>("/api/v1/admin/users"), 15000);
  const { me } = useSession();
  const set = async (u: UserRow, body: Record<string, unknown>) => {
    await api("/api/v1/admin/users", { method: "PUT", body: { user_id: u.id, ...body } });
    users.reload();
  };
  return (
    <>
      <PageHead title="People" sub="Everyone in this cloud, their role and credits." />
      <div className="card flush">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Cloud</th><th>Role</th><th>Platform admin</th><th className="num">Balance</th><th>Joined</th></tr></thead>
          <tbody>
            {(users.data ?? []).map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td><td className="small">{u.email}</td><td className="small">{u.org_name || "community"}</td>
                <td>{u.org_id ? <span className="small">organization {u.org_role}</span> : (
                  <select value={u.role} onChange={(e) => set(u, { role: e.target.value })}><option value="consumer">consumer</option><option value="provider">provider</option></select>
                )}</td>
                <td><input type="checkbox" checked={u.is_admin} disabled={u.id === me?.user.id} onChange={(e) => set(u, { admin: e.target.checked })} aria-label="admin" /></td>
                <td className="num">{credits(u.credits.balance)}</td>
                <td className="small muted">{when(u.created)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// AdminOrgs: every organization. They are created at sign-up by whoever runs
// them; picking one in the top bar shows its cloud.
export function AdminOrgs() {
  const orgs = usePoll(() => api<Org[]>("/api/v1/orgs"), 15000);
  const { switchCloud } = useSession();
  return (
    <>
      <PageHead title="Organizations" sub="Each organization has its own cloud: its servers run only its members' apps. People create one when they sign up." />
      <div className="card flush">
        {orgs.data && !orgs.data.length ? <Empty>No organization yet.</Empty> : (
          <table>
            <thead><tr><th>Name</th><th className="num">People</th><th className="num">Servers</th><th>Id</th><th /></tr></thead>
            <tbody>{(orgs.data ?? []).map((o) => (
              <tr key={o.id}>
                <td>{o.name}</td><td className="num">{o.members}</td><td className="num">{o.machines}</td><td className="mono small">{o.id}</td>
                <td><button className="ghost" onClick={() => switchCloud(o.id)}>Look at its cloud</button></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
