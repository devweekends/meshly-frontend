import { KeyRound, Network, Plus, Search, Trash2 } from "lucide-react";
import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { AddressRecord, api, Gateway, Gateways, GatewayToken } from "../api";
import { StepList } from "../components/page";
import { Fold, SectionHeader } from "../components/section";
import { Button } from "../components/ui/button";
import { Card, CardBody } from "../components/ui/card";
import { useConfirm } from "../components/ui/confirm";
import { CopyField } from "../components/ui/copy";
import { Dialog } from "../components/ui/dialog";
import { EmptyState, Notice, Spinner, TableSkeleton } from "../components/ui/feedback";
import { Field, Input } from "../components/ui/input";
import { StatusBadge, Tag } from "../components/ui/status";
import { Cell2, Table, Td, Th, Tr } from "../components/ui/table";
import { ago, stamp, when } from "../format";
import { usePoll } from "../lib/poll";

// Gateways (decision 0044): servers Meshly rents near its providers. VPSs
// make tunnels to them for their private network, a fixed outgoing address
// and public addresses of their own. The platform admin adds one here, runs
// the install command on it, and adds the public addresses bought for it.

const egressText: Record<string, string> = {
  optin: "only VPSs whose owner chose it (or that have a public address)",
  community: "every community VPS, and organizations' VPSs whose owner chose it",
  all: "every VPS",
};

export function AdminGateways() {
  const list = usePoll(() => api<Gateways>("/api/v1/admin/gateways"), 5000);
  const [adding, setAdding] = useState(false);
  const [token, setToken] = useState<{ name: string; t: GatewayToken } | null>(null);
  const gws = list.data?.gateways ?? [];
  const add = <Button onClick={() => setAdding(true)}><Plus />Add a gateway</Button>;
  return (
    <>
      <SectionHeader
        description="Gateways are Meshly's own servers: VPSs reach their private network and the internet through them."
        actions={list.data && !gws.length ? undefined : add}
      />
      {list.error && <Notice tone="bad" title="Could not load the gateways" onRetry={list.reload}>{list.error}</Notice>}
      {list.loading ? (
        <Card><TableSkeleton rows={2} cols={5} /></Card>
      ) : !gws.length ? (
        <Card>
          <EmptyState icon={<Network />} title="No gateways yet"
            description="Rent a small Linux server near your providers (Ubuntu 24.04, with a fixed public address and UDP port 51820 open), add it here, and run the install command on it."
            action={add} />
        </Card>
      ) : (
        gws.map((g) => <GatewayCard key={g.id} g={g} egressIPs={gws.map((x) => x.egress_ip ?? "")} onChanged={list.reload} onToken={(t) => setToken({ name: g.name, t })} />)
      )}
      {list.data && gws.length > 0 && (
        <div className="flex flex-col">
          <Fold title="Who had an address"><AddressLookup gateways={gws} /></Fold>
          <Fold title="Whose traffic uses a gateway">
            <p className="max-w-3xl pb-2 text-sm text-fg-3">All internet traffic goes through a gateway for {egressText[list.data.egress] ?? list.data.egress} (VPS_EGRESS={list.data.egress} on the control plane).</p>
          </Fold>
        </div>
      )}
      <AddGateway open={adding} onClose={() => setAdding(false)} onAdded={(name, t) => { setAdding(false); setToken({ name, t }); list.reload(); }} />
      <Dialog
        open={!!token}
        onOpenChange={(o) => !o && setToken(null)}
        title={`Install ${token?.name ?? "the gateway"}`}
        description="On the gateway server, as a user who can sudo."
        footer={<Button variant="secondary" onClick={() => setToken(null)}>Done</Button>}
      >
        {token && <InstallSteps id={token.t.id} install={token.t.install} />}
      </Dialog>
    </>
  );
}

function InstallSteps({ id, install }: { id: string; install: string }) {
  const list = usePoll(() => api<Gateways>("/api/v1/admin/gateways"), 3000);
  const g = list.data?.gateways.find((x) => x.id === id);
  return (
    <StepList
      steps={[
        {
          title: "Open its ports",
          body: (
            <>
              <p>In the server provider's firewall (an AWS security group, a Hetzner firewall), from anywhere:</p>
              <ul className="list-disc pl-5">
                <li>UDP port 51820, for the tunnels.</li>
                <li>If it will give VPSs public addresses: all TCP, all UDP and all ICMP. Visits to those addresses can come on any port, and the provider's firewall sees them first.</li>
              </ul>
            </>
          ),
        },
        {
          title: "Run the install command",
          body: (
            <>
              <CopyField prompt text={install} label="Copy install command" />
              <p className="text-xs text-fg-3">The token is in the command: keep it to yourself. It is shown only now; "New token" makes another.</p>
            </>
          ),
        },
        {
          title: g?.online ? "It is online" : "Wait for it to check in",
          done: !!g?.online,
          body: g?.online
            ? <div className="flex items-center gap-2"><StatusBadge s="online" label="Online" /><span>VPSs can connect to it now.</span></div>
            : <span className="flex items-center gap-2 text-fg-3"><Spinner />Waiting for the gateway…</span>,
        },
      ]}
    />
  );
}

function AddGateway({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: (name: string, t: GatewayToken) => void }) {
  const [name, setName] = useState("");
  const [region, setRegion] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [egress, setEgress] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const t = await api<GatewayToken>("/api/v1/admin/gateways", { method: "POST", body: { name: name.trim(), region: region.trim(), endpoint: endpoint.trim(), egress_ip: egress.trim() } });
      onAdded(name.trim(), t);
      setName(""); setRegion(""); setEndpoint(""); setEgress("");
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Add a gateway"
      description="A Linux server you rented for Meshly, with nothing else on it: the gateway keeps its own firewall.">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Name" htmlFor="gw-name"><Input id="gw-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="dubai-1" autoComplete="off" /></Field>
        <Field label="Where it is" htmlFor="gw-region" hint="Optional, shown to VPS owners.">
          <Input id="gw-region" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Dubai" autoComplete="off" />
        </Field>
        <Field label="Its address" htmlFor="gw-endpoint" hint="Its fixed public IP, or a name that points at it (DNS only: no proxy). Port 51820 unless you add another.">
          <Input id="gw-endpoint" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} placeholder="203.0.113.10 or gw1.example.com" autoComplete="off" spellCheck={false} />
        </Field>
        <Field label="Address VPS traffic leaves from" htmlFor="gw-egress" hint="Usually its own public IP: filled in for you when its address is an IP. Needed when its address is a name.">
          <Input id="gw-egress" value={egress} onChange={(e) => setEgress(e.target.value)} placeholder="203.0.113.10" autoComplete="off" spellCheck={false} />
        </Field>
        {err && <Notice tone="bad">{err}</Notice>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}><KeyRound />Add and get its install command</Button>
        </div>
      </form>
    </Dialog>
  );
}

function GatewayCard({ g, egressIPs, onChanged, onToken }: { g: Gateway; egressIPs: string[]; onChanged: () => void; onToken: (t: GatewayToken) => void }) {
  const confirm = useConfirm();
  const [ip, setIP] = useState("");
  const [local, setLocal] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const call = async (what: string, path: string, method: string, body?: unknown) => {
    setBusy(what);
    try {
      return await api<unknown>(path, { method, body });
    } finally {
      setBusy("");
    }
  };
  const newToken = async () => {
    const ok = await confirm({ title: `A new token for ${g.name}?`, description: "Its old token stops working: the gateway goes offline until it is installed again with the new one. VPSs keep their tunnels meanwhile.", confirmLabel: "Make a new token" });
    if (!ok) return;
    try {
      onToken((await call("token", `/api/v1/admin/gateways/${g.id}/token`, "POST")) as GatewayToken);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const remove = async () => {
    const ok = await confirm({
      title: `Remove ${g.name}?`,
      description: "Its VPSs move to another gateway when there is one (their private addresses stay), and the public addresses it holds are taken back from them. Switch the server off afterwards.",
      confirmLabel: "Remove gateway",
      destructive: true,
    });
    if (!ok) return;
    try {
      await call("remove", `/api/v1/admin/gateways/${g.id}`, "DELETE");
      toast.success(`${g.name} was removed`);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const addIP = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    try {
      await call("ip", `/api/v1/admin/gateways/${g.id}/ips`, "POST", { ip: ip.trim(), local_ip: local.trim() });
      toast.success(`${ip.trim()} was added`);
      setIP(""); setLocal("");
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const removeIP = async (a: Gateway["ips"][number]) => {
    const ok = await confirm({
      title: `Remove ${a.ip}?`,
      description: a.vps ? `${a.vps} has it now: it stops reaching that VPS at once, whose traffic then leaves from the gateway's own address.` : "Nobody has it now.",
      confirmLabel: "Remove address",
      destructive: true,
    });
    if (!ok) return;
    try {
      await call("ip", `/api/v1/admin/gateways/${g.id}/ips/${encodeURIComponent(a.ip)}`, "DELETE");
      toast.success(`${a.ip} was removed`);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const status = !g.public_key ? <StatusBadge s="promised" label="Not installed yet" />
    : g.online ? <StatusBadge s="online" label="Online" />
    : <StatusBadge s="offline" label="Offline" />;
  const used = egressIPs.filter(Boolean);
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3 p-5 pb-0">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-medium">{g.name}</span>
            {g.region && <Tag>{g.region}</Tag>}
            {status}
            {g.online && !g.up_to_date && <StatusBadge s="starting" label="Applying a change" />}
          </div>
          <span className="text-sm text-fg-3" title={g.egress_ip ? `Traffic leaves from ${g.egress_ip}` : undefined}>
            <span className="font-mono text-xs">{g.endpoint}</span>{g.last_seen && !g.online ? `, last seen ${ago(g.last_seen)}` : ""}
          </span>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" disabled={!!busy} onClick={newToken}><KeyRound />New token</Button>
          <Button variant="ghost" size="icon-sm" aria-label={`Remove ${g.name}`} disabled={!!busy} onClick={remove}><Trash2 /></Button>
        </div>
      </div>
      <CardBody className="flex flex-col gap-4 p-5">
        {g.error && <Notice tone="warn" title="It reports a problem">{g.error}</Notice>}
        <div className="grid gap-3 sm:grid-cols-3">
          <Cell2 top={`${g.vps} VPS${g.vps === 1 ? "" : "s"}`} sub={`${g.connected} connected now`} />
          <Cell2 top={`${g.networks} private network${g.networks === 1 ? "" : "s"}`} sub="one per owner" />
          <Cell2 top={`${g.ips.filter((a) => !a.vps).length} of ${g.ips.length} free`} sub="public addresses" />
        </div>
        {g.ips.length > 0 && (
          <Table>
            <thead><tr><Th>Public address</Th><Th>Given to</Th><Th>On the gateway</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {g.ips.map((a) => (
                <Tr key={a.ip}>
                  <Td><Cell2 top={<span className="font-mono">{a.ip}</span>} sub={a.local_ip ? `there as ${a.local_ip}` : undefined} /></Td>
                  <Td>{a.vps ? <Cell2 top={a.vps} sub={a.owner} /> : <span className="text-fg-3">free</span>}</Td>
                  <Td>{a.on_interface ? <StatusBadge s="online" label="In place" /> : <StatusBadge s="waiting" label={g.online ? "Not yet" : "Waiting for it"} />}</Td>
                  <Td className="text-right">
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${a.ip}`} disabled={!!busy} onClick={() => removeIP(a)}><Trash2 /></Button>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <Fold title="Add a public address" className="-mb-2 border-t border-border pt-2">
        <form onSubmit={addIP} noValidate className="flex flex-col gap-3 pb-3">
          <p className="text-xs text-fg-3">On AWS: each Elastic IP needs a private IP of its own on the server's network interface. A t3.micro has room for one, a t3.medium 5, a t3.large 11. A region starts with 5 Elastic IPs; ask for more in Service Quotas.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Public address" htmlFor={`ip-${g.id}`}>
              <Input id={`ip-${g.id}`} value={ip} onChange={(e) => setIP(e.target.value)} placeholder="203.0.113.20" autoComplete="off" spellCheck={false} />
            </Field>
            <Field label="Its address on the server" htmlFor={`local-${g.id}`} hint="Only where the provider translates it, as AWS does: the private address it points to. Empty otherwise.">
              <Input id={`local-${g.id}`} value={local} onChange={(e) => setLocal(e.target.value)} placeholder="172.31.5.20" autoComplete="off" spellCheck={false} />
            </Field>
          </div>
          {err && <Notice tone="bad">{err}</Notice>}
          <div className="flex justify-end"><Button type="submit" variant="secondary" disabled={!!busy || !ip.trim() || used.includes(ip.trim())}><Plus />Add address</Button></div>
        </form>
        </Fold>
      </CardBody>
    </Card>
  );
}

// AddressLookup answers an abuse report: who had an address at a time. A
// gateway's own address is shared by every VPS sending its traffic through
// it, so its connection log says which private address it was.
function AddressLookup({ gateways }: { gateways: Gateway[] }) {
  const [ip, setIP] = useState("");
  const [at, setAt] = useState("");
  const [rows, setRows] = useState<AddressRecord[] | null>(null);
  const [asked, setAsked] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const look = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const ms = at ? new Date(at).getTime() : 0;
      const r = await api<{ history: AddressRecord[] }>(`/api/v1/admin/addresses?ip=${encodeURIComponent(ip.trim())}${ms ? `&at=${ms}` : ""}`);
      setRows(r.history);
      setAsked(ip.trim());
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  const shared = gateways.find((g) => g.egress_ip && g.egress_ip === asked);
  return (
    <Card className="max-w-4xl">
      <CardBody className="flex flex-col gap-4 p-5">
        <p className="text-sm text-fg-3">For an abuse report: a public address, or a private one from a gateway's connection log, at a time or ever.</p>
        <form onSubmit={look} noValidate className="flex flex-wrap items-end gap-3">
          <Field label="Address" htmlFor="look-ip"><Input id="look-ip" value={ip} onChange={(e) => setIP(e.target.value)} placeholder="203.0.113.20 or 100.64.4.5" className="w-56" autoComplete="off" spellCheck={false} /></Field>
          <Field label="At (your time, optional)" htmlFor="look-at"><Input id="look-at" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} className="w-56" /></Field>
          <Button type="submit" variant="secondary" loading={busy} disabled={!ip.trim()}><Search />Look up</Button>
        </form>
        {err && <Notice tone="bad">{err}</Notice>}
        {shared && (
          <Notice tone="info" title={`That is ${shared.name}'s own address`}>
            Every VPS sending its internet through it shares it. On {shared.name}, its connection log says which private address made a connection, as SRC=100.64.x.y:
            <CopyField className="mt-2" prompt text={`sudo journalctl -k -g 'meshly-out' --since '${at ? at.replace("T", " ") : "YYYY-MM-DD HH:MM"}' --until '+10min'`} label="Copy log command" />
            Then look that private address up here. The log keeps 90 days.
          </Notice>
        )}
        {rows && !shared && (rows.length === 0 ? (
          <p className="text-sm text-fg-3">No VPS had {asked}{at ? " then" : ""}.</p>
        ) : (
          <Table>
            <thead><tr><Th>VPS</Th><Th>Owner</Th><Th>Kind</Th><Th>From</Th><Th>Until</Th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <Tr key={i}>
                  <Td className="font-medium">{r.vps}</Td>
                  <Td className="text-fg-2">{r.owner || "-"}</Td>
                  <Td>{r.kind === "public" ? "public address" : "private address"}</Td>
                  <Td className="whitespace-nowrap text-fg-2" title={when(r.start)}>{stamp(r.start)}</Td>
                  <Td className="whitespace-nowrap text-fg-2">{r.end ? <span title={when(r.end)}>{stamp(r.end)}</span> : "still theirs"}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ))}
      </CardBody>
    </Card>
  );
}
