import { ArrowLeft, Building2, Check, Globe, Laptop, MailCheck, Rocket } from "lucide-react";
import { useBotCheck } from "../components/bot-check";
import { FormEvent, ReactNode, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { peekNext, peekOrg, rememberNext, rememberOrg } from "../lib/next";
import { Account, api, ApiError, OrgRole, PendingSignin, Provider } from "../api";
import { Wordmark } from "../components/logo";
import { DitherField } from "../components/dither-field";
import { DotMeter } from "../components/dots";
import { ProviderButtons, ProviderLogo, providerName, signinNotes, startURL, useProviders } from "../components/signin";
import { Button } from "../components/ui/button";
import { ChoiceCard, ChoiceCards } from "../components/ui/choice";
import { Notice, Skeleton } from "../components/ui/feedback";
import { Field, Input, PasswordInput } from "../components/ui/input";
import { rememberTour } from "../lib/tour";
import { cn } from "../lib/utils";
import { useSession } from "../session";

// AuthLayout: the brand in the corner, one form in the middle, and the Meshly
// mark in dithered dots behind it. The form lets the mark show through.
function AuthLayout({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-full flex-col overflow-hidden bg-bg">
      <DitherField shape="logo" className="pointer-events-none absolute -z-10" />
      <header className="flex h-16 items-center px-6">
        <Link to="/" className="flex items-center rounded-md" aria-label="Meshly home">
          <Wordmark className="h-6" />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-[min(12vh,96px)]">
        <div className="flex w-full max-w-[420px] flex-col gap-6">
          <div data-quiet="0.85" className="rise flex flex-col gap-7 rounded-2xl border border-border-strong bg-surface/70 p-6 sm:p-8 [&_.text-fg-3]:text-fg-2">{children}</div>
          <p data-quiet="0.1" className="mx-auto w-fit rounded-full bg-bg px-4 py-1.5 text-center text-sm text-fg-2">{footer}</p>
        </div>
      </main>
    </div>
  );
}

// usePending reads the sign-in a provider vouched for, when the page was sent
// here with one (?with= or ?link=). If it has expired, the page drops the
// parameter and says so.
function usePending(wanted: boolean) {
  const [, setParams] = useSearchParams();
  const [pending, setPending] = useState<PendingSignin | null>(null);
  const [checking, setChecking] = useState(wanted);
  useEffect(() => {
    if (!wanted) return;
    setChecking(true);
    api<PendingSignin>("/api/v1/auth/pending")
      .then(setPending)
      .catch(() =>
        setParams(
          (p) => {
            p.delete("with");
            p.delete("link");
            p.set("signin", "expired");
            return p;
          },
          { replace: true },
        ),
      )
      .finally(() => setChecking(false));
  }, [wanted, setParams]);
  return { pending, checking, clear: () => setPending(null) };
}

// IconTile: the icon above a page's heading, as empty states show theirs.
function IconTile({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span aria-hidden className={cn("flex size-12 items-center justify-center rounded-xl border border-border bg-surface text-fg-2 shadow-md [&_svg]:size-5", className)}>
      {children}
    </span>
  );
}

function SigninNote({ note }: { note: string | null }) {
  const n = signinNotes[note ?? ""];
  return n ? <Notice tone={n.tone}>{n.text}</Notice> : null;
}

export function Login() {
  const { me, refresh } = useSession();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const providers = useProviders();
  // The password step: an account with this email was made with a password,
  // so its owner gives it once before Google or GitHub may sign in to it.
  const linking = params.get("link") === "google" || params.get("link") === "github";
  const { pending, checking, clear } = usePending(linking);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (pending) setEmail(pending.email);
  }, [pending]);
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
  const cancelLink = async () => {
    await api("/api/v1/auth/pending", { method: "DELETE" }).catch(() => {});
    clear();
    setEmail("");
    setPassword("");
    setErr("");
    setParams({}, { replace: true });
  };
  const via = pending ? providerName[pending.provider] : "";
  return (
    <AuthLayout footer={<>New here? <Link to="/signup" className="link font-medium">Create an account</Link></>}>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[28px] font-semibold leading-9 tracking-[-0.035em]">{pending ? `Link ${via} to your account` : "Log in"}</h1>
        <p className="text-base text-fg-3">
          {pending
            ? `You already have a Meshly account with ${pending.email}. Enter its password once to connect ${via}. After that, ${via} signs you straight in.`
            : "Deploy apps on capacity people share, or on your organization's own servers."}
        </p>
      </div>
      {!linking && <SigninNote note={params.get("signin")} />}
      {pending && (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-2/60 px-4 py-3">
          <ProviderLogo provider={pending.provider} className="size-5 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-medium">Signed in to {via}</span>
            <span className="truncate text-sm text-fg-3">{pending.label}</span>
          </div>
        </div>
      )}
      {!linking && <ProviderButtons providers={providers} />}
      <form className="flex flex-col gap-4" onSubmit={submit} aria-busy={checking || undefined}>
        <Field label="Email" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus={!pending} readOnly={!!pending} />
        </Field>
        <Field label="Password" htmlFor="password">
          <PasswordInput id="password" autoComplete="current-password" value={password} onChange={setPassword} autoFocus={!!pending} />
        </Field>
        {providers?.reset && (
          <Link to={`/forgot${email ? `?email=${encodeURIComponent(email)}` : ""}`} className="link -mt-2 self-end text-sm">
            Forgot password?
          </Link>
        )}
        {err && <Notice tone="bad">{err}</Notice>}
        <Button type="submit" size="lg" className="mt-2 w-full" loading={busy} disabled={checking}>
          {pending ? `Link ${via} and log in` : "Log in"}
        </Button>
        {pending && (
          <Button variant="ghost" size="lg" className="w-full" onClick={cancelLink}>
            Not now
          </Button>
        )}
      </form>
    </AuthLayout>
  );
}

// Signup: who you are, then which cloud. The community cloud asks one more
// thing, whether you deploy or provide; a new organization makes you its
// admin. An invite link (/signup?invite=…) skips the choice: you join that
// organization as a member (bringing servers) or a consumer, whichever link it is.
// /signup?org=… comes from "Create an organization": that choice and the name are
// filled in already.
//
// With Google or GitHub, the button leaves at step 1 and comes back as
// /signup?with=…: the provider vouched for the email, so step 1 only shows whom
// and lets them fix their name, and no password is asked.
export function Signup() {
  const { me, refresh } = useSession();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const providers = useProviders();
  const { pending, checking, clear } = usePending(params.get("with") === "google" || params.get("with") === "github");
  const invite = params.get("invite") ?? "";
  const [inviteOrg, setInviteOrg] = useState("");
  const [inviteRole, setInviteRole] = useState<OrgRole>("member");
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const asked = params.get("org");
  const [wanted] = useState(() => asked ?? (params.has("with") ? peekOrg() : null));
  const [cloud, setCloud] = useState<"community" | "create">(wanted === null ? "community" : "create");
  const [role, setRole] = useState<"consumer" | "provider">("consumer");
  const [orgName, setOrgName] = useState(wanted ?? "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const bot = useBotCheck();
  useEffect(() => {
    if (asked !== null) rememberOrg(asked);
  }, [asked]);
  useEffect(() => {
    if (!invite) return;
    api<{ org_name: string; org_role: OrgRole }>(`/api/v1/invites/${encodeURIComponent(invite)}`)
      .then((r) => {
        setInviteOrg(r.org_name);
        setInviteRole(r.org_role);
      })
      .catch((e) => setErr((e as Error).message));
  }, [invite]);
  useEffect(() => {
    if (pending) setName(pending.name);
  }, [pending]);
  if (me) return <Navigate to="/" replace />;

  const steps = invite ? ["Account"] : cloud === "community" ? ["Account", "Your cloud", "How you'll use it"] : ["Account", "Your cloud"];
  const next = (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (step === 1 && !pending && password.length < 8) return setErr("Use a password of at least 8 characters.");
    if (step === 2 && cloud === "create" && !orgName.trim()) return setErr("Enter your organization's name.");
    if (step < steps.length) return setStep(step + 1);
    submit();
  };
  const submit = async () => {
    setBusy(true);
    try {
      const org = invite ? { mode: "invite", invite } : cloud === "create" ? { mode: "create", name: orgName.trim() } : { mode: "community" };
      // With a provider, the server takes the email from it, and there is no password.
      const turnstile = await bot.token();
      const body = pending ? { name, role, org, turnstile } : { name, email, password, role, org, turnstile };
      const { user } = await api<{ user: Account }>("/api/v1/auth/signup", { method: "POST", body });
      rememberTour(user.id); // before refresh, which opens the dashboard
      await refresh();
      nav(peekNext() ?? (invite ? (inviteRole === "maintainer" ? "/servers" : "/deploy") : cloud === "create" ? "/org/servers" : role === "provider" ? "/provide/add" : "/deploy"));
    } catch (e) {
      const msg = (e as Error).message;
      setErr(msg);
      if (/password/i.test(msg)) setStep(1); // a password the server refused: back to where it is typed
      bot.reset(); // a token works once
    }
    setBusy(false);
  };
  // differentWay drops the provider's sign-in and goes back to the email form.
  const differentWay = async () => {
    await api("/api/v1/auth/pending", { method: "DELETE" }).catch(() => {});
    clear();
    setName("");
    setErr("");
    setStep(1);
    setParams(
      (p) => {
        p.delete("with");
        return p;
      },
      { replace: true },
    );
  };

  const heading = invite
    ? inviteRole === "maintainer"
      ? { title: `Join ${inviteOrg || "your organization"}`, sub: `You were invited to ${inviteOrg || "an organization"} as a member: join your servers to its pool with your own key, and deploy apps on it at no cost.` }
      : { title: `Join ${inviteOrg || "your organization"}`, sub: `You were invited to ${inviteOrg || "an organization"} as a consumer: deploy apps on its own servers, at no cost.` }
    : step === 1
      ? { title: "Create your account", sub: cloud === "create" ? `Then you create ${orgName.trim() || "your organization"} and become its admin.` : "Deploy apps with a public URL, or share a machine's spare capacity." }
      : step === 2
        ? { title: "Choose your cloud", sub: "Where your apps run, and who you share capacity with." }
        : { title: "How will you use it?", sub: "This sets where you start. You can do both later." };

  return (
    <AuthLayout footer={<>Have an account? <Link to="/login" className="link font-medium">Log in</Link></>}>
      <div className="flex flex-col gap-4">
        {steps.length > 1 && (
          <div className="flex flex-col gap-2.5" aria-label={`Step ${step} of ${steps.length}: ${steps[step - 1]}`}>
            <div className="flex gap-1.5" aria-hidden>
              {steps.map((s, i) => (
                <span key={s} className="min-w-0 flex-1"><DotMeter value={i < step ? 1 : 0} /></span>
              ))}
            </div>
            <span className="text-xs text-fg-3 tnum">Step {step} of {steps.length} · {steps[step - 1]}</span>
          </div>
        )}
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[28px] font-semibold leading-9 tracking-[-0.035em]">{heading.title}</h1>
          <p className="text-base text-fg-3">{heading.sub}</p>
        </div>
      </div>
      {step === 1 && !pending && <SigninNote note={params.get("signin")} />}
      {step === 1 && !pending && !checking && <ProviderButtons providers={providers} query={invite ? `invite=${encodeURIComponent(invite)}` : undefined} />}
      <form className="flex flex-col gap-4" onSubmit={next} aria-busy={checking || undefined}>
        {step === 1 && pending && (
          <>
            <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-2/60 px-4 py-3">
              <ProviderLogo provider={pending.provider} className="size-5 shrink-0" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{pending.email}</span>
                <span className="truncate text-sm text-fg-3">
                  Signed in with {providerName[pending.provider]}{pending.provider === "github" ? ` as ${pending.label}` : ""}
                </span>
              </div>
              <Button variant="ghost" size="sm" onClick={differentWay}>
                Change
              </Button>
            </div>
            <Field label="Your name" htmlFor="name">
              <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
            </Field>
          </>
        )}
        {step === 1 && !pending && (
          <>
            <Field label="Your name" htmlFor="name">
              <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
            </Field>
            <Field label="Email" htmlFor="email">
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Field label="Password" htmlFor="password" hint="At least 8 characters, and not one known from a data breach.">
              <PasswordInput id="password" autoComplete="new-password" value={password} onChange={setPassword} />
            </Field>
          </>
        )}
        {step === 2 && (
          <>
            <ChoiceCards value={cloud} onChange={setCloud} label="Your cloud" className="sm:grid-cols-1">
              <ChoiceCard value="community" icon={<Globe />} title="Community cloud" description="Open to everyone: people share laptops and use what others share, for credits." />
              <ChoiceCard value="create" icon={<Building2 />} title="New organization" description="A private cloud on your own servers, for your team or lab. You run it." />
            </ChoiceCards>
            {cloud === "create" && (
              <Field label="Organization name" htmlFor="org">
                <Input id="org" value={orgName} maxLength={60} onChange={(e) => setOrgName(e.target.value)} autoComplete="organization" autoFocus />
              </Field>
            )}
            <p className="text-sm text-fg-3">Joining an organization that exists? Ask its admin for the invite link.</p>
          </>
        )}
        {step === 3 && (
          <ChoiceCards value={role} onChange={setRole} label="How you'll use it" className="sm:grid-cols-1">
            <ChoiceCard value="consumer" icon={<Rocket />} title="Deploy apps" description="Run your images and APIs on shared capacity and get a public URL." />
            <ChoiceCard value="provider" icon={<Laptop />} title="Provide capacity" description="Share a laptop or a server's spare CPU and memory, and earn credits." />
          </ChoiceCards>
        )}
        {bot.widget}
        {err && <Notice tone="bad">{err}</Notice>}
        <div className="mt-2 flex items-center gap-2">
          {step > 1 && (
            <Button variant="secondary" size="lg" onClick={() => setStep(step - 1)} aria-label="Back">
              <ArrowLeft />
            </Button>
          )}
          <Button type="submit" size="lg" className="flex-1" loading={busy} disabled={(!!invite && !inviteOrg) || checking}>
            {step < steps.length ? "Continue" : invite ? "Join" : "Create account"}
          </Button>
        </div>
      </form>
      {step === 1 && (
        <p className="-mt-4 text-center text-xs text-fg-3">
          By creating an account, you agree to the <Link to="/terms" className="link">Terms and conditions</Link> and the{" "}
          <Link to="/privacy" className="link">Privacy policy</Link>.
        </p>
      )}
    </AuthLayout>
  );
}

// Forgot: a forgotten password (decision 0043). The server answers the same
// whether or not the address has an account, and emails a link and a code
// that work for 10 minutes. The code is for an email read on another device:
// it is swapped here for the link's token, and /reset takes over.
export function Forgot() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0); // seconds until Resend works
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<"" | "send" | "code">("");
  const bot = useBotCheck();
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  const send = async (to: string) => {
    setBusy("send");
    setErr("");
    try {
      const turnstile = await bot.token();
      const r = await api<{ resend_after: number }>("/api/v1/password/forgot", { method: "POST", body: { email: to, turnstile } });
      setSentTo(to.trim());
      setWait(r.resend_after);
    } catch (e) {
      setErr((e as Error).message);
    }
    bot.reset(); // a token works once, and Resend needs its own
    setBusy("");
  };
  const check = async (e: FormEvent) => {
    e.preventDefault();
    setBusy("code");
    setErr("");
    try {
      const r = await api<{ token: string }>("/api/v1/password/code", { method: "POST", body: { email: sentTo, code } });
      nav(`/reset#token=${r.token}`, { replace: true });
    } catch (e) {
      setErr((e as Error).message);
      setBusy("");
    }
  };
  if (!sentTo) {
    return (
      <AuthLayout footer={<>Remembered it? <Link to="/login" className="link font-medium">Log in</Link></>}>
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[28px] font-semibold leading-9 tracking-[-0.035em]">Reset your password</h1>
          <p className="text-base text-fg-3">Enter your account's email. We'll send a link and a code that work for 10 minutes.</p>
        </div>
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); send(email); }}>
          <Field label="Email" htmlFor="email">
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </Field>
          {bot.widget}
          {err && <Notice tone="bad">{err}</Notice>}
          <Button type="submit" size="lg" className="mt-2 w-full" loading={busy === "send"}>Send reset email</Button>
        </form>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout footer={<>Remembered it? <Link to="/login" className="link font-medium">Log in</Link></>}>
      <div className="flex flex-col gap-3">
        <IconTile><MailCheck /></IconTile>
        <h1 className="font-display text-[28px] font-semibold leading-9 tracking-[-0.035em]">Check your email</h1>
        <p className="text-base text-fg-3">
          If an account uses <span className="font-medium text-fg">{sentTo}</span>, we've sent it a link and a 6-digit code. It can take a minute; look in your spam folder too.
        </p>
      </div>
      <form className="flex flex-col gap-4" onSubmit={check}>
        <Field label="Code from the email" htmlFor="code" hint="Reading the email on another device? Type its code here.">
          <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7}
            placeholder="123 456" spellCheck={false} className="max-w-40 font-mono text-lg tracking-[0.2em]" autoFocus />
        </Field>
        {bot.widget}
        {err && <Notice tone="bad">{err}</Notice>}
        <Button type="submit" size="lg" className="w-full" loading={busy === "code"} disabled={code.replace(/\D/g, "").length !== 6}>Continue</Button>
        <div className="flex items-center justify-between gap-2 text-sm">
          <Button variant="ghost" size="sm" disabled={wait > 0 || !!busy} onClick={() => send(sentTo)}>
            {wait > 0 ? `Resend in ${wait}s` : "Resend email"}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => { setSentTo(""); setCode(""); setErr(""); }}>Use a different email</Button>
        </div>
      </form>
    </AuthLayout>
  );
}

// ResetPassword: /reset#token=…, from the email's button or a code. The token
// sits after the #, so it never reaches a server's log; the page takes it out
// of the address bar at once, and keeps it only in memory.
export function ResetPassword() {
  const { refresh } = useSession();
  const nav = useNavigate();
  const loc = useLocation();
  const [token] = useState(() => new URLSearchParams(loc.hash.slice(1)).get("token") ?? "");
  const [info, setInfo] = useState<{ email: string; has_password: boolean } | null>(null);
  const [gone, setGone] = useState<"" | "missing" | "used">("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (loc.hash) window.history.replaceState(window.history.state, "", loc.pathname);
    if (!token) return setGone("missing");
    api<{ email: string; has_password: boolean }>("/api/v1/password/look", { method: "POST", body: { token } })
      .then(setInfo, () => setGone("used"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setErr("Use a password of at least 8 characters.");
    setBusy(true);
    setErr("");
    try {
      await api("/api/v1/password/reset", { method: "POST", body: { token, password } });
      setDone(true);
      refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  const first = info && !info.has_password;
  return (
    <AuthLayout footer={done ? null : <>Remembered it? <Link to="/login" className="link font-medium">Log in</Link></>}>
      {done ? (
        <>
          <div className="flex flex-col gap-3">
            <IconTile className="text-ok-fg"><Check /></IconTile>
            <h1 className="font-display text-[28px] font-semibold leading-9 tracking-[-0.035em]">{first ? "Password set" : "Password changed"}</h1>
            <p className="text-base text-fg-3">
              You're signed in here. Every other device was signed out: the desktop app and the CLI ask you to log in again. Your machines and apps keep running.
            </p>
          </div>
          <Button size="lg" className="w-full" onClick={() => nav("/", { replace: true })}>Go to the dashboard</Button>
        </>
      ) : gone ? (
        <>
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-[28px] font-semibold leading-9 tracking-[-0.035em]">This link doesn't work</h1>
            <p className="text-base text-fg-3">
              {gone === "missing"
                ? "Part of it is missing: open the button in the email again, or send a new email."
                : "It has expired or was already used. A reset link works once, for 10 minutes, and only the newest one works."}
            </p>
          </div>
          <Button size="lg" className="w-full" onClick={() => nav("/forgot")}>Send a new link</Button>
        </>
      ) : !info ? (
        <Skeleton className="h-56 w-full rounded-xl" />
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-[28px] font-semibold leading-9 tracking-[-0.035em]">{first ? "Set a password" : "Set a new password"}</h1>
            <p className="text-base text-fg-3">For <span className="font-medium text-fg">{info.email}</span>. Saving it signs out every other device.</p>
          </div>
          <form className="flex flex-col gap-4" onSubmit={save}>
            {/* The email, for password managers to file the new password under. */}
            <input type="email" autoComplete="username" value={info.email} readOnly hidden />
            <Field label="New password" htmlFor="new-password" hint="At least 8 characters, and not one known from a data breach.">
              <PasswordInput id="new-password" autoComplete="new-password" value={password} onChange={setPassword} autoFocus />
            </Field>
            {err && <Notice tone="bad">{err}</Notice>}
            <Button type="submit" size="lg" className="mt-2 w-full" loading={busy}>Save password</Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}

// ConfirmEmail: the link in an email that confirms an address (decision 0078):
// a new account's, which brings its free credits, or the one an account
// changes to. Opening it changes nothing until the button is pressed: mail
// scanners open links too. It may be another device than the one signed in.
export function ConfirmEmail() {
  const { me, refresh } = useSession();
  const nav = useNavigate();
  const loc = useLocation();
  const [token] = useState(() => new URLSearchParams(loc.hash.slice(1)).get("token") ?? "");
  const [info, setInfo] = useState<{ email: string; change: boolean } | null>(null);
  const [done, setDone] = useState<{ credits_added: boolean } | null>(null);
  const [gone, setGone] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (loc.hash) window.history.replaceState(window.history.state, "", loc.pathname);
    if (!token) return setGone(true);
    api<{ email: string; change: boolean }>("/api/v1/email/look", { method: "POST", body: { token } })
      .then(setInfo, (e) => (e instanceof ApiError && e.status === 404 ? setGone(true) : setErr((e as Error).message)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const confirm = async () => {
    setBusy(true);
    setErr("");
    try {
      setDone(await api<{ credits_added: boolean }>("/api/v1/email/confirm", { method: "POST", body: { token } }));
      refresh();
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setGone(true);
      else setErr((e as Error).message);
    }
    setBusy(false);
  };
  const on = <Button size="lg" className="w-full" onClick={() => nav(me ? "/" : "/login", { replace: true })}>{me ? "Go to the dashboard" : "Log in"}</Button>;
  const h1 = "font-display text-[28px] font-semibold leading-9 tracking-[-0.035em]";
  return (
    <AuthLayout footer={null}>
      {done ? (
        <>
          <div className="flex flex-col gap-3">
            <IconTile className="text-ok-fg"><Check /></IconTile>
            <h1 className={h1}>{info?.change ? "Email changed" : "Email confirmed"}</h1>
            <p className="text-base text-fg-3">
              {info?.change && <>You sign in with <span className="font-medium text-fg">{info.email}</span> from now on. </>}
              {done.credits_added ? "Your free credits are in your account." : !info?.change && "Thanks, that's all."}
            </p>
          </div>
          {on}
        </>
      ) : gone ? (
        <>
          <div className="flex flex-col gap-2">
            <h1 className={h1}>This link doesn't work</h1>
            <p className="text-base text-fg-3">It has expired or was already used. A link works once, for 24 hours, and only the newest one works. Send a new one from your dashboard.</p>
          </div>
          {on}
        </>
      ) : !info ? (
        err ? <Notice tone="bad" title="Could not check this link" onRetry={() => window.location.reload()}>{err}</Notice> : <Skeleton className="h-40 w-full rounded-xl" />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <IconTile><MailCheck /></IconTile>
            <h1 className={h1}>{info.change ? "Confirm your new email" : "Confirm your email"}</h1>
            <p className="text-base text-fg-3">
              {info.change ? "Your Meshly account will use " : "Confirm that you made a Meshly account with "}
              <span className="font-medium text-fg [overflow-wrap:anywhere]">{info.email}</span>. If that wasn't you, close this page.
            </p>
          </div>
          {err && <Notice tone="bad">{err}</Notice>}
          <Button size="lg" className="w-full" loading={busy} onClick={confirm}>Confirm email</Button>
        </>
      )}
    </AuthLayout>
  );
}

// The Meshly desktop app signs in here (decision 0047), as Claude's desktop
// app does: it opens /desktop-signin?port=…&state=…&challenge=…[&with=google]
// in the person's browser and listens on 127.0.0.1:port. Someone not signed
// in goes to Google or GitHub (or Log in) and comes back; then the page asks
// for a one-time code and sends the browser to the app, which trades it for a
// session with the secret it kept. Nothing to copy or compare.
const DESKTOP_FRESH = "meshly-desktop-fresh"; // signed in just for this, in this tab

export function DesktopSignin() {
  const { me, logout } = useSession();
  const loc = useLocation();
  const providers = useProviders();
  const [params] = useSearchParams();
  const port = Number(params.get("port"));
  const state = params.get("state") ?? "";
  const challenge = params.get("challenge") ?? "";
  const provider = params.get("with");
  const ok = port >= 1024 && port <= 65535 && /^[A-Za-z0-9_-]{16,128}$/.test(state) && /^[A-Za-z0-9_-]{43}$/.test(challenge);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [fresh] = useState(() => {
    try {
      return sessionStorage.getItem(DESKTOP_FRESH) === "1";
    } catch {
      return false;
    }
  });
  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ redirect: string }>("/api/v1/desktop/authorize", { method: "POST", body: { port, state, challenge } });
      try {
        sessionStorage.removeItem(DESKTOP_FRESH);
      } catch {
        // nothing to clear
      }
      window.location.href = r.redirect; // the app's own page says it is signed in
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  // Back from signing in for this: on to the app at once.
  useEffect(() => {
    if (me && ok && fresh) go();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, ok, fresh]);
  // Not signed in: remember this page, then straight to the provider the app
  // asked for (when this server offers it), or Log in.
  const away = !me && ok;
  const toProvider = away && (provider === "google" || provider === "github") && providers?.[provider];
  useEffect(() => {
    if (!away || providers === null) return;
    const p = new URLSearchParams(loc.search);
    p.delete("with");
    rememberNext(`${loc.pathname}?${p.toString()}`);
    try {
      sessionStorage.setItem(DESKTOP_FRESH, "1");
    } catch {
      // without storage the person presses Continue once back
    }
    if (toProvider) window.location.replace(startURL(provider as Provider));
  }, [away, providers, toProvider, provider, loc.pathname, loc.search]);
  if (away && providers !== null && !toProvider) return <Navigate to="/login" replace />;
  if (away || (me && ok && fresh && !err)) {
    return (
      <AuthLayout footer={<>Signing in to the Meshly app on this computer.</>}>
        <Skeleton className="h-28 w-full rounded-xl" />
      </AuthLayout>
    );
  }
  return (
    <AuthLayout footer={<>Only continue if you opened this from the Meshly app yourself, just now.</>}>
      <div className="flex flex-col items-start gap-4">
        <IconTile><Laptop /></IconTile>
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-medium tracking-tight">Sign in to the Meshly app</h1>
          <p className="text-sm text-fg-3">
            {ok ? <>You're signed in as <span className="font-medium text-fg-2">{me?.user.email}</span>. The Meshly app on this computer will use this account.</>
              : "This link is missing parts. Press Continue with Google (or GitHub) in the Meshly app again."}
          </p>
        </div>
      </div>
      {err && <Notice tone="bad">{err}</Notice>}
      {ok && (
        <div className="flex flex-col gap-2.5">
          <Button size="lg" className="w-full" loading={busy} onClick={go}><Check />Continue as {me?.user.name || me?.user.email}</Button>
          <Button size="lg" variant="secondary" className="w-full" disabled={busy} onClick={() => logout().then(() => window.location.reload())}>Use another account</Button>
        </div>
      )}
    </AuthLayout>
  );
}
