import { Activity, FlaskConical, KeyRound, Server } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { api, LabCheck, LabEvent, LabKey, LabMachine, LabSession, LabsPage } from "../api";
import { MemoryBar } from "../components/capacity";
import { Stat, Stats } from "../components/page";
import { SectionHeader, Toolbar } from "../components/section";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Segmented } from "../components/ui/choice";
import { EmptyState, Notice, Skeleton, TableSkeleton } from "../components/ui/feedback";
import { StatusBadge, Tag } from "../components/ui/status";
import { Cell2, Table, Td, Th, Tr } from "../components/ui/table";
import { TabList, TabPanel, Tabs } from "../components/ui/tabs";
import { ago, dur, mem, stamp, when } from "../format";
import { usePoll } from "../lib/poll";
import { cn } from "../lib/utils";

type LabTab = "sessions" | "machines" | "health" | "activity" | "platforms";
const labTabs: LabTab[] = ["sessions", "machines", "health", "activity", "platforms"];

// The platform admin's Labs page: what is broken, three figures, and one
// subject at a time under them: sessions, machines, health, the log, and the
// learning platforms that call the Labs API. It reads GET /api/v1/admin/labs
// every few seconds; the cloud picked in the top bar narrows it, as on every
// admin page.
export function AdminLabs() {
  const [log, setLog] = useState<"all" | "problems">("all");
  const [params, setParams] = useSearchParams();
  const asked = params.get("tab") as LabTab;
  const tab = labTabs.includes(asked) ? asked : "sessions";
  const show = (t: string) => setParams(t === "sessions" ? {} : { tab: t }, { replace: true });
  const page = usePoll(() => api<LabsPage>(`/api/v1/admin/labs${log === "problems" ? "?level=problems" : ""}`), 5000, [log]);
  const p = page.data;
  const c = p?.counts;
  const broken = (p?.checks ?? []).filter((x) => x.status === "warn" || x.status === "bad");
  return (
    <>
      <SectionHeader description="Lab sessions and the machines that run them." />
      {page.error && <Notice tone="bad" title="Could not load the labs page" onRetry={page.reload}>{page.error}</Notice>}
      {tab !== "health" && broken.map((x) => (
        <Notice key={x.id} tone={x.status === "bad" ? "bad" : "warn"} title={`${x.title}: ${checkBadge[x.status][1].toLowerCase()}`}
          action={<Button size="sm" variant="secondary" onClick={() => show("health")}>See health</Button>}>{x.detail}</Notice>
      ))}
      <Stats>
        <Stat label="Sessions running" loading={page.loading} value={c?.ready ?? 0} hint={c && `${c.starting} starting, ${c.stopped} stopped`} />
        <Stat label="Learners now" loading={page.loading} value={c?.learners_now ?? 0} hint={c && `${c.learners_week} this week`} />
        <Stat label="Machines online" loading={page.loading} value={c?.machines_online ?? 0} hint={c && `of ${c.machines}, ${c.machines_downloading ? `${c.machines_downloading} downloading, ` : ""}${mem(c.mem_free_mb)} free`} />
      </Stats>
      <Tabs value={tab} onValueChange={show} className="flex flex-col gap-6">
        <TabList tabs={[
          ["sessions", "Sessions"],
          ["machines", "Machines"],
          ["health", <>Health{broken.length > 0 && <span className="size-1.5 rounded-full bg-bad" role="img" aria-label="needs a look" />}</>],
          ["activity", "Activity"],
          ["platforms", "Learning platforms"],
        ]} />
        <TabPanel value="sessions"><SessionsCard sessions={p?.sessions ?? []} loading={page.loading} /></TabPanel>
        <TabPanel value="machines"><MachinesCard machines={p?.machines ?? []} loading={page.loading} /></TabPanel>
        <TabPanel value="health"><HealthCard checks={p?.checks ?? []} loading={page.loading} /></TabPanel>
        <TabPanel value="activity"><ActivityCard events={p?.events ?? []} loading={page.loading} filter={log} onFilter={setLog} /></TabPanel>
        <TabPanel value="platforms"><KeysCard keys={p?.keys ?? []} loading={page.loading} /></TabPanel>
      </Tabs>
    </>
  );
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
      {loading ? (
        <div className="p-5"><Skeleton className="h-40 w-full" /></div>
      ) : (
        <ul className="divide-y divide-border">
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
    <>
      <Segmented label="Which sessions" value={show} onChange={setShow}
        options={[["live", <>Live <span className="text-fg-4 tnum">{running.length}</span></>], ["recent", <>Recent <span className="text-fg-4 tnum">{sessions.length}</span></>]]} />
      <Card>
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
            <thead><tr><Th>Lab and learner</Th><Th>State</Th><Th className="hidden @[560px]:table-cell">Machine</Th><Th className="hidden @[440px]:table-cell">Time</Th></tr></thead>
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
                  <Td className="hidden whitespace-nowrap text-fg-2 @[560px]:table-cell">{s.machine || <span className="text-fg-3">{live(s) ? "Waiting for room" : "None"}</span>}</Td>
                  <Td className="hidden whitespace-nowrap text-fg-3 @[440px]:table-cell"
                    title={live(s) ? `Started ${when(s.created_at)}` : `Started ${when(s.created_at)}, ended ${when(s.ended_at || s.last_active_at)}`}>
                    {live(s) ? `Ends in ${dur(Math.max(0, s.expires_at - Date.now()))}` : `Ended ${ago(s.ended_at || s.last_active_at)}`}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}

// cpu: its CPU type, and PVM when its lab machines run under PVM's
// virtualization in software (no hardware virtualization there): they start
// and run slower, so sessions go to the other machines first.
const cpu = (arch: string, vm?: string) => (arch === "arm64" ? "Arm" : "x86-64") + (vm === "pvm" ? " with PVM" : "");

function MachinesCard({ machines, loading }: { machines: LabMachine[]; loading: boolean }) {
  return (
    <Card>
      <div>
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
                  <Td className="text-fg-2" title={m.owner_email}>{m.owner || m.owner_email || "Nobody"}</Td>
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
      <div>
        {loading ? (
          <TableSkeleton rows={1} cols={4} />
        ) : !keys.length ? (
          <EmptyState icon={<KeyRound />} title="No service key yet" description="An operator makes one with the admin token: POST /v1/lab-keys." />
        ) : (
          <Table>
            <thead><tr><Th>Name</Th><Th>Cloud</Th><Th>Last call</Th></tr></thead>
            <tbody>
              {keys.map((k) => (
                <Tr key={k.prefix}>
                  <Td title={`Made ${stamp(k.created_at)}`}><Cell2 top={k.name} sub={k.prefix} mono /></Td>
                  <Td className="text-fg-2">{k.org || "Community"}</Td>
                  <Td className="whitespace-nowrap text-fg-2" title={when(k.last_used_at)}>{k.last_used_at ? ago(k.last_used_at) : <span className="text-fg-3">Never</span>}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </Card>
  );
}

const levelBadge: Record<Exclude<LabEvent["level"], "info">, [string, string]> = {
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
    <>
      <Toolbar>
        <Segmented label="Which lines" value={filter} onChange={onFilter} options={[["all", "All"], ["problems", "Problems"]]} />
        <span className="text-sm text-fg-3">Newest first, kept for two weeks</span>
      </Toolbar>
      <Card>
        {loading ? (
          <TableSkeleton rows={5} cols={4} />
        ) : !shown.length ? (
          <EmptyState icon={<Activity />}
            title={filter === "problems" ? "No problems logged" : "Nothing logged yet"}
            description={filter === "problems" ? "No warning or error in the last two weeks." : "Lines appear when a lab starts or ends, a lab machine comes or goes, or the Labs API refuses a call."} />
        ) : (
          <Table>
            <thead><tr><Th>Time</Th><Th>What happened</Th><Th>About</Th></tr></thead>
            <tbody>
              {shown.map((e) => (
                <Tr key={e.id}>
                  <Td className="whitespace-nowrap text-fg-3 tnum" title={when(e.at)}>{clock(e.at)}</Td>
                  <Td className="min-w-64 text-fg [overflow-wrap:anywhere]">{e.level !== "info" && <StatusBadge s={levelBadge[e.level][0]} label={levelBadge[e.level][1]} className="mr-2.5" />}{e.what}</Td>
                  <Td className="min-w-40"><About e={e} /></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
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
