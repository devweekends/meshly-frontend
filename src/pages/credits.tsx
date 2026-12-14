import { ArrowDownRight, ArrowUpRight, Coins } from "lucide-react";
import type { ReactNode } from "react";
import { api, Credits, LedgerEntry } from "../api";
import { PageHeader } from "../components/page";
import { Card, CardHeader } from "../components/ui/card";
import { EmptyState, Notice, Skeleton, TableSkeleton } from "../components/ui/feedback";
import { Table, Td, Th, Tr } from "../components/ui/table";
import { credits, signed, stamp, when } from "../format";
import { runway } from "../lib/credits";
import { usePoll } from "../lib/poll";
import { cn } from "../lib/utils";
import { useSession } from "../session";

export function CreditsPage() {
  const r = usePoll(() => api<{ credits: Credits; ledger: LedgerEntry[]; rates: { per_unit_minute: number; standby_per_unit_minute: number } }>("/api/v1/credits"), 10000);
  const d = r.data;
  const { me } = useSession();
  const run = runway(d?.credits);
  // "A small app costs 60 credits an hour, a medium 120, a large 240": the sizes' own prices.
  const prices = Object.entries(me?.sizes ?? {}).sort((a, b) => a[1].units - b[1].units)
    .map(([k, z], i) => `${i ? "" : "A "}${k}${i ? " " : " app costs "}${(d?.rates.per_unit_minute ?? 1) * 60 * z.units}${i ? "" : " credits an hour"}`);
  const rate = (n: number) => (n > 0 ? `${credits(n)} an hour now` : "nothing right now");
  return (
    <>
      <PageHeader
        title="Credits"
        description={d
          ? `Your apps spend credits while they run, and machines you share earn them, every minute. ${prices.join(", a ")}; a warm standby adds a quarter. The machine's owner earns what the app spends.`
          : "What your machines earned and your apps spent."}
      />
      {r.error && <Notice tone="bad" title="Could not load your credits" onRetry={r.reload}>{r.error}</Notice>}
      <Card className="grid overflow-hidden sm:grid-cols-[1.4fr_1fr_1fr]">
        <div className="flex flex-col gap-2 p-6">
          <span className="text-sm text-fg-3">Balance</span>
          {d ? <span className={cn("font-display text-4xl font-semibold tracking-[-0.045em]", run.low && "text-warn-fg")}>{credits(d.credits.balance)}</span> : <Skeleton className="h-10 w-32" />}
          <span className="text-sm text-fg-3">
            {!d ? "credits"
              : run.out ? "credits · used up"
              : run.left ? `credits · about ${run.left} left at this rate`
              : run.spend > 0 ? "credits · your machines earn more than your apps spend"
              : "credits · no app is spending them now"}
          </span>
        </div>
        <Flow label="Earned by your machines" value={d?.credits.earned} sub={d && rate(run.earn)} icon={<ArrowDownRight className="text-ok-fg" />} />
        <Flow label="Spent on your apps" value={d?.credits.spent} sub={d && rate(run.spend)} icon={<ArrowUpRight className="text-fg-3" />} />
      </Card>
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
                    <Td>{e.reason}</Td>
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

function Flow({ label, value, sub, icon }: { label: string; value?: number; sub?: ReactNode; icon: ReactNode }) {
  return (
    <div className="flex flex-col justify-end gap-2 border-t border-border p-6 sm:border-l sm:border-t-0">
      <span className="flex items-center gap-1.5 text-sm text-fg-3 [&_svg]:size-4">{icon}{label}</span>
      {value == null ? <Skeleton className="h-7 w-20" /> : <span className="font-display text-2xl font-semibold tracking-[-0.035em]">{credits(value)}</span>}
      {sub && <span className="text-sm text-fg-3">{sub}</span>}
    </div>
  );
}
