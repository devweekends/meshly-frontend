import {
  Activity,
  Banknote,
  Bot,
  Boxes,
  Building2,
  CalendarClock,
  ChartColumn,
  Coins,
  Cpu,
  FlaskConical,
  Gauge,
  GitBranch,
  Hammer,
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
}

// navGroups: the sidebar, grouped by what you do. Everyone deploys. In the
// community cloud people also provide machines and earn credits; in an
// organization, servers join with the CLI and their person's key: its admin
// runs every server and person, a server maintainer their own servers, and
// nobody pays. The platform admin also runs everything. The command menu
// offers the same pages.
export function navGroups(u: Account): [string, NavItem[]][] {
  const org = inOrg(u);
  const groups: [string, NavItem[]][] = [
    ["Deploy", [
      { to: "/deploy", label: "Deployments", icon: Boxes },
      { to: "/jobs", label: "Jobs", icon: CalendarClock },
      { to: "/vps", label: "VPS", icon: SquareTerminal },
      { to: "/sandboxes", label: "Sandboxes", icon: Bot },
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
        { to: "/admin/labs", label: "Labs", icon: FlaskConical },
        { to: "/admin/builders", label: "Builders", icon: Hammer },
        { to: "/admin/gateways", label: "Gateways", icon: Network },
        { to: "/admin/deployments", label: "Deployments", icon: Layers },
        { to: "/admin/leases", label: "Leases", icon: Receipt },
        { to: "/admin/payments", label: "Payments", icon: Banknote },
        { to: "/admin/usage", label: "Usage", icon: ChartColumn },
        { to: "/admin/failovers", label: "Failovers", icon: Repeat },
        { to: "/admin/users", label: "People", icon: Users },
        { to: "/admin/orgs", label: "Organizations", icon: Building2 },
      ],
    ]);
  return groups;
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
