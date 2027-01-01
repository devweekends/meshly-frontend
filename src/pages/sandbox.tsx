import { ChevronDown, Clock, Download, File, Folder, FolderUp, Link2, Pause, Play, RefreshCw, Square, SquareTerminal } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { api, Sandbox, SandboxFile, sandboxFileURL, SandboxInfo, sandboxTerminalURL } from "../api";
import { PageHeader } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { useConfirm } from "../components/ui/confirm";
import { CopyField } from "../components/ui/copy";
import { EmptyState, Notice, Spinner, TableSkeleton } from "../components/ui/feedback";
import { Textarea } from "../components/ui/input";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from "../components/ui/menu";
import { StatusBadge, Tag } from "../components/ui/status";
import { Table, Td, Th, Tr } from "../components/ui/table";
import { TabList, TabPanel, Tabs } from "../components/ui/tabs";
import { credits, mem, stamp, when } from "../format";
import { usePoll } from "../lib/poll";
import { inOrg, useSession } from "../session";
import { badgeOf, EndCell, endText, ms, PortsForm, restartText, SandboxTerminal, stateLabel, useNow } from "./sandbox-parts";

// A sandbox's own page (/sandboxes/:id): what it is and how long it has left,
// with its terminal, its files, its internet and its shared ports, each in a
// tab. Every serious sandbox product has such a page (E2B, Daytona, Modal,
// Vercel): the list says which sandboxes there are, this one says what one
// is doing. The tab is in the address (?tab=files), so a link opens it.

const TABS = ["overview", "terminal", "files", "network", "ports"] as const;
type Tab = (typeof TABS)[number];

// More time, from the Add time menu: on top of what it has left.
const MORE = [
  [5 * 60, "5 minutes"],
  [15 * 60, "15 minutes"],
  [60 * 60, "1 hour"],
  [4 * 60 * 60, "4 hours"],
] as const;

export function SandboxPage() {
  const { id = "" } = useParams();
  const { me } = useSession();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();
  const tab: Tab = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as Tab) : "overview";
  const setTab = (t: string) => setParams(t === "overview" ? {} : { tab: t }, { replace: true });
  const info = usePoll(() => api<SandboxInfo>("/api/v1/sandbox-info"), 60_000);
  const boxes = usePoll(() => api<Sandbox[]>("/api/v1/sandboxes"), 3000);
  const b = boxes.data?.find((x) => x.id === id);
  const [busy, setBusy] = useState("");
  const now = useNow();
  const paid = !inOrg(me?.user);
  const running = b?.state === "running";
  const live = running || b?.state === "starting" || b?.state === "paused" || b?.state === "pausing";

  const act = async (what: string, path: string, body?: unknown, done?: string) => {
    setBusy(what);
    try {
      await api(path, { method: "POST", body });
      if (done) toast.success(done);
      boxes.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  const addTime = (secs: number) => {
    if (!b) return;
    const left = Math.max(0, Math.round(((ms(b.expires_at) ?? now) - now) / 1000));
    const max = info.data?.max_timeout_seconds ?? 86400;
    const want = Math.min(max, left + secs);
    act("time", `/api/v1/sandboxes/${b.id}/timeout`, { timeout_seconds: want }, want === max && left + secs > max ? `It now runs the longest a sandbox may: ${Math.round(max / 3600)} hours from now` : "More time added");
  };
  const end = async () => {
    if (!b) return;
    const ok = await confirm({
      title: `End ${b.id}?`,
      description: "It stops at once and its files are gone. The code using it gets an error on its next call.",
      confirmLabel: "End sandbox",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/v1/sandboxes/${b.id}`, { method: "DELETE" });
      toast.success(`${b.id} was ended`);
      boxes.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  if (boxes.loading) return <TableSkeleton rows={4} cols={3} />;
  if (!b) {
    return (
      <>
        <PageHeader title={<span className="font-mono">{id}</span>} back={{ to: "/sandboxes", label: "Sandboxes" }} />
        <Card>
          <EmptyState
            icon={<Square />}
            title="This sandbox isn't here"
            description="It ended more than a day ago, or it was made with another account's key. Ended sandboxes stay on the list for 24 hours."
            action={<Button variant="secondary" onClick={() => navigate("/sandboxes")}>All sandboxes</Button>}
          />
        </Card>
      </>
    );
  }

  const canPause = (info.data?.pause_machines ?? 0) > 0;
  return (
    <>
      <PageHeader
        back={{ to: "/sandboxes", label: "Sandboxes" }}
        title={<span className="font-mono">{b.id}</span>}
        meta={
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-2">
            <StatusBadge s={badgeOf(b.state)} label={stateLabel[b.state]} />
            <span>{b.template === "custom" ? b.image : b.template}</span>
            <span>{mem(b.memory_mb)} · {b.cpus} CPU</span>
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" /><EndCell s={b} /></span>
            {paid && <span>{credits(b.credits ?? 0)} credits so far</span>}
          </div>
        }
        actions={
          live && (
            <div className="flex flex-wrap items-center gap-2">
              {(running || b.state === "starting") && (
                <Menu>
                  <MenuTrigger asChild>
                    <Button variant="secondary" disabled={busy === "time"}><Clock />Add time<ChevronDown className="!size-3.5 opacity-70" /></Button>
                  </MenuTrigger>
                  <MenuContent align="end">
                    <MenuLabel>On top of what it has left</MenuLabel>
                    {MORE.map(([s, label]) => (
                      <MenuItem key={s} onSelect={() => addTime(s)}>+ {label}</MenuItem>
                    ))}
                  </MenuContent>
                </Menu>
              )}
              {running && (
                <Button
                  variant="secondary"
                  disabled={!canPause || busy === "pause"}
                  title={canPause ? "Keep its memory and files, stop its CPU" : "No machine here can pause sandboxes yet"}
                  onClick={() => act("pause", `/api/v1/sandboxes/${b.id}/pause`, undefined, `${b.id} is pausing: its machine saves its memory and disk`)}
                >
                  <Pause />Pause
                </Button>
              )}
              {b.state === "paused" && (
                <Button variant="secondary" disabled={busy === "resume"} onClick={() => act("resume", `/api/v1/sandboxes/${b.id}/resume`, undefined, `${b.id} is resuming where it was`)}>
                  <Play />Resume
                </Button>
              )}
              <Button variant="danger-outline" onClick={end}><Square />End</Button>
            </div>
          )
        }
      />
      {b.state === "failed" && <Notice tone="bad" title="It did not start">{b.error || "Its machine could not start it."}</Notice>}
      {running && ms(b.expires_at) !== undefined && (ms(b.expires_at) ?? 0) - now < 60_000 && (
        <Notice tone="warn" title={b.on_timeout === "pause" ? "It pauses in under a minute" : "It ends in under a minute"}>
          {b.on_timeout === "pause" ? "Its memory and files are kept." : "Then its files are gone."} Add time to keep it running.
        </Notice>
      )}
      <Tabs value={tab} onValueChange={setTab}>
        <TabList
          tabs={[
            ["overview", "Overview"],
            ["terminal", <><SquareTerminal className="size-4" />Terminal</>],
            ["files", <><Folder className="size-4" />Files</>],
            ["network", <>Network{b.internet?.blocked?.length ? <Tag>{b.internet.blocked.length}</Tag> : null}</>],
            ["ports", <><Link2 className="size-4" />Ports{b.previews?.length ? <Tag>{b.previews.length}</Tag> : null}</>],
          ]}
        />
        <TabPanel value="overview" className="pt-4"><Overview b={b} paid={paid} /></TabPanel>
        <TabPanel value="terminal" className="pt-4">
          {running ? (
            <Card>
              <CardHeader title="Terminal" description="A root shell in the sandbox, next to what its code does. Its files are in /work. Leaving this tab ends the shell, not the sandbox." />
              <CardBody>
                <Suspense fallback={<div className="flex items-center gap-2 text-sm text-fg-3"><Spinner />Loading the terminal…</div>}>
                  <SandboxTerminal id={b.id} label={`root@${b.id}`} open={sandboxTerminalURL} hint="Select to copy · Ctrl+Shift+V to paste · it ends with the sandbox" />
                </Suspense>
              </CardBody>
            </Card>
          ) : (
            <NotRunning b={b} what="A terminal opens" />
          )}
        </TabPanel>
        <TabPanel value="files" className="pt-4">{running ? <Files id={b.id} /> : <NotRunning b={b} what="Its files show" />}</TabPanel>
        <TabPanel value="network" className="pt-4"><Network b={b} reload={boxes.reload} /></TabPanel>
        <TabPanel value="ports" className="pt-4">
          {!info.data?.previews || (info.data?.preview_machines ?? 0) === 0 ? (
            <Notice tone="info" title="No shared ports on this platform yet">Its operator turns them on (VPS_LINK_URL), on machines whose agent is up to date.</Notice>
          ) : live ? (
            <Card>
              <CardHeader
                title="Shared ports"
                description={`A shared port gets a link that anyone with it can open while the sandbox runs: the website or app a program in it serves on that port. Start the program first, listening on 0.0.0.0 or localhost. At most ${info.data.max_previews} ports.`}
              />
              <CardBody><PortsForm box={b} id={b.id} max={info.data.max_previews} reload={boxes.reload} /></CardBody>
            </Card>
          ) : (
            <NotRunning b={b} what="Ports can be shared" />
          )}
        </TabPanel>
      </Tabs>
    </>
  );
}

// NotRunning says why a tab has nothing to show, and what to do.
function NotRunning({ b, what }: { b: Sandbox; what: string }) {
  if (b.state === "paused" || b.state === "pausing") return <Notice tone="info" title="It is paused">{what} once it runs again: Resume, at the top.</Notice>;
  if (b.state === "starting") return <div className="flex items-center gap-2 text-sm text-fg-3"><Spinner />It is starting: {endText(b)}</div>;
  return <Notice tone="info" title={b.state === "failed" ? "It did not start" : "It has ended"}>{what} only while a sandbox runs.</Notice>;
}

// Overview: everything about it, in one place, with its id to copy.
function Overview({ b, paid }: { b: Sandbox; paid: boolean }) {
  const rows: [string, React.ReactNode][] = [
    ["ID", <CopyField key="id" text={b.id} />],
    ["Template", b.template === "custom" ? <span className="font-mono">{b.image}</span> : b.template],
    ["Size", `${mem(b.memory_mb)} memory · ${b.cpus} CPU`],
    ["Started", <span key="s" title={when(ms(b.created_at))}>{stamp(ms(b.created_at))}</span>],
    [b.state === "ended" || b.state === "failed" ? "Ended" : "Ends", <EndCell key="e" s={b} />],
    ["When its time is up", b.on_timeout === "pause" ? "It pauses (memory and files kept)" : "It ends"],
    ["Internet", b.internet ? (b.internet.allow.includes("*") ? "Every website, through Meshly's gateway" : `${b.internet.allow.join(", ") || "None"}, through Meshly's gateway`) : "None: no network at all"],
  ];
  if (b.outgoing_address) rows.push(["Websites see it come from", <span key="o" className="font-mono">{b.outgoing_address}</span>]);
  if (b.secrets?.length) rows.push(["Secrets", b.secrets.join(", ")]);
  if (b.volumes?.length) rows.push(["Volumes", b.volumes.map((v) => `${v.name} at ${v.path}`).join(", ")]);
  if (restartText(b)) rows.push(["If its machine dies", restartText(b)]);
  if (b.key) rows.push(["Made with key", <Tag key="k" mono>{b.key}</Tag>]);
  if (paid) rows.push(["Credits so far", credits(b.credits ?? 0)]);
  for (const [k, v] of Object.entries(b.metadata ?? {})) rows.push([`metadata.${k}`, <span key={k} className="font-mono">{v}</span>]);
  return (
    <Card>
      <dl className="divide-y divide-border">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[minmax(8rem,14rem)_1fr] gap-4 px-5 py-3 text-sm">
            <dt className="text-fg-3">{k}</dt>
            <dd className="min-w-0 text-fg [overflow-wrap:anywhere]">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

const TEXT_MAX = 256 << 10; // a file larger than this is downloaded, not shown
const isImage = (n: string) => /\.(png|jpe?g|gif|webp|svg)$/i.test(n);
const isText = (n: string) => /\.(txt|md|log|json|ya?ml|toml|csv|tsv|py|js|mjs|ts|tsx|jsx|sh|html?|css|xml|ini|cfg|conf|env|go|rs|java|c|h|cpp|rb|php|sql)$/i.test(n) || !/\.[a-z0-9]+$/i.test(n);
const size = (n: number) => (n < 1024 ? `${n} B` : n < 1 << 20 ? `${(n / 1024).toFixed(1)} KB` : `${(n / (1 << 20)).toFixed(1)} MB`);

// Files: its folders from /work, to look into and download from. A text file
// or a picture (a browser sandbox's screenshot) shows right here.
function Files({ id }: { id: string }) {
  const [dir, setDir] = useState("/work");
  const [list, setList] = useState<{ entries: SandboxFile[]; truncated?: boolean } | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<SandboxFile | null>(null);
  const [text, setText] = useState<string | null>(null);

  const load = async (path = dir) => {
    setLoading(true);
    try {
      const r = await api<{ path: string; entries: SandboxFile[]; truncated?: boolean }>(`/api/v1/sandboxes/${encodeURIComponent(id)}/files/list?path=${encodeURIComponent(path)}`);
      r.entries.sort((a, b) => (a.type === "dir") === (b.type === "dir") ? a.name.localeCompare(b.name) : a.type === "dir" ? -1 : 1);
      setList(r);
      setErr("");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load(dir);
    setOpen(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dir, id]);
  useEffect(() => {
    setText(null);
    if (!open || isImage(open.name) || !isText(open.name) || open.size > TEXT_MAX) return;
    let gone = false;
    fetch(sandboxFileURL(id, open.path), { credentials: "same-origin" })
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`It could not be read (${r.status})`))))
      .then((t) => !gone && setText(t))
      .catch((e) => !gone && setText(`(${(e as Error).message})`));
    return () => {
      gone = true;
    };
  }, [open, id]);

  const parts = dir.split("/").filter(Boolean);
  const up = "/" + parts.slice(0, -1).join("/");
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader
          title={
            <nav aria-label="Folder" className="flex flex-wrap items-center gap-1 font-mono text-[13px]">
              <button className="link" onClick={() => setDir("/")}>/</button>
              {parts.map((p, i) => (
                <span key={i} className="flex items-center gap-1">
                  <button className="link" onClick={() => setDir("/" + parts.slice(0, i + 1).join("/"))}>{p}</button>
                  {i < parts.length - 1 && <span className="text-fg-4">/</span>}
                </span>
              ))}
            </nav>
          }
          description="Its files, as they are now. Your code puts files in and takes them out with the API; here you look and download."
          actions={
            <div className="flex gap-1">
              {parts.length > 0 && <Button variant="ghost" size="sm" onClick={() => setDir(up)}><FolderUp />Up</Button>}
              <Button variant="ghost" size="sm" onClick={() => load()} disabled={loading}><RefreshCw />Refresh</Button>
            </div>
          }
        />
        {err && <Notice tone="bad" title="Could not list this folder" onRetry={() => load()} className="m-4">{err}</Notice>}
        {loading && !list ? (
          <TableSkeleton rows={4} cols={3} />
        ) : !list?.entries.length ? (
          <EmptyState icon={<Folder />} title="Nothing here yet" description={dir === "/work" ? "What its code writes to /work shows here." : "This folder is empty."} />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th num>Size</Th>
                <Th>Changed</Th>
                <Th className="w-12"><span className="sr-only">Download</span></Th>
              </tr>
            </thead>
            <tbody>
              {list.entries.map((f) => (
                <Tr key={f.path} className={open?.path === f.path ? "bg-surface-2" : undefined}>
                  <Td>
                    <button
                      className="flex min-w-0 items-center gap-2 text-left font-mono text-[13px] hover:underline"
                      onClick={() => (f.type === "dir" ? setDir(f.path) : setOpen(f))}
                    >
                      {f.type === "dir" ? <Folder className="size-4 shrink-0 text-fg-3" /> : <File className="size-4 shrink-0 text-fg-3" />}
                      <span className="truncate">{f.name}{f.type === "dir" ? "/" : ""}</span>
                    </button>
                  </Td>
                  <Td num className="text-fg-2">{f.type === "dir" ? "" : size(f.size)}</Td>
                  <Td className="whitespace-nowrap text-fg-2" title={when(Date.parse(f.modified_at))}>{stamp(Date.parse(f.modified_at))}</Td>
                  <Td>
                    {f.type !== "dir" && (
                      <Button asChild variant="ghost" size="icon-sm" title="Download">
                        <a href={sandboxFileURL(id, f.path)} download={f.name} aria-label={`Download ${f.name}`}><Download /></a>
                      </Button>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        {list?.truncated && <p className="px-5 py-3 text-sm text-fg-3">The folder has more than the list shows.</p>}
      </Card>
      {open && (
        <Card>
          <CardHeader
            title={<span className="font-mono text-[13px]">{open.path}</span>}
            description={`${size(open.size)} · changed ${stamp(Date.parse(open.modified_at))}`}
            actions={
              <Button asChild variant="secondary" size="sm">
                <a href={sandboxFileURL(id, open.path)} download={open.name}><Download />Download</a>
              </Button>
            }
          />
          <CardBody>
            {isImage(open.name) ? (
              <img src={sandboxFileURL(id, open.path)} alt={open.name} className="max-h-[70vh] max-w-full rounded-md border border-border" />
            ) : !isText(open.name) || open.size > TEXT_MAX ? (
              <p className="text-sm text-fg-3">{open.size > TEXT_MAX ? "Too large to show here: download it." : "This kind of file isn't shown here: download it."}</p>
            ) : text === null ? (
              <div className="flex items-center gap-2 text-sm text-fg-3"><Spinner />Reading it…</div>
            ) : (
              <pre className="max-h-[70vh] overflow-auto rounded-md bg-surface-2 p-4 font-mono text-xs leading-relaxed text-fg">{text}</pre>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}

// Network: the websites it may reach, changed while it runs, and the names
// its machine's filter turned away, each a click from being let in.
function Network({ b, reload }: { b: Sandbox; reload: () => void }) {
  const allow = b.internet?.allow ?? [];
  const [text, setText] = useState(allow.join("\n"));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const live = b.state === "running" || b.state === "starting" || b.state === "paused" || b.state === "pausing";
  useEffect(() => setText((b.internet?.allow ?? []).join("\n")), [b.internet?.allow?.join("\n")]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (list: string[]) => {
    setBusy(true);
    try {
      await api(`/api/v1/sandboxes/${b.id}/internet`, { method: "POST", body: { allow: list } });
      toast.success(list.length ? "Its internet list is saved: it applies at once" : "It has no internet now");
      setErr("");
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const blocked = [...(b.internet?.blocked ?? [])].reverse();
  return (
    <div className="flex flex-col gap-4">
      {blocked.length > 0 && (
        <Card>
          <CardHeader title="Turned away" description="Websites its programs tried to reach that are not on its list, newest first. Let one in, and its next try works." />
          <ul className="divide-y divide-border">
            {blocked.map((n) => (
              <li key={n} className="flex items-center justify-between gap-3 px-5 py-2.5">
                <span className="font-mono text-[13px] text-fg [overflow-wrap:anywhere]">{n}</span>
                {live && (
                  <Button variant="secondary" size="sm" disabled={busy} onClick={() => save([...allow.filter((a) => a !== n), n])}>Allow</Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card>
        <CardHeader
          title="Websites it may reach"
          description={
            b.internet
              ? "One name a line: example.com, *.example.com for its subdomains, or * for every website. Everything else is turned away. An empty list takes its internet away."
              : "It has no internet: it was made with internet false, or no Meshly gateway could carry it then. List websites here (* for every one) to give it some, through Meshly's gateway."
          }
        />
        <CardBody className="flex flex-col gap-3">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={Math.min(10, Math.max(3, text.split("\n").length + 1))} className="font-mono text-[13px]" placeholder={"pypi.org\nfiles.pythonhosted.org"} disabled={!live} aria-label="Websites it may reach, one a line" />
          {err && <Notice tone="bad">{err}</Notice>}
          {live ? (
            <div className="flex gap-2">
              <Button disabled={busy} onClick={() => save(text.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean))}>{busy ? "Saving…" : "Save"}</Button>
              {allow.length > 0 && <Button variant="ghost" disabled={busy} onClick={() => save([])}>Take its internet away</Button>}
            </div>
          ) : (
            <p className="text-sm text-fg-3">It has ended: its list can't change.</p>
          )}
        </CardBody>
      </Card>
      <p className="text-sm text-fg-3">
        Your code can change it too: <span className="font-mono">POST /sandboxes/{b.id}/internet</span> with <span className="font-mono">{'{"allow": [...]}'}</span>. <Link className="link" to="/sandboxes?tab=start">Examples</Link>
      </p>
    </div>
  );
}
