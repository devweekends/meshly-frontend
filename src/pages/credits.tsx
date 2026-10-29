import { ArrowDownRight, ArrowUpRight, Coins } from "lucide-react";
import type { ReactNode } from "react";
import { api, Credits, LedgerEntry } from "../api";
import { PageHeader } from "../components/page";
import { Card, CardHeader } from "../components/ui/card";
import { EmptyState, Notice, Skeleton, TableSkeleton } from "../components/ui/feedback";
import { Table, Td, Th, Tr } from "../components/ui/table";
import { credits, signed, stamp, when } from "../format";
import { usePoll } from "../lib/poll";
import { cn } from "../lib/utils";

export function CreditsPage() {
  const r = usePoll(() => api<{ credits: Credits; ledger: LedgerEntry[]; rates: { per_unit_minute: number; standby_per_unit_minute: number } }>("/api/v1/credits"), 10000);
  const d = r.data;
  return (
    <>
      <PageHeader
        title="Credits"
        description={d ? `A running app costs ${d.rates.per_unit_minute} credit a minute for every ¼ core or 256 MB it reserves, whichever needs more (a warm standby ${d.rates.standby_per_unit_minute}). The provider earns the same. Billed every minute.` : "What your machines earned and your apps spent."}
      />
      {r.error && <Notice tone="bad" title="Could not load your credits" onRetry={r.reload}>{r.error}</Notice>}
      <Card className="grid overflow-hidden sm:grid-cols-[1.4fr_1fr_1fr]">
        <div className="flex flex-col gap-2 p-6">
          <span className="text-sm text-fg-3">Balance</span>
          {d ? <span className="font-display text-4xl font-bold tracking-[-0.03em]">{credits(d.credits.balance)}</span> : <Skeleton className="h-10 w-32" />}
          <span className="text-sm text-fg-3">credits</span>
        </div>
        <Flow label="Earned by your machines" value={d?.credits.earned} icon={<ArrowDownRight className="text-ok-fg" />} />
        <Flow label="Spent on your apps" value={d?.credits.spent} icon={<ArrowUpRight className="text-fg-3" />} />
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

function Flow({ label, value, icon }: { label: string; value?: number; icon: ReactNode }) {
  return (
    <div className="flex flex-col justify-end gap-2 border-t border-border p-6 sm:border-l sm:border-t-0">
      <span className="flex items-center gap-1.5 text-sm text-fg-3 [&_svg]:size-4">{icon}{label}</span>
      {value == null ? <Skeleton className="h-7 w-20" /> : <span className="font-display text-2xl font-bold tracking-[-0.02em]">{credits(value)}</span>}
    </div>
  );
}
