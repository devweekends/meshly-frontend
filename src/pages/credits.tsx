import { api, Credits, LedgerEntry } from "../api";
import { credits, when } from "../format";
import { Empty, PageHead, Stat, usePoll } from "../ui";

export function CreditsPage() {
  const r = usePoll(() => api<{ credits: Credits; ledger: LedgerEntry[]; rates: { per_unit_minute: number; standby_per_unit_minute: number } }>("/api/v1/credits"), 10000);
  const d = r.data;
  return (
    <>
      <PageHead title="Credits" sub={d ? `A running app costs ${d.rates.per_unit_minute} credit a minute for every ¼ core or 256 MB it reserves, whichever needs more (a warm standby ${d.rates.standby_per_unit_minute}); the provider earns the same. Billed every minute.` : undefined} />
      <div className="stats">
        <Stat value={d ? credits(d.credits.balance) : "—"} label="balance" />
        <Stat value={d ? credits(d.credits.earned) : "—"} label="earned by your machines" />
        <Stat value={d ? credits(d.credits.spent) : "—"} label="spent on your apps" />
      </div>
      <div className="card flush">
        {d && !d.ledger.length ? <Empty>No credits moved yet.</Empty> : (
          <table>
            <thead><tr><th>When</th><th>What</th><th className="num">Credits</th></tr></thead>
            <tbody>
              {(d?.ledger ?? []).map((e, i) => (
                <tr key={i}>
                  <td className="small muted">{when(e.at)}</td>
                  <td>{e.reason}</td>
                  <td className="num" style={{ color: e.delta < 0 ? "var(--bad)" : "var(--ok)" }}>{e.delta > 0 ? "+" : ""}{credits(e.delta)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
