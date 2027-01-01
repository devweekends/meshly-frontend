import { StrictMode, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, matchPath, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import "./index.css";
import { Crash } from "./components/crash";
import { DotMark } from "./components/dots";
import { ConfirmProvider } from "./components/ui/confirm";
import { TooltipProvider } from "./components/ui/tooltip";
import { useTheme } from "./lib/theme";
import { startAnalytics, trackPage } from "./lib/analytics";
import { loadSite } from "./lib/site";
import { inOrg, maintainsServers, runsOrg, SessionProvider, useSession } from "./session";
import { Shell, ThemeCtx } from "./shell";
import { NotFound } from "./pages/notfound";
import { clearNext, peekNext, rememberNext } from "./lib/next";
import { page } from "./lib/page";
import { pages, type PagePath } from "./pages";

// Each page's code comes when it is first opened (lib/page.ts).
const ConfirmEmail = page(() => import("./pages/auth"), "ConfirmEmail");
const DesktopSignin = page(() => import("./pages/auth"), "DesktopSignin");
const Forgot = page(() => import("./pages/auth"), "Forgot");
const Login = page(() => import("./pages/auth"), "Login");
const ResetPassword = page(() => import("./pages/auth"), "ResetPassword");
const Signup = page(() => import("./pages/auth"), "Signup");
const AccountPage = page(() => import("./pages/account"), "AccountPage");
const Landing = page(() => import("./pages/landing"), "Landing");
const DownloadPage = page(() => import("./pages/download"), "DownloadPage");
const PrivacyPage = page(() => import("./pages/legal"), "PrivacyPage");
const TermsPage = page(() => import("./pages/legal"), "TermsPage");
const DeployHome = page(() => import("./pages/deploy"), "DeployHome");
const DeployNew = page(() => import("./pages/deploy"), "DeployNew");
const DeploymentPage = page(() => import("./pages/deploy"), "DeploymentPage");
const ImportRepo = page(() => import("./pages/import"), "ImportRepo");
const JobNew = page(() => import("./pages/jobs"), "JobNew");
const JobPage = page(() => import("./pages/jobs"), "JobPage");
const JobsHome = page(() => import("./pages/jobs"), "JobsHome");
const SSHKeysPage = page(() => import("./pages/vps"), "SSHKeysPage");
const VPSHome = page(() => import("./pages/vps"), "VPSHome");
const VPSNew = page(() => import("./pages/vps"), "VPSNew");
const VPSPage = page(() => import("./pages/vps"), "VPSPage");
const SandboxesPage = page(() => import("./pages/sandboxes"), "SandboxesPage");
const SandboxPage = page(() => import("./pages/sandbox"), "SandboxPage");
const AddMachine = page(() => import("./pages/provide"), "AddMachine");
const MachinePage = page(() => import("./pages/provide"), "MachinePage");
const ProvideHome = page(() => import("./pages/provide"), "ProvideHome");
const CreditsPage = page(() => import("./pages/credits"), "CreditsPage");
const AdminCapacity = page(() => import("./pages/admin"), "AdminCapacity");
const AdminDeployments = page(() => import("./pages/admin"), "AdminDeployments");
const AdminFailovers = page(() => import("./pages/admin"), "AdminFailovers");
const AdminLeases = page(() => import("./pages/admin"), "AdminLeases");
const AdminOrgs = page(() => import("./pages/admin"), "AdminOrgs");
const AdminOverview = page(() => import("./pages/admin"), "AdminOverview");
const AdminPayments = page(() => import("./pages/admin"), "AdminPayments");
const AdminRequests = page(() => import("./pages/admin"), "AdminRequests");
const AdminUsers = page(() => import("./pages/admin"), "AdminUsers");
const AdminLabs = page(() => import("./pages/admin-labs"), "AdminLabs");
const AddBuilder = page(() => import("./pages/builders"), "AddBuilder");
const AdminBuilders = page(() => import("./pages/builders"), "AdminBuilders");
const AdminGateways = page(() => import("./pages/gateways"), "AdminGateways");
const MyServers = page(() => import("./pages/org"), "MyServers");
const OrgConsumers = page(() => import("./pages/org"), "OrgConsumers");
const OrgMembers = page(() => import("./pages/org"), "OrgMembers");
const OrgServers = page(() => import("./pages/org"), "OrgServers");
const UsagePage = page(() => import("./pages/org"), "UsagePage");
const ActivatePage = page(() => import("./pages/activate"), "ActivatePage");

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
  // A page that crashes, or is still on its way, leaves the menu in place.
  return <Shell><Crash on={loc.pathname}><Suspense fallback={<Splash page />}>{children}</Suspense></Crash></Shell>;
}

// Splash: shown only if the session or a page's code takes a moment, so fast
// loads never flash.
function Splash({ page }: { page?: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 250);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={page ? "grid h-[50vh] place-items-center" : "grid h-full place-items-center"} aria-busy="true" aria-label="Loading">
      {show && <DotMark className="dot-pulse" size={3} />}
    </div>
  );
}

// The pages in pages.ts, each with what it shows: a page missing from either
// doesn't compile.
const routes: Record<PagePath, JSX.Element> = {
  "/": <Home />,
  "/login": <Login />,
  "/signup": <Signup />,
  "/forgot": <Forgot />,
  "/reset": <ResetPassword />,
  "/confirm": <ConfirmEmail />,
  "/privacy": <PrivacyPage />,
  "/terms": <TermsPage />,
  "/download": <DownloadPage />,
  "/desktop-signin": <DesktopSignin />,
  "/deploy": <Guard><DeployHome /></Guard>,
  "/deploy/new": <Guard><DeployNew /></Guard>,
  "/deploy/import": <Guard><ImportRepo /></Guard>,
  "/deploy/:name": <Guard><DeploymentPage /></Guard>,
  "/jobs": <Guard><JobsHome /></Guard>,
  "/jobs/new": <Guard><JobNew /></Guard>,
  "/jobs/:name": <Guard><JobPage /></Guard>,
  "/vps": <Guard><VPSHome /></Guard>,
  "/vps/new": <Guard><VPSNew /></Guard>,
  "/vps/keys": <Guard><SSHKeysPage /></Guard>,
  "/vps/:name": <Guard><VPSPage /></Guard>,
  "/sandboxes": <Guard><SandboxesPage /></Guard>,
  "/sandboxes/:id": <Guard><SandboxPage /></Guard>,
  "/usage": <Guard><UsagePage mine /></Guard>,
  "/account": <Guard><AccountPage /></Guard>,
  "/activate": <Guard><ActivatePage /></Guard>,
  "/provide": <Guard community><ProvideHome /></Guard>,
  "/provide/add": <Guard community><AddMachine /></Guard>,
  "/provide/:id": <Guard community><MachinePage /></Guard>,
  "/credits": <Guard community><CreditsPage /></Guard>,
  "/servers": <Guard maintainer><MyServers /></Guard>,
  "/servers/:id": <Guard maintainer><MachinePage server /></Guard>,
  "/org": <Guard org><AdminOverview /></Guard>,
  "/org/servers": <Guard org><OrgServers /></Guard>,
  "/org/servers/:id": <Guard org><MachinePage server /></Guard>,
  "/org/members": <Guard org><OrgMembers /></Guard>,
  "/org/consumers": <Guard org><OrgConsumers /></Guard>,
  "/org/deployments": <Guard org><AdminDeployments /></Guard>,
  "/org/usage": <Guard org><UsagePage /></Guard>,
  "/admin": <Guard admin><AdminOverview /></Guard>,
  "/admin/capacity": <Guard admin><AdminCapacity /></Guard>,
  "/admin/labs": <Guard admin><AdminLabs /></Guard>,
  "/admin/builders": <Guard admin><AdminBuilders /></Guard>,
  "/admin/builders/new": <Guard admin><AddBuilder /></Guard>,
  "/admin/gateways": <Guard admin><AdminGateways /></Guard>,
  "/admin/deployments": <Guard admin><AdminDeployments /></Guard>,
  "/admin/leases": <Guard admin><AdminLeases /></Guard>,
  "/admin/payments": <Guard admin><AdminPayments /></Guard>,
  "/admin/usage": <Guard admin><UsagePage /></Guard>,
  "/admin/failovers": <Guard admin><AdminFailovers /></Guard>,
  "/admin/users": <Guard admin><AdminUsers /></Guard>,
  "/admin/requests": <Guard admin><AdminRequests /></Guard>,
  "/admin/orgs": <Guard admin><AdminOrgs /></Guard>,
};
const paths = Object.keys(pages) as PagePath[];

// titleOf is what the browser's tab says for an address. An address can match
// two patterns (/deploy/new, /deploy/:name): the one without a name wins.
function titleOf(pathname: string) {
  for (const p of [...paths].sort((a, b) => Number(a.includes(":")) - Number(b.includes(":")))) {
    const m = matchPath(p, pathname);
    if (!m) continue;
    if (p === "/") return pages[p];
    return `${pages[p].replace(/:(\w+)/, (_, k: string) => (m.params as Record<string, string | undefined>)[k] ?? "")} · Meshly`;
  }
  return "Page not found · Meshly";
}

function App() {
  const { loading } = useSession();
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = titleOf(pathname);
  }, [pathname]);
  if (loading) return <Splash />;
  return (
    <Suspense fallback={<Splash />}>
      <Routes>
        {paths.map((p) => <Route key={p} path={p} element={routes[p]} />)}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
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
          {/* The transition keeps the page you are on until the next one's code is here. */}
          <BrowserRouter future={{ v7_startTransition: true }}>
            <SessionProvider>
              <Crash full><App /></Crash>
              {/* After App, which sets the tab's title: a visit is reported with it. */}
              <Analytics />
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
