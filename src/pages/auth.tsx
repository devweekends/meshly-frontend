import { ArrowLeft, Building2, Globe, Laptop, Rocket } from "lucide-react";
import { FormEvent, ReactNode, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { peekNext } from "../lib/next";
import { api, OrgRole, PendingSignin } from "../api";
import { Wordmark } from "../components/logo";
import { ProviderButtons, ProviderLogo, providerName, signinNotes, useProviders } from "../components/signin";
import { Button } from "../components/ui/button";
import { ChoiceCard, ChoiceCards } from "../components/ui/choice";
import { Notice } from "../components/ui/feedback";
import { Field, Input } from "../components/ui/input";
import { cn } from "../lib/utils";
import { useSession } from "../session";

// AuthLayout: the brand in the corner, one form in the middle.
function AuthLayout({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  return (
    <div className="relative flex min-h-full flex-col overflow-hidden">
      <div aria-hidden className="hero-grid absolute inset-0 -z-10" />
      <header className="flex h-16 items-center px-6">
        <Link to="/" className="flex items-center rounded-md" aria-label="Meshly home">
          <Wordmark className="h-6" />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-[min(12vh,96px)]">
        <div className="flex w-full max-w-[420px] flex-col gap-6">
          <div className="rise flex flex-col gap-7 rounded-2xl border border-border bg-surface p-6 shadow-lg sm:p-8">{children}</div>
          <p className="text-center text-sm text-fg-3">{footer}</p>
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
          <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus={!!pending} />
        </Field>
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
  const [cloud, setCloud] = useState<"community" | "create">("community");
  const [role, setRole] = useState<"consumer" | "provider">("consumer");
  const [orgName, setOrgName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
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
      const body = pending ? { name, role, org } : { name, email, password, role, org };
      await api("/api/v1/auth/signup", { method: "POST", body });
      await refresh();
      nav(peekNext() ?? (invite ? (inviteRole === "maintainer" ? "/servers" : "/deploy") : cloud === "create" ? "/org/servers" : role === "provider" ? "/provide/add" : "/deploy"));
    } catch (e) {
      setErr((e as Error).message);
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
      ? { title: "Create your account", sub: "Deploy apps with a public URL, or share a machine's spare capacity." }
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
                <span key={s} className={cn("h-1 flex-1 rounded-full", i < step ? "bg-primary" : "bg-surface-3")} />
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
            <Field label="Password" htmlFor="password" hint="At least 8 characters.">
              <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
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
                <Input id="org" value={orgName} onChange={(e) => setOrgName(e.target.value)} autoComplete="organization" autoFocus />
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
          By creating an account, you agree to the <Link to="/terms" className="link">Terms of service</Link> and the{" "}
          <Link to="/privacy" className="link">Privacy policy</Link>.
        </p>
      )}
    </AuthLayout>
  );
}
