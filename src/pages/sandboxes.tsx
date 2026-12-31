import { Bot, ExternalLink, FileText, Globe, Hammer, HardDrive, KeyRound, Layers, LockKeyhole, Pause, Pencil, Play, Plus, Square, SquareTerminal, Trash2, X } from "lucide-react";
import { FormEvent, lazy, Suspense, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, Sandbox, SandboxInfo, SandboxKey, SandboxMachine, SandboxPreview, SandboxSecret, sandboxTerminalURL, SandboxVolume, YourSandboxTemplate } from "../api";
import { PageHeader, Stat, Stats } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { Segmented } from "../components/ui/choice";
import { useConfirm } from "../components/ui/confirm";
import { CopyField } from "../components/ui/copy";
import { Dialog } from "../components/ui/dialog";
import { EmptyState, Notice, Spinner, TableSkeleton } from "../components/ui/feedback";
import { Field, Input, Textarea } from "../components/ui/input";
import { Select } from "../components/ui/select";
import { StatusBadge, Tag } from "../components/ui/status";
import { Switch } from "../components/ui/switch";
import { Cell2, Table, Td, Th, Tr } from "../components/ui/table";
import { TabList, TabPanel, Tabs } from "../components/ui/tabs";
import { credits, mem, stamp, when } from "../format";
import { usePoll } from "../lib/poll";
import { inOrg, useSession } from "../session";

// Sandboxes (decision 0046): throw-away Linux microVMs that people's code (an
// AI agent, a notebook, a grader) starts through the sandbox API with a key
// made here. Each is restored from its template's snapshot in about a second,
// has no internet unless its code lists the websites it may reach (decision
// 0049), and ends when its time is up or its code deletes it. Its owner can
// open a root shell in one that runs (decision 0053), and pause one and resume
// it later where it was: its machine keeps its memory and its disk (0061).
// Secrets (0063): keys to other services that sandboxes use without holding
// them; their machine adds each to the calls made to its websites. Templates
// of the person's (0065): made from a Dockerfile, built once on a machine.
// Volumes (0066): disks that outlive sandboxes, kept on the machine that made
// them; a sandbox made with one has it at a folder. Each is copied off its
// machine every minute, and a sandbox can start again elsewhere when its
// machine dies (0067).

// The terminal, loaded on its own: only people who open one download xterm.js.
const SandboxTerminal = lazy(() => import("../components/terminal"));

const ms = (iso?: string) => (iso ? Date.parse(iso) : undefined);

const stateLabel: Record<string, string> = { starting: "Starting", running: "Running", pausing: "Pausing", paused: "Paused", ended: "Ended", failed: "Failed" };

// The badge's colour: pausing moves (as starting does), paused rests.
const badgeOf = (s: Sandbox["state"]) => (s === "ended" ? "done" : s === "pausing" ? "starting" : s);

// What a person sees of a sandbox's end: why, in a few words.
function endText(s: Sandbox) {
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
function restartText(s: Sandbox) {
  if (s.on_machine_loss !== "restart" || s.state === "ended" || s.state === "failed") return null;
  const again = s.restarts ? ` · started again ${s.restarts === 1 ? "once" : `${s.restarts} times`}` : "";
  return `Starts again elsewhere if its machine dies${again}`;
}

// A sandbox's internet, in its row: the websites it may reach, and the last
// names its machine's filter turned away (so its owner sees what to add).
function NetCell({ s }: { s: Sandbox }) {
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

export function SandboxesPage() {
  const { me } = useSession();
  const info = usePoll(() => api<SandboxInfo>("/api/v1/sandbox-info"), 30_000);
  const boxes = usePoll(() => api<Sandbox[]>("/api/v1/sandboxes"), 4000);
  const keys = usePoll(() => api<SandboxKey[]>("/api/v1/sandbox-keys"), 30_000);
  const yours = usePoll(() => api<{ templates: YourSandboxTemplate[] }>("/api/v1/sandbox-templates"), 5000);
  const confirm = useConfirm();
  const paid = !inOrg(me?.user);
  const live = (boxes.data ?? []).filter((b) => b.state === "starting" || b.state === "running");
  const paused = (boxes.data ?? []).filter((b) => b.state === "paused" || b.state === "pausing");
  const [busy, setBusy] = useState(""); // the sandbox a pause or resume waits on
  const [term, setTerm] = useState<string | null>(null); // the sandbox whose terminal is open
  const [share, setShare] = useState<string | null>(null); // the sandbox whose shared ports are open
  const canShare = !!info.data?.previews && (info.data?.preview_machines ?? 0) > 0;
  const termBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (term) termBox.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [term]);

  const end = async (b: Sandbox) => {
    const ok = await confirm({
      title: `End ${b.id}?`,
      description: "It stops at once and its files are gone. The code using it gets an error on its next call.",
      confirmLabel: "End sandbox",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/v1/sandboxes/${b.id}`, { method: "DELETE" });
      toast.success(`${b.id} was ended`);
      boxes.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  // Pause and resume (decision 0061): the code using it gets 409 paused until
  // it is resumed, and resuming carries on where it was.
  const pauseOrResume = async (b: Sandbox, pause: boolean) => {
    setBusy(b.id);
    try {
      await api(`/api/v1/sandboxes/${b.id}/${pause ? "pause" : "resume"}`, { method: "POST" });
      toast.success(pause ? `${b.id} is pausing: its machine saves its memory and disk` : `${b.id} is resuming where it was`);
      boxes.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <PageHeader
        title="Sandboxes"
        description="Throw-away Linux computers for AI agents and scripts. Your code starts one with the sandbox API, runs commands, moves files in and out, then ends it. Each runs in its own microVM and starts in about a second. It has no internet unless your code lists the websites it may reach."
      />
      <Stats>
        <Stat label="Running now" value={live.length} hint={info.data ? `up to ${info.data.max_live} at once` : undefined} loading={boxes.loading} />
        {paused.length > 0 && <Stat label="Paused" value={paused.length} hint={info.data ? `kept ${info.data.paused_keep_days} days, up to ${info.data.max_paused}` : undefined} />}
        <Stat label="Keys" value={keys.data?.length ?? 0} loading={keys.loading} />
        <Stat
          label="Machines ready"
          value={info.data?.machines ?? 0}
          hint={info.data ? `${info.data.internet_machines} of them give the internet` : "that can run yours now"}
          loading={info.loading}
        />
        {paid && <Stat label="Credits, last 24 hours" value={credits((boxes.data ?? []).reduce((n, b) => n + (b.credits ?? 0), 0))} loading={boxes.loading} />}
      </Stats>
      {info.data && info.data.machines === 0 && (
        <Notice tone="warn" title="No machine runs sandboxes yet">
          The platform's admin turns sandboxes on for machines they trust: a lab machine whose agent is up to date, under Sandboxes, Machines. Until then, making a sandbox answers 503.
        </Notice>
      )}
      <Card>
        <CardHeader title="Your sandboxes" description="Those running or paused now, and those that ended in the last 24 hours. A paused one keeps its memory and files on its machine and costs only that storage; resume it to carry on where it was." />
        {boxes.error && <Notice tone="bad" title="Could not load your sandboxes" onRetry={boxes.reload} className="m-4">{boxes.error}</Notice>}
        {boxes.loading ? (
          <TableSkeleton rows={3} cols={7} />
        ) : !boxes.data?.length ? (
          <EmptyState icon={<Bot />} title="No sandboxes yet" description="Make a key below, then start one from your code. They show here while they run." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Sandbox</Th>
                <Th>State</Th>
                <Th>Size</Th>
                <Th className="min-w-36">Internet</Th>
                <Th>Started</Th>
                <Th className="min-w-48">Ends</Th>
                <Th>Key</Th>
                {paid && <Th num>Credits</Th>}
                <Th className="w-28"><span className="sr-only">Terminal, ports, pause, resume and end</span></Th>
              </tr>
            </thead>
            <tbody>
              {boxes.data.map((b) => (
                <Tr key={b.id}>
                  <Td>
                    <Cell2 top={b.id} sub={b.template === "custom" ? b.image : b.template} mono />
                    {!!b.volumes?.length && (
                      <p className="mt-0.5 font-mono text-[12px] text-fg-3" title="Volumes: what it writes there is kept for later sandboxes">
                        <HardDrive className="mr-1 inline size-3" />
                        {b.volumes.map((v) => `${v.name} at ${v.path}`).join(", ")}
                      </p>
                    )}
                    {!!b.previews?.length && (b.state === "running" || b.state === "paused" || b.state === "pausing") && (
                      <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5">
                        {b.previews.map((p) => (
                          <a key={p.port} href={p.url} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-0.5 font-mono text-[12px]" title={p.url}>
                            :{p.port}<ExternalLink className="size-3" />
                          </a>
                        ))}
                      </div>
                    )}
                  </Td>
                  <Td><StatusBadge s={badgeOf(b.state)} label={stateLabel[b.state]} /></Td>
                  <Td className="whitespace-nowrap text-fg-2">{mem(b.memory_mb)} · {b.cpus} CPU</Td>
                  <Td><NetCell s={b} /></Td>
                  <Td className="whitespace-nowrap text-fg-2" title={when(ms(b.created_at))}>{stamp(ms(b.created_at))}</Td>
                  <Td className={b.state === "failed" ? "text-bad-fg" : "text-fg-2"}>
                    {endText(b)}
                    {restartText(b) && <p className="mt-0.5 text-[12px] text-fg-3" title="Made with on_machine_loss: restart. Its memory is lost; its volumes come back as their newest copy left them.">{restartText(b)}</p>}
                  </Td>
                  <Td>{b.key ? <Tag mono>{b.key}</Tag> : <span className="text-fg-4">—</span>}</Td>
                  {paid && <Td num>{credits(b.credits ?? 0)}</Td>}
                  <Td>
                    <div className="flex items-center justify-end gap-1">
                      {b.state === "running" && (
                        <Button variant="ghost" size="icon-sm" onClick={() => setTerm(b.id)} aria-label={`Open a terminal in ${b.id}`} title="Terminal"><SquareTerminal /></Button>
                      )}
                      {canShare && (b.state === "running" || b.state === "paused") && (
                        <Button variant="ghost" size="icon-sm" onClick={() => setShare(b.id)} aria-label={`Share a port of ${b.id}`} title="Share a port: a link to a website in it"><Globe /></Button>
                      )}
                      {b.state === "running" && (info.data?.pause_machines ?? 0) > 0 && (
                        <Button variant="ghost" size="icon-sm" disabled={busy === b.id} onClick={() => pauseOrResume(b, true)} aria-label={`Pause ${b.id}`} title="Pause: keep its memory and files, stop its CPU"><Pause /></Button>
                      )}
                      {b.state === "paused" && (
                        <Button variant="ghost" size="icon-sm" disabled={busy === b.id} onClick={() => pauseOrResume(b, false)} aria-label={`Resume ${b.id}`} title="Resume where it was"><Play /></Button>
                      )}
                      {b.state !== "ended" && b.state !== "failed" && (
                        <Button variant="ghost" size="icon-sm" onClick={() => end(b)} aria-label={`End ${b.id}`} title="End"><Square /></Button>
                      )}
                    </div>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      {term && (
        <div ref={termBox} className="scroll-mt-4">
          <Card>
            <CardHeader
              title={<>Terminal of <span className="font-mono">{term}</span></>}
              description="A root shell in the sandbox, next to what its code does. Its files are in /work. Closing this ends the shell, not the sandbox."
              actions={<Button variant="ghost" size="sm" onClick={() => setTerm(null)}><X />Close</Button>}
            />
            <CardBody>
              <Suspense fallback={<div className="flex items-center gap-2 text-sm text-fg-3"><Spinner />Loading the terminal…</div>}>
                <SandboxTerminal id={term} label={`root@${term}`} open={sandboxTerminalURL} hint="Select to copy · Ctrl+Shift+V to paste · it ends with the sandbox" />
              </Suspense>
            </CardBody>
          </Card>
        </div>
      )}
      {share && info.data && (
        <PreviewsDialog
          box={(boxes.data ?? []).find((b) => b.id === share)}
          id={share}
          max={info.data.max_previews}
          onClose={() => setShare(null)}
          reload={boxes.reload}
        />
      )}
      <Keys keys={keys.data} loading={keys.loading} error={keys.error} reload={keys.reload} />
      {info.data && <Secrets info={info.data} />}
      {info.data && <Volumes info={info.data} />}
      {info.data && <Templates info={info.data} list={yours.data?.templates} loading={yours.loading} error={yours.error} reload={yours.reload} />}
      {info.data && <QuickStart info={info.data} paid={paid} yours={(yours.data?.templates ?? []).filter((t) => t.version > 0)} />}
      {me?.user.is_admin && <Machines />}
    </>
  );
}

// --- secrets (decision 0063)

// Secrets keeps the person's keys to other services (OpenAI, GitHub...): a
// sandbox made with secrets: ["NAME"] sees a placeholder in that variable,
// and its machine puts the key in its HTTPS calls to the key's websites.
function Secrets({ info }: { info: SandboxInfo }) {
  const list = usePoll(() => api<{ secrets: SandboxSecret[] }>("/api/v1/sandbox-secrets"), 60_000);
  const confirm = useConfirm();
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [hosts, setHosts] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const secrets = list.data?.secrets;

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const sites = hosts.split(/[\s,]+/).filter(Boolean);
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name)) return setErr("Name it as the variable your code reads, such as OPENAI_API_KEY.");
    if (!value) return setErr("Paste the key.");
    if (!sites.length) return setErr("Name the websites it is for, such as api.openai.com.");
    setErr("");
    setBusy(true);
    try {
      await api(`/api/v1/sandbox-secrets/${encodeURIComponent(name)}`, { method: "PUT", body: { value, hosts: sites } });
      toast.success(`${name} is kept: sandboxes made with it can use it`);
      setName("");
      setValue("");
      setHosts("");
      list.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (k: SandboxSecret) => {
    const ok = await confirm({
      title: `Delete the secret ${k.name}?`,
      description: "Sandboxes made with it stop getting it added: their calls carry the placeholder, and the service refuses them.",
      confirmLabel: "Delete secret",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/v1/sandbox-secrets/${encodeURIComponent(k.name)}`, { method: "DELETE" });
      toast.success(`${k.name} was deleted`);
      list.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Secrets"
        description="Keys to other services, such as OpenAI or GitHub, that your sandboxes may use without ever holding them. A sandbox made with secrets: [&quot;OPENAI_API_KEY&quot;] finds a placeholder in that variable, and its machine puts the real key in its HTTPS calls to the websites you name here. A key is shown only to those websites, never to the sandbox."
      />
      {!info.secrets ? (
        <Notice tone="warn" className="m-4" title="This platform keeps no secrets yet">Its operator sets SECRETS_KEY on the control plane first.</Notice>
      ) : (
        <>
          {info.secret_machines === 0 && (
            <Notice tone="warn" className="m-4" title="No machine can add secrets yet">
              A machine that gives sandboxes the internet adds them once its agent is up to date. Until then, a sandbox made with secrets answers 503.
            </Notice>
          )}
          {list.error && <Notice tone="bad" title="Could not load your secrets" onRetry={list.reload} className="m-4">{list.error}</Notice>}
          {list.loading ? (
            <TableSkeleton rows={2} cols={3} />
          ) : !secrets?.length ? (
            <EmptyState icon={<LockKeyhole />} title="No secrets yet" description="Add one below." />
          ) : (
            <Table>
              <thead><tr><Th>Name</Th><Th>For</Th><Th>Changed</Th><Th className="w-12"><span className="sr-only">Delete</span></Th></tr></thead>
              <tbody>
                {secrets.map((k) => (
                  <Tr key={k.name}>
                    <Td className="font-mono text-[12.5px] font-medium">{k.name}</Td>
                    <Td className="font-mono text-[12.5px] text-fg-2 [overflow-wrap:anywhere]">{k.hosts.join(", ")}</Td>
                    <Td className="whitespace-nowrap text-fg-2" title={when(Date.parse(k.updated_at))}>{stamp(Date.parse(k.updated_at))}</Td>
                    <Td><Button variant="ghost" size="icon-sm" onClick={() => remove(k)} aria-label={`Delete ${k.name}`}><Trash2 /></Button></Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
          <CardBody className="border-t border-border p-5">
            <form onSubmit={add} noValidate className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
              <Field label="Variable" htmlFor="sec-name">
                <Input id="sec-name" value={name} onChange={(e) => setName(e.target.value.trim())} placeholder="OPENAI_API_KEY" autoComplete="off" maxLength={64} />
              </Field>
              <Field label="Key" htmlFor="sec-value">
                <Input id="sec-value" type="password" value={value} onChange={(e) => setValue(e.target.value)} placeholder="sk-…" autoComplete="new-password" />
              </Field>
              <Field label="Websites it is for" htmlFor="sec-hosts">
                <Input id="sec-hosts" value={hosts} onChange={(e) => setHosts(e.target.value)} placeholder="api.openai.com" autoComplete="off" />
              </Field>
              <Button type="submit" disabled={busy}><Plus />{busy ? "Keeping…" : "Keep secret"}</Button>
            </form>
            <p className="mt-2 text-[12.5px] text-fg-3">
              The same name again changes its key or its websites. A secret's websites are reachable from its sandboxes even when their internet list doesn't name them. At most {info.max_secrets} secrets, {info.max_sandbox_secrets} a sandbox.
            </p>
            {err && <Notice tone="bad" className="mt-3">{err}</Notice>}
          </CardBody>
        </>
      )}
    </Card>
  );
}

// --- volumes (decision 0066)

const volumeState: Record<SandboxVolume["state"], string> = { new: "New", ready: "Ready", in_use: "In use" };

// Volumes keeps the person's disks that outlive sandboxes: a sandbox made
// with volumes: [{ name, path }] has one at path, and what it writes there is
// there for the next sandbox made with it.
function Volumes({ info }: { info: SandboxInfo }) {
  const list = usePoll(() => api<{ volumes: SandboxVolume[] }>("/api/v1/sandbox-volumes"), 30_000);
  const confirm = useConfirm();
  const [name, setName] = useState("");
  const [size, setSize] = useState("5");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const volumes = list.data?.volumes;
  const held = (volumes ?? []).reduce((n, v) => n + v.size_gb, 0);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const gb = Number(size);
    if (!/^[a-z][a-z0-9-]{0,39}$/.test(name)) return setErr("Name it with small letters, digits and dashes, starting with a letter, such as my-project.");
    if (!Number.isInteger(gb) || gb < 1 || gb > info.max_volume_gb) return setErr(`Its size is 1 to ${info.max_volume_gb} GB.`);
    setErr("");
    setBusy(true);
    try {
      await api("/api/v1/sandbox-volumes", { method: "POST", body: { name, size_gb: gb } });
      toast.success(`${name} is made: sandboxes made with it keep their files on it`);
      setName("");
      list.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (v: SandboxVolume) => {
    const ok = await confirm({
      title: `Delete the volume ${v.name}?`,
      description: "What it holds is gone for good: no sandbox can have it again.",
      confirmLabel: "Delete volume",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/v1/sandbox-volumes/${encodeURIComponent(v.name)}`, { method: "DELETE" });
      toast.success(`${v.name} was deleted`);
      list.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Volumes"
        description="Disks that outlive sandboxes, for a project, a database or downloaded models. A sandbox made with volumes: [{ name: &quot;my-project&quot;, path: &quot;/data&quot; }] has the volume at /data, and what it writes there is kept for the next sandbox made with it. A volume is in one sandbox at a time, and stays on the machine that made it: its sandboxes run there."
      />
      {info.volume_copies && info.copy_machines > 0 && (
        <p className="mx-4 mt-3 text-sm text-fg-3">
          A copy of each volume leaves its machine about once a minute. If that machine stays offline for 5 minutes, or is removed, the volume moves to another machine as its newest copy left it: what was written in the last minute or so may be lost.
        </p>
      )}
      {info.volume_machines === 0 && (
        <Notice tone="warn" className="m-4" title="No machine keeps volumes yet">
          A sandbox machine keeps them once its agent is up to date. Until then, a sandbox made with a volume answers 503.
        </Notice>
      )}
      {list.error && <Notice tone="bad" title="Could not load your volumes" onRetry={list.reload} className="m-4">{list.error}</Notice>}
      {list.loading ? (
        <TableSkeleton rows={2} cols={4} />
      ) : !volumes?.length ? (
        <EmptyState icon={<HardDrive />} title="No volumes yet" description="Make one below." />
      ) : (
        <Table>
          <thead><tr><Th>Name</Th><Th>Size</Th><Th>State</Th><Th>Last used</Th><Th className="w-12"><span className="sr-only">Delete</span></Th></tr></thead>
          <tbody>
            {volumes.map((v) => (
              <Tr key={v.name}>
                <Td className="font-mono text-[12.5px] font-medium">{v.name}</Td>
                <Td className="whitespace-nowrap text-fg-2">{v.size_gb} GB</Td>
                <Td>
                  <StatusBadge s={v.unavailable ? "host_offline" : v.state === "in_use" ? "running" : v.state === "ready" ? "usable" : "promised"} label={volumeState[v.state]} />
                  {v.sandbox && <p className="mt-0.5 font-mono text-[12px] text-fg-3">{v.sandbox}</p>}
                  {v.unavailable && <p className="mt-0.5 text-[12px] text-warn-fg">{v.unavailable}</p>}
                </Td>
                <Td className="whitespace-nowrap text-fg-2" title={when(ms(v.last_used_at))}>
                  {v.last_used_at ? stamp(ms(v.last_used_at)) : <span className="text-fg-4">Never</span>}
                  {v.copied_at && <p className="mt-0.5 text-[12px] text-fg-3" title={`Its newest copy off its machine: ${when(ms(v.copied_at))}`}>Copied {stamp(ms(v.copied_at))}</p>}
                </Td>
                <Td>
                  <Button variant="ghost" size="icon-sm" onClick={() => remove(v)} disabled={v.state === "in_use"} aria-label={`Delete ${v.name}`} title={v.state === "in_use" ? "End its sandbox first" : "Delete"}>
                    <Trash2 />
                  </Button>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
      <CardBody className="border-t border-border p-5">
        <form onSubmit={add} noValidate className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
          <Field label="Name" htmlFor="vol-name">
            <Input id="vol-name" value={name} onChange={(e) => setName(e.target.value.trim().toLowerCase())} placeholder="my-project" autoComplete="off" maxLength={40} />
          </Field>
          <Field label="Size (GB)" htmlFor="vol-size">
            <Input id="vol-size" type="number" min={1} max={info.max_volume_gb} value={size} onChange={(e) => setSize(e.target.value)} />
          </Field>
          <Button type="submit" disabled={busy}><Plus />{busy ? "Making…" : "Make volume"}</Button>
        </form>
        <p className="mt-2 text-[12.5px] text-fg-3">
          On a community machine, a volume is billed as storage for its size while you keep it. At most {info.max_volumes} volumes of up to {info.max_volume_gb} GB each, {info.max_volumes_gb} GB together (yours hold {held} GB), {info.max_sandbox_volumes} a sandbox.
        </p>
        {err && <Notice tone="bad" className="mt-3">{err}</Notice>}
      </CardBody>
    </Card>
  );
}

// --- your templates (decision 0065)

const DOCKERFILE_EXAMPLE = `FROM docker.io/library/python:3.12-slim
RUN pip install --no-cache-dir fastapi==0.115.6 uvicorn==0.34.0
COPY app.py /srv/app.py
ENV PORT=8000`;

// The state of a template of the person's, as a badge: the version its
// sandboxes get, and below it a newer one that builds or failed.
function TemplateState({ t }: { t: YourSandboxTemplate }) {
  const l = t.latest;
  const step = l.progress ? `${l.progress.step}${l.progress.percent !== undefined ? `, ${l.progress.percent}%` : ""}` : "queued";
  return (
    <div className="flex flex-col items-start gap-1">
      {t.version > 0 ? (
        <StatusBadge s="active" label={`Ready · v${t.version}`} />
      ) : l.state === "building" ? (
        <StatusBadge s="building" label={`Building v${l.version}`} />
      ) : (
        <StatusBadge s="failed" label={`Failed · v${l.version}`} />
      )}
      {l.state === "building" && <span className="text-[12px] text-fg-3">{t.version > 0 ? `v${l.version} building: ` : ""}{step}</span>}
      {l.state === "failed" && (
        <span className="max-w-72 truncate text-[12px] text-bad-fg" title={l.error}>{t.version > 0 ? `v${l.version} failed: ` : ""}{l.error ?? "its build failed"}</span>
      )}
    </div>
  );
}

// Templates lists the person's templates made from a Dockerfile, with a new
// one or a new version made in TemplateDialog and a build's output in
// BuildDialog.
function Templates({ info, list, loading, error, reload }: {
  info: SandboxInfo;
  list?: YourSandboxTemplate[];
  loading: boolean;
  error?: string | null;
  reload: () => void;
}) {
  const confirm = useConfirm();
  const [edit, setEdit] = useState<string | null>(null); // "" for a new template, else the one getting a new version
  const [output, setOutput] = useState<string | null>(null);
  const full = (list?.length ?? 0) >= info.max_templates;
  const canBuild = info.dockerfile_machines > 0;

  const remove = async (t: YourSandboxTemplate) => {
    const ok = await confirm({
      title: `Delete the template ${t.name}?`,
      description: "All its versions go. Sandboxes made from it keep running; new ones can't start from it.",
      confirmLabel: "Delete template",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/v1/sandbox-templates/${encodeURIComponent(t.name)}`, { method: "DELETE" });
      toast.success(`${t.name} was deleted`);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Your templates"
        description={<>Your own templates, made from a Dockerfile. A machine builds each version once, which takes minutes, with the internet for its RUN lines, and saves it booted. Sandboxes then start from it in about a second with <code className="font-mono text-[12.5px]">template: "its-name"</code>. If a new version fails, the one before stays in use.</>}
        actions={<Button size="sm" onClick={() => setEdit("")} disabled={!canBuild || full} title={full ? `At most ${info.max_templates} templates` : undefined}><Plus />New template</Button>}
      />
      {!canBuild && (
        <Notice tone="warn" className="m-4" title="No machine builds templates from a Dockerfile yet">
          A machine that runs sandboxes can once its agent is up to date. Until then, making a template answers 503.
        </Notice>
      )}
      {error && <Notice tone="bad" title="Could not load your templates" onRetry={reload} className="m-4">{error}</Notice>}
      {loading ? (
        <TableSkeleton rows={2} cols={4} />
      ) : !list?.length ? (
        <EmptyState icon={<Layers />} title="No templates of yours yet" description="Make one from a Dockerfile: the tools and files your code needs, ready in each sandbox." />
      ) : (
        <Table>
          <thead><tr><Th>Name</Th><Th>State</Th><Th>From</Th><Th>Size</Th><Th>Changed</Th><Th className="w-32"><span className="sr-only">Actions</span></Th></tr></thead>
          <tbody>
            {list.map((t) => (
              <Tr key={t.name}>
                <Td>
                  <span className="font-mono text-[12.5px] font-medium">{t.name}</span>
                  {t.description && <p className="mt-0.5 text-[12px] text-fg-3">{t.description}</p>}
                </Td>
                <Td><TemplateState t={t} /></Td>
                <Td className="font-mono text-[12px] text-fg-2 [overflow-wrap:anywhere]">{t.image}</Td>
                <Td className="whitespace-nowrap text-fg-2 tnum">{mem(t.memory_mb)} · {t.cpus} CPU</Td>
                <Td className="whitespace-nowrap text-fg-2" title={when(Date.parse(t.updated_at))}>{stamp(Date.parse(t.updated_at))}</Td>
                <Td>
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => setOutput(t.name)} aria-label={`The build output of ${t.name}`} title="Build output"><FileText /></Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => setEdit(t.name)} disabled={!canBuild || t.latest.state === "building"} aria-label={`A new version of ${t.name}`} title="New version"><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => remove(t)} aria-label={`Delete ${t.name}`} title="Delete"><Trash2 /></Button>
                  </div>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
      {edit !== null && <TemplateDialog info={info} name={edit} onClose={() => setEdit(null)} onBuilding={reload} />}
      {output !== null && <BuildDialog name={output} onClose={() => setOutput(null)} />}
    </Card>
  );
}

// TemplateDialog makes a template from a Dockerfile, or a new version of one
// (name), starting from what its newest version was made from.
function TemplateDialog({ info, name: was, onClose, onBuilding }: { info: SandboxInfo; name: string; onClose: () => void; onBuilding: () => void }) {
  const [name, setName] = useState(was);
  const [dockerfile, setDockerfile] = useState(was ? "" : DOCKERFILE_EXAMPLE);
  const [files, setFiles] = useState<{ path: string; text: string }[]>(was ? [] : [{ path: "app.py", text: 'print("hello from my template")\n' }]);
  const [start, setStart] = useState("");
  const [ready, setReady] = useState("");
  const [description, setDescription] = useState("");
  const [memory, setMemory] = useState(String(info.memory_mb[0] ?? 512));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!was) return;
    api<YourSandboxTemplate>(`/api/v1/sandbox-templates/${encodeURIComponent(was)}`)
      .then((t) => {
        setDockerfile(t.dockerfile ?? "");
        setFiles(Object.entries(t.files ?? {}).map(([path, text]) => ({ path, text })));
        setStart(t.start ?? "");
        setReady(t.ready ?? "");
        setDescription(t.description);
        setMemory(String(t.memory_mb));
      })
      .catch((e) => setErr((e as Error).message));
  }, [was]);

  const build = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[a-z][a-z0-9-]{0,39}$/.test(name)) return setErr("Name it with lower-case letters, digits and -, starting with a letter: my-app.");
    if (!/^\s*FROM\s/im.test(dockerfile)) return setErr("A Dockerfile starts FROM an image, such as FROM docker.io/library/python:3.12-slim.");
    const named = files.filter((f) => f.path.trim());
    if (new Set(named.map((f) => f.path.trim())).size !== named.length) return setErr("Two files have the same path.");
    setErr("");
    setBusy(true);
    try {
      const body = {
        dockerfile,
        files: Object.fromEntries(named.map((f) => [f.path.trim(), f.text])),
        description,
        memory_mb: Number(memory),
        start,
        ready,
      };
      const t = await api<YourSandboxTemplate>(`/api/v1/sandbox-templates/${encodeURIComponent(name)}`, { method: "PUT", body });
      toast.success(`Building version ${t.latest.version} of ${t.name}: it takes minutes`);
      onBuilding();
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      className="max-w-2xl"
      title={was ? <>A new version of <span className="font-mono">{was}</span></> : "New template"}
      description="Each FROM needs a pinned tag (python:3.12-slim, not :latest) and the image needs bash. Its ENV is kept; CMD, ENTRYPOINT, USER and WORKDIR are not: give a program to start below instead."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="tpl-form" disabled={busy}><Hammer />{busy ? "Starting the build…" : "Build"}</Button>
        </>
      }
    >
      <form id="tpl-form" onSubmit={build} noValidate className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto pb-1 pr-1">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <Field label="Name" htmlFor="tpl-name">
            <Input id="tpl-name" value={name} onChange={(e) => setName(e.target.value.trim())} placeholder="my-app" autoComplete="off" maxLength={40} disabled={!!was} />
          </Field>
          <Field label="What it has" htmlFor="tpl-desc" optional>
            <Input id="tpl-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="FastAPI and my app" autoComplete="off" maxLength={200} />
          </Field>
          <Field label="Memory" htmlFor="tpl-mem">
            <Select label="Memory" value={memory} onChange={setMemory} options={info.memory_mb.map((m) => ({ value: String(m), label: mem(m) }))} className="w-28" />
          </Field>
        </div>
        <Field label="Dockerfile" htmlFor="tpl-dockerfile">
          <Textarea id="tpl-dockerfile" value={dockerfile} onChange={(e) => setDockerfile(e.target.value)} rows={8} spellCheck={false} className="font-mono text-[12.5px]" />
        </Field>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-fg">Files beside it, for COPY and ADD</span>
          {files.map((f, i) => (
            <div key={i} className="flex flex-col gap-1.5 rounded-md border border-border p-2.5">
              <div className="flex items-center gap-2">
                <Input aria-label="Path" value={f.path} onChange={(e) => setFiles(files.map((g, j) => (j === i ? { ...g, path: e.target.value } : g)))} placeholder="app/main.py" className="font-mono text-[12.5px]" autoComplete="off" />
                <Button variant="ghost" size="icon-sm" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Remove ${f.path || "this file"}`}><Trash2 /></Button>
              </div>
              <Textarea aria-label={`The text of ${f.path || "this file"}`} value={f.text} onChange={(e) => setFiles(files.map((g, j) => (j === i ? { ...g, text: e.target.value } : g)))} rows={4} spellCheck={false} className="font-mono text-[12.5px]" />
            </div>
          ))}
          <Button variant="ghost" size="sm" className="self-start" onClick={() => setFiles([...files, { path: "", text: "" }])}><Plus />Add a file</Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Start" htmlFor="tpl-start" optional hint="Started in the background before it is saved, so each sandbox starts with it running.">
            <Input id="tpl-start" value={start} onChange={(e) => setStart(e.target.value)} placeholder="python /srv/app.py" className="font-mono text-[12.5px]" autoComplete="off" spellCheck={false} />
          </Field>
          <Field label="Ready when" htmlFor="tpl-ready" optional hint="Tried each second, up to 2 minutes, until it succeeds.">
            <Input id="tpl-ready" value={ready} onChange={(e) => setReady(e.target.value)} placeholder="curl -sf localhost:8000" className="font-mono text-[12.5px]" autoComplete="off" spellCheck={false} />
          </Field>
        </div>
        {err && <Notice tone="bad">{err}</Notice>}
      </form>
    </Dialog>
  );
}

// BuildDialog shows a template's versions and its newest build's output.
function BuildDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const t = usePoll(() => api<YourSandboxTemplate>(`/api/v1/sandbox-templates/${encodeURIComponent(name)}`), 4000, [name]);
  const versions = t.data?.versions ?? [];
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      className="max-w-2xl"
      title={<>Builds of <span className="font-mono">{name}</span></>}
      description="The end of the newest build's output, and each version kept. Sandboxes start from the newest ready one, or from name:version."
      footer={<Button variant="ghost" onClick={onClose}>Done</Button>}
    >
      {t.error && <Notice tone="bad">{t.error}</Notice>}
      {t.loading ? (
        <div className="flex items-center gap-2 text-sm text-fg-3"><Spinner />Loading…</div>
      ) : (
        <div className="flex flex-col gap-3">
          <ul className="flex flex-col gap-1.5">
            {versions.map((v) => (
              <li key={v.version} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="w-10 font-mono text-[12.5px] text-fg-2">v{v.version}</span>
                <StatusBadge s={v.state === "ready" ? "active" : v.state} label={v.state === "ready" ? "Ready" : undefined} />
                <span className="text-[12px] text-fg-3">{v.built_at ? `built ${stamp(Date.parse(v.built_at))}` : `made ${stamp(Date.parse(v.created_at))}`}</span>
                {v.error && <span className="w-full pl-12 text-[12px] text-bad-fg">{v.error}</span>}
              </li>
            ))}
          </ul>
          <pre className="max-h-[45vh] overflow-auto whitespace-pre-wrap rounded-md border border-border bg-surface-2 p-3 font-mono text-[12px] leading-relaxed text-fg-2 [overflow-wrap:anywhere]">
            {t.data?.log || (t.data?.latest.state === "building" ? "Its build hasn't written anything yet." : "No output kept.")}
          </pre>
        </div>
      )}
    </Dialog>
  );
}

// --- shared ports (decision 0062)

// PreviewsDialog shares a sandbox's ports: each gets a link that anyone with
// it can open while the sandbox runs, to see the website or app its code
// started there.
function PreviewsDialog({ box, id, max, onClose, reload }: { box?: Sandbox; id: string; max: number; onClose: () => void; reload: () => void }) {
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
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={<>Shared ports of <span className="font-mono">{id}</span></>}
      description={`A shared port gets a link that anyone with it can open while the sandbox runs: the website or app a program in it serves on that port. Start the program first, listening on 0.0.0.0 or localhost. At most ${max} ports.`}
      footer={<Button variant="ghost" onClick={onClose}>Done</Button>}
    >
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
    </Dialog>
  );
}

// --- keys

function Keys({ keys, loading, error, reload }: { keys?: SandboxKey[] | null; loading: boolean; error?: string | null; reload: () => void }) {
  const confirm = useConfirm();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [made, setMade] = useState<SandboxKey | null>(null);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr("Name the key, such as the app that will use it.");
    setErr("");
    setBusy(true);
    try {
      setMade(await api<SandboxKey>("/api/v1/sandbox-keys", { method: "POST", body: { name: name.trim() } }));
      setName("");
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const revoke = async (k: SandboxKey) => {
    const ok = await confirm({
      title: `Delete the key ${k.name}?`,
      description: "It stops working at once. Sandboxes it started go on until they end; you can end them above.",
      confirmLabel: "Delete key",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/v1/sandbox-keys/${encodeURIComponent(k.prefix)}`, { method: "DELETE" });
      toast.success(`${k.name} was deleted`);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <Card>
      <CardHeader title="API keys" description="Your code sends one with every call. Keep it on your server, like a password: anyone with it can start sandboxes that you pay for." />
      {error && <Notice tone="bad" title="Could not load your keys" onRetry={reload} className="m-4">{error}</Notice>}
      {loading ? (
        <TableSkeleton rows={2} cols={4} />
      ) : !keys?.length ? (
        <EmptyState icon={<KeyRound />} title="No keys yet" description="Make one below." />
      ) : (
        <Table>
          <thead><tr><Th>Name</Th><Th>Starts with</Th><Th>Made</Th><Th>Last used</Th><Th className="w-12"><span className="sr-only">Delete</span></Th></tr></thead>
          <tbody>
            {keys.map((k) => (
              <Tr key={k.prefix}>
                <Td className="font-medium">{k.name}</Td>
                <Td className="font-mono text-[12.5px] text-fg-2">{k.prefix}…</Td>
                <Td className="whitespace-nowrap text-fg-2" title={when(k.created)}>{stamp(k.created)}</Td>
                <Td className="whitespace-nowrap text-fg-2">{k.last_used ? stamp(k.last_used) : <span className="text-fg-4">Never</span>}</Td>
                <Td><Button variant="ghost" size="icon-sm" onClick={() => revoke(k)} aria-label={`Delete ${k.name}`}><Trash2 /></Button></Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
      <CardBody className="border-t border-border p-5">
        <form onSubmit={add} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label="New key's name" htmlFor="sbk-name" className="sm:max-w-80 sm:flex-1">
            <Input id="sbk-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="my-agent" autoComplete="off" maxLength={80} />
          </Field>
          <Button type="submit" disabled={busy}><Plus />{busy ? "Making…" : "Make key"}</Button>
        </form>
        {err && <Notice tone="bad" className="mt-3">{err}</Notice>}
      </CardBody>
      <Dialog
        open={!!made}
        onOpenChange={(o) => !o && setMade(null)}
        title={`Your key ${made?.name ?? ""}`}
        description="Copy it now: it is shown only this once. If you lose it, delete it and make another."
        footer={<Button onClick={() => setMade(null)}>I copied it</Button>}
      >
        {made?.key && <CopyField text={made.key} label="Copy key" />}
      </Dialog>
    </Card>
  );
}

// --- how to start

type NetChoice = "none" | "list" | "all";

// The websites the quick start's sandbox may reach, from the choice: names
// split on commas and spaces, each once.
function allowOf(net: NetChoice, sites: string): string[] {
  if (net === "all") return ["*"];
  if (net === "none") return [];
  return [...new Set(sites.split(/[\s,]+/).map((s) => s.trim().toLowerCase()).filter(Boolean))];
}

// A website the example may visit: the first on the list, as a name.
function exampleSite(allow: string[]) {
  const first = allow[0] ?? "example.com";
  if (first === "*") return "example.com";
  return first.startsWith("*.") ? `www.${first.slice(2)}` : first;
}

// What the example runs in its sandbox: something its template has, and with
// the internet, a visit to a website on its list. No single quotes: the curl
// example puts the JSON in them.
function exampleCommand(template: string, allow: string[]) {
  const site = exampleSite(allow);
  if (template === "browser") {
    const page = allow.length ? `https://${site}` : `"data:text/html,<h1>Hello from a sandbox</h1>"`;
    return `chromium --headless --screenshot=/work/shot.png --window-size=1280,800 ${page}`;
  }
  if (allow.length) return `curl -s -o /dev/null -w "%{http_code} from ${site}\\n" https://${site}`;
  if (template === "python") return `python3 -c "import pandas; print(pandas.__version__)"`;
  if (template === "node") return `node -e "console.log(6 * 7)"`;
  if (template === "base") return `uname -a && python3 --version`;
  return `uname -a`; // one of the person's: it has what its Dockerfile put in
}

const playwrightScript = (url: string) => `from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page()
    page.goto("${url}")
    page.screenshot(path="shot.png", full_page=True)
    print(page.title())`;

function QuickStart({ info, paid, yours }: { info: SandboxInfo; paid: boolean; yours: YourSandboxTemplate[] }) {
  const [template, setTemplate] = useState("python");
  const [net, setNet] = useState<NetChoice>("none");
  const [sites, setSites] = useState("pypi.org, files.pythonhosted.org");
  const [fixed, setFixed] = useState(false);
  const api = info.api_url;
  const allow = allowOf(net, sites);
  const tooMany = allow.length > info.max_internet_allow;
  const create: Record<string, unknown> = { template, timeout_seconds: 600 };
  if (allow.length) create.internet = { allow };
  // A fixed outgoing address (decision 0064): only with the internet, and
  // only when a gateway runs; with SANDBOX_EGRESS=all every sandbox has it.
  const canFix = info.fixed_address && !info.egress_always && allow.length > 0;
  const fix = canFix && fixed;
  if (fix) create.fixed_address = true;
  const viaGateway = allow.length > 0 && info.fixed_address && (fix || info.egress_always);
  const command = exampleCommand(template, allow);
  const browser = template === "browser";

  const curl = `export SANDBOX_KEY=sbk_...   # a key from above
API=${api}

# Start one. Its state is "starting" until it runs (about a second).
curl -s -X POST $API/sandboxes -H "Authorization: Bearer $SANDBOX_KEY" \\
  -d '${JSON.stringify(create)}'

# Run a command in it: its output and exit code come back.
curl -s -X POST $API/sandboxes/sbx_.../exec -H "Authorization: Bearer $SANDBOX_KEY" \\
  -d '${JSON.stringify({ command })}'
${browser ? `
# Take the screenshot out.
curl -s "$API/sandboxes/sbx_.../files?path=shot.png" -H "Authorization: Bearer $SANDBOX_KEY" -o shot.png
` : `
# Put a file in, and take one out.
curl -s -X PUT "$API/sandboxes/sbx_.../files?path=data.csv" -H "Authorization: Bearer $SANDBOX_KEY" --data-binary @data.csv
curl -s "$API/sandboxes/sbx_.../files?path=out/chart.png" -H "Authorization: Bearer $SANDBOX_KEY" -o chart.png
`}${allow.length ? `
# Change the websites it may reach while it runs ([] takes the internet away).
curl -s -X POST $API/sandboxes/sbx_.../internet -H "Authorization: Bearer $SANDBOX_KEY" \\
  -d '{"allow": []}'
` : ""}
# End it.
curl -s -X DELETE $API/sandboxes/sbx_... -H "Authorization: Bearer $SANDBOX_KEY"`;

  const createJS = `{ template: ${JSON.stringify(template)}${allow.length ? `, internet: { allow: ${JSON.stringify(allow)} }` : ""}${fix ? ", fixedAddress: true" : ""} }`;
  const body = browser
    ? `  // Playwright for Python and its Chromium come with the template.
  await sb.files.write("shot.py", \`${playwrightScript(allow.length ? `https://${exampleSite(allow)}` : "data:text/html,<h1>Hello from a sandbox</h1>")}
\`);
  const r = await sb.exec("python3 shot.py");
  console.log(r.exitCode, r.stdout, r.stderr);
  const png = await sb.files.read("shot.png"); // the screenshot's bytes`
    : `  await sb.files.write("data.csv", "x,y\\n1,2\\n3,4\\n");
  const r = await sb.exec(${JSON.stringify(command)});
  console.log(r.exitCode, r.stdout);
  await sb.exec("ls -la", { onStdout: (s) => process.stdout.write(s) }); // output as it comes`;
  const js = `import { Sandboxes } from "@community-cloud/labs";

const sandboxes = new Sandboxes({ baseUrl: "${api}", key: process.env.SANDBOX_KEY });

const sb = await sandboxes.create(${createJS}); // waits until it runs
try {
${body}${allow.length ? `
  console.log((await sb.refresh()).internet?.blocked); // names it tried that aren't on its list` : ""}
} finally {
  await sb.kill();
}`;

  return (
    <Card>
      <CardHeader
        title="Start one from your code"
        description={<>The API is at <code className="font-mono text-[12.5px]">{api}</code>. Commands run as root in <code className="font-mono text-[12.5px]">/work</code>. Pick a template and what it may reach: the code below changes to match.</>}
      />
      <CardBody className="p-5 pt-2">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="Template">
          {[...info.templates, ...yours].map((t) => (
            <button
              key={t.name}
              type="button"
              role="radio"
              aria-checked={template === t.name}
              onClick={() => setTemplate(t.name)}
              className={`press rounded-lg border p-3.5 text-left outline-none focus-visible:shadow-[0_0_0_3px_var(--ring)] ${template === t.name ? "border-accent shadow-[0_0_0_1px_var(--accent)]" : "border-border hover:border-fg-4"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <Tag mono>{t.name}</Tag>
                <span className="text-[12px] text-fg-3 tnum">{mem(t.memory_mb)} · {t.cpus} CPU</span>
              </div>
              <p className="mt-2 text-sm text-fg-2">{"kind" in t ? `Yours, version ${t.version}${t.description ? `: ${t.description}` : ""}` : t.description}</p>
              <p className="mt-1.5 font-mono text-[12px] text-fg-3 [overflow-wrap:anywhere]">{"kind" in t ? `FROM ${t.image}` : t.image}</p>
            </button>
          ))}
        </div>
        <div className="mt-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-fg">Internet</span>
            <Segmented
              value={net}
              onChange={setNet}
              label="Internet"
              options={[["none", "None"], ["list", "These websites"], ["all", "Every website"]]}
            />
          </div>
          {net === "list" && (
            <Field
              label="Websites it may reach"
              htmlFor="sb-sites"
              hint={`Names, split by commas: example.com is that name only, *.example.com any name under it. At most ${info.max_internet_allow}.`}
              error={tooMany ? `At most ${info.max_internet_allow} websites.` : undefined}
              className="sm:max-w-xl"
            >
              <Input id="sb-sites" value={sites} onChange={(e) => setSites(e.target.value)} placeholder="pypi.org, *.github.com" autoComplete="off" spellCheck={false} />
            </Field>
          )}
          {canFix && (
            <label className="flex max-w-xl items-start gap-3">
              <Switch aria-label="A fixed outgoing address" className="mt-0.5" checked={fixed} onCheckedChange={setFixed} />
              <span className="text-sm">
                <span className="font-medium text-fg">A fixed outgoing address</span>
                <span className="block text-fg-3">
                  Its connections leave from your gateway{info.outgoing_address ? <>, <span className="font-mono text-[12.5px]">{info.outgoing_address}</span>,</> : ""} wherever it runs, for an API that lets in only addresses it knows. If the gateway is down it has no internet.
                </span>
              </span>
            </label>
          )}
          {net !== "none" && (
            <p className="text-sm text-fg-3">
              It reaches {net === "all" ? "any public website" : "only these websites"}, by name, on ports 80 and 443, through a filter on its machine; never a private network.{" "}
              {viaGateway ? `Websites see its gateway's address${info.outgoing_address ? `, ${info.outgoing_address}` : ""}.` : "Websites see the machine's address."}
            </p>
          )}
          {fix && info.egress_machines === 0 && (
            <Notice tone="warn" title="No machine can send sandboxes out through a gateway yet">
              A machine that gives sandboxes the internet can once its agent is up to date. Until then, making one with a fixed address answers 503.
            </Notice>
          )}
          {net !== "none" && info.internet_machines === 0 && (
            <Notice tone="warn" title="No machine gives sandboxes the internet yet">
              A machine's owner allows it with <code className="font-mono text-[12.5px]">meshly labs internet on</code>. Until one does, making a sandbox with the internet answers 503; one without it still starts.
            </Notice>
          )}
        </div>
        <Tabs defaultValue="curl" className="mt-5">
          <TabList tabs={[["curl", "curl"], ["js", "JavaScript"]]} />
          <TabPanel value="curl"><CopyField text={curl} label="Copy commands" className="mt-3" /></TabPanel>
          <TabPanel value="js"><CopyField text={js} label="Copy code" className="mt-3" /></TabPanel>
        </Tabs>
        <p className="mt-4 text-sm text-fg-3">
          Sizes: {info.memory_mb.map(mem).join(", ")} of memory, {info.cpus.join(" or ")} CPU; each template has its own size unless you say otherwise. Each lives {info.default_timeout_seconds / 60} minutes unless you say otherwise, at most {info.max_timeout_seconds / 3600} hours.
          {info.pause_machines > 0 && ` POST /sandboxes/sbx_.../pause keeps one's memory and files on its machine for up to ${info.paused_keep_days} days, and /resume carries on where it was; with "on_timeout": "pause" its time running out pauses it instead of ending it.`}
          {info.copy_machines > 0 && ` With "on_machine_loss": "restart" a sandbox whose machine goes offline starts again on another one, up to ${info.max_restarts} times: its memory and the files outside its volumes are lost, its volumes come back as their newest copy left them, and its id and links stay.`}
          {info.previews && info.preview_machines > 0 && ` POST /sandboxes/sbx_.../previews with {"port": 8000} gives a website your code runs in one a link anyone can open while it runs (sb.preview(8000) in JavaScript).`}
          {paid && " You pay credits for each minute one runs: 1 credit a minute per 256 MB or quarter core, whichever is more. With no credits left, sandboxes end. On your organization's own servers it is free."}
        </p>
      </CardBody>
    </Card>
  );
}

// --- the admin's machines

function Machines() {
  const ms = usePoll(() => api<SandboxMachine[]>("/api/v1/admin/sandbox-machines"), 10_000);
  const confirm = useConfirm();
  const [busy, setBusy] = useState("");
  const set = async (m: SandboxMachine, trusted: boolean) => {
    if (!trusted && m.live > 0) {
      const ok = await confirm({
        title: `Stop sandboxes on ${m.name}?`,
        description: `The ${m.live} running there end at once: their files are on it.`,
        confirmLabel: "Stop sandboxes",
        destructive: true,
      });
      if (!ok) return;
    }
    setBusy(m.id);
    try {
      await api(`/api/v1/admin/machines/${m.id}/sandboxes`, { method: "PUT", body: { trusted } });
      toast.success(trusted ? `${m.name} runs sandboxes now; it makes their templates first` : `${m.name} runs no sandboxes now`);
      ms.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  return (
    <Card>
      <CardHeader
        title="Machines"
        description="Only you see this. Sandboxes run people's code with root inside a microVM, so turn them on only for lab machines you trust: your own servers, not a stranger's laptop. Once on, a machine makes the templates ahead, which takes a few minutes. Sandboxes that ask for the internet go only to machines whose owner allows it (meshly labs internet on)."
      />
      {ms.error && <Notice tone="bad" title="Could not load the machines" onRetry={ms.reload} className="m-4">{ms.error}</Notice>}
      {ms.loading ? (
        <TableSkeleton rows={2} cols={6} />
      ) : !ms.data?.length ? (
        <EmptyState icon={<Bot />} title="No lab machines" description="A machine shares labs when its agent runs with -labs-share and the lab tools. Then it shows here." />
      ) : (
        <Table>
          <thead><tr><Th>Machine</Th><Th>State</Th><Th>Memory</Th><Th>Owner</Th><Th num>Running</Th><Th>Internet</Th><Th>Sandboxes</Th></tr></thead>
          <tbody>
            {ms.data.map((m) => (
              <Tr key={m.id}>
                <Td><Cell2 top={m.name} sub={`${m.id} · ${m.arch}`} mono /></Td>
                <Td><StatusBadge s={m.status} /></Td>
                <Td className="text-fg-2">{mem(m.mem_mb)}</Td>
                <Td className="text-fg-2">{m.org_name || m.owner || "—"}</Td>
                <Td num>{m.live}</Td>
                <Td className="text-sm text-fg-2" title="Its owner's choice: meshly labs internet on or off, on the machine">
                  {m.internet ? "Allowed by its owner" : <span className="text-fg-4">Off</span>}
                </Td>
                <Td>
                  {m.can_run || m.trusted ? (
                    <Switch checked={m.trusted} disabled={busy === m.id} onCheckedChange={(on) => set(m, on)} aria-label={`${m.name}: sandboxes ${m.trusted ? "on" : "off"}`} />
                  ) : (
                    <span className="text-sm text-fg-3" title={m.labs_error}>Update its agent and lab tools first</span>
                  )}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
