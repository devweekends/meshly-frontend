import { Check, KeyRound, Laptop, ShieldAlert, Terminal, X } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api";
import { Details, PageHeader } from "../components/page";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardFooter, CardHeader } from "../components/ui/card";
import { EmptyState, Notice, Skeleton } from "../components/ui/feedback";
import { Field, Input } from "../components/ui/input";
import { ago, cores, mem } from "../format";
import { clearNext } from "../lib/next";
import { useSession } from "../session";

// What a terminal asks for (device.go), as this page shows it.
interface DeviceRequest {
  code: string;
  purpose: "login" | "join";
  name?: string;
  cpu_milli?: number;
  mem_mb?: number;
  os?: string;
  ip: string;
  created: number;
  expires: number;
}

// ActivatePage: `meshly login` and `meshly join` open it with their code
// (decision 0034). The person checks the code and what is asking, and allows
// it or not. Nothing is allowed without a click here.
export function ActivatePage() {
  const { me } = useSession();
  const [params, setParams] = useSearchParams();
  const code = params.get("code") ?? "";
  const [draft, setDraft] = useState(code);
  const [req, setReq] = useState<DeviceRequest | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<"" | "allow" | "deny">("");
  const [done, setDone] = useState<"" | "allowed" | "denied">("");
  useEffect(() => clearNext(), []); // arrived: signing in brought us here
  useEffect(() => {
    setReq(null);
    setErr("");
    if (!code) return;
    api<DeviceRequest>(`/api/v1/device/${encodeURIComponent(code)}`).then(setReq, (e) => setErr((e as Error).message));
  }, [code]);
  const look = (e: FormEvent) => {
    e.preventDefault();
    setDone("");
    setParams({ code: draft.trim().toUpperCase() });
  };
  const answer = async (allow: boolean) => {
    setBusy(allow ? "allow" : "deny");
    try {
      await api(`/api/v1/device/${encodeURIComponent(code)}`, { method: "POST", body: { allow } });
      setDone(allow ? "allowed" : "denied");
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy("");
  };
  const join = req?.purpose === "join";
  return (
    <>
      <PageHeader title="Allow a terminal" description="The meshly command asks to sign in as you, or to join a computer as yours." />
      {done ? (
        <Card>
          <EmptyState
            icon={done === "allowed" ? <Check /> : <X />}
            title={done === "allowed" ? "Allowed. Go back to your terminal." : "Denied. Nothing was allowed."}
            description={done === "allowed"
              ? join ? "It finishes joining in a few seconds, and the computer shows up under Machines." : "It is signed in as you, and keeps the session until you sign out."
              : "The terminal says so and stops. If you didn't run meshly yourself, nothing more is needed."}
          />
        </Card>
      ) : !code || (err && !req) ? (
        <Card>
          <form onSubmit={look}>
            <CardBody className="flex flex-col gap-4">
              {err && <Notice tone="bad">{err}</Notice>}
              <Field label="The code your terminal shows" htmlFor="code" hint="Like WXYZ-2345. It works for 10 minutes.">
                <Input id="code" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="XXXX-XXXX" autoFocus autoComplete="off" spellCheck={false}
                  className="max-w-48 font-mono uppercase tracking-widest" />
              </Field>
            </CardBody>
            <CardFooter>
              <span />
              <Button type="submit" disabled={!draft.trim()}><KeyRound />Continue</Button>
            </CardFooter>
          </form>
        </Card>
      ) : !req ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : (
        <Card>
          <CardHeader
            title={join ? `Join "${req.name}" as your computer?` : "Sign in the meshly command as you?"}
            description={join
              ? `It will share ${cores(req.cpu_milli ?? 0)} cores and ${mem(req.mem_mb ?? 0)} with ${me?.user.org_name || "the community cloud"}, as ${me?.user.email}.`
              : `It will act as ${me?.user.email}: your VPSs, your apps and your machines, until you sign out.`}
          />
          <CardBody className="flex flex-col gap-5">
            <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-2/50 px-4 py-3">
              {join ? <Laptop className="size-5 text-fg-3" aria-hidden /> : <Terminal className="size-5 text-fg-3" aria-hidden />}
              <span className="text-sm text-fg-2">Check that your terminal shows</span>
              <span className="ml-auto font-mono text-lg font-semibold tracking-widest">{req.code}</span>
            </div>
            <Details items={[
              ...(join ? [["Computer", req.name] as [string, string]] : []),
              ["System", req.os || "Not given"],
              ["From", req.ip || "Unknown"],
              ["Asked", ago(req.created)],
            ]} />
            <Notice tone="warn" title="Only if you ran meshly yourself, just now">
              <span className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                If someone sent you this link or code, press Deny: allowing it would let their computer act as you.
              </span>
            </Notice>
            {err && <Notice tone="bad">{err}</Notice>}
          </CardBody>
          <CardFooter>
            <Button variant="secondary" loading={busy === "deny"} disabled={!!busy} onClick={() => answer(false)}>Deny</Button>
            <Button loading={busy === "allow"} disabled={!!busy} onClick={() => answer(true)}><Check />{join ? "Allow this computer" : "Allow"}</Button>
          </CardFooter>
        </Card>
      )}
    </>
  );
}
