import { ArrowRight, Bot, Check, FlaskConical, Rocket, Terminal, type LucideIcon } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api";
import { useSession } from "../session";
import { BotCheckError, useBotCheck } from "./bot-check";
import { Reveal } from "./motion";
import { Button } from "./ui/button";
import { Field, Input, Textarea } from "./ui/input";

// UseCases: what people run on Meshly, a card each, and a form for anyone whose
// need is not on the list. What is sent lands on the platform admin's Requests
// page (pages/admin.tsx), with the email to answer to.

const uses: { icon: LucideIcon; title: string; body: string; link: [string, string] }[] = [
  { icon: Rocket, title: "One-click hosting", body: "Pick an image or a GitHub repo and press Deploy. Your app gets its own address.", link: ["Deploy an app", "/deploy/new?starter=hello"] },
  { icon: Terminal, title: "VPS", body: "Your own Linux machine, with root. Ubuntu or Debian, and it is yours until you delete it.", link: ["Get a VPS", "/vps/new"] },
  { icon: FlaskConical, title: "Labs", body: "A real machine for each learner, with steps that are checked on it. Your spare computers can host them.", link: ["Host labs", "/download"] },
  { icon: Bot, title: "Cloud VMs for AI agents", body: "Agents run their code in a VM that is thrown away after. No internet unless you allow it.", link: ["Get an API key", "/sandboxes"] },
];

export function UseCases() {
  return (
    <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
      {uses.map(({ icon: Icon, title, body, link: [label, to] }, i) => (
        <Reveal as="li" key={title} delay={i * 60} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-surface p-6">
          <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-fg" aria-hidden><Icon className="size-[22px]" strokeWidth={1.75} /></span>
          <h3 className="mt-2 text-xl font-medium">{title}</h3>
          <p className="text-pretty text-base leading-6 text-fg-2">{body}</p>
          <Link to={to} className="link mt-auto inline-flex min-h-11 w-fit items-center gap-1.5 text-base font-medium">{label}<ArrowRight className="size-4" aria-hidden /></Link>
        </Reveal>
      ))}
      <Reveal as="li" delay={240} className="flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-6 md:col-span-2 lg:col-span-1 lg:col-start-3 lg:row-span-2 lg:row-start-1"><Ask /></Reveal>
    </ul>
  );
}

const Title = ({ title, children }: { title: string; children: ReactNode }) => <div className="flex flex-col gap-2"><h3 className="text-xl font-medium">{title}</h3><p className="text-pretty text-base leading-6 text-fg-2">{children}</p></div>;

// Ask: the form. The server has the last word on what it accepts and says why.
function Ask() {
  const { me } = useSession();
  const [typed, setEmail] = useState<string | null>(null), [need, setNeed] = useState("");
  const [wrong, setWrong] = useState<{ email?: string; need?: string; all?: string }>({}), [busy, setBusy] = useState(false), [sent, setSent] = useState("");
  const email = typed ?? me?.user.email ?? "";
  const bot = useBotCheck({ lazy: true }); // Cloudflare's script loads once someone starts the form

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const w = { email: /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : "Enter your email address.", need: need.trim().length >= 10 ? undefined : "Say a little more about it." };
    setWrong(w);
    if (w.email || w.need) return form.querySelector<HTMLElement>(w.email ? "#ask-email" : "#ask-need")?.focus();
    setBusy(true);
    try {
      const turnstile = await bot.token();
      await api("/api/v1/use-cases", { method: "POST", body: { email: email.trim(), need: need.trim(), turnstile } });
      setSent(email.trim());
      setNeed("");
    } catch (x) {
      // Only what the server says about the request itself helps the person.
      const said = x instanceof ApiError && [400, 429, 503].includes(x.status) ? x.message : "";
      if (x instanceof BotCheckError) setWrong({ all: x.message });
      else setWrong({ all: said ? `${said[0].toUpperCase()}${said.slice(1)}.` : "It did not go through. Try again." });
    }
    bot.reset(); // a token works once
    setBusy(false);
  };

  if (sent) return (
    <div role="status" className="flex flex-1 flex-col items-start gap-4">
      <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-fg" aria-hidden><Check className="size-[22px]" strokeWidth={2} /></span>
      <Title title="We got it">Your request is in. We have <span className="break-all font-medium text-fg">{sent}</span> to answer to.</Title>
      <Button variant="secondary" className="mt-auto min-h-11 w-full" onClick={() => setSent("")}>Send another</Button>
    </div>
  );
  return (
    <form noValidate onSubmit={send} onFocus={bot.start} className="flex flex-1 flex-col gap-5">
      <Title title="Need a custom use case?">Fill in this form. It goes straight to our team.</Title>
      <Field label="Email" htmlFor="ask-email" error={wrong.email}>
        <Input id="ask-email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" className="h-11" value={email} aria-invalid={!!wrong.email} onChange={(e) => { setEmail(e.target.value); setWrong({ ...wrong, email: undefined }); }} />
      </Field>
      <Field label="What do you want to run?" htmlFor="ask-need" error={wrong.need} className="flex-1">
        <Textarea id="ask-need" maxLength={2000} placeholder="GPU machines for a weekend course, 30 people." className="min-h-32 flex-1 resize-none" value={need} aria-invalid={!!wrong.need} onChange={(e) => { setNeed(e.target.value); setWrong({ ...wrong, need: undefined }); }} />
      </Field>
      {bot.widget}
      {wrong.all && <p role="alert" className="text-sm text-bad-fg">{wrong.all}</p>}
      <Button type="submit" className="min-h-11 w-full" disabled={busy}>{busy ? "Sending" : "Send request"}</Button>
      <p className="-mt-2 text-sm text-fg-3">We use your email only to answer you. <Link to="/privacy" className="link">Privacy policy</Link></p>
    </form>
  );
}
