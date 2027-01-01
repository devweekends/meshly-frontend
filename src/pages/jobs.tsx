import { CalendarClock, ChevronDown, ChevronRight, Play, Plus, Square, Trash2 } from "lucide-react";
import { FormEvent, Fragment, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { api, Job, JobSettings, Overlap, Run } from "../api";
import { PageHeader, Stat, Stats } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { ChoiceCard, ChoiceCards } from "../components/ui/choice";
import { useConfirm } from "../components/ui/confirm";
import { EmptyState, Notice, TableSkeleton } from "../components/ui/feedback";
import { Field, Input } from "../components/ui/input";
import { Select } from "../components/ui/select";
import { StatusBadge, Tag } from "../components/ui/status";
import { Switch } from "../components/ui/switch";
import { Table, Td, Th, Tr, Cell2 } from "../components/ui/table";
import { TabList, TabPanel, Tabs } from "../components/ui/tabs";
import { cores, credits, dur, mem, stamp } from "../format";
import { usePoll } from "../lib/poll";
import { UNIT_HOUR } from "../lib/prices";
import { cn, parseEnv } from "../lib/utils";
import { inOrg, useCloud, useSession } from "../session";

// Jobs: containers that run to completion, by hand or on a cron schedule
// (internal/cp/jobs.go). Each run is placed like any app; if its machine goes
// away it runs again on another one.

const runLabel: Record<string, string> = {
  queued: "Waiting", retrying: "Retrying", running: "Running", done: "Done", failed: "Failed",
  timed_out: "Timed out", skipped: "Skipped", cancelled: "Cancelled",
};
const going = (r?: Run) => !!r && ["queued", "retrying", "running"].includes(r.state);

const presets: [string, string][] = [
  ["", "By hand only"],
  ["*/2 * * * *", "Every 2 minutes"],
  ["*/15 * * * *", "Every 15 minutes"],
  ["0 * * * *", "Every hour"],
  ["0 3 * * *", "Every day at 03:00"],
  ["0 9 * * 1-5", "Weekdays at 09:00"],
  ["0 0 * * 0", "Sundays at 00:00"],
];
const presetName = (s: string) => presets.find(([v]) => v === s)?.[1];

const overlapText: Record<Overlap, [string, string]> = {
  skip: ["Skip", "If the last run is still going, this one is skipped and recorded as skipped. Safest for backups."],
  allow: ["Allow", "Runs start on time even if earlier ones are still going. They run side by side."],
  replace: ["Replace", "A new run stops the one still going, then starts. For work where only the latest matters."],
};

// when: a full date and time that can't be misread ("12 Nov 2026, 15:36:04").
const when = (ms?: number) =>
  ms ? new Date(ms).toLocaleString([], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "-";

// A time in the job's own time zone; the browser's if that zone is unknown here.
function inZone(ms: number | undefined, tz: string) {
  if (!ms) return "-";
  try {
    return new Date(ms).toLocaleString([], { timeZone: tz, weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return stamp(ms);
  }
}

const browserZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};

const zones: string[] = (() => {
  try {
    return (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf("timeZone");
  } catch {
    return ["UTC"];
  }
})();

function scheduleText(j: Pick<Job, "schedule" | "timezone">) {
  if (!j.schedule) return "By hand only";
  return presetName(j.schedule) ?? j.schedule;
}

// The command is run with sh -c, so people write it as they would in a shell.
const cmdText = (cmd?: string[]) => (cmd && cmd.length === 3 && cmd[0] === "sh" && cmd[1] === "-c" ? cmd[2] : (cmd ?? []).join(" "));

// --- list

export function JobsHome() {
  const { me } = useSession();
  const jobs = usePoll(() => api<Job[]>("/api/v1/jobs"), 5000);
  const nav = useNavigate();
  const paid = !inOrg(me?.user);
  return (
    <>
      <PageHeader
        title="Jobs"
        description="Containers that run to completion: backups, reports, batch work. Run one now or on a schedule. If its machine goes away, the run starts again on another one."
        actions={jobs.data?.length ? <Button asChild><Link to="/jobs/new"><Plus />New job</Link></Button> : undefined}
      />
      {jobs.error && <Notice tone="bad" title="Could not load your jobs" onRetry={jobs.reload}>{jobs.error}</Notice>}
      <Card>
        {jobs.loading ? (
          <TableSkeleton rows={3} cols={5} />
        ) : jobs.data && jobs.data.length === 0 ? (
          <EmptyState
            icon={<CalendarClock />}
            title="No jobs yet"
            description="A job runs a container until it exits, by hand or on a cron schedule, and keeps each run's output."
            action={<Button asChild><Link to="/jobs/new"><Plus />New job</Link></Button>}
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Job</Th>
                <Th>Schedule</Th>
                <Th className="min-w-44">Next run</Th>
                <Th>Last run</Th>
                <Th>On</Th>
                {paid && <Th num>Credits</Th>}
              </tr>
            </thead>
            <tbody>
              {(jobs.data ?? []).map((j) => (
                <Tr key={j.name} onClick={() => nav(`/jobs/${j.name}`)}>
                  <Td className="max-w-56">
                    <Cell2 top={<Link to={`/jobs/${j.name}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{j.name}</Link>} sub={j.image} mono />
                  </Td>
                  <Td><Cell2 top={scheduleText(j)} sub={j.schedule ? `${j.schedule} · ${j.timezone}` : undefined} /></Td>
                  <Td className="min-w-44 whitespace-nowrap text-fg-2">{j.enabled && j.next_run ? inZone(j.next_run, j.timezone) : <span className="text-fg-4">-</span>}</Td>
                  <Td>
                    {j.last ? (
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge s={j.last.state} label={runLabel[j.last.state]} />
                        <span className="text-xs text-fg-3" title={when(j.last.created)}>{stamp(j.last.created)}</span>
                      </div>
                    ) : <span className="text-fg-4">Never</span>}
                  </Td>
                  <Td onClick={(e) => e.stopPropagation()}><OnOff job={j} onDone={jobs.reload} /></Td>
                  {paid && <Td num>{credits(j.credits)}</Td>}
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}

// OnOff: the schedule's switch. Off, the job still runs by hand.
function OnOff({ job, onDone }: { job: Job; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const set = async (on: boolean) => {
    setBusy(true);
    try {
      await api(`/api/v1/jobs/${job.name}`, { method: "PUT", body: { enabled: on } });
      toast.success(on ? `${job.name}'s schedule is on` : `${job.name}'s schedule is off`);
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Switch checked={job.enabled} disabled={busy || !job.schedule} onCheckedChange={set}
      aria-label={`${job.name}: schedule ${job.enabled ? "on" : "off"}`} title={job.schedule ? undefined : "No schedule: it runs by hand only"} />
  );
}

// --- the form, for a new job and a job's settings

const blank = (): JobSettings => ({
  image: "", cmd: [], size: "small", cpu_milli: 250, mem_mb: 256, env: {}, schedule: "*/15 * * * *", timezone: browserZone(),
  enabled: true, retries: 2, max_minutes: 60, overlap: "skip",
});

function JobForm({ initial, name: fixedName, submitLabel, onSubmit }: {
  initial: JobSettings;
  name?: string; // editing: the name can't change
  submitLabel: string;
  onSubmit: (body: Partial<JobSettings> & { name?: string }) => Promise<void>;
}) {
  const { me } = useSession();
  const [name, setName] = useState(fixedName ?? "");
  const [image, setImage] = useState(initial.image);
  const [command, setCommand] = useState(cmdText(initial.cmd));
  const [size, setSize] = useState(initial.size === "custom" ? "custom" : initial.size);
  const [schedule, setSchedule] = useState(initial.schedule);
  const [custom, setCustom] = useState(!!initial.schedule && !presetName(initial.schedule));
  const [tz, setTz] = useState(initial.timezone);
  const [retries, setRetries] = useState(initial.retries);
  const [maxMin, setMaxMin] = useState(initial.max_minutes);
  const [overlap, setOverlap] = useState<Overlap>(initial.overlap);
  const [env, setEnv] = useState(Object.entries(initial.env ?? {}).map(([k, v]) => `${k}=${v}`).join("\n"));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ next?: number[]; error?: string }>({});
  const sizes = me?.sizes ?? {};
  const sizeOpts = Object.entries(sizes).sort((a, b) => a[1].cpu_milli - b[1].cpu_milli)
    .map(([k, s]) => ({ value: k, label: `${k.charAt(0).toUpperCase() + k.slice(1)} · ${cores(s.cpu_milli)} core · ${mem(s.mem_mb)}` }));
  if (size === "custom") sizeOpts.push({ value: "custom", label: `Custom · ${cores(initial.cpu_milli)} core · ${mem(initial.mem_mb)}` });
  const units = size === "custom" ? Math.max(1, Math.ceil(initial.cpu_milli / 250), Math.ceil(initial.mem_mb / 256)) : sizes[size]?.units ?? 1;

  // The next run times, as the control plane works them out.
  useEffect(() => {
    if (!schedule.trim()) return setPreview({});
    const t = setTimeout(() => {
      api<{ next: number[] }>(`/api/v1/schedules/next?schedule=${encodeURIComponent(schedule)}&timezone=${encodeURIComponent(tz)}`)
        .then((r) => setPreview({ next: r.next }))
        .catch((e) => setPreview({ error: (e as Error).message }));
    }, 300);
    return () => clearTimeout(t);
  }, [schedule, tz]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!fixedName && !/^[a-z]([a-z0-9-]{0,28}[a-z0-9])?$/.test(name)) return setErr("Name: 1 to 30 lowercase letters, digits or dashes, starting with a letter.");
    if (!image.trim()) return setErr("Enter an image, e.g. docker.io/library/alpine:3.20");
    if (preview.error) return setErr(`Schedule: ${preview.error}`);
    const envObj = Object.fromEntries(parseEnv(env));
    setErr("");
    setBusy(true);
    try {
      await onSubmit({
        ...(fixedName ? {} : { name }),
        image: image.trim(),
        cmd: command.trim() ? ["sh", "-c", command.trim()] : [],
        size,
        ...(size === "custom" ? { cpu_milli: initial.cpu_milli, mem_mb: initial.mem_mb } : {}),
        env: envObj,
        schedule: schedule.trim(),
        timezone: tz.trim() || "UTC",
        retries,
        max_minutes: maxMin,
        overlap,
      });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      {!fixedName && (
        <Field label="Name" htmlFor="job-name" hint="Each run is named after it, such as backup-3fa2b1c9.">
          <Input id="job-name" value={name} onChange={(e) => setName(e.target.value.toLowerCase())} placeholder="nightly-backup" autoFocus autoComplete="off" spellCheck={false} />
        </Field>
      )}
      <Field label="Container image" htmlFor="job-image" hint="Any public image. Each run uses the build the tag points to when the run starts.">
        <Input id="job-image" value={image} onChange={(e) => setImage(e.target.value)} placeholder="docker.io/library/alpine:3.20" className="font-mono text-sm" autoComplete="off" spellCheck={false} />
      </Field>
      <Field label="Command" optional htmlFor="job-cmd" hint="Run with sh -c, so pipes and && work. Empty: the image's own command.">
        <Input id="job-cmd" value={command} onChange={(e) => setCommand(e.target.value)} placeholder='echo "report for $(date)"' className="font-mono text-sm" autoComplete="off" spellCheck={false} />
      </Field>
      <Field label="Size" hint={`${credits(units * UNIT_HOUR)} credits an hour, billed by the minute a run started: a run of 61 seconds pays for 2 minutes.`}>
        <Select label="Size" value={size} onChange={setSize} options={sizeOpts} className="max-w-80" />
      </Field>

      <fieldset className="flex flex-col gap-4 rounded-lg border border-border p-4">
        <legend className="px-1 text-sm font-medium">Schedule</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="When">
            <Select label="When" value={custom ? "custom" : schedule || "none"} className="w-full"
              onChange={(v) => {
                if (v === "custom") { setCustom(true); return; }
                setCustom(false);
                setSchedule(v === "none" ? "" : v);
              }}
              options={[...presets.map(([v, l]) => ({ value: v || "none", label: l })), { value: "custom", label: "Custom cron expression" }]} />
          </Field>
          <Field label="Time zone" htmlFor="job-tz" hint="The schedule's times are in this zone.">
            <Input id="job-tz" list="job-zones" value={tz} onChange={(e) => setTz(e.target.value)} className="font-mono text-sm" autoComplete="off" spellCheck={false} />
            <datalist id="job-zones">{zones.map((z) => <option key={z} value={z} />)}</datalist>
          </Field>
        </div>
        {custom && (
          <Field label="Cron expression" htmlFor="job-cron" hint="minute hour day-of-month month day-of-week, e.g. 30 2 * * 1-5 (02:30 on weekdays). @hourly and @daily work too.">
            <Input id="job-cron" autoFocus onFocus={(e) => e.currentTarget.select()} value={schedule} onChange={(e) => setSchedule(e.target.value)} placeholder="*/10 * * * *" className="font-mono text-sm" autoComplete="off" spellCheck={false} />
          </Field>
        )}
        {schedule.trim() ? (
          preview.error ? (
            <Notice tone="bad">{preview.error}</Notice>
          ) : preview.next ? (
            <p className="text-sm text-fg-3">
              Next runs: {preview.next.slice(0, 3).map((t) => inZone(t, tz)).join(" · ")}
            </p>
          ) : null
        ) : (
          <p className="text-sm text-fg-3">No schedule: it runs only when you press Run now.</p>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-sm font-medium">When a run fails or overlaps</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Retries" htmlFor="job-retries" hint="Runs again after an error exit, or when its machine goes away. 0 to 5.">
            <Input id="job-retries" type="number" min={0} max={5} value={retries} onChange={(e) => setRetries(Math.min(5, Math.max(0, +e.target.value)))} className="max-w-24 tnum" />
          </Field>
          <Field label="Maximum run time" htmlFor="job-max" hint="Minutes, from when it first starts (retries included). Longer runs are stopped.">
            <Input id="job-max" type="number" min={1} max={1440} value={maxMin} onChange={(e) => setMaxMin(Math.min(1440, Math.max(1, +e.target.value)))} className="max-w-28 tnum" />
          </Field>
        </div>
        <ChoiceCards value={overlap} onChange={setOverlap} label="Overlap" className="sm:grid-cols-3">
          {(["skip", "allow", "replace"] as const).map((o) => (
            <ChoiceCard key={o} value={o} title={overlapText[o][0]} description={overlapText[o][1]} meta={o === "skip" ? "Default" : undefined} />
          ))}
        </ChoiceCards>
      </fieldset>

      <Field label="Environment variables" optional htmlFor="job-env" hint="One NAME=value a line. Not for secrets: the machine's owner can read them.">
        <textarea id="job-env" value={env} onChange={(e) => setEnv(e.target.value)} rows={3} placeholder={"BUCKET=reports\nLEVEL=info"} spellCheck={false}
          className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      </Field>

      {err && <Notice tone="bad">{err}</Notice>}
      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>{submitLabel}</Button>
      </div>
    </form>
  );
}

export function JobNew() {
  const nav = useNavigate();
  const { targetName, target } = useCloud();
  return (
    <>
      <PageHeader title="New job" back={{ to: "/jobs", label: "Jobs" }} description={`Into ${targetName}${target !== "community" ? "'s servers" : ""}.`} />
      <Card className="max-w-3xl">
        <CardBody className="p-5 sm:p-6">
          <JobForm initial={blank()} submitLabel="Create job" onSubmit={async (body) => {
            await api<Job>("/api/v1/jobs", { method: "POST", body: { ...body, enabled: true } });
            toast.success(`${body.name} was created`);
            nav(`/jobs/${body.name}`);
          }} />
        </CardBody>
      </Card>
    </>
  );
}

// --- one job

export function JobPage() {
  const { name = "" } = useParams();
  const nav = useNavigate();
  const confirm = useConfirm();
  const { me } = useSession();
  const paid = !inOrg(me?.user);
  const r = usePoll(() => api<Job>(`/api/v1/jobs/${name}`), 3000, [name]);
  const j = r.data;
  const [tab, setTab] = useState("runs");
  const [open, setOpen] = useState("");
  const [busy, setBusy] = useState(false);

  const runNow = async () => {
    setBusy(true);
    try {
      const run = await api<Run>(`/api/v1/jobs/${name}/runs`, { method: "POST" });
      toast.success(`${run.name} started`);
      setOpen(run.name);
      r.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    const ok = await confirm({
      title: `Delete ${name}?`,
      description: "No more runs start, and a run still going is stopped. Past runs stay in your usage.",
      confirmLabel: "Delete job",
      destructive: true,
      typeToConfirm: name,
    });
    if (!ok) return;
    try {
      await api(`/api/v1/jobs/${name}`, { method: "DELETE" });
      toast.success(`${name} was deleted`);
      nav("/jobs");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  if (r.error && !j) return <Notice tone="bad" title={`Could not load ${name}`} onRetry={r.reload}>{r.error}</Notice>;
  return (
    <>
      <PageHeader
        title={<>{name}{j && <StatusBadge s={j.enabled && j.schedule ? "on" : "off"} label={j.schedule ? (j.enabled ? "Schedule on" : "Schedule off") : "By hand"} />}</>}
        back={{ to: "/jobs", label: "Jobs" }}
        description={j ? <span className="font-mono text-sm">{j.image}{j.cmd?.length ? ` · ${cmdText(j.cmd)}` : ""}</span> : undefined}
        actions={j && (
          <>
            {j.schedule && (
              <label className="flex items-center gap-2 text-sm text-fg-2">
                <OnOff job={j} onDone={r.reload} />
                Schedule
              </label>
            )}
            <Button variant="secondary" onClick={remove}><Trash2 />Delete</Button>
            <Button onClick={runNow} disabled={busy}><Play />{busy ? "Starting…" : "Run now"}</Button>
          </>
        )}
      />
      <Stats>
        <Stat label="Schedule" loading={!j} value={j ? scheduleText(j) : "-"} hint={j?.schedule ? `${j.schedule} · ${j.timezone}` : undefined} />
        <Stat label="Next run" loading={!j} value={j && j.enabled && j.next_run ? inZone(j.next_run, j.timezone) : "-"} hint={j && !j.enabled && j.schedule ? "the schedule is off" : undefined} />
        <Stat label="Runs" loading={!j} value={j?.runs ?? "-"} hint={j ? `${j.retries} retries · ${j.max_minutes} min limit · ${j.overlap}` : undefined} />
        {paid && <Stat label="Credits spent" loading={!j} value={j ? credits(j.credits) : "-"} hint="whole minutes, rounded up when a run ends" />}
      </Stats>
      <Tabs value={tab} onValueChange={setTab}>
        <TabList tabs={[["runs", "Runs"], ["settings", "Settings"]]} />
        <TabPanel value="runs" className="pt-4">
          <Card>
            <CardHeader title="Run history" description="The newest 50 runs. Open one to see each attempt and its output." />
            <div className="mt-4">
              {!j ? (
                <TableSkeleton rows={3} cols={6} />
              ) : !j.history?.length ? (
                <EmptyState icon={<Play />} title="No runs yet"
                  description={j.schedule && j.enabled ? `The first run starts ${inZone(j.next_run, j.timezone)}, or press Run now.` : "Press Run now to start one."} />
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th className="w-8"><span className="sr-only">Open</span></Th>
                      <Th>Run</Th>
                      <Th>Status</Th>
                      <Th>Started</Th>
                      <Th>Took</Th>
                      <Th>Attempts</Th>
                      <Th>Machine</Th>
                      {paid && <Th num>Credits</Th>}
                    </tr>
                  </thead>
                  <tbody>
                    {j.history.map((run) => (
                      <Fragment key={run.name}>
                        <Tr onClick={() => setOpen(open === run.name ? "" : run.name)} aria-expanded={open === run.name}>
                          <Td>{open === run.name ? <ChevronDown className="size-4 text-fg-3" /> : <ChevronRight className="size-4 text-fg-3" />}</Td>
                          <Td><Cell2 top={<span className="font-mono text-xs">{run.name}</span>} sub={run.trigger === "manual" ? "by hand" : `due ${stamp(run.due)}`} /></Td>
                          <Td>
                            <div className="flex flex-col items-start gap-1">
                              <StatusBadge s={run.state} label={runLabel[run.state]} />
                              {run.note && <span className="max-w-56 truncate text-xs text-fg-3" title={run.note}>{run.note}</span>}
                              {!run.note && run.state === "failed" && run.exit_code != null && <span className="text-xs text-fg-3">exit code {run.exit_code}</span>}
                            </div>
                          </Td>
                          <Td className="whitespace-nowrap text-fg-2" title={when(run.started)}>{run.started ? stamp(run.started) : "-"}</Td>
                          <Td className="whitespace-nowrap text-fg-2">{run.started ? dur((run.ended || Date.now()) - run.started) : "-"}</Td>
                          <Td className="tnum text-fg-2">{run.attempts}</Td>
                          <Td>{run.machine ? <Tag>{run.machine}</Tag> : <span className="text-fg-4">-</span>}</Td>
                          {paid && <Td num title={going(run) ? "Billed in whole minutes when it ends" : undefined}>{going(run) ? <span className="text-fg-4">…</span> : credits(run.credits)}</Td>}
                        </Tr>
                        {open === run.name && (
                          <tr>
                            <td colSpan={paid ? 8 : 7} className="border-b border-border bg-surface-2/40 p-4">
                              <RunDetail job={name} run={run.name} onChange={r.reload} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </Table>
              )}
            </div>
          </Card>
        </TabPanel>
        <TabPanel value="settings" className="pt-4">
          {j && (
            <Card className="max-w-3xl">
              <CardBody className="p-5 sm:p-6">
                <JobForm key={j.created} initial={j} name={j.name} submitLabel="Save settings" onSubmit={async (body) => {
                  await api<Job>(`/api/v1/jobs/${name}`, { method: "PUT", body });
                  toast.success("Saved. Runs already started keep their old settings.");
                  r.reload();
                }} />
              </CardBody>
            </Card>
          )}
        </TabPanel>
      </Tabs>
    </>
  );
}

// RunDetail: one run's attempts, each with the machine it ran on and its output.
function RunDetail({ job, run, onChange }: { job: string; run: string; onChange: () => void }) {
  const r = usePoll(() => api<Run>(`/api/v1/jobs/${job}/runs/${run}`), 3000, [job, run]);
  const d = r.data;
  const [busy, setBusy] = useState(false);
  const cancel = async () => {
    setBusy(true);
    try {
      await api(`/api/v1/jobs/${job}/runs/${run}/cancel`, { method: "POST" });
      toast.success(`${run} was cancelled`);
      r.reload();
      onChange();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (r.error) return <Notice tone="bad" onRetry={r.reload}>{r.error}</Notice>;
  if (!d) return <p className="text-sm text-fg-3">Loading…</p>;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3 text-sm text-fg-2">
        <span>Created {when(d.created)}</span>
        {d.ended ? <span>Ended {when(d.ended)}</span> : null}
        {d.note && <span>{d.note}</span>}
        {going(d) && <Button size="sm" variant="secondary" className="ml-auto" onClick={cancel} disabled={busy}><Square />Cancel run</Button>}
      </div>
      {!d.tries?.length ? (
        <p className="text-sm text-fg-3">{d.state === "skipped" ? "Skipped: nothing ran." : "Waiting for a machine with room."}</p>
      ) : (
        d.tries.map((a) => (
          <Card key={a.attempt} className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
              <span className="text-sm font-medium">Attempt {a.attempt}</span>
              <Tag>{a.machine}</Tag>
              <StatusBadge s={a.state} />
              {a.exit_code != null && <span className={cn("text-xs", a.exit_code === 0 ? "text-fg-3" : "text-bad-fg")}>exit code {a.exit_code}</span>}
              {a.error && <span className="text-xs text-fg-3">{a.error}</span>}
              {a.started ? <span className="ml-auto text-xs text-fg-3">{stamp(a.started)}{a.ended ? ` · ${dur(a.ended - a.started)}` : ""}</span> : null}
            </div>
            <pre className="max-h-[320px] min-h-12 overflow-auto whitespace-pre-wrap break-words bg-surface-2/50 px-4 py-3 font-mono text-xs leading-5 text-fg-2" tabIndex={0} aria-label={`Output of attempt ${a.attempt}`}>
              {a.output || <span className="text-fg-4">No output yet.</span>}
            </pre>
          </Card>
        ))
      )}
    </div>
  );
}
