import { Activity, FlaskConical, HeartPulse, KeyRound, Server, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { api, LabCheck, LabEvent, LabKey, LabMachine, LabSession, LabsPage } from "../api";
import { MemoryBar } from "../components/capacity";
import { PageHeader, Stat, Stats } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardHeader } from "../components/ui/card";
import { Segmented } from "../components/ui/choice";
import { EmptyState, Notice, Skeleton, TableSkeleton } from "../components/ui/feedback";
import { StatusBadge, Tag } from "../components/ui/status";
import { Cell2, PersonCell, Table, Td, Th, Tr } from "../components/ui/table";
import { ago, dur, mem, stamp, when } from "../format";
import { usePoll } from "../lib/poll";
import { cn } from "../lib/utils";

// The platform admin's Labs page: how many lab sessions run and on which
// machines, how many learners use them, whether each part a lab needs is
// working, and the labs log. It reads GET /api/v1/admin/labs every few
// seconds; the cloud picked in the top bar narrows it, as on every admin page.
// Its tables take the full width: no side rail.
export function AdminLabs() {
  const [log, setLog] = useState<"all" | "problems">("all");
  const page = usePoll(() => api<LabsPage>(`/api/v1/admin/labs${log === "problems" ? "?level=problems" : ""}`), 5000, [log]);
  const p = page.data;
  const c = p?.counts;
  const toCheck = (p?.checks ?? []).filter((x) => x.status === "warn" || x.status === "bad");
  return (
    <>
      <PageHeader
        title="Labs"
        description="Lab sessions, the machines that run them, and whether each part is working. Updated every few seconds."
        meta={<span>Only platform admins see this page. To give someone access, turn on Platform admin for them under <Link to="/admin/users" className="link">People</Link>. That opens the whole platform to them.</span>}
      />
      {page.error && <Notice tone="bad" title="Could not load the labs page" onRetry={page.reload}>{page.error}</Notice>}
      <Stats>
        <Stat icon={<FlaskConical />} label="Sessions running" loading={page.loading} value={c?.ready ?? 0}
          hint={c && <Parts items={[`${c.starting} starting`, `${c.stopped} stopped`, `${c.terminals_open} ${c.terminals_open === 1 ? "terminal" : "terminals"} open`]} />} />
        <Stat icon={<Users />} label="Learners now" loading={page.loading} value={c?.learners_now ?? 0}
          hint={c && <Parts items={[`${c.learners_day} today`, `${c.learners_week} this week`, `${c.learners_all} in all`]} />} />
        <Stat icon={<Server />} label="Machines online" loading={page.loading} value={c ? `${c.machines_online} of ${c.machines}` : 0}
          hint={c && <Parts items={[`${c.machines_connected} connected`, ...(c.machines_downloading ? [`${c.machines_downloading} downloading`] : []), `${mem(c.mem_free_mb)} free`, `${c.sharers} ${c.sharers === 1 ? "person shares" : "people share"}`]} />} />
        <Stat icon={<HeartPulse />} label="Health" loading={page.loading}
          value={toCheck.length ? `${toCheck.length} to look at` : "All working"}
          hint={toCheck.length ? <Parts items={toCheck.map((x) => x.title)} /> : "Every check passed or has nothing to judge"} />
      </Stats>
      <HealthCard checks={p?.checks ?? []} loading={page.loading} />
      <SessionsCard sessions={p?.sessions ?? []} loading={page.loading} />
      <MachinesCard machines={p?.machines ?? []} loading={page.loading} />
      <KeysCard keys={p?.keys ?? []} loading={page.loading} />
      <ActivityCard events={p?.events ?? []} loading={page.loading} filter={log} onFilter={setLog} />
    </>
  );
}

// Parts: short facts joined by dots; a hint that wraps breaks between them,
// never inside one.
function Parts({ items }: { items: string[] }) {
  return <>{items.map((x, i) => <span key={i}>{i > 0 && " · "}<span className="whitespace-nowrap">{x}</span></span>)}</>;
}

// Checks: a word beside every colour, so the state never rests on colour alone.
const checkBadge: Record<LabCheck["status"], [string, string]> = {
  ok: ["healthy", "Working"],
  warn: ["pending", "Warning"],
  bad: ["failed", "Not working"],
  idle: ["off", "Idle"],
};

function HealthCard({ checks, loading }: { checks: LabCheck[]; loading: boolean }) {
  return (
    <Card>
      <CardHeader title="Health" description="Each part a lab needs, from the learning platform's call to the learner's terminal." />
      {loading ? (
        <div className="p-5"><Skeleton className="h-40 w-full" /></div>
      ) : (
        <ul className="mt-4 divide-y divide-border border-t border-border">
          {checks.map((x) => (
            <li key={x.id} className="grid gap-x-4 gap-y-1.5 px-5 py-3 sm:grid-cols-[180px_120px_minmax(0,1fr)] sm:items-center">
              <span className="text-sm font-medium text-fg">{x.title}</span>
              <span><StatusBadge s={checkBadge[x.status][0]} label={checkBadge[x.status][1]} /></span>
              <span className="text-sm text-fg-2 [overflow-wrap:anywhere]">{x.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// The control plane's own steps; the agent sends its steps with words.
const stepWords: Record<string, string> = { queued: "waiting for a machine", place: "sent to its machine", boot: "starting the machine" };

const live = (s: LabSession) => s.state === "starting" || s.state === "ready" || s.state === "stopped";

// Session states as badges: the tone of the nearest machine state, a plain word.
const sessionBadge: Record<LabSession["state"], [string, string]> = {
  starting: ["starting", "Starting"],
  ready: ["running", "Ready"],
  stopped: ["stopped", "Stopped"],
  failed: ["failed", "Failed"],
  expired: ["expired", "Time ran out"],
  ended: ["done", "Ended"],
};

function SessionsCard({ sessions, loading }: { sessions: LabSession[]; loading: boolean }) {
  const [show, setShow] = useState<"live" | "recent">("live");
  const running = sessions.filter(live);
  const list = show === "live" ? running : sessions;
  return (
    <Card>
      <CardHeader
        title="Sessions"
        description="Each lab a learner started, and each sandbox, with the machine it runs on."
        actions={
          <Segmented label="Which sessions" value={show} onChange={setShow}
            options={[["live", <>Live <span className="text-fg-4 tnum">{running.length}</span></>], ["recent", <>Recent <span className="text-fg-4 tnum">{sessions.length}</span></>]]} />
        }
      />
      <div className="mt-4">
        {loading ? (
          <TableSkeleton rows={3} cols={4} />
        ) : !list.length ? (
          show === "live" && sessions.length ? (
            <EmptyState icon={<FlaskConical />} title="No lab running right now" description="Sessions show here while they start, run or wait stopped."
              action={<Button variant="secondary" onClick={() => setShow("recent")}>Show recent sessions</Button>} />
          ) : (
            <EmptyState icon={<FlaskConical />} title="No sessions yet" description="A session shows here as soon as a learning platform starts a lab." />
          )
        ) : (
          <Table>
            <thead><tr><Th>Lab and learner</Th><Th>State</Th><Th>Machine</Th><Th>Time</Th></tr></thead>
            <tbody>
              {list.map((s) => (
                <Tr key={s.id}>
                  <Td title={`Session ${s.id}`}>
                    <div className="max-w-60">
                      <Cell2 top={<span className="inline-flex items-center gap-1.5">{s.lab}{s.kind === "sandbox" && <Tag>Sandbox</Tag>}</span>} sub={s.owner || s.learner} mono />
                    </div>
                  </Td>
                  <Td>
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge s={sessionBadge[s.state][0]} label={sessionBadge[s.state][1]} />
                      {s.state === "starting" && s.step && <span className="max-w-48 truncate text-xs text-fg-3 tnum" title={s.detail}>{s.detail || stepWords[s.step] || s.step} · {s.percent ?? 0}%</span>}
                      {s.state === "failed" && s.error && <span className="max-w-52 truncate text-xs text-bad-fg" title={s.error}>{s.error}</span>}
                    </div>
                  </Td>
                  <Td className="whitespace-nowrap text-fg-2">{s.machine || <span className="text-fg-3">{live(s) ? "Waiting for room" : "None"}</span>}</Td>
                  <Td className="whitespace-nowrap text-fg-3"
                    title={live(s) ? `Started ${when(s.created_at)}` : `Started ${when(s.created_at)}, ended ${when(s.ended_at || s.last_active_at)}`}>
                    {live(s) ? `Ends in ${dur(Math.max(0, s.expires_at - Date.now()))}` : `Ended ${ago(s.ended_at || s.last_active_at)}`}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </Card>
  );
}

// cpu: its CPU type, and PVM when its lab machines run under PVM's
// virtualization in software (no hardware virtualization there): they start
// and run slower, so sessions go to the other machines first.
const cpu = (arch: string, vm?: string) => (arch === "arm64" ? "Arm" : "x86-64") + (vm === "pvm" ? " with PVM" : "");

function MachinesCard({ machines, loading }: { machines: LabMachine[]; loading: boolean }) {
  return (
    <Card>
      <CardHeader title="Lab machines" description="Machines whose owners share them with labs. Each lab's machines run inside one of these." />
      <div className="mt-4">
        {loading ? (
          <TableSkeleton rows={2} cols={5} />
        ) : !machines.length ? (
          <EmptyState icon={<Server />} title="No lab machines yet" description="A machine shows here when its owner shares it with labs in the Meshly app." />
        ) : (
          <Table>
            <thead><tr><Th>Machine</Th><Th>Owner</Th><Th>Status</Th><Th num>Sessions</Th><Th>Memory</Th></tr></thead>
            <tbody>
              {machines.map((m) => (
                <Tr key={m.id}>
                  <Td title={m.id}>
                    <div className="max-w-56">
                      <Cell2
                        top={<span className="inline-flex items-center gap-1.5">{m.name || m.id}{m.sandboxes && <Tag>Sandboxes</Tag>}</span>}
                        sub={`${m.os || "Unknown OS"} · ${cpu(m.arch, m.vm)}`}
                      />
                    </div>
                  </Td>
                  <Td>{m.owner_email ? <PersonCell name={m.owner} email={m.owner_email} /> : <span className="text-fg-2">{m.owner || "Nobody"}</span>}</Td>
                  <Td><MachineState m={m} /></Td>
                  <Td num>{m.sessions}</Td>
                  <Td><MemoryBar free={Math.max(0, m.mem_mb - m.used_mb)} total={m.mem_mb} /></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </Card>
  );
}

// MachineState: its status, and beneath it what matters most about it now:
// its error, that it can't run labs or isn't shared, that it is still
// downloading the labs (it takes no session until it has), whether the
// control plane reaches it (the agent's tunnel, which terminals and checks
// need), or when an offline machine was last seen. Downloads that failed
// show below: those labs download at their first start there.
function MachineState({ m }: { m: LabMachine }) {
  const d = m.downloads;
  let line: ReactNode = null;
  if (m.error) line = <span className="block max-w-48 truncate text-bad-fg" title={m.error}>{m.error}</span>;
  else if (!m.able) line = <span className="text-warn-fg">Can't run labs</span>;
  else if (!m.sharing) line = <span className="text-fg-3">Not shared with labs</span>;
  else if (m.status !== "online") line = <span className="text-fg-3" title={when(m.last_seen)}>Last seen {ago(m.last_seen)}</span>;
  else if (d && !d.ready) line = (
    <Dot tone="warn" title={`No lab session comes here until it has the labs.${d.doing ? ` Now: ${d.doing}.` : ""}`}>
      Downloading labs, {d.have} of {d.total}
    </Dot>
  );
  else line = m.connected
    ? <Dot tone="ok" title="The agent's tunnel is up: terminals and checks reach this machine">Connected</Dot>
    : <Dot tone="warn" title="The agent's tunnel is down: terminals and checks can't reach this machine">Not connected</Dot>;
  const failed = d?.failed ?? [];
  return (
    <div className="flex flex-col items-start gap-1">
      <StatusBadge s={m.status} />
      <span className="whitespace-nowrap text-xs">{line}</span>
      {failed.length > 0 && m.sharing && (
        <span className="whitespace-nowrap text-xs text-warn-fg" title={failed.map((f) => `${f.image}: ${f.error}`).join("\n")}>
          {failed.length === 1 ? "1 download failed" : `${failed.length} downloads failed`}
        </span>
      )}
    </div>
  );
}

function Dot({ tone, title, children }: { tone: "ok" | "warn"; title?: string; children: ReactNode }) {
  return (
    <span title={title} className={cn("inline-flex items-center gap-1.5", tone === "ok" ? "text-fg-3" : "text-warn-fg")}>
      <span className={cn("size-1.5 rounded-full", tone === "ok" ? "bg-ok" : "bg-warn")} aria-hidden />
      {children}
    </span>
  );
}

// KeysCard: the learning platforms that call the Labs API, by their service
// key (never the key itself), and when each last called.
function KeysCard({ keys, loading }: { keys: LabKey[]; loading: boolean }) {
  return (
    <Card>
      <CardHeader title="Learning platforms" description="The service keys that call the Labs API, and when each last called." />
      <div className="mt-4">
        {loading ? (
          <TableSkeleton rows={1} cols={4} />
        ) : !keys.length ? (
          <EmptyState icon={<KeyRound />} title="No service key yet" description="An operator makes one with the admin token: POST /v1/lab-keys." />
        ) : (
          <Table>
            <thead><tr><Th>Name</Th><Th>Cloud</Th><Th>Key</Th><Th>Last call</Th><Th>Made</Th></tr></thead>
            <tbody>
              {keys.map((k) => (
                <Tr key={k.prefix}>
                  <Td className="font-medium">{k.name}</Td>
                  <Td className="text-fg-2">{k.org || "Community"}</Td>
                  <Td className="font-mono text-[12px] text-fg-3">{k.prefix}</Td>
                  <Td className="whitespace-nowrap text-fg-2" title={when(k.last_used_at)}>{k.last_used_at ? ago(k.last_used_at) : <span className="text-fg-3">Never</span>}</Td>
                  <Td className="whitespace-nowrap text-fg-3">{stamp(k.created_at)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </Card>
  );
}

const levelBadge: Record<LabEvent["level"], [string, string]> = {
  info: ["off", "Info"],
  warn: ["pending", "Warning"],
  error: ["failed", "Error"],
};

// clock: the time of a log line, with seconds; older lines get their date.
function clock(ms: number) {
  const d = new Date(ms);
  if (d.toDateString() === new Date().toDateString()) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return stamp(ms);
}

function ActivityCard({ events, loading, filter, onFilter }: {
  events: LabEvent[];
  loading: boolean;
  filter: "all" | "problems";
  onFilter: (f: "all" | "problems") => void;
}) {
  // The server filters too (it sends the newest 200); this keeps the switch
  // instant while the filtered list loads.
  const shown = filter === "problems" ? events.filter((e) => e.level !== "info") : events;
  return (
    <Card>
      <CardHeader
        title="Activity"
        description="What happened to sessions, machines, terminals and API calls, newest first. Kept for two weeks."
        actions={<Segmented label="Which lines" value={filter} onChange={onFilter} options={[["all", "All"], ["problems", "Problems"]]} />}
      />
      <div className="mt-4">
        {loading ? (
          <TableSkeleton rows={5} cols={4} />
        ) : !shown.length ? (
          <EmptyState icon={<Activity />}
            title={filter === "problems" ? "No problems logged" : "Nothing logged yet"}
            description={filter === "problems" ? "No warning or error in the last two weeks." : "Lines appear when a lab starts or ends, a lab machine comes or goes, or the Labs API refuses a call."} />
        ) : (
          <Table>
            <thead><tr><Th>Time</Th><Th>Level</Th><Th>What happened</Th><Th>About</Th></tr></thead>
            <tbody>
              {shown.map((e) => (
                <Tr key={e.id}>
                  <Td className="whitespace-nowrap text-fg-3 tnum" title={when(e.at)}>{clock(e.at)}</Td>
                  <Td><StatusBadge s={levelBadge[e.level][0]} label={levelBadge[e.level][1]} /></Td>
                  <Td className="min-w-64 text-fg [overflow-wrap:anywhere]">{e.what}</Td>
                  <Td className="min-w-40"><About e={e} /></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </Card>
  );
}

const topicName: Record<LabEvent["topic"], string> = { session: "Session", machine: "Lab machine", terminal: "Terminal", api: "Labs API" };

// About: what a line is about: its lab and learner, or its machine, or the API.
function About({ e }: { e: LabEvent }) {
  if (e.lab) {
    const sub = [topicName[e.topic], e.learner, e.machine].filter(Boolean).join(" · ");
    return <Cell2 top={<span className="inline-flex items-center gap-1.5">{e.lab}{e.kind === "sandbox" && <Tag>Sandbox</Tag>}</span>} sub={sub} />;
  }
  if (e.machine || e.machine_id) return <Cell2 top={e.machine || e.machine_id} sub={topicName[e.topic]} />;
  return <Cell2 top={topicName[e.topic]} sub={e.session_id} mono={!!e.session_id} />;
}
