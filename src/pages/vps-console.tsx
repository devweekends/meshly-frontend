import { ArrowRightLeft, ChevronDown, CircleCheck, CircleX, Globe, KeyRound, MoreHorizontal, Play, Plus, Power, RotateCcw, Shield, SquareTerminal, Trash2, X } from "lucide-react";
import { ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api, FirewallRule, VPS, vpsPath } from "../api";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { Segmented } from "../components/ui/choice";
import { useConfirm } from "../components/ui/confirm";
import { CopyField, InlineCopy } from "../components/ui/copy";
import { Dialog } from "../components/ui/dialog";
import { Notice } from "../components/ui/feedback";
import { Input } from "../components/ui/input";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "../components/ui/menu";
import { Select } from "../components/ui/select";
import { StatusBadge } from "../components/ui/status";
import { Switch } from "../components/ui/switch";
import { Table, Td, Th, Tr } from "../components/ui/table";
import { Tooltip } from "../components/ui/tooltip";
import { ago, cores, mem, stamp, when } from "../format";
import { useSession } from "../session";

// The parts that make a VPS's pages work like a cloud console's (decision
// 0045): status checks, a summary of everything about it, one Connect
// window, a state menu, its firewall (a security group for its public
// address), delete protection, and moving its public address to another of
// its owner's VPSs.

export const statusLabel: Record<string, string> = {
  waiting: "Waiting for a machine", creating: "Creating", running: "Running", stopped: "Stopped", failed: "Failed",
  deleting: "Deleting", lost: "Lost", host_offline: "Machine offline",
};

export const sizeText = (v: Pick<VPS, "cpu_milli" | "mem_mb">) => `${cores(v.cpu_milli)} vCPU · ${mem(v.mem_mb)}`;

// --- status checks

export interface Check {
  label: string;
  ok: boolean;
  why: string;
}

// checksOf is a cloud's two status checks: its machine answers, and the VPS
// itself runs and can be reached. None while it is off or on its way.
export function checksOf(v: VPS): { ok: number; items: Check[] } | null {
  if (v.power !== "on" || !["running", "failed", "host_offline"].includes(v.status)) return null;
  const machine = v.machine_status === "online";
  const failed = v.boot.failed_units ?? [];
  const runs = v.status === "running" && v.reachable;
  const items: Check[] = [
    {
      label: "Machine",
      ok: machine,
      why: machine ? `${v.machine} is online and answering` : `${v.machine || "Its machine"} was last heard ${ago(v.seen)}`,
    },
    {
      label: "VPS",
      ok: runs && failed.length === 0,
      why: v.status === "failed" ? `It failed to start${v.error ? `: ${v.error}` : ""}`
        : !runs ? "It can't be reached while its machine is offline"
        : failed.length ? `It runs, but ${failed.length === 1 ? "a service" : `${failed.length} services`} failed: ${failed.join(", ")}`
        : "It runs, and a terminal can open",
    },
  ];
  return { ok: items.filter((i) => i.ok).length, items };
}

export function ChecksBadge({ v, short }: { v: VPS; short?: boolean }) {
  const c = checksOf(v);
  if (!c) return <span className="text-fg-4">-</span>;
  const s = c.ok === c.items.length ? "online" : c.ok === 0 ? "failed" : "waiting";
  return (
    <Tooltip content={<span className="flex flex-col gap-0.5">{c.items.map((i) => <span key={i.label}>{i.ok ? "Passed" : "Failed"}: {i.why}</span>)}</span>}>
      <span tabIndex={0} className="inline-flex rounded-full outline-none focus-visible:shadow-[0_0_0_2px_var(--ring)]">
        <StatusBadge s={s} label={`${c.ok}/${c.items.length} ${short ? "passed" : "checks passed"}`} />
      </span>
    </Tooltip>
  );
}

// Addr: an address in monospace with a copy button (which doesn't open the
// row it sits in).
export function Addr({ ip, empty = "-" }: { ip?: string; empty?: ReactNode }) {
  if (!ip) return <span className="text-fg-4">{empty}</span>;
  return (
    <span className="inline-flex items-center gap-0.5 whitespace-nowrap font-mono text-sm">
      {ip}
      <span onClick={(e) => e.stopPropagation()}><InlineCopy text={ip} label={`Copy ${ip}`} /></span>
    </span>
  );
}

// --- power

export type PowerAction = "start" | "stop" | "reboot";

// usePower starts, stops and reboots VPSs, asking first where something stops.
export function usePower(onDone: () => void) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState("");
  const power = async (name: string, action: PowerAction) => {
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
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  return { busy, power };
}

const busyText: Record<string, string> = { start: "Starting…", stop: "Stopping…", reboot: "Rebooting…" };

// StateMenu: start, stop, reboot and delete, as a cloud console's "Instance
// state" menu. compact: the three dots at the end of a table row.
export function StateMenu({ v, busy, onPower, onDelete, onConnect, compact }: {
  v: VPS;
  busy?: string;
  onPower: (a: PowerAction) => void;
  onDelete?: () => void;
  onConnect?: () => void;
  compact?: boolean;
}) {
  const on = v.power === "on";
  const gone = v.status === "deleting" || v.status === "lost";
  return (
    <Menu>
      <MenuTrigger asChild>
        {compact ? (
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${v.name}`} onClick={(e) => e.stopPropagation()}><MoreHorizontal /></Button>
        ) : (
          <Button variant="secondary" disabled={!!busy || gone}>
            {busy ? busyText[busy] ?? "One moment…" : "VPS state"}
            <ChevronDown className="!size-3.5 opacity-70" />
          </Button>
        )}
      </MenuTrigger>
      <MenuContent align="end" className="min-w-48" onClick={(e) => e.stopPropagation()}>
        {onConnect && <><MenuItem disabled={gone} onSelect={onConnect}><SquareTerminal />Connect</MenuItem><MenuSeparator /></>}
        <MenuItem disabled={gone || (on && v.status !== "failed")} onSelect={() => onPower("start")}><Play />{on && v.status === "failed" ? "Try again" : "Start"}</MenuItem>
        <MenuItem disabled={gone || !on} onSelect={() => onPower("stop")}><Power />Stop</MenuItem>
        <MenuItem disabled={gone || !on || v.status !== "running"} onSelect={() => onPower("reboot")}><RotateCcw />Reboot</MenuItem>
        {onDelete && (
          <>
            <MenuSeparator />
            <MenuItem danger disabled={v.status === "deleting" || v.delete_protection} onSelect={onDelete}>
              <Trash2 />{v.delete_protection ? "Delete (protected)" : "Delete"}
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  );
}

// --- details

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 border-b border-border py-3">
      <dt className="text-xs font-medium text-fg-3">{label}</dt>
      <dd className="min-w-0 text-sm text-fg [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function GoLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} className="text-link hover:underline">{children}</button>;
}

const bootText = (mode?: string) => (mode === "systemd" ? "systemd" : mode === "rescue" ? "Rescue mode" : mode ? "Meshly's basic init" : "-");

// DetailsPanel: everything about a VPS on one card, as a cloud console's
// instance summary, and its status checks.
export function DetailsPanel({ v, go }: { v: VPS; go: (tab: string) => void }) {
  const n = v.network;
  const c = checksOf(v);
  const fw = v.firewall;
  return (
    <>
      <Card>
        <CardHeader title="Summary" description="Everything about it in one place. Addresses and IDs have a copy button." />
        <CardBody className="p-5 pt-1">
          <dl className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            <Fact label="VPS ID"><Addr ip={v.id} /></Fact>
            <Fact label="State"><StatusBadge s={v.status} label={statusLabel[v.status]} /></Fact>
            <Fact label="Status checks"><ChecksBadge v={v} /></Fact>
            <Fact label="Private address">
              {v.private_ip ? <Addr ip={v.private_ip} /> : <GoLink onClick={() => go("networking")}>Off: turn it on</GoLink>}
            </Fact>
            <Fact label={v.public_ip ? "Public address" : "From the internet"}>
              {v.public_ip ? <Addr ip={v.public_ip} />
                : <GoLink onClick={() => go("networking")}>Through Meshly: links, the terminal, meshly ssh</GoLink>}
            </Fact>
            <Fact label="Its internet leaves from">
              {n?.mode === "egress" && n.egress_ip ? <Addr ip={n.egress_ip} /> : <span className="text-fg-2">its machine's home connection</span>}
            </Fact>
            <Fact label="Firewall">
              <GoLink onClick={() => go("security")}>
                {!v.firewall_on ? (v.public_ip ? "Off: every port is open" : "Off") : `On: ${fw?.rules.length ?? 0} rule${fw?.rules.length === 1 ? "" : "s"}`}
              </GoLink>
            </Fact>
            <Fact label="System">{v.image_label}</Fact>
            <Fact label="Size">{sizeText(v)} · {v.units} unit{v.units > 1 ? "s" : ""}</Fact>
            <Fact label="Disk">{mem(v.disk_mb)}</Fact>
            <Fact label="Machine">
              {v.machine ? (
                <span className="flex flex-wrap items-center gap-2">{v.machine}<StatusBadge s={v.machine_status === "online" ? "online" : "offline"} label={v.machine_status === "online" ? "Online" : "Offline"} /></span>
              ) : <span className="text-fg-3">not placed yet</span>}
            </Fact>
            <Fact label="Boots with">{bootText(v.boot.mode)}</Fact>
            <Fact label="Created"><span title={when(v.created)}>{stamp(v.created)}</span></Fact>
            <Fact label="Running since">{v.status === "running" && v.started ? <span title={when(v.started)}>{stamp(v.started)}</span> : "-"}</Fact>
            <Fact label="Delete protection"><GoLink onClick={() => go("security")}>{v.delete_protection ? "On" : "Off"}</GoLink></Fact>
            {v.owner && <Fact label="Owner">{v.owner}{v.org_name ? ` · ${v.org_name}` : ""}</Fact>}
            <Fact label="Log in with"><code className="font-mono text-xs">{v.ssh?.command ?? `meshly ssh ${v.name}`}</code></Fact>
            {v.ssh?.known_host && <Fact label="Host key"><span className="font-mono text-xs text-fg-2">{v.ssh.known_host.split(" ").slice(1, 2).join("")} …{v.ssh.known_host.slice(-12)}</span></Fact>}
          </dl>
        </CardBody>
      </Card>
      {c && (
        <Card>
          <CardHeader title="Status checks" description="Checked all the time: its machine reports every few seconds." />
          <CardBody className="flex flex-col gap-3 p-5 pt-3">
            {c.items.map((i) => (
              <div key={i.label} className="flex items-start gap-3 text-sm">
                {i.ok ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-ok-fg" aria-label="Passed" /> : <CircleX className="mt-0.5 size-4 shrink-0 text-bad-fg" aria-label="Failed" />}
                <span className="flex flex-col"><span className="font-medium">{i.label === "Machine" ? "Machine check" : "VPS check"}</span><span className="text-fg-3">{i.why}</span></span>
              </div>
            ))}
          </CardBody>
        </Card>
      )}
    </>
  );
}

// --- connect

// cliDownloads are the meshly builds a control plane may hand out, for
// people's own computers (scripts/package-provider.sh).
const cliDownloads: [string, string][] = [
  ["meshly-linux-amd64", "Linux (x86-64)"],
  ["meshly-linux-arm64", "Linux (ARM)"],
  ["meshly-macos-arm64", "Mac (Apple chip)"],
  ["meshly-macos-amd64", "Mac (Intel)"],
  ["meshly-windows-amd64.exe", "Windows"],
];

type ConnectWay = "browser" | "meshly" | "client" | "public" | "private";

// sshdSetup: what to run inside a VPS so plain ssh reaches it at its public
// or private address: an SSH server, and its owner's keys for root.
const sshdSetup = (keys: string) =>
  `apt-get update && apt-get install -y openssh-server && install -d -m 700 /root/.ssh && cat >> /root/.ssh/authorized_keys <<'EOF'\n${keys.trimEnd()}\nEOF\n(systemctl enable --now ssh || service ssh start)`;

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-medium text-fg-2">{n}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm text-fg-2">{children}</div>
    </div>
  );
}

// sshAllowed: its firewall has a rule for TCP 22.
const sshAllowed = (v: VPS) => (v.firewall?.rules ?? []).some((r) => {
  if (r.proto !== "tcp") return false;
  const [lo, hi = lo] = (r.ports ?? "").split("-").map(Number);
  return lo <= 22 && 22 <= hi;
});

const code = (s: string) => <code className="font-mono text-xs">{s}</code>;

// ConnectDialog: every way in, as a cloud console's Connect page.
export function ConnectDialog({ v, open, onOpenChange, onTerminal, go }: {
  v: VPS;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onTerminal: () => void;
  go: (tab: string) => void;
}) {
  const { me } = useSession();
  const [way, setWay] = useState<ConnectWay>("browser");
  const server = me?.public_url || location.origin;
  const keys = v.ssh?.keys ?? 0;
  const clis = cliDownloads.filter(([file]) => me?.downloads?.[file]);
  const peers = v.network?.peers ?? [];
  const door = v.network?.ssh_door ?? "";
  const noKeys = keys === 0 && (
    <Notice tone="warn" action={<Button size="sm" variant="secondary" asChild><Link to="/vps/keys"><KeyRound />Add a key</Link></Button>}>
      Your account has no SSH keys yet: add your public key first.
    </Notice>
  );
  const sshd = v.ssh?.authorized_keys ? (
    <Step n={1}>
      <span>In its terminal, install an SSH server and let your keys in as root (once):</span>
      <CopyField text={sshdSetup(v.ssh.authorized_keys)} label="Copy the setup commands" />
      {v.boot.mode !== "systemd" && <span className="text-fg-3">It boots without systemd: put {code("service ssh start")} in its startup command (Settings) so the server starts again after a reboot.</span>}
    </Step>
  ) : null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-2xl" title={`Connect to ${v.name}`}
      description="Pick how you want to reach it. You log in as root."
      footer={<Button variant="secondary" onClick={() => onOpenChange(false)}>Close</Button>}>
      <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto pb-1">
        <Segmented label="How to connect" value={way} onChange={setWay} className="flex-wrap self-start"
          options={[["browser", "Browser"], ["meshly", "meshly ssh"], ["client", "SSH client"], ["public", v.public_ip ? "Public address" : "From anywhere"], ["private", "Private network"]]} />
        {way === "browser" && (
          <div className="flex flex-col gap-3 text-sm text-fg-2">
            <p>A root terminal in this page. Nothing to install, and it works whatever its firewall says.</p>
            <div><Button onClick={() => { onOpenChange(false); onTerminal(); }} disabled={!v.reachable}><SquareTerminal />Open the terminal</Button></div>
            {!v.reachable && <p className="text-fg-3">It opens once the VPS runs and its machine is online.</p>}
          </div>
        )}
        {way === "meshly" && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-fg-2">From your own computer, through Meshly over HTTPS. It needs no public address, and no port open.</p>
            {noKeys}
            {clis.length > 0 && (
              <Step n={1}>
                <span>
                  Get meshly:{" "}
                  {clis.map(([file, label], i) => <span key={file}>{i > 0 && " · "}<a className="text-link hover:underline" href={`/download/${file}`}>{label}</a></span>)}
                </span>
                <span className="text-fg-3">Save it as meshly (meshly.exe on Windows) in a folder on your PATH. On Linux and macOS, {code("chmod +x meshly")}; on a Mac, if it won't open, {code("xattr -d com.apple.quarantine meshly")}.</span>
              </Step>
            )}
            <Step n={clis.length ? 2 : 1}>
              <span>Log in once (no sudo: it is your own login):</span>
              <CopyField prompt text={`meshly login --server ${server} --email ${me?.user.email ?? "you@example.com"}`} />
            </Step>
            <Step n={clis.length ? 3 : 2}>
              <span>Then, whenever you like:</span>
              <CopyField prompt text={v.ssh?.command ?? `meshly ssh ${v.name}`} />
            </Step>
          </div>
        )}
        {way === "client" && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-fg-2">Plain ssh, scp, sftp and VS Code's Remote-SSH, still through Meshly: add a block to your ssh config once.</p>
            {noKeys}
            <Step n={1}>
              <span>Add it (needs meshly, as in "meshly ssh"):</span>
              <CopyField prompt text={`meshly ssh config ${v.name} >> ~/.ssh/config`} />
              <span className="text-fg-3">Or copy the block yourself:</span>
              <CopyField text={v.ssh?.config ?? ""} label="Copy the config block" />
            </Step>
            <Step n={2}>
              <span>Then {code(`ssh ${v.name}.meshly`)}. For scp and sftp, it needs {code("apt install openssh-sftp-server")} inside.</span>
              <span className="text-fg-3">To reach a port inside it, such as a database: {code(`ssh -L 5432:localhost:5432 ${v.name}.meshly`)}, then connect to localhost:5432.</span>
            </Step>
            {v.ssh?.known_host && (
              <Step n={3}>
                <span>Its host key, if you want to check what ssh shows the first time:</span>
                <CopyField text={v.ssh.known_host} label="Copy the known_hosts line" />
              </Step>
            )}
          </div>
        )}
        {way === "public" && (
          v.public_ip ? (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-fg-2">Straight to its own address, {code(v.public_ip)}, like a server in a data center: any SSH client, no meshly needed.</p>
              {noKeys}
              {sshd}
              <Step n={sshd ? 2 : 1}>
                <span>
                  Its firewall must let TCP port 22 in.{" "}
                  {!v.firewall_on ? "It is off, so every port is open: consider turning it on with just SSH."
                    : sshAllowed(v) ? "It is on, and lets SSH in." : "It is on, with no SSH rule: add one."}
                </span>
                <div><Button size="sm" variant="secondary" onClick={() => { onOpenChange(false); go("security"); }}><Shield />Open its firewall</Button></div>
              </Step>
              <Step n={sshd ? 3 : 2}>
                <span>Then, from anywhere:</span>
                <CopyField prompt text={`ssh root@${v.public_ip}`} />
              </Step>
            </div>
          ) : door ? (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-fg-2">
                Any SSH client, no meshly needed, through Meshly's SSH door: it needs no address of the VPS's own.
                The door knows you by your SSH key, and your session runs end to end with the VPS.
              </p>
              {noKeys}
              {sshd}
              <Step n={sshd ? 2 : 1}>
                <span>From anywhere:</span>
                <CopyField prompt text={`ssh -J ${door} root@${v.name}`} />
                <span className="text-fg-3">Or once, in {code("~/.ssh/config")}, then {code(`ssh ${v.name}`)}, scp and VS Code's Remote-SSH work too:</span>
                <CopyField text={`Host ${v.name}\n  User root\n  ProxyJump ${door}`} label="Copy the config block" />
              </Step>
              <Step n={sshd ? 3 : 2}>
                <span>{v.network?.forwards_on
                  ? "Other ports, such as a database or a game server: open them on its Networking tab, at a port of Meshly's shared address."
                  : "A website in it: share its port as a link on its Networking tab."}</span>
                <div><Button size="sm" variant="secondary" onClick={() => { onOpenChange(false); go("networking"); }}><Globe />Its networking</Button></div>
              </Step>
            </div>
          ) : (
            <div className="flex flex-col gap-3 text-sm text-fg-2">
              <p>The internet reaches it through Meshly, not at an address of its own. Use meshly ssh or the browser terminal, or share a website in it as a link{v.network?.forwards_on ? ", or open its ports on Meshly's shared address" : ""}.</p>
              <div><Button variant="secondary" onClick={() => { onOpenChange(false); go("networking"); }}><Globe />Its network</Button></div>
            </div>
          )
        )}
        {way === "private" && (
          v.private_ip ? (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-fg-2">From your other VPSs, at its private address {code(v.private_ip)}, on any port, wherever each runs.</p>
              {sshd}
              <Step n={sshd ? 2 : 1}>
                <span>Then, from one of your other VPSs:</span>
                <CopyField prompt text={`ssh root@${v.private_ip}`} />
                <span className="text-fg-3">That VPS needs your private key, or use {code("ssh -A")} from your computer to bring it along.</span>
              </Step>
              {peers.length > 0 && (
                <div className="text-sm text-fg-3">Your VPSs on it now: {peers.map((p) => `${p.name} (${p.private_ip})`).join(", ")}.</div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3 text-sm text-fg-2">
              <p>Its private network is off. Turn it on, here and in your other VPSs, and they reach each other on private addresses.</p>
              <div><Button variant="secondary" onClick={() => { onOpenChange(false); go("networking"); }}>Turn on its private network</Button></div>
            </div>
          )
        )}
      </div>
    </Dialog>
  );
}

// --- firewall

type RuleKind = "ssh" | "http" | "https" | "tcp" | "udp" | "icmp";

const kinds: { value: RuleKind; label: string }[] = [
  { value: "ssh", label: "SSH (TCP 22)" },
  { value: "http", label: "HTTP (TCP 80)" },
  { value: "https", label: "HTTPS (TCP 443)" },
  { value: "tcp", label: "Custom TCP" },
  { value: "udp", label: "Custom UDP" },
  { value: "icmp", label: "Ping (ICMP)" },
];

const fixed: Partial<Record<RuleKind, string>> = { ssh: "22", http: "80", https: "443" };

const kindOf = (r: FirewallRule): RuleKind =>
  r.proto === "icmp" ? "icmp" : r.proto === "udp" ? "udp" : r.ports === "22" ? "ssh" : r.ports === "80" ? "http" : r.ports === "443" ? "https" : "tcp";

const withKind = (r: FirewallRule, k: RuleKind): FirewallRule =>
  k === "icmp" ? { ...r, proto: "icmp", ports: "" }
    : fixed[k] ? { ...r, proto: "tcp", ports: fixed[k] }
    : { ...r, proto: k as "tcp" | "udp", ports: fixed[kindOf(r)] ? "" : r.ports ?? "" };

// checkRule says what is wrong with a rule before it is sent (the server
// checks again, strictly).
function checkRule(r: FirewallRule): string {
  if (r.proto !== "icmp") {
    const m = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(r.ports ?? "");
    const lo = m ? +m[1] : 0, hi = m ? +(m[2] ?? m[1]) : 0;
    if (!m || lo < 1 || hi > 65535 || lo > hi) return "Ports: a port from 1 to 65535, or a range such as 8000-8100";
  }
  const from = (r.from ?? "").trim();
  if (from && !/^(\d{1,3})(\.\d{1,3}){3}(\/\d{1,2})?$/.test(from)) return "From: an IPv4 address or range, such as 203.0.113.7 or 203.0.113.0/24";
  return "";
}

// FirewallCard: its security group. Off, every port of its public address is
// open; on, only what its rules let in.
export function FirewallCard({ v, onChanged }: { v: VPS; onChanged: () => void }) {
  const fw = v.firewall;
  const [on, setOn] = useState(fw?.on ?? false);
  const [rules, setRules] = useState<FirewallRule[]>(fw?.rules ?? []);
  const [busy, setBusy] = useState(false);
  const saved = JSON.stringify({ on: fw?.on ?? false, rules: fw?.rules ?? [] });
  const dirty = JSON.stringify({ on, rules }) !== saved;
  // A change from elsewhere (or a save) shows, unless this card has edits.
  useEffect(() => {
    if (!dirty) {
      setOn(fw?.on ?? false);
      setRules(fw?.rules ?? []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);
  if (!fw) return null;
  const gone = v.status === "deleting" || v.status === "lost";
  const errs = rules.map(checkRule);
  const set = (i: number, r: FirewallRule) => setRules(rules.map((x, j) => (j === i ? r : x)));
  const add = (r: FirewallRule) => setRules([...rules, r]);
  const has = (k: RuleKind) => rules.some((r) => kindOf(r) === k && !(r.from ?? ""));
  const save = async () => {
    setBusy(true);
    try {
      await api<VPS>(vpsPath(v.name, "/firewall"), { method: "PUT", body: { on, rules: rules.map((r) => ({ ...r, ports: r.proto === "icmp" ? "" : r.ports })) } });
      toast.success(on ? `${v.name}'s firewall is saved: only what its rules allow gets in` : `${v.name}'s firewall is off: every port is open`);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <CardHeader title="Firewall"
        description="Like a cloud's security group: it decides what reaches it from the internet, at its own address or at its ports on Meshly's shared address. It is checked on Meshly's gateway, before anything reaches your VPS." />
      <CardBody className="flex flex-col gap-4 p-5 pt-3">
        {!fw.applies && (
          <Notice tone="info" title="Nothing reaches it straight from the internet">
            It has no port open to the internet now: links, the terminal and meshly ssh come through Meshly, and these rules don't block them. The rules start to count once a port of it is open to the internet.
          </Notice>
        )}
        <label className="flex items-start gap-3 text-sm">
          <Switch aria-label="Turn its firewall on" className="mt-0.5" checked={on} disabled={busy || gone} onCheckedChange={setOn} />
          <span className="flex flex-col gap-1">
            <span className="font-medium">Only let in what these rules allow</span>
            <span className="text-fg-3">
              {on
                ? "Everything else sent to it from the internet is dropped. Answers to its own connections still get in, and your other VPSs on its private network always reach it."
                : "Off: whatever is open to the internet gets every visit. Turn it on, and allow only what you run."}
            </span>
          </span>
        </label>
        {on && (
          <>
            {rules.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-4 text-sm text-fg-3">No rules: nothing gets in from the internet. Add one below, such as SSH or HTTPS.</p>
            ) : (
              <Table>
                <thead><tr><Th className="w-52">Type</Th><Th className="w-32">Ports</Th><Th className="w-48">From</Th><Th>Note</Th><Th><span className="sr-only">Remove</span></Th></tr></thead>
                <tbody>
                  {rules.map((r, i) => {
                    const k = kindOf(r);
                    return (
                      <Tr key={i}>
                        <Td><Select size="sm" className="w-48 whitespace-nowrap" label={`Rule ${i + 1}: type`} value={k} onChange={(x) => set(i, withKind(r, x))} options={kinds} disabled={busy} /></Td>
                        <Td>
                          <Input className="h-8 font-mono text-sm" aria-label={`Rule ${i + 1}: ports`} aria-invalid={!!errs[i] && errs[i].startsWith("Ports") || undefined}
                            value={k === "icmp" ? "-" : r.ports ?? ""} disabled={busy || k === "icmp" || !!fixed[k]} placeholder="8000-8100"
                            onChange={(e) => set(i, { ...r, ports: e.target.value })} />
                        </Td>
                        <Td>
                          <Input className="h-8 font-mono text-sm" aria-label={`Rule ${i + 1}: from`} aria-invalid={!!errs[i] && errs[i].startsWith("From") || undefined}
                            value={r.from ?? ""} disabled={busy} placeholder="Anywhere" spellCheck={false} autoComplete="off"
                            onChange={(e) => set(i, { ...r, from: e.target.value })} />
                        </Td>
                        <Td>
                          <Input className="h-8" aria-label={`Rule ${i + 1}: note`} value={r.note ?? ""} disabled={busy} maxLength={100} placeholder="What it is for"
                            onChange={(e) => set(i, { ...r, note: e.target.value })} />
                        </Td>
                        <Td className="text-right">
                          <Button variant="ghost" size="icon-sm" aria-label={`Remove rule ${i + 1}`} disabled={busy} onClick={() => setRules(rules.filter((_, j) => j !== i))}><X /></Button>
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            )}
            {errs.some(Boolean) && <Notice tone="bad">{errs.map((e, i) => (e ? `Rule ${i + 1}: ${e}` : "")).filter(Boolean).join(". ")}</Notice>}
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" disabled={busy || rules.length >= fw.max} onClick={() => add({ proto: "tcp", ports: "" })}><Plus />Add rule</Button>
              {(["ssh", "http", "https", "icmp"] as RuleKind[]).filter((k) => !has(k)).map((k) => (
                <Button key={k} size="sm" variant="ghost" disabled={busy || rules.length >= fw.max}
                  onClick={() => add(withKind({ proto: "tcp", ports: "" }, k))}><Plus />{kinds.find((x) => x.value === k)!.label.split(" (")[0]}</Button>
              ))}
            </div>
            <p className="text-xs text-fg-3">"From" empty means anywhere. To allow only your office or home, give its address, or a range such as 203.0.113.0/24. Up to {fw.max} rules.</p>
          </>
        )}
        <div className="flex justify-end gap-2">
          {dirty && <Button variant="ghost" disabled={busy} onClick={() => { setOn(fw.on); setRules(fw.rules); }}>Discard</Button>}
          <Button disabled={busy || gone || !dirty || (on && errs.some(Boolean))} onClick={save}>{busy ? "Saving…" : "Save firewall"}</Button>
        </div>
      </CardBody>
    </Card>
  );
}

// ProtectionCard: delete protection.
export function ProtectionCard({ v, onChanged }: { v: VPS; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const set = async (on: boolean) => {
    setBusy(true);
    try {
      await api<VPS>(vpsPath(v.name, "/protection"), { method: "PUT", body: { on } });
      toast.success(on ? `${v.name} can't be deleted until you turn this off` : `${v.name} can be deleted again`);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <CardHeader title="Delete protection" description="For a VPS you can't lose: nobody can delete it, even by mistake, until this is turned off." />
      <CardBody className="p-5 pt-3">
        <label className="flex items-start gap-3 text-sm">
          <Switch aria-label="Delete protection" className="mt-0.5" checked={v.delete_protection} disabled={busy || v.status === "deleting"} onCheckedChange={set} />
          <span className="flex flex-col gap-1">
            <span className="font-medium">{v.delete_protection ? "On: it can't be deleted" : "Off"}</span>
            <span className="text-fg-3">Stopping, rebooting and moving it still work.</span>
          </span>
        </label>
      </CardBody>
    </Card>
  );
}

// MoveAddress: its public address goes to another of its owner's VPSs, as a
// cloud's fixed (elastic) address does.
export function MoveAddress({ v, onChanged }: { v: VPS; onChanged: () => void }) {
  const confirm = useConfirm();
  const [others, setOthers] = useState<VPS[] | null>(null);
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    api<VPS[]>("/api/v1/vps").then((list) => {
      if (!live) return;
      const ok = list.filter((x) => x.name !== v.name && !x.public_ip && x.status !== "deleting" && x.status !== "lost");
      setOthers(ok);
      setTo((t) => t || ok[0]?.name || "");
    }, () => live && setOthers([]));
    return () => { live = false; };
  }, [v.name]);
  if (!v.public_ip || !others) return null;
  if (others.length === 0) return <p className="text-sm text-fg-3">To move this address to another VPS, make one first: an address moves only to a VPS of yours without one.</p>;
  const move = async () => {
    const ok = await confirm({
      title: `Move ${v.public_ip} to ${to}?`,
      description: `It stops reaching ${v.name} at once and reaches ${to} within a minute. ${to}'s own firewall decides what gets in from then on, and its internet traffic goes through Meshly.`,
      confirmLabel: `Move to ${to}`,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api<VPS>(vpsPath(v.name, "/public-ip/move"), { method: "POST", body: { to } });
      toast.success(`${v.public_ip} now belongs to ${to}`);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <span className="text-sm font-medium">Move it to another VPS</span>
      <span className="text-sm text-fg-3">For a new server taking over: the address, and whatever points at it, stays the same.</span>
      <div className="flex flex-wrap items-center gap-2">
        <Select size="sm" className="w-48" label="Move it to" value={to} onChange={setTo} options={others.map((x) => ({ value: x.name, label: x.name }))} disabled={busy} />
        <Button size="sm" variant="secondary" disabled={busy || !to} onClick={move}><ArrowRightLeft />{busy ? "Moving…" : "Move address"}</Button>
      </div>
    </div>
  );
}
