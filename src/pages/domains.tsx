import { Check, Globe, Plus, RefreshCw, Trash2 } from "lucide-react";
import { FormEvent, ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiError, appDomainCalls, Domain, DomainCalls } from "../api";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { useConfirm } from "../components/ui/confirm";
import { InlineCopy } from "../components/ui/copy";
import { EmptyState, Notice, Skeleton } from "../components/ui/feedback";
import { Field, Input } from "../components/ui/input";
import { StatusBadge } from "../components/ui/status";
import { ago, day, when } from "../format";
import { usePoll } from "../lib/poll";
import { cn } from "../lib/utils";
import { useSession } from "../session";

// Custom domains (internal/cp/domains.go): an app's owner adds a name such as
// shop.example.com, proves it is theirs with a TXT record and points it here.
// Once verified, the name serves the app over HTTPS with its own certificate.
// Each name has one owner: the first account to verify it. A shared VPS port
// can have them too (vpsdomains.go): what = "port".

type Served = "app" | "port";

const statusLabel: Record<Domain["status"], string> = {
  pending: "Waiting for DNS",
  verified: "Connected",
  taken: "In use by another account",
};

const removeText = (what: Served): Record<Domain["status"], string> => ({
  pending: "Its DNS records are no longer checked. You can delete them at your DNS provider.",
  verified: `It stops serving this ${what} at once. If you add it again later, it gets a new TXT value to set.`,
  taken: "Your claim is dropped. The domain stays with the account that connected it.",
});

// What the API answers to every domain call when the server has no domain target.
const isOff = (message: string) => message.includes("custom domains are off");

// People often paste a whole address: keep only its host.
const hostOf = (s: string) => s.trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/[/?#].*$/, "");

// The server sends addresses only for a root domain (it knows the public
// suffixes, so example.com.pk counts too). Without them, a name of two labels
// is surely a root whose lookup failed, and gets a hint instead.
const looksRoot = (host: string) => host.split(".").length === 2;
const ipType = (ip: string) => (ip.includes(":") ? "AAAA" : "A");

// Domains: the app's custom domains. Services only: a job has no address to serve.
export function Domains({ name }: { name: string }) {
  return <DomainList calls={appDomainCalls(name)} what="app" />;
}

// DomainList: custom domains, the records each one still needs, and a form to
// add another.
export function DomainList({ calls, what, title = "Custom domains" }: { calls: DomainCalls; what: Served; title?: string }) {
  const { me } = useSession();
  // Whether this server serves custom domains over HTTPS (an older one doesn't say).
  const https = me?.domains?.https ?? true;
  // Every 10 seconds while a claim waits for DNS, so a found record shows up
  // soon; otherwise every minute, for new certificates and lapsed records.
  const [waiting, setWaiting] = useState(false);
  const list = usePoll(() => calls.list(), waiting ? 10000 : 60000, [calls.key]);
  const domains = list.data ?? [];
  const pending = domains.some((x) => x.status === "pending");
  useEffect(() => setWaiting(pending), [pending]);
  const [host, setHost] = useState("");
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState("");
  const add = async (e: FormEvent) => {
    e.preventDefault();
    const h = hostOf(host);
    if (!h) return setErr("Enter a domain, such as shop.example.com.");
    setErr("");
    setAdding(true);
    try {
      const x = await calls.add(h);
      setHost("");
      if (x.status === "verified") toast.success(`${x.host} is connected`, { description: "Its TXT record was already in place." });
      else toast.success(`${x.host} was added`, { description: "Now create its DNS records." });
      list.reload();
    } catch (e) {
      const message = (e as Error).message;
      // Turned off since the list loaded: the reload shows that instead of the form.
      if (isOff(message)) list.reload();
      else setErr(message);
    }
    setAdding(false);
  };
  return (
    <Card>
      <CardHeader
        title={title}
        description={`Serve this ${what} at a domain you own, over HTTPS. A TXT record proves the domain is yours, and a CNAME or A record sends its visitors here.`}
      />
      {list.loading ? (
        <CardBody className="flex flex-col gap-3" aria-busy="true">
          <Skeleton className="h-9 w-full max-w-md" />
          <Skeleton className="h-20 w-full rounded-lg" />
        </CardBody>
      ) : isOff(list.error) ? (
        <CardBody>
          <Notice title="Custom domains are off on this server">
            {me?.user.is_admin && (
              <>Turn them on with the control plane's <code className="font-mono text-[12.5px]">-domains-target</code> flag (or DOMAINS_TARGET): the name people point their domains at.</>
            )}
          </Notice>
        </CardBody>
      ) : !list.data ? (
        <CardBody>
          <Notice tone="bad" title="Could not load the domains" onRetry={list.reload}>{list.error}</Notice>
        </CardBody>
      ) : (
        <>
          <CardBody className="flex flex-col gap-4">
            {!https && (
              <Notice title="Custom domains don't serve visitors here yet">
                You can add and verify a domain now. It starts serving, with its own certificate, once HTTPS for custom domains is switched on here.
                {me?.user.is_admin && (
                  <> Switch it on with the control plane's <code className="font-mono text-[12.5px]">-domains-https</code> flag{what === "app" && <> and <code className="font-mono text-[12.5px]">-piko-proxy</code></>}.</>
                )}
              </Notice>
            )}
            <form onSubmit={add} noValidate>
              <Field label="Domain" htmlFor="domain-host" error={err} hint={`A name you own, such as shop.example.com or example.com. Up to 10 for each ${what === "app" ? "app" : "VPS"}.`}>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input id="domain-host" value={host} onChange={(e) => setHost(e.target.value)} placeholder="shop.example.com" aria-invalid={!!err || undefined}
                    className="font-mono text-[13px] sm:max-w-sm" inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false} />
                  <Button type="submit" loading={adding}><Plus />Add domain</Button>
                </div>
              </Field>
            </form>
            {list.error && <Notice tone="warn" title="Could not refresh the domains" onRetry={list.reload}>{list.error}</Notice>}
          </CardBody>
          {domains.length ? (
            <ul aria-label="Custom domains" className="divide-y divide-border border-t border-border">
              {domains.map((x) => <DomainItem key={x.host} calls={calls} what={what} x={x} https={https} onChange={list.reload} />)}
            </ul>
          ) : (
            <EmptyState icon={<Globe />} title="No custom domains yet" description="Add one above to get the DNS records to create." className="border-t border-border py-10" />
          )}
        </>
      )}
    </Card>
  );
}

// DomainItem: one domain, its state, and what to do next.
function DomainItem({ calls, what, x, https, onChange }: { calls: DomainCalls; what: Served; x: Domain; https: boolean; onChange: () => void }) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState<"" | "check" | "remove">("");
  const check = async () => {
    setBusy("check");
    try {
      const y = await calls.check(x.host);
      if (y.status === "verified" && !y.error) toast.success(`${y.host} is connected`);
      else if (y.status === "verified") toast(`${y.host} is still connected`, { description: y.error });
      else if (y.status === "taken") toast.error(`${y.host} is in use by another account`);
      else toast(`${y.host} is not verified yet`, { description: y.error || "Its TXT record was not found." });
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) toast("It was checked a moment ago", { description: "Wait a few seconds, then check again." });
      else toast.error((e as Error).message);
    }
    setBusy("");
    onChange();
  };
  const remove = async () => {
    const ok = await confirm({ title: `Remove ${x.host}?`, description: removeText(what)[x.status], confirmLabel: "Remove domain", destructive: true });
    if (!ok) return;
    setBusy("remove");
    try {
      await calls.remove(x.host);
      toast.success(`${x.host} was removed`);
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy("");
    onChange();
  };
  return (
    <li className="flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {x.status === "verified" ? (
              <span className="flex min-w-0 items-center gap-0.5">
                <a href={x.url} target="_blank" rel="noreferrer" className="link font-mono text-[13px] font-medium [overflow-wrap:anywhere]">{x.host}</a>
                <InlineCopy text={x.url} label="Copy address" />
              </span>
            ) : (
              <span className="font-mono text-[13px] font-medium text-fg [overflow-wrap:anywhere]">{x.host}</span>
            )}
            <StatusBadge s={x.status} label={statusLabel[x.status]} />
          </div>
          <p className="text-sm text-fg-3">
            {x.status === "verified" && x.verified_at > 0 && <><span title={when(x.verified_at)}>Connected since {day(x.verified_at)}</span> · </>}
            {x.checked_at ? <span title={when(x.checked_at)}>Last checked {ago(x.checked_at)}</span> : "Not checked yet"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="secondary" size="sm" loading={busy === "check"} disabled={!!busy} onClick={check}>
            <RefreshCw />Check now<span className="sr-only"> {x.host}</span>
          </Button>
          <Button variant="ghost" size="sm" loading={busy === "remove"} disabled={!!busy} onClick={remove}>
            <Trash2 />Remove<span className="sr-only"> {x.host}</span>
          </Button>
        </div>
      </div>
      {x.error && (
        <div className="flex flex-col gap-0.5 text-sm">
          <p className="text-bad-fg [overflow-wrap:anywhere]">{x.error}</p>
          {x.status === "verified" && <p className="text-fg-3">If the TXT record is gone, put it back: after three failed checks in a row, the domain stops serving.</p>}
        </div>
      )}
      {x.status === "taken" && <p className="text-sm text-fg-3">If the other account removes it, this claim goes back to waiting for DNS.</p>}
      {x.status === "verified" && <Certificate x={x} https={https} />}
      {x.status === "pending" && (
        <DnsRecords x={x} intro="Add these records at your domain's DNS provider. New records can take a few minutes to show up: use Check now, or wait for the next check." />
      )}
      {x.status === "verified" && !x.pointing && (
        <DnsRecords x={x} intro="This domain doesn't point at this server yet. Point it here with the records below, and keep the TXT record in place." />
      )}
      {x.status === "verified" && x.pointing && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-fg-2 hover:text-fg">DNS records</summary>
          <DnsRecords x={x} className="mt-3" intro="Keep the TXT record: if it is gone for three checks in a row, the domain stops serving." />
        </details>
      )}
    </li>
  );
}

// Certificate: a connected domain's HTTPS certificate. The server asks for one
// in the background once the domain points here, or at the first visit.
function Certificate({ x, https }: { x: Domain; https: boolean }) {
  const expired = x.cert_until > 0 && x.cert_until < Date.now();
  if (!https && x.cert_until === 0 && !x.cert_error)
    return <p className="text-sm text-fg-3">A certificate is issued once HTTPS for custom domains is switched on here.</p>;
  return (
    <div className="flex flex-col gap-0.5 text-sm">
      {x.cert_until > 0 ? (
        <p className={expired ? "text-bad-fg" : "text-fg-2"}>
          Certificate {expired ? "expired on" : "valid until"} <span title={when(x.cert_until)}>{day(x.cert_until)}</span>
        </p>
      ) : (
        !x.cert_error && (
          <p className="text-fg-3">
            {x.pointing ? "Certificate not issued yet. It is requested in the background, or at the first HTTPS visit." : "A certificate is issued once the domain points at this server."}
          </p>
        )
      )}
      {x.cert_error && <p className="text-bad-fg [overflow-wrap:anywhere]">Could not get a certificate: {x.cert_error}</p>}
    </div>
  );
}

interface DnsRecord {
  type: string;
  name: string;
  value: string;
}

// The records' columns side by side from sm up; on a phone each record stacks,
// with its labels shown.
const recordGrid = "sm:grid sm:grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)] sm:items-center sm:gap-x-4";

// DnsRecords: what to create at the domain's DNS provider, each name and value
// with a copy button. A root domain gets A records, since it can't have a CNAME.
function DnsRecords({ x, intro, className }: { x: Domain; intro: ReactNode; className?: string }) {
  const ips = x.addresses ?? [];
  const byAddress = ips.length > 0;
  const rows: DnsRecord[] = [
    { type: "TXT", name: x.txt_name, value: x.txt_value },
    ...(byAddress ? ips.map((ip) => ({ type: ipType(ip), name: x.host, value: ip })) : [{ type: "CNAME", name: x.host, value: x.cname }]),
  ];
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      <p className="text-sm text-fg-2">{intro}</p>
      <div role="group" aria-label={`DNS records for ${x.host}`} className="overflow-hidden rounded-lg border border-border">
        <div aria-hidden className={cn("hidden h-9 border-b border-border bg-surface-2/50 px-4 text-xs font-medium text-fg-3", recordGrid)}>
          <span>Type</span><span>Name</span><span>Value</span>
        </div>
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.type + r.value} className={cn("flex flex-col gap-1.5 px-4 py-3", recordGrid)}>
              <span className="font-mono text-[12px] text-fg-2"><span className="sr-only">Type </span>{r.type}</span>
              <Part label="Name"><Copyable text={r.name} label={`Copy ${r.type} name`} /></Part>
              <Part label="Value"><Copyable text={r.value} label={`Copy ${r.type} value`} /></Part>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-1 text-xs text-fg-3">
        {byAddress && <p>A root domain can't have a CNAME, so it points at this server's addresses instead.</p>}
        {!byAddress && looksRoot(x.host) && (
          <p>Root domains often can't have a CNAME. If your DNS provider offers ALIAS records or CNAME flattening, use that.</p>
        )}
        <p>Some DNS providers add your domain to each name for you: there, leave it off the end.</p>
        {x.pointing && (
          <p className="flex items-center gap-1.5 text-ok-fg"><Check className="size-3.5" aria-hidden />The domain already points at this server.</p>
        )}
      </div>
    </div>
  );
}

// Part: a record's name or value. Its label shows on a phone, where the
// columns have no header; wider, the header names it and screen readers still
// hear the label.
function Part({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="w-10 shrink-0 text-xs text-fg-3 sm:sr-only">{label}</span>
      {children}
    </div>
  );
}

function Copyable({ text, label }: { text: string; label: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-0.5 align-middle">
      <code className="min-w-0 font-mono text-[12px] text-fg [overflow-wrap:anywhere]">{text}</code>
      <InlineCopy text={text} label={label} />
    </span>
  );
}
