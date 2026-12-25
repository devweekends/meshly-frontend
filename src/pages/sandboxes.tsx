import { Bot, KeyRound, Plus, Square, Trash2 } from "lucide-react";
import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { api, Sandbox, SandboxInfo, SandboxKey, SandboxMachine } from "../api";
import { PageHeader, Stat, Stats } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { useConfirm } from "../components/ui/confirm";
import { CopyField } from "../components/ui/copy";
import { Dialog } from "../components/ui/dialog";
import { EmptyState, Notice, TableSkeleton } from "../components/ui/feedback";
import { Field, Input } from "../components/ui/input";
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
// has no internet, and ends when its time is up or its code deletes it.

const ms = (iso?: string) => (iso ? Date.parse(iso) : undefined);

const stateLabel: Record<string, string> = { starting: "Starting", running: "Running", ended: "Ended", failed: "Failed" };

// What a person sees of a sandbox's end: why, in a few words.
function endText(s: Sandbox) {
  if (s.state === "failed") return s.error || "It did not start";
  if (s.state === "ended") return s.end_reason === "timeout" ? "Its time was up" : "Deleted";
  if (s.state === "starting") return s.progress?.detail || "Starting";
  return `Ends ${stamp(ms(s.expires_at))}`;
}

export function SandboxesPage() {
  const { me } = useSession();
  const info = usePoll(() => api<SandboxInfo>("/api/v1/sandbox-info"), 30_000);
  const boxes = usePoll(() => api<Sandbox[]>("/api/v1/sandboxes"), 4000);
  const keys = usePoll(() => api<SandboxKey[]>("/api/v1/sandbox-keys"), 30_000);
  const confirm = useConfirm();
  const paid = !inOrg(me?.user);
  const live = (boxes.data ?? []).filter((b) => b.state === "starting" || b.state === "running");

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

  return (
    <>
      <PageHeader
        title="Sandboxes"
        description="Throw-away Linux computers for AI agents and scripts. Your code starts one with the sandbox API, runs commands, moves files in and out, then ends it. Each runs in its own microVM, starts in about a second and has no internet."
      />
      <Stats>
        <Stat label="Running now" value={live.length} hint={info.data ? `up to ${info.data.max_live} at once` : undefined} loading={boxes.loading} />
        <Stat label="Keys" value={keys.data?.length ?? 0} loading={keys.loading} />
        <Stat label="Machines ready" value={info.data?.machines ?? 0} hint="that can run yours now" loading={info.loading} />
        {paid && <Stat label="Credits, last 24 hours" value={credits((boxes.data ?? []).reduce((n, b) => n + (b.credits ?? 0), 0))} loading={boxes.loading} />}
      </Stats>
      {info.data && info.data.machines === 0 && (
        <Notice tone="warn" title="No machine runs sandboxes yet">
          The platform's admin turns sandboxes on for machines they trust: a lab machine whose agent is up to date, under Sandboxes, Machines. Until then, making a sandbox answers 503.
        </Notice>
      )}
      <Card>
        <CardHeader title="Your sandboxes" description="Those running now and those that ended in the last 24 hours." />
        {boxes.error && <Notice tone="bad" title="Could not load your sandboxes" onRetry={boxes.reload} className="m-4">{boxes.error}</Notice>}
        {boxes.loading ? (
          <TableSkeleton rows={3} cols={6} />
        ) : !boxes.data?.length ? (
          <EmptyState icon={<Bot />} title="No sandboxes yet" description="Make a key below, then start one from your code. They show here while they run." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Sandbox</Th>
                <Th>State</Th>
                <Th>Size</Th>
                <Th>Started</Th>
                <Th className="min-w-48">Ends</Th>
                <Th>Key</Th>
                {paid && <Th num>Credits</Th>}
                <Th className="w-12"><span className="sr-only">End</span></Th>
              </tr>
            </thead>
            <tbody>
              {boxes.data.map((b) => (
                <Tr key={b.id}>
                  <Td><Cell2 top={b.id} sub={b.template === "custom" ? b.image : b.template} mono /></Td>
                  <Td><StatusBadge s={b.state === "ended" ? "done" : b.state} label={stateLabel[b.state]} /></Td>
                  <Td className="whitespace-nowrap text-fg-2">{mem(b.memory_mb)} · {b.cpus} CPU</Td>
                  <Td className="whitespace-nowrap text-fg-2" title={when(ms(b.created_at))}>{stamp(ms(b.created_at))}</Td>
                  <Td className={b.state === "failed" ? "text-bad-fg" : "text-fg-2"}>{endText(b)}</Td>
                  <Td>{b.key ? <Tag mono>{b.key}</Tag> : <span className="text-fg-4">—</span>}</Td>
                  {paid && <Td num>{credits(b.credits ?? 0)}</Td>}
                  <Td>
                    {(b.state === "starting" || b.state === "running") && (
                      <Button variant="ghost" size="icon-sm" onClick={() => end(b)} aria-label={`End ${b.id}`}><Square /></Button>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Keys keys={keys.data} loading={keys.loading} error={keys.error} reload={keys.reload} />
      {info.data && <QuickStart info={info.data} paid={paid} />}
      {me?.user.is_admin && <Machines />}
    </>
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

function QuickStart({ info, paid }: { info: SandboxInfo; paid: boolean }) {
  const api = info.api_url;
  const curl = `export SANDBOX_KEY=sbk_...   # a key from above
API=${api}

# Start one. Its state is "starting" until it runs (about a second).
curl -s -X POST $API/sandboxes -H "Authorization: Bearer $SANDBOX_KEY" \\
  -d '{"template": "python", "timeout_seconds": 600}'

# Run a command in it: its output and exit code come back.
curl -s -X POST $API/sandboxes/sbx_.../exec -H "Authorization: Bearer $SANDBOX_KEY" \\
  -d '{"command": "python3 -c \\"print(6 * 7)\\""}'

# Put a file in, and take one out.
curl -s -X PUT "$API/sandboxes/sbx_.../files?path=data.csv" -H "Authorization: Bearer $SANDBOX_KEY" --data-binary @data.csv
curl -s "$API/sandboxes/sbx_.../files?path=out/chart.png" -H "Authorization: Bearer $SANDBOX_KEY" -o chart.png

# End it.
curl -s -X DELETE $API/sandboxes/sbx_... -H "Authorization: Bearer $SANDBOX_KEY"`;
  const js = `import { Sandboxes } from "@community-cloud/labs";

const sandboxes = new Sandboxes({ baseUrl: "${api}", key: process.env.SANDBOX_KEY });

const sb = await sandboxes.create({ template: "python" }); // waits until it runs
try {
  await sb.files.write("data.csv", "x,y\\n1,2\\n3,4\\n");
  const r = await sb.exec("python3 -c 'import pandas; print(pandas.read_csv(\\"data.csv\\").sum())'");
  console.log(r.exitCode, r.stdout);
  await sb.exec("pip list", { onStdout: (s) => process.stdout.write(s) }); // output as it comes
} finally {
  await sb.kill();
}`;
  return (
    <Card>
      <CardHeader title="Start one from your code" description={<>The API is at <code className="font-mono text-[12.5px]">{api}</code>. Commands run as root in <code className="font-mono text-[12.5px]">/work</code>, with no internet: what they need comes with the template.</>} />
      <CardBody className="p-5 pt-2">
        <Tabs defaultValue="curl">
          <TabList tabs={[["curl", "curl"], ["js", "JavaScript"]]} />
          <TabPanel value="curl"><CopyField text={curl} label="Copy commands" className="mt-3" /></TabPanel>
          <TabPanel value="js"><CopyField text={js} label="Copy code" className="mt-3" /></TabPanel>
        </Tabs>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {info.templates.map((t) => (
            <div key={t.name} className="rounded-lg border border-border p-3.5">
              <div className="flex items-center gap-2"><Tag mono>{t.name}</Tag></div>
              <p className="mt-2 text-sm text-fg-2">{t.description}</p>
              <p className="mt-1.5 font-mono text-[12px] text-fg-3 [overflow-wrap:anywhere]">{t.image}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-fg-3">
          Sizes: {info.memory_mb.map(mem).join(", ")} of memory, {info.cpus.join(" or ")} CPU. Each lives {info.default_timeout_seconds / 60} minutes unless you say otherwise, at most {info.max_timeout_seconds / 60}.
          {paid && " You pay credits for each minute one runs, by its memory, as for labs; on your organization's own servers it is free."}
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
        description="Only you see this. Sandboxes run people's code with root inside a microVM, so turn them on only for lab machines you trust: your own servers, not a stranger's laptop. Once on, a machine makes the templates ahead, which takes a few minutes."
      />
      {ms.error && <Notice tone="bad" title="Could not load the machines" onRetry={ms.reload} className="m-4">{ms.error}</Notice>}
      {ms.loading ? (
        <TableSkeleton rows={2} cols={5} />
      ) : !ms.data?.length ? (
        <EmptyState icon={<Bot />} title="No lab machines" description="A machine shares labs when its agent runs with -labs-share and the lab tools. Then it shows here." />
      ) : (
        <Table>
          <thead><tr><Th>Machine</Th><Th>State</Th><Th>Memory</Th><Th>Owner</Th><Th num>Running</Th><Th>Sandboxes</Th></tr></thead>
          <tbody>
            {ms.data.map((m) => (
              <Tr key={m.id}>
                <Td><Cell2 top={m.name} sub={`${m.id} · ${m.arch}`} mono /></Td>
                <Td><StatusBadge s={m.status} /></Td>
                <Td className="text-fg-2">{mem(m.mem_mb)}</Td>
                <Td className="text-fg-2">{m.org_name || m.owner || "—"}</Td>
                <Td num>{m.live}</Td>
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
