import { ArrowRight, Hammer, KeyRound, Plus, Trash2 } from "lucide-react";
import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api, Builder, JoinInfo } from "../api";
import { PageHeader, StepList } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { useConfirm } from "../components/ui/confirm";
import { CopyField } from "../components/ui/copy";
import { Dialog } from "../components/ui/dialog";
import { EmptyState, Notice, Skeleton, Spinner, TableSkeleton } from "../components/ui/feedback";
import { Field, Input } from "../components/ui/input";
import { StatusBadge } from "../components/ui/status";
import { Cell2, Table, Td, Th, Tr } from "../components/ui/table";
import { ago, cores, mem, when } from "../format";
import { usePoll } from "../lib/poll";
import { useSession } from "../session";

// Builders: machines the platform admin trusts to turn apps deployed from
// GitHub into images. They run no apps, and what they build runs on every
// machine. Each joins with a one-time key, as a builder from the start.

// builderState is what a builder is doing, as a badge.
function builderState(b: Builder): { s: string; label: string } {
  switch (b.status) {
    case "promised":
      return { s: "promised", label: "Waiting to join" };
    case "offline":
      return { s: "offline", label: "Offline" };
    case "provisioned":
      return b.runtime_error ? { s: "unhealthy", label: "Unhealthy" } : { s: "provisioned", label: "Joining" };
  }
  return b.building ? { s: "building", label: "Building" } : { s: "online", label: "Idle" };
}

const repoOf = (url: string) => url.replace(/^https:\/\/github\.com\//, "");

export function AdminBuilders() {
  const { me } = useSession();
  const list = usePoll(() => api<Builder[]>("/api/v1/admin/builders"), 4000);
  const confirm = useConfirm();
  const [join, setJoin] = useState<{ name: string; info: JoinInfo } | null>(null);
  const builders = list.data ?? [];
  const add = <Button asChild><Link to="/admin/builders/new"><Plus />Add a builder</Link></Button>;
  const newKey = async (b: Builder) => {
    try {
      setJoin({ name: b.machine_name || b.name, info: await api<JoinInfo>(`/api/v1/capacity/${b.id}/key`, { method: "POST" }) });
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const remove = async (b: Builder) => {
    const name = b.machine_name || b.name;
    const ok = await confirm({
      title: `Remove ${name}?`,
      description: "It stops building, and a build it runs goes to another builder. To bring it back, add it again.",
      confirmLabel: "Remove builder",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/v1/capacity/${b.id}`, { method: "DELETE" });
      toast.success(`${name} was removed`);
      list.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <>
      <PageHeader
        title="Builders"
        description="Machines that turn apps deployed from GitHub into images. They run no apps, and what they build runs on every machine, so add only machines you trust like the platform itself."
        actions={list.data && !builders.length ? undefined : add}
      />
      {me && !me.builds && (
        <Notice tone="warn" title="Builds are off">The control plane has no image registry (REGISTRY_URL and REGISTRY_HOST), so builders get nothing to build.</Notice>
      )}
      {list.error && <Notice tone="bad" title="Could not load the builders" onRetry={list.reload}>{list.error}</Notice>}
      <Card>
        {list.loading ? (
          <TableSkeleton rows={2} cols={7} />
        ) : !builders.length ? (
          <EmptyState icon={<Hammer />} title="No builders yet" description="Apps deployed from GitHub wait until a builder joins." action={add} />
        ) : (
          <Table>
            <thead><tr><Th>Builder</Th><Th>Status</Th><Th>Building now</Th><Th num>Built</Th><Th num>Failed</Th><Th>Last build</Th><Th>Last check-in</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {builders.map((b) => {
                const st = builderState(b);
                const name = b.machine_name || b.name;
                return (
                  <Tr key={b.id}>
                    <Td><Cell2 top={name} sub={b.machine_id ? `${b.os || "linux"} · ${cores(b.hw_cpu_milli ?? 0)} cores · ${mem(b.hw_mem_mb ?? 0)}` : "Not joined yet"} /></Td>
                    <Td>
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge s={st.s} label={st.label} />
                        {(b.status === "provisioned" || b.status === "offline") && b.detail && <span className="max-w-56 truncate text-xs text-fg-3" title={b.detail}>{b.detail}</span>}
                      </div>
                    </Td>
                    <Td>{b.building ? <Cell2 top={b.building.app} sub={`${repoOf(b.building.repo)} · started ${ago(b.building.started)}`} /> : <span className="text-fg-3">—</span>}</Td>
                    <Td num>{b.built}</Td>
                    <Td num>{b.failed}</Td>
                    <Td className="whitespace-nowrap text-fg-3">{b.last_build ? ago(b.last_build) : "—"}</Td>
                    <Td className="whitespace-nowrap text-fg-3">{ago(b.last_seen)}</Td>
                    <Td className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => newKey(b)}><KeyRound />New key</Button>
                        <Button variant="ghost" size="icon-sm" aria-label={`Remove ${name}`} onClick={() => remove(b)}><Trash2 /></Button>
                      </div>
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
      <Dialog
        open={!!join}
        onOpenChange={(o) => !o && setJoin(null)}
        title={`Join ${join?.name ?? "the builder"} again`}
        description="On the builder, as root. The machine that joined before leaves when this one joins."
        footer={<Button variant="secondary" onClick={() => setJoin(null)}>Done</Button>}
      >
        {join && (
          <div className="flex flex-col gap-2">
            <CopyField prompt text={join.info.cli} label="Copy join command" />
            <p className="text-xs text-fg-3">The key works once, until {when(join.info.expires_at)}.</p>
          </div>
        )}
      </Dialog>
    </>
  );
}

// AddBuilder: name a builder, then join its machine with the one-time key.
export function AddBuilder() {
  const [name, setName] = useState("");
  const [added, setAdded] = useState<{ builder: Builder; join: JoinInfo } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      setAdded(await api<{ builder: Builder; join: JoinInfo }>("/api/v1/admin/builders", { method: "POST", body: { name: name.trim() } }));
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <>
      <PageHeader
        title="Add a builder"
        back={{ to: "/admin/builders", label: "Builders" }}
        description="A Linux machine with Docker that builds apps deployed from GitHub. It joins with a one-time key as a builder from the start, so no app ever runs on it."
      />
      <div className="flex max-w-3xl flex-col gap-6">
        {!added ? (
          <Card>
            <form onSubmit={submit}>
              <CardHeader title="Name it" description="As it shows in Builders." />
              <CardBody className="flex flex-col gap-4">
                <Field label="Name" htmlFor="builder-name">
                  <Input id="builder-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="builder-1" required autoComplete="off" spellCheck={false} />
                </Field>
                {err && <Notice tone="bad">{err}</Notice>}
                <div><Button type="submit" loading={busy}><KeyRound />Add and get a join key</Button></div>
              </CardBody>
            </form>
          </Card>
        ) : (
          <BuilderJoinSteps id={added.builder.id} join={added.join} />
        )}
      </div>
    </>
  );
}

function BuilderJoinSteps({ id, join }: { id: string; join: JoinInfo }) {
  const { me } = useSession();
  const list = usePoll(() => api<Builder[]>("/api/v1/admin/builders"), 3000);
  const b = list.data?.find((x) => x.id === id);
  const joined = !!b && b.status !== "promised";
  return (
    <Card>
      <CardHeader title="Join the builder" description="On the machine, as root." />
      <CardBody className="p-6">
        <StepList
          steps={[
            {
              title: "Get it ready",
              body: (
                <ul className="flex list-disc flex-col gap-1 pl-5 text-fg-2">
                  <li><b className="font-medium text-fg">Docker</b>, running: it builds apps that have a Dockerfile.</li>
                  <li><b className="font-medium text-fg">Railpack</b> (<a href="https://railpack.com" target="_blank" rel="noreferrer" className="link">railpack.com</a>), for apps without one. Joining starts the BuildKit it builds on.</li>
                  <li>A direct route to the image registry: a builder uploads whole images, and a proxy such as Cloudflare's refuses uploads over 100 MB.</li>
                </ul>
              ),
            },
            ...(me?.downloads["meshly-linux-amd64"]
              ? [{ title: "Install the CLI", body: <CopyField prompt text={`sudo curl -fsSL ${join.server}/download/meshly-linux-amd64 -o /usr/local/bin/meshly && sudo chmod +x /usr/local/bin/meshly`} label="Copy install command" /> }]
              : []),
            {
              title: "Run the join command",
              body: (
                <>
                  <CopyField prompt text={join.cli} label="Copy join command" />
                  <p className="text-xs text-fg-3">The key works once, until {when(join.expires_at)}.</p>
                </>
              ),
            },
            {
              title: joined ? "Joined" : "Wait for it to join",
              done: joined,
              body: b ? (
                joined ? (
                  <>
                    <div className="flex items-center gap-2"><StatusBadge {...builderState(b)} /><span className="text-fg-2">{b.machine_name} takes builds now.</span></div>
                    <div><Button asChild variant="secondary"><Link to="/admin/builders">See the builders<ArrowRight /></Link></Button></div>
                  </>
                ) : (
                  <span className="flex items-center gap-2 text-fg-3"><Spinner />Waiting for the builder to check in…</span>
                )
              ) : <Skeleton className="h-10 w-full" />,
            },
          ]}
        />
      </CardBody>
    </Card>
  );
}
