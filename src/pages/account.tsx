import { KeyRound, Laptop, Monitor, SquareTerminal } from "lucide-react";
import { FormEvent, ReactNode, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { api, DeviceSession, Provider, SigninMethods } from "../api";
import { Details, PageHeader } from "../components/page";
import { ProviderLogo, providerName, signinNotes, startURL, useProviders } from "../components/signin";
import { Button, buttonVariants } from "../components/ui/button";
import { Card, CardHeader } from "../components/ui/card";
import { useConfirm } from "../components/ui/confirm";
import { Dialog } from "../components/ui/dialog";
import { Notice, Skeleton } from "../components/ui/feedback";
import { Field, Input, PasswordInput } from "../components/ui/input";
import { ago, stamp } from "../format";
import { inOrg, orgRoleName, useSession } from "../session";

// Account: who you are, and the ways you sign in: a password, Google, GitHub.
// Any of them will do, and the last one can't be removed. The desktop app and
// the CLI log in with a password, so an account made with Google or GitHub
// sets one here first. Then the devices signed in, and your data: a copy of
// it, and deleting the account (decisions 0078 and 0080).
export function AccountPage() {
  const { me, refresh } = useSession();
  const [params, setParams] = useSearchParams();
  const confirm = useConfirm();
  const [methods, setMethods] = useState<SigninMethods | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [editing, setEditing] = useState<"" | "name" | "email">("");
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

  const keepEmail = async () => {
    try {
      setMethods(await api<SigninMethods>("/api/v1/me/email", { method: "DELETE" }));
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <>
      <PageHeader title="Account" description="Your details, the ways you sign in, and your data." />
      {note && (
        <Notice tone={note.tone} action={<Button variant="ghost" size="sm" onClick={() => setParams({}, { replace: true })}>Dismiss</Button>}>
          {note.text}
        </Notice>
      )}
      <Card>
        <CardHeader
          title="Profile"
          actions={
            <>
              <Button variant="secondary" size="sm" onClick={() => setEditing("name")}>Change name</Button>
              <Button variant="secondary" size="sm" onClick={() => setEditing("email")} disabled={!methods}>Change email</Button>
            </>
          }
        />
        <div className="flex flex-col gap-4 p-5">
          {methods?.new_email && (
            <Notice title="Confirm your new email" action={<Button variant="ghost" size="sm" onClick={keepEmail}>Cancel the change</Button>}>
              We sent a link to {methods.new_email}. Your email changes once you confirm it there.
            </Notice>
          )}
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
      <Devices />
      <YourData hasPassword={!!methods?.password} ready={!!methods} />
      <NameDialog open={editing === "name"} onClose={() => setEditing("")} onSaved={refresh} />
      {methods && <EmailDialog open={editing === "email"} onClose={() => setEditing("")} hasPassword={methods.password} onSaved={setMethods} onSetPassword={() => { setEditing(""); setPasswordOpen(true); }} />}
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

function NameDialog({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => Promise<void> }) {
  const { me } = useSession();
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setName(me!.user.name);
      setErr("");
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await api("/api/v1/me/name", { method: "PUT", body: { name } });
      await onSaved();
      toast.success("Name changed");
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Change your name"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="name-form" loading={busy} disabled={!name.trim()}>Save</Button>
        </>
      }
    >
      <form id="name-form" onSubmit={save}>
        <Field label="Your name" htmlFor="account-name" error={err}>
          <Input id="account-name" autoComplete="name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} required autoFocus />
        </Field>
      </form>
    </Dialog>
  );
}

// EmailDialog asks for the new address and the password. Nothing changes until
// the link sent to the new address is used, and the old one is told.
function EmailDialog({ open, onClose, hasPassword, onSaved, onSetPassword }: {
  open: boolean;
  onClose: () => void;
  hasPassword: boolean;
  onSaved: (m: SigninMethods) => void;
  onSetPassword: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setEmail("");
      setPassword("");
      setErr("");
    }
  }, [open]);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      onSaved(await api<SigninMethods>("/api/v1/me/email", { method: "PUT", body: { email, password } }));
      toast.success(`We sent a link to ${email.trim()}`);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Change your email"
      description={hasPassword ? "We send a link to the new address. Your email changes once you confirm it there." : "Set a password first: it proves that the change comes from you."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          {hasPassword
            ? <Button type="submit" form="email-form" loading={busy}>Send the link</Button>
            : <Button onClick={onSetPassword}>Set a password</Button>}
        </>
      }
    >
      {hasPassword && (
        <form id="email-form" className="flex flex-col gap-4" onSubmit={save}>
          <Field label="New email" htmlFor="new-email">
            <Input id="new-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </Field>
          <Field label="Your password" htmlFor="email-password">
            <Input id="email-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          {err && <Notice tone="bad">{err}</Notice>}
        </form>
      )}
    </Dialog>
  );
}

const deviceName = (d: DeviceSession) => (d.client === "desktop" ? "Meshly desktop app" : d.client === "cli" ? "meshly command" : d.browser && d.browser !== "a browser" ? d.browser : "A browser");

// Devices: where you are signed in, and signing one or all the others out.
function Devices() {
  const confirm = useConfirm();
  const [list, setList] = useState<DeviceSession[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const load = () => {
    setErr("");
    return api<DeviceSession[]>("/api/v1/me/sessions").then(setList).catch((e) => setErr((e as Error).message));
  };
  useEffect(() => { load(); }, []);
  const end = async (id: string, said: string) => {
    setBusy(id);
    try {
      await api(`/api/v1/me/sessions/${id}`, { method: "DELETE" });
      toast.success(said);
    } catch (e) {
      toast.error((e as Error).message);
    }
    await load();
    setBusy("");
  };
  const endOthers = async () => {
    if (await confirm({
      title: "Sign out your other devices?",
      description: "The desktop app and the meshly command ask you to log in again. Your machines and apps keep running.",
      confirmLabel: "Sign them out",
    })) end("others", "Your other devices are signed out");
  };
  const others = list?.filter((d) => !d.current).length ?? 0;
  return (
    <Card>
      <CardHeader title="Devices" description="Where you are signed in. If you don't know one, sign it out and change your password."
        actions={others > 1 && <Button variant="secondary" size="sm" onClick={endOthers} loading={busy === "others"}>Sign out the others</Button>} />
      {err ? (
        <div className="p-5"><Notice tone="bad" title="Could not load your devices" onRetry={load}>{err}</Notice></div>
      ) : (
        <ul className="mt-3 divide-y divide-border border-t border-border">
          {(list ?? [null]).map((d) => (
            <MethodRow
              key={d?.id ?? "loading"}
              icon={d?.client === "desktop" ? <Laptop className="size-5 text-fg-2" /> : d?.client === "cli" ? <SquareTerminal className="size-5 text-fg-2" /> : <Monitor className="size-5 text-fg-2" />}
              title={d ? deviceName(d) : "This device"}
              detail={d && <span title={d.created ? `Signed in ${stamp(d.created)}` : undefined}>{[d.current ? "This device" : d.seen ? `Used ${ago(d.seen)}` : "Not used lately", d.ip && `from ${d.ip}`].filter(Boolean).join(", ")}</span>}
              action={d && !d.current && <Button variant="secondary" size="sm" loading={busy === d.id} aria-label={`Sign out ${deviceName(d)}`} onClick={() => end(d.id, `${deviceName(d)} is signed out`)}>Sign out</Button>}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

// YourData: a copy of what Meshly keeps about you, and deleting the account.
function YourData({ hasPassword, ready }: { hasPassword: boolean; ready: boolean }) {
  const [deleting, setDeleting] = useState(false);
  return (
    <Card>
      <CardHeader title="Your data" />
      <div className="flex flex-col divide-y divide-border px-5 py-2">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
          <p className="min-w-0 flex-1 basis-64 text-sm text-fg-3"><span className="block font-medium text-fg">Download your data</span>A JSON file with your account, apps, machines, credits and payments. Secrets are named, not included.</p>
          <a href="/api/v1/me/data" download className={buttonVariants({ variant: "secondary", size: "sm" })}>Download</a>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
          <p className="min-w-0 flex-1 basis-64 text-sm text-fg-3"><span className="block font-medium text-fg">Delete your account</span>Removes your apps, jobs, VPSs, sandboxes, volumes and machines, and then your account. It can't be undone.</p>
          <Button variant="danger" size="sm" disabled={!ready} onClick={() => setDeleting(true)}>Delete account</Button>
        </div>
      </div>
      <DeleteDialog open={deleting} onClose={() => setDeleting(false)} hasPassword={hasPassword} />
    </Card>
  );
}

function DeleteDialog({ open, onClose, hasPassword }: { open: boolean; onClose: () => void; hasPassword: boolean }) {
  const { me } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setEmail("");
      setPassword("");
      setErr("");
    }
  }, [open]);
  const mine = me!.user.email;
  const matches = email.trim().toLowerCase() === mine.toLowerCase();
  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (!matches) return;
    setBusy(true);
    setErr("");
    try {
      await api("/api/v1/me", { method: "DELETE", body: { email, password } });
      // A fresh page: nothing of the account stays in this one. The login page says it is done.
      window.location.replace("/login?signin=deleted");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()} title="Delete your account?"
      description={`Everything you run stops and is deleted, with its disks and files${inOrg(me!.user) ? "" : ", and your credits are lost"}. This can't be undone, and we can't bring it back.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="delete-form" variant="danger" loading={busy} disabled={!matches || (hasPassword && !password)}>Delete my account</Button>
        </>
      }
    >
      <form id="delete-form" className="flex flex-col gap-4" onSubmit={go}>
        <Field label={<>Type <span className="font-mono text-xs [overflow-wrap:anywhere]">{mine}</span> to confirm</>} htmlFor="delete-email">
          <Input id="delete-email" autoComplete="off" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </Field>
        {hasPassword && (
          <Field label="Your password" htmlFor="delete-password">
            <Input id="delete-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        )}
        {err && <Notice tone="bad">{err}</Notice>}
      </form>
    </Dialog>
  );
}
