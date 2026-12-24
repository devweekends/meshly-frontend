import {
  ArrowRight,
  Boxes,
  Building2,
  CalendarClock,
  ChartColumn,
  Coins,
  Plus,
  Search,
  SquareTerminal,
  ChevronDown,
  Cpu,
  Download,
  Gauge,
  GitBranch,
  Globe,
  KeyRound,
  Laptop,
  Layers,
  MemoryStick,
  Moon,
  Server,
  ShieldCheck,
  Skull,
  Sun,
  UserPlus,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useContext, useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import desktopDark from "../assets/landing/desktop-dark.webp";
import desktopLight from "../assets/landing/desktop-light.webp";
import { Dither } from "../components/dither";
import { Logo, Wordmark } from "../components/logo";
import { StatusBadge } from "../components/ui/status";
import { Button } from "../components/ui/button";
import { Segmented } from "../components/ui/choice";
import { cn } from "../lib/utils";
import { ThemeCtx } from "../shell";

// The public landing page: what Meshly is, who it is for, and one
// thing to do next (create an account). Every number on it comes from the
// platform itself (the billing rates, the welcome credits, the measured
// failover), never from marketing.

export function Container({ className, children, style }: { className?: string; children: ReactNode; style?: CSSProperties }) {
  return <div className={cn("mx-auto w-full max-w-[1200px] px-5 sm:px-8", className)} style={style}>{children}</div>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-sm font-semibold text-accent">{children}</p>;
}

function SectionHead({ eyebrow, title, children, center }: { eyebrow: string; title: ReactNode; children?: ReactNode; center?: boolean }) {
  return (
    <div className={cn("flex flex-col gap-4", center && "items-center text-center")}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="max-w-[22ch] font-display text-3xl font-bold tracking-[-0.03em] sm:text-[42px] sm:leading-[48px]">{title}</h2>
      {children && <p className={cn("max-w-[60ch] text-lg text-fg-3", center && "mx-auto")}>{children}</p>}
    </div>
  );
}

// ProductShot: a real screen in a frame. Inner radius = outer radius − padding.
function ProductShot({ light, dark, alt, className, fade, eager }: { light: string; dark: string; alt: string; className?: string; fade?: boolean; eager?: boolean }) {
  return (
    <div className={cn("rounded-2xl border border-border bg-surface-2/60 p-2 shadow-lg", fade && "fade-foot", className)}>
      <img src={light} alt={alt} className="only-light block w-full rounded-lg border border-border" loading={eager ? "eager" : "lazy"} decoding="async" />
      <img src={dark} alt={alt} className="only-dark block w-full rounded-lg border border-border" loading={eager ? "eager" : "lazy"} decoding="async" />
    </div>
  );
}

// Sections of the landing page, linked as /#id so the header works on the
// download page too; and the download page itself.
const nav: [string, string][] = [
  ["How it works", "/#how"],
  ["Reliability", "/#reliability"],
  ["Organizations", "/#organizations"],
  ["Pricing", "/#pricing"],
  ["FAQ", "/#faq"],
  ["Download", "/download"],
];

function ThemeButton() {
  const { setPref } = useContext(ThemeCtx);
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  useEffect(() => {
    const ob = new MutationObserver(() => setDark(document.documentElement.dataset.theme === "dark"));
    ob.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => ob.disconnect();
  }, []);
  return (
    <Button variant="ghost" size="icon-sm" onClick={() => setPref(dark ? "light" : "dark")} aria-label={dark ? "Use the light theme" : "Use the dark theme"}>
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-colors duration-200",
        scrolled ? "border-border bg-[color-mix(in_oklab,var(--bg)_86%,transparent)] backdrop-blur-md" : "border-transparent bg-transparent",
      )}
    >
      <Container className="flex h-16 items-center gap-6">
        <Link to="/" className="flex items-center rounded-md" aria-label="Meshly home">
          <Wordmark className="h-[26px]" />
        </Link>
        <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
          {nav.map(([label, href]) => {
            const cls = "rounded-md px-2.5 py-1.5 text-sm text-fg-2 transition-colors duration-100 hover:bg-surface-2 hover:text-fg";
            return href.includes("#")
              ? <a key={href} href={href} className={cls}>{label}</a>
              : <NavLink key={href} to={href} className={({ isActive }) => cn(cls, isActive && "bg-surface-2 text-fg")}>{label}</NavLink>;
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeButton />
          <Button variant="ghost" size="sm" asChild>
            <Link to="/login">Log in</Link>
          </Button>
          <Button size="sm" asChild>
            <Link to="/signup">Get started</Link>
          </Button>
        </div>
      </Container>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative isolate overflow-hidden border-b border-border">
      <div aria-hidden className="hero-grid absolute inset-0 -z-10" />
      {/* Fields of Meshly-blue dots at the sides, as on a context map. */}
      <Dither className="absolute -left-[12%] top-[8%] -z-10 hidden h-[80%] w-[34%] [mask-image:radial-gradient(ellipse_at_center,#000_35%,transparent_70%)] md:block" />
      <Dither className="absolute -right-[12%] top-[8%] -z-10 hidden h-[80%] w-[34%] -scale-x-100 [mask-image:radial-gradient(ellipse_at_center,#000_35%,transparent_70%)] md:block" />
      <Container className="flex flex-col items-center pb-16 pt-16 text-center sm:pt-24 lg:pb-24">
        <a href="#organizations" className="rise group inline-flex items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-3 text-xs font-medium text-fg-2 shadow-xs hover:border-border-strong" style={{ ["--d" as string]: "0ms" }}>
          <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-white">New</span>
          Private clouds on your own servers
          <ArrowRight className="size-3 text-fg-3 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
        </a>
        <h1 className="rise mt-6 max-w-[18ch] font-display text-[42px] font-medium leading-[1.06] tracking-[-0.03em] sm:text-[64px]" style={{ ["--d" as string]: "60ms" }}>
          A cloud made of the computers you already have
        </h1>
        <p className="rise mt-6 max-w-[58ch] text-lg text-fg-2 sm:text-xl sm:leading-8" style={{ ["--d" as string]: "110ms" }}>
          Deploy any container image and get a public URL. It runs on laptops and servers people share with the community, or on your organization's own servers.
        </p>
        <div className="rise mt-8 flex flex-wrap justify-center gap-2.5" style={{ ["--d" as string]: "150ms" }}>
          <Button size="lg" className="px-5" asChild>
            <Link to="/signup">Start deploying for free</Link>
          </Button>
          <Button size="lg" variant="secondary" className="px-5" asChild>
            <a href="#share"><Laptop />Share a machine</a>
          </Button>
        </div>
        <div className="rise mt-12 w-full max-w-3xl text-left" style={{ ["--d" as string]: "190ms" }}>
          <TryBox />
        </div>
        <p className="rise mt-6 max-w-[56ch] text-sm text-fg-3" style={{ ["--d" as string]: "220ms" }}>
          500 free credits for every new community account: a small app with a warm standby runs for about 6½ hours.
        </p>
      </Container>
      <Facts />
    </section>
  );
}

// TryBox: the first step, right on the landing page: paste an image or a
// repository and go (signing up on the way), or copy the command that shares
// a computer. In the brand frame, like the search box on context.dev.
function TryBox() {
  const [tab, setTab] = useState<"image" | "github" | "share">("image");
  const [value, setValue] = useState("");
  const nav = useNavigate();
  const tabs: [typeof tab, string, LucideIcon][] = [["image", "Deploy an image", Boxes], ["github", "Import from GitHub", GitBranch], ["share", "Share a machine", Laptop]];
  const share = `curl -fsSL ${location.origin}/install.sh | sh`;
  const [copied, setCopied] = useState(false);
  const go = (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (tab === "image") nav(`/deploy/new${v ? `?image=${encodeURIComponent(v)}` : "?starter=hello"}`);
    else if (tab === "github") nav(`/deploy/import${v ? `?repo=${encodeURIComponent(v)}` : ""}`);
  };
  const copy = () => { navigator.clipboard?.writeText(share).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); };
  return (
    <div className="brand-frame">
      <form onSubmit={go} className="flex flex-col gap-3 bg-surface p-3 shadow-sm">
        <div role="tablist" aria-label="What to do" className="flex w-fit flex-wrap gap-1 rounded-lg bg-surface-2 p-1">
          {tabs.map(([k, label, Icon]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setValue(""); }}
              className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors", tab === k ? "bg-surface font-medium text-fg shadow-xs" : "text-fg-3 hover:text-fg")}>
              <Icon className={cn("size-4", tab === k ? "text-accent" : "")} aria-hidden />{label}
            </button>
          ))}
        </div>
        {tab === "share" ? (
          <div className="flex items-center gap-3 px-2 py-1.5">
            <SquareTerminal className="size-5 shrink-0 text-fg-4" aria-hidden />
            <code className="min-w-0 flex-1 truncate font-mono text-[14px] text-fg">{share}</code>
            <button type="button" onClick={copy} className="flex h-11 shrink-0 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white hover:opacity-90">{copied ? "Copied" : "Copy"}</button>
          </div>
        ) : (
          <label className="flex items-center gap-3 px-2 py-1.5">
            <Globe className="size-5 shrink-0 text-fg-4" aria-hidden />
            <input value={value} onChange={(e) => setValue(e.target.value)} spellCheck={false} autoComplete="off"
              aria-label={tab === "image" ? "Container image" : "GitHub repository"}
              placeholder={tab === "image" ? "docker.io/library/nginx:1.27" : "https://github.com/you/app"}
              className="min-w-0 flex-1 bg-transparent font-mono text-[15px] text-fg outline-none placeholder:text-fg-4" />
            <button type="submit" aria-label={tab === "image" ? "Deploy it" : "Import it"} className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-white hover:opacity-90">
              <ArrowRight className="size-5" aria-hidden />
            </button>
          </label>
        )}
        <p className="px-2 pb-1 text-xs text-fg-3">
          {tab === "image" ? "Any public image built for x86. Empty? You get a sample app." : tab === "github" ? "Public, or private once you connect GitHub. Its Dockerfile, or the framework, is worked out for you." : <>Linux with systemd. Windows and Macs use the <Link to="/download" className="link">desktop app</Link>.</>}
        </p>
      </form>
    </div>
  );
}

// NetworkArt: what Meshly is, in one picture: machines people share join
// one network, and an app runs on them behind its own address.
const artMachines: { x: number; y: number; name: string; icon: LucideIcon; note: string }[] = [
  { x: 70, y: 352, name: "ada-mbp", icon: Laptop, note: "laptop" },
  { x: 200, y: 392, name: "lab-1", icon: Server, note: "server" },
  { x: 330, y: 392, name: "rack-02", icon: Server, note: "server" },
  { x: 460, y: 352, name: "tokyo-7", icon: Laptop, note: "laptop" },
];

function NetworkArt() {
  const hub = { x: 265, y: 226 };
  const app = { x: 265, y: 64 };
  return (
    <div className="relative mx-auto aspect-[530/440] w-full max-w-[560px]" role="img" aria-label="Laptops and servers join Meshly; an app runs on two of them behind its public address.">
      <svg viewBox="0 0 530 440" className="absolute inset-0 size-full" aria-hidden>
        <path d={`M ${hub.x} ${hub.y} L ${app.x} ${app.y + 40}`} stroke="var(--accent)" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="6 6" fill="none" className="net-flow" />
        {artMachines.map((m) => (
          <path key={m.name} d={`M ${hub.x} ${hub.y} C ${hub.x} ${(hub.y + m.y) / 2}, ${m.x} ${(hub.y + m.y) / 2 - 20}, ${m.x} ${m.y - 26}`}
            stroke="var(--fg-4)" strokeWidth="1.5" fill="none" strokeDasharray="4 5" className="net-flow" />
        ))}
      </svg>
      {/* The app, served from two of the machines. */}
      <div className="absolute w-[62%] -translate-x-1/2 -translate-y-1/2" style={{ left: `${(app.x / 530) * 100}%`, top: `${(app.y / 440) * 100}%` }}>
        <div className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3.5 py-3 shadow-md">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-fg-2" aria-hidden><Globe className="size-[18px]" strokeWidth={1.75} /></span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold">storefront</span>
            <span className="truncate text-xs text-link">storefront.meshlycloud.com</span>
          </span>
          <StatusBadge s="serving" />
        </div>
      </div>
      {/* Meshly: the network in the middle. */}
      <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${(hub.x / 530) * 100}%`, top: `${(hub.y / 440) * 100}%` }}>
        <div className="flex items-center gap-2.5 rounded-full border border-accent/30 bg-surface py-2 pl-2 pr-4 shadow-lg ring-4 ring-accent/10">
          <span className="flex size-8 items-center justify-center rounded-full bg-accent-soft"><Logo className="size-5" /></span>
          <span className="flex flex-col leading-tight">
            <span className="text-sm font-semibold">Meshly</span>
            <span className="text-[11px] text-fg-3">4 machines · 2 copies</span>
          </span>
        </div>
      </div>
      {artMachines.map((m, i) => (
        <div key={m.name} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${(m.x / 530) * 100}%`, top: `${(m.y / 440) * 100}%` }}>
          <div className="flex flex-col items-center gap-1.5">
            <span className={cn("relative flex size-11 items-center justify-center rounded-lg border bg-surface shadow-sm", i === 1 || i === 2 ? "border-accent/40 text-accent" : "border-border text-fg-2")}>
              <m.icon className="size-5" aria-hidden />
              <span className={cn("absolute -right-1 -top-1 size-2.5 rounded-full ring-2 ring-bg", i === 1 ? "bg-ok" : i === 2 ? "bg-info" : "bg-neutral")} aria-hidden />
            </span>
            <span className="text-[11px] font-medium text-fg-2">{m.name}</span>
            <span className="-mt-1 text-[10px] text-fg-3">{i === 1 ? "primary" : i === 2 ? "standby" : m.note}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

// HeroPreview: the dashboard, drawn in the page itself rather than a
// screenshot, so it is always the current design and follows the theme.
const previewApps: { name: string; src: string; status: string; mode: string; size: string; on: string }[] = [
  { name: "checkout-api", src: "acme/checkout-api", status: "serving", mode: "Standby", size: "Small", on: "lab-1" },
  { name: "docs-site", src: "nginx:1.27", status: "serving", mode: "Spot", size: "Small", on: "tokyo-7" },
  { name: "image-resizer", src: "ghcr.io/acme/resizer:0.9", status: "starting", mode: "Active × 3", size: "Medium", on: "rack-02" },
  { name: "worker-queue", src: "ghcr.io/acme/worker", status: "serving", mode: "Spot", size: "Small", on: "ada-mbp" },
];

function HeroPreview() {
  return (
    <div className="relative" role="img" aria-label="The Meshly dashboard: deployed apps with their status, reliability, size and the machines they run on, beside free capacity and credits.">
      <div aria-hidden className="fade-foot overflow-hidden rounded-xl border border-border bg-surface text-left shadow-lg">
        <div className="flex">
          <div className="hidden w-52 shrink-0 flex-col border-r border-border bg-sidebar md:flex">
            <div className="flex h-12 items-center gap-2 border-b border-border px-3">
              <Logo className="size-5" />
              <span className="flex flex-col leading-tight"><span className="text-[12px] font-semibold">Community cloud</span><span className="text-[10px] text-fg-3">Open to everyone</span></span>
            </div>
            <div className="p-2.5">
              <span className="flex h-7 items-center gap-1.5 rounded-md border border-border bg-surface px-2 text-[11px] text-fg-3"><Search className="size-3" />Quick search…</span>
            </div>
            <span className="px-3.5 pb-1 pt-2 text-[10px] font-medium text-fg-3">Deploy</span>
            {[["Deployments", Boxes, true], ["Jobs", CalendarClock], ["VPS", SquareTerminal]].map(([l, I, on]) => {
              const Icon = I as LucideIcon;
              return (
                <span key={l as string} className={cn("mx-2 flex h-7 items-center gap-2 rounded-md px-2 text-[12px]", on ? "bg-surface-3/80 font-medium text-fg" : "text-fg-2")}>
                  <Icon className="size-3.5" />{l as string}
                </span>
              );
            })}
            <span className="px-3.5 pb-1 pt-3 text-[10px] font-medium text-fg-3">Provide</span>
            <span className="mx-2 flex h-7 items-center gap-2 rounded-md px-2 text-[12px] text-fg-2"><Laptop className="size-3.5" />Machines</span>
            <span className="px-3.5 pb-1 pt-3 text-[10px] font-medium text-fg-3">Account</span>
            <span className="mx-2 mb-3 flex h-7 items-center gap-2 rounded-md px-2 text-[12px] text-fg-2"><Coins className="size-3.5" />Credits</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-12 items-center gap-2 border-b border-border px-5 text-[12px]">
              <span className="text-fg-3">Community cloud</span><span className="text-fg-4">/</span><span className="font-medium">Deployments</span>
              <span className="ml-auto flex h-7 items-center gap-1 rounded-full bg-fg px-3 text-[11px] font-medium text-bg"><Plus className="size-3" />Add</span>
              <span className="flex h-7 items-center gap-1 rounded-md border border-border px-2 text-[11px] text-fg-2"><Coins className="size-3" />500</span>
            </div>
            <div className="flex gap-5 p-5">
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <span className="text-[17px] font-semibold tracking-[-0.02em]">Deployments</span>
                <div className="overflow-hidden rounded-lg border border-border">
                  <div className="grid grid-cols-[1.4fr_1fr_0.8fr_0.8fr] border-b border-border bg-surface-2/60 px-3 py-2 text-[10.5px] text-fg-3">
                    <span>App</span><span>Status</span><span>Reliability</span><span className="hidden sm:block">Running on</span>
                  </div>
                  {previewApps.map((a) => (
                    <div key={a.name} className="grid grid-cols-[1.4fr_1fr_0.8fr_0.8fr] items-center border-b border-border px-3 py-2.5 last:border-0">
                      <span className="flex min-w-0 flex-col"><span className="truncate text-[12px] font-medium">{a.name}</span><span className="truncate font-mono text-[10px] text-fg-3">{a.src}</span></span>
                      <span><StatusBadge s={a.status} className="h-5 px-1.5 text-[10.5px]" /></span>
                      <span className="text-[11.5px] text-fg-2">{a.mode}</span>
                      <span className="hidden text-[11px] text-fg-2 sm:block">{a.on}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="hidden w-48 shrink-0 flex-col gap-3 lg:flex">
                {[["Free capacity", [["Machines", "12"], ["Memory free", "46.9 GB"]]], ["Credits", [["Balance", "500"], ["Lasts", "~6 h"]]]].map(([t, rows]) => (
                  <div key={t as string} className="rounded-lg border border-border">
                    <div className="border-b border-border px-3 py-2 text-[11.5px] font-semibold">{t as string}</div>
                    <div className="flex flex-col gap-1.5 px-3 py-2.5">
                      {(rows as string[][]).map(([k, v]) => <span key={k} className="flex justify-between text-[11px]"><span className="text-fg-3">{k}</span><span className="font-medium">{v}</span></span>)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Facts: four numbers, each from the platform itself.
function Facts() {
  const facts: [string, string][] = [
    ["~17 s", "back to serving after a machine is lost, in standby mode"],
    ["¼ core", "the smallest app: pay for what it reserves, not a server"],
    ["500", "credits for every new community account"],
    ["Free", "on your own organization's servers"],
  ];
  return (
    <div className="border-t border-border bg-surface-2/60">
      <Container>
        <dl className="grid grid-cols-2 lg:grid-cols-4">
          {facts.map(([n, l], i) => (
            <div key={n} className={cn("flex flex-col gap-2 py-8 pr-6", i > 0 && "lg:border-l lg:border-border lg:pl-8", i % 2 === 1 && "max-lg:border-l max-lg:border-border max-lg:pl-6", i > 1 && "max-lg:border-t max-lg:border-border")}>
              <dt className="order-2 text-sm text-fg-3">{l}</dt>
              <dd className="order-1 font-display text-[38px] font-bold leading-none tracking-[-0.03em] text-accent">{n}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </div>
  );
}

// Product: the dashboard itself, as the next thing after the hero.
function Product() {
  return (
    <section className="pt-24 sm:pt-28">
      <Container className="flex flex-col gap-12">
        <SectionHead eyebrow="The dashboard" title="Every app, machine and credit in one place" center>
          See what runs where, how much room is left and what it costs. Deploy, redeploy and roll back from the same page.
        </SectionHead>
        <HeroPreview />
      </Container>
    </section>
  );
}

const benefits: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Globe, title: "A public URL for any image", body: "Bring a public container image and the port it listens on. It gets its own address the moment you deploy." },
  { icon: ShieldCheck, title: "Reliability you choose", body: "Spot when cheap is fine, a warm standby that takes over in seconds, or several copies serving at once." },
  { icon: Laptop, title: "Owners always come first", body: "Shared apps run at the lowest priority and leave the moment the owner needs the memory back." },
  { icon: Building2, title: "A private cloud for your team", body: "Join your own Linux servers with one command. Only your members deploy on them, at no cost." },
];

function Problem() {
  const Tile = ({ b, className, children }: { b: (typeof benefits)[number]; className?: string; children: ReactNode }) => (
    <div className={cn("group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xs", className)}>
      <div className="dots relative flex min-h-44 flex-1 items-center justify-center overflow-hidden border-b border-border bg-surface-2/40 p-6 [background-size:16px_16px]">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-surface/80" aria-hidden />
        <div className="relative w-full max-w-sm transition-transform duration-300 ease-out group-hover:-translate-y-0.5">{children}</div>
      </div>
      <div className="flex flex-col gap-1.5 p-6">
        <h3 className="flex items-center gap-2 text-md font-semibold tracking-[-0.015em]"><b.icon className="size-4 text-fg-3" aria-hidden />{b.title}</h3>
        <p className="text-sm leading-[21px] text-fg-3">{b.body}</p>
      </div>
    </div>
  );
  return (
    <section className="py-24 sm:py-32">
      <Container className="flex flex-col gap-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-end md:gap-16">
          <div className="flex flex-col gap-4">
            <Eyebrow>Why Meshly</Eyebrow>
            <h2 className="max-w-[18ch] font-display text-3xl font-semibold tracking-[-0.04em] sm:text-[44px] sm:leading-[48px]">Small apps pay for whole servers. Spare computers sit idle.</h2>
          </div>
          <p className="text-lg text-fg-3">
            Side projects, demos and lab tools need a fraction of a core, yet they are billed by the server. Meanwhile laptops and lab machines spend much of the day waiting.
            Meshly pools that spare capacity and runs apps on it, with each owner's own work always first.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-6">
          <Tile b={benefits[0]} className="md:col-span-4">
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-[1fr_88px] gap-2">
                <div className="flex flex-col gap-1 rounded-lg border border-border bg-surface px-3 py-2 shadow-sm">
                  <span className="text-[10.5px] text-fg-3">Image</span>
                  <span className="truncate font-mono text-[12px] text-fg">ghcr.io/acme/api:2.1</span>
                </div>
                <div className="flex flex-col gap-1 rounded-lg border border-border bg-surface px-3 py-2 shadow-sm">
                  <span className="text-[10.5px] text-fg-3">Port</span>
                  <span className="font-mono text-[12px] text-fg">8080</span>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-ok/25 bg-ok-soft px-3 py-2.5 text-[12px]">
                <span className="size-1.5 rounded-full bg-ok" />
                <span className="text-ok-fg">Serving at</span>
                <span className="truncate font-medium text-fg">api.meshlycloud.com</span>
              </div>
            </div>
          </Tile>
          <Tile b={benefits[1]} className="md:col-span-2">
            <div className="flex flex-col gap-1.5">
              {[["Spot", "1 copy", Zap, false], ["Standby", "+ warm copy", ShieldCheck, true], ["Active", "2–5 copies", Layers, false]].map(([m, d, I, on]) => {
                const Icon = I as LucideIcon;
                return (
                  <span key={m as string} className={cn("flex items-center justify-between rounded-md border px-3 py-2 text-xs", on ? "border-accent bg-accent-soft text-fg shadow-[0_0_0_1px_var(--accent)]" : "border-border bg-surface text-fg-2")}>
                    <span className="flex items-center gap-2 font-medium"><Icon className="size-3.5" />{m as string}</span>
                    <span className="text-fg-3">{d as string}</span>
                  </span>
                );
              })}
            </div>
          </Tile>
          <Tile b={benefits[2]} className="md:col-span-2">
            <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-surface p-3.5 shadow-sm">
              {[["Your work", 78, "bg-fg"], ["Shared apps", 22, "bg-info"]].map(([l, v, c]) => (
                <div key={l as string} className="flex flex-col gap-1">
                  <span className="flex justify-between text-[11px] text-fg-3"><span>{l as string}</span><span className="tnum">{v as number}% CPU</span></span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-surface-3"><span className={cn("block h-full rounded-full", c as string)} style={{ width: `${v}%` }} /></span>
                </div>
              ))}
            </div>
          </Tile>
          <Tile b={benefits[3]} className="md:col-span-4">
            <div className="grid grid-cols-3 gap-2">
              {["lab-server-1", "lab-server-2", "gpu-box"].map((n, i) => (
                <div key={n} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 shadow-sm">
                  <span className="flex items-center gap-1.5 text-[11px] font-medium"><Server className="size-3 text-fg-3" />{n}</span>
                  <span className="flex items-center gap-1 text-[10.5px] text-fg-3"><span className="size-1.5 rounded-full bg-ok" />{[3, 2, 4][i]} apps</span>
                </div>
              ))}
            </div>
          </Tile>
        </div>
      </Container>
    </section>
  );
}

function HowItWorks() {
  const steps: { title: string; body: string; visual: ReactNode }[] = [
    {
      title: "Share capacity",
      body: "Open the desktop app on a Windows laptop or a Mac, or run one command on a Linux server. You choose how much CPU and memory to share.",
      visual: (
        <div className="rounded-lg border border-border bg-[#0a0a0a] px-3.5 py-3 font-mono text-[12px] leading-5 text-[#a3a3a3]">
          <span className="text-[#5c5c5c]">$ </span>
          <span className="text-[#ededed]">sudo meshly join --key sk_4f0b…</span>
          <div>CPU cores to share [7.2]: <span className="text-[#ededed]">6</span></div>
          <div className="text-[#3cc18f]">joined: it now shows in the dashboard</div>
        </div>
      ),
    },
    {
      title: "Deploy an image",
      body: "Pick an image, a size and how reliable it must be. The scheduler places it on a machine with room for it.",
      visual: (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-4 gap-1.5">
            {["Small", "Medium", "Large", "Custom"].map((s) => (
              <span key={s} className={cn("rounded-md border px-2 py-1.5 text-center text-xs", s === "Medium" ? "border-accent bg-accent-soft font-medium text-fg shadow-[0_0_0_1px_var(--accent)]" : "border-border-strong bg-surface text-fg-3")}>
                {s}
              </span>
            ))}
          </div>
          <div className="flex items-center justify-between rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs">
            <span className="flex items-center gap-1.5 text-fg"><ShieldCheck className="size-3.5 text-accent" aria-hidden />Standby</span>
            <span className="text-fg-3 tnum">150 credits / h</span>
          </div>
        </div>
      ),
    },
    {
      title: "It stays up",
      body: "Visitors reach it at its public URL through a tunnel. If a machine goes away, the app moves, or its standby takes over.",
      visual: (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-2 text-xs">
            <span className="inline-flex h-5 items-center gap-1.5 rounded-full border border-border px-2 font-medium text-fg-2"><span className="size-1.5 rounded-full bg-ok" />Serving</span>
            <span className="truncate font-mono text-[11.5px] text-link">checkout-api.apps.example.com</span>
          </div>
          <div className="flex items-center justify-between rounded-md border border-border bg-surface px-2.5 py-2 text-xs text-fg-3">
            <span>laptop-1 lost → laptop-2 promoted</span>
            <span className="font-medium text-fg tnum">16.9 s</span>
          </div>
        </div>
      ),
    },
  ];
  return (
    <section id="how" className="relative isolate scroll-mt-20 border-y border-border bg-surface-2/60 py-24 sm:py-32">
      <Container className="flex flex-col gap-14">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <SectionHead eyebrow="How it works" title="From a spare machine to a live app in three steps">
            The same platform serves both sides: people who share capacity, and people who deploy on it.
          </SectionHead>
          <div className="relative">
            <Dither className="absolute -inset-8 -z-10 h-[calc(100%+64px)] w-[calc(100%+64px)] [mask-image:radial-gradient(ellipse_at_center,#000_30%,transparent_70%)]" />
            <NetworkArt />
          </div>
        </div>
        <ol className="grid gap-6 lg:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="relative flex flex-col gap-5 rounded-2xl border border-border bg-bg p-6 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="flex size-8 items-center justify-center rounded-full bg-fg text-sm font-semibold text-bg tnum">{i + 1}</span>
                <h3 className="text-md font-semibold tracking-[-0.01em]">{s.title}</h3>
              </div>
              <p className="text-sm leading-[21px] text-fg-3">{s.body}</p>
              <div className="mt-auto">{s.visual}</div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

// --- reliability: pick a mode, then lose a machine and see what happens

type Mode = "spot" | "standby" | "active";
type CopyState = "primary" | "standby" | "promoted" | "starting";

const machines: { name: string; icon: LucideIcon }[] = [
  { name: "laptop-1", icon: Laptop },
  { name: "laptop-2", icon: Laptop },
  { name: "server-3", icon: Server },
];

const scenario: Record<Mode, { before: Record<string, CopyState>; after: Record<string, CopyState>; calm: string; lost: string }> = {
  spot: {
    before: { "laptop-1": "primary" },
    after: { "server-3": "starting" },
    calm: "One copy serves. The cheapest way to run an app.",
    lost: "A new copy starts on another machine with room: seconds to minutes, while it pulls the image.",
  },
  standby: {
    before: { "laptop-1": "primary", "laptop-2": "standby" },
    after: { "laptop-2": "promoted" },
    calm: "One copy serves; a warm copy waits on another provider's machine.",
    lost: "The warm standby is promoted and its tunnel opens. Measured at about 17 seconds after an abrupt loss.",
  },
  active: {
    before: { "laptop-1": "primary", "laptop-2": "primary" },
    after: { "laptop-2": "primary", "server-3": "starting" },
    calm: "Two to five copies serve at once, so losing one keeps the app up.",
    lost: "Requests spread over the copies left, with no gap, while a replacement starts.",
  },
};

const copyLabel: Record<CopyState, [string, string]> = {
  primary: ["Serving", "bg-ok"],
  standby: ["Standby · warm", "bg-info"],
  promoted: ["Promoted · serving", "bg-ok"],
  starting: ["Starting", "bg-info"],
};

function ReliabilityDemo() {
  const [mode, setMode] = useState<Mode>("standby");
  const [lost, setLost] = useState(false);
  const sc = scenario[mode];
  const copies = lost ? sc.after : sc.before;
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <Segmented label="Reliability mode" value={mode} onChange={(m) => { setMode(m); setLost(false); }}
          options={[["spot", "Spot"], ["standby", "Standby"], ["active", "Active"]]} />
        <Button variant={lost ? "secondary" : "danger-outline"} size="sm" onClick={() => setLost(!lost)} aria-pressed={lost}>
          {lost ? "Bring laptop-1 back" : "Lose laptop-1"}
        </Button>
      </div>
      <div className="grid gap-3 p-5 sm:grid-cols-3" aria-live="polite">
        {machines.map((m) => {
          const down = lost && m.name === "laptop-1";
          const c = copies[m.name];
          return (
            <div key={m.name} className={cn("flex min-h-28 flex-col gap-3 rounded-xl border p-4 transition-[opacity,border-color,background-color] duration-200", down ? "border-bad/30 bg-bad-soft/60" : "border-border bg-bg")}>
              <div className="flex items-center justify-between gap-2">
                <span className={cn("flex items-center gap-2 text-sm font-medium", down && "text-fg-3")}>
                  <m.icon className="size-4 text-fg-3" aria-hidden />
                  {m.name}
                </span>
                <span className={cn("flex items-center gap-1.5 text-xs", down ? "text-bad-fg" : "text-fg-3")}>
                  <span className={cn("size-1.5 rounded-full", down ? "bg-bad" : "bg-ok")} aria-hidden />
                  {down ? "Offline" : "Online"}
                </span>
              </div>
              {c ? (
                <span key={`${mode}-${lost}-${c}`} className="pop inline-flex w-fit items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg-2">
                  <span className="relative flex size-1.5">
                    {c === "starting" && <span className="absolute inset-0 animate-ping rounded-full bg-info opacity-60 motion-reduce:hidden" />}
                    <span className={cn("relative size-1.5 rounded-full", copyLabel[c][1])} />
                  </span>
                  {copyLabel[c][0]}
                </span>
              ) : (
                <span className="text-xs text-fg-4">{down ? "Its copy is gone" : "Free capacity"}</span>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex items-start gap-3 border-t border-border bg-surface-2/50 px-5 py-4 text-sm">
        {lost ? <Zap className="mt-0.5 size-4 shrink-0 text-warn-fg" aria-hidden /> : <Gauge className="mt-0.5 size-4 shrink-0 text-fg-3" aria-hidden />}
        <p className="text-fg-2">{lost ? sc.lost : sc.calm}</p>
      </div>
    </div>
  );
}

function Reliability() {
  return (
    <section id="reliability" className="scroll-mt-20 py-24 sm:py-32">
      <Container className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
        <div className="flex flex-col gap-8">
          <SectionHead eyebrow="Reliability" title="Pick how much downtime you can live with">
            Machines in a community cloud come and go. Every app picks a mode for that, and every failover is recorded: which machine was lost, where the app went, and how long it took to serve again.
          </SectionHead>
          <div className="flex flex-col gap-2 border-l-2 border-accent pl-5">
            <span className="whitespace-nowrap font-display text-5xl font-semibold tracking-[-0.05em]">~17 s</span>
            <span className="max-w-[44ch] text-sm text-fg-3">Back to serving after an abrupt machine loss, in standby mode: 15 s to be sure the machine is gone, then about 1 s. Measured, not estimated.</span>
          </div>
        </div>
        <ReliabilityDemo />
      </Container>
    </section>
  );
}

const protections: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Cpu, title: "Lowest CPU priority", body: "Shared containers get the smallest CPU weight, so your own programs always win." },
  { icon: MemoryStick, title: "A memory reserve", body: "The agent offers only what is free beyond a reserve: the larger of 512 MB and a tenth of the memory." },
  { icon: Zap, title: "Instant eviction", body: "Below the reserve, the newest shared app stops at once and moves to another machine." },
  { icon: Skull, title: "First to go, if it comes to that", body: "Shared containers are first in line when the kernel runs out of memory." },
  { icon: Layers, title: "Hard caps", body: "Every container has CPU, memory and process limits, and the offer never exceeds the hardware." },
];

function ShareLaptop() {
  return (
    <section id="share" className="scroll-mt-20 border-y border-border bg-surface-2/60 py-24 sm:py-32">
      <Container className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-16">
        <ProductShot light={desktopLight} dark={desktopDark} alt="The Meshly desktop app: this laptop is sharing 2 cores and 4 GB, with live CPU and memory charts." className="order-2 lg:order-1" />
        <div className="order-1 flex flex-col gap-8 lg:order-2">
          <SectionHead eyebrow="For laptop owners" title="Share a laptop without noticing">
            The Meshly desktop app sets everything up on Windows and on Macs with Apple chips, shows what runs on your laptop, and pauses with one click. Credits come in for every minute apps run.
          </SectionHead>
          <div>
            <Button size="lg" variant="secondary" className="px-4" asChild>
              <Link to="/download"><Download />Download Meshly</Link>
            </Button>
          </div>
          <ul className="flex flex-col gap-5">
            {protections.map((p) => (
              <li key={p.title} className="flex gap-3.5">
                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-bg text-fg-2">
                  <p.icon className="size-3.5" aria-hidden />
                </span>
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">{p.title}</span>
                  <span className="text-sm text-fg-3">{p.body}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}

// The terminal shows what meshly join really prints (cmd/meshly).
function Terminal() {
  const dim = "text-[#7a7a7a]", ink = "text-[#ededed]";
  return (
    <div className="overflow-hidden rounded-2xl border border-[#262626] bg-[#0a0a0a] shadow-lg">
      <div className="flex items-center gap-2 border-b border-[#1f1f1f] px-4 py-3 text-xs text-[#8f8f8f]">
        <Server className="size-3.5" aria-hidden />
        root@lab-server-1
      </div>
      <pre className="whitespace-pre-wrap px-5 py-4 font-mono text-[12.5px] leading-[22px] text-[#a3a3a3] [overflow-wrap:anywhere]">
        <span className="text-[#5c5c5c]">$ </span><span className={ink}>sudo meshly join --server https://cloud.example.com --key sk_4f0b9a2e71c3</span>{"\n"}
        This server has 8 cores and 31.3 GB of memory. It can share up to 7.2 cores and 28.2 GB; the rest stays for the system.{"\n"}
        CPU cores to share [7.2]: <span className={ink}>6</span>{"\n"}
        Memory to share, in GB [28.2]: <span className={ink}>24</span>{"\n"}
        <span className={dim}>downloading the agent…</span>{"\n"}
        <span className={dim}>agent installed and started; waiting for it to join…</span>{"\n"}
        <span className="text-[#3cc18f]">joined as m_7f3a9c2e: it now shows in the dashboard</span>
      </pre>
    </div>
  );
}

const orgPoints: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: KeyRound, title: "A key for each member", body: "Each member, such as a lab's maintainer, joins their servers with their own reusable key and sees them on their own page. The admin sees every server, every member and their keys." },
  { icon: UserPlus, title: "Invite links for people", body: "One link brings in members, who bring servers; another brings in consumers, who deploy. Replace either any time; people who joined stay." },
  { icon: ChartColumn, title: "Usage, without bills", body: "Apps cost no credits inside an organization, and the CPU and memory hours of every app are still recorded." },
];

function Organizations() {
  return (
    <section id="organizations" className="scroll-mt-20 py-24 sm:py-32">
      <Container className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
        <div className="flex flex-col gap-8">
          <SectionHead eyebrow="For organizations" title="Your own cloud, on your own servers">
            Create an organization and you are its admin. It gets a cloud of its own: its servers run only its members' apps, and other users of the platform never see it.
          </SectionHead>
          <ul className="flex flex-col gap-5">
            {orgPoints.map((p) => (
              <li key={p.title} className="flex gap-3.5">
                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-fg-2">
                  <p.icon className="size-3.5" aria-hidden />
                </span>
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">{p.title}</span>
                  <span className="text-sm text-fg-3">{p.body}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <Terminal />
      </Container>
    </section>
  );
}

function Pricing() {
  const row = (t: ReactNode) => (
    <li className="flex gap-2.5 text-sm text-fg-2">
      <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-fg-4" aria-hidden />
      <span>{t}</span>
    </li>
  );
  return (
    <section id="pricing" className="scroll-mt-20 border-y border-border bg-surface-2/60 py-24 sm:py-32">
      <Container className="flex flex-col gap-14">
        <SectionHead center eyebrow="Pricing" title="Credits, not invoices">
          In the community cloud, what one person's app spends, the machine's owner earns. In an organization, nobody pays.
        </SectionHead>
        <div className="mx-auto grid w-full max-w-4xl gap-6 md:grid-cols-2">
          <div className="relative flex flex-col gap-6 rounded-2xl border border-fg bg-bg p-7 shadow-lg">
            <span className="absolute -top-3 left-7 rounded-full bg-fg px-2.5 py-0.5 text-[11px] font-semibold text-bg">Start here</span>
            <div className="flex items-center gap-2.5 text-sm font-medium"><Globe className="size-4 text-fg-3" aria-hidden />Community cloud</div>
            <div className="flex flex-col gap-1">
              <div className="flex items-baseline gap-2"><span className="font-display text-5xl font-semibold tracking-[-0.05em]">500</span><span className="text-fg-3">credits to start</span></div>
              <p className="text-sm text-fg-3">Given to every new community account, so you can deploy at once.</p>
            </div>
            <ul className="flex flex-col gap-3">
              {row(<>1 credit a minute for each unit an app reserves: ¼ core or 256 MB, whichever needs more</>)}
              {row(<>A warm standby copy costs a quarter of that</>)}
              {row(<>Earn the same rate when apps run on your machines</>)}
            </ul>
            <Button size="lg" className="mt-auto w-full" asChild><Link to="/signup">Get started</Link></Button>
          </div>
          <div className="flex flex-col gap-6 rounded-2xl border border-border bg-bg p-7">
            <div className="flex items-center gap-2.5 text-sm font-medium"><Building2 className="size-4 text-fg-3" aria-hidden />Organization cloud</div>
            <div className="flex flex-col gap-1">
              <div className="flex items-baseline gap-2"><span className="font-display text-5xl font-semibold tracking-[-0.05em]">Free</span><span className="text-fg-3">on your servers</span></div>
              <p className="text-sm text-fg-3">For a team, a lab or a class with machines of its own.</p>
            </div>
            <ul className="flex flex-col gap-3">
              {row(<>Runs only on your organization's servers</>)}
              {row(<>Members bring servers, consumers deploy</>)}
              {row(<>Every app's usage is recorded for the admin</>)}
            </ul>
            <Button size="lg" variant="secondary" className="mt-auto w-full" asChild><Link to="/signup">Create an organization</Link></Button>
          </div>
        </div>
      </Container>
    </section>
  );
}

const faqs: [string, ReactNode][] = [
  ["Is it safe to share my laptop?", "Shared apps run in their own containers at the lowest CPU priority, with CPU, memory and process limits. The agent keeps a memory reserve for you and stops the newest app the moment you need it. You see sizes and usage, not whose apps they are or what they contain."],
  ["Can a machine's owner see my app?", "Apps run in isolated containers, but the owner of a machine has root on it, so environment variables are visible to them. Keep secrets out of community deployments, or deploy those apps on your organization's own servers."],
  ["What happens when a machine goes offline?", "A machine counts as offline after 30 seconds without checking in. A spot app restarts on another machine, a standby app's warm copy takes over in about 17 seconds, and an active app keeps serving from its other copies."],
  ["What can I deploy?", "Any public container image that listens on a port: an API, a website, a small service. The sizes go from small (¼ core, 256 MB) to large (1 core, 1 GB), and a custom size can be anything from 0.1 core and 128 MB up to 16 cores and 64 GB."],
  ["Which machines can share capacity?", "Windows laptops and PCs, and Macs with Apple chips, through the Meshly desktop app (it runs the agent in WSL on Windows and in a small Linux VM on a Mac), and Linux servers with Podman and systemd, through the meshly command."],
  ["What does it cost?", "In the community cloud, an app spends 1 credit a minute for each unit it reserves, and new community accounts start with 500 credits. You earn credits by sharing a machine. Inside an organization, apps cost nothing."],
];

function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 py-24 sm:py-32">
      <Container className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <SectionHead eyebrow="FAQ" title="Questions people ask first" />
        <div className="divide-y divide-border border-y border-border">
          {faqs.map(([q, a]) => (
            <details key={q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-4 text-md font-medium [&::-webkit-details-marker]:hidden">
                {q}
                <ChevronDown className="size-4 shrink-0 text-fg-3 transition-transform duration-200 group-open:rotate-180" aria-hidden />
              </summary>
              <p className="pb-5 pr-8 text-base leading-6 text-fg-3">{a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="py-20 sm:py-24">
      <Container>
        <div className="relative overflow-hidden rounded-2xl bg-accent px-6 py-14 text-white sm:px-14 sm:py-16">
          <div aria-hidden className="absolute inset-0 opacity-[0.12] [background-image:linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] [background-size:48px_48px] [mask-image:linear-gradient(to_left,#000,transparent_70%)]" />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-3">
              <h2 className="max-w-[20ch] font-display text-4xl font-bold tracking-[-0.03em] sm:text-[48px] sm:leading-[54px]">Compute together.</h2>
              <p className="max-w-[52ch] text-lg text-white/80">Deploy your first image and get its URL, or share a machine and start earning credits.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" variant="secondary" className="h-12 border-transparent px-6 text-md" asChild><Link to="/signup">Get started for free<ArrowRight /></Link></Button>
              <Button size="lg" variant="ghost" className="h-12 px-6 text-md text-white hover:bg-white/10 hover:text-white" asChild><Link to="/login">Log in</Link></Button>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

export function Footer() {
  const cols: [string, [string, string, boolean?][]][] = [
    ["Product", [["How it works", "/#how"], ["Reliability", "/#reliability"], ["Share a laptop", "/#share"], ["Download", "/download", true], ["Organizations", "/#organizations"], ["Pricing", "/#pricing"]]],
    ["Account", [["Log in", "/login", true], ["Sign up", "/signup", true], ["FAQ", "/#faq"]]],
    ["Legal", [["Privacy", "/privacy", true], ["Terms", "/terms", true]]],
  ];
  return (
    <footer className="border-t border-border bg-surface-2/60">
      <Container className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="flex flex-col items-start gap-3">
          <Wordmark className="h-6" />
          <span className="max-w-[32ch] text-sm text-fg-3">Built from unused capacity. Designed for developers.</span>
          <span className="mt-2 flex items-center gap-2 text-xs text-fg-3"><span className="size-1.5 rounded-full bg-ok" />Compute together.</span>
        </div>
        {cols.map(([title, links]) => (
          <nav key={title} aria-label={title} className="flex flex-col gap-3 text-sm">
            <span className="font-medium text-fg">{title}</span>
            {links.map(([l, href, route]) => route
              ? <Link key={href} to={href} className="w-fit text-fg-3 hover:text-fg">{l}</Link>
              : <a key={href} href={href} className="w-fit text-fg-3 hover:text-fg">{l}</a>)}
          </nav>
        ))}
      </Container>
      <Container className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-6 text-xs text-fg-3">
        <span>© {new Date().getFullYear()} Meshly</span>
        <ThemeButton />
      </Container>
    </footer>
  );
}

export function Landing() {
  useEffect(() => {
    document.title = "Meshly — Compute together";
    return () => {
      document.title = "Meshly";
    };
  }, []);
  return (
    <div className="min-h-full bg-bg">
      <Nav />
      <main>
        <Hero />
        <Product />
        <Problem />
        <HowItWorks />
        <Reliability />
        <ShareLaptop />
        <Organizations />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
