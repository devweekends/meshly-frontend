import { ArrowRightLeft, Camera, ChevronDown, Gauge, Globe, HardDrive, History, KeyRound, LifeBuoy, Lock, Network as NetworkIcon, Play, Plus, RotateCcw, Search, Shield, ShieldAlert, SquareTerminal, Trash2 } from "lucide-react";
import { FormEvent, lazy, ReactNode, Suspense, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { api, Point, SSHKey, VPS, vpsDomainCalls, VPSForward, VPSNetwork, VPSOptions, vpsPath, VPSSnapshot, vpsTerminalURL } from "../api";
import { LineChart } from "../components/chart";
import { NetworkGuide } from "../components/network-guide";
import { PageHeader, Stat, Stats } from "../components/page";
import { Fold } from "../components/section";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { ChoiceCard, ChoiceCards, Segmented } from "../components/ui/choice";
import { useConfirm } from "../components/ui/confirm";
import { CopyField } from "../components/ui/copy";
import { EmptyState, Notice, Spinner, TableSkeleton } from "../components/ui/feedback";
import { Field, Input, Textarea } from "../components/ui/input";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "../components/ui/menu";
import { Select } from "../components/ui/select";
import { StatusBadge, Tag } from "../components/ui/status";
import { Switch } from "../components/ui/switch";
import { Cell2, Table, Td, Th, Tr } from "../components/ui/table";
import { TabList, TabPanel, Tabs } from "../components/ui/tabs";
import { Tooltip } from "../components/ui/tooltip";
import { ago, cores, credits, day, mem, stamp, when } from "../format";
import { usePoll } from "../lib/poll";
import { VPS_HOUR } from "../lib/prices";
import { inOrg, useCloud, useSession } from "../session";
import { DomainList } from "./domains";
import { Addr, ChecksBadge, checksOf, ConnectDialog, DetailsPanel, FirewallCard, MoveAddress, ProtectionCard, sizeText, StateMenu, statusLabel, usePower } from "./vps-console";

// VPSs (internal/cp/vps.go, decisions 0020 to 0023): a Linux box with root.
// It runs on one machine, whose disk holds its files. When the platform keeps
// copies (internal/cp/vpscopies.go), its machine sends every write within
// seconds, and if that machine is offline for too long the VPS restarts on
// another one with room from its newest copy (with none, it waits, losing
// nothing). People reach it with the terminal on its page or `meshly ssh`,
// over its machine's own tunnel. While it waits or moves, the page says in
// plain words where its data is and that it is safe.

const VPSTerminal = lazy(() => import("../components/terminal"));

const bytes = (b: number) => (b >= 1 << 30 ? `${+(b / (1 << 30)).toFixed(1)} GB` : b >= 1 << 20 ? `${+(b / (1 << 20)).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);
const everyText = (s?: number) => (!s || s <= 60 ? "every minute" : `every ${Math.round(s / 60)} minutes`);
// savedAt is when the platform last had everything it saved: a copy or a batch.
const savedAt = (v?: VPS | null) => v?.copies.saved_at || Math.max(v?.copies.copied_at ?? 0, v?.copies.logged_at ?? 0);
const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
// betterMachine is a machine online much more than its own, worth moving to
// (decision 0024): its own under 80%, the other at least 15 points more.
const betterMachine = (v: VPS) => {
  const own = v.copies.machine_online_pct ?? 0;
  const best = v.copies.move_options?.[0];
  return own > 0 && own < 80 && best && best.online_pct >= own + 15 ? best : undefined;
};
// recentMove is its newest move in the last day, for a notice on its page.
const recentMove = (v: VPS) => v.events?.find((e) => e.what.startsWith("moved by") && Date.now() - e.at < 24 * 3600 * 1000);
const durText = (s: number) => (s < 90 ? `${s} seconds` : s < 5400 ? `${Math.round(s / 60)} minutes` : `${+(s / 3600).toFixed(1)} hours`);
// What a move after its machine dies can cost (decision 0022): with its write
// log, seconds; with photos only, about a minute.
const lossText = (v: VPS) => (v.copies.mode === "log" ? "the last few seconds of changes" : "the last minute or so of changes");

// SavedStat: when the platform last had everything it saved.
function SavedStat({ v, on }: { v: VPS; on: boolean }) {
  const c = v.copies;
  const newest = savedAt(v);
  if (!newest) return <Stat label="Last saved" value="not yet" hint={on ? "the first copy comes once it runs" : "it has never run"} />;
  if (c.live) {
    const lag = Math.round((c.lag_ms ?? 0) / 1000);
    return lag <= 5
      ? <Stat label="Last saved" value="just now" hint={`every write reaches the platform within seconds · ${bytes(c.bytes ?? 0)} kept, sealed`} />
      : <Stat label="Last saved" value={`${durText(lag)} behind`} hint={`${bytes(c.backlog_bytes ?? 0)} waiting to be sent${c.throttled ? " · disk slowed" : ""}`} />;
  }
  if (v.status === "host_offline")
    return <Stat label="Last saved" value={ago(newest)} hint={`before ${v.machine} went offline · anything newer is on its disk there`} />;
  return <Stat label="Last saved" value={ago(newest)} hint={`${bytes(c.bytes ?? 0)} kept, sealed · ${c.mode === "log" ? "every write within seconds" : everyText(c.every_s)}`} />;
}

// --- list

export function VPSHome() {
  const { me } = useSession();
  const list = usePoll(() => api<VPS[]>("/api/v1/vps"), 5000);
  const nav = useNavigate();
  const paid = !inOrg(me?.user);
  const { busy, power } = usePower(list.reload);
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"all" | "running" | "stopped" | "attention">("all");
  const all = list.data ?? [];
  const needs = (v: VPS) => ["failed", "host_offline", "lost", "waiting"].includes(v.status) || (checksOf(v)?.ok ?? 2) < 2;
  const term = q.trim().toLowerCase();
  const rows = all.filter((v) =>
    (show === "all" || (show === "running" && v.status === "running") || (show === "stopped" && v.status === "stopped") || (show === "attention" && needs(v))) &&
    (!term || [v.name, v.id, v.private_ip, v.public_ip, v.machine, v.image_label, v.owner].some((x) => x?.toLowerCase().includes(term))));
  const count = (f: (v: VPS) => boolean) => all.filter(f).length;
  const anyIP = all.some((v) => v.public_ip); // the column shows only when one of them has an address of its own
  return (
    <>
      <PageHeader
        title="VPS"
        description="Linux servers with root access. Each keeps its files through reboots and moves. Your VPSs talk on a private network, and you reach them through Meshly: links, the terminal and meshly ssh."
        actions={
          <>
            <Button variant="secondary" asChild><Link to="/vps/keys"><KeyRound />SSH keys</Link></Button>
            {all.length ? <Button asChild><Link to="/vps/new"><Plus />New VPS</Link></Button> : null}
          </>
        }
      />
      {list.error && <Notice tone="bad" title="Could not load your VPSs" onRetry={list.reload}>{list.error}</Notice>}
      <Card>
        {list.loading ? (
          <TableSkeleton rows={3} cols={7} />
        ) : all.length === 0 ? (
          <EmptyState
            icon={<SquareTerminal />}
            title="No VPS yet"
            description="A VPS is a Linux server of your own, with root: install anything, run anything that keeps running, and keep your files."
            action={<Button asChild><Link to="/vps/new"><Plus />New VPS</Link></Button>}
          />
        ) : (
          <>
            <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-fg-4" aria-hidden />
                <Input className="h-8 pl-8" aria-label="Find a VPS" placeholder="Find by name, ID, address or machine" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              <Segmented label="Show" value={show} onChange={setShow} className="flex-wrap"
                options={[["all", `All ${all.length}`], ["running", `Running ${count((v) => v.status === "running")}`],
                  ["stopped", `Stopped ${count((v) => v.status === "stopped")}`], ["attention", `Needs a look ${count(needs)}`]]} />
            </div>
            {rows.length === 0 ? (
              <p className="p-6 text-center text-sm text-fg-3">No VPS matches.</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Name</Th>
                    <Th>State</Th>
                    <Th>Status checks</Th>
                    <Th>Private address</Th>
                    {anyIP && <Th>Public address</Th>}
                    <Th>Machine</Th>
                    {paid && <Th num>Credits</Th>}
                    <Th><span className="sr-only">Actions</span></Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((v) => (
                    <Tr key={v.name} onClick={() => nav(`/vps/${v.name}`)}>
                      <Td>
                        <Cell2 top={<Link to={`/vps/${v.name}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{v.name}</Link>}
                          sub={<span className="flex items-center gap-1.5 whitespace-nowrap" title={`${v.image_label}, created ${when(v.created)}`}>
                            {sizeText(v)} · {day(v.created)}{v.delete_protection && <Lock className="size-3" aria-label="Delete protection on" />}
                          </span>} />
                      </Td>
                      <Td><StatusBadge s={v.status} label={statusLabel[v.status]} /></Td>
                      <Td><ChecksBadge v={v} short /></Td>
                      <Td><Addr ip={v.private_ip} /></Td>
                      {anyIP && <Td>
                        <span className="flex items-center gap-1">
                          <Addr ip={v.public_ip} />
                          {v.public_ip && !v.firewall_on && <Tooltip content="Its firewall is off: every port is open"><ShieldAlert className="size-3.5 text-warn-fg" aria-label="Firewall off" /></Tooltip>}
                        </span>
                      </Td>}
                      <Td>{v.machine ? <Tag>{v.machine}</Tag> : <span className="text-fg-4">-</span>}</Td>
                      {paid && <Td num>{credits(v.credits)}</Td>}
                      <Td className="text-right">
                        <StateMenu compact v={v} busy={busy} onPower={(a) => power(v.name, a)} onConnect={() => nav(`/vps/${v.name}?connect=1`)} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </>
        )}
      </Card>
    </>
  );
}

// --- create

export function VPSNew() {
  const { me } = useSession();
  const { targetName, target } = useCloud();
  const community = target === "community";
  const diskRate = me?.storage?.disk_gb_hour ?? 0;
  const nav = useNavigate();
  const opts = usePoll(() => api<VPSOptions>("/api/v1/vps-options"), 60_000);
  const keys = usePoll(() => api<SSHKey[]>("/api/v1/ssh-keys"), 30_000);
  const [name, setName] = useState("");
  const [image, setImage] = useState("ubuntu-24.04");
  const [size, setSize] = useState("medium");
  const [disk, setDisk] = useState("10");
  const [setup, setSetup] = useState("");
  const [startup, setStartup] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const o = opts.data;
  const sizes = Object.entries(o?.sizes ?? me?.sizes ?? {})
    .filter(([, s]) => s.mem_mb >= (o?.min_mem_mb ?? 512))
    .sort((a, b) => a[1].cpu_milli - b[1].cpu_milli);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[a-z]([a-z0-9-]{0,28}[a-z0-9])?$/.test(name)) return setErr("Name: 1 to 30 lowercase letters, digits or dashes, starting with a letter. It becomes the VPS's hostname.");
    if (community && !understood) return setErr("Please read what a community VPS can and can't promise, and tick the box.");
    setErr("");
    setBusy(true);
    try {
      await api<VPS>("/api/v1/vps", { method: "POST", body: { name, image, size, disk_gb: Number(disk), setup, startup } });
      toast.success(`${name} is being created`);
      nav(`/vps/${name}`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="New VPS" back={{ to: "/vps", label: "VPS" }} description={`On ${targetName}${community ? "'s shared machines" : "'s servers"}.`} />
      <Card className="max-w-3xl">
        <CardBody className="p-5 sm:p-6">
          <form onSubmit={submit} noValidate className="flex flex-col gap-6">
            <Field label="Name" htmlFor="vps-name" hint="Its hostname, and how you reach it: meshly ssh NAME.">
              <Input id="vps-name" value={name} onChange={(e) => setName(e.target.value.toLowerCase())} placeholder="my-box" autoFocus autoComplete="off" spellCheck={false} />
            </Field>

            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1 text-sm font-medium">System</legend>
              <ChoiceCards value={image} onChange={setImage} label="System">
                {(o?.images ?? [{ id: "ubuntu-24.04", label: "Ubuntu 24.04 LTS", image: "" }]).map((im) => (
                  <ChoiceCard key={im.id} value={im.id} title={im.label} description={im.image || undefined} />
                ))}
              </ChoiceCards>
            </fieldset>

            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1 text-sm font-medium">Size</legend>
              <ChoiceCards value={size} onChange={setSize} label="Size">
                {sizes.map(([k, s]) => (
                  <ChoiceCard key={k} value={k} title={k.charAt(0).toUpperCase() + k.slice(1)}
                    description={`${cores(s.cpu_milli)} vCPU · ${mem(s.mem_mb)} memory`}
                    meta={community ? `${credits(s.units * VPS_HOUR)} credits/h` : undefined} />
                ))}
              </ChoiceCards>
              {community && <p className="text-sm text-fg-3">{diskRate > 0
                ? `Billed per minute while it runs. Its disk costs ${credits(diskRate)} credit${diskRate === 1 ? "" : "s"} an hour per GB while you keep it, on or off.`
                : "Billed per minute while it runs. A stopped VPS costs nothing and keeps its files."}</p>}
            </fieldset>

            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1 text-sm font-medium">Disk</legend>
              <ChoiceCards value={disk} onChange={setDisk} label="Disk">
                {(o?.disk_gb ?? [10, 20, 40]).map((gb) => (
                  <ChoiceCard key={gb} value={String(gb)} title={`${gb} GB`} description={gb === 10 ? "Enough for most things" : gb === 20 ? "Room for builds and data" : "Big projects"}
                    meta={community && diskRate > 0 ? `${credits(gb * diskRate)} credits/h` : undefined} />
                ))}
              </ChoiceCards>
            </fieldset>

            <details className="group flex flex-col gap-3 text-sm">
              <summary className="cursor-pointer font-medium text-fg-2 hover:text-fg">When it starts (optional)</summary>
              <div className="mt-3 flex flex-col gap-4">
                <Field label="Setup script" optional htmlFor="new-setup"
                  hint="Runs once, as root, when it first starts: install what your programs need. Its output: /var/log/meshly-setup.log.">
                  <Textarea id="new-setup" value={setup} onChange={(e) => setSetup(e.target.value)} rows={4} spellCheck={false}
                    placeholder={"apt-get update\napt-get install -y nodejs npm git\ngit clone https://github.com/you/app /root/app"} className="font-mono text-xs" />
                </Field>
                <Field label="Startup command" optional htmlFor="new-startup"
                  hint="Kept running: started after the setup script, at every boot and after a move, and again whenever it stops.">
                  <Textarea id="new-startup" value={startup} onChange={(e) => setStartup(e.target.value)} rows={2} spellCheck={false}
                    placeholder="cd /root/app && npm install && npm start" className="font-mono text-xs" />
                </Field>
              </div>
            </details>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">SSH keys</span>
              {keys.loading ? (
                <span className="flex items-center gap-2 text-sm text-fg-3"><Spinner />Loading…</span>
              ) : keys.data?.length ? (
                <p className="text-sm text-fg-2">
                  Your {keys.data.length} key{keys.data.length > 1 ? "s" : ""} will log in as root with <code className="font-mono text-xs">meshly ssh</code>.{" "}
                  <Link to="/vps/keys" className="text-link hover:underline">Manage keys</Link>
                </p>
              ) : (
                <Notice tone="info" action={<Button size="sm" variant="secondary" asChild><Link to="/vps/keys"><KeyRound />Add a key</Link></Button>}>
                  No SSH keys yet. The terminal on its page works without one; for <code className="font-mono text-xs">ssh</code>, add your public key, now or later.
                </Notice>
              )}
            </div>

            {community ? (
              <div className="flex flex-col gap-3 rounded-lg border border-warn/30 bg-warn-soft/50 p-4">
                <div className="flex items-center gap-2 font-medium"><ShieldAlert className="size-4 text-warn-fg" />What a community VPS can and can't promise</div>
                <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-fg-2">
                  {o?.copies ? (
                    <>
                      <li>It runs on a volunteer's machine. That machine sends every change to its disk, sealed, within seconds of it being saved (on machines that can't, a copy {everyText(o.copy_every_s)}).</li>
                      <li>If the machine goes offline for more than a few minutes, your VPS <strong>restarts on another machine from its newest copy</strong>. Programs restart, and <strong>the last few seconds of changes can be lost</strong> (up to a minute on machines without the write log, more if its internet couldn't keep up).</li>
                    </>
                  ) : (
                    <>
                      <li>It runs on a volunteer's machine and <strong>stays on that machine</strong>. If the machine goes offline, your VPS waits there, unreachable but intact, and comes back with it.</li>
                      <li>If that machine leaves the platform for good, <strong>its disk goes with it</strong>. Keep backups of anything that matters.</li>
                    </>
                  )}
                  <li>The machine's owner controls their computer: they could look inside a running VPS. <strong>Don't keep secrets or other people's personal data on it.</strong> Organizations' servers are the place for those.</li>
                  <li>Good for: learning Linux, side projects, bots, builds, tools you run yourself.</li>
                </ul>
                <label className="flex items-start gap-2.5 text-sm">
                  <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} className="mt-0.5 size-4 accent-[var(--accent)]" />
                  I understand, and won't rely on it for data I can't afford to lose.
                </label>
              </div>
            ) : (
              <Notice tone="info">
                {o?.copies
                  ? <>It runs on one of {targetName}'s servers, which sends every change to its disk within seconds of it being saved. If that server is offline for more than a few minutes, the VPS restarts on another one from its newest copy.</>
                  : <>It runs on one of {targetName}'s servers and stays there. While that server is offline, the VPS waits for it.</>}
              </Notice>
            )}

            {err && <Notice tone="bad">{err}</Notice>}
            <div className="flex justify-end">
              <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create VPS"}</Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </>
  );
}

// --- one VPS

export function VPSPage() {
  const { name = "" } = useParams();
  const nav = useNavigate();
  const confirm = useConfirm();
  const { me } = useSession();
  const paid = !inOrg(me?.user);
  const r = usePoll(() => api<VPS>(vpsPath(name)), 3000, [name]);
  const v = r.data;
  const [params, setParams] = useSearchParams();
  const tab = tabAlias[params.get("tab") ?? ""] ?? "details";
  const setTab = (t: string) => setParams((p) => {
    const n = new URLSearchParams(p);
    n.set("tab", t);
    n.delete("connect");
    return n;
  }, { replace: true });
  const [connectOpen, setConnectOpenState] = useState(() => params.get("connect") === "1");
  const setConnectOpen = (o: boolean) => {
    setConnectOpenState(o);
    if (!o && params.get("connect")) setParams((p) => {
      const n = new URLSearchParams(p);
      n.delete("connect");
      return n;
    }, { replace: true });
  };
  const [busy, setBusy] = useState("");
  const [moveTarget, setMoveTarget] = useState("");
  const [hideSuggest, setHideSuggest] = useState(() => Number(localStorage.getItem(`vps-move-hint:${name}`) ?? 0) > Date.now());

  const power = async (action: "start" | "stop" | "reboot") => {
    if (action !== "start") {
      const ok = await confirm({
        title: action === "stop" ? `Stop ${name}?` : `Reboot ${name}?`,
        description: action === "stop"
          ? "Everything running in it stops, and open terminals close. Its files stay, and a stopped VPS isn't billed."
          : "Everything running in it restarts, and open terminals close. Its files stay.",
        confirmLabel: action === "stop" ? "Stop" : "Reboot",
      });
      if (!ok) return;
    }
    setBusy(action);
    try {
      await api<VPS>(vpsPath(name, "/power"), { method: "POST", body: { action } });
      toast.success(action === "start" ? `${name} is starting` : action === "stop" ? `${name} is stopping` : `${name} is rebooting`);
      r.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const move = async () => {
    const ok = await confirm({
      title: `Move ${name} now?`,
      description: v?.status === "failed"
        ? `It moves to another machine and starts there. If ${v.machine} saved anything of it, that is sent first: nothing is lost.`
        : `It restarts on ${v?.copies.move_to || "another machine"} from its newest copy${savedAt(v) ? `, saved ${ago(savedAt(v))}` : ""}. Anything ${v?.machine || "its old machine"} saved after that and hadn't sent stays on its disk there, and is not brought over. Waiting instead loses nothing.`,
      confirmLabel: "Move now",
    });
    if (!ok) return;
    setBusy("move");
    try {
      await api<VPS>(vpsPath(name, "/move"), { method: "POST" });
      toast.success(`${name} is moving to another machine`);
      r.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  // startMoveNow: a move that waits for its warning time (decision 0041)
  // starts now.
  const startMoveNow = async () => {
    setBusy("move");
    try {
      await api<VPS>(vpsPath(name, "/move"), { method: "POST" });
      toast.success(`${name} is moving now`);
      r.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  // planMove moves it while its machine is online (decision 0024): it stops,
  // sends everything it saved, and starts on the other machine from that.
  const planMove = async (to: string) => {
    const ok = await confirm({
      title: `Move ${name} to ${to}?`,
      description: `It stops on ${v?.machine}, sends everything it has saved, then starts on ${to} from that copy: nothing is lost. It is down while that happens, a few minutes for a small disk, longer for a big one (${bytes(v?.copies.bytes ?? 0)} kept).`,
      confirmLabel: `Move to ${to}`,
    });
    if (!ok) return;
    setBusy("move");
    try {
      await api<VPS>(vpsPath(name, "/move"), { method: "POST", body: { to } });
      toast.success(`${name} is moving to ${to}`);
      r.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const cancelMove = async () => {
    setBusy("move");
    try {
      await api<VPS>(vpsPath(name, "/move"), { method: "DELETE" });
      toast.success(`${name} stays on ${v?.machine}`);
      r.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const setLagBudget = async (s: number) => {
    setBusy("settings");
    try {
      await api<VPS>(vpsPath(name, "/settings"), { method: "PUT", body: { lag_budget: s } });
      toast.success(s ? `${name}'s disk slows down before it falls ${durText(s)} behind` : `${name}'s disk is never slowed`);
      r.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const setMoveAfter = async (min: number) => {
    setBusy("settings");
    try {
      await api<VPS>(vpsPath(name, "/settings"), { method: "PUT", body: { move_after_min: min } });
      toast.success(min ? `${name} moves if its machine is offline for ${min} minutes` : `${name} waits for its machine`);
      r.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const remove = async () => {
    if (v?.delete_protection) {
      toast.error(`${name} has delete protection on: turn it off on its Security tab first`);
      setTab("security");
      return;
    }
    const ok = await confirm({
      title: `Delete ${name}?`,
      description: v?.copies.on
        ? "Its disk is erased on its machine, and its saved copies are deleted: every file in it is gone for good. This can't be undone."
        : "Its disk is erased on its machine: every file in it is gone for good. This can't be undone.",
      confirmLabel: "Delete VPS",
      destructive: true,
      typeToConfirm: name,
    });
    if (!ok) return;
    try {
      await api(vpsPath(name), { method: "DELETE" });
      toast.success(`${name} is being deleted`);
      nav("/vps");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  if (r.error && !v) return <Notice tone="bad" title={`Could not load ${name}`} onRetry={r.reload}>{r.error}</Notice>;
  const on = v?.power === "on";
  const gone = v?.status === "deleting" || v?.status === "lost";
  return (
    <>
      <PageHeader
        title={<>{name}{v && <StatusBadge s={v.status} label={statusLabel[v.status]} />}</>}
        back={{ to: "/vps", label: "VPS" }}
        description={v ? `${v.image_label} · ${sizeText(v)} · ${mem(v.disk_mb)} disk` : undefined}
        actions={v && !gone && (
          <>
            {!on && <Button onClick={() => power("start")} disabled={!!busy}><Play />{busy === "start" ? "Starting…" : "Start"}</Button>}
            {on && v.status === "failed" && <Button onClick={() => power("start")} disabled={!!busy}><RotateCcw />Try again</Button>}
            <Button variant={on && v.status !== "failed" ? "primary" : "secondary"} onClick={() => setConnectOpen(true)}><SquareTerminal />Connect</Button>
            <StateMenu v={v} busy={["start", "stop", "reboot"].includes(busy) ? busy : ""} onPower={power} onDelete={remove} />
            <Menu>
              <MenuTrigger asChild>
                <Button variant="secondary">Actions<ChevronDown className="!size-3.5 opacity-70" /></Button>
              </MenuTrigger>
              <MenuContent align="end" className="min-w-56">
                <MenuItem onSelect={() => setTab("storage")}><Camera />Take a snapshot</MenuItem>
                <MenuItem onSelect={() => setTab("settings")}><Gauge />Change its size or disk</MenuItem>
                <MenuItem onSelect={() => setTab("settings")}><ArrowRightLeft />Move to another machine</MenuItem>
                <MenuSeparator />
                <MenuItem onSelect={() => setTab("networking")}><Globe />{v.public_ip ? "Its public address" : "Reach it from the internet"}</MenuItem>
                <MenuItem onSelect={() => setTab("networking")}><NetworkIcon />Private network</MenuItem>
                <MenuItem onSelect={() => setTab("security")}><Shield />Firewall</MenuItem>
                <MenuItem onSelect={() => setTab("security")}><Lock />Delete protection</MenuItem>
                <MenuSeparator />
                <MenuItem onSelect={() => setTab("settings")}><LifeBuoy />Rescue mode</MenuItem>
                <MenuItem onSelect={() => setTab("activity")}><History />Activity</MenuItem>
              </MenuContent>
            </Menu>
          </>
        )}
      />
      {v?.copies.moving_to && (v.copies.move_starts_at ?? 0) > Date.now() ? (
        <Notice tone="warn" title={`Moving to ${v.copies.moving_to} at ${new Date(v.copies.move_starts_at!).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
          action={
            <>
              <Button size="sm" variant="secondary" onClick={startMoveNow} disabled={busy === "move"}>Move now</Button>
              <Button size="sm" variant="ghost" onClick={cancelMove} disabled={busy === "move"}>Cancel move</Button>
            </>
          }>
          Its machine, {v.machine}, is about to be switched off. Then it stops there, sends everything it has saved, and starts on {v.copies.moving_to} from that copy: nothing is lost.
          {v.copies.move_copying ? ` Meanwhile ${v.copies.moving_to} copies its disk${v.copies.move_progress ? ` (${v.copies.move_progress})` : ""}, so it is down only for what changed since.` : ""}
          {" "}Programs inside are told in /run/meshly/metadata.json. If you cancel, it stays on {v.machine}, and moves from its newest copy once that is off.
        </Notice>
      ) : v?.copies.moving_to && v.copies.move_copying ? (
        <Notice tone="info" title={`Moving to ${v.copies.moving_to}: copying its disk first`}
          action={<Button size="sm" variant="secondary" onClick={cancelMove} disabled={busy === "move"}>Cancel move</Button>}>
          It keeps running on {v.machine} while {v.copies.moving_to} copies its disk
          {v.copies.move_progress ? ` (${v.copies.move_progress})` : ""}. Then it stops for a short time, sends what changed since, and starts on {v.copies.moving_to}. Nothing is lost.
        </Notice>
      ) : v?.copies.moving_to ? (
        <Notice tone="info" title={`Moving to ${v.copies.moving_to}`}
          action={<Button size="sm" variant="secondary" onClick={cancelMove} disabled={busy === "move"}>Cancel move</Button>}>
          It is stopped on {v.machine} while it sends everything it has saved; then it starts on {v.copies.moving_to} from that copy. Nothing is lost.
        </Notice>
      ) : null}
      {v && !v.copies.moving_to && <StateNotice v={v} onMove={move} moving={busy === "move"}
        onSmaller={() => setTab("settings")} onStop={() => power("stop")} />}
      {v?.boot.rescue && (
        <Notice tone="warn" title="Rescue mode"
          action={<Button size="sm" variant="secondary" onClick={() => setTab("settings")}>Leave rescue mode</Button>}>
          {v.boot.mode === "rescue"
            ? "None of its own programs run: no systemd services, cron, setup script or startup command. Fix what's wrong from the Terminal, then leave rescue mode to start it as usual."
            : "It is starting in rescue mode."}
        </Notice>
      )}
      {v && v.status === "running" && !hideSuggest && betterMachine(v) && (
        <Notice tone="info" title="Move it to a machine that is online more?"
          action={
            <>
              <Button size="sm" variant="secondary" onClick={() => planMove(betterMachine(v)!.name)} disabled={!!busy}>Move to {betterMachine(v)!.name}</Button>
              <Button size="sm" variant="ghost" onClick={() => { localStorage.setItem(`vps-move-hint:${name}`, String(Date.now() + 7 * 24 * 3600 * 1000)); setHideSuggest(true); }}>Not now</Button>
            </>
          }>
          {v.machine} has been online {v.copies.machine_online_pct}% of the time; {betterMachine(v)!.name}, {betterMachine(v)!.online_pct}%. Moving loses nothing: it stops for a few minutes while its disk is copied over.
        </Notice>
      )}
      {v && v.status === "running" && recentMove(v) && (
        <Notice tone="info" title={`It moved ${ago(recentMove(v)!.at)}`}>{recentMove(v)!.what.replace(/^moved by [^:]+: /, "")}.</Notice>
      )}
      {v && v.status === "running" && (v.boot.failed_units?.length ?? 0) > 0 && (
        <Notice tone="warn" title={v.boot.failed_units!.length === 1 ? "A service failed after it started" : "Some services failed after it started"}>
          {v.boot.failed_units!.join(", ")}. In its terminal, <code className="font-mono text-xs">systemctl status {v.boot.failed_units![0]}</code> says why.
        </Notice>
      )}
      {v?.copies.throttled && v.status === "running" && (
        <Notice tone="info" title="Its disk is slowed to keep up">
          Its machine's upload can't keep up with what it writes: {bytes(v.copies.backlog_bytes ?? 0)} waits to be sent
          {v.copies.upload_bps ? <>, about {durText(Math.round((v.copies.backlog_bytes ?? 0) / v.copies.upload_bps))} at {bytes(v.copies.upload_bps)}/s</> : null}.
          Writes go at the upload's pace until it is within {durText(v.copies.lag_budget)}. Settings can change that.
        </Notice>
      )}
      <Stats>
        <Stat label="Status" loading={!v} value={v ? statusLabel[v.status] : "-"} hint={v?.status === "running" && v.started ? `since ${stamp(v.started)}` : v && !on ? "switched off" : undefined} />
        <Stat label="Size" loading={!v} value={v ? `${cores(v.cpu_milli)} vCPU` : "-"} hint={v ? `${mem(v.mem_mb)} memory · ${v.units} unit${v.units > 1 ? "s" : ""}` : undefined} />
        <Stat label="Machine" loading={!v} value={v?.machine ?? "-"} hint={v?.machine ? (v.machine_status === "online" ? "online" : `${v.machine_status || "unknown"} · last heard ${ago(v.seen)}`) : "not placed yet"} />
        {v?.copies.on && <SavedStat v={v} on={on} />}
        {paid && <Stat label="Credits spent" loading={!v} value={v ? credits(v.credits) : "-"} hint="per minute while it runs" />}
      </Stats>
      <Tabs value={tab} onValueChange={setTab}>
        <TabList tabs={[["details", "Details"], ["terminal", "Terminal"], ["monitoring", "Monitoring"], ["networking", "Networking"], ["security", "Security"],
          ["storage", "Storage"], ["activity", "Activity"], ["settings", "Settings"]]} />
        <TabPanel value="details" className="flex flex-col gap-4 pt-4">
          {v ? <DetailsPanel v={v} go={setTab} /> : <Card><CardBody className="p-6"><Spinner /></CardBody></Card>}
        </TabPanel>
        <TabPanel value="terminal" className="pt-4">
          {!v ? (
            <Card><CardBody className="p-6"><Spinner /></CardBody></Card>
          ) : v.reachable ? (
            <Suspense fallback={<Card><CardBody className="flex items-center gap-2 p-6 text-sm text-fg-3"><Spinner />Loading the terminal…</CardBody></Card>}>
              <VPSTerminal id={name} label={`root@${name}`} open={vpsTerminalURL} />
            </Suspense>
          ) : (
            <Card>
              <EmptyState icon={<SquareTerminal />} title="The terminal opens once it runs"
                description={!on ? "It is switched off." : v.status === "host_offline" ? "Its machine is offline right now." : statusLabel[v.status] + "…"}
                action={!on && !gone ? <Button onClick={() => power("start")} disabled={!!busy}><Play />Start</Button> : undefined} />
            </Card>
          )}
        </TabPanel>
        <TabPanel value="monitoring" className="flex flex-col gap-4 pt-4">
          {v && tab === "monitoring" && <Usage v={v} />}
        </TabPanel>
        <TabPanel value="networking" className="flex flex-col gap-4 pt-4">
          {v && <Network v={v} onChanged={r.reload} go={setTab} />}
          {v && <Ports v={v} onChanged={r.reload} />}
        </TabPanel>
        <TabPanel value="security" className="flex max-w-4xl flex-col gap-4 pt-4">
          {v && <FirewallCard v={v} onChanged={r.reload} />}
          {v && <AccessCard v={v} onConnect={() => setConnectOpen(true)} />}
          {v && <ProtectionCard v={v} onChanged={r.reload} />}
        </TabPanel>
        <TabPanel value="storage" className="flex flex-col gap-4 pt-4">
          {v && <DiskCard v={v} go={setTab} />}
          {v && <Snapshots v={v} onChanged={r.reload} />}
        </TabPanel>
        <TabPanel value="activity" className="pt-4">
          <Card>
            <CardHeader title="Activity" description="What happened to it, and who opened sessions, newest first." />
            <div className="mt-4">
              {!v?.events?.length ? (
                <p className="px-5 pb-5 text-sm text-fg-3">Nothing yet.</p>
              ) : (
                <Table>
                  <thead><tr><Th className="w-48">When</Th><Th>What</Th></tr></thead>
                  <tbody>
                    {v.events.map((e, i) => (
                      <Tr key={i}>
                        <Td className="whitespace-nowrap text-fg-2" title={when(e.at)}>{stamp(e.at)}</Td>
                        <Td className="[overflow-wrap:anywhere]">{e.what}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </div>
          </Card>
        </TabPanel>
        <TabPanel value="settings" className="flex flex-col gap-4 pt-4">
          {v && !gone && <BootCard v={v} name={name} onChanged={r.reload} />}
          {v && !gone && paid && <PriceCard v={v} />}
          {v && !gone && <SizeCard v={v} name={name} onChanged={r.reload} />}
          {v && !gone && <RescueCard v={v} name={name} onChanged={r.reload} />}
          {v?.copies.on && !gone && (
            <Card className="max-w-3xl">
              <CardHeader title="When its machine goes offline" />
              <CardBody className="p-5 pt-3">
                <label className="flex items-start gap-3 text-sm">
                  <Switch aria-label="Move it to another machine" className="mt-0.5" checked={v.copies.move_after_min > 0} disabled={busy === "settings"}
                    onCheckedChange={(c) => setMoveAfter(c ? 5 : 0)} />
                  <span className="flex flex-col gap-1">
                    <span className="font-medium">Move it to another machine after {v.copies.move_after_min || 5} minutes</span>
                    <span className="text-fg-3">
                      {v.copies.move_after_min > 0
                        ? `If another machine has room, it restarts there from its newest copy, so it is back quickly; ${lossText(v)} can be lost. With no room anywhere, it waits for its machine and loses nothing.`
                        : "Off: it waits for its machine, however long that takes, and loses nothing. You can still move it by hand."}
                    </span>
                  </span>
                </label>
                <div className="mt-4 text-sm">
                  <span className="font-medium">What a move keeps</span>
                  <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5 text-fg-3">
                    <li>Its files, its name, its SSH host key and its settings. After a sudden machine failure, {lossText(v)} can be missing; a move you ask for loses nothing.</li>
                    <li>It starts again there, as after a reboot: services enabled in it and its startup command start by themselves. Open connections and whatever was only in memory are gone.</li>
                    <li>Its outgoing internet address becomes the new machine's.</li>
                  </ul>
                </div>
              </CardBody>
            </Card>
          )}
          {v?.copies.on && !gone && v.machine_status === "online" && !v.copies.moving_to && (
            <Card className="max-w-3xl">
              <CardHeader title="Move to another machine"
                description="It stops, sends everything it has saved, and starts on the machine you pick from that copy: nothing is lost. It is down for the few minutes that takes." />
              <CardBody className="flex flex-col gap-3 p-5 pt-3">
                {v.copies.move_options?.length ? (
                  <>
                    <ChoiceCards value={moveTarget || v.copies.move_options[0].name} onChange={setMoveTarget} label="Move it to">
                      {v.copies.move_options.map((o) => (
                        <ChoiceCard key={o.name} value={o.name} title={o.name} description={`Online ${o.online_pct}% of the time`} />
                      ))}
                    </ChoiceCards>
                    <div className="flex justify-end">
                      <Button variant="secondary" onClick={() => planMove(moveTarget || v.copies.move_options![0].name)} disabled={!!busy}>
                        {busy === "move" ? "Moving…" : `Move to ${moveTarget || v.copies.move_options[0].name}`}
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-fg-3">
                    {(v.copies.seq ?? 0) > 0 ? "No other machine in its cloud has room for it now." : "It can move once its first copy is saved."}
                  </p>
                )}
              </CardBody>
            </Card>
          )}
          {v?.copies.on && !gone && (
            <Card className="max-w-3xl">
              <CardHeader title="When its uploads fall behind"
                description="Every write it saves goes to the platform within seconds while its machine's internet keeps up. When it can't, its disk can be slowed so it never falls too far behind." />
              <CardBody className="p-5 pt-3">
                <ChoiceCards value={String(v.copies.lag_budget)} onChange={(s) => setLagBudget(Number(s))} label="When its uploads fall behind">
                  <ChoiceCard value="30" title="Protect my data" description="Slow its disk so it is never more than about 30 seconds behind." />
                  <ChoiceCard value="300" title="Balanced" description="Slow it only past about 5 minutes behind." />
                  <ChoiceCard value="0" title="Keep me fast" description="Never slow it. Far behind, the platform catches up with a photo of the disk." />
                </ChoiceCards>
              </CardBody>
            </Card>
          )}
          <Card className="max-w-3xl border-bad/30">
            <CardHeader title="Delete this VPS" description={v?.copies.on ? "Erases its disk on its machine and its saved copies. Every file in it is gone for good." : "Erases its disk on its machine. Every file in it is gone for good."} />
            <CardBody className="flex flex-wrap items-center justify-end gap-3 p-5 pt-3">
              {v?.delete_protection && <span className="text-sm text-fg-3">Delete protection is on. <button type="button" className="text-link hover:underline" onClick={() => setTab("security")}>Turn it off</button> to delete it.</span>}
              <Button variant="danger-outline" onClick={remove} disabled={v?.status === "deleting" || v?.delete_protection}><Trash2 />Delete VPS</Button>
            </CardBody>
          </Card>
        </TabPanel>
      </Tabs>
      {v && <ConnectDialog v={v} open={connectOpen} onOpenChange={setConnectOpen} onTerminal={() => setTab("terminal")} go={setTab} />}
    </>
  );
}

// tabAlias: each tab's name in a link, older names included.
const tabAlias: Record<string, string> = {
  details: "details", terminal: "terminal", monitoring: "monitoring", networking: "networking", security: "security", storage: "storage",
  activity: "activity", settings: "settings", usage: "monitoring", network: "networking", ports: "networking", snapshots: "storage", connect: "details",
};

// AccessCard: who can log in, and how it knows them.
function AccessCard({ v, onConnect }: { v: VPS; onConnect: () => void }) {
  const keys = v.ssh?.keys ?? 0;
  return (
    <Card>
      <CardHeader title="Who can log in"
        description="Root, with any SSH key on your account. The terminal, meshly ssh and your SSH client all check those keys; its firewall never shuts them out, since they come through Meshly." />
      <CardBody className="flex flex-col gap-3 p-5 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">{keys === 0 ? "Your account has no SSH keys yet." : `${keys} key${keys === 1 ? "" : "s"} on your account.`}</span>
          <Button size="sm" variant="secondary" asChild><Link to="/vps/keys"><KeyRound />Manage SSH keys</Link></Button>
          <Button size="sm" variant="ghost" onClick={onConnect}><SquareTerminal />Ways to connect</Button>
        </div>
        {v.ssh?.known_host && (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm text-fg-3">Its host key, which proves it is this VPS when you connect:</span>
            <CopyField text={v.ssh.known_host} label="Copy the known_hosts line" />
          </div>
        )}
      </CardBody>
    </Card>
  );
}

// DiskCard: its disk, where it lives, and what keeps it safe.
function DiskCard({ v, go }: { v: VPS; go: (tab: string) => void }) {
  const snaps = v.snapshots?.list.length ?? 0;
  const fact = (label: string, value: ReactNode) => (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-fg-3">{label}</dt>
      <dd className="text-sm text-fg">{value}</dd>
    </div>
  );
  return (
    <Card className="max-w-3xl">
      <CardHeader title="Disk" description="One disk, its root filesystem. It keeps its files through reboots, stops and moves."
        actions={<Button size="sm" variant="secondary" onClick={() => go("settings")}><Gauge />Make it bigger</Button>} />
      <CardBody className="p-5 pt-3">
        <dl className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-2 lg:grid-cols-4">
          {fact("Size", mem(v.disk_mb))}
          {fact("Where it lives", v.machine ? `on ${v.machine}` : "no machine yet")}
          {fact("Copy kept by Meshly", !v.copies.on ? "none on this platform" : v.copies.mode === "log" ? "every write, within seconds" : everyText(v.copies.every_s))}
          {fact("Snapshots", v.snapshots?.on ? `${snaps}${v.snapshots.daily ? ", plus one a day" : ""}` : "not on this platform")}
        </dl>
      </CardBody>
    </Card>
  );
}

// BootCard: what starts when it boots (decision 0035). With systemd, the
// services enabled in it; either way, the startup command its machine keeps
// running. A VPS without systemd can have it turned on.
function BootCard({ v, name, onChanged }: { v: VPS; name: string; onChanged: () => void }) {
  const confirm = useConfirm();
  const saved = v.boot.startup ?? "";
  const savedSetup = v.boot.setup ?? "";
  const [cmd, setCmd] = useState(saved);
  const [setup, setSetup] = useState(savedSetup);
  const [busy, setBusy] = useState("");
  const mode = v.boot.mode;
  const canTurnOn = mode === "basic" && v.boot.machine_systemd && v.machine_status === "online" &&
    (v.status === "running" || v.status === "stopped") && !v.copies.moving_to;
  const cmdChanged = cmd.trim() !== saved.trim();
  const setupChanged = setup.trim() !== savedSetup.trim();
  // An agent from before setup scripts (decision 0037) doesn't say it can run them.
  const oldMachine = !!v.machine && v.machine_status === "online" && !(v.boot.machine_can ?? []).includes("setup");

  const save = async () => {
    setBusy("save");
    try {
      const body: { startup?: string; setup?: string } = {};
      if (cmdChanged) body.startup = cmd;
      if (setupChanged) body.setup = setup;
      await api<VPS>(vpsPath(name, "/settings"), { method: "PUT", body });
      toast.success(setupChanged && setup.trim() ? "Saved: the setup script runs once, then the startup command"
        : cmd.trim() ? "Saved: it runs now, and at every boot" : "Saved");
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const turnOn = async () => {
    const ok = await confirm({
      title: `Turn on systemd for ${name}?`,
      description: `It stops while ${v.machine} installs systemd, cron and dbus from ${v.image_label}'s own packages (a minute or two), then starts again with systemd. From then on, services you enable start by themselves at every boot. If they can't be installed, it runs as before.`,
      confirmLabel: "Turn on systemd",
    });
    if (!ok) return;
    setBusy("systemd");
    try {
      await api<VPS>(vpsPath(name, "/systemd"), { method: "POST" });
      toast.success(`${name} is installing systemd`);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  return (
    <Card className="max-w-3xl">
      <CardHeader title="Start programs by themselves" description="What starts when it boots: after a reboot, and after it moves to another machine." />
      <CardBody className="flex flex-col gap-4 p-5 pt-3">
        {v.boot.installing ? (
          <p className="flex items-center gap-2 text-sm text-fg-2"><Spinner />Installing systemd…</p>
        ) : mode === "systemd" ? (
          <p className="text-sm text-fg-2">
            It starts with <strong>systemd</strong>, like any Linux server: services you enable with{" "}
            <code className="font-mono text-xs">systemctl enable --now NAME</code> start by themselves at every boot.
          </p>
        ) : mode === "basic" ? (
          <div className="flex flex-col gap-3 text-sm text-fg-2">
            <p>
              It starts without systemd: Meshly's own small init runs <code className="font-mono text-xs">/etc/rc.local</code>, cron and the
              startup command below. Turn systemd on to use <code className="font-mono text-xs">systemctl enable</code> as on any server.
            </p>
            {canTurnOn ? (
              <div><Button variant="secondary" onClick={turnOn} disabled={!!busy}>{busy === "systemd" ? "Turning on…" : "Turn on systemd"}</Button></div>
            ) : !v.boot.machine_systemd ? (
              <p className="text-fg-3">Its machine can't start a VPS with systemd (that needs Podman on cgroup v2). The startup command still runs.</p>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-fg-3">Its machine says how it boots once it runs.</p>
        )}
        {v.boot.note && !v.boot.installing && <Notice tone="info">{v.boot.note}</Notice>}
        <Field label="Setup script" optional htmlFor="vps-setup"
          hint="Runs once, as root: the first time it starts after you set or change it, before the startup command. Use it to install what your programs need. It doesn't run again after a reboot or a move. Its output: /var/log/meshly-setup.log.">
          <Textarea id="vps-setup" value={setup} onChange={(e) => setSetup(e.target.value)} rows={4}
            placeholder={"apt-get update\napt-get install -y nodejs npm git\ngit clone https://github.com/you/app /root/app"}
            spellCheck={false} className="font-mono text-xs" />
        </Field>
        {savedSetup && !setupChanged && <SetupState v={v} />}
        {savedSetup && oldMachine && (
          <p className="text-sm text-fg-3">Its machine runs an older Meshly that doesn't run setup scripts: it runs once that machine updates.</p>
        )}
        <Field label="Startup command" optional htmlFor="vps-startup"
          hint="Kept running: started at every boot and after a move, and again 3 seconds after it stops. It runs as root, in /root, with a login shell. Its output: journalctl -u meshly-startup with systemd, /var/log/meshly-startup.log without.">
          <Textarea id="vps-startup" value={cmd} onChange={(e) => setCmd(e.target.value)} rows={2} placeholder="cd /root/app && npm start"
            spellCheck={false} className="font-mono text-xs" />
        </Field>
        <div className="flex justify-end">
          <Button onClick={save} disabled={!!busy || (!cmdChanged && !setupChanged)}>{busy === "save" ? "Saving…" : "Save"}</Button>
        </div>
      </CardBody>
    </Card>
  );
}

// SetupState says how its setup script went (decision 0037).
function SetupState({ v }: { v: VPS }) {
  switch (v.boot.setup_state) {
    case "running":
      return <p className="flex items-center gap-2 text-sm text-fg-2"><Spinner />The setup script is running…</p>;
    case "done":
      return <p className="text-sm text-fg-2">The setup script finished.</p>;
    case "failed":
      return (
        <Notice tone="bad">
          The setup script failed (exit code {v.boot.setup_exit}). What it printed is in /var/log/meshly-setup.log. To run it again, change it
          and save, or delete /var/lib/meshly/setup inside and restart.
        </Notice>
      );
    case "waiting":
      return <p className="text-sm text-fg-3">The setup script runs the next time it starts{v.status === "running" ? " (in a moment)" : ""}.</p>;
  }
  return null;
}

// WhoCanOpen: a shared port's link can be limited to some addresses
// (decision 0042), as the platform sees them for sure.
function WhoCanOpen({ v, port, dev, allow, onChanged }: { v: VPS; port: number; dev: boolean; allow: string[]; onChanged: () => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(allow.join("\n"));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async (list: string[]) => {
    setBusy(true);
    setErr("");
    try {
      await api<VPS>(vpsPath(v.name, "/ports"), { method: "POST", body: { port, dev, allow: list } });
      toast.success(list.length ? `Only those addresses can open port ${port}'s link` : `Anyone can open port ${port}'s link`);
      setEditing(false);
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (!editing)
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-fg-3">{allow.length ? <>Only these can open it: <span className="font-mono text-xs text-fg-2">{allow.join(", ")}</span></> : "Anyone can open it."}</span>
        <Button size="sm" variant="ghost" onClick={() => { setText(allow.join("\n")); setEditing(true); }}>Who can open it</Button>
      </div>
    );
  return (
    <div className="flex flex-col gap-2">
      <Field label="Only these addresses" htmlFor={`allow-${port}`}
        hint="One per line: an address (203.0.113.7) or a range (203.0.113.0/24). Anyone else sees that the site is private. Leave it empty for anyone.">
        <Textarea id={`allow-${port}`} value={text} onChange={(e) => setText(e.target.value)} rows={3} spellCheck={false} className="font-mono text-xs" />
      </Field>
      {err && <Notice tone="bad">{err}</Notice>}
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={busy}>Cancel</Button>
        <Button size="sm" onClick={() => save(text.split(/[\s,]+/).filter(Boolean))} disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
      </div>
    </div>
  );
}

// Snapshots (decision 0039): its disk as it was at one moment, to roll it
// back to. Taking one asks its machine for a copy at once.
function Snapshots({ v, onChanged }: { v: VPS; onChanged: () => void }) {
  const confirm = useConfirm();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState("");
  const sn = v.snapshots;
  if (!sn) return <Card><CardBody className="p-6"><Spinner /></CardBody></Card>;
  if (!sn.on)
    return (
      <Card>
        <EmptyState icon={<HardDrive />} title="No snapshots on this platform"
          description="Snapshots are kept with VPSs' copies, and this platform keeps none." />
      </Card>
    );
  const own = sn.list.filter((x) => !x.daily && x.state !== "failed").length;
  const canTake = (v.status === "running" || v.status === "stopped") && !v.copies.moving_to;
  const call = async (what: string, path: string, method: string, body: unknown, done: string) => {
    setBusy(what);
    try {
      await api<VPS>(vpsPath(v.name, path), { method, body });
      toast.success(done);
      onChanged();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setBusy("");
    }
  };
  const take = async (e: FormEvent) => {
    e.preventDefault();
    if (await call("take", "/snapshots", "POST", { name }, `Taking a snapshot: ${v.machine} sends a copy of its disk now`)) setName("");
  };
  const label = (x: VPSSnapshot) => x.name || when(x.taken_at || x.created);
  const rollBack = async (x: VPSSnapshot) => {
    const ok = await confirm({
      title: `Roll ${v.name} back to ${label(x)}?`,
      description: `It restarts with its disk exactly as it was then (${when(x.taken_at!)}). Everything it wrote since is gone from it. The disk it has now stays aside on ${v.machine} for a day, just in case.`,
      confirmLabel: "Roll back",
      destructive: true,
    });
    if (ok) call(`back-${x.id}`, `/snapshots/${x.id}/restore`, "POST", undefined, `${v.name} is rolling back: it restarts in a moment`);
  };
  const remove = async (x: VPSSnapshot) => {
    const ok = await confirm({ title: `Delete the snapshot ${label(x)}?`, description: "You can't roll back to it any more.", confirmLabel: "Delete", destructive: true });
    if (ok) call(`del-${x.id}`, `/snapshots/${x.id}`, "DELETE", undefined, "Snapshot deleted");
  };
  return (
    <>
      <Card className="max-w-3xl">
        <CardHeader title="Snapshots"
          description="A snapshot keeps its whole disk as it is right now. If something goes wrong later, roll back to it: the VPS restarts exactly as it was then." />
        <CardBody className="flex flex-col gap-4 p-5 pt-3">
          <form onSubmit={take} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Field label="Name" optional htmlFor="snap-name">
                <Input id="snap-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="before the upgrade" maxLength={60} />
              </Field>
            </div>
            <Button type="submit" disabled={!!busy || !canTake || own >= sn.max}><Plus />{busy === "take" ? "Taking…" : "Take a snapshot"}</Button>
          </form>
          {!canTake && <p className="text-sm text-fg-3">Snapshots can be taken while it runs or is stopped, with its machine online.</p>}
          {own >= sn.max && <p className="text-sm text-fg-3">It keeps {sn.max} snapshots of your own at most: delete one to take another.</p>}
          <label className="flex items-start gap-3 text-sm">
            <Switch aria-label="A snapshot every day" className="mt-0.5" checked={sn.daily} disabled={busy === "daily"}
              onCheckedChange={(on) => call("daily", "/settings", "PUT", { daily_snapshots: on }, on ? "A snapshot every day, from now on" : "Daily snapshots off")} />
            <span>
              <span className="font-medium">A snapshot every day</span>
              <span className="block text-fg-3">The last {sn.keep} are kept, and older ones let go.</span>
            </span>
          </label>
        </CardBody>
      </Card>
      <Card className="max-w-3xl">
        {sn.list.length === 0 ? (
          <EmptyState icon={<HardDrive />} title="No snapshots yet" description="Take one before a big change, such as an upgrade." />
        ) : (
          <ul aria-label="Snapshots" className="divide-y divide-border">
            {sn.list.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex items-center gap-2 text-sm font-medium [overflow-wrap:anywhere]">{label(x)}{x.daily && <Tag>daily</Tag>}</span>
                  <span className="text-sm text-fg-3">
                    {x.state === "pending" ? (
                      <span className="flex items-center gap-1.5"><Spinner />Its machine is sending a copy…</span>
                    ) : x.state === "failed" ? (
                      <span className="text-bad-fg">{x.error || "It failed"}</span>
                    ) : (
                      <span title={when(x.taken_at!)}>Its disk as it was {ago(x.taken_at!)}</span>
                    )}
                  </span>
                </div>
                <div className="flex gap-2">
                  {x.state === "ready" && (
                    <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => rollBack(x)}><RotateCcw />Roll back</Button>
                  )}
                  <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => remove(x)}><Trash2 />Delete</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <p className="max-w-3xl text-sm text-fg-3">
        Free for now: up to {sn.max} of your own, and the last {sn.keep} daily ones. Its copies and snapshots take{" "}
        {mem(Math.max(1, Math.round(sn.bytes / (1 << 20))))} in storage, sealed with its own key.
      </p>
    </>
  );
}

// PriceCard: what it costs in each state (decision 0040).
function PriceCard({ v }: { v: VPS }) {
  const { me } = useSession();
  const disk = me?.storage?.disk_gb_hour ?? 0, snapshot = me?.storage?.snapshot_gb_hour ?? 0;
  const gb = v.disk_mb / 1024, most = `up to ${v.snapshots?.max ?? 7} of your own, and the last ${v.snapshots?.keep ?? 7} daily ones.`;
  const rows: [string, string][] = [
    ["Running", `${credits(v.units * VPS_HOUR)} credits an hour (its size: ${cores(v.cpu_milli)} vCPU, ${mem(v.mem_mb)} memory)`],
    ...(disk > 0 ? [["Its disk", `${credits(gb * disk)} credits an hour for its ${credits(gb)} GB, on or off.`] as [string, string]] : []),
    ["Stopped", disk > 0 ? "Only its disk. Its files and copies are kept." : "Free. Its disk and copies are kept."],
    ["Waiting for a machine with room", "Free."],
    ["Moving to another machine", "Free until it runs there."],
    ["Snapshots", snapshot > 0 ? `${credits(snapshot)} credits an hour for each GB they hold: ${most}` : `Free for now: ${most}`],
  ];
  return (
    <Card className="max-w-3xl">
      <CardHeader title="What it costs" description="Running is billed by the minute. What is kept is billed by the hour." />
      <CardBody className="p-5 pt-3">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[14rem_1fr]">
          {rows.map(([k, val]) => (
            <div key={k} className="contents">
              <dt className="font-medium text-fg-2">{k}</dt>
              <dd className="text-fg-3">{val}</dd>
            </div>
          ))}
        </dl>
      </CardBody>
    </Card>
  );
}

// SizeCard: more or less CPU and memory (decision 0038). Its machine changes
// it at once, without a restart; a bigger size needs room there.
function SizeCard({ v, name, onChanged }: { v: VPS; name: string; onChanged: () => void }) {
  const { me } = useSession();
  const { target } = useCloud();
  const confirm = useConfirm();
  const opts = usePoll(() => api<VPSOptions>("/api/v1/vps-options"), 300_000);
  const sizes = Object.entries(opts.data?.sizes ?? me?.sizes ?? {})
    .filter(([, s]) => s.mem_mb >= (opts.data?.min_mem_mb ?? 512))
    .sort((a, b) => a[1].cpu_milli - b[1].cpu_milli);
  const [size, setSize] = useState(v.size);
  const [busy, setBusy] = useState(false);
  const pick = sizes.find(([k]) => k === size)?.[1];
  const bigger = (opts.data?.disk_gb ?? [10, 20, 40]).filter((gb) => gb * 1024 > v.disk_mb);
  const growDisk = async (gb: number) => {
    const ok = await confirm({
      title: `Grow ${name}'s disk to ${gb} GB?`,
      description: `It grows while it runs, without a restart, and everything on it stays. A disk can't be made smaller again.`,
      confirmLabel: `Grow to ${gb} GB`,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api<VPS>(vpsPath(name, "/disk"), { method: "POST", body: { disk_gb: gb } });
      toast.success(`${name}'s disk grows to ${gb} GB`);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const resize = async () => {
    if (!pick) return;
    const less = pick.mem_mb < v.mem_mb;
    const ok = await confirm({
      title: `Resize ${name} to ${size}?`,
      description: `${cores(pick.cpu_milli)} vCPU and ${mem(pick.mem_mb)} memory, from now on, without a restart.` +
        (less ? " With less memory, the system stops programs that use more than the new size." : ""),
      confirmLabel: "Resize",
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api<VPS>(vpsPath(name, "/resize"), { method: "POST", body: { size } });
      toast.success(`${name} is now ${size}`);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="max-w-3xl">
      <CardHeader title="Size"
        description={`Now ${cores(v.cpu_milli)} vCPU and ${mem(v.mem_mb)} memory. It changes without a restart; a bigger size needs room on its machine.`} />
      <CardBody className="flex flex-col gap-4 p-5 pt-3">
        <ChoiceCards value={size} onChange={setSize} label="Size">
          {sizes.map(([k, s]) => (
            <ChoiceCard key={k} value={k} title={k.charAt(0).toUpperCase() + k.slice(1)}
              description={`${cores(s.cpu_milli)} vCPU · ${mem(s.mem_mb)} memory`}
              meta={target === "community" ? `${credits(s.units * VPS_HOUR)} credits/h` : undefined} />
          ))}
        </ChoiceCards>
        <div className="flex justify-end">
          <Button onClick={resize} disabled={busy || !pick || size === v.size}>{busy ? "Resizing…" : "Resize"}</Button>
        </div>
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <span className="text-sm font-medium">Disk: {mem(v.disk_mb)}</span>
          {bigger.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {bigger.map((gb) => (
                <Button key={gb} size="sm" variant="secondary" disabled={busy} onClick={() => growDisk(gb)}>Grow to {gb} GB</Button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-fg-3">It has the biggest disk there is.</p>
          )}
          <p className="text-sm text-fg-3">A disk grows while the VPS runs, with nothing lost and no restart. It can't be made smaller again.</p>
        </div>
      </CardBody>
    </Card>
  );
}

// RescueCard: start it with none of its own programs, to fix one that a
// change broke (decision 0037).
function RescueCard({ v, name, onChanged }: { v: VPS; name: string; onChanged: () => void }) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const on = !!v.boot.rescue;
  const toggle = async () => {
    if (!on) {
      const ok = await confirm({
        title: `Start ${name} in rescue mode?`,
        description: "It restarts with none of its own programs: no systemd services, cron, setup script or startup command. Its files and links stay. Use the Terminal to fix what's wrong, then leave rescue mode.",
        confirmLabel: "Start in rescue mode",
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      await api<VPS>(vpsPath(name, "/rescue"), { method: "POST", body: { on: !on } });
      toast.success(on ? `${name} starts as usual again` : `${name} restarts in rescue mode`);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="max-w-3xl">
      <CardHeader title="Rescue mode"
        description="If a change keeps it from working (a service that eats all its memory, a broken startup command), start it with nothing of its own running, and fix it from the Terminal." />
      <CardBody className="p-5 pt-3">
        <Button variant={on ? "primary" : "secondary"} onClick={toggle} disabled={busy}>
          {busy ? "One moment…" : on ? "Leave rescue mode" : "Start in rescue mode"}
        </Button>
      </CardBody>
    </Card>
  );
}

// StateNotice says what its state means for the person, in words.
function StateNotice({ v, onMove, moving, onSmaller, onStop }: { v: VPS; onMove: () => void; moving: boolean; onSmaller: () => void; onStop: () => void }) {
  const restoring = v.copies.on && (v.copies.seq ?? 0) > 0;
  switch (v.status) {
    case "waiting": {
      const c = v.copies;
      // Its choices while it waits (decision 0040): a smaller size fits more
      // machines; stopping ends the wait. Waiting costs nothing either way.
      const choices = (
        <>
          <Button size="sm" variant="secondary" onClick={onSmaller}>Pick a smaller size</Button>
          <Button size="sm" variant="ghost" onClick={onStop}>Stop waiting</Button>
        </>
      );
      if (!restoring)
        return (
          <Notice tone="warn" title="Waiting for a machine with room" action={choices}>
            It starts as soon as a machine in its cloud has {sizeText(v)} and {mem(v.disk_mb)} of disk free. Waiting costs nothing.
          </Notice>
        );
      return (
        <Notice tone="warn" title="Waiting for a machine with room. Your data is safe." action={choices}>
          {c.newest_on
            ? <>Its newest disk is on {c.newest_on}{c.newest_on_status !== "online" ? ", which is offline" : ""}. When {c.newest_on} is back with room, your VPS continues there from that disk and loses nothing. If another machine with room comes first, it starts there from its copy{savedAt(v) ? ` saved ${ago(savedAt(v))}` : ""}.</>
            : <>The platform keeps its copy{savedAt(v) ? `, saved ${ago(savedAt(v))}` : ""}. It starts from that copy as soon as a machine in its cloud has {sizeText(v)} and {mem(v.disk_mb)} of disk free.</>}{" "}
          Waiting costs nothing.
        </Notice>
      );
    }
    case "creating":
      if (v.boot.installing)
        return (
          <Notice tone="info" title="Installing systemd">
            It is stopped while {v.machine} installs systemd, cron and dbus from {v.image_label}'s own packages. It starts again, with systemd, in a minute or two.
          </Notice>
        );
      if (v.copies.continues)
        return <Notice tone="info" title="Continuing from its own disk">{v.machine} keeps its newest disk, so your VPS continues there from it and loses nothing.</Notice>;
      return restoring
        ? <Notice tone="info" title="Restoring">{v.machine} is bringing back its disk from its newest copy{savedAt(v) ? `, saved ${ago(savedAt(v))}` : ""}{v.copies.restoring ? `: ${v.copies.restoring}` : ""}. A big disk can take a while; if it stops, it goes on from where it got to.</Notice>
        : <Notice tone="info" title="Creating">Its machine ({v.machine}) is downloading {v.image_label} and making the VPS. The first time on a machine takes a minute or two.</Notice>;
    case "host_offline": {
      const c = v.copies;
      const saved = savedAt(v);
      const canMove = restoring && v.power === "on" && !!c.move_to;
      return (
        <Notice tone="warn" title={restoring ? `${v.machine} is offline. Your data is safe.` : `Its machine, ${v.machine}, is offline`}
          action={canMove ? <Button size="sm" variant="secondary" onClick={onMove} disabled={moving}>{moving ? "Moving…" : "Move now"}</Button> : undefined}>
          Last heard {ago(v.seen)}.{" "}
          {!restoring
            ? <>Your VPS waits there: nothing is moved or deleted, and it is reachable again once the machine is back.</>
            : <>
                {saved ? <>The platform has everything it saved up to {ago(saved)}; anything newer is on {v.machine}'s own disk.{" "}</> : null}
                {v.power !== "on"
                  ? <>It is switched off, so it stays there.</>
                  : c.held || !c.move_to
                    ? <>No other machine has room for it now, so it waits for {v.machine} and continues there from its own disk, losing nothing.{c.move_after_min > 0 ? " If a machine with room comes first, it restarts there." : ""}</>
                    : c.move_at
                      ? <>If {v.machine} isn't back {c.move_at > Date.now() ? <>by {clock(c.move_at)}</> : "very soon"}, it restarts on {c.move_to} from that copy. Waiting for {v.machine} loses nothing.</>
                      : <>It waits for {v.machine} and loses nothing. Move now restarts it on {c.move_to} from that copy instead.</>}
              </>}
        </Notice>
      );
    }
    case "failed":
      // A failed VPS can move to another machine, losing nothing (O-5 in
      // the VPS move test of 2026-12-25): from its copy when its machine
      // saved nothing of it, as a planned move otherwise.
      return (
        <Notice tone="bad" title="It couldn't start"
          action={restoring ? <Button size="sm" variant="secondary" onClick={onMove} disabled={moving}>{moving ? "Moving…" : "Move to another machine"}</Button> : undefined}>
          {v.error || "Its machine couldn't start it."} Its machine tries again every minute; Try again asks now.
          {restoring ? " If it keeps failing for 10 minutes and its machine saved nothing of it, it moves to another machine by itself." : ""}
        </Notice>
      );
    case "lost":
      return <Notice tone="bad" title="Its machine left the platform">{v.error || "Its disk went with it, and there was no copy to restart from."} Delete it to free its name.</Notice>;
    case "deleting":
      return <Notice tone="info" title="Deleting">Waiting for {v.machine} to erase it{v.machine_status !== "online" ? ": it is offline right now, so this finishes when it is back" : ""}.</Notice>;
  }
  return null;
}

// Ports (decision 0036): a shared port gets a link that reaches it through its
// machine's tunnel, the same link wherever the VPS runs.
function Ports({ v, onChanged }: { v: VPS; onChanged: () => void }) {
  const confirm = useConfirm();
  const [port, setPort] = useState("");
  const [dev, setDev] = useState(false);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const p = v.ports;
  if (!p) return <Card><CardBody className="p-6"><Spinner /></CardBody></Card>;
  if (!p.on)
    return (
      <Card>
        <EmptyState icon={<SquareTerminal />} title="Links are off on this platform"
          description="Its operator hasn't set an address for VPS links yet (VPS_LINK_URL). Until then, reach your programs with meshly ssh and ssh -L." />
      </Card>
    );
  const links = p.links ?? [];
  const shared = new Set(links.map((l) => l.port));
  const share = async (n: number, asDev: boolean) => {
    setErr("");
    setBusy(`share-${n}`);
    try {
      await api<VPS>(vpsPath(v.name, "/ports"), { method: "POST", body: { port: n, dev: asDev } });
      toast.success(`Port ${n} is shared`);
      setPort("");
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  const unshare = async (n: number) => {
    const ok = await confirm({ title: `Stop sharing port ${n}?`, description: "Its link stops working at once. Sharing it again gives the same link.", confirmLabel: "Stop sharing", destructive: true });
    if (!ok) return;
    setBusy(`unshare-${n}`);
    try {
      await api<VPS>(vpsPath(v.name, `/ports/${n}`), { method: "DELETE" });
      toast.success(`Port ${n} is no longer shared`);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(port);
    if (!Number.isInteger(n) || n < 1 || n > 65535) return setErr("A port is a number from 1 to 65535.");
    share(n, dev);
  };
  const listening = (p.listening ?? []).filter((l) => !shared.has(l.port));
  return (
    <>
      <Card className="max-w-3xl">
        <CardHeader title="Shared ports" description="Each one has a link anyone can open. It stays the same when the VPS moves to another machine, and works while the VPS runs." />
        <CardBody className="flex flex-col gap-3 p-5 pt-3">
          {links.length === 0 ? (
            <p className="text-sm text-fg-3">No port is shared yet.</p>
          ) : (
            links.map((l) => (
              <div key={l.port} className="flex flex-col gap-2 rounded-lg border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium">Port {l.port}{l.dev && <Tag className="ml-2">dev server</Tag>}</span>
                  <span className="flex gap-2">
                    <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => share(l.port, !l.dev)}>
                      {l.dev ? "Not a dev server" : "It's a dev server"}
                    </Button>
                    <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => unshare(l.port)}><Trash2 />Stop sharing</Button>
                  </span>
                </div>
                <CopyField text={l.url} label={`Copy port ${l.port}'s link`} />
                {p.can_limit && <WhoCanOpen v={v} port={l.port} dev={!!l.dev} allow={l.allow ?? []} onChanged={onChanged} />}
              </div>
            ))
          )}
        </CardBody>
      </Card>
      {links.length > 0 && <PortDomains v={v} ports={links.map((l) => l.port)} />}
      {listening.length > 0 && (
        <Card className="max-w-3xl">
          <CardHeader title="Listening now" description="Ports programs in it listen on, as its machine last saw." />
          <CardBody className="flex flex-wrap gap-2 p-5 pt-3">
            {listening.map((l) => (
              <Button key={l.port} size="sm" variant="secondary" disabled={!!busy} onClick={() => share(l.port, false)}>
                <Plus />Share {l.port}{l.loopback ? " (localhost)" : ""}
              </Button>
            ))}
          </CardBody>
        </Card>
      )}
      <Card className="max-w-3xl">
        <CardHeader title="Share a port" />
        <CardBody className="p-5 pt-3">
          <form onSubmit={submit} noValidate className="flex flex-col gap-4">
            <Field label="Port" htmlFor="share-port" hint="A program in the VPS listens on it. Programs that listen on localhost only work too.">
              <Input id="share-port" value={port} onChange={(e) => setPort(e.target.value)} placeholder="5173" inputMode="numeric" className="max-w-40" />
            </Field>
            <label className="flex items-start gap-2.5 text-sm">
              <input type="checkbox" checked={dev} onChange={(e) => setDev(e.target.checked)} className="mt-0.5 size-4 accent-[var(--accent)]" />
              <span>It's a dev server (Vite, webpack, Next.js dev): it is told its name is localhost, which it accepts. The link's own name is in X-Forwarded-Host.</span>
            </label>
            {err && <Notice tone="bad">{err}</Notice>}
            <div className="flex justify-end"><Button type="submit" disabled={!!busy}>{busy.startsWith("share") ? "Sharing…" : "Share"}</Button></div>
          </form>
        </CardBody>
      </Card>
      <p className="max-w-3xl text-sm text-fg-3">
        Visits go through Meshly to its machine, so no address of the machine shows and no port opens on it. Uploads up to 100 MB, and each
        request within 100 seconds. For anything else, such as a database, use <code className="font-mono text-xs">ssh -L</code> (see Connect).
      </p>
    </>
  );
}

// PortDomains: a shared port can also answer on its owner's own domain, such as
// shop.example.com (vpsdomains.go). One port at a time; shown only where the
// platform serves custom domains.
function PortDomains({ v, ports }: { v: VPS; ports: number[] }) {
  const { me } = useSession();
  const [picked, setPicked] = useState("");
  if (!me?.domains?.on) return null;
  const port = ports.includes(Number(picked)) ? Number(picked) : ports[0];
  return (
    <div className="flex max-w-3xl flex-col gap-3">
      {ports.length > 1 && (
        <Segmented label="Port" value={String(port)} onChange={setPicked} options={ports.map((p): [string, string] => [String(p), `Port ${p}`])} />
      )}
      <DomainList calls={vpsDomainCalls(v.name, port)} what="port" title={`Your own domain for port ${port}`} />
    </div>
  );
}

// Network: its place on Meshly's private network (decision 0044). Through a
// tunnel to one of Meshly's gateways, its owner's other VPSs reach it at its
// private address wherever each runs; with "all its internet", the internet
// sees Meshly's address (or one of its own) instead of its machine's home.
function Network({ v, onChanged, go }: { v: VPS; onChanged: () => void; go: (tab: string) => void }) {
  const confirm = useConfirm();
  const { me } = useSession();
  const ipRate = v.community ? me?.storage?.public_ip_hour ?? 0 : 0;
  const [busy, setBusy] = useState("");
  const n = v.network;
  if (!n) return <Card><CardBody className="p-6"><Spinner /></CardBody></Card>;
  const gone = v.status === "deleting" || v.status === "lost";
  const send = async (what: string, path: string, method: string, body: unknown, done: string) => {
    setBusy(what);
    try {
      await api<VPS>(vpsPath(v.name, path), { method, body });
      toast.success(done);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  const setMode = (mode: string) => {
    if (mode === n.mode) return;
    send("mode", "/network", "PUT", { mode },
      mode === "" ? "Its private network is off" : mode === "private" ? `${v.name} is on its private network` : `All of ${v.name}'s internet goes through Meshly now`);
  };
  const takeIP = async () => {
    const ok = await confirm({
      title: `Give ${v.name} a public address of its own?`,
      description: v.firewall_on
        ? "The internet reaches it at that address, through its firewall: only what its rules allow gets in. Its own traffic leaves from it too. It keeps the address when it moves to another machine, until you give it back."
        : "The internet reaches it at that address on every port, until you turn on its firewall (Security tab). Its own traffic leaves from it too. It keeps the address when it moves to another machine, until you give it back.",
      confirmLabel: "Give it an address",
    });
    if (ok) send("ip", "/public-ip", "POST", undefined, `${v.name} has a public address of its own`);
  };
  const releaseIP = async () => {
    const ok = await confirm({
      title: `Give back ${n.public_ip}?`,
      description: "It stops reaching this VPS at once, and someone else may get it later. Its traffic then leaves from Meshly's shared address.",
      confirmLabel: "Give it back",
      destructive: true,
    });
    if (ok) send("ip", "/public-ip", "DELETE", undefined, `${n.public_ip} was given back`);
  };
  const on = n.mode !== "";
  const forwards = n.forwards ?? [];
  const locked = n.forced || !!n.public_ip || forwards.length > 0; // it can't leave "all its internet"
  const state = !on ? null
    : n.connected ? <StatusBadge s="online" label="Connected" />
    : n.error ? <StatusBadge s="failed" label="Not connected" />
    : v.status !== "running" ? <StatusBadge s="stopped" label="Connects once it runs" />
    : <StatusBadge s="starting" label="Connecting" />;
  const fact = (label: string, value: ReactNode) => (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-fg-3">{label}</dt>
      <dd className="text-sm text-fg">{value}</dd>
    </div>
  );
  return (
    <>
      {!n.available && !on && (
        <Notice tone="info" title="Meshly's private network isn't set up yet">It needs one of Meshly's gateways, and none is running yet. Its machine's own internet works as usual.</Notice>
      )}
      {on && !n.machine_can && v.machine && (
        <Notice tone="warn" title="Its machine can't make the tunnel yet">
          {v.machine} needs Meshly's newest agent and WireGuard's tools (<code className="font-mono text-xs">apt install wireguard-tools</code>). It connects once they're there.
        </Notice>
      )}
      {on && n.error && n.machine_can && <Notice tone="warn" title="Its tunnel isn't up">{n.error}</Notice>}
      {on && n.gateway && !n.gateway_online && (
        <Notice tone="warn" title="Its gateway is offline">
          Its private network {n.mode === "egress" ? "and its internet come" : "comes"} back when the gateway does.
          {n.mode === "egress" && " Meanwhile it has no internet: its traffic never falls back to its machine's home connection."}
        </Notice>
      )}
      <Card className="max-w-3xl">
        <CardHeader title="Private network"
          description="Your VPSs talk to each other on private addresses that stay the same wherever they run. Nobody else's VPS, and nothing on the internet, can reach those addresses." />
        <CardBody className="flex flex-col gap-4 p-5 pt-3">
          {on && (
            <dl className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-3">
              {fact("Its private address", n.address ? <span className="font-mono">{n.address}</span> : "-")}
              {fact("Tunnel", <span className="flex flex-col items-start gap-0.5">{state}{n.handshake ? <span className="text-xs text-fg-3">last heard {ago(n.handshake)}</span> : null}</span>)}
              {fact("Its internet leaves from", n.mode === "egress" && n.egress_ip
                ? <span><span className="font-mono">{n.egress_ip}</span><span className="block text-xs text-fg-3">{n.public_ip ? "its own address" : `Meshly's${n.gateway ? `, ${n.gateway}` : ""}`}</span></span>
                : "its machine's home connection")}
            </dl>
          )}
          <ChoiceCards value={n.mode} onChange={setMode} label="Its network" className="sm:grid-cols-1">
            <ChoiceCard value="" title="Off" disabled={gone || locked || !!busy}
              description="It uses its machine's internet only, and has no private address." />
            <ChoiceCard value="private" title="Private network" disabled={gone || locked || !!busy || (!n.available && !on)}
              description="Your other VPSs reach it at its private address. Its internet is still its machine's, so the address websites see changes when it moves." />
            <ChoiceCard value="egress" title="Private network and Meshly's internet" disabled={gone || !!busy || (!n.available && !on)}
              description="All its internet goes through Meshly too: websites see one fixed address, wherever it runs, never its machine's home. Good for allow-lists, such as a bank's or a database's." />
          </ChoiceCards>
          {n.forced && <p className="text-sm text-fg-3">On this platform, all of a VPS's internet goes through Meshly, so it stays on.</p>}
          {!n.forced && n.public_ip && <p className="text-sm text-fg-3">It has its own public address, which needs its internet to go through Meshly. Give the address back to change this.</p>}
          {!n.forced && !n.public_ip && forwards.length > 0 && <p className="text-sm text-fg-3">It has ports open on Meshly's address, whose answers go back through Meshly. Close them to change this.</p>}
          <Fold title="How the three choices work, with a picture of each"><NetworkGuide /></Fold>
        </CardBody>
      </Card>
      {on && (
        <Card className="max-w-3xl">
          <CardHeader title="Your other VPSs on it" description="Reach them from this one at these addresses, on any port: a database on one, say, and your website on another." />
          <CardBody className="flex flex-col gap-3 p-5 pt-3">
            {!(n.peers ?? []).length ? (
              <p className="text-sm text-fg-3">None yet. Turn the private network on in your other VPSs, and they show here.</p>
            ) : (
              <Table>
                <thead><tr><Th>VPS</Th><Th>Private address</Th></tr></thead>
                <tbody>
                  {n.peers!.map((p) => (
                    <Tr key={p.private_ip}>
                      <Td className="font-medium">{p.name}</Td>
                      <Td className="font-mono text-sm">{p.private_ip}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
            <p className="text-sm text-fg-3">
              Inside it, <code className="font-mono text-xs">/run/meshly/metadata.json</code> lists them too, so a program can find them.
            </p>
          </CardBody>
        </Card>
      )}
      {(n.forwards_on || forwards.length > 0) && <Forwards n={n} busy={busy} gone={gone} send={send} go={go} />}
      {(n.public_ip || n.ips_offered) && <Card className="max-w-3xl">
        <CardHeader title={n.public_ip ? "Its own public address" : "An address of its own (optional)"}
          description={n.public_ip
            ? "An internet address of its own, like a server in a data center has. Anyone can reach it there, and it keeps it when it moves to another machine."
            : "Most VPSs don't need one: links, the terminal and meshly ssh reach it through Meshly. Take one only for a program the internet must reach at a fixed address on any port."} />
        <CardBody className="flex flex-col gap-3 p-5 pt-3">
          {n.public_ip ? (
            <>
              <CopyField text={n.public_ip} label="Copy its public address" />
              {v.firewall_on ? (
                <p className="text-sm text-fg-3">
                  Its firewall is on: only what its rules allow gets in. <button type="button" className="text-link hover:underline" onClick={() => go("security")}>See its rules</button>.
                  Its traffic leaves from this address too. Mail (port 25) can't be sent from it.
                </p>
              ) : (
                <Notice tone="warn" title="Every port is open to the internet"
                  action={<Button size="sm" variant="secondary" onClick={() => go("security")}><Shield />Turn on its firewall</Button>}>
                  Anything listening in it can be reached by anyone. Its firewall lets in only what you choose, such as SSH or HTTPS.
                </Notice>
              )}
              <MoveAddress v={v} onChanged={onChanged} />
              <div><Button variant="danger-outline" disabled={gone || !!busy} onClick={releaseIP}>{busy === "ip" ? "One moment…" : "Give it back"}</Button></div>
            </>
          ) : (
            <>
              <p className="text-sm text-fg-3">
                {!n.available ? "Meshly's private network isn't set up yet."
                  : n.free_ips > 0 ? `Meshly has ${n.free_ips} free right now. Taking one also turns on its private network and sends its internet through Meshly.${ipRate > 0 ? ` It costs ${credits(ipRate)} credits an hour while the VPS has it.` : ""}`
                  : "Meshly has none free right now."}
              </p>
              <div><Button variant="secondary" disabled={gone || !!busy || !n.available || n.free_ips === 0} onClick={takeIP}>{busy === "ip" ? "One moment…" : "Give it a public address"}</Button></div>
            </>
          )}
        </CardBody>
      </Card>}
    </>
  );
}

// Forwards: its ports on Meshly's shared address (decision 0071). No VPS
// needs an address of its own: the internet reaches its port 5432, say, at
// door:20417, a port Meshly picks.
function Forwards({ n, busy, gone, send, go }: {
  n: VPSNetwork; busy: string; gone: boolean; go: (tab: string) => void;
  send: (what: string, path: string, method: string, body: unknown, done: string) => Promise<void>;
}) {
  const confirm = useConfirm();
  const [port, setPort] = useState("");
  const [proto, setProto] = useState<"tcp" | "udp">("tcp");
  const [note, setNote] = useState("");
  const forwards = n.forwards ?? [];
  const full = forwards.length >= 5;
  const want = Number(port);
  const valid = Number.isInteger(want) && want >= 1 && want <= 65535;
  const open = async () => {
    if (!valid) return;
    await send("fwd", "/forwards", "POST", { to_port: want, proto, note: note.trim() }, `Its port ${want} is open to the internet`);
    setPort("");
    setNote("");
  };
  const close = async (f: VPSForward) => {
    const ok = await confirm({
      title: `Close ${f.address}?`,
      description: `The internet stops reaching its port ${f.to_port} there at once. The number isn't given to anyone else for 30 days.`,
      confirmLabel: "Close it",
      destructive: true,
    });
    if (ok) send("fwd", `/forwards/${f.proto}/${f.port}`, "DELETE", undefined, `${f.address} is closed`);
  };
  return (
    <Card className="max-w-3xl">
      <CardHeader title="Ports from the internet"
        description="Open one of its ports, such as SSH, a database or a game server, at a port of Meshly's shared address. No address of its own is needed: Meshly picks the number." />
      <CardBody className="flex flex-col gap-3 p-5 pt-3">
        {!n.available ? <p className="text-sm text-fg-3">Meshly's private network isn't set up yet.</p> : (
          <>
            {forwards.length > 0 && (
              <Table>
                <thead><tr><Th>Reach it at</Th><Th>Its port</Th><Th>Note</Th><Th><span className="sr-only">Close</span></Th></tr></thead>
                <tbody>
                  {forwards.map((f) => (
                    <Tr key={`${f.proto}/${f.port}`}>
                      <Td><CopyField text={f.address} label={`Copy ${f.address}`} /></Td>
                      <Td className="font-mono text-[13px]">{f.to_port}/{f.proto}</Td>
                      <Td className="text-fg-2">{f.note || "-"}</Td>
                      <Td><Button size="sm" variant="danger-outline" disabled={gone || !!busy} onClick={() => close(f)}>Close</Button></Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Its port" htmlFor="fwd-port" className="w-28">
                <Input id="fwd-port" inputMode="numeric" placeholder="5432" autoComplete="off"
                  value={port} onChange={(e) => setPort(e.target.value.replace(/[^0-9]/g, ""))} disabled={gone || full || !!busy} />
              </Field>
              <Field label="Protocol" className="w-28">
                <Select label="Protocol" value={proto} onChange={setProto} disabled={gone || full || !!busy}
                  options={[{ value: "tcp", label: "TCP" }, { value: "udp", label: "UDP" }]} />
              </Field>
              <Field label="Note" optional htmlFor="fwd-note" className="min-w-40 flex-1">
                <Input id="fwd-note" maxLength={80} placeholder="postgres" autoComplete="off"
                  value={note} onChange={(e) => setNote(e.target.value)} disabled={gone || full || !!busy} />
              </Field>
              <Button variant="secondary" disabled={gone || full || !!busy || !valid} onClick={open}>{busy === "fwd" ? "One moment…" : "Open it"}</Button>
            </div>
            <p className="text-sm text-fg-3">
              {full ? "It has 5 open, the most a VPS may have: close one to open another. " : "Up to 5 per VPS. "}
              Opening one turns on its private network and sends its internet through Meshly, so answers go back the way they came.
              {" "}Only what its <button type="button" className="text-link hover:underline" onClick={() => go("security")}>firewall</button> lets in gets through, once it is on.
              {" "}Mail (port 25) can't be opened.
            </p>
          </>
        )}
      </CardBody>
    </Card>
  );
}

const windows: [string, string][] = [["30", "30 min"], ["360", "6 h"], ["1440", "24 h"], ["10080", "7 d"]];

// Usage: its CPU and memory, as its machines measured them (one line across
// moves: it keeps its id).
function Usage({ v }: { v: VPS }) {
  const [minutes, setMinutes] = useState("30");
  const m = usePoll(() => api<{ usage: Point[]; cpu_milli: number; mem_mb: number }>(vpsPath(v.name, `/metrics?minutes=${minutes}`)), 10000, [minutes]);
  const pts = m.data?.usage ?? [];
  const win = +minutes * 60000;
  const sizeLine = (n: number): [number, number][] => [[Date.now() - win, n], [Date.now(), n]];
  const busy = m.busy && !!m.data;
  return (
    <>
      <Segmented label="Time window" value={minutes} onChange={setMinutes} options={windows} />
      {m.error && <Notice tone="warn" title="Usage is unavailable">{m.error}</Notice>}
      {m.data && pts.length === 0 && (
        <Card><EmptyState title="No readings in this window" description="Its machine sends readings every few seconds while it runs (on an agent from 30 November 2026 on)." /></Card>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="CPU" description="Cores in use" />
          <CardBody>
            <LineChart label="CPU in cores" window={win} refetching={busy} series={[
              { label: "Used", color: "var(--accent)", fill: true, pts: pts.map((p) => [p.t, p.cpu_milli / 1000]) },
              { label: "Its size", color: "var(--chart-muted)", dashed: true, pts: sizeLine(v.cpu_milli / 1000) },
            ]} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Memory" description="Megabytes in use, its programs' and the files they keep cached" />
          <CardBody>
            <LineChart label="Memory in MB" unit=" MB" window={win} refetching={busy} series={[
              { label: "Used", color: "var(--accent)", fill: true, pts: pts.map((p) => [p.t, p.mem_mb]) },
              { label: "Its size", color: "var(--chart-muted)", dashed: true, pts: sizeLine(v.mem_mb) },
            ]} />
          </CardBody>
        </Card>
      </div>
    </>
  );
}

// --- SSH keys

export function SSHKeysPage() {
  const keys = usePoll(() => api<SSHKey[]>("/api/v1/ssh-keys"), 30_000);
  const confirm = useConfirm();
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!key.trim()) return setErr("Paste a public key.");
    setErr("");
    setBusy(true);
    try {
      const k = await api<SSHKey>("/api/v1/ssh-keys", { method: "POST", body: { name: name.trim(), public_key: key.trim() } });
      toast.success(`${k.name} was added: it logs in to your VPSs`);
      setName("");
      setKey("");
      keys.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (k: SSHKey) => {
    const ok = await confirm({
      title: `Remove ${k.name}?`,
      description: "It stops logging in to your VPSs at once. Sessions already open stay open until they end.",
      confirmLabel: "Remove key",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/v1/ssh-keys/${k.id}`, { method: "DELETE" });
      toast.success(`${k.name} was removed`);
      keys.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <>
      <PageHeader title="SSH keys" back={{ to: "/vps", label: "VPS" }} description="Every key here logs in to all your VPSs as root, with meshly ssh. Only public keys: your private key never leaves your computer." />
      <Card>
        {keys.loading ? (
          <TableSkeleton rows={2} cols={4} />
        ) : !keys.data?.length ? (
          <EmptyState icon={<KeyRound />} title="No keys yet" description="Add your public key below." />
        ) : (
          <Table>
            <thead><tr><Th>Name</Th><Th>Fingerprint</Th><Th>Added</Th><Th className="w-12"><span className="sr-only">Remove</span></Th></tr></thead>
            <tbody>
              {keys.data.map((k) => (
                <Tr key={k.id}>
                  <Td><Cell2 top={k.name} sub={k.type} /></Td>
                  <Td className="font-mono text-xs text-fg-2 [overflow-wrap:anywhere]">{k.fingerprint}</Td>
                  <Td className="whitespace-nowrap text-fg-2" title={when(k.created)}>{stamp(k.created)}</Td>
                  <Td><Button variant="ghost" size="icon-sm" onClick={() => remove(k)} aria-label={`Remove ${k.name}`}><Trash2 /></Button></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Card className="max-w-3xl">
        <CardHeader title="Add a key" description={<>Paste the contents of your public key file, such as <code className="font-mono text-xs">~/.ssh/id_ed25519.pub</code>. Don't have one? Make one with <code className="font-mono text-xs">ssh-keygen -t ed25519</code>.</>} />
        <CardBody className="p-5 pt-4">
          <form onSubmit={add} noValidate className="flex flex-col gap-4">
            <Field label="Name" optional htmlFor="key-name" hint="Which computer it is on. Empty: the key's own comment.">
              <Input id="key-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="work laptop" autoComplete="off" className="max-w-80" />
            </Field>
            <Field label="Public key" htmlFor="key-text">
              <Textarea id="key-text" value={key} onChange={(e) => setKey(e.target.value)} rows={3} placeholder="ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAA… you@laptop" spellCheck={false}
                className="font-mono text-xs" />
            </Field>
            {err && <Notice tone="bad">{err}</Notice>}
            <div className="flex justify-end"><Button type="submit" disabled={busy}><Plus />{busy ? "Adding…" : "Add key"}</Button></div>
          </form>
        </CardBody>
      </Card>
    </>
  );
}
