import { FormEvent, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import { Logo } from "../shell";

export function Login() {
  const { me, refresh } = useSession();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (me) return <Navigate to="/" replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await api("/api/v1/auth/login", { method: "POST", body: { email, password } });
      await refresh();
      nav("/");
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <div className="auth">
      <form className="card form" onSubmit={submit}>
        <div className="brand"><Logo />Community Cloud</div>
        <p className="muted" style={{ margin: 0 }}>Deploy apps on capacity people share, or on your organization's own servers.</p>
        <label>Email<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {err && <div className="err" role="alert">{err}</div>}
        <button disabled={busy}>Log in</button>
        <p className="note" style={{ textAlign: "center" }}>New here? <Link to="/signup">Create an account</Link></p>
      </form>
    </div>
  );
}

// Signup: who you are, then which cloud. The community cloud asks one more
// thing, whether you deploy or provide; a new organization makes you its
// admin. An invite link (/signup?invite=…) skips the choice: you join that
// organization as a member.
export function Signup() {
  const { me, refresh } = useSession();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const invite = params.get("invite") ?? "";
  const [inviteOrg, setInviteOrg] = useState("");
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cloud, setCloud] = useState<"community" | "create">("community");
  const [role, setRole] = useState<"consumer" | "provider">("consumer");
  const [orgName, setOrgName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!invite) return;
    api<{ org_name: string }>(`/api/v1/invites/${encodeURIComponent(invite)}`)
      .then((r) => setInviteOrg(r.org_name))
      .catch((e) => setErr((e as Error).message));
  }, [invite]);
  if (me) return <Navigate to="/" replace />;

  const steps = invite ? ["Account"] : cloud === "community" ? ["Account", "Your cloud", "How you'll use it"] : ["Account", "Your cloud"];
  const next = (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (step === 1 && password.length < 8) return setErr("Use a password of at least 8 characters.");
    if (step === 2 && cloud === "create" && !orgName.trim()) return setErr("Enter your organization's name.");
    if (step < steps.length) return setStep(step + 1);
    submit();
  };
  const submit = async () => {
    setBusy(true);
    try {
      const org = invite ? { mode: "invite", invite } : cloud === "create" ? { mode: "create", name: orgName.trim() } : { mode: "community" };
      await api("/api/v1/auth/signup", { method: "POST", body: { name, email, password, role, org } });
      await refresh();
      nav(invite ? "/deploy" : cloud === "create" ? "/org/servers" : role === "provider" ? "/provide/add" : "/deploy");
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <div className="auth">
      <form className="card form" onSubmit={next}>
        <div className="brand"><Logo />{invite ? `Join ${inviteOrg || "your organization"}` : "Create your account"}</div>
        {invite ? (
          <p className="muted" style={{ margin: 0 }}>You were invited to {inviteOrg || "an organization"}: deploy apps on its own servers, at no cost.</p>
        ) : (
          <div className="steps">
            {steps.map((s, i) => (
              <span key={s} className={step === i + 1 ? "on" : ""}>{i + 1}. {s}</span>
            ))}
          </div>
        )}
        {step === 1 && (
          <>
            <label>Your name<input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required /></label>
            <label>Email<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
            <label>Password<span className="hint">At least 8 characters.</span><input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          </>
        )}
        {step === 2 && (
          <>
            <div className="options">
              <button type="button" className={"option " + (cloud === "community" ? "on" : "")} onClick={() => setCloud("community")}>
                <b>Community cloud</b><span>Open to everyone: people share laptops and use what others share, for credits.</span>
              </button>
              <button type="button" className={"option " + (cloud === "create" ? "on" : "")} onClick={() => setCloud("create")}>
                <b>New organization</b><span>A private cloud on your own servers for your team or lab. You run it.</span>
              </button>
            </div>
            {cloud === "create" && <label>Organization name<input value={orgName} onChange={(e) => setOrgName(e.target.value)} autoComplete="organization" /></label>}
            <p className="note">Joining an organization that exists? Ask its admin for the invite link.</p>
          </>
        )}
        {step === 3 && (
          <div className="options">
            <button type="button" className={"option " + (role === "consumer" ? "on" : "")} onClick={() => setRole("consumer")}>
              <b>Deploy apps</b><span>Run your images and APIs on shared capacity and get a public URL.</span>
            </button>
            <button type="button" className={"option " + (role === "provider" ? "on" : "")} onClick={() => setRole("provider")}>
              <b>Provide capacity</b><span>Share a laptop or a server's spare CPU and memory, and earn credits.</span>
            </button>
          </div>
        )}
        {err && <div className="err" role="alert">{err}</div>}
        <div className="row" style={{ justifyContent: "space-between" }}>
          {step > 1 ? <button type="button" className="ghost" onClick={() => setStep(step - 1)}>Back</button> : <span />}
          <button disabled={busy || (!!invite && !inviteOrg)}>{step < steps.length ? "Continue" : invite ? "Join" : "Create account"}</button>
        </div>
        <p className="note" style={{ textAlign: "center" }}>Have an account? <Link to="/login">Log in</Link></p>
      </form>
    </div>
  );
}
