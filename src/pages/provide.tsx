import { ArrowRight, CheckCircle2, Download, FlaskConical, KeyRound, Laptop, Plus, Server, Unplug } from "lucide-react";
import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { api, Capacity, JoinInfo, Point } from "../api";
import { CapacityMemory, Lifecycle, taking } from "../components/capacity";
import { LineChart } from "../components/chart";
import { BrandFrame, PageGrid, PageHeader, RailCard, Stat, Stats, StepList } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { ChoiceCard, ChoiceCards, Segmented } from "../components/ui/choice";
import { useConfirm } from "../components/ui/confirm";
import { CopyField } from "../components/ui/copy";
import { DotArt, DotRange, Figure, laptopArt, Unit } from "../components/dots";
import { EmptyState, Notice, Skeleton, Spinner, TableSkeleton } from "../components/ui/feedback";
import { Field, Input, InputAffix } from "../components/ui/input";
import { StatusBadge } from "../components/ui/status";
import { Cell2, Table, Td, Th, Tr } from "../components/ui/table";
import { ago, cores, credits, dur, mem, when } from "../format";
import { usePoll } from "../lib/poll";
import { UNIT_HOUR } from "../lib/prices";
import { cn } from "../lib/utils";
import { fileURL, MESHLY } from "../lib/releases";
import { runsOrg, useSession } from "../session";

// What a machine can earn when apps fill it: apps pay UNIT_HOUR for
// every ¼ core or 256 MB they reserve, so a machine holds as many such units
// as both its cores and its memory allow. An upper bound, said as one.
export const unitsShared = (cores: number, memGB: number) => Math.max(0, Math.floor(Math.min(cores * 4, (memGB * 1024) / 256)));

// EarnEstimate: two sliders and what they could earn an hour.
function EarnEstimate({ compact }: { compact?: boolean }) {
  const [c, setC] = useState(2);
  const [m, setM] = useState(4);
  const perHour = unitsShared(c, m) * UNIT_HOUR;
  const row = (label: string, value: string, input: JSX.Element) => (
    <label className="flex flex-col gap-2 text-sm">
      <span className="flex items-baseline justify-between"><span className="text-fg-2">{label}</span><span className="font-medium tnum">{value}</span></span>
      {input}
    </label>
  );
  return (
    <div className={cn("flex flex-col gap-4", compact && "gap-3")}>
      {row("CPU you share", `${c} ${c === 1 ? "core" : "cores"}`, <DotRange min={1} max={16} value={c} onChange={setC} label="Cores to share" />)}
      {row("Memory you share", `${m} GB`, <DotRange min={1} max={32} value={m} onChange={setM} label="Memory to share, in gigabytes" />)}
      <div className="rounded-lg bg-accent-soft px-4 py-3">
        <div className="flex items-baseline gap-1.5"><Figure className="text-3xl text-accent-fg">{perHour.toLocaleString()}</Figure><span className="text-sm text-fg-2"><Unit>credits</Unit> an hour, at most</span></div>
        <p className="mt-1 text-xs text-fg-3">When apps fill it. They arrive as the community needs room, so most hours earn less. A warm standby earns a quarter.</p>
      </div>
    </div>
  );
}

// The kind of computer this browser runs on, to start on its instructions.
const thisComputer = (): "laptop" | "mac" | "server" => {
  const ua = navigator.userAgent;
  return /Mac OS X|Macintosh/.test(ua) && !/iPhone|iPad/.test(ua) ? "mac" : /Linux|X11/.test(ua) && !/Android/.test(ua) ? "server" : "laptop";
};

// WaitForJoin: after the app is installed, says when this account's new
// machine shows up, so nobody has to go and look.
function WaitForJoin({ what }: { what: string }) {
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity?mine=1"), 4000);
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (caps.data && !seen.current) seen.current = new Set(caps.data.map((c) => c.id));
  }, [caps.data]);
  const fresh = seen.current ? caps.data?.find((c) => !seen.current!.has(c.id)) : undefined;
  if (fresh)
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-ok/25 bg-ok-soft px-4 py-3 text-sm" role="status">
        <CheckCircle2 className="size-4 text-ok-fg" aria-hidden />
        <span className="flex-1"><b className="font-medium">{fresh.machine_name || fresh.name}</b> joined. It starts taking apps once it's usable.</span>
        <Button size="sm" asChild><Link to={`/provide/${fresh.id}`}>Open it<ArrowRight /></Link></Button>
      </div>
    );
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-2/60 px-4 py-3 text-sm text-fg-2" role="status" aria-live="polite">
      <Spinner />Waiting for your {what} to join. This page updates by itself.
    </div>
  );
}

export function ProvideHome() {
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity?mine=1"), 4000);
  const list = caps.data ?? [];
  const sum = (k: keyof Capacity, of = list) => of.reduce((a, c) => a + ((c[k] as number) || 0), 0);
  const nav = useNavigate();
  const add = <Button asChild><Link to="/provide/add"><Plus />Add a machine</Link></Button>;
  return (
    <>
      <PageHeader
        title="Machines"
        description="Capacity you share. Your own programs always come first: apps run at the lowest priority and leave when you need the memory."
        actions={caps.data && !list.length ? undefined : add}
      />
      {!(caps.data && !list.length) && <Stats>
        <Stat label="Credits earned" value={credits(sum("earned"))} loading={caps.loading} />
        <Stat label="Memory free now" value={mem(sum("free_mem_mb"))} hint={`of ${mem(sum("alloc_mem_mb", list.filter(taking)))} shared`} loading={caps.loading} />
        <Stat label="App copies running" value={sum("apps")} loading={caps.loading} />
        <Stat label="Time in the pool" value={dur(sum("pool_ms"))} loading={caps.loading} />
      </Stats>}
      {caps.error && <Notice tone="bad" title="Could not load your machines" onRetry={caps.reload}>{caps.error}</Notice>}
      {caps.data && !list.length ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <BrandFrame>
            <Card>
              <EmptyState art={<DotArt rows={laptopArt} size={10} />} title="Share your first machine" description="A Windows laptop or a Mac with the desktop app, or a Linux server with one command. It takes about five minutes." action={add} />
            </Card>
          </BrandFrame>
          <Card>
            <CardHeader title="What you could earn" description="Credits pay for your own apps, VPSs and jobs." />
            <CardBody className="pt-4"><EarnEstimate compact /></CardBody>
          </Card>
        </div>
      ) : (
      <Card>
        {caps.loading ? (
          <TableSkeleton rows={2} cols={6} />
        ) : (
          <Table>
            <thead><tr><Th>Machine</Th><Th>Status</Th><Th>Free memory</Th><Th num>Apps</Th><Th>Last check-in</Th><Th num>Earned</Th></tr></thead>
            <tbody>
              {list.map((c) => (
                <Tr key={c.id} onClick={() => nav(`/provide/${c.id}`)}>
                  <Td><Cell2 top={<Link to={`/provide/${c.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{c.machine_name || c.name}</Link>} sub={`${c.os || "Not joined yet"} · ${c.org_name || "Community"}`} /></Td>
                  <Td>
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge s={c.status} />
                      {c.detail && <span className="max-w-64 truncate text-xs text-fg-3" title={c.detail}>{c.detail}</span>}
                      {c.update_to && <span className="text-xs font-medium text-warn-fg">Update to {c.update_to}</span>}
                    </div>
                  </Td>
                  <Td><CapacityMemory c={c} /></Td>
                  <Td num>{c.apps}</Td>
                  <Td className="whitespace-nowrap text-fg-3">{ago(c.last_seen)}</Td>
                  <Td num>{credits(c.earned)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      )}
    </>
  );
}

// AddMachine: a Windows laptop or a Mac joins with the desktop app; a Linux server
// promises capacity here and joins with the CLI and a one-time key.
export function AddMachine() {
  const { me } = useSession();
  const [kind, setKind] = useState<"laptop" | "mac" | "server">(thisComputer);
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
      <PageHeader title="Add a machine" back={{ to: "/provide", label: "Machines" }} description="Share spare CPU and memory. You earn credits for every minute apps run on it." />
      <PageGrid rail={
        <>
          <RailCard title="What you could earn"><EarnEstimate compact /></RailCard>
          <RailCard title="Your programs come first">
            <ul className="flex list-disc flex-col gap-1.5 pl-4 text-sm text-fg-2">
              <li>Apps run at the lowest CPU priority.</li>
              <li>If you need the memory, the newest app leaves at once.</li>
              <li>Apps run in isolated containers and can't see your files.</li>
              <li>Pause or stop sharing at any time.</li>
            </ul>
          </RailCard>
        </>
      }>
        {kind === thisComputer() && <p className="-mb-3 text-sm text-fg-3">We picked the kind of computer you're on. Choose another to share a different one.</p>}
        <ChoiceCards value={kind} onChange={setKind} label="Kind of machine" className="lg:grid-cols-3">
          <ChoiceCard value="laptop" icon={<Laptop />} title="A Windows laptop or PC" description="The desktop app sets everything up and shows live graphs." />
          <ChoiceCard value="mac" icon={<Laptop />} title="A Mac with an Apple chip" description="One command installs the desktop app; it runs the agent in a small Linux VM." />
          <ChoiceCard value="server" icon={<Server />} title="A Linux computer or server" description="One command; you allow it in the browser. Runs as a system service." />
        </ChoiceCards>
        {kind === "laptop" && (
          <Card>
            <CardBody className="p-6">
              <StepList
                steps={[
                  {
                    title: "Get the desktop app",
                    body: me?.downloads["Meshly.zip"] ? (
                      <>
                        <p>Download Meshly, unzip it, and open <b className="font-medium text-fg">Meshly.exe</b> from the unzipped folder.</p>
                        <div><Button asChild variant="secondary"><a href={me.public_url === MESHLY ? fileURL("Meshly.zip") : "/download/Meshly.zip"} download><Download />Download Meshly for Windows</a></Button></div>
                      </>
                    ) : (
                      <p>Ask your admin for the desktop app (Meshly.zip), unzip it and open <b className="font-medium text-fg">Meshly.exe</b>.</p>
                    ),
                  },
                  { title: <>Log in as <span className="font-mono text-sm">{me?.user.email}</span></>, body: <p>Use this account, so the laptop's credits come to you.</p> },
                  { title: "It starts sharing", body: <><p>Meshly promises the laptop's capacity, installs the agent in WSL and joins. The laptop then shows up in <Link to="/provide" className="link">Machines</Link> and moves from promised to usable.</p><WaitForJoin what="laptop" /></> },
                ]}
              />
            </CardBody>
          </Card>
        )}
        {kind === "mac" && (
          <Card>
            <CardBody className="p-6">
              <StepList
                steps={[
                  {
                    title: "Install the desktop app",
                    body: (
                      <>
                        <p>In Terminal, run this (without sudo). It puts Meshly in your Applications folder and opens it in your browser. Meshly gets Lima, which runs its Linux VM, by itself: no Homebrew needed.</p>
                        <CopyField prompt text={`curl -fsSL ${me?.public_url ?? ""}/install.sh | sh`} label="Copy install command" />
                        <p className="text-sm text-fg-3">M1 or later, macOS 13 or later. Read it first if you like: <a href="/install.sh" target="_blank" rel="noreferrer" className="link font-mono text-xs">install.sh</a>.</p>
                      </>
                    ),
                  },
                  { title: <>Log in as <span className="font-mono text-sm">{me?.user.email}</span></>, body: <p>Use this account, so the Mac's credits come to you.</p> },
                  { title: "It starts sharing", body: <><p>Meshly makes a small Linux VM, installs the agent in it and joins. The VM can't see your files. The Mac then shows up in <Link to="/provide" className="link">Machines</Link>. After a restart, open Meshly and press Start sharing.</p><WaitForJoin what="Mac" /></> },
                ]}
              />
            </CardBody>
          </Card>
        )}
        {kind === "server" && !join && (
          // One command (decision 0034): it installs Podman and meshly, asks how
          // much to share, and opens the browser to allow the computer as yours.
          <Card>
            <CardHeader title="Run this on the computer" description="In its terminal. It installs Podman and the meshly command, asks how much to share, then opens your browser (or shows a link and a code, for a server with no screen) so you allow it as yours." />
            <CardBody className="flex flex-col gap-3">
              <CopyField prompt text={`curl -fsSL ${me?.public_url ?? ""}/install.sh | sudo sh`} label="Copy install command" />
              <p className="text-sm text-fg-3">
                Linux on {me?.downloads["meshly-linux-arm64"] ? "x86-64 or 64-bit ARM" : "x86-64"} with systemd: Ubuntu, Debian, Linux Mint, Fedora and the like.{" "}
                {me?.downloads["meshly-linux-arm64"] && "An ARM computer gets only apps whose image has an ARM build. "}Read it first if you like:{" "}
                <a href="/install.sh" target="_blank" rel="noreferrer" className="link font-mono text-xs">install.sh</a>.
              </p>
              <WaitForJoin what="computer" />
            </CardBody>
          </Card>
        )}
        {kind === "server" && !join && (
          <Card>
            <form onSubmit={promise}>
              <CardHeader title="Or with a one-time key" description="For a script, or a server where nobody can open a browser: say how much it shares here, and run the command it gives you. The agent checks it against what the server really has and never shares more." />
              <CardBody className="flex flex-col gap-4">
                <Field label="Name" htmlFor="srv-name">
                  <Input id="srv-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="lab-server-1" required autoComplete="off" spellCheck={false} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="CPU" htmlFor="srv-cpu">
                    <InputAffix suffix="cores"><Input id="srv-cpu" type="number" min={0.25} step={0.25} value={cpu} onChange={(e) => setCpu(+e.target.value)} className="pr-14 tnum" /></InputAffix>
                  </Field>
                  <Field label="Memory" htmlFor="srv-mem">
                    <InputAffix suffix="GB"><Input id="srv-mem" type="number" min={0.25} step={0.25} value={memGB} onChange={(e) => setMemGB(+e.target.value)} className="pr-11 tnum" /></InputAffix>
                  </Field>
                </div>
                {err && <Notice tone="bad">{err}</Notice>}
                <div><Button type="submit" loading={busy}><KeyRound />Promise and get a join key</Button></div>
              </CardBody>
            </form>
          </Card>
        )}
        {kind === "server" && join && <JoinSteps join={join} capId={capId} />}
      </PageGrid>
    </>
  );
}

function JoinSteps({ join, capId }: { join: JoinInfo; capId: string }) {
  const { me } = useSession();
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity?mine=1"), 3000);
  const c = caps.data?.find((x) => x.id === capId);
  const joined = !!c && c.status !== "promised";
  // $(uname -m) picks the server's CPU; a control plane with no ARM build may be too old to know that name.
  const cli = me?.downloads["meshly-linux-arm64"] ? "meshly-linux-$(uname -m)" : "meshly-linux-amd64";
  return (
    <Card>
      <CardHeader title="Join the server" description="On the server (Linux with Podman), as root." />
      <CardBody className="p-6">
        <StepList
          steps={[
            ...(me?.downloads["meshly-linux-amd64"]
              ? [{ title: "Install the CLI", body: <CopyField prompt text={`sudo curl -fsSL ${join.server}/download/${cli} -o /usr/local/bin/meshly && sudo chmod +x /usr/local/bin/meshly`} label="Copy install command" /> }]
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
              body: c ? (
                <>
                  {!joined && <span className="flex items-center gap-2 text-fg-3"><Spinner />Waiting for the server to check in…</span>}
                  <div className="rounded-lg border border-border p-4"><Lifecycle status={c.status} detail={c.detail} /></div>
                  {joined && <div><Button asChild variant="secondary"><Link to={`/provide/${c.id}`}>Open {c.machine_name || c.name}<ArrowRight /></Link></Button></div>}
                </>
              ) : <Skeleton className="h-16 w-full" />,
            },
          ]}
        />
      </CardBody>
    </Card>
  );
}

const windows: [string, string][] = [["60", "1 h"], ["360", "6 h"], ["1440", "24 h"], ["10080", "7 d"]];

// MachinePage: one shared machine, for its provider; with server, one of an
// organization's servers, for its admin or the member whose key it joined with
// (servers join again with that key).
// MoveVPSAway: before its owner switches a machine off (decision 0041), its
// VPSs move to machines with room as planned moves that lose nothing, after
// a 10-minute warning to their programs.
function MoveVPSAway({ machineId, label }: { machineId: string; label: string }) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ name: string; to?: string; at?: number; why?: string }[] | null>(null);
  const go = async () => {
    const ok = await confirm({
      title: `Move the VPSs on ${label} away?`,
      description: "Each moves to another machine with room in 10 minutes, losing nothing: it stops here, sends everything it has saved, and starts there. Their owners and programs are told now. Wait until they have moved before you switch it off.",
      confirmLabel: "Move them away",
    });
    if (!ok) return;
    setBusy(true);
    try {
      const out = await api<{ vps: { name: string; to?: string; at?: number; why?: string }[] }>(`/api/v1/machines/${machineId}/move-vps`, { method: "POST" });
      setDone(out.vps);
      if (out.vps.length === 0) toast("No VPS runs on it");
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <Card>
      <CardHeader title="Before you switch it off"
        description="VPSs on a machine that just goes off move later, from their newest copy, and their programs restart. Moved first, they lose nothing." />
      <CardBody className="flex flex-col gap-3">
        <div><Button variant="secondary" onClick={go} loading={busy}><ArrowRight />Move its VPSs away</Button></div>
        {done && done.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm">
            {done.map((x) => (
              <li key={x.name} className={x.why ? "text-fg-3" : "text-fg-2"}>
                <span className="font-medium">{x.name}</span>: {x.why ? x.why : `moves to ${x.to}${x.at ? ` at ${new Date(x.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}`}
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

// EdoraxCard: whether this machine runs Edorax learners' labs, and how to
// change that. It is changed on the machine itself, as its owner's choice: in
// the Meshly app on a Mac or Windows laptop, with the meshly command on Linux.
function EdoraxCard({ c }: { c: Capacity }) {
  const on = c.role === "labs";
  const linux = c.os === "linux";
  return (
    <Card>
      <CardHeader
        title={<span className="flex items-center gap-2"><FlaskConical className="size-4 text-fg-3" aria-hidden />{on ? "Sharing with Edorax" : "Edorax labs"}</span>}
        description={on
          ? `This machine runs hands-on labs for learners on Edorax, DevWeekends' learning platform, instead of apps.${c.labs ? ` ${c.labs === 1 ? "1 lab is" : `${c.labs} labs are`} running now.` : ""}`
          : "Let learners on Edorax, DevWeekends' learning platform, use this machine for their hands-on labs. It then runs labs instead of apps, and earns credits while they run."}
      />
      <CardBody>
        {linux ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-fg-2">{on ? "To stop, run this on the machine:" : "To start, run this on the machine:"}</p>
            <CopyField prompt text={on ? "sudo meshly labs off" : "sudo meshly labs on"} label={on ? "Copy the command that stops labs" : "Copy the command that starts labs"} />
          </div>
        ) : (
          <p className="text-sm text-fg-2">
            {on ? <>To stop, open Meshly on this computer and press <b className="font-medium text-fg">Stop sharing with Edorax</b>.</>
              : <>Open Meshly on this computer and press <b className="font-medium text-fg">Share with Edorax</b>.</>}
          </p>
        )}
      </CardBody>
    </Card>
  );
}

// isLinuxServer: os is windows-wsl, mac, or a Linux server's name.
const isLinuxServer = (c: Capacity) => !!c.os && !c.os.startsWith("windows") && c.os !== "mac";
// mayHaveCLI: a Linux server, or a Windows laptop whose Ubuntu may run the
// meshly command instead of the app (we can't tell which from here).
const mayHaveCLI = (c: Capacity) => isLinuxServer(c) || c.os === "windows-wsl";

// UpdateNotice: this machine's agent is older than the release the server
// hands out (decision 0057). A laptop with the app updates by installing it
// again; a Linux server, or a laptop's Ubuntu set up with the meshly command,
// with meshly update, which older CLIs don't have, hence the download first.
// Once updated, servers install new releases by themselves (decision 0077).
function UpdateNotice({ c }: { c: Capacity }) {
  const linux = isLinuxServer(c);
  const cli = `sudo curl -fsSL ${window.location.origin}/download/meshly-linux-$(uname -m) -o /usr/local/bin/meshly && sudo chmod +x /usr/local/bin/meshly && sudo meshly update`;
  return (
    <Notice tone="warn" title={`Update to Meshly ${c.update_to}`}>
      <div className="flex flex-col gap-2">
        <span>
          This machine runs {c.agent_version ? `Meshly ${c.agent_version}` : "a Meshly older than v0.1.0"}, which misses fixes and features{" "}
          {c.agent_version ? "" : "such as sharing with labs "}that the newest release has.
          {linux ? " On the server, run:" : <> Set up with the Meshly app? <Link to="/download" className="font-medium underline">Download the app</Link> again and open it: it keeps your settings.</>}
        </span>
        {!linux && c.os === "windows-wsl" && <span>Set up with the meshly command in Ubuntu instead? Run this in Ubuntu:</span>}
        {mayHaveCLI(c) && <CopyField text={cli} prompt label="Copy the update command" />}
        {mayHaveCLI(c) && <span className="text-fg-3">After this update, a server set up with the meshly command installs each new release by itself, within an hour.</span>}
      </div>
    </Notice>
  );
}

// MachineCommands: what its owner runs on the machine to keep it current,
// pause it, leave, or take Meshly off it completely (decision 0077), so
// nobody has to ask which commands do what.
function MachineCommands({ c }: { c: Capacity }) {
  const rows: { title: string; body: ReactNode; cmd: string; label: string; danger?: boolean }[] = [
    {
      title: "Updates",
      body: "It installs each new Meshly release by itself within an hour, waiting while sandboxes or labs run. To update only when you say so, turn that off:",
      cmd: "sudo meshly autoupdate off",
      label: "Copy the command that turns automatic updates off",
    },
    {
      title: "Pause for a while",
      body: <>It takes no new work, and its apps move to other machines. Start again with <code className="font-mono text-xs">sudo meshly resume</code>.</>,
      cmd: "sudo meshly pause",
      label: "Copy the pause command",
    },
    {
      title: "Leave",
      body: "The agent stops for good and won't start again. Its files stay on the machine, so joining again later is quick.",
      cmd: "sudo meshly leave",
      label: "Copy the leave command",
    },
    {
      title: "Delete everything",
      body: <>Takes this machine off this list and deletes what Meshly put on it: apps, VPSs and their disks, lab machines and sandboxes, settings, the server key and Meshly itself. It shows the list and asks before it deletes anything; add <code className="font-mono text-xs">--dry-run</code> to only see the list. It can't be undone.</>,
      cmd: "sudo meshly leave --everything",
      label: "Copy the command that deletes everything",
      danger: true,
    },
  ];
  return (
    <Card>
      <CardHeader
        title="Update, pause or leave"
        description={c.os === "windows-wsl"
          ? "Run these on the machine, in Ubuntu, if it was set up with the meshly command. Set up with the Meshly app? Use the app's buttons instead."
          : "Run these on the machine itself."}
      />
      <CardBody className="flex flex-col divide-y divide-line">
        {rows.map((r) => (
          <div key={r.title} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
            <h3 className={`text-sm font-semibold ${r.danger ? "text-bad-fg" : ""}`}>{r.title}</h3>
            <p className="text-sm text-fg-2">{r.body}</p>
            <CopyField prompt text={r.cmd} label={r.label} />
          </div>
        ))}
      </CardBody>
    </Card>
  );
}

export function MachinePage({ server }: { server?: boolean }) {
  const { id = "" } = useParams();
  const { me } = useSession();
  const back = !server ? { to: "/provide", label: "Machines" } : runsOrg(me?.user) ? { to: "/org/servers", label: "Servers" } : { to: "/servers", label: "My servers" };
  const nav = useNavigate();
  const confirm = useConfirm();
  const caps = usePoll(() => api<Capacity[]>("/api/v1/capacity"), 4000, [id]);
  // By its promise's id, or by its machine id: meshly join opens /provide/m-… once the machine joins.
  const c = caps.data?.find((x) => x.id === id || x.machine_id === id);
  const [minutes, setMinutes] = useState("60");
  const m = usePoll(
    () => (c?.machine_id ? api<{ device: Point[]; apps: Point[] }>(`/api/v1/machines/${c.machine_id}/metrics?minutes=${minutes}`) : Promise.resolve(null)),
    10000, [c?.machine_id, minutes],
  );
  const [join, setJoin] = useState<JoinInfo | null>(null);
  const [keyBusy, setKeyBusy] = useState(false);
  if (!caps.data)
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
    );
  if (!c)
    return (
      <Card>
        <EmptyState icon={<Server />} title="Not in this cloud" description="This machine was removed, or it belongs to another cloud." action={<Button variant="secondary" asChild><Link to={back.to}>Back to {back.label.toLowerCase()}</Link></Button>} />
      </Card>
    );
  const win = +minutes * 60000;
  const dev = m.data?.device ?? [], apps = m.data?.apps ?? [];
  const label = c.machine_name || c.name;
  const newKey = async () => {
    setKeyBusy(true);
    try {
      setJoin(await api<JoinInfo>(`/api/v1/capacity/${c.id}/key`, { method: "POST" }));
    } catch (e) {
      toast.error((e as Error).message);
    }
    setKeyBusy(false);
  };
  const withdraw = async () => {
    const ok = await confirm({
      title: server ? `Remove ${label}?` : `Stop sharing ${label}?`,
      description: `The machine leaves the pool and its apps move to other machines at once.${server ? " To bring it back, join it again with a server key." : ""}`,
      confirmLabel: server ? "Remove server" : "Stop sharing",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/v1/capacity/${c.id}`, { method: "DELETE" });
      toast.success(server ? `${label} was removed` : `${label} stopped sharing`);
      nav(back.to);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <>
      <PageHeader
        back={back}
        title={<>{label}<StatusBadge s={c.status} /></>}
        meta={
          <>
            <span>{c.os || "Not joined yet"}</span>
            <span>{c.org_name || "Community cloud"}</span>
            <span>{c.provider ? `${server ? "Maintained" : "Provided"} by ${c.provider_name || c.provider}` : server ? "Nobody maintains it" : "No provider"}</span>
            {c.last_seen ? <span>Checked in {ago(c.last_seen)}</span> : null}
            {c.machine_id && <span>{c.agent_version ? `Meshly ${c.agent_version}` : "Meshly older than v0.1.0"}</span>}
          </>
        }
      />
      {c.update_to && <UpdateNotice c={c} />}
      {c.runtime_error && (
        <Notice tone="bad" title="The container runtime is not working">
          Podman says: <span className="font-mono text-xs">{c.runtime_error}</span>. Its apps run on other machines meanwhile. Restarting the machine usually fixes it.
        </Notice>
      )}
      <Card>
        <CardHeader title="Status" />
        <CardBody><Lifecycle status={c.status} detail={c.detail} /></CardBody>
      </Card>
      <Stats>
        <Stat label="Memory free" value={taking(c) ? mem(c.free_mem_mb) : "-"} hint={taking(c) ? `of ${mem(c.alloc_mem_mb)} shared` : "Not taking work"} />
        <Stat label="Shared" value={`${cores(c.offer_cpu_milli || c.promised_cpu_milli)} cores · ${mem(c.offer_mem_mb || c.promised_mem_mb)}`} hint={c.hw_cpu_milli ? `of ${cores(c.hw_cpu_milli)} cores · ${mem(c.hw_mem_mb ?? 0)}` : "Promised"} />
        <Stat label="CPU busy now" value={`${Math.round(c.busy_pct)}%`} hint="Owner included" />
        <Stat label="Time in the pool" value={dur(c.pool_ms)} />
        {!server && <Stat label="Credits earned" value={credits(c.earned)} />}
      </Stats>
      {c.machine_id && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-md font-semibold tracking-[-0.01em]">Usage</h2>
            <Segmented label="Time window" value={minutes} onChange={setMinutes} options={windows} />
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader title="CPU" description="Share of the whole machine" />
              <CardBody>
                <LineChart label="CPU, whole machine, and apps and VPSs" unit="%" max={100} window={win} refetching={m.busy && !!m.data} format={(v) => `${Math.round(v)}`} series={[
                  { label: "Whole machine", color: "var(--chart-muted)", pts: dev.map((p) => [p.t, p.cpu_pct]) },
                  { label: "Apps and VPSs", color: "var(--accent)", fill: true, pts: apps.map((p) => [p.t, p.cpu_pct]) },
                ]} />
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Memory" description="Gigabytes in use" />
              <CardBody>
                <LineChart label="Memory in GB, whole machine, and apps and VPSs" unit=" GB" window={win} refetching={m.busy && !!m.data} series={[
                  { label: "Whole machine", color: "var(--chart-muted)", pts: dev.map((p) => [p.t, p.mem_mb / 1024]) },
                  { label: "Apps and VPSs", color: "var(--accent)", fill: true, pts: apps.map((p) => [p.t, p.mem_mb / 1024]) },
                ]} />
              </CardBody>
            </Card>
          </div>
        </section>
      )}
      {c.machine_id && <MoveVPSAway machineId={c.machine_id} label={label} />}
      {!server && c.machine_id && c.role !== "builder" && <EdoraxCard c={c} />}
      {!server && (
        <Card>
          <CardHeader title="Join again" description="A fresh one-time key, for a machine that was reinstalled or removed. The old machine leaves when the new one joins." />
          <CardBody>
            {join ? <CopyField prompt text={join.cli} label="Copy join command" /> : <Button variant="secondary" onClick={newKey} loading={keyBusy}><KeyRound />New join key</Button>}
          </CardBody>
        </Card>
      )}
      {c.machine_id && mayHaveCLI(c) && <MachineCommands c={c} />}
      <Card className="border-bad/25">
        <CardHeader
          title={server ? "Remove this server" : "Stop sharing"}
          description={`The machine leaves the pool and its apps move elsewhere at once.${server ? " To bring it back, join it again with a server key." : ""}`}
        />
        <CardBody>
          <Button variant="danger-outline" onClick={withdraw}><Unplug />{server ? "Remove this server" : "Stop sharing this machine"}</Button>
        </CardBody>
      </Card>
    </>
  );
}
