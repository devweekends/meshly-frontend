import {
  AlertTriangle,
  Building2,
  ChevronDown,
  ChevronsUpDown,
  Coins,
  Compass,
  Eye,
  Globe,
  Laptop,
  Layers,
  LifeBuoy,
  LogOut,
  MailCheck,
  Menu as MenuIcon,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Slash,
  Sun,
} from "lucide-react";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api } from "./api";
import { CommandPalette, Kbd, useCommandPalette } from "./components/command";
import { Backdrop } from "./components/dither-field";
import { Logo } from "./components/logo";
import { createItems, navGroups, pageNames, sectionOf, type NavItem } from "./components/nav";
import { Button } from "./components/ui/button";
import { Sheet } from "./components/ui/dialog";
import { Menu, MenuContent, MenuLabel, MenuRadioGroup, MenuRadioItem, MenuItem, MenuSeparator, MenuTrigger } from "./components/ui/menu";
import { Tooltip } from "./components/ui/tooltip";
import { credits } from "./format";
import { lastsFor, runway } from "./lib/credits";
import { supportEmail } from "./lib/support";
import { ThemeCtx } from "./lib/theme-ctx";
import type { ThemePref } from "./lib/theme";
import { useTour } from "./lib/tour";
import { cn } from "./lib/utils";
import { cloudName, inOrg, orgRoleName, useSession } from "./session";

export { Logo };

export { ThemeCtx };

// Shell, in the manner of the Cloudflare dashboard: a light sidebar with the
// account switcher, Quick search (⌘K) and the pages grouped by what you do,
// which folds to icons; a white header with where you are, "Add", credits
// and your account; then the page and a row of links under it.
export function Shell({ children }: { children: ReactNode }) {
  const { me, cloud } = useSession();
  const [open, setOpen] = useState(false);
  const [narrow, setNarrow] = useNarrowSidebar();
  const palette = useCommandPalette();
  const loc = useLocation();
  const startTour = useTour(me);
  useEffect(() => setOpen(false), [loc.pathname]);
  if (!me) return null;
  return (
    <div className="relative isolate flex min-h-full">
      <Backdrop calm view={loc.pathname} />
      <aside className={cn("sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-sidebar lg:flex", narrow ? "w-[60px]" : "w-[248px]")}>
        <Sidebar narrow={narrow} onNarrow={setNarrow} onSearch={() => palette.setOpen(true)} />
      </aside>
      <Sheet open={open} onOpenChange={setOpen} title="Navigation">
        <Sidebar onSearch={() => { setOpen(false); palette.setOpen(true); }} />
      </Sheet>
      <CommandPalette open={palette.open} onOpenChange={palette.setOpen} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onMenu={() => setOpen(true)} onSearch={() => palette.setOpen(true)} onTour={startTour} />
        <UserViewBar />
        <CreditsBar />
        <main className="min-w-0 flex-1">
          {/* Remount pages when the cloud changes, so their data reloads. */}
          <div key={cloud} className="mx-auto flex w-full max-w-[1320px] flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </div>
        </main>
        <AppFooter />
      </div>
    </div>
  );
}

// useNarrowSidebar: whether the sidebar is folded to icons, kept in this browser.
function useNarrowSidebar(): [boolean, (v: boolean) => void] {
  const [narrow, set] = useState(() => {
    try {
      return localStorage.getItem("navNarrow") === "1";
    } catch {
      return false;
    }
  });
  return [
    narrow,
    (v: boolean) => {
      set(v);
      try {
        localStorage.setItem("navNarrow", v ? "1" : "0");
      } catch {
        /* storage blocked: lasts this visit */
      }
    },
  ];
}

// TopBar: the breadcrumb (cloud, section, page), then "Add", credits, the
// theme and your account. On a phone it also opens the navigation.
function TopBar({ onMenu, onSearch, onTour }: { onMenu: () => void; onSearch: () => void; onTour: () => void }) {
  const { me } = useSession();
  return (
    <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-glass px-3 backdrop-blur-md sm:px-4 lg:px-6">
      <Button data-tour="menu" variant="ghost" size="icon-sm" className="lg:hidden" onClick={onMenu} aria-label="Open navigation">
        <MenuIcon />
      </Button>
      <Link to="/" className="flex items-center rounded-md lg:hidden" aria-label="Meshly home">
        <Logo className="size-6" />
      </Link>
      <Breadcrumbs />
      <div className="ml-auto flex items-center gap-1.5">
        <Button data-tour="search" variant="ghost" size="icon-sm" className="lg:hidden" onClick={onSearch} aria-label="Search">
          <Search />
        </Button>
        <NewMenu />
        {!inOrg(me!.user) && <CreditsPill />}
        <ThemeToggle />
        <AccountMenu onTour={onTour} />
      </div>
    </header>
  );
}

// CreditsPill: the balance, always in view; amber when it runs low.
function CreditsPill() {
  const { me } = useSession();
  const r = runway(me!.credits);
  return (
    <Tooltip content={r.spend > 0 ? (r.out ? "Your credits have run out" : lastsFor(r, (left) => `About ${left} left at today's spend`)) : "Your credits"}>
      <Link
        to="/credits"
        data-tour="credits"
        className={cn(
          "press hidden h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium tnum sm:flex",
          r.low ? "border-warn/40 bg-warn-soft text-warn-fg" : "border-border bg-surface text-fg-2 hover:border-border-strong hover:text-fg",
        )}
      >
        <Coins className="size-3.5" aria-hidden />
        {credits(me!.credits.balance)}
      </Link>
    </Tooltip>
  );
}

// AppFooter: the links every Cloudflare page ends with.
function AppFooter() {
  return (
    <footer className="border-t border-border px-4 py-4 text-xs text-fg-3 sm:px-6 lg:px-8">
      <div data-quiet className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center gap-x-5 gap-y-2">
        <Link to="/" className="hover:text-fg">Meshly</Link>
        <Link to="/terms" className="hover:text-fg">Terms</Link>
        <Link to="/privacy" className="hover:text-fg">Privacy</Link>
        <Link to="/activate" className="hover:text-fg">Activate a device</Link>
        <a href={`mailto:${supportEmail}`} className="hover:text-fg">Get help</a>
        <span className="ml-auto">© {new Date().getFullYear()} Meshly</span>
      </div>
    </footer>
  );
}

// Breadcrumbs: the cloud you look at, the section you are in, and the thing
// you have open, each a step back.
function Breadcrumbs() {
  const { me, cloud, orgs } = useSession();
  const { pathname } = useLocation();
  const u = me!.user;
  const at = sectionOf(navGroups(u), pathname);
  const section = at?.item;
  const rest = at ? pathname.slice(at.page.to.length).replace(/^\//, "") : "";
  // Past the section: one of its tabs, or the thing you have open.
  const tab = at && at.page.to !== at.item.to ? at.page.label : undefined;
  const leaf = pageNames[pathname] ?? (rest ? decodeURIComponent(rest.split("/")[0]) : tab);
  const scope = u.is_admin ? cloudName(cloud, orgs) : u.org_name || "Community cloud";
  const ScopeIcon = u.is_admin ? cloudIcon(cloud) : inOrg(u) ? Building2 : Globe;
  const sep = <Slash className="size-3.5 shrink-0 -rotate-[20deg] text-border-strong" aria-hidden />;
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
      <span className="hidden min-w-0 items-center gap-2 text-fg-2 sm:flex">
        <span className="flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-surface-2 ring-1 ring-border">
          <ScopeIcon className="size-3 text-fg-2" aria-hidden />
        </span>
        <span className="truncate font-medium">{scope}</span>
      </span>
      {section && (
        <>
          <span className="hidden sm:contents">{sep}</span>
          {leaf ? (
            <Link to={section.to} className="truncate rounded-sm text-fg-3 hover:text-fg">{section.label}</Link>
          ) : (
            <span className="truncate font-medium text-fg" aria-current="page">{section.label}</span>
          )}
        </>
      )}
      {leaf && (
        <>
          {section ? sep : <span className="hidden sm:contents">{sep}</span>}
          <span className="truncate font-medium text-fg" aria-current="page">{leaf}</span>
        </>
      )}
    </nav>
  );
}

function ThemeToggle() {
  const { pref, setPref } = useContext(ThemeCtx);
  const Icon = pref === "dark" ? Moon : pref === "light" ? Sun : Monitor;
  return (
    <Menu>
      <Tooltip content="Theme">
        <MenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Theme">
            <Icon />
          </Button>
        </MenuTrigger>
      </Tooltip>
      <MenuContent align="end" className="min-w-40">
        <MenuRadioGroup value={pref} onValueChange={(v) => setPref(v as ThemePref)}>
          <MenuRadioItem value="system"><Monitor />System</MenuRadioItem>
          <MenuRadioItem value="light"><Sun />Light</MenuRadioItem>
          <MenuRadioItem value="dark"><Moon />Dark</MenuRadioItem>
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

// NewMenu: "Add", everything you can start, one click from any page.
function NewMenu() {
  const { me } = useSession();
  const navigate = useNavigate();
  const items = createItems(me!);
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button data-tour="add" size="sm" className="gap-1.5 pl-2.5 pr-2">
          <Plus />
          <span className="hidden sm:inline">Add</span>
          <ChevronDown className="!size-3.5 opacity-70" />
        </Button>
      </MenuTrigger>
      <MenuContent align="end" className="min-w-56">
        {items.map((it, i) => (
          <div key={it.to}>
            {i > 0 && (it.to === "/vps/keys" || it.to === "/provide/add") && <MenuSeparator />}
            <MenuItem onSelect={() => navigate(it.to)}><it.icon />{it.label}</MenuItem>
          </div>
        ))}
      </MenuContent>
    </Menu>
  );
}

// Sidebar: the account switcher, search, and the pages. Folded
// ("narrow") it keeps only icons, each named in a tooltip.
function Sidebar({ narrow = false, onNarrow, onSearch }: { narrow?: boolean; onNarrow?: (v: boolean) => void; onSearch: () => void }) {
  const { me } = useSession();
  const groups = navGroups(me!.user);
  const { pathname } = useLocation();
  const [closed, toggle] = useClosedGroups();
  const current = sectionOf(groups, pathname)?.item;
  // The list can be longer than the window: keep the page you are on in view.
  const list = useRef<HTMLElement>(null);
  useEffect(() => { list.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" }); }, [pathname]);
  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-14 shrink-0 items-center border-b border-border", narrow ? "justify-center" : "px-3")}>
        <CloudSwitcher narrow={narrow} />
      </div>
      <div className={cn("pt-3", narrow ? "flex justify-center" : "px-3")}>
        {narrow ? (
          <Tooltip content="Search ⌘K" side="right">
            <Button data-tour="search" variant="ghost" size="icon-sm" onClick={onSearch} aria-label="Search">
              <Search />
            </Button>
          </Tooltip>
        ) : (
          <button
            data-tour="search"
            onClick={onSearch}
            className="press flex h-9 w-full items-center gap-2 rounded-md border border-border bg-surface pl-2.5 pr-1.5 text-sm text-fg-3 shadow-xs hover:border-border-strong hover:text-fg-2"
          >
            <Search className="size-4" aria-hidden />
            <span className="flex-1 text-left">Search</span>
            <span className="flex gap-0.5"><Kbd>⌘</Kbd><Kbd>K</Kbd></span>
          </button>
        )}
      </div>
      <nav ref={list} aria-label="Main" className={cn("flex-1 overflow-y-auto pb-4", narrow ? "px-2.5" : "px-3")}>
        {groups.map(([title, items], gi) => {
          // The group you are in stays open, so the page you are on is always in view.
          const here = items.some((it) => it.to === current?.to);
          const open = narrow || here || !closed.has(title);
          return (
            <div key={title + gi} data-tour={`nav-${title.toLowerCase()}`} className={cn(narrow ? "mt-3 border-t border-border pt-3 first:mt-0 first:border-0" : "pt-5")}>
              {!narrow && (
                <button
                  type="button"
                  onClick={() => !here && toggle(title)}
                  aria-expanded={open}
                  className={cn("group/h mb-1 flex h-6 w-full items-center justify-between rounded-md px-2 text-xs font-medium text-fg-3 pointer-coarse:h-11", !here && "hover:text-fg")}
                >
                  {title}
                  {!here && <ChevronDown className={cn("size-3.5 opacity-0 transition-[transform,opacity] duration-150 group-hover/h:opacity-100", !open && "-rotate-90 opacity-100")} aria-hidden />}
                </button>
              )}
              {open && (
                <ul className="flex flex-col gap-0.5">
                  {items.map((it) => (
                    <li key={it.to}>
                      <NavRow item={it} narrow={narrow} active={it.to === current?.to} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
      {onNarrow && (
        <div className={cn("border-t border-border p-2.5", narrow && "flex justify-center")}>
          <Tooltip content={narrow ? "Expand sidebar" : "Collapse sidebar"} side="right">
            <button
              onClick={() => onNarrow(!narrow)}
              className={cn("press flex h-8 items-center gap-2 rounded-md text-sm text-fg-3 hover:bg-surface-3/60 hover:text-fg", narrow ? "w-8 justify-center" : "w-full px-2")}
              aria-label={narrow ? "Expand sidebar" : "Collapse sidebar"}
            >
              {narrow ? <PanelLeftOpen className="size-4" aria-hidden /> : <PanelLeftClose className="size-4" aria-hidden />}
              {!narrow && "Collapse"}
            </button>
          </Tooltip>
        </div>
      )}
    </div>
  );
}

function NavRow({ item: it, narrow, active }: { item: NavItem; narrow: boolean; active: boolean }) {
  const link = (
    <Link
      to={it.to}
      aria-current={active ? "page" : undefined}
      aria-label={narrow ? it.label : undefined}
      className={cn(
        "group flex h-8 items-center gap-2.5 rounded-md text-sm transition-colors duration-100 pointer-coarse:h-11",
        narrow ? "w-8 justify-center" : "px-2",
        active ? "bg-surface-3/80 font-medium text-fg" : "text-fg-2 hover:bg-surface-3/50 hover:text-fg",
      )}
    >
      <it.icon className={cn("size-4 shrink-0", active ? "text-fg" : "text-fg-3 group-hover:text-fg-2")} strokeWidth={active ? 2.1 : 1.8} aria-hidden />
      {!narrow && it.label}
    </Link>
  );
  return narrow ? <Tooltip content={it.label} side="right">{link}</Tooltip> : link;
}

// useClosedGroups: the sidebar groups folded away, kept in this browser.
function useClosedGroups(): [Set<string>, (g: string) => void] {
  const [closed, setClosed] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem("navClosed") ?? "[]"));
    } catch {
      return new Set();
    }
  });
  const toggle = (g: string) =>
    setClosed((c) => {
      const n = new Set(c);
      if (n.has(g)) n.delete(g);
      else n.add(g);
      try {
        localStorage.setItem("navClosed", JSON.stringify([...n]));
      } catch {
        /* storage blocked: lasts this visit */
      }
      return n;
    });
  return [closed, toggle];
}

const cloudIcon = (c: string) => (c === "all" ? Layers : c === "community" || !c ? Globe : Building2);

// CloudSwitcher: the account row at the top of the sidebar. The platform
// admin picks which cloud to look at; everyone else sees the one they
// belong to.
function CloudSwitcher({ narrow }: { narrow: boolean }) {
  const { me, orgs, cloud, switchCloud } = useSession();
  const u = me!.user;
  const name = u.is_admin
    ? cloud === "all" ? "All clouds" : cloud === "community" ? "Community cloud" : orgs.find((o) => o.id === cloud)?.name ?? "Organization"
    : u.org_name || "Community cloud";
  const role = u.is_admin ? "Platform admin" : inOrg(u) ? orgRoleName(u) : "Open to everyone";
  const row = (
    <>
      <Logo className="size-6" />
      {!narrow && (
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate text-sm font-semibold text-fg">{name}</span>
          <span className="truncate text-xs text-fg-3">{role}</span>
        </span>
      )}
    </>
  );
  if (!u.is_admin)
    return (
      <Link to="/" className={cn("flex min-w-0 items-center gap-2.5 rounded-md", narrow ? "p-1" : "w-full px-1.5 py-1")} aria-label="Meshly home">
        {row}
      </Link>
    );
  return (
    <Menu>
      <MenuTrigger asChild>
        <button className={cn("press flex min-w-0 items-center gap-2.5 rounded-md text-left hover:bg-surface-3/60 data-[state=open]:bg-surface-3/60", narrow ? "p-1.5" : "w-full px-1.5 py-1")} aria-label={narrow ? `${name}: switch cloud` : undefined}>
          {row}
          {!narrow && <ChevronsUpDown className="size-4 shrink-0 text-fg-3" aria-hidden />}
        </button>
      </MenuTrigger>
      <MenuContent align="start" className="min-w-60">
        <MenuLabel>Look at</MenuLabel>
        <MenuRadioGroup value={cloud} onValueChange={switchCloud}>
          <MenuRadioItem value="all"><Layers />All clouds</MenuRadioItem>
          <MenuRadioItem value="community"><Globe />Community cloud</MenuRadioItem>
          {orgs.length > 0 && <MenuSeparator />}
          {orgs.length > 0 && <MenuLabel>Organizations</MenuLabel>}
          {orgs.map((o) => (
            <MenuRadioItem key={o.id} value={o.id}><Building2 /><span className="truncate">{o.name}</span></MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

// useSwitchView moves the platform admin between user view and admin view, to
// where each starts: their own home, or the Platform overview.
function useSwitchView() {
  const { setUserView } = useSession();
  const navigate = useNavigate();
  return (on: boolean) => {
    setUserView(on);
    navigate(on ? "/" : "/admin");
  };
}

// UserViewBar: while the platform admin sees the dashboard as a normal account
// does, this says so and takes them back.
function UserViewBar() {
  const { userView } = useSession();
  const switchView = useSwitchView();
  if (!userView) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-accent-soft px-4 py-2 text-sm sm:px-8 lg:px-10">
      <Eye className="size-4 shrink-0 text-accent-fg" aria-hidden />
      <span className="min-w-0 flex-1 basis-56 text-fg">
        <span className="font-medium">User view.</span> <span className="text-fg-2">You see what a normal account sees. You are still the platform admin.</span>
      </span>
      <Button size="sm" variant="secondary" onClick={() => switchView(false)}>
        <ShieldCheck />
        Back to admin view
      </Button>
    </div>
  );
}

// CreditsBar: on every page while a community balance runs low (decision 0030),
// so it never runs out unnoticed, and once it has, what stops and when
// (the stop at zero, decision 0052).
function CreditsBar() {
  const { me } = useSession();
  if (!me || inOrg(me.user)) return null;
  if (me.user.credits_held) return <ConfirmEmailBar />;
  const r = runway(me.credits);
  const b = me.billing ?? {};
  if (!r.low && !b.held_at && !b.out_since) return null;
  const at = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const [head, body] = b.held_at
    ? ["Your credits have run out, so your apps are paused and your VPSs are off.",
      "Nothing was deleted. Add credits and they start again by themselves within a minute."]
    : r.out || b.out_since
      ? ["Your credits have run out.",
        `Sandboxes have ended and nothing new can start.${b.hold_at && b.hold_at > Date.now() ? ` Apps pause and VPSs power off at ${at(b.hold_at)} unless you add credits.` : ""}`]
      : [`Your credits run out in about ${r.left}.`,
        `${r.spend > 0 ? `What you run spends ${credits(r.spend)} an hour${r.earn > 0 ? ` and your machines earn ${credits(r.earn)}` : ""}. ` : ""}At zero, sandboxes end and an hour later apps pause.`];
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-warn/30 bg-warn-soft px-4 py-2 text-sm sm:px-8 lg:px-10">
      <AlertTriangle className="size-4 shrink-0 text-warn-fg" aria-hidden />
      <span className="min-w-0 flex-1 basis-56 text-fg">
        <span className="font-medium">{head}</span> <span className="text-fg-2">{body}</span>
      </span>
      <Button size="sm" asChild>
        <Link to="/credits"><Coins />Add credits</Link>
      </Button>
      <Button size="sm" variant="secondary" asChild>
        <Link to="/provide/add"><Laptop />Share a machine</Link>
      </Button>
    </div>
  );
}

// ConfirmEmailBar: the free credits of a new account wait until its email is
// confirmed (decision 0078). It goes by itself once the link is used, on
// whatever device.
function ConfirmEmailBar() {
  const { me } = useSession();
  const [busy, setBusy] = useState(false);
  const again = async () => {
    setBusy(true);
    try {
      await api("/api/v1/me/email/confirm", { method: "POST" });
      toast.success("Sent. Look in your spam folder too.");
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-accent-soft px-4 py-2 text-sm sm:px-8 lg:px-10">
      <MailCheck className="size-4 shrink-0 text-accent-fg" aria-hidden />
      <span className="min-w-0 flex-1 basis-56 text-fg">
        <span className="font-medium">Confirm your email to get your free credits.</span>{" "}
        <span className="text-fg-2 [overflow-wrap:anywhere]">We sent a link to {me!.user.email}. You need credits to start anything.</span>
      </span>
      <Button size="sm" variant="secondary" loading={busy} onClick={again}>Send it again</Button>
      <Button size="sm" variant="secondary" asChild><Link to="/account">Change email</Link></Button>
    </div>
  );
}

function AccountMenu({ onTour }: { onTour: () => void }) {
  const { me, logout, platformAdmin, userView } = useSession();
  const switchView = useSwitchView();
  const navigate = useNavigate();
  const { pref, setPref } = useContext(ThemeCtx);
  const touring = useRef(false);
  const u = me!.user;
  // The closing menu hands the focus back to its button: the tour starts after
  // that, or its card would lose the focus and the keyboard with it.
  const menuClosed = () => {
    if (touring.current) onTour();
    touring.current = false;
  };
  return (
    <Menu>
      <MenuTrigger asChild>
        <button data-tour="account" className="press flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-bg hover:ring-2 hover:ring-border-strong data-[state=open]:ring-2 data-[state=open]:ring-border-strong" aria-label="Your account">
          <span className="flex size-8 items-center justify-center rounded-full bg-surface-3 text-[11px] font-medium text-fg-2" aria-hidden>
            {initials(u.name)}
          </span>
        </button>
      </MenuTrigger>
      <MenuContent align="end" className="w-64" onCloseAutoFocus={menuClosed}>
        <div className="flex flex-col px-2 py-1.5">
          <span className="truncate text-sm font-medium text-fg">{u.name}</span>
          <span className="truncate text-xs text-fg-3">{u.email}</span>
        </div>
        <MenuSeparator />
        {inOrg(u) && <MenuLabel className="truncate font-normal">{orgRoleName(u)} in {u.org_name}</MenuLabel>}
        {u.is_admin && <MenuLabel className="truncate font-normal">Platform admin</MenuLabel>}
        <MenuItem onSelect={() => navigate("/account")}><Settings />Account</MenuItem>
        <MenuItem onSelect={() => { window.location.href = `mailto:${supportEmail}`; }}><LifeBuoy />Get help</MenuItem>
        <MenuItem onSelect={() => { touring.current = true; }}><Compass />Take the tour</MenuItem>
        <MenuSeparator />
        <MenuLabel>Theme</MenuLabel>
        <MenuRadioGroup value={pref} onValueChange={(v) => setPref(v as ThemePref)}>
          <MenuRadioItem value="system" onSelect={(e) => e.preventDefault()}><Monitor />System</MenuRadioItem>
          <MenuRadioItem value="light" onSelect={(e) => e.preventDefault()}><Sun />Light</MenuRadioItem>
          <MenuRadioItem value="dark" onSelect={(e) => e.preventDefault()}><Moon />Dark</MenuRadioItem>
        </MenuRadioGroup>
        <MenuSeparator />
        {platformAdmin && (
          <>
            {userView ? (
              <MenuItem onSelect={() => switchView(false)}><ShieldCheck />Back to admin view</MenuItem>
            ) : (
              <MenuItem onSelect={() => switchView(true)}><Eye />Switch to user view</MenuItem>
            )}
            <MenuSeparator />
          </>
        )}
        <MenuItem onSelect={logout}><LogOut />Log out</MenuItem>
      </MenuContent>
    </Menu>
  );
}
