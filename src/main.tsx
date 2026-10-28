import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./styles.css";
import { inOrg, runsOrg, SessionProvider, useSession } from "./session";
import { Shell } from "./shell";
import { Login, Signup } from "./pages/auth";
import { DeployHome, DeployNew, DeploymentPage } from "./pages/deploy";
import { AddMachine, MachinePage, ProvideHome } from "./pages/provide";
import { CreditsPage } from "./pages/credits";
import { AdminCapacity, AdminDeployments, AdminFailovers, AdminLeases, AdminOrgs, AdminOverview, AdminUsers } from "./pages/admin";
import { OrgMembers, OrgServers, UsagePage } from "./pages/org";

// Home: an organization's admin lands on it, a member on their apps, and in
// the community cloud the role picks.
function Home() {
  const { me } = useSession();
  if (!me) return <Navigate to="/login" replace />;
  const u = me.user;
  if (runsOrg(u)) return <Navigate to="/org" replace />;
  return <Navigate to={!inOrg(u) && u.role === "provider" ? "/provide" : "/deploy"} replace />;
}

// Guard: signed in, and for some pages the platform admin, an organization's
// admin, or a community account (providing machines and credits).
function Guard({ admin, org, community, children }: { admin?: boolean; org?: boolean; community?: boolean; children: JSX.Element }) {
  const { me, loading } = useSession();
  if (loading) return null;
  if (!me) return <Navigate to="/login" replace />;
  const u = me.user;
  if ((admin && !u.is_admin) || (org && !runsOrg(u)) || (community && inOrg(u))) return <Navigate to="/" replace />;
  return <Shell>{children}</Shell>;
}

function App() {
  const { loading } = useSession();
  if (loading) return null;
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/deploy" element={<Guard><DeployHome /></Guard>} />
      <Route path="/deploy/new" element={<Guard><DeployNew /></Guard>} />
      <Route path="/deploy/:name" element={<Guard><DeploymentPage /></Guard>} />
      <Route path="/usage" element={<Guard><UsagePage mine /></Guard>} />
      <Route path="/provide" element={<Guard community><ProvideHome /></Guard>} />
      <Route path="/provide/add" element={<Guard community><AddMachine /></Guard>} />
      <Route path="/provide/:id" element={<Guard community><MachinePage /></Guard>} />
      <Route path="/credits" element={<Guard community><CreditsPage /></Guard>} />
      <Route path="/org" element={<Guard org><AdminOverview /></Guard>} />
      <Route path="/org/servers" element={<Guard org><OrgServers /></Guard>} />
      <Route path="/org/servers/:id" element={<Guard org><MachinePage server /></Guard>} />
      <Route path="/org/members" element={<Guard org><OrgMembers /></Guard>} />
      <Route path="/org/deployments" element={<Guard org><AdminDeployments /></Guard>} />
      <Route path="/org/usage" element={<Guard org><UsagePage /></Guard>} />
      <Route path="/admin" element={<Guard admin><AdminOverview /></Guard>} />
      <Route path="/admin/capacity" element={<Guard admin><AdminCapacity /></Guard>} />
      <Route path="/admin/deployments" element={<Guard admin><AdminDeployments /></Guard>} />
      <Route path="/admin/leases" element={<Guard admin><AdminLeases /></Guard>} />
      <Route path="/admin/usage" element={<Guard admin><UsagePage /></Guard>} />
      <Route path="/admin/failovers" element={<Guard admin><AdminFailovers /></Guard>} />
      <Route path="/admin/users" element={<Guard admin><AdminUsers /></Guard>} />
      <Route path="/admin/orgs" element={<Guard admin><AdminOrgs /></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <App />
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
);
