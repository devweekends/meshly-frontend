import { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { credits } from "./format";
import { inOrg, runsOrg, useSession } from "./session";

export const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="var(--accent)" />
    <path d="M8 22 16 9l8 13M8 22h16M12 15.5h8" stroke="#fff" strokeWidth="2.2" fill="none" />
  </svg>
);

// Shell: the top bar (which cloud you look at, your credits, you) and the
// sidebar, grouped by what you do. Everyone deploys. In the community cloud
// people also provide machines and earn credits; in an organization, servers
// join with the CLI, so its admin runs servers and members instead, and
// nobody pays. The platform admin also runs everything.
export function Shell({ children }: { children: ReactNode }) {
  const { me, orgs, cloud, switchCloud, logout } = useSession();
  if (!me) return null;
  const u = me.user;
  const org = inOrg(u);
  return (
    <div className="shell">
      <header className="top">
        <Link to="/" className="brand" style={{ color: "var(--ink)" }}>
          <Logo />
          Community Cloud
        </Link>
        <div className="cloud-switch">
          <span className="muted small">Cloud</span>
          {u.is_admin ? (
            <select aria-label="Cloud" value={cloud} onChange={(e) => switchCloud(e.target.value)}>
              <option value="all">All clouds</option>
              <option value="community">Community cloud</option>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          ) : (
            <b>{u.org_name || "Community cloud"}</b>
          )}
        </div>
        <div className="spacer" />
        {!org && (
          <Link to="/credits" className="balance" title="Your credit balance">
            {credits(me.credits.balance)} credits
          </Link>
        )}
        <span className="muted small">
          {u.name}
          {org ? (runsOrg(u) ? " · organization admin" : " · member") : ""}
          {u.is_admin ? " · platform admin" : ""}
        </span>
        <button className="ghost" onClick={logout}>
          Log out
        </button>
      </header>
      <nav className="side" aria-label="Main">
        <div className="group">
          <div>Deploy</div>
          <NavLink to="/deploy" end>My deployments</NavLink>
          <NavLink to="/deploy/new">New deployment</NavLink>
        </div>
        {runsOrg(u) && (
          <div className="group">
            <div>Organization</div>
            <NavLink to="/org" end>Overview</NavLink>
            <NavLink to="/org/servers">Servers</NavLink>
            <NavLink to="/org/members">Members</NavLink>
            <NavLink to="/org/deployments">All deployments</NavLink>
            <NavLink to="/org/usage">Usage</NavLink>
          </div>
        )}
        {!org && (
          <div className="group">
            <div>Provide</div>
            <NavLink to="/provide" end>My machines</NavLink>
            <NavLink to="/provide/add">Add a machine</NavLink>
          </div>
        )}
        {!runsOrg(u) && (
          <div className="group">
            <div>Account</div>
            {!org && <NavLink to="/credits">Credits</NavLink>}
            <NavLink to="/usage">My usage</NavLink>
          </div>
        )}
        {u.is_admin && (
          <div className="group">
            <div>Platform</div>
            <NavLink to="/admin" end>Overview</NavLink>
            <NavLink to="/admin/capacity">Capacity</NavLink>
            <NavLink to="/admin/deployments">Deployments</NavLink>
            <NavLink to="/admin/leases">Leases</NavLink>
            <NavLink to="/admin/usage">Usage</NavLink>
            <NavLink to="/admin/failovers">Failovers</NavLink>
            <NavLink to="/admin/users">People</NavLink>
            <NavLink to="/admin/orgs">Organizations</NavLink>
          </div>
        )}
      </nav>
      <main className="main">
        {/* Remount pages when the cloud changes, so their data reloads. */}
        <div className="page" key={cloud}>
          {children}
        </div>
      </main>
    </div>
  );
}
