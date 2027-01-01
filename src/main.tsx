import { StrictMode, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import "./index.css";
import { DotMark } from "./components/dots";
import { ConfirmProvider } from "./components/ui/confirm";
import { TooltipProvider } from "./components/ui/tooltip";
import { useTheme } from "./lib/theme";
import { startAnalytics, trackPage } from "./lib/analytics";
import { loadSite } from "./lib/site";
import { inOrg, maintainsServers, runsOrg, SessionProvider, useSession } from "./session";
import { Shell, ThemeCtx } from "./shell";
import { DesktopSignin, Forgot, Login, ResetPassword, Signup } from "./pages/auth";
import { AccountPage } from "./pages/account";
import { Landing } from "./pages/landing";
import { DownloadPage } from "./pages/download";
import { PrivacyPage, TermsPage } from "./pages/legal";
import { DeployHome, DeployNew, DeploymentPage } from "./pages/deploy";
import { ImportRepo } from "./pages/import";
import { JobNew, JobPage, JobsHome } from "./pages/jobs";
import { SSHKeysPage, VPSHome, VPSNew, VPSPage } from "./pages/vps";
import { SandboxesPage } from "./pages/sandboxes";
import { SandboxPage } from "./pages/sandbox";
import { AddMachine, MachinePage, ProvideHome } from "./pages/provide";
import { CreditsPage } from "./pages/credits";
import { AdminCapacity, AdminDeployments, AdminFailovers, AdminLeases, AdminOrgs, AdminOverview, AdminPayments, AdminRequests, AdminUsers } from "./pages/admin";
import { AdminLabs } from "./pages/admin-labs";
import { AddBuilder, AdminBuilders } from "./pages/builders";
import { AdminGateways } from "./pages/gateways";
import { MyServers, OrgConsumers, OrgMembers, OrgServers, UsagePage } from "./pages/org";
import { NotFound } from "./pages/notfound";
import { ActivatePage } from "./pages/activate";
import { load } from "./lib/load";
import { clearNext, peekNext, rememberNext } from "./lib/next";

// The guides and the blog are loaded when they are opened.
const articles = () => import("./pages/articles");
const GuidesPage = load(() => articles().then((m) => ({ default: m.GuidesPage })));
const GuidePage = load(() => articles().then((m) => ({ default: m.GuidePage })));
const BlogPage = load(() => articles().then((m) => ({ default: m.BlogPage })));
const PostPage = load(() => articles().then((m) => ({ default: m.PostPage })));

// Home: visitors see the landing page; an organization's admin lands on its
// overview, a server maintainer on their servers, a member on their apps, and
// in the community cloud the role picks.
function Home() {
  const { me } = useSession();
  // A page opened before signing in (such as /activate) comes first.
  const next = me ? peekNext() : null;
  useEffect(() => {
    if (next) clearNext();
  }, [next]);
  if (!me) return <Landing />;
  if (next) return <Navigate to={next} replace />;
  const u = me.user;
  if (runsOrg(u)) return <Navigate to="/org" replace />;
  if (maintainsServers(u)) return <Navigate to="/servers" replace />;
  return <Navigate to={!inOrg(u) && u.role === "provider" ? "/provide" : "/deploy"} replace />;
}

// Guard: signed in, and for some pages the platform admin, an organization's
// admin, a server maintainer, or a community account (providing machines and
// credits).
function Guard({ admin, org, maintainer, community, children }: { admin?: boolean; org?: boolean; maintainer?: boolean; community?: boolean; children: JSX.Element }) {
  const { me, loading } = useSession();
  const loc = useLocation();
  if (loading) return <Splash />;
  if (!me) {
    rememberNext(loc.pathname + loc.search); // back here once signed in
    return <Navigate to="/login" replace />;
  }
  const u = me.user;
  if ((admin && !u.is_admin) || (org && !runsOrg(u)) || (maintainer && !maintainsServers(u)) || (community && inOrg(u)))
    return <Navigate to="/" replace />;
  return <Shell>{children}</Shell>;
}

// Splash: shown only if the session takes a moment, so fast loads never flash.
function Splash() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 250);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="grid h-full place-items-center" aria-busy="true" aria-label="Loading">
      {show && <DotMark className="dot-pulse" size={3} />}
    </div>
  );
}

function App() {
  const { loading } = useSession();
  if (loading) return <Splash />;
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot" element={<Forgot />} />
      <Route path="/reset" element={<ResetPassword />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/download" element={<DownloadPage />} />
      <Route element={<Suspense fallback={<Splash />}><Outlet /></Suspense>}>
        <Route path="/guides" element={<GuidesPage />} />
        <Route path="/guides/:slug" element={<GuidePage />} />
        <Route path="/blog" element={<BlogPage />} />
        <Route path="/blog/:slug" element={<PostPage />} />
      </Route>
      <Route path="/desktop-signin" element={<DesktopSignin />} />
      <Route path="/deploy" element={<Guard><DeployHome /></Guard>} />
      <Route path="/deploy/new" element={<Guard><DeployNew /></Guard>} />
      <Route path="/deploy/import" element={<Guard><ImportRepo /></Guard>} />
      <Route path="/deploy/:name" element={<Guard><DeploymentPage /></Guard>} />
      <Route path="/jobs" element={<Guard><JobsHome /></Guard>} />
      <Route path="/jobs/new" element={<Guard><JobNew /></Guard>} />
      <Route path="/jobs/:name" element={<Guard><JobPage /></Guard>} />
      <Route path="/vps" element={<Guard><VPSHome /></Guard>} />
      <Route path="/vps/new" element={<Guard><VPSNew /></Guard>} />
      <Route path="/vps/keys" element={<Guard><SSHKeysPage /></Guard>} />
      <Route path="/vps/:name" element={<Guard><VPSPage /></Guard>} />
      <Route path="/sandboxes" element={<Guard><SandboxesPage /></Guard>} />
      <Route path="/sandboxes/:id" element={<Guard><SandboxPage /></Guard>} />
      <Route path="/usage" element={<Guard><UsagePage mine /></Guard>} />
      <Route path="/account" element={<Guard><AccountPage /></Guard>} />
      <Route path="/activate" element={<Guard><ActivatePage /></Guard>} />
      <Route path="/provide" element={<Guard community><ProvideHome /></Guard>} />
      <Route path="/provide/add" element={<Guard community><AddMachine /></Guard>} />
      <Route path="/provide/:id" element={<Guard community><MachinePage /></Guard>} />
      <Route path="/credits" element={<Guard community><CreditsPage /></Guard>} />
      <Route path="/servers" element={<Guard maintainer><MyServers /></Guard>} />
      <Route path="/servers/:id" element={<Guard maintainer><MachinePage server /></Guard>} />
      <Route path="/org" element={<Guard org><AdminOverview /></Guard>} />
      <Route path="/org/servers" element={<Guard org><OrgServers /></Guard>} />
      <Route path="/org/servers/:id" element={<Guard org><MachinePage server /></Guard>} />
      <Route path="/org/members" element={<Guard org><OrgMembers /></Guard>} />
      <Route path="/org/consumers" element={<Guard org><OrgConsumers /></Guard>} />
      <Route path="/org/deployments" element={<Guard org><AdminDeployments /></Guard>} />
      <Route path="/org/usage" element={<Guard org><UsagePage /></Guard>} />
      <Route path="/admin" element={<Guard admin><AdminOverview /></Guard>} />
      <Route path="/admin/capacity" element={<Guard admin><AdminCapacity /></Guard>} />
      <Route path="/admin/labs" element={<Guard admin><AdminLabs /></Guard>} />
      <Route path="/admin/builders" element={<Guard admin><AdminBuilders /></Guard>} />
      <Route path="/admin/builders/new" element={<Guard admin><AddBuilder /></Guard>} />
      <Route path="/admin/gateways" element={<Guard admin><AdminGateways /></Guard>} />
      <Route path="/admin/deployments" element={<Guard admin><AdminDeployments /></Guard>} />
      <Route path="/admin/leases" element={<Guard admin><AdminLeases /></Guard>} />
      <Route path="/admin/payments" element={<Guard admin><AdminPayments /></Guard>} />
      <Route path="/admin/usage" element={<Guard admin><UsagePage /></Guard>} />
      <Route path="/admin/failovers" element={<Guard admin><AdminFailovers /></Guard>} />
      <Route path="/admin/users" element={<Guard admin><AdminUsers /></Guard>} />
      <Route path="/admin/requests" element={<Guard admin><AdminRequests /></Guard>} />
      <Route path="/admin/orgs" element={<Guard admin><AdminOrgs /></Guard>} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

// Analytics: loads what the control plane turned on (lib/analytics.ts) and
// reports each page the person moves to.
function Analytics() {
  const { pathname } = useLocation();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadSite().then((site) => {
      startAnalytics(site);
      setReady(true);
    });
  }, []);
  useEffect(() => {
    if (ready) trackPage();
  }, [pathname, ready]);
  return null;
}

function Root() {
  const { pref, setPref, resolved } = useTheme();
  return (
    <ThemeCtx.Provider value={{ pref, setPref }}>
      <TooltipProvider>
        <ConfirmProvider>
          <BrowserRouter>
            <SessionProvider>
              <Analytics />
              <App />
            </SessionProvider>
          </BrowserRouter>
        </ConfirmProvider>
      </TooltipProvider>
      <Toaster theme={resolved} position="bottom-right" closeButton={false} duration={2500} />
    </ThemeCtx.Provider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
