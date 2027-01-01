import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Account, api, ApiError, currentCloud, Me, Org, setCloud } from "./api";
import { setSignedIn } from "./lib/analytics";

// The signed-in person and, for the platform admin, the clouds they switch
// between and the one they look at now. Changing the cloud reloads every
// page's data (key in Shell). Everyone else always sees their own cloud.
//
// User view: the platform admin can see the dashboard as a normal account
// sees it, and switch back (decision 0025). Pages get `me` with is_admin off
// and the admin's own cloud, so no page needs to know; platformAdmin and
// userView say what is really going on. It is only a view: the server still
// treats them as the admin.
interface Session {
  me: Me | null;
  loading: boolean;
  orgs: Org[];
  cloud: string;
  switchCloud: (c: string) => void;
  platformAdmin: boolean;
  userView: boolean;
  setUserView: (on: boolean) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<Session>(null!);

// The choice is kept in this browser; if storage is blocked it lasts the visit.
function storedUserView() {
  try {
    return localStorage.getItem("userView") === "1";
  } catch {
    return false;
  }
}
function storeUserView(on: boolean) {
  try {
    if (on) localStorage.setItem("userView", "1");
    else localStorage.removeItem("userView");
  } catch {
    /* storage blocked */
  }
}

// ownCloud is the cloud a person belongs to, as the ?org= the admin's calls carry.
const ownCloud = (u: Account) => u.org_id || "community";

export function SessionProvider({ children }: { children: ReactNode }) {
  const [real, setReal] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [cloud, setCloudState] = useState(currentCloud());
  const [viewing, setViewing] = useState(storedUserView);
  const viewingNow = useRef(viewing); // what refresh reads, between renders

  const refresh = useCallback(async () => {
    try {
      const m = await api<Me>("/api/v1/me");
      setReal(m);
      const c = !m.user.is_admin ? "" : viewingNow.current ? ownCloud(m.user) : currentCloud() || "all";
      if (c !== currentCloud()) {
        setCloud(c);
        setCloudState(c);
      }
      if (m.user.is_admin && !viewingNow.current) api<Org[]>("/api/v1/orgs").then(setOrgs).catch(() => {});
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setReal(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 15000);
    return () => clearInterval(t);
  }, [refresh]);

  // Session replays mask all text while someone is signed in (lib/analytics.ts).
  useEffect(() => {
    if (!loading) setSignedIn(!!real);
  }, [real, loading]);

  const platformAdmin = !!real?.user.is_admin;
  const userView = platformAdmin && viewing;
  const me = useMemo(() => (real && userView ? { ...real, user: { ...real.user, is_admin: false } } : real), [real, userView]);

  const switchCloud = (c: string) => {
    setCloud(c);
    setCloudState(c);
  };
  const setUserView = (on: boolean) => {
    if (!real?.user.is_admin) return;
    viewingNow.current = on;
    storeUserView(on);
    setViewing(on);
    switchCloud(on ? ownCloud(real.user) : "all");
    if (!on) api<Org[]>("/api/v1/orgs").then(setOrgs).catch(() => {});
  };
  const logout = async () => {
    await api("/api/v1/auth/logout", { method: "POST" }).catch(() => {});
    setCloud("");
    setCloudState("");
    viewingNow.current = false;
    storeUserView(false);
    setViewing(false);
    setReal(null);
  };
  return (
    <Ctx.Provider value={{ me, loading, orgs, cloud, switchCloud, platformAdmin, userView, setUserView, refresh, logout }}>{children}</Ctx.Provider>
  );
}

export const useSession = () => useContext(Ctx);

// Kinds of account: the community cloud's people, and an organization's
// admins, server maintainers and members. The platform admin is is_admin on
// top of one of these.
export const inOrg = (u?: Account) => !!u?.org_id;
export const runsOrg = (u?: Account) => !!u?.org_id && u.org_role === "admin";
export const maintainsServers = (u?: Account) => !!u?.org_id && u.org_role === "maintainer";

// orgRoleName is how pages name a role in an organization: a maintainer (who
// brings servers) is a member, a member (who only deploys) a consumer.
export const orgRoleName = (u?: Account) =>
  u?.org_role === "admin" ? "Organization admin" : u?.org_role === "maintainer" ? "Member" : "Consumer";

// cloudName is how the top bar and pages name a cloud.
export function cloudName(cloud: string, orgs: Org[]) {
  if (cloud === "all") return "All clouds";
  if (cloud === "community" || !cloud) return "Community cloud";
  return orgs.find((o) => o.id === cloud)?.name ?? "Organization";
}

// useCloud is the cloud a page looks at (all, community or an organization's
// id) and its name; new things go to target: the picked cloud, or the
// person's own when the platform admin looks at all of them.
export function useCloud() {
  const { me, cloud, orgs } = useSession();
  const u = me?.user;
  if (!u?.is_admin) {
    const own = u?.org_id || "community";
    return { cloud: own, name: u?.org_name || "Community cloud", target: own, targetName: u?.org_name || "Community cloud" };
  }
  const target = cloud === "all" ? u.org_id || "community" : cloud;
  return { cloud, name: cloudName(cloud, orgs), target, targetName: target === u.org_id ? u.org_name! : cloudName(target, orgs) };
}
