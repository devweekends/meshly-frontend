import * as D from "@radix-ui/react-dialog";
import { ArrowRight, Boxes, CalendarClock, CornerDownLeft, LogOut, Monitor, Moon, Search, SquareTerminal, Sun, type LucideIcon } from "lucide-react";
import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { api, type Deployment, type Job, type VPS } from "../api";
import { ThemeCtx } from "../lib/theme-ctx";
import { cn } from "../lib/utils";
import { useSession } from "../session";
import { createItems, navGroups } from "./nav";

// CommandPalette: ⌘K from anywhere. Go to any page, start something new,
// jump to one of your apps, jobs or VPSs, or change the theme. Typing filters;
// arrows move; Enter runs.
interface Cmd {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: LucideIcon;
  keywords?: string;
  run: () => void;
}

export function useCommandPalette() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return { open, setOpen };
}

// score: how well a command matches what was typed (0: not at all). Every
// word typed must appear; a match at the start of the label ranks first.
function score(c: Cmd, q: string) {
  if (!q) return 1;
  const label = c.label.toLowerCase();
  const hay = `${label} ${c.group.toLowerCase()} ${c.keywords ?? ""} ${c.hint?.toLowerCase() ?? ""}`;
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.every((w) => hay.includes(w))) return 0;
  if (label.startsWith(words[0])) return 3;
  if (label.includes(words[0])) return 2;
  return 1;
}

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { me, logout } = useSession();
  const nav = useNavigate();
  const { setPref } = useContext(ThemeCtx);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [things, setThings] = useState<{ deps: Deployment[]; jobs: Job[]; vps: VPS[] }>({ deps: [], jobs: [], vps: [] });
  const listRef = useRef<HTMLDivElement>(null);

  // Your apps, jobs and VPSs, fetched each time it opens so they are current.
  useEffect(() => {
    if (!open) return;
    setQ("");
    setActive(0);
    let live = true;
    const quiet = <T,>(p: Promise<T>, empty: T) => p.catch(() => empty);
    Promise.all([
      quiet(api<Deployment[]>("/api/v1/deployments"), []),
      quiet(api<Job[]>("/api/v1/jobs"), []),
      quiet(api<VPS[]>("/api/v1/vps"), []),
    ]).then(([deps, jobs, vps]) => live && setThings({ deps: deps ?? [], jobs: jobs ?? [], vps: vps ?? [] }));
    return () => {
      live = false;
    };
  }, [open]);

  const cmds = useMemo<Cmd[]>(() => {
    if (!me) return [];
    const go = (to: string) => () => nav(to);
    const out: Cmd[] = [];
    for (const it of createItems(me)) out.push({ id: `new:${it.to}`, group: "Create", label: it.label, icon: it.icon, keywords: "new add create", run: go(it.to) });
    for (const d of things.deps) out.push({ id: `dep:${d.name}`, group: "Deployments", label: d.name, hint: d.status, icon: Boxes, keywords: `${d.image} ${d.source?.repo ?? ""} app`, run: go(`/deploy/${d.name}`) });
    for (const j of things.jobs) out.push({ id: `job:${j.name}`, group: "Jobs", label: j.name, hint: j.schedule || "by hand", icon: CalendarClock, keywords: j.image, run: go(`/jobs/${j.name}`) });
    for (const v of things.vps) out.push({ id: `vps:${v.name}`, group: "VPS", label: v.name, hint: v.state, icon: SquareTerminal, keywords: "server ssh", run: go(`/vps/${v.name}`) });
    for (const [title, items] of navGroups(me.user))
      for (const s of items)
        for (const it of s.tabs ?? [s]) out.push({ id: `nav:${it.to}`, group: "Go to", label: it.label, hint: s.tabs ? `${title}, ${s.label}` : title, icon: it.icon, keywords: `${title} ${s.label} ${it.keywords ?? ""}`.toLowerCase(), run: go(it.to) });
    out.push(
      { id: "theme:light", group: "Preferences", label: "Light theme", icon: Sun, keywords: "theme appearance", run: () => setPref("light") },
      { id: "theme:dark", group: "Preferences", label: "Dark theme", icon: Moon, keywords: "theme appearance", run: () => setPref("dark") },
      { id: "theme:system", group: "Preferences", label: "System theme", icon: Monitor, keywords: "theme appearance auto", run: () => setPref("system") },
      { id: "logout", group: "Preferences", label: "Log out", icon: LogOut, keywords: "sign out", run: logout },
    );
    return out;
  }, [me, things, nav, setPref, logout]);

  // Without a query: what to make and where to go, not every app. With one: the best matches.
  const shown = useMemo(() => {
    const qq = q.trim();
    if (!qq) return cmds.filter((c) => c.group !== "Jobs" && c.group !== "VPS" && (c.group !== "Deployments" || cmds.indexOf(c) < cmds.findIndex((x) => x.group === "Deployments") + 5));
    return cmds
      .map((c, i) => ({ c, s: score(c, qq), i }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map((x) => x.c);
  }, [cmds, q]);

  // Grouped in the order groups first appear in the ranked list.
  const groups = useMemo(() => {
    const m = new Map<string, Cmd[]>();
    for (const c of shown) m.set(c.group, [...(m.get(c.group) ?? []), c]);
    return [...m.entries()];
  }, [shown]);
  const flat = groups.flatMap(([, cs]) => cs);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const run = (c?: Cmd) => {
    if (!c) return;
    onOpenChange(false);
    c.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(flat.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(flat[active]);
    }
  };

  let idx = -1;
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-[var(--overlay)]" />
        <D.Content
          onKeyDown={onKeyDown}
          className="fixed left-1/2 top-[min(14vh,120px)] z-50 flex max-h-[min(560px,72vh)] w-[calc(100%-24px)] max-w-[620px] -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-lg outline-none"
        >
          <D.Title className="sr-only">Command menu</D.Title>
          <D.Description className="sr-only">Search pages, apps and actions</D.Description>
          <div className="flex h-13 shrink-0 items-center gap-3 border-b border-border px-4">
            <Search className="size-4 shrink-0 text-fg-3" aria-hidden />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search apps, pages and actions…"
              className="h-13 min-w-0 flex-1 bg-transparent text-md text-fg outline-none placeholder:text-fg-4"
              role="combobox"
              aria-expanded="true"
              aria-controls="cmd-list"
              aria-activedescendant={flat[active] ? `cmd-${flat[active].id}` : undefined}
            />
            <Kbd>Esc</Kbd>
          </div>
          <div ref={listRef} id="cmd-list" role="listbox" className="min-h-0 flex-1 overflow-y-auto p-2">
            {flat.length === 0 && <p className="px-3 py-10 text-center text-sm text-fg-3">Nothing matches “{q}”.</p>}
            {groups.map(([g, cs]) => (
              <div key={g} role="group" aria-label={g} className="pb-1.5 last:pb-0">
                <div className="px-2.5 pb-1 pt-2 text-xs font-medium text-fg-4">{g}</div>
                {cs.map((c) => {
                  idx++;
                  const i = idx;
                  const on = i === active;
                  return (
                    <div
                      key={c.id}
                      id={`cmd-${c.id}`}
                      data-idx={i}
                      role="option"
                      aria-selected={on}
                      onMouseMove={() => !on && setActive(i)}
                      onClick={() => run(c)}
                      className={cn(
                        "flex h-10 pointer-coarse:h-11 cursor-default select-none items-center gap-3 rounded-lg px-2.5 text-sm",
                        on ? "bg-surface-2 text-fg" : "text-fg-2",
                      )}
                    >
                      <c.icon className={cn("size-4 shrink-0", on ? "text-fg" : "text-fg-3")} aria-hidden />
                      <span className="min-w-0 flex-1 truncate font-medium">{c.label}</span>
                      {c.hint && <span className="max-w-[40%] shrink-0 truncate text-xs text-fg-3">{c.hint}</span>}
                      {on && <ArrowRight className="size-3.5 shrink-0 text-fg-3" aria-hidden />}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-4 border-t border-border bg-surface-2/50 px-4 py-2.5 text-xs text-fg-3">
            <span className="flex items-center gap-1.5"><Kbd>↑</Kbd><Kbd>↓</Kbd>to move</span>
            <span className="flex items-center gap-1.5"><Kbd><CornerDownLeft className="size-3" /></Kbd>to open</span>
            <span className="ml-auto flex items-center gap-1.5"><Kbd>⌘</Kbd><Kbd>K</Kbd>to toggle</span>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] border border-border bg-surface px-1 font-sans text-[11px] font-medium text-fg-3 shadow-xs", className)}>
      {children}
    </kbd>
  );
}
