import { ArrowRight, Boxes, Check, Folder, FolderGit2, GitBranch, Globe, Lock, Plus, RefreshCw } from "lucide-react";
import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { api, DetectedApp, DetectedVar, Finding, GitHubRepo, GitHubView, Inspected, Pool } from "../api";
import { PageHeader } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { useConfirm } from "../components/ui/confirm";
import { EmptyState, Notice, Skeleton } from "../components/ui/feedback";
import { Field, Input } from "../components/ui/input";
import { Select } from "../components/ui/select";
import { Tag } from "../components/ui/status";
import { Switch } from "../components/ui/switch";
import { ago, cores, mem } from "../format";
import { usePoll } from "../lib/poll";
import { parseEnv, publicName } from "../lib/utils";
import { useCloud, useSession } from "../session";
import { Imported, modeText, perHour, unitsFor } from "./deploy";

// Import from GitHub: look at a repository, show the apps in it and what we
// predict about each, then deploy one, or several together as a project.

// What the owner changed. Anything not here is what was predicted.
interface AppEdit {
  include: boolean;
  name?: string;
  build: string; // empty: leave the commands to the build, whatever we showed
  start: string;
  port: number;
  size: string;
  values: Record<string, string>;
  secret: Record<string, boolean>;
  extra: string[]; // variables added by pasting a .env file
}

type Addresses = { backend?: string; frontend?: string };

const nameRe = /^[a-z]([a-z0-9-]{0,28}[a-z0-9])?$/;
// A name pasted from a .env file that we didn't predict: the same idea as the
// control plane's rules, kept short. Secrets never reach a build, so a name
// that goes into the page can't be one.
const secretName = /SECRET|PASSWORD|PASSWD|TOKEN|PRIVATE|CREDENTIAL|API_?KEY|ACCESS_KEY|_KEY$|DSN|(^|_)(DB|DATABASE|MONGO\w*|POSTGRES|PG|MYSQL|REDIS)\w*(URL|URI|STRING)$/;
const varName = /^[A-Za-z_][A-Za-z0-9_]*$/;
const looksSecret = (n: string) => !publicName.test(n) && !/PUBLISHABLE/.test(n) && secretName.test(n);

// Apps get their addresses from their names, so a project's frontend gets the
// plain name, and the rest the name and their folder.
function defaultName(project: string, app: DetectedApp, apps: DetectedApp[]) {
  const fronts = apps.filter((a) => a.kind !== "backend");
  if (apps.length === 1 || !app.name || (fronts.length === 1 && fronts[0] === app)) return project;
  return `${project}-${app.name}`.slice(0, 30).replace(/-+$/, "");
}

// Backticks in a reason mark code.
function Ticked({ text }: { text: string }) {
  return (
    <>
      {text.split("`").map((part, i) => (i % 2 ? <code key={i} className="font-mono text-[12px] text-fg-2">{part}</code> : part))}
    </>
  );
}

function FolderRow({ name, mono }: { name: string; mono?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm text-fg-2">
      <Folder className="size-4 shrink-0 text-fg-3" aria-hidden />
      <span className={mono ? "truncate font-mono text-[13px]" : "truncate"}>{name}</span>
    </div>
  );
}

function Findings({ items }: { items: Finding[] }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-2">
      {items.map((w, i) => (
        <Notice key={i} tone="warn">
          <Ticked text={w.message} />
          {w.file && <span className="ml-1 font-mono text-[12px] text-fg-3 [overflow-wrap:anywhere]">{w.file}</span>}
        </Notice>
      ))}
    </div>
  );
}

// AddVariable adds one we didn't find. A pasted NAME=value, or a whole .env
// file, goes in as it is.
function AddVariable({ taken, onAdd }: { taken: (name: string) => boolean; onAdd: (vars: [string, string][]) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const clean = name.trim();
  const problem = !clean ? "" : !varName.test(clean) ? "Letters, digits and _ only, not starting with a digit." : taken(clean) ? "That one is already here." : "";
  const close = () => {
    setOpen(false);
    setName("");
  };
  const add = () => {
    if (!clean || problem) return;
    onAdd([[clean, ""]]);
    close();
  };
  if (!open) return <Button variant="secondary" size="sm" className="w-full sm:w-auto sm:self-start" onClick={() => setOpen(true)}><Plus />Add variable</Button>;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label="Name of the new variable" autoFocus value={name} placeholder="NAME" className="min-w-0 flex-1 basis-40 font-mono text-[13px]" spellCheck={false} autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") add();
            if (e.key === "Escape") close();
          }}
          onPaste={(e) => {
            const pasted = parseEnv(e.clipboardData.getData("text")).filter(([k]) => varName.test(k));
            if (!pasted.length) return;
            e.preventDefault();
            onAdd(pasted);
            close();
          }} />
        <Button variant="secondary" size="sm" disabled={!clean || !!problem} onClick={add}>Add</Button>
        <Button variant="ghost" size="sm" onClick={close}>Cancel</Button>
      </div>
      {problem
        ? <p className="text-xs text-bad-fg">{problem}</p>
        : <p className="text-xs text-fg-3">Or paste NAME=value to fill in both. You can mark it as a secret on its row.</p>}
    </div>
  );
}

function VariableRow({ v, value, secret, hint, focus, onValue, onSecret, onPaste }: {
  v: DetectedVar;
  value: string;
  secret: boolean;
  hint?: ReactNode;
  focus?: boolean;
  onValue: (value: string) => void;
  onSecret: (secret: boolean) => void;
  onPaste: (text: string) => boolean;
}) {
  return (
    <div className="grid items-start gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] sm:gap-3">
      <div className="min-w-0 pt-1">
        <div className="font-mono text-[12.5px] text-fg [overflow-wrap:anywhere]">{v.name}</div>
        {hint && <div className="mt-0.5 text-xs text-fg-3">{hint}</div>}
      </div>
      <Input aria-label={`${v.name} value`} type={secret ? "password" : "text"} value={value} placeholder={v.optional ? "Optional" : "value"} autoFocus={focus}
        className="font-mono text-[13px]" spellCheck={false} autoComplete={secret ? "new-password" : "off"}
        onPaste={(e) => onPaste(e.clipboardData.getData("text")) && e.preventDefault()}
        onChange={(e) => onValue(e.target.value)} />
      <label className="flex h-9 items-center gap-2 text-xs text-fg-3">
        <Switch aria-label={`${v.name} is a secret`} checked={secret} disabled={v.build_time} onCheckedChange={onSecret} />
        Secret
      </label>
    </div>
  );
}

function AppCard({ app, edit, onEdit, name, address, several, sizes, addresses, onImportOne }: {
  app: DetectedApp;
  edit: AppEdit;
  onEdit: (patch: Partial<AppEdit>) => void;
  name: string;
  address: string;
  several: boolean;
  sizes: [string, string][];
  addresses: Addresses;
  onImportOne: () => void;
}) {
  const rows = rowsOf(app, edit);
  const connected = rows.filter((v) => v.wire);
  const others = rows.filter((v) => !v.wire);
  const empty = rows.filter((v) => !v.optional && !valueOf(v, edit, addresses)).length;
  const [varsOpen, setVarsOpen] = useState(others.length === 0); // with nothing found, adding is all there is to do
  const [justAdded, setJustAdded] = useState("");
  const addVariables = (vars: [string, string][]) => {
    const known = new Set(rows.map((r) => r.name));
    onEdit({
      values: { ...edit.values, ...Object.fromEntries(vars) },
      extra: [...edit.extra, ...new Set(vars.map(([k]) => k).filter((k) => !known.has(k)))],
    });
    setJustAdded(vars.length === 1 ? vars[0][0] : "");
  };
  const removeVariable = (name: string) => {
    const values = { ...edit.values };
    const secret = { ...edit.secret };
    delete values[name];
    delete secret[name];
    onEdit({ values, secret, extra: edit.extra.filter((n) => n !== name) });
  };
  const row = (v: DetectedVar, hint?: ReactNode) => (
    <VariableRow key={v.name} v={v} hint={hint} focus={v.name === justAdded} value={valueOf(v, edit, addresses)} secret={isSecret(v, edit)}
      onValue={(value) => onEdit({ values: { ...edit.values, [v.name]: value } })}
      onSecret={(secret) => onEdit({ secret: { ...edit.secret, [v.name]: secret } })}
      onPaste={(text) => {
        const parsed = parseEnv(text);
        if (parsed.length < 2) return false;
        addVariables(parsed);
        return true;
      }} />
  );
  return (
    <div className={`flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-xs ${several && !edit.include ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 font-mono text-sm text-fg-2">
            {app.framework_name.replace(/[^A-Za-z]/g, "").slice(0, 2).toLowerCase()}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold text-fg">{app.name || name}</span>
              <Tag>{app.framework_name}</Tag>
              {app.builder === "dockerfile" && <Tag>Dockerfile</Tag>}
            </div>
            <div className="flex min-w-0 items-center gap-1.5 text-sm text-fg-3">
              <Globe className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate font-mono text-[12.5px]">{address.replace(/^https?:\/\//, "")}</span>
            </div>
          </div>
        </div>
        {several && (
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-fg-2">
              <Switch aria-label={`Include ${app.name}`} checked={edit.include} onCheckedChange={(include) => onEdit({ include })} />
              Include
            </label>
            <Button variant="secondary" size="sm" onClick={onImportOne}>Import only this<ArrowRight /></Button>
          </div>
        )}
      </div>

      <dl className="grid gap-x-6 gap-y-2 text-sm xl:grid-cols-2">
        {([
          ["Build", app.builder === "dockerfile" ? "From its Dockerfile" : app.build || "No build step"],
          ["Start", app.builder === "dockerfile" ? "From its Dockerfile" : app.static ? `Serves ${app.output} as a static site` : app.start || "Worked out when it builds"],
          ["Runs on", [app.runtime, app.package_manager].filter(Boolean).join(" · ") || "—"],
          ["Port", edit.port === 8080 ? "$PORT (8080)" : String(edit.port)],
        ] as [string, string][]).map(([k, v]) => (
          <div key={k} className="flex min-w-0 gap-2">
            <dt className="w-16 shrink-0 text-fg-3">{k}</dt>
            <dd className="min-w-0 font-mono text-[12.5px] text-fg-2 [overflow-wrap:anywhere]">{v}</dd>
          </div>
        ))}
      </dl>

      {!!app.needs?.length && (
        <div className="flex flex-col gap-1.5 text-sm">
          {app.needs.map((n) => (
            <div key={n.name} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-fg-2">
              <Tag>{n.name}</Tag>
              <span className="text-fg-3">
                {n.optional ? "Can use one if you have it" : "Needs one"}, and we can't create it yet.
                {n.variable ? <> Put its address in <code className="font-mono text-[12px] text-fg-2">{n.variable}</code>.</> : " Bring your own."}
              </span>
            </div>
          ))}
        </div>
      )}

      <Findings items={app.warnings ?? []} />

      {connected.length > 0 && (
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface-2/50 p-3">
          <div className="text-sm font-medium">How it reaches the other apps</div>
          {connected.map((v) => row(v, <Ticked text={v.wire!.sure && addresses[v.wire!.to] ? `Filled in: ${v.wire!.why}.` : `Yours to fill in: ${addresses[v.wire!.to] ? v.wire!.why : `the ${v.wire!.to} isn't part of this import`}.`} />))}
        </div>
      )}

      <details open={varsOpen} onToggle={(e) => setVarsOpen(e.currentTarget.open)} className="rounded-lg border border-border px-3 py-2.5">
        <summary className="cursor-pointer text-sm font-medium">
          Variables <span className="font-normal text-fg-3">{others.length}{empty > 0 && ` · ${empty} to fill in`}</span>
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-sm text-fg-3">
            {others.length ? "Found in its code and example files. Paste a .env file into any box to fill them all." : "We didn't find any in its code. Add the ones it needs."} Secrets never reach the build.
          </p>
          {others.map((v) => row(v, edit.extra.includes(v.name)
            ? <>{v.build_time && "Built into the page. "}<button type="button" className="text-link underline-offset-4 hover:underline" onClick={() => removeVariable(v.name)}>Remove</button></>
            : v.build_time ? "Built into the page" : v.from && <span className="[overflow-wrap:anywhere]">{v.from}</span>))}
          <AddVariable taken={(n) => rows.some((r) => r.name === n)} onAdd={addVariables} />
        </div>
      </details>

      <details className="rounded-lg border border-border px-3 py-2.5">
        <summary className="cursor-pointer text-sm font-medium">Settings and why we think so</summary>
        <div className="mt-3 flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="App name" htmlFor={`name-${app.folder}`} hint="Becomes its address.">
              <Input id={`name-${app.folder}`} value={name} spellCheck={false} autoComplete="off"
                onChange={(e) => onEdit({ name: e.target.value.toLowerCase() })} />
            </Field>
            <Field label="Size">
              <Select label="Size" value={edit.size} onChange={(size) => onEdit({ size })} options={sizes.map(([value, label]) => ({ value, label }))} />
            </Field>
            {app.builder !== "dockerfile" && (
              <>
                <Field label="Build command" htmlFor={`build-${app.folder}`} optional hint="Only to replace the one above.">
                  <Input id={`build-${app.folder}`} value={edit.build} placeholder={app.build} className="font-mono text-[13px]" spellCheck={false} autoComplete="off"
                    onChange={(e) => onEdit({ build: e.target.value })} />
                </Field>
                <Field label="Start command" htmlFor={`start-${app.folder}`} optional hint="Only to replace the one above.">
                  <Input id={`start-${app.folder}`} value={edit.start} placeholder={app.start} className="font-mono text-[13px]" spellCheck={false} autoComplete="off"
                    onChange={(e) => onEdit({ start: e.target.value })} />
                </Field>
              </>
            )}
            <Field label="Port" htmlFor={`port-${app.folder}`}>
              <Input id={`port-${app.folder}`} type="number" inputMode="numeric" value={edit.port} className="max-w-36 tnum" onChange={(e) => onEdit({ port: +e.target.value })} />
            </Field>
          </div>
          <dl className="flex flex-col gap-1.5 text-sm">
            {app.reasons.map((r, i) => (
              <div key={i} className="flex gap-3">
                <dt className="w-28 shrink-0 text-fg-3">{r.about}</dt>
                <dd className="min-w-0 text-fg-2 [overflow-wrap:anywhere]"><Ticked text={r.why} /></dd>
              </div>
            ))}
          </dl>
          {app.scanned < app.source_files && (
            <p className="text-xs text-fg-3">We read {app.scanned} of its {app.source_files} source files, so a variable or two may be missing.</p>
          )}
        </div>
      </details>
    </div>
  );
}

const extraVar = (name: string): DetectedVar => ({ name, secret: looksSecret(name), build_time: publicName.test(name), from: "" });
const rowsOf = (app: DetectedApp, edit: AppEdit) => [...(app.env ?? []), ...edit.extra.map(extraVar)];
const isSecret = (v: DetectedVar, edit: AppEdit) => !v.build_time && (edit.secret[v.name] ?? !!v.secret);

// A value the owner typed wins. Otherwise an address we are sure of is filled
// in, without a trailing slash; anything else stays empty for them.
function valueOf(v: DetectedVar, edit: AppEdit, addresses: Addresses) {
  if (edit.values[v.name] !== undefined) return edit.values[v.name];
  const to = v.wire?.sure ? addresses[v.wire.to] : undefined;
  return to ? to + (v.wire!.path ?? "") : "";
}

const githubNotes: Record<string, string> = {
  denied: "GitHub wasn't connected: the request was cancelled on GitHub.",
  expired: "That attempt to connect GitHub ran out of time. Please try again.",
  failed: "GitHub didn't finish connecting. Please try again.",
  off: "Connecting GitHub isn't set up on this server yet.",
};

const reposShown = 50;

// Someone's repositories, once they have connected GitHub. Asked again when
// they come back to this tab, since the list is changed on GitHub.
// GitHubRepos is the person's repository list, as the first part of the one
// card that picks a repository. Picking one only fills in the address below:
// "Find apps" there is the one way to read a repository, with the one branch
// field, so it works the same whether the address was picked or pasted.
// It tells the page whether this person has connected GitHub (onConnected),
// which the server's "github" flag doesn't: that only says the App is set up.
function GitHubRepos({ selected, onPick, busy, onConnected }: {
  selected: string; onPick: (r: GitHubRepo) => void; busy: boolean; onConnected: (connected: boolean) => void;
}) {
  const confirm = useConfirm();
  const [view, setView] = useState<GitHubView | null>(null);
  const [failed, setFailed] = useState("");
  const [search, setSearch] = useState("");
  const [account, setAccount] = useState("all");
  const load = useCallback(async () => {
    try {
      const v = await api<GitHubView>("/api/v1/github/repositories");
      setView(v);
      onConnected(v.connected);
      setFailed("");
    } catch (e) {
      setFailed((e as Error).message);
    }
  }, [onConnected]);
  useEffect(() => {
    load();
    let last = Date.now();
    const back = () => {
      if (Date.now() - last < 15000) return;
      last = Date.now();
      load();
    };
    window.addEventListener("focus", back);
    return () => window.removeEventListener("focus", back);
  }, [load]);

  const disconnect = async () => {
    const ok = await confirm({
      title: "Disconnect GitHub?",
      description: "We forget your GitHub sign-in. Apps already running keep running. To remove the App itself, do that in your GitHub settings.",
      confirmLabel: "Disconnect",
    });
    if (!ok) return;
    try {
      await api("/api/v1/github", { method: "DELETE", body: {} });
      load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  if (!view) {
    return failed ? <Notice tone="warn" onRetry={load}>{failed}</Notice> : <Skeleton className="h-16 w-full" />;
  }
  if (!view.connected) {
    return (
      <div className="flex flex-col items-start gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold">Your repositories</h2>
          <p className="text-sm text-fg-3">Connect GitHub to pick from your repositories, including private ones. You choose which ones we can read, and we can only read them.</p>
        </div>
        <Button asChild variant="secondary"><a href="/api/v1/github/connect"><FolderGit2 />Connect GitHub</a></Button>
      </div>
    );
  }
  const wanted = search.trim().toLowerCase();
  const matching = view.repositories.filter((r) => (account === "all" || String(r.account) === account) && r.full_name.toLowerCase().includes(wanted));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">Your repositories</h2>
        <p className="text-sm text-fg-3">
          Connected to GitHub as {view.login}. These are the repositories you let us read, on your account and any other you have access to.
        </p>
      </div>
      {failed && <Notice tone="warn" onRetry={load}>{failed}</Notice>}
      {view.repositories.length === 0 ? (
        <EmptyState icon={<FolderGit2 />} title="No repositories yet" description="Choose which repositories we can read on GitHub." className="py-8"
          action={view.install_url && <Button asChild variant="secondary"><a href={view.install_url} target="_blank" rel="noreferrer">Choose repositories</a></Button>} />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {view.accounts.length > 1 && (
              <Select label="Account" value={account} onChange={setAccount} className="w-44"
                options={[{ value: "all", label: "All accounts" }, ...view.accounts.map((a) => ({ value: String(a.id), label: a.login }))]} />
            )}
            <Input aria-label="Search your repositories" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search" className="min-w-40 flex-1" autoComplete="off" spellCheck={false} />
          </div>
          <ul className="flex max-h-80 flex-col divide-y divide-border overflow-auto rounded-lg border border-border">
            {matching.slice(0, reposShown).map((r) => {
              const picked = sameRepo(selected, r.url);
              return (
                <li key={r.full_name} className={`flex items-center justify-between gap-3 px-3 py-2 ${picked ? "bg-surface-2/60" : ""}`}>
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2 text-sm font-medium text-fg">
                      <span className="truncate">{r.full_name}</span>
                      {r.private && <Tag><Lock className="mr-1 inline size-3" aria-hidden />Private</Tag>}
                    </div>
                    <div className="text-xs text-fg-3">Default branch {r.default_branch}{r.pushed ? ` · pushed ${ago(r.pushed)}` : ""}</div>
                  </div>
                  {picked
                    ? <span className="flex items-center gap-1 text-sm text-fg-2"><Check className="size-4" aria-hidden />Selected</span>
                    : <Button variant="secondary" size="sm" disabled={busy} onClick={() => onPick(r)} aria-label={`Select ${r.full_name}`}>Select</Button>}
                </li>
              );
            })}
            {matching.length === 0 && <li className="px-3 py-6 text-center text-sm text-fg-3">No repository matches that.</li>}
          </ul>
          {matching.length > reposShown && <p className="text-xs text-fg-3">Showing the {reposShown} most recently pushed. Search to find the others.</p>}
          {view.truncated && <p className="text-xs text-fg-3">You have more repositories than we can list here. Paste the address of any other below.</p>}
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        {view.install_url && <a href={view.install_url} target="_blank" rel="noreferrer" className="text-link underline-offset-4 hover:underline">Change which repositories we can read</a>}
        <Button variant="ghost" size="sm" onClick={disconnect}>Disconnect</Button>
      </div>
    </div>
  );
}

// sameRepo says whether two addresses name one repository, as people type them.
function sameRepo(a: string, b: string) {
  const norm = (u: string) => u.trim().toLowerCase().replace(/^https?:\/\/(www\.)?github\.com\//, "").replace(/\.git$/, "").replace(/\/+$/, "");
  return !!a.trim() && norm(a) === norm(b);
}

export function ImportRepo() {
  const { me } = useSession();
  const { target, targetName } = useCloud();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [repo, setRepo] = useState(params.get("repo") ?? "");
  const [branch, setBranch] = useState(params.get("branch") ?? "");
  const [found, setFound] = useState<Inspected | null>(null);
  const [looking, setLooking] = useState(false);
  const [lookErr, setLookErr] = useState("");
  // Whether this person has connected GitHub: null until their list answers.
  const [connected, setConnected] = useState<boolean | null>(null);
  const [project, setProject] = useState("");
  const [edits, setEdits] = useState<Record<string, AppEdit>>({});
  const [mode, setMode] = useState<"spot" | "standby" | "active">("standby");
  const [replicas, setReplicas] = useState(2);
  const [lease, setLease] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const pool = usePoll(() => api<Pool>("/api/v1/pool"), 10000);
  const toOrg = target !== "community";
  const sizes = useMemo(
    () => Object.entries(me?.sizes ?? {}).sort((a, b) => a[1].cpu_milli - b[1].cpu_milli)
      .map(([k, s]) => [k, `${k.charAt(0).toUpperCase() + k.slice(1)} · ${cores(s.cpu_milli)} core · ${mem(s.mem_mb)}`] as [string, string]),
    [me],
  );

  const look = async (url: string, br: string) => {
    const full = /^[\w.-]+\/[\w.-]+$/.test(url) ? `https://github.com/${url}` : url;
    setLooking(true);
    setLookErr("");
    setFound(null);
    setErr("");
    try {
      const res = await api<Inspected>(`/api/v1/repositories/inspect?repo=${encodeURIComponent(full)}${br ? `&branch=${encodeURIComponent(br)}` : ""}`);
      setFound(res);
      setProject(res.project);
      setEdits(Object.fromEntries(res.apps.map((a) => [a.folder, { include: true, build: "", start: "", port: a.port, size: a.size, values: {}, secret: {}, extra: [] }])));
      setParams(br ? { repo: full, branch: br } : { repo: full }, { replace: true });
    } catch (e) {
      setLookErr((e as Error).message);
    } finally {
      setLooking(false);
    }
  };
  // A link to this page, or a reload, looks at the same repository again.
  useEffect(() => {
    if (params.get("repo") && me?.builds) look(params.get("repo")!, params.get("branch") ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back from GitHub: say how it went, once.
  useEffect(() => {
    const note = params.get("github");
    if (!note) return;
    if (note === "connected") toast.success("GitHub is connected");
    else toast.error(githubNotes[note] ?? githubNotes.failed);
    const rest = new URLSearchParams(params);
    rest.delete("github");
    setParams(rest, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (me && !me.builds) return <Navigate to="/deploy/new" replace />;

  const apps = found?.apps ?? [];
  const several = apps.length > 1;
  const included = apps.filter((a) => edits[a.folder]?.include);
  const nameOf = (a: DetectedApp) => edits[a.folder]?.name ?? defaultName(project, a, apps);
  const addressOf = (a: DetectedApp) => (me?.app_url ?? "").replace("{name}", nameOf(a) || "your-app").replace(/\/+$/, "");
  const setEdit = (folder: string, patch: Partial<AppEdit>) => setEdits((all) => ({ ...all, [folder]: { ...all[folder], ...patch } }));
  // Only apps deployed together can be told each other's addresses.
  const backend = included.find((a) => a.kind === "backend");
  const frontend = included.find((a) => a.kind !== "backend");
  const addresses: Addresses = {
    backend: included.length > 1 && backend ? addressOf(backend) : undefined,
    frontend: included.length > 1 && frontend ? addressOf(frontend) : undefined,
  };

  const unitsOf = (a: DetectedApp) => {
    const s = me?.sizes[edits[a.folder]?.size];
    return s ? unitsFor(s.cpu_milli, s.mem_mb) : 1;
  };
  const cost = included.reduce((sum, a) => sum + perHour(unitsOf(a), mode, replicas), 0);
  const copies = mode === "spot" ? 1 : mode === "standby" ? 2 : replicas;
  const memoryNeeded = included.reduce((sum, a) => sum + (me?.sizes[edits[a.folder]?.size]?.mem_mb ?? 256) * copies, 0);
  const emptyRequired = included.reduce((sum, a) => sum + rowsOf(a, edits[a.folder]).filter((v) => !v.optional && !valueOf(v, edits[a.folder], addresses)).length, 0);

  const body = (a: DetectedApp, to: Addresses) => {
    const edit = edits[a.folder];
    const env: Record<string, string> = {};
    const secrets: { name: string; value: string }[] = [];
    for (const v of rowsOf(a, edit)) {
      const value = valueOf(v, edit, to);
      if (!value) continue;
      if (isSecret(v, edit)) secrets.push({ name: v.name, value });
      else env[v.name] = value;
    }
    return {
      name: nameOf(a),
      port: edit.port,
      size: edit.size,
      // A command goes to the build only if the owner wrote it: what we
      // showed is a prediction of what the build does anyway.
      source: { repo: found!.repo, branch: branch.trim() || undefined, folder: a.folder || undefined, build_cmd: edit.build.trim() || undefined, start_cmd: edit.start.trim() || undefined },
      env,
      secrets,
    };
  };

  const importOne = (a: DetectedApp) => {
    const edit = edits[a.folder];
    const b = body(a, {}); // on its own, there is no other app's address to give it
    // The app's own name (in a project, "shop-api" rather than "shop"), and
    // the reliability and lease picked on this page, so the deploy form
    // starts from what was chosen here instead of its own defaults.
    const imported: Imported = {
      name: nameOf(a), mode, replicas, lease, repo: found!.repo, branch: branch.trim(), folder: a.folder, port: edit.port, size: edit.size,
      framework: a.framework_name, build: a.build, start: a.start, buildCmd: edit.build.trim(), startCmd: edit.start.trim(),
      env: rowsOf(a, edit).filter((v) => !isSecret(v, edit)).map((v) => [v.name, b.env[v.name] ?? ""]),
      secrets: rowsOf(a, edit).filter((v) => isSecret(v, edit)).map((v) => [v.name, b.secrets.find((s) => s.name === v.name)?.value ?? ""]),
    };
    nav("/deploy/new", { state: { imported } });
  };

  const deployAll = async () => {
    const bad = !nameRe.test(project) ? project : included.map(nameOf).find((n) => !nameRe.test(n));
    if (bad !== undefined) return setErr(`"${bad}" can't be used: names are 1 to 30 lowercase letters, digits or dashes, starting with a letter.`);
    setBusy(true);
    setErr("");
    try {
      await api("/api/v1/imports", { method: "POST", body: { project, mode, replicas, lease_minutes: lease, apps: included.map((a) => body(a, addresses)) } });
      toast.success(included.length > 1 ? `${project}: ${included.length} apps are building` : `${nameOf(included[0])} is building`);
      nav("/deploy");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (repo.trim()) look(repo.trim(), branch.trim());
  };

  // Picking from the list fills in the address, on the default branch, and
  // leaves reading it to "Find apps", next to which progress and errors show.
  const pick = (r: GitHubRepo) => {
    setRepo(r.url);
    setBranch("");
    setLookErr("");
    requestAnimationFrame(() => {
      const go = document.getElementById("find-apps");
      go?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      go?.focus();
    });
  };

  // Without a list to pick from, the address field is where to start.
  useEffect(() => {
    if (connected === false && document.activeElement === document.body) document.getElementById("repo")?.focus();
  }, [connected]);

  const description = `Into ${targetName}${toOrg ? "'s servers" : ""}.`;
  const header = <PageHeader title="Import from GitHub" back={{ to: "/deploy", label: "Deployments" }} description={description} />;

  if (!found) {
    return (
      <>
        {header}
        <Card className="max-w-2xl">
          {me?.github && (
            <CardBody className="border-b border-border p-5 sm:p-6">
              <GitHubRepos selected={repo} onPick={pick} busy={looking} onConnected={setConnected} />
            </CardBody>
          )}
          <form onSubmit={submit}>
            <CardBody className="flex flex-col gap-5 p-5 sm:p-6">
              <Field label="Repository" htmlFor="repo" hint={`${!me?.github
                ? "A public GitHub repository."
                : connected === true
                  ? "Picked from your list above, or pasted: a public GitHub repository, or a private one you let us read."
                  : connected === false
                    ? "A public GitHub repository, or a private one once you connect GitHub above."
                    : "A public GitHub repository, or a private one you let us read."} We read its files to find the apps in it; nothing is built or run yet.`}>
                <Input id="repo" value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="https://github.com/you/app" className="font-mono text-[13px]" autoFocus={!me?.github} autoComplete="off" spellCheck={false} />
              </Field>
              <Field label="Branch" htmlFor="branch" optional hint="Empty: the repository's default branch.">
                <Input id="branch" value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="main" className="max-w-60 font-mono text-[13px]" autoComplete="off" spellCheck={false} />
              </Field>
              {lookErr && <Notice tone="bad">{lookErr}</Notice>}
              {looking && (
                <div className="flex flex-col gap-2" aria-busy="true" aria-label="Reading the repository">
                  <p className="text-sm text-fg-3">Reading the repository…</p>
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button id="find-apps" type="submit" loading={looking} disabled={!repo.trim()}>Find apps<ArrowRight /></Button>
                <Link to="/deploy/new" state={{ manual: true }} className="text-sm text-link underline-offset-4 hover:underline">Enter the details by hand</Link>
              </div>
            </CardBody>
          </form>
        </Card>
      </>
    );
  }

  return (
    <>
      {header}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardBody className="flex flex-col gap-5 p-5 sm:p-6">
              <div className="flex flex-col gap-1 rounded-lg bg-surface-2/60 px-4 py-3">
                <span className="text-sm text-fg-3">Importing from GitHub</span>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <a href={found.repo} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-2 text-sm font-medium text-fg hover:underline">
                    <FolderGit2 className="size-4 shrink-0" aria-hidden />
                    <span className="[overflow-wrap:anywhere]">{found.owner}/{found.name}</span>
                  </a>
                  {found.private && <Tag><Lock className="mr-1 inline size-3" aria-hidden />Private</Tag>}
                  <span className="flex items-center gap-1.5 font-mono text-[12.5px] text-fg-3">
                    <GitBranch className="size-3.5" aria-hidden />{found.branch} · {found.commit.slice(0, 7)}
                  </span>
                  <Button variant="link" size="sm" className="ml-auto" onClick={() => { setFound(null); setParams({}, { replace: true }); }}>Change</Button>
                </div>
              </div>
              <Field label="Project name" htmlFor="project" hint={several ? "Groups these apps together and starts their addresses." : "Becomes the app's address."} className="max-w-md">
                <Input id="project" value={project} onChange={(e) => setProject(e.target.value.toLowerCase())} autoComplete="off" spellCheck={false} />
              </Field>
              {found.private && !toOrg && (
                <Notice tone="warn">This repository is private. On the community cloud your app runs on other people's machines, and a machine's owner can read what is in its image. To keep it from them, deploy to your organization's own servers.</Notice>
              )}
              {found.partial && (
                <Notice tone="warn" onRetry={() => look(found.repo, branch.trim())}>We couldn't read every file in time, so some variables and warnings may be missing.</Notice>
              )}
              <Findings items={found.warnings ?? []} />
              {apps.length === 0 ? (
                <EmptyState icon={<Boxes />} title="We didn't find an app here"
                  description="Nothing in this repository looks like something we can run, up to three folders deep."
                  action={<Button asChild variant="secondary"><Link to="/deploy/new" state={{ manual: true }}>Enter the details by hand</Link></Button>} />
              ) : (
                <>
                  <p className="text-sm text-fg-2">
                    {several ? `${apps.length} apps found. Deploy them together as one project, or import one on its own.` : "One app found."}
                  </p>
                  <div className="flex flex-col gap-3">
                    <FolderRow name={found.name} />
                    <div className="ml-2 flex flex-col gap-4 border-l border-border pl-4">
                      {apps.map((a) => (
                        <div key={a.folder} className="flex flex-col gap-2">
                          {a.folder && <FolderRow name={a.folder} mono />}
                          <AppCard app={a} edit={edits[a.folder]} onEdit={(patch) => setEdit(a.folder, patch)} name={nameOf(a)} address={addressOf(a)}
                            several={several} sizes={sizes} addresses={addresses} onImportOne={() => importOne(a)} />
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </CardBody>
          </Card>
          {apps.length > 0 && (
            <Card>
              <CardHeader title="Reliability" />
              <CardBody className="flex flex-col gap-4 pt-4">
                <Select label="Reliability" value={mode} onChange={setMode} className="max-w-60"
                  options={(["spot", "standby", "active"] as const).map((m) => ({ value: m, label: modeText[m][0] }))} />
                <p className="text-sm text-fg-3">{modeText[mode][1]}</p>
                {mode === "active" && (
                  <Field label="Copies" htmlFor="copies" hint="2 to 5 copies serve at once.">
                    <Input id="copies" type="number" min={2} max={5} value={replicas} onChange={(e) => setReplicas(Math.min(5, Math.max(2, +e.target.value)))} className="max-w-24 tnum" />
                  </Field>
                )}
                {toOrg && (
                  <Field label="Lease" hint="Organization apps can hold capacity for a set time; they stop when the lease ends.">
                    <Select label="Lease" value={String(lease)} onChange={(v) => setLease(+v)} className="max-w-60"
                      options={[["0", "No end"], ["60", "1 hour"], ["120", "2 hours"], ["480", "8 hours"], ["1440", "1 day"]].map(([value, label]) => ({ value, label }))} />
                  </Field>
                )}
              </CardBody>
            </Card>
          )}
        </div>

        {apps.length > 0 && (
          <Card className="lg:sticky lg:top-10">
            <CardHeader title="Summary" />
            <CardBody className="flex flex-col gap-4 pt-4">
              <ul className="flex flex-col gap-2.5 text-sm">
                {included.map((a) => (
                  <li key={a.folder} className="flex flex-col">
                    <span className="flex items-center justify-between gap-2 font-medium text-fg">{a.name || nameOf(a)}<Tag>{edits[a.folder].size}</Tag></span>
                    <span className="font-mono text-[12px] text-fg-3 [overflow-wrap:anywhere]">{addressOf(a).replace(/^https?:\/\//, "")}</span>
                  </li>
                ))}
                {included.length === 0 && <li className="text-fg-3">No apps included.</li>}
              </ul>
              <div className="border-t border-border pt-4">
                {toOrg ? (
                  <p className="text-sm text-fg-3">No credits: these run on {targetName}'s own servers.</p>
                ) : (
                  <>
                    <div className="text-sm text-fg-3">Estimated cost</div>
                    <div className="mt-1 flex items-baseline gap-1.5">
                      <span className="font-display text-3xl font-semibold tracking-[-0.04em]">{cost}</span>
                      <span className="text-sm text-fg-3">credits / hour</span>
                    </div>
                  </>
                )}
                {pool.data && (
                  <p className="mt-2 text-xs text-fg-3">
                    {memoryNeeded <= pool.data.mem_free_mb
                      ? `Should fit: needs ${mem(memoryNeeded)} of the ${mem(pool.data.mem_free_mb)} free.`
                      : `Needs ${mem(memoryNeeded)} and ${mem(pool.data.mem_free_mb)} is free, so some may wait for room.`}
                  </p>
                )}
              </div>
              {emptyRequired > 0 && (
                <Notice tone="warn">
                  {emptyRequired} {emptyRequired === 1 ? "variable has" : "variables have"} no value. The apps may not start until they do, and you can add them later in each app's Settings.
                </Notice>
              )}
              {err && <Notice tone="bad">{err}</Notice>}
              {several ? (
                <Button onClick={deployAll} loading={busy} disabled={!included.length}>
                  <Plus />{included.length > 1 ? `Deploy ${included.length} apps` : "Deploy"}
                </Button>
              ) : (
                <Button onClick={() => importOne(apps[0])}>Review and deploy<ArrowRight /></Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => look(found.repo, branch.trim())} loading={looking}><RefreshCw />Look again</Button>
            </CardBody>
          </Card>
        )}
      </div>
    </>
  );
}
