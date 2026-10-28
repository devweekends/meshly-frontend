import { FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, Deployment, Failover, Point, Pool } from "../api";
import { LineChart } from "../chart";
import { ago, cores, credits, mem, when } from "../format";
import { inOrg, useCloud, useSession } from "../session";
import { Chip, Empty, PageHead, Stat, Tabs, usePoll } from "../ui";

const modeText: Record<string, [string, string]> = {
  spot: ["Spot", "One copy. If its machine goes away the app restarts elsewhere (seconds to minutes). Cheapest."],
  standby: ["Standby", "One copy serves, a warm copy waits on another provider's machine and takes over in seconds."],
  active: ["Active", "Several copies serve at once; losing one keeps the app up. Costs one copy each."],
};

// Cost, as the control plane bills it (createWorkload, leases.go): a copy pays
// 1 credit a minute for every ¼ core or 256 MB its size reserves, whichever
// needs more; a warm standby copy a quarter of that.
const unitsFor = (cpuMilli: number, memMB: number) => Math.max(1, Math.ceil(cpuMilli / 250), Math.ceil(memMB / 256));
const perHour = (units: number, mode: string, replicas: number) =>
  units * 60 * (mode === "active" ? replicas : 1) + (mode === "standby" ? units * 15 : 0);

// --- overview: the cloud's free capacity and your apps

export function DeployHome() {
  const { cloud, name } = useCloud();
  const pool = usePoll(() => api<Pool>("/api/v1/pool"), 5000);
  const deps = usePoll(() => api<Deployment[]>("/api/v1/deployments"), 4000);
  const p = pool.data;
  return (
    <>
      <PageHead title="My deployments" sub={`Your apps, and what ${cloud === "all" ? "every cloud has" : cloud === "community" ? "the community cloud has" : name + "'s servers have"} free for them.`}>
        <Link className="btn" to="/deploy/new">New deployment</Link>
      </PageHead>
      <div className="stats">
        <Stat value={p ? p.machines : "—"} label="machines taking work" />
        <Stat value={p ? mem(p.mem_free_mb) : "—"} label={p ? `memory free, of ${mem(p.mem_total_mb)} shared` : "memory free"} />
        {p && Object.entries(p.fits).sort((a, b) => p.sizes[a[0]].cpu_milli - p.sizes[b[0]].cpu_milli).map(([size, n]) => (
          <Stat key={size} value={n} label={`${size} apps would fit now`} />
        ))}
      </div>
      <div className="card flush">
        {deps.data && deps.data.length === 0 ? (
          <Empty>No apps yet. <Link to="/deploy/new">Deploy your first image</Link>: it gets a public URL at once.</Empty>
        ) : (
          <DeploymentTable deps={deps.data ?? []} />
        )}
      </div>
      {deps.error && <div className="err">{deps.error}</div>}
    </>
  );
}

export function DeploymentTable({ deps, owner }: { deps: Deployment[]; owner?: boolean }) {
  const nav = useNavigate();
  const { me } = useSession();
  const paid = !inOrg(me?.user); // nobody pays inside an organization
  return (
    <table>
      <thead>
        <tr>
          <th>App</th><th>Status</th><th>Mode</th><th>Size</th><th>Copies</th>{owner && <th>Owner</th>}{me?.user.is_admin && <th>Cloud</th>}{paid && <th className="num">Credits</th>}
        </tr>
      </thead>
      <tbody>
        {deps.map((d) => (
          <tr key={d.name} className="link" onClick={() => nav(`/deploy/${d.name}`)}>
            <td><b>{d.name}</b><div className="small muted mono">{d.image}</div></td>
            <td><Chip s={d.status} />{d.detail && <div className="small muted">{d.detail}</div>}</td>
            <td>{modeText[d.mode]?.[0] ?? d.mode}{d.mode === "active" && ` × ${d.replicas}`}</td>
            <td>{d.size}<div className="small muted">{cores(d.cpu_milli)} core · {mem(d.mem_mb)}</div></td>
            <td>{d.copies.filter((c) => ["running", "starting", "assigned"].includes(c.state)).map((c) => (
              <span key={c.id} style={{ marginRight: 4 }}><Chip s={c.role} label={`${c.role} · ${c.machine}`} /></span>
            ))}</td>
            {owner && <td className="small">{d.owner}</td>}
            {me?.user.is_admin && <td className="small">{d.org_name || "community"}</td>}
            {paid && <td className="num">{credits(d.credits)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// --- new deployment: a short wizard, like a cloud console's "create resource"

export function DeployNew() {
  const { me } = useSession();
  const { target, targetName } = useCloud();
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [port, setPort] = useState(80);
  const [size, setSize] = useState("small");
  const [customCores, setCustomCores] = useState(0.5);
  const [customMem, setCustomMem] = useState(768);
  const [mode, setMode] = useState<"spot" | "standby" | "active">("standby");
  const [replicas, setReplicas] = useState(2);
  const [env, setEnv] = useState<[string, string][]>([["", ""]]);
  const [lease, setLease] = useState(0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const sizes = me?.sizes ?? {};
  const lim = me?.custom_size;
  const spec = size === "custom"
    ? { cpu_milli: Math.round(customCores * 1000), mem_mb: Math.round(customMem) }
    : { cpu_milli: sizes[size]?.cpu_milli ?? 250, mem_mb: sizes[size]?.mem_mb ?? 256 };
  const toOrg = target !== "community"; // organization apps are free, and may have a lease
  const cost = perHour(unitsFor(spec.cpu_milli, spec.mem_mb), mode, replicas);
  const envObj = Object.fromEntries(env.filter(([k]) => k.trim()).map(([k, v]) => [k.trim(), v]));

  const next = (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (step === 1) {
      if (!/^[a-z]([a-z0-9-]{0,28}[a-z0-9])?$/.test(name)) return setErr("Name: 1–30 lowercase letters, digits or dashes, starting with a letter. It becomes the app's address.");
      if (!image.trim()) return setErr("Enter an image, e.g. docker.io/library/nginx:1.27");
      if (!(port > 0 && port < 65536)) return setErr("Enter the port the container listens on.");
    }
    if (step === 2 && size === "custom" && lim) {
      if (!(spec.cpu_milli >= lim.min_cpu_milli && spec.cpu_milli <= lim.max_cpu_milli))
        return setErr(`CPU: ${cores(lim.min_cpu_milli)} to ${cores(lim.max_cpu_milli)} cores.`);
      if (!(spec.mem_mb >= lim.min_mem_mb && spec.mem_mb <= lim.max_mem_mb))
        return setErr(`Memory: ${lim.min_mem_mb} MB to ${mem(lim.max_mem_mb)}.`);
    }
    if (step === 3) {
      const bad = env.find(([k]) => k.trim() && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(k.trim()));
      if (bad) return setErr(`"${bad[0]}" is not a valid variable name.`);
    }
    if (step < 4) return setStep(step + 1);
    create();
  };
  const create = async () => {
    setBusy(true);
    try {
      await api("/api/v1/deployments", {
        method: "POST",
        body: { name, image: image.trim(), port, size, ...(size === "custom" ? spec : {}), mode, replicas, env: envObj, lease_minutes: lease },
      });
      nav(`/deploy/${name}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  const url = me?.app_url.replace("{name}", name || "your-app");

  return (
    <>
      <PageHead title="New deployment" sub={`Into ${targetName}${toOrg ? "'s servers" : ""}.`} crumbs={<Link to="/deploy">Deployments</Link>} />
      <form className="card form" onSubmit={next} style={{ maxWidth: 760 }}>
        <div className="steps">
          {["Basics", "Size & reliability", "Environment", "Review + create"].map((s, i) => (
            <span key={s} className={step === i + 1 ? "on" : ""}>{i + 1}. {s}</span>
          ))}
        </div>
        {step === 1 && (
          <>
            <label>Name<span className="hint">Becomes the address: {url}</span>
              <input value={name} onChange={(e) => setName(e.target.value.toLowerCase())} placeholder="my-api" autoFocus /></label>
            <label>Container image<span className="hint">Any public image, e.g. docker.io/library/nginx:1.27 or ghcr.io/you/api:v2</span>
              <input value={image} onChange={(e) => setImage(e.target.value)} placeholder="docker.io/traefik/whoami:v1.10" className="mono" /></label>
            <label>Port<span className="hint">The port your app listens on inside the container.</span>
              <input type="number" value={port} onChange={(e) => setPort(+e.target.value)} style={{ maxWidth: 160 }} /></label>
          </>
        )}
        {step === 2 && (
          <>
            <h3>Size</h3>
            <div className="options">
              {Object.entries(sizes).sort((a, b) => a[1].cpu_milli - b[1].cpu_milli).map(([k, s]) => (
                <button type="button" key={k} className={"option " + (size === k ? "on" : "")} onClick={() => setSize(k)}>
                  <b>{k}</b><span>{cores(s.cpu_milli)} core · {mem(s.mem_mb)}</span>
                </button>
              ))}
              <button type="button" className={"option " + (size === "custom" ? "on" : "")} onClick={() => setSize("custom")}>
                <b>custom</b><span>Set the CPU and memory yourself.</span>
              </button>
            </div>
            {size === "custom" && lim && (
              <div className="fields">
                <label>CPU (cores)<span className="hint">{cores(lim.min_cpu_milli)} to {cores(lim.max_cpu_milli)}</span>
                  <input type="number" min={lim.min_cpu_milli / 1000} max={lim.max_cpu_milli / 1000} step={0.05} value={customCores}
                    onChange={(e) => setCustomCores(+e.target.value)} /></label>
                <label>Memory (MB)<span className="hint">{lim.min_mem_mb} MB to {mem(lim.max_mem_mb)}{customMem >= 1024 ? ` · this is ${mem(customMem)}` : ""}</span>
                  <input type="number" min={lim.min_mem_mb} max={lim.max_mem_mb} step={64} value={customMem}
                    onChange={(e) => setCustomMem(+e.target.value)} /></label>
              </div>
            )}
            <h3>Reliability</h3>
            <div className="options">
              {(["spot", "standby", "active"] as const).map((m) => (
                <button type="button" key={m} className={"option " + (mode === m ? "on" : "")} onClick={() => setMode(m)}>
                  <b>{modeText[m][0]}</b><span>{modeText[m][1]}</span>
                </button>
              ))}
            </div>
            {mode === "active" && (
              <label>Copies<input type="number" min={2} max={5} value={replicas} onChange={(e) => setReplicas(Math.min(5, Math.max(2, +e.target.value)))} style={{ maxWidth: 120 }} /></label>
            )}
            {toOrg && (
              <label>Lease<span className="hint">Organization apps can hold capacity for a set time; the app stops when the lease ends.</span>
                <select value={lease} onChange={(e) => setLease(+e.target.value)} style={{ maxWidth: 240 }}>
                  <option value={0}>No end</option><option value={60}>1 hour</option><option value={120}>2 hours</option>
                  <option value={480}>8 hours</option><option value={1440}>1 day</option>
                </select></label>
            )}
            {toOrg ? (
              <p className="note">No credits: it runs on {targetName}'s own servers. What it uses is recorded for your organization's admin.</p>
            ) : (
              <p className="note">Estimated cost: <b>{cost} credits per hour</b> while it runs. A copy pays 1 credit a minute for every ¼ core or 256 MB it reserves, whichever needs more; a warm standby a quarter of that.</p>
            )}
          </>
        )}
        {step === 3 && (
          <>
            <p className="muted" style={{ margin: 0 }}>Variables your app reads at start, such as a database connection string. They are passed to the container as a file, never on its command line.</p>
            {env.map(([k, v], i) => (
              <div className="row" key={i}>
                <input placeholder="NAME" className="mono" value={k} onChange={(e) => setEnv(env.map((x, j) => (j === i ? [e.target.value, x[1]] : x)))} style={{ flex: 1 }} />
                <input placeholder="value" className="mono" value={v} onChange={(e) => setEnv(env.map((x, j) => (j === i ? [x[0], e.target.value] : x)))} style={{ flex: 2 }} />
                <button type="button" className="ghost" onClick={() => setEnv(env.length > 1 ? env.filter((_, j) => j !== i) : [["", ""]])} aria-label="Remove">✕</button>
              </div>
            ))}
            <div><button type="button" className="ghost" onClick={() => setEnv([...env, ["", ""]])}>Add variable</button></div>
          </>
        )}
        {step === 4 && (
          <dl className="kv">
            <dt>Name</dt><dd>{name}</dd>
            <dt>Address</dt><dd>{url}</dd>
            <dt>Image</dt><dd className="mono">{image}</dd>
            <dt>Port</dt><dd>{port}</dd>
            <dt>Size</dt><dd>{size} · {cores(spec.cpu_milli)} core · {mem(spec.mem_mb)}</dd>
            <dt>Reliability</dt><dd>{modeText[mode][0]}{mode === "active" ? ` × ${replicas}` : ""}</dd>
            <dt>Environment</dt><dd>{Object.keys(envObj).length ? Object.keys(envObj).join(", ") : "none"}</dd>
            {toOrg && <><dt>Lease</dt><dd>{lease ? `${lease / 60} h` : "no end"}</dd></>}
            <dt>Estimated cost</dt><dd>{toOrg ? "none (organization servers)" : `${cost} credits / hour`}</dd>
          </dl>
        )}
        {err && <div className="err" role="alert">{err}</div>}
        <div className="row" style={{ justifyContent: "space-between" }}>
          {step > 1 ? <button type="button" className="ghost" onClick={() => setStep(step - 1)}>Back</button> : <span />}
          <button disabled={busy}>{step < 4 ? "Next" : "Create"}</button>
        </div>
      </form>
    </>
  );
}

// --- one deployment

type Tab = "overview" | "metrics" | "logs" | "events" | "settings";

export function DeploymentPage() {
  const { name = "" } = useParams();
  const [tab, setTab] = useState<Tab>("overview");
  const dep = usePoll(() => api<Deployment>(`/api/v1/deployments/${name}`), 3000, [name]);
  const d = dep.data;
  if (dep.error && !d) return <div className="err">{dep.error}</div>;
  if (!d) return null;
  return (
    <>
      <PageHead title={<span className="row">{d.name} <Chip s={d.status} /></span>} crumbs={<Link to="/deploy">Deployments</Link>}
        sub={d.url ? <a href={d.url} target="_blank" rel="noreferrer">{d.url}</a> : undefined} />
      <Tabs<Tab> tabs={[["overview", "Overview"], ["metrics", "Metrics"], ["logs", "Logs"], ["events", "Events"], ["settings", "Settings"]]} value={tab} onChange={setTab} />
      {tab === "overview" && <Overview d={d} />}
      {tab === "metrics" && <Metrics d={d} />}
      {tab === "logs" && <Logs name={d.name} />}
      {tab === "events" && <FailoverTable fos={d.failovers ?? []} />}
      {tab === "settings" && <Settings d={d} />}
    </>
  );
}

function Overview({ d }: { d: Deployment }) {
  const live = d.copies.filter((c) => ["running", "starting", "assigned"].includes(c.state));
  return (
    <>
      {d.detail && <div className="card">{d.detail}</div>}
      <div className="stats">
        <Stat value={modeText[d.mode]?.[0] + (d.mode === "active" ? ` × ${d.replicas}` : "")} label="reliability" />
        <Stat value={d.size} label={`${cores(d.cpu_milli)} core · ${mem(d.mem_mb)} a copy`} />
        <Stat value={live.filter((c) => c.tunnel).length} label="copies serving visitors" />
        {!d.org_id && <Stat value={credits(d.credits)} label="credits spent" />}
        {d.lease_until ? <Stat value={when(d.lease_until)} label="lease ends" /> : null}
      </div>
      <div className="card flush">
        <table>
          <thead><tr><th>Copy</th><th>Role</th><th>Machine</th><th>State</th><th>Visitors</th><th>Started</th></tr></thead>
          <tbody>
            {d.copies.map((c) => (
              <tr key={c.id}>
                <td className="mono small">{c.id}</td>
                <td><Chip s={c.role} /></td>
                <td>{c.machine}</td>
                <td><Chip s={c.state} />{c.error && <div className="small err">{c.error}</div>}</td>
                <td>{c.tunnel ? "✓ tunnel open" : c.role === "standby" && c.state === "running" ? "warm, waiting" : "—"}</td>
                <td className="small muted">{c.started ? ago(c.started) : "—"}</td>
              </tr>
            ))}
            {!d.copies.length && <tr><td colSpan={6}><Empty>No copy placed yet.</Empty></td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Metrics({ d }: { d: Deployment }) {
  const [minutes, setMinutes] = useState(30);
  const m = usePoll(() => api<{ usage: Point[]; cpu_milli: number; mem_mb: number }>(`/api/v1/deployments/${d.name}/metrics?minutes=${minutes}`), 10000, [minutes]);
  const pts = m.data?.usage ?? [];
  const win = minutes * 60000;
  const sizeLine = (v: number): [number, number][] => [[Date.now() - win, v], [Date.now(), v]];
  return (
    <>
      <div className="row">
        <span className="muted small">Window</span>
        <select value={minutes} onChange={(e) => setMinutes(+e.target.value)}>
          <option value={30}>30 minutes</option><option value={360}>6 hours</option><option value={1440}>24 hours</option><option value={10080}>7 days</option>
        </select>
      </div>
      <div className="grid two">
        <div className="card"><h2>CPU (cores, all copies)</h2>
          <LineChart unit="" window={win} series={[
            { label: "used", color: "--accent", fill: true, pts: pts.map((p) => [p.t, p.cpu_milli / 1000]) },
            { label: "size limit per copy", color: "--you", dashed: true, pts: sizeLine(d.cpu_milli / 1000) },
          ]} /></div>
        <div className="card"><h2>Memory (MB, all copies)</h2>
          <LineChart unit="" window={win} series={[
            { label: "used", color: "--used", fill: true, pts: pts.map((p) => [p.t, p.mem_mb]) },
            { label: "size limit per copy", color: "--you", dashed: true, pts: sizeLine(d.mem_mb) },
          ]} /></div>
      </div>
    </>
  );
}

function Logs({ name }: { name: string }) {
  // follow=1: while this tab is open, the agents send new lines every few seconds.
  const logs = usePoll(() => api<{ instance: string; role: string; machine: string; state: string; logs: string; updated: number }[]>(`/api/v1/deployments/${name}/logs?follow=1`), 2500, [name]);
  return (
    <>
      <p className="note" style={{ margin: 0 }}>Live while this tab is open: new lines arrive every few seconds.</p>
      {(logs.data ?? []).map((l) => (
        <div className="card" key={l.instance}>
          <h2 className="row">{l.machine} <Chip s={l.role} /> <Chip s={l.state} /> <span className="small muted mono">{l.instance}</span></h2>
          <pre>{l.logs || "(no output yet)"}</pre>
        </div>
      ))}
      {logs.data && !logs.data.length && <div className="card"><Empty>No copy has written logs yet.</Empty></div>}
    </>
  );
}

export function FailoverTable({ fos }: { fos: Failover[] }) {
  if (!fos.length) return <div className="card"><Empty>No failovers: every copy that served kept serving.</Empty></div>;
  return (
    <div className="card flush">
      <table>
        <thead><tr><th>App</th><th>From</th><th>To</th><th>How</th><th>Why</th><th>When</th><th className="num">Back in</th></tr></thead>
        <tbody>
          {fos.map((f, i) => (
            <tr key={i}>
              <td>{f.app}</td><td>{f.from_machine}</td><td>{f.to_machine || "—"}</td><td>{f.how || "waiting for room"}</td>
              <td className="small">{f.reason}</td><td className="small muted">{ago(f.detected_at)}</td>
              <td className="num">{f.seconds != null && f.serving_at ? `${f.seconds.toFixed(1)} s` : <Chip s="waiting" label="not yet" />}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Settings({ d }: { d: Deployment }) {
  const nav = useNavigate();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    if (!confirm(`Delete ${d.name}? Its copies stop and its address frees up.`)) return;
    setBusy(true);
    await api(`/api/v1/deployments/${d.name}`, { method: "DELETE" }).catch(() => {});
    nav("/deploy");
  };
  return (
    <>
      <div className="card">
        <dl className="kv">
          <dt>Image</dt><dd className="mono">{d.image}</dd>
          <dt>Port</dt><dd>{d.port}</dd>
          <dt>Cloud</dt><dd>{d.org_name || "community"}</dd>
          <dt>Created</dt><dd>{when(d.created)}</dd>
          <dt>Environment</dt>
          <dd>
            {d.env ? (
              <>
                {Object.entries(d.env).map(([k, v]) => <div key={k} className="mono">{k}={show ? v : "••••••"}</div>)}
                <button className="link" onClick={() => setShow(!show)}>{show ? "Hide values" : "Show values"}</button>
              </>
            ) : "none"}
          </dd>
        </dl>
      </div>
      <div className="card">
        <h2>Delete this deployment</h2>
        <p className="muted" style={{ marginTop: 0 }}>Stops every copy and frees the name. Billing stops at once.</p>
        <button className="danger" onClick={remove} disabled={busy}>Delete {d.name}</button>
      </div>
    </>
  );
}
