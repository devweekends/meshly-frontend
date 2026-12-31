import {
  Activity,
  Banknote,
  Bot,
  Boxes,
  Building2,
  CalendarClock,
  ChartColumn,
  Coins,
  FlaskConical,
  Gauge,
  GitBranch,
  Hammer,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Laptop,
  Layers,
  Network,
  Receipt,
  Repeat,
  Server,
  SquareTerminal,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Account, Me } from "../api";
import { inOrg, maintainsServers, runsOrg } from "../session";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  keywords?: string; // other words the command menu finds it by
  tabs?: NavItem[]; // pages of one section, shown as tabs on it; the first is the section's own
}

// navGroups: the sidebar, grouped by what you do. Everyone deploys. In the
// community cloud people also provide machines and earn credits; in an
// organization, servers join with the CLI and their person's key: its admin
// runs every server and person, a server maintainer their own servers, and
// nobody pays. The platform admin also runs everything: that comes first for
// them, in six sections whose related pages are tabs, and their own things are
// called theirs. The command menu offers the same pages.
export function navGroups(u: Account): [string, NavItem[]][] {
  const org = inOrg(u), admin = u.is_admin;
  const groups: [string, NavItem[]][] = [];
  if (admin)
    groups.push([
      "Platform",
      [
        { to: "/admin", label: "Overview", icon: Gauge, end: true },
        {
          to: "/admin/capacity", label: "Machines", icon: Server,
          tabs: [
            { to: "/admin/capacity", label: "All machines", icon: Server, keywords: "capacity" },
            { to: "/admin/builders", label: "Builders", icon: Hammer },
            { to: "/admin/gateways", label: "Gateways", icon: Network },
          ],
        },
        {
          to: "/admin/deployments", label: "Apps", icon: Layers,
          tabs: [
            { to: "/admin/deployments", label: "All apps", icon: Layers, keywords: "deployments" },
            { to: "/admin/failovers", label: "Failovers", icon: Repeat },
          ],
        },
        { to: "/admin/labs", label: "Labs", icon: FlaskConical },
        {
          to: "/admin/users", label: "People", icon: Users,
          tabs: [
            { to: "/admin/users", label: "Everyone", icon: Users, keywords: "people users accounts" },
            { to: "/admin/orgs", label: "Organizations", icon: Building2 },
            { to: "/admin/requests", label: "Requests", icon: Inbox, keywords: "use cases form contact" },
          ],
        },
        {
          to: "/admin/payments", label: "Billing", icon: Banknote,
          tabs: [
            { to: "/admin/payments", label: "Payments", icon: Banknote },
            { to: "/admin/leases", label: "Leases", icon: Receipt },
            { to: "/admin/usage", label: "Usage", icon: ChartColumn, keywords: "all usage" },
          ],
        },
      ],
    ]);
  groups.push(["Deploy", [
    { to: "/deploy", label: "Deployments", icon: Boxes },
    { to: "/jobs", label: "Jobs", icon: CalendarClock },
    { to: "/vps", label: "VPS", icon: SquareTerminal },
    { to: "/sandboxes", label: "Sandboxes", icon: Bot },
  ]]);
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
  const machines: NavItem[] = org ? [] : [{ to: "/provide", label: admin ? "My machines" : "Machines", icon: Laptop }];
  if (machines.length && !admin) groups.push(["Provide", machines]);
  if (!runsOrg(u))
    groups.push([
      "Account",
      [
        ...(admin ? machines : []),
        ...(!org ? [{ to: "/credits", label: admin ? "My credits" : "Credits", icon: Coins }] : []),
        { to: "/usage", label: admin ? "My usage" : "Usage", icon: Activity },
      ],
    ]);
  return groups;
}

// sectionOf: the sidebar entry a page sits under, and which of its tabs: the
// longest address that starts the page's own.
export function sectionOf(groups: [string, NavItem[]][], pathname: string): { item: NavItem; page: NavItem } | undefined {
  return groups
    .flatMap(([, items]) => items.flatMap((item) => (item.tabs ?? [item]).map((page) => ({ item, page }))))
    .filter(({ page: p }) => pathname === p.to || (!p.end && pathname.startsWith(p.to + "/")))
    .sort((a, b) => b.page.to.length - a.page.to.length)[0];
}

// createItems: what the "New" menu and the command menu can start.
export function createItems(me: Me): NavItem[] {
  return [
    { to: "/deploy/new", label: "New deployment", icon: Boxes },
    ...(me.builds ? [{ to: "/deploy/import", label: "Import from GitHub", icon: GitBranch }] : []),
    { to: "/jobs/new", label: "New job", icon: CalendarClock },
    { to: "/vps/new", label: "New VPS", icon: SquareTerminal },
    { to: "/vps/keys", label: "SSH keys", icon: KeyRound },
    ...(!inOrg(me.user) ? [{ to: "/provide/add", label: "Share a machine", icon: Laptop }] : []),
  ];
}

// Pages that are not in the sidebar, named for the breadcrumb.
export const pageNames: Record<string, string> = {
  "/deploy/new": "New",
  "/deploy/import": "Import",
  "/jobs/new": "New",
  "/vps/new": "New",
  "/vps/keys": "SSH keys",
  "/provide/add": "Add a machine",
  "/admin/builders/new": "Add a builder",
  "/account": "Account",
  "/activate": "Activate a device",
};
