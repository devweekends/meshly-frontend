import { Globe, LockKeyhole, Trash2 } from "lucide-react";
import { FormEvent, lazy, useEffect, useState } from "react";
import { toast } from "sonner";
import { api, Sandbox, SandboxPreview } from "../api";
import { Button } from "../components/ui/button";
import { Dialog } from "../components/ui/dialog";
import { Notice } from "../components/ui/feedback";
import { Field, Input } from "../components/ui/input";
import { Tag } from "../components/ui/status";
import { Switch } from "../components/ui/switch";
import { mem, stamp, when } from "../format";
import { cn } from "../lib/utils";

// The parts of a sandbox that its list (sandboxes.tsx) and its own page
// (sandbox.tsx) both show.

// The terminal, loaded on its own: only people who open one download xterm.js.
export const SandboxTerminal = lazy(() => import("../components/terminal"));

export const ms = (iso?: string) => (iso ? Date.parse(iso) : undefined);

export const stateLabel: Record<string, string> = { starting: "Starting", running: "Running", pausing: "Pausing", paused: "Paused", ended: "Ended", failed: "Failed" };

// The badge's colour: pausing moves (as starting does), paused rests.
export const badgeOf = (s: Sandbox["state"]) => (s === "ended" ? "done" : s === "pausing" ? "starting" : s);

// What a person sees of a sandbox's end: why, in a few words.
export function endText(s: Sandbox) {
  if (s.state === "failed") return s.error || "It did not start";
  if (s.state === "ended") {
    if (s.end_reason === "timeout") return "Its time was up";
    if (s.end_reason === "no_credits") return "Credits ran out";
    if (s.end_reason === "paused_too_long") return "Paused too long";
    return "Deleted";
  }
  if (s.state === "starting") return s.progress?.detail || (s.progress?.step === "resume" ? "Resuming" : "Starting");
  if (s.state === "pausing") return "Saving its memory and disk";
  if (s.state === "paused") return `Paused${s.paused_mb ? `, ${mem(s.paused_mb)} saved` : ""} · ends ${stamp(ms(s.expires_at))} unless resumed`;
  if (s.on_timeout === "pause") return `Pauses ${stamp(ms(s.expires_at))}`;
  return `Ends ${stamp(ms(s.expires_at))}`;
}

// A sandbox that starts again if its machine dies (decision 0067), in its row.
export function restartText(s: Sandbox) {
  if (s.on_machine_loss !== "restart" || s.state === "ended" || s.state === "failed") return null;
  const again = s.restarts ? ` · started again ${s.restarts === 1 ? "once" : `${s.restarts} times`}` : "";
  return `Starts again elsewhere if its machine dies${again}`;
}

// A sandbox's internet, in its row: the websites it may reach, and the last
// names its machine's filter turned away (so its owner sees what to add).
export function NetCell({ s }: { s: Sandbox }) {
  const net = s.internet;
  const keys = s.secrets?.length ? (
    <p className="mt-0.5 text-[12px] text-fg-3" title="Secrets: their websites are reachable, and calls to them carry the key">
      <LockKeyhole className="mr-1 inline size-3" />{s.secrets.join(", ")}
    </p>
  ) : null;
  const from = s.outgoing_address ? (
    <p className="mt-0.5 font-mono text-[12px] text-fg-3" title="A fixed outgoing address: websites see its connections come from its gateway">
      From {s.outgoing_address}
    </p>
  ) : null;
  if (!net) return keys ?? <span className="text-fg-4">None</span>;
  const sites = net.allow.includes("*") ? "Every website" : net.allow.length === 1 ? net.allow[0] : `${net.allow[0]} +${net.allow.length - 1}`;
  const blocked = [...(net.blocked ?? [])].reverse();
  return (
    <div className="min-w-0">
      <span className="font-mono text-[12.5px] text-fg-2" title={net.allow.join("\n")}>{sites}</span>
      {blocked.length > 0 && (
        <p className="mt-0.5 text-[12px] text-warn-fg [overflow-wrap:anywhere]" title={`Turned away, newest first:\n${blocked.join("\n")}`}>
          Turned away: {blocked.slice(0, 3).join(", ")}{blocked.length > 3 ? ` +${blocked.length - 3}` : ""}
        </p>
      )}
      {from}
      {keys}
    </div>
  );
}

// useNow is the time now, again every second while the page shows: for
// countdowns.
export function useNow(every = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

// timeLeft says a length of time the way a countdown does: 1 h 4 min,
// 4 min 12 s, 9 s.
export function timeLeft(msLeft: number) {
  const s = Math.max(0, Math.round(msLeft / 1000));
  if (s >= 3600) return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
  if (s >= 60) return `${Math.floor(s / 60)} min ${s % 60} s`;
  return `${s} s`;
}

// EndCell is when a sandbox ends: a live countdown while it runs (amber in
// its last minute, so nobody is surprised by it ending), otherwise why and
// when it ended or will.
export function EndCell({ s }: { s: Sandbox }) {
  const now = useNow();
  const at = ms(s.expires_at);
  if (s.state !== "running" || !at) return <>{endText(s)}</>;
  const left = at - now;
  const verb = s.on_timeout === "pause" ? "Pauses" : "Ends";
  return (
    <span className={cn("tabular-nums", left < 60_000 ? "font-medium text-warn-fg" : "")} title={`${verb} ${when(at)}`}>
      {left <= 0 ? `${verb === "Pauses" ? "Pausing" : "Ending"} now` : `${verb} in ${timeLeft(left)}`}
    </span>
  );
}

// PreviewsDialog shares a sandbox's ports: each gets a link that anyone with
// it can open while the sandbox runs, to see the website or app its code
// started there.
export function PortsForm({ box, id, max, reload }: { box?: Sandbox; id: string; max: number; reload: () => void }) {
  const [port, setPort] = useState("");
  const [dev, setDev] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const previews: SandboxPreview[] = box?.previews ?? [];

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const n = Number(port);
    if (!Number.isInteger(n) || n < 1 || n > 65535) return setErr("A port is a number from 1 to 65535, such as 8000 or 5173.");
    setErr("");
    setBusy(true);
    try {
      const p = await api<SandboxPreview>(`/api/v1/sandboxes/${id}/previews`, { method: "POST", body: { port: n, dev } });
      toast.success(`Port ${p.port} is shared`);
      setPort("");
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const close = async (p: SandboxPreview) => {
    try {
      await api(`/api/v1/sandboxes/${id}/previews/${p.port}`, { method: "DELETE" });
      toast.success(`Port ${p.port} is no longer shared`);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div>
    {previews.length > 0 && (
      <ul className="mb-4 flex flex-col gap-2">
        {previews.map((p) => (
          <li key={p.port} className="flex items-center gap-2 rounded-md border border-border px-3 py-2">
            <span className="w-14 shrink-0 font-mono text-[12.5px] text-fg-2">:{p.port}</span>
            <a href={p.url} target="_blank" rel="noreferrer" className="link min-w-0 flex-1 truncate font-mono text-[12.5px]" title={p.url}>{p.url}</a>
            {p.dev && <Tag>dev</Tag>}
            <Button variant="ghost" size="icon-sm" onClick={() => close(p)} aria-label={`Stop sharing port ${p.port}`} title="Stop sharing"><Trash2 /></Button>
          </li>
        ))}
      </ul>
    )}
    <form onSubmit={add} noValidate className="flex flex-col gap-3">
      <div className="flex items-end gap-3">
        <Field label="Port" htmlFor="sbp-port" className="w-32">
          <Input id="sbp-port" value={port} onChange={(e) => setPort(e.target.value)} placeholder="8000" inputMode="numeric" autoComplete="off" />
        </Field>
        <Button type="submit" disabled={busy || previews.length >= max}><Globe />{busy ? "Sharing…" : "Share port"}</Button>
      </div>
      <label className="flex items-center gap-2 text-sm text-fg-2">
        <Switch checked={dev} onCheckedChange={setDev} aria-label="A dev server" />
        A dev server (Vite, webpack) that answers only localhost
      </label>
      {err && <Notice tone="bad">{err}</Notice>}
    </form>
    </div>
  );
}

// PreviewsDialog: the ports form, opened from a row of the list.
export function PreviewsDialog({ box, id, max, onClose, reload }: { box?: Sandbox; id: string; max: number; onClose: () => void; reload: () => void }) {
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={<>Shared ports of <span className="font-mono">{id}</span></>}
      description={`A shared port gets a link that anyone with it can open while the sandbox runs: the website or app a program in it serves on that port. Start the program first, listening on 0.0.0.0 or localhost. At most ${max} ports.`}
      footer={<Button variant="ghost" onClick={onClose}>Done</Button>}
    >
      <PortsForm box={box} id={id} max={max} reload={reload} />
    </Dialog>
  );
}
