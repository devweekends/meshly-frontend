import { ArrowDownRight, ArrowUpRight, Coins, Landmark } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { api, Credits, LedgerEntry, Pack, Payment, Payments } from "../api";
import { PageHeader } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { Segmented } from "../components/ui/choice";
import { CopyField } from "../components/ui/copy";
import { Figure, Unit } from "../components/dots";
import { EmptyState, Notice, Skeleton, Spinner, TableSkeleton } from "../components/ui/feedback";
import { Field, Input } from "../components/ui/input";
import { StatusBadge, Tag } from "../components/ui/status";
import { Table, Td, Th, Tr } from "../components/ui/table";
import { credits, signed, stamp, when } from "../format";
import { runway } from "../lib/credits";
import { usePoll } from "../lib/poll";
import { UNIT_HOUR } from "../lib/prices";
import { cn } from "../lib/utils";
import { useSession } from "../session";

export function CreditsPage() {
  const r = usePoll(() => api<{ credits: Credits; ledger: LedgerEntry[]; rates: Rates }>("/api/v1/credits"), 10000);
  const d = r.data;
  const { me, refresh } = useSession();
  const run = runway(d?.credits);
  // "A small app costs 9 credits an hour, a medium 18, a large 36": the sizes' own prices.
  const prices = Object.entries(me?.sizes ?? {}).sort((a, b) => a[1].units - b[1].units)
    .map(([k, z], i) => `${i ? "" : "A "}${k}${i ? " " : " app costs "}${credits(unitHour(d?.rates) * z.units)}${i ? "" : " credits an hour"}`);
  const rate = (n: number) => (n > 0 ? `${credits(n)} an hour now` : "nothing right now");
  const b = me?.billing ?? {};
  return (
    <>
      <PageHeader
        title="Credits"
        description={d
          ? `Your apps, VPSs and sandboxes spend credits while they run, and machines you share earn them, every minute. ${prices.join(", a ")}; a warm standby adds a quarter.${d.rates.vps_per_unit_hour ? ` A VPS costs less: ${credits(d.rates.vps_per_unit_hour)} an hour for each 256 MB or quarter core.` : ""} The machine's owner earns what you spend.${keeping(d.rates)}`
          : "What your machines earned and your apps spent."}
      />
      {r.error && <Notice tone="bad" title="Could not load your credits" onRetry={r.reload}>{r.error}</Notice>}
      {b.held_at ? (
        <Notice tone="bad" title="Your apps are paused and your VPSs are off">
          Your credits ran out on {stamp(b.out_since)}. Nothing was deleted: add credits and they start again by themselves within a minute.
        </Notice>
      ) : b.out_since ? (
        <Notice tone="warn" title="Your credits have run out">
          Sandboxes have ended and nothing new can start.
          {b.hold_at && b.hold_at > Date.now() ? ` Your apps pause and your VPSs power off on ${stamp(b.hold_at)} unless you add credits first.` : ""}
        </Notice>
      ) : null}
      <Card className="grid overflow-hidden sm:grid-cols-[1.4fr_1fr_1fr]">
        <div className="flex flex-col gap-2 p-6">
          <span className="text-sm text-fg-3">Balance</span>
          {d ? <Figure className={cn("text-[52px] leading-[48px]", run.low && "text-warn-fg")}>{credits(d.credits.balance)}</Figure> : <Skeleton className="h-10 w-32" />}
          <span className="text-sm text-fg-3">
            <Unit>credits</Unit>{!d ? ""
              : run.out ? " · used up"
              : run.left ? ` · about ${run.left} left at this rate`
              : run.spend > 0 ? " · your machines earn more than your apps spend"
              : " · no app is spending them now"}
          </span>
        </div>
        <Flow label="Earned by your machines" value={d?.credits.earned} sub={d && rate(run.earn)} icon={<ArrowDownRight className="text-ok-fg" />} />
        <Flow label="Spent on your apps" value={d?.credits.spent} sub={d && rate(run.spend)} icon={<ArrowUpRight className="text-fg-3" />} />
      </Card>
      <BuyCredits onPaid={() => { r.reload(); refresh(); }} />
      <Card>
        <CardHeader title="History" description="Every credit in and out, newest first." />
        <div className="mt-4">
          {r.loading ? (
            <TableSkeleton rows={4} cols={3} />
          ) : d && !d.ledger.length ? (
            <EmptyState icon={<Coins />} title="No credits moved yet" description="Credits move every minute an app runs: yours on others' machines, or others' on yours." />
          ) : (
            <Table>
              <thead><tr><Th>When</Th><Th>What</Th><Th num>Credits</Th></tr></thead>
              <tbody>
                {(d?.ledger ?? []).map((e, i) => (
                  <Tr key={i}>
                    <Td className="whitespace-nowrap text-fg-3" title={when(e.at)}>{stamp(e.at)}</Td>
                    <Td><span className="flex flex-wrap items-center gap-2">{e.reason}{e.kind && kindLabel[e.kind] && <Tag>{kindLabel[e.kind]}</Tag>}</span></Td>
                    <Td num className={cn("font-medium", e.delta > 0 ? "text-ok-fg" : "text-fg")}>{signed(e.delta)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>
      </Card>
    </>
  );
}

interface Rates {
  per_unit_minute: number;
  // An older server gives only the price of a minute.
  per_unit_hour?: number;
  vps_per_unit_hour?: number;
  // What keeping things costs, credits an hour (decision 0052); an older server leaves them out.
  disk_gb_hour?: number;
  snapshot_gb_hour?: number;
  public_ip_hour?: number;
}

const unitHour = (r?: Rates) => r?.per_unit_hour ?? (r ? r.per_unit_minute * 60 : UNIT_HOUR);

// keeping: what keeping things costs, as a sentence, or nothing when it is free.
function keeping(r: Rates) {
  const parts = [
    r.disk_gb_hour ? `a VPS's disk ${credits(r.disk_gb_hour)} an hour per GB, on or off` : "",
    r.snapshot_gb_hour ? `a snapshot ${credits(r.snapshot_gb_hour)} an hour per GB it holds` : "",
    r.public_ip_hour ? `a public address ${credits(r.public_ip_hour)} an hour` : "",
  ].filter(Boolean);
  return parts.length ? ` Keeping things costs too: ${parts.join(", ")}.` : "";
}

// kindLabel: what moved a ledger row, for the rows people ask about (usage and
// earnings say so in their own words).
const kindLabel: Partial<Record<NonNullable<LedgerEntry["kind"]>, string>> = {
  storage: "Storage", welcome: "Welcome", purchase: "Bought", refund: "Refund", grant: "From Meshly",
};

// methodName: a way to pay, as people say it.
export const methodName = (m: string) => (m === "bank" ? "Bank transfer" : m === "polar" ? "Card" : m.charAt(0).toUpperCase() + m.slice(1));

// BuyCredits: the packs on sale and the ways to pay that are set up
// (decision 0052). A bank transfer shows the account, the amount and the
// reference to write on it, then waits for an admin to see the money in. A
// card is paid on Polar's page, which sends the buyer back here (?paid=ID):
// the credits come once Polar tells the server, usually seconds later.
function BuyCredits({ onPaid }: { onPaid: () => void }) {
  const [params, setParams] = useSearchParams();
  const [back] = useState(() => params.get("paid"));
  const [confirming, setConfirming] = useState(!!back);
  const since = useRef(Date.now());
  const r = usePoll(() => api<Payments>("/api/v1/payments"), confirming ? 3000 : 15000);
  const d = r.data;
  const [method, setMethod] = useState("");
  const [busy, setBusy] = useState("");
  const returned = back ? d?.payments.find((p) => p.id === back) : undefined;
  const loaded = !!d;
  const state = returned?.state;
  useEffect(() => {
    if (!back || !loaded || state === "waiting") return;
    setConfirming(false);
    setParams((q) => { q.delete("paid"); return q; }, { replace: true });
    if (state === "paid") onPaid();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [back, loaded, state]);
  // The browser's Back button can bring this page back as it was left, with a pack still busy.
  useEffect(() => {
    const shown = (e: PageTransitionEvent) => e.persisted && setBusy("");
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, []);
  if (!d) return r.loading ? <Card><Skeleton className="h-24 w-full" /></Card> : null;
  const how = method || d.methods[0] || "";
  const waiting = d.payments.filter((p) => p.state === "waiting" && p.method === "bank");
  // A card page someone opened and left is not worth a line.
  const listed = d.payments.filter((p) => p.method === "bank" || p.state === "paid" || p.state === "refunded");
  const buy = async (p: Pack) => {
    setBusy(p.id);
    try {
      const out = await api<{ payment: Payment; checkout_url?: string }>("/api/v1/payments", { method: "POST", body: { pack: p.id, method: how } });
      if (out.checkout_url) {
        window.location.href = out.checkout_url;
        return;
      }
      r.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy("");
  };
  return (
    <>
      {returned?.state === "waiting" && (
        <Notice title={<span className="inline-flex items-center gap-2">Confirming your payment<Spinner /></span>}>
          {Date.now() - since.current < 60000
            ? `Your ${credits(returned.credits)} credits arrive as soon as the payment is confirmed, usually within a few seconds.`
            : "This is taking longer than usual. You can leave this page: if you paid, your credits arrive by themselves and we email you a receipt. If you didn't, nothing was charged."}
        </Notice>
      )}
      {returned?.state === "paid" && (
        <Notice tone="ok" title={`${credits(returned.credits)} credits added`}>Thanks for your payment. Your receipt {returned.receipt} is in your email.</Notice>
      )}
      {!d.packs.length || !d.methods.length ? (
        <Card>
          <CardHeader title="Add credits" description="Buying credits isn't set up on this server yet. Share a machine to earn them, or ask the platform's admin." className="pb-5" />
        </Card>
      ) : (
        <Card>
          <CardHeader title="Buy credits" description={how === "bank"
            ? `Credits pay for what you run, by the minute. Pick a pack; ${d.seller} adds the credits once your payment is in.`
            : "Credits pay for what you run, by the minute. Pick a pack and pay by card on the next page, run by Polar. It adds tax where your country has one."} />
          <CardBody className="flex flex-col gap-4 pt-4">
            {d.methods.length > 1 && (
              <Segmented label="How to pay" value={how} onChange={setMethod}
                options={d.methods.map((m) => [m, methodName(m)] as [string, ReactNode])} />
            )}
            <div className={cn("grid gap-3", d.packs.length % 4 ? "sm:grid-cols-3" : "grid-cols-2 lg:grid-cols-4")}>
              {d.packs.map((p) => (
                <button key={p.id} type="button" disabled={!!busy || (how === "bank" && waiting.length >= 3)} onClick={() => buy(p)}
                  className="press flex flex-col items-start gap-1 rounded-lg border border-border bg-surface p-4 text-left hover:border-border-strong disabled:opacity-60">
                  <Figure className="text-3xl">{credits(p.credits)}</Figure>
                  <span className="text-sm text-fg-3"><Unit>credits</Unit></span>
                  <span className="mt-2 flex items-center gap-2 text-base font-medium text-fg">{busy === p.id && <Spinner />}{p.label}</span>
                </button>
              ))}
            </div>
            {waiting.map((p) => <BankTransfer key={p.id} p={p} bank={d.bank} onChange={r.reload} />)}
          </CardBody>
        </Card>
      )}
      {listed.length > 0 && (
        <Card>
          <CardHeader title="Payments" description="What you bought, and receipts for what was paid." />
          <div className="mt-4">
            <Table>
              <thead><tr><Th>When</Th><Th num>Credits</Th><Th>Amount</Th><Th>How</Th><Th>State</Th><Th>Receipt</Th></tr></thead>
              <tbody>
                {listed.map((p) => (
                  <Tr key={p.id}>
                    <Td className="whitespace-nowrap text-fg-3" title={when(p.created)}>{stamp(p.created)}</Td>
                    <Td num>{credits(p.credits)}</Td>
                    <Td className="whitespace-nowrap">{p.amount}</Td>
                    <Td className="text-fg-2">{methodName(p.method)}</Td>
                    <Td><StatusBadge s={p.state} label={paymentStateName[p.state]} /></Td>
                    <Td className="font-mono text-xs text-fg-2">{p.receipt ?? ""}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        </Card>
      )}
    </>
  );
}

export const paymentStateName: Record<Payment["state"], string> = {
  waiting: "Waiting for payment", paid: "Paid", cancelled: "Cancelled", expired: "Expired", refunded: "Refunded",
};

// BankTransfer: how to pay one pack by bank transfer, Raast or a wallet, and
// telling us once it is sent.
function BankTransfer({ p, bank, onChange }: { p: Payment; bank: string[]; onChange: () => void }) {
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/api/v1/payments/${p.id}`, { method: "PUT", body: { their_ref: ref } });
      toast.success("Thanks: your credits are added as soon as the money is in");
      onChange();
    } catch (err) {
      toast.error((err as Error).message);
    }
    setBusy(false);
  };
  const cancel = async () => {
    try {
      await api(`/api/v1/payments/${p.id}`, { method: "DELETE" });
      onChange();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface-2/50 p-4">
      <div className="flex items-center gap-2 font-medium"><Landmark className="size-4 text-fg-3" aria-hidden />Send {p.amount} for {credits(p.credits)} credits</div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1 text-sm">
          <span className="text-fg-3">To this account</span>
          {bank.map((l, i) => <span key={i} className="text-fg">{l}</span>)}
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <span className="text-fg-3">Write this as the transfer's reference or message, so we can tell it's yours</span>
          <CopyField text={p.reference} label="Copy reference" />
        </div>
      </div>
      {p.claimed ? (
        <p className="text-sm text-fg-2">You told us you sent it {stamp(p.claimed)}{p.their_ref ? ` (${p.their_ref})` : ""}. Your credits are added as soon as the money is in, usually within a day.</p>
      ) : (
        <form onSubmit={send} className="flex flex-wrap items-end gap-2">
          <Field label="The transfer's id" htmlFor={`ref-${p.id}`} optional className="min-w-56 flex-1">
            <Input id={`ref-${p.id}`} value={ref} maxLength={100} onChange={(e) => setRef(e.target.value)} placeholder="From your bank's or wallet's receipt" />
          </Field>
          <Button type="submit" disabled={busy}>{busy && <Spinner />}I've sent it</Button>
          <Button type="button" variant="ghost" onClick={cancel}>Cancel</Button>
        </form>
      )}
    </div>
  );
}

function Flow({ label, value, sub, icon }: { label: string; value?: number; sub?: ReactNode; icon: ReactNode }) {
  return (
    <div className="flex flex-col justify-end gap-2 border-t border-border p-6 sm:border-l sm:border-t-0">
      <span className="flex items-center gap-1.5 text-sm text-fg-3 [&_svg]:size-4">{icon}{label}</span>
      {value == null ? <Skeleton className="h-7 w-20" /> : <Figure className="text-3xl">{credits(value)}</Figure>}
      {sub && <span className="text-sm text-fg-3">{sub}</span>}
    </div>
  );
}
