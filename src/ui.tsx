import { ReactNode, useEffect, useRef, useState } from "react";
import { Capacity } from "./api";
import { mem } from "./format";

// Status chips: one color per meaning, the same everywhere.
const tone: Record<string, string> = {
  // capacity
  promised: "", provisioned: "info", usable: "ok", used: "used", offline: "bad",
  // deployments
  serving: "ok", starting: "info", waiting: "warn", retrying: "warn", failed: "bad", expired: "", done: "",
  // machines and copies
  online: "ok", unhealthy: "bad", running: "ok", assigned: "info", lost: "bad", evicted: "warn", stopped: "", exited: "",
  primary: "ok", standby: "info",
};

export function Chip({ s, label }: { s: string; label?: string }) {
  return <span className={"chip " + (tone[s] ?? "")}>{label ?? s}</span>;
}

export function Stat({ value, label }: { value: ReactNode; label: ReactNode }) {
  return (
    <div className="stat">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

export function PageHead({ title, sub, crumbs, children }: { title: ReactNode; sub?: ReactNode; crumbs?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        {crumbs && <div className="crumbs">{crumbs}</div>}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="row">{children}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: [T, string][]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map(([k, label]) => (
        <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}>
          {label}
        </button>
      ))}
    </div>
  );
}

// usePoll loads data now and every `every` ms while the page is open.
export function usePoll<T>(load: () => Promise<T>, every: number, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const loadRef = useRef(load);
  loadRef.current = load;
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    const run = () =>
      loadRef
        .current()
        .then((d) => live && (setData(d), setError("")))
        .catch((e) => live && setError(e.message));
    run();
    const t = setInterval(run, every);
    return () => {
      live = false;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, every]);
  return { data, error, reload: () => setTick((x) => x + 1) };
}

export function Lifecycle({ status }: { status: string }) {
  const steps = ["promised", "provisioned", "usable", "used"];
  const at = status === "offline" ? -1 : steps.indexOf(status);
  return (
    <div className="lifecycle" aria-label={`status: ${status}`}>
      {steps.map((s, i) => (
        <span key={s} style={{ display: "contents" }}>
          {i > 0 && <i />}
          <div className={i === at ? "on" : i < at ? "done" : ""}>{s}</div>
        </span>
      ))}
      <i />
      <div className={status === "offline" ? "on" : ""} style={status === "offline" ? { background: "var(--bad-soft)", color: "var(--bad)" } : {}}>
        offline
      </div>
    </div>
  );
}

// CopyBlock: a command or link to copy, such as a server's join command.
export function CopyBlock({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {});
  return (
    <div className="copy">
      <pre>{text}</pre>
      <button type="button" className="ghost" onClick={copy}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

// FreeMem: how much of the shared memory apps can still get. The bar fills
// with what is taken (by apps, or by the owner's own programs).
export function FreeMem({ free, total }: { free: number; total: number }) {
  const taken = Math.max(0, total - free);
  return (
    <div title={`${mem(free)} of ${mem(total)} free`}>
      <div className="bar">
        <i style={{ width: total ? `${Math.min(100, (100 * taken) / total)}%` : 0 }} />
      </div>
      <div className="small muted">
        {mem(free)} free of {mem(total)}
      </div>
    </div>
  );
}

// CapacityMem: a promise's free memory, or what it shares while it takes no work.
export function CapacityMem({ c }: { c: Capacity }) {
  if (c.status === "usable" || c.status === "used") return <FreeMem free={c.free_mem_mb} total={c.alloc_mem_mb} />;
  return <span className="small muted">{mem(c.alloc_mem_mb)} {c.status === "promised" ? "promised" : "shared, not taking work"}</span>;
}
