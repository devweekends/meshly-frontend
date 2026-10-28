import { FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, Capacity, JoinInfo, Point } from "../api";
import { LineChart } from "../chart";
import { ago, cores, credits, dur, mem, when } from "../format";
import { useSession } from "../session";
import { CapacityMem, Chip, Empty, Lifecycle, PageHead, Stat, usePoll } from "../ui";

const taking = (c: Capacity) => c.status === "usable" || c.status === "used";

export function ProvideHome() {
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity?mine=1"), 4000);
  const list = caps.data ?? [];
  const sum = (k: keyof Capacity, of = list) => of.reduce((a, c) => a + ((c[k] as number) || 0), 0);
  const nav = useNavigate();
  return (
    <>
      <PageHead title="My machines" sub="Capacity you share. Your own programs always come first: apps run at the lowest priority and leave when you need the memory.">
        <Link className="btn" to="/provide/add">Add a machine</Link>
      </PageHead>
      <div className="stats">
        <Stat value={credits(sum("earned"))} label="credits earned" />
        <Stat value={mem(sum("free_mem_mb"))} label={`memory free now, of ${mem(sum("alloc_mem_mb", list.filter(taking)))} shared`} />
        <Stat value={sum("apps")} label="app copies running" />
        <Stat value={dur(sum("pool_ms"))} label="time in the pool" />
      </div>
      <div className="card flush">
        {caps.data && !list.length ? (
          <Empty>Nothing shared yet. <Link to="/provide/add">Add a laptop or a server</Link>.</Empty>
        ) : (
          <table>
            <thead><tr><th>Machine</th><th>Status</th><th>Free memory</th><th>Apps</th><th>Last check-in</th><th className="num">Earned</th></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="link" onClick={() => nav(`/provide/${c.id}`)}>
                  <td><b>{c.machine_name || c.name}</b><div className="small muted">{c.os || "not joined yet"} · {c.org_name || "community"}</div></td>
                  <td><Chip s={c.status} />{c.detail && <div className="small muted">{c.detail}</div>}</td>
                  <td style={{ minWidth: 150 }}><CapacityMem c={c} /></td>
                  <td>{c.apps}</td>
                  <td className="small muted">{ago(c.last_seen)}</td>
                  <td className="num">{credits(c.earned)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

// AddMachine: a Windows laptop joins with the desktop app; a Linux server
// promises capacity here and joins with the CLI and a one-time key.
export function AddMachine() {
  const { me } = useSession();
  const [kind, setKind] = useState<"laptop" | "server">("laptop");
  const [name, setName] = useState("");
  const [cpu, setCpu] = useState(2);
  const [memGB, setMemGB] = useState(2);
  const [join, setJoin] = useState<JoinInfo | null>(null);
  const [capId, setCapId] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const promise = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const r = await api<{ capacity: Capacity; join: JoinInfo }>("/api/v1/capacity", {
        method: "POST", body: { name: name.trim(), cpu_milli: Math.round(cpu * 1000), mem_mb: Math.round(memGB * 1024) },
      });
      setJoin(r.join);
      setCapId(r.capacity.id);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <>
      <PageHead title="Add a machine" crumbs={<Link to="/provide">My machines</Link>} sub="Share spare CPU and memory. You earn credits for every minute apps run on it." />
      <div className="options" style={{ maxWidth: 760 }}>
        <button className={"option " + (kind === "laptop" ? "on" : "")} onClick={() => setKind("laptop")}>
          <b>A Windows laptop or PC</b><span>The desktop app sets everything up and shows live graphs.</span>
        </button>
        <button className={"option " + (kind === "server" ? "on" : "")} onClick={() => setKind("server")}>
          <b>A Linux server</b><span>One command with the CLI; runs as a system service.</span>
        </button>
      </div>
      {kind === "laptop" && (
        <div className="card" style={{ maxWidth: 760 }}>
          <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.9 }}>
            <li>{me?.downloads["Meshly.zip"] ? <a href="/download/Meshly.zip">Download the desktop app</a> : "Get the desktop app (Meshly.zip) from your admin"}, unzip it and open <b>Meshly.exe</b>.</li>
            <li>Log in as <b>{me?.user.email}</b>.</li>
            <li>Press <b>Share this laptop</b>. It promises the laptop's capacity, installs the agent in WSL and joins.</li>
          </ol>
          <p className="note">The laptop then appears in <Link to="/provide">My machines</Link> and moves from <i>promised</i> to <i>usable</i>.</p>
        </div>
      )}
      {kind === "server" && !join && (
        <form className="card form" onSubmit={promise} style={{ maxWidth: 760 }}>
          <h2>1. Promise capacity</h2>
          <label>Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="lab-server-1" required /></label>
          <div className="fields">
            <label>CPU cores<input type="number" min={0.25} step={0.25} value={cpu} onChange={(e) => setCpu(+e.target.value)} /></label>
            <label>Memory (GB)<input type="number" min={0.25} step={0.25} value={memGB} onChange={(e) => setMemGB(+e.target.value)} /></label>
          </div>
          <p className="note">The agent checks this against what the server really has and shares no more than that.</p>
          {err && <div className="err">{err}</div>}
          <div><button disabled={busy}>Promise and get a join key</button></div>
        </form>
      )}
      {kind === "server" && join && <JoinSteps join={join} capId={capId} />}
    </>
  );
}

function JoinSteps({ join, capId }: { join: JoinInfo; capId: string }) {
  const { me } = useSession();
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity?mine=1"), 3000);
  const c = caps.data?.find((x) => x.id === capId);
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard?.writeText(join.cli).then(() => setCopied(true)).catch(() => {});
  return (
    <div className="card form" style={{ maxWidth: 760 }}>
      <h2>2. Join the server</h2>
      <p className="muted" style={{ margin: 0 }}>On the server (Linux with Podman), as root:</p>
      {me?.downloads["ccloud-linux-amd64"] && (
        <pre>{`curl -fsSL ${join.server}/download/ccloud-linux-amd64 -o /usr/local/bin/ccloud && chmod +x /usr/local/bin/ccloud`}</pre>
      )}
      <pre>{join.cli}</pre>
      <div className="row">
        <button className="ghost" onClick={copy}>{copied ? "Copied" : "Copy command"}</button>
        <span className="note" style={{ margin: 0 }}>The key works once, until {when(join.expires_at)}.</span>
      </div>
      <h2 style={{ marginTop: 8 }}>3. Watch it join</h2>
      {c ? <Lifecycle status={c.status} /> : <span className="muted">…</span>}
      {c?.detail && <p className="note">{c.detail}</p>}
      {c && c.status !== "promised" && <Link to={`/provide/${c.id}`}>Open {c.machine_name || c.name}</Link>}
    </div>
  );
}

// MachinePage: one shared machine, for its provider; with server, one of an
// organization's servers, for its admin (servers join again with the server key).
export function MachinePage({ server }: { server?: boolean }) {
  const { id = "" } = useParams();
  const back = server ? <Link to="/org/servers">Servers</Link> : <Link to="/provide">My machines</Link>;
  const nav = useNavigate();
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity"), 4000, [id]);
  const c = caps.data?.find((x) => x.id === id);
  const [minutes, setMinutes] = useState(60);
  const m = usePoll(
    () => (c?.machine_id ? api<{ device: Point[]; apps: Point[] }>(`/api/v1/machines/${c.machine_id}/metrics?minutes=${minutes}`) : Promise.resolve(null)),
    10000, [c?.machine_id, minutes],
  );
  const [join, setJoin] = useState<JoinInfo | null>(null);
  if (!caps.data) return null;
  if (!c) return <Empty>This machine is not in this cloud. {back}</Empty>;
  const win = minutes * 60000;
  const dev = m.data?.device ?? [], apps = m.data?.apps ?? [];
  const newKey = async () => setJoin(await api<JoinInfo>(`/api/v1/capacity/${c.id}/key`, { method: "POST" }));
  const withdraw = async () => {
    if (!confirm(`${server ? "Remove" : "Stop sharing"} ${c.machine_name || c.name}? Its apps move to other machines.`)) return;
    await api(`/api/v1/capacity/${c.id}`, { method: "DELETE" });
    nav(server ? "/org/servers" : "/provide");
  };
  return (
    <>
      <PageHead title={c.machine_name || c.name} crumbs={back}
        sub={`${c.os || "not joined yet"} · ${c.org_name || "community cloud"}${c.provider ? ` · provided by ${c.provider}` : " · joined with the server key"}`} />
      <div className="card"><Lifecycle status={c.status} />{c.detail && <p className="note">{c.detail}</p>}</div>
      <div className="stats">
        <Stat value={taking(c) ? mem(c.free_mem_mb) : "—"} label={taking(c) ? `memory free, of ${mem(c.alloc_mem_mb)} shared` : "memory free (not taking work)"} />
        <Stat value={`${cores(c.offer_cpu_milli || c.promised_cpu_milli)} cores · ${mem(c.offer_mem_mb || c.promised_mem_mb)}`} label={c.hw_cpu_milli ? `shared, of ${cores(c.hw_cpu_milli)} cores · ${mem(c.hw_mem_mb ?? 0)}` : "promised"} />
        <Stat value={`${Math.round(c.busy_pct)}%`} label="CPU busy now (owner included)" />
        <Stat value={dur(c.pool_ms)} label="time in the pool" />
        {!server && <Stat value={credits(c.earned)} label="credits earned" />}
      </div>
      {c.machine_id && (
        <>
          <div className="row">
            <span className="muted small">Window</span>
            <select value={minutes} onChange={(e) => setMinutes(+e.target.value)}>
              <option value={60}>1 hour</option><option value={360}>6 hours</option><option value={1440}>24 hours</option><option value={10080}>7 days</option>
            </select>
          </div>
          <div className="grid two">
            <div className="card"><h2>CPU · whole machine vs apps</h2>
              <LineChart unit="%" max={100} window={win} series={[
                { label: "whole machine", color: "--you", pts: dev.map((p) => [p.t, p.cpu_pct]) },
                { label: "apps", color: "--accent", fill: true, pts: apps.map((p) => [p.t, p.cpu_pct]) },
              ]} /></div>
            <div className="card"><h2>Memory (GB)</h2>
              <LineChart unit="" window={win} series={[
                { label: "whole machine", color: "--you", pts: dev.map((p) => [p.t, p.mem_mb / 1024]) },
                { label: "apps", color: "--used", fill: true, pts: apps.map((p) => [p.t, p.mem_mb / 1024]) },
              ]} /></div>
          </div>
        </>
      )}
      {!server && (
        <div className="card">
          <h2>Join again</h2>
          <p className="muted" style={{ marginTop: 0 }}>A fresh one-time key, for a machine that was reinstalled or removed. The old machine leaves when the new one joins.</p>
          {join ? <pre>{join.cli}</pre> : <button className="ghost" onClick={newKey}>New join key</button>}
        </div>
      )}
      <div className="card">
        <h2>{server ? "Remove this server" : "Stop sharing"}</h2>
        <p className="muted" style={{ marginTop: 0 }}>The machine leaves the pool and its apps move elsewhere at once.{server && " To bring it back, join it again with the server key."}</p>
        <button className="danger" onClick={withdraw}>{server ? "Remove this server" : "Stop sharing this machine"}</button>
      </div>
    </>
  );
}
