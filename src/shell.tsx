import {
  Activity,
  AlertTriangle,
  Boxes,
  Building2,
  CalendarClock,
  ChartColumn,
  ChevronsUpDown,
  Coins,
  Eye,
  Cpu,
  Gauge,
  Globe,
  Hammer,
  LayoutDashboard,
  Laptop,
  Layers,
  LogOut,
  Menu as MenuIcon,
  Monitor,
  Moon,
  Network,
  Receipt,
  Repeat,
  Server,
  Settings,
  ShieldCheck,
  SquareTerminal,
  Sun,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Logo, Wordmark } from "./components/logo";
import { Button } from "./components/ui/button";
import { Sheet } from "./components/ui/dialog";
import { Menu, MenuContent, MenuLabel, MenuRadioGroup, MenuRadioItem, MenuItem, MenuSeparator, MenuTrigger } from "./components/ui/menu";
import { credits } from "./format";
import { runway } from "./lib/credits";
import type { ThemePref } from "./lib/theme";
import { cn } from "./lib/utils";
import { inOrg, maintainsServers, orgRoleName, runsOrg, useSession } from "./session";

export { Logo };

// The theme lives above the router (the toaster needs it too); the account
// menu changes it.
export const ThemeCtx = createContext<{ pref: ThemePref; setPref: (p: ThemePref) => void }>({ pref: "system", setPref: () => {} });

interface Item {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

// Shell: the sidebar, grouped by what you do. Everyone deploys. In the
// community cloud people also provide machines and earn credits; in an
// organization, servers join with the CLI and their person's key: its admin
// runs every server and person, a server maintainer their own servers, and
// nobody pays. The platform admin also runs everything, and can switch to
// user view to see the dashboard as a normal account does.
export function Shell({ children }: { children: ReactNode }) {
  const { me, cloud } = useSession();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  if (!me) return null;
  return (
    <div className="flex min-h-full">
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-border bg-bg lg:flex">
        <Sidebar />
      </aside>
      <Sheet open={open} onOpenChange={setOpen} title="Navigation">
        <Sidebar />
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-bg px-4 lg:hidden">
          <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label="Open navigation">
            <MenuIcon />
          </Button>
          <Link to="/" className="flex items-center rounded-md" aria-label="Meshly home">
            <Wordmark className="h-[22px]" />
          </Link>
        </header>
        <UserViewBar />
        <CreditsBar />
        <main className="min-w-0 flex-1">
          {/* Remount pages when the cloud changes, so their data reloads. */}
          <div key={cloud} className="mx-auto flex w-full max-w-[1160px] flex-col gap-8 px-4 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

function Sidebar() {
  const { me } = useSession();
  const u = me!.user;
  const org = inOrg(u);
  const groups: [string, Item[]][] = [
    ["Deploy", [
      { to: "/deploy", label: "Deployments", icon: Boxes },
      { to: "/jobs", label: "Jobs", icon: CalendarClock },
      { to: "/vps", label: "VPS", icon: SquareTerminal },
    ]],
  ];
  if (runsOrg(u))
    groups.push([
      "Organization",
      [
        { to: "/org", label: "Overview", icon: LayoutDashboard, end: true },
        { to: "/org/servers", label: "Servers", icon: Server },
        { to: "/org/members", label: "Members", icon: Users },
        { to: "/org/consumers", label: "Consumers", icon: UserRound },
        { to: "/org/deployments", label: "All deployments", icon: Layers },
        { to: "/org/usage", label: "Usage", icon: ChartColumn },
      ],
    ]);
  if (maintainsServers(u)) groups.push(["Organization", [{ to: "/servers", label: "My servers", icon: Server }]]);
  if (!org) groups.push(["Provide", [{ to: "/provide", label: "Machines", icon: Laptop }]]);
  if (!runsOrg(u))
    groups.push([
      "Account",
      [...(!org ? [{ to: "/credits", label: "Credits", icon: Coins }] : []), { to: "/usage", label: "Usage", icon: Activity }],
    ]);
  if (u.is_admin)
    groups.push([
      "Platform",
      [
        { to: "/admin", label: "Overview", icon: Gauge, end: true },
        { to: "/admin/capacity", label: "Capacity", icon: Cpu },
        { to: "/admin/builders", label: "Builders", icon: Hammer },
        { to: "/admin/gateways", label: "Gateways", icon: Network },
        { to: "/admin/deployments", label: "Deployments", icon: Layers },
        { to: "/admin/leases", label: "Leases", icon: Receipt },
        { to: "/admin/usage", label: "Usage", icon: ChartColumn },
        { to: "/admin/failovers", label: "Failovers", icon: Repeat },
        { to: "/admin/users", label: "People", icon: Users },
        { to: "/admin/orgs", label: "Organizations", icon: Building2 },
      ],
    ]);
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center px-4">
        <Link to="/" className="flex items-center rounded-md" aria-label="Meshly home">
          <Wordmark className="h-[22px]" />
        </Link>
      </div>
      <div className="px-3 pb-2">
        <CloudSwitcher />
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.map(([title, items]) => (
          <div key={title} className="pt-4">
            <div className="px-2 pb-1.5 text-xs font-medium text-fg-3">{title}</div>
            <ul className="flex flex-col gap-px">
              {items.map((it) => (
                <li key={it.to}>
                  <NavLink
                    to={it.to}
                    end={it.end}
                    className={({ isActive }) =>
                      cn(
                        "flex h-8 items-center gap-2.5 rounded-md px-2 text-sm font-medium transition-colors duration-100 pointer-coarse:h-11",
                        isActive ? "bg-accent-soft text-accent-fg" : "text-fg-2 hover:bg-surface-2 hover:text-fg",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <it.icon className={cn("size-4 shrink-0", isActive ? "text-accent-fg" : "text-fg-3")} strokeWidth={isActive ? 2.2 : 1.8} aria-hidden />
                        {it.label}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex flex-col gap-2 border-t border-border p-3">
        {!org && (
          <Link to="/credits" className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-surface-2">
            <span className="flex items-center gap-2 text-fg-2">
              <Coins className="size-4 text-fg-3" aria-hidden />
              Credits
            </span>
            <span className={cn("font-semibold tnum", runway(me!.credits).low ? "text-warn-fg" : "text-fg")}>{credits(me!.credits.balance)}</span>
          </Link>
        )}
        <AccountMenu />
      </div>
    </div>
  );
}

const cloudIcon = (c: string) => (c === "all" ? Layers : c === "community" || !c ? Globe : Building2);

// CloudSwitcher: the platform admin picks which cloud to look at; everyone
// else sees the one they belong to.
function CloudSwitcher() {
  const { me, orgs, cloud, switchCloud } = useSession();
  const u = me!.user;
  if (!u.is_admin) {
    const Icon = inOrg(u) ? Building2 : Globe;
    return (
      <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface px-2.5 py-2 shadow-xs">
        <CloudIcon icon={Icon} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">{u.org_name || "Community cloud"}</span>
          <span className="truncate text-xs text-fg-3">{inOrg(u) ? orgRoleName(u) : "Open to everyone"}</span>
        </div>
      </div>
    );
  }
  const name = cloud === "all" ? "All clouds" : cloud === "community" ? "Community cloud" : orgs.find((o) => o.id === cloud)?.name ?? "Organization";
  return (
    <Menu>
      <MenuTrigger asChild>
        <button className="press flex w-full items-center gap-2.5 rounded-lg border border-border bg-surface px-2.5 py-2 text-left shadow-xs hover:border-border-strong data-[state=open]:border-border-strong">
          <CloudIcon icon={cloudIcon(cloud)} />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium">{name}</span>
            <span className="truncate text-xs text-fg-3">Platform admin</span>
          </div>
          <ChevronsUpDown className="size-4 shrink-0 text-fg-3" aria-hidden />
        </button>
      </MenuTrigger>
      <MenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-56">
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

function CloudIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-2 text-fg-2">
      <Icon className="size-4" aria-hidden />
    </span>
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
// so it never runs out unnoticed.
function CreditsBar() {
  const { me } = useSession();
  if (!me || inOrg(me.user)) return null;
  const r = runway(me.credits);
  if (!r.low) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-warn/30 bg-warn-soft px-4 py-2 text-sm sm:px-8 lg:px-10">
      <AlertTriangle className="size-4 shrink-0 text-warn-fg" aria-hidden />
      <span className="min-w-0 flex-1 basis-56 text-fg">
        <span className="font-medium">{r.out ? "Your credits have run out." : `Your credits run out in about ${r.left}.`}</span>{" "}
        <span className="text-fg-2">
          {r.spend > 0 ? `Your apps spend ${credits(r.spend)} an hour${r.earn > 0 ? ` and your machines earn ${credits(r.earn)}` : ""}. ` : ""}
          Share a machine to earn more{r.spend > 0 ? ", or stop apps you don't need" : ""}.
        </span>
      </span>
      <Button size="sm" variant="secondary" asChild>
        <Link to="/provide/add"><Laptop />Share a machine</Link>
      </Button>
    </div>
  );
}

function AccountMenu() {
  const { me, logout, platformAdmin, userView } = useSession();
  const switchView = useSwitchView();
  const navigate = useNavigate();
  const { pref, setPref } = useContext(ThemeCtx);
  const u = me!.user;
  return (
    <Menu>
      <MenuTrigger asChild>
        <button className="press flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-surface-2 data-[state=open]:bg-surface-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-3 text-xs font-semibold text-fg-2" aria-hidden>
            {initials(u.name)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium">{u.name}</span>
            <span className="truncate text-xs text-fg-3">{u.email}</span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-fg-3" aria-hidden />
        </button>
      </MenuTrigger>
      <MenuContent side="top" align="start" className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-56">
        {inOrg(u) && <MenuLabel className="truncate font-normal">{orgRoleName(u)} in {u.org_name}</MenuLabel>}
        {u.is_admin && <MenuLabel className="truncate font-normal">Platform admin</MenuLabel>}
        <MenuItem onSelect={() => navigate("/account")}><Settings />Account</MenuItem>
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
