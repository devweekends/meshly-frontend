import { KeyRound } from "lucide-react";
import { FormEvent, ReactNode, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { api, Provider, SigninMethods } from "../api";
import { Details, PageHeader } from "../components/page";
import { ProviderLogo, providerName, signinNotes, startURL, useProviders } from "../components/signin";
import { Button, buttonVariants } from "../components/ui/button";
import { Card, CardHeader } from "../components/ui/card";
import { useConfirm } from "../components/ui/confirm";
import { Dialog } from "../components/ui/dialog";
import { Notice, Skeleton } from "../components/ui/feedback";
import { Field, Input, PasswordInput } from "../components/ui/input";
import { inOrg, orgRoleName, useSession } from "../session";

// Account: who you are, and the ways you sign in: a password, Google, GitHub.
// Any of them will do, and the last one can't be removed. The desktop app and
// the CLI log in with a password, so an account made with Google or GitHub
// sets one here first.
export function AccountPage() {
  const { me } = useSession();
  const [params, setParams] = useSearchParams();
  const confirm = useConfirm();
  const [methods, setMethods] = useState<SigninMethods | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [passwordOpen, setPasswordOpen] = useState(false);
  const u = me!.user;
  const note = signinNotes[params.get("signin") ?? ""];

  const load = () => {
    setLoadErr("");
    api<SigninMethods>("/api/v1/me/sign-in")
      .then(setMethods)
      .catch((e) => setLoadErr((e as Error).message));
  };
  useEffect(load, []);

  const linkedCount = (methods?.providers.filter((p) => p.linked).length ?? 0) + (methods?.password ? 1 : 0);
  const disconnect = async (p: Provider) => {
    const name = providerName[p];
    const ok = await confirm({
      title: `Stop signing in with ${name}?`,
      description:
        p === "github"
          ? "You can connect it again at any time. Your GitHub connection for importing repositories stays; remove that on the import page."
          : "You can connect it again at any time.",
      confirmLabel: `Disconnect ${name}`,
      destructive: true,
    });
    if (!ok) return;
    try {
      setMethods(await api<SigninMethods>(`/api/v1/me/sign-in/${p}`, { method: "DELETE" }));
      toast.success(`${name} disconnected`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <>
      <PageHeader title="Account" description="Your details, and the ways you sign in." />
      {note && (
        <Notice tone={note.tone} action={<Button variant="ghost" size="sm" onClick={() => setParams({}, { replace: true })}>Dismiss</Button>}>
          {note.text}
        </Notice>
      )}
      <Card>
        <CardHeader title="Profile" />
        <div className="p-5">
          <Details
            items={[
              ["Name", u.name],
              ["Email", u.email],
              ["Cloud", inOrg(u) ? u.org_name : "Community cloud"],
              // In the community everyone both deploys and shares, so only an organization has roles.
              ...(inOrg(u) ? [["Role", orgRoleName(u)] as [string, string]] : []),
              ...(u.is_admin ? [["Platform", "Platform admin"] as [string, string]] : []),
            ]}
          />
        </div>
      </Card>
      <Card>
        <CardHeader title="Sign-in methods" description="Log in with any of these. Keep at least one." />
        {loadErr ? (
          <div className="p-5">
            <Notice tone="bad" title="Could not load your sign-in methods" onRetry={load}>{loadErr}</Notice>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-border border-t border-border">
            <MethodRow
              icon={<KeyRound className="size-5 text-fg-2" />}
              title="Password"
              detail={
                !methods ? null : methods.password
                  ? "Set. The desktop app logs in with it."
                  : "Not set. The desktop app needs one to log in; the meshly command signs in in the browser."
              }
              action={
                methods && (
                  <Button variant="secondary" size="sm" onClick={() => setPasswordOpen(true)}>
                    {methods.password ? "Change" : "Set a password"}
                  </Button>
                )
              }
            />
            {(methods?.providers ?? [{ provider: "google" as Provider }, { provider: "github" as Provider }]).map((p) => {
              const m = methods?.providers.find((x) => x.provider === p.provider);
              return (
                <MethodRow
                  key={p.provider}
                  icon={<ProviderLogo provider={p.provider} className="size-5" />}
                  title={providerName[p.provider]}
                  detail={!m ? null : m.linked ? `Connected as ${m.label}` : m.enabled ? "Not connected" : "Not offered on this server yet"}
                  action={
                    !m ? null : m.linked ? (
                      <Button variant="secondary" size="sm" onClick={() => disconnect(m.provider)} disabled={linkedCount < 2} title={linkedCount < 2 ? "It is your only way to sign in" : undefined}>
                        Disconnect
                      </Button>
                    ) : m.enabled ? (
                      <a href={startURL(m.provider, "link=1")} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                        Connect
                      </a>
                    ) : null
                  }
                />
              );
            })}
          </ul>
        )}
      </Card>
      {methods && (
        <PasswordDialog
          open={passwordOpen}
          onOpenChange={setPasswordOpen}
          hasPassword={methods.password}
          onSaved={(m) => {
            setMethods(m);
            setPasswordOpen(false);
            toast.success(methods.password ? "Password changed. Your other devices were signed out." : "Password set. You can use it in the desktop app and the CLI.");
          }}
        />
      )}
    </>
  );
}

function MethodRow({ icon, title, detail, action }: { icon: ReactNode; title: string; detail: ReactNode; action: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2/60" aria-hidden>
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 basis-48 flex-col">
        <span className="text-sm font-medium">{title}</span>
        {detail === null ? <Skeleton className="mt-1 h-3.5 w-40" /> : <span className="text-sm text-fg-3">{detail}</span>}
      </div>
      {action}
    </li>
  );
}

function PasswordDialog({ open, onOpenChange, hasPassword, onSaved }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  hasPassword: boolean;
  onSaved: (m: SigninMethods) => void;
}) {
  const { me } = useSession();
  const providers = useProviders(); // reset: this server can email a password reset
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  // Fixed while open, so the words don't change as it closes after saving.
  const [had, setHad] = useState(hasPassword);
  useEffect(() => {
    if (open) {
      setCurrent("");
      setPassword("");
      setErr("");
      setHad(hasPassword);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setErr("Use a password of at least 8 characters.");
    setBusy(true);
    setErr("");
    try {
      onSaved(await api<SigninMethods>("/api/v1/me/password", { method: "PUT", body: { current, password } }));
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={had ? "Change your password" : "Set a password"}
      description={had ? "Your other devices will be signed out." : "You'll still be able to sign in with Google or GitHub too."}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="password-form" loading={busy}>{had ? "Change password" : "Set password"}</Button>
        </>
      }
    >
      <form id="password-form" className="flex flex-col gap-4" onSubmit={save}>
        {had && (
          <Field label="Current password" htmlFor="current"
            hint={providers?.reset && <>Forgot it? <Link to={`/forgot?email=${encodeURIComponent(me?.user.email ?? "")}`} className="link">Reset it by email</Link></>}>
            <Input id="current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoFocus />
          </Field>
        )}
        <Field label="New password" htmlFor="new-password" hint="At least 8 characters, and not one known from a data breach.">
          <PasswordInput id="new-password" autoComplete="new-password" value={password} onChange={setPassword} autoFocus={!had} />
        </Field>
        {err && <Notice tone="bad">{err}</Notice>}
      </form>
    </Dialog>
  );
}
