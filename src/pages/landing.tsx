import { ArrowRight, Download, Menu as MenuIcon, Moon, Plus, Server, Sun } from "lucide-react";
import { useContext, useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import desktopDark from "../assets/landing/desktop-dark.webp";
import desktopLight from "../assets/landing/desktop-light.webp";
import { Backdrop } from "../components/dither-field";
import { DotWord } from "../components/dot-word";
import { BrandDots, DotMark, Unit } from "../components/dots";
import { Wordmark } from "../components/logo";
import { PriceFinder } from "../components/landing-tiles";
import { MeshDemo } from "../components/mesh-demo";
import { Count, Reveal } from "../components/motion";
import { Showcase } from "../components/showcase";
import { StepsDemo } from "../components/steps-demo";
import { UseCases } from "../components/use-cases";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../components/ui/menu";
import { Button } from "../components/ui/button";
import { Segmented } from "../components/ui/choice";
import { UNIT_HOUR, WELCOME } from "../lib/prices";
import { cn } from "../lib/utils";
import { useWho, type Who } from "../lib/who";
import { installServer, RELEASES } from "../lib/releases";
import { ThemeCtx } from "../shell";

// The public landing page: what Meshly is, who it is for, and one
// thing to do next (create an account). Its prices and limits are the platform's
// own, and the demos' takeover time was measured (TAKEOVER, demo-state.ts).

export function Container({ className, children, style }: { className?: string; children: ReactNode; style?: CSSProperties }) {
  return <div className={cn("mx-auto w-full max-w-[1200px] px-5 sm:px-8", className)} style={style}>{children}</div>;
}

// Head: a section's headline in two tones, read as one sentence, and a line
// under it.
function Head({ a, b, children, center, className }: { a: string; b?: string; children?: ReactNode; center?: boolean; className?: string }) {
  return (
    <Reveal className={cn("flex flex-col gap-5", center && "items-center text-center", className)}>
      <h2 data-quiet className="text-balance font-display text-[36px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[48px] lg:text-[56px]">
        {a}{b && <> <span className="text-fg-4 sm:block">{b}</span></>}
      </h2>
      {children && <p data-quiet className="max-w-[60ch] text-pretty text-lg leading-7 text-fg-2">{children}</p>}
    </Reveal>
  );
}

// ProductShot: a real screen on Meshly blue. Inner radius = outer radius - padding.
function ProductShot({ light, dark, alt, className }: { light: string; dark: string; alt: string; className?: string }) {
  return (
    <Reveal className={cn("surface-brand rounded-[20px] p-3 sm:rounded-[28px] sm:p-6", className)}>
      <BrandDots />
      <img src={light} alt={alt} className="only-light block w-full rounded-lg shadow-lg" loading="lazy" decoding="async" />
      <img src={dark} alt={alt} className="only-dark block w-full rounded-lg shadow-lg" loading="lazy" decoding="async" />
    </Reveal>
  );
}

// Sections of the landing page, linked as /#id so the header works on the
// download page too; and the download page itself.
const nav: [string, string][] = [
  ["How it works", "/#how"],
  ["Use cases", "/#use-cases"],
  ["Organizations", "/#organizations"],
  ["Pricing", "/#pricing"],
  ["FAQ", "/#faq"],
  ["Download", "/download"],
  ["Guides", "/guides"],
  ["Blog", "/blog"],
];
const reading = ["/guides", "/blog"]; // in the header where there is room, and always in the footer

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
      <Container className="flex h-16 items-center gap-3 sm:gap-6 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <Link to="/" className="flex w-fit items-center rounded-md" aria-label="Meshly home">
          <Wordmark className="h-[26px]" />
        </Link>
        <nav aria-label="Sections" className="hidden items-center gap-1 lg:flex">
          {nav.map(([label, href]) => {
            const cls = cn("rounded-full px-3 py-1.5 text-sm text-fg-2 transition-colors duration-100 hover:bg-surface-2 hover:text-fg", reading.includes(href) && "max-xl:hidden");
            return href.includes("#")
              ? <a key={href} href={href} className={cls}>{label}</a>
              : <NavLink key={href} to={href} className={({ isActive }) => cn(cls, isActive && "bg-surface-2 text-fg")}>{label}</NavLink>;
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:justify-self-end">
          <span className="flex max-sm:hidden"><ThemeButton /></span>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/login">Log in</Link>
          </Button>
          <Button size="sm" asChild className="max-[359px]:hidden">
            <Link to="/signup">Get started</Link>
          </Button>
          <Menu>
            <MenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="lg:hidden" aria-label="Sections"><MenuIcon /></Button>
            </MenuTrigger>
            <MenuContent align="end" className="min-w-48">
              {nav.map(([label, href]) => (
                <MenuItem key={href} asChild>{href.includes("#") ? <a href={href}>{label}</a> : <Link to={href}>{label}</Link>}</MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </div>
      </Container>
    </header>
  );
}

// The hero says what Meshly is to each of its two kinds of people: someone who
// shares a computer and uses the community's, or a business with a cloud of its
// own. Both are laid out in the same place, so switching moves nothing.
const heroes: { who: Who; label: string; a: string; b: string; line: string; box: ReactNode }[] = [
  {
    who: "individuals",
    label: "For individuals",
    a: "Deploy your apps",
    b: "on community hardware",
    line: "Share yours and earn credits.",
    box: <TryBox />,
  },
  {
    who: "businesses",
    label: "For businesses",
    a: "Run your own cloud",
    b: "on your own hardware",
    line: "Add servers. Invite your team. Deploy.",
    box: <OrgBox />,
  },
];

function Hero() {
  const [who, pick] = useWho();
  return (
    <section className="overflow-x-clip">
      <Container className="relative flex flex-col items-center pb-20 pt-14 text-center sm:pb-28 sm:pt-20">
        <div data-quiet className="rise max-w-full">
          <Segmented large label="Who Meshly is for" value={who} onChange={pick} options={heroes.map((x) => [x.who, x.label])} />
        </div>
        <div className="mt-10 grid w-full sm:mt-12">
          {heroes.map((x) => (
            <div key={x.who} data-off={x.who === who ? undefined : ""}
              className={cn("col-start-1 row-start-1 flex min-w-0 flex-col items-center", x.who === who ? "opacity-100 transition-[opacity,transform] duration-300 ease-out" : "invisible translate-y-2 opacity-0")}>
              <h1 data-quiet="0.25" className="rise text-balance font-display text-[44px] font-semibold leading-[1] tracking-[-0.045em] sm:text-[56px] lg:text-[68px] xl:text-[76px]">
                {x.a}{" "}
                <span className="block">{x.b}</span>
              </h1>
              <p data-quiet className="rise mt-7 text-lg leading-7 text-fg sm:text-xl" style={{ ["--d" as string]: "50ms" }}>{x.line}</p>
              <div data-quiet className="rise mt-9 w-full max-w-[560px]" style={{ ["--d" as string]: "100ms" }}>{x.box}</div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

// OrgBox: a business's first step. The name goes along to the sign-up page.
function OrgBox() {
  const [name, setName] = useState("");
  const nav = useNavigate();
  return (
    <form onSubmit={(e) => { e.preventDefault(); nav(`/signup?org=${encodeURIComponent(name.trim())}`); }} className="flex flex-col items-center gap-3">
      <div className="flex h-14 w-full items-center gap-2 rounded-full border border-border-strong bg-surface/45 pl-5 pr-2 sm:pl-6 has-[input:focus-visible]:border-accent has-[input:focus-visible]:shadow-[0_0_0_3px_var(--ring)]">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="organization" aria-label="Your organization's name" placeholder="Your organization's name"
          className="h-full min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-fg-3" />
        <Button type="submit" size="lg">Create</Button>
      </div>
    </form>
  );
}

// TryBox: the first step, right on the landing page: paste an image or a
// repository and go (signing up on the way), or copy the command that shares
// a computer.
function TryBox() {
  const [tab, setTab] = useState<"image" | "github" | "share">("image");
  const [value, setValue] = useState("");
  const nav = useNavigate();
  const tabs: [typeof tab, string, string][] = [["image", "Deploy an image", "Image"], ["github", "Import from GitHub", "GitHub"], ["share", "Share a machine", "Share"]];
  const share = `curl -fsSL ${installServer(location.origin)}/install.sh | sudo sh`;
  const [copied, setCopied] = useState(false);
  const go = (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (tab === "image") nav(`/deploy/new${v ? `?image=${encodeURIComponent(v)}` : "?starter=hello"}`);
    else if (tab === "github") nav(`/deploy/import${v ? `?repo=${encodeURIComponent(v)}` : ""}`);
  };
  const copy = () => { navigator.clipboard?.writeText(share).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); };
  return (
    <form onSubmit={go} className="flex flex-col items-center gap-3">
      <Segmented label="What to do" className="bg-surface-2/50" value={tab} onChange={(k) => { setTab(k); setValue(""); }}
        options={tabs.map(([k, l, short]) => [k, <><span className="max-sm:hidden">{l}</span><span className="sm:hidden">{short}</span></>])} />
      <div className="flex h-14 w-full items-center gap-2 rounded-full border border-border-strong bg-surface/45 pl-5 pr-2 sm:pl-6 has-[input:focus-visible]:border-accent has-[input:focus-visible]:shadow-[0_0_0_3px_var(--ring)]">
        {tab === "share" ? (
          <>
            <code className="min-w-0 flex-1 truncate font-mono text-sm text-fg">{share}</code>
            <Button size="lg" onClick={copy}>{copied ? "Copied" : "Copy"}</Button>
          </>
        ) : (
          <>
            <input value={value} onChange={(e) => setValue(e.target.value)} spellCheck={false} autoComplete="off"
              aria-label={tab === "image" ? "Container image" : "GitHub repository"}
              placeholder={tab === "image" ? "docker.io/library/nginx:1.27" : "https://github.com/you/app"}
              className="h-full min-w-0 flex-1 bg-transparent font-mono text-sm text-fg outline-none sm:text-base placeholder:text-fg-3" />
            <Button type="submit" size="lg">{tab === "image" ? "Deploy" : "Import"}</Button>
          </>
        )}
      </div>
      {/* Its line is always there, so choosing a tab moves nothing. */}
      <p className="min-h-5 px-3 text-sm text-fg-2">{tab === "share" && <>For Linux. On Windows or a Mac, <Link to="/download" className="link">get the app</Link>.</>}</p>
    </form>
  );
}

// Product: the dashboard itself, as the next thing after the hero.
function Product() {
  return (
    <section aria-label="Product tour" className="pb-16 sm:pb-20">
      <Container><Showcase /></Container>
    </section>
  );
}

// UseCasesPart: what people run on it, and a form for anything else.
function UseCasesPart() {
  return (
    <section id="use-cases" className="scroll-mt-16 py-24 sm:py-32">
      <Container className="flex flex-col gap-12">
        <Head center a="Use cases">What you can run on Meshly.</Head>
        <UseCases />
      </Container>
    </section>
  );
}

function ThreeSteps() {
  return (
    <section id="steps" className="scroll-mt-16 py-24 sm:py-32">
      <Container className="flex flex-col gap-12">
        <Head center a="From a spare machine" b="to a live app in three steps." />
        <StepsDemo />
      </Container>
    </section>
  );
}

// HowItWorks: the machines game, in a dark window of its own.
function HowItWorks() {
  const [who, pick] = useWho();
  return (
    <section id="how" className="scroll-mt-16 py-24 sm:py-32">
      <Container className="flex flex-col gap-10">
        <div className="flex flex-col items-center gap-5 text-center">
          <h2 data-quiet className="text-balance font-display text-[36px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[48px] lg:text-[56px]">
            See how it works
          </h2>
          <p data-quiet className="text-lg leading-7 text-fg-2">{who === "businesses" ? "Lose a server. Its apps move." : "Close a laptop. Its apps move."}</p>
          <div data-quiet className="max-w-full"><Segmented large label="Whose machines" value={who} onChange={pick} options={[["individuals", "Community"], ["businesses", "Your servers"]]} /></div>
        </div>
        <MeshDemo key={who} who={who} />
      </Container>
    </section>
  );
}

// PointList: facts with their own names, one under the other.
function PointList({ points }: { points: { title: string; body: string }[] }) {
  return (
    <dl data-quiet className="flex flex-col gap-5">
      {points.map((p) => (
        <div key={p.title} className="grid grid-cols-[8px_1fr] gap-x-4 gap-y-1">
          <span className="mt-1.5 size-2 rounded-full bg-accent" aria-hidden />
          <dt className="text-base font-medium">{p.title}</dt>
          <dd className="col-start-2 text-base leading-[22px] text-fg-2">{p.body}</dd>
        </div>
      ))}
    </dl>
  );
}

const protections: { title: string; body: string }[] = [
  { title: "Lowest CPU priority", body: "Shared containers get the smallest CPU weight, so your own programs always win." },
  { title: "A memory reserve", body: "The agent offers only what is free beyond a reserve: the larger of 512 MB and a tenth of the memory." },
  { title: "Instant eviction", body: "Below the reserve, the newest shared app stops at once and moves to another machine." },
  { title: "First to go, if it comes to that", body: "Shared containers are first in line when the kernel runs out of memory." },
  { title: "Hard caps", body: "Every container has CPU, memory and process limits, and the offer never exceeds the hardware." },
];

function ShareLaptop() {
  return (
    <section id="share" className="scroll-mt-16 py-24 sm:py-32">
      <Container className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-16">
        <ProductShot light={desktopLight} dark={desktopDark} alt="The Meshly desktop app: this laptop is sharing 4 cores and 6 GB, with live CPU and memory charts." className="order-2 lg:order-1" />
        <div className="order-1 flex flex-col gap-8 lg:order-2">
          <Head a="Share a laptop" b="without noticing.">
            The Meshly desktop app sets everything up on Windows and on Macs with Apple chips, shows what runs on your laptop, and pauses with one click. Credits come in for every minute apps run.
          </Head>
          <Button size="lg" variant="secondary" className="w-fit" asChild>
            <Link to="/download"><Download />Download Meshly</Link>
          </Button>
          <PointList points={protections} />
        </div>
      </Container>
    </section>
  );
}

// The terminal shows what meshly join really prints (cmd/meshly).
function Terminal() {
  const dim = "text-white/45", ink = "text-white";
  return (
    <Reveal className="surface-mesh overflow-hidden rounded-2xl">
      <div className="flex items-center gap-2 border-b border-white/10 px-5 py-3.5 text-xs text-white/60">
        <Server className="size-3.5" aria-hidden />
        root@lab-server-1
      </div>
      <pre className="lines whitespace-pre-wrap px-5 py-5 font-mono text-sm leading-[22px] text-white/65 [overflow-wrap:anywhere]">
        {[
          <><span className={dim}>$ </span><span className={ink}>sudo meshly join --server https://cloud.example.com --key sk_4f0b9a2e71c3</span></>,
          <>This server has 8 cores and 31.3 GB of memory. It can share up to 7.2 cores and 28.2 GB; the rest stays for the system.</>,
          <>CPU cores to share [7.2]: <span className={ink}>6</span></>,
          <>Memory to share, in GB [28.2]: <span className={ink}>24</span></>,
          <span className={dim}>downloading the agent…</span>,
          <span className={dim}>agent installed and started; waiting for it to join…</span>,
          <span className="text-[var(--mesh-dot)]">joined as m_7f3a9c2e: it now shows in the dashboard</span>,
        ].map((l, n) => <span key={n} className="block" style={{ ["--n" as string]: n + 1 }}>{l}</span>)}
      </pre>
    </Reveal>
  );
}

const orgPoints: { title: string; body: string }[] = [
  { title: "A key for each member", body: "They add their own servers. You see them all." },
  { title: "Invite links for people", body: "One for people with servers. One for people who deploy." },
  { title: "No bills", body: "Apps cost no credits. You still see who used what." },
];

function Organizations() {
  return (
    <section id="organizations" className="scroll-mt-16 py-24 sm:py-32">
      <Container className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
        <div className="flex flex-col gap-8">
          <Head a="Your own cloud," b="on your own servers.">
            Only your team's apps run on it.
          </Head>
          <PointList points={orgPoints} />
        </div>
        <Terminal />
      </Container>
    </section>
  );
}

function Pricing() {
  const Plan = ({ name, figure, unit, line, points, children, first }: { name: string; figure: string; unit: ReactNode; line: string; points: string[]; children: ReactNode; first?: boolean }) => (
    <div className={cn("flex flex-col gap-6 rounded-2xl border bg-surface p-6 sm:p-8", first ? "border-accent shadow-[0_0_0_1px_var(--accent)]" : "border-border")}>
      <h3 className="text-lg font-medium">{name}</h3>
      <div className="flex flex-col gap-3">
        <div className="flex items-end gap-3"><Count value={figure} className="text-[64px] leading-[0.8]" /><span className="text-base text-fg-3">{unit}</span></div>
        <p className="text-base text-fg-3">{line}</p>
      </div>
      <ul className="flex flex-col gap-3">
        {points.map((t) => <li key={t} className="flex gap-3 text-base leading-[22px] text-fg-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />{t}</li>)}
      </ul>
      <div className="mt-auto pt-2">{children}</div>
    </div>
  );
  return (
    <section id="pricing" className="scroll-mt-16 py-24 sm:py-32">
      <Container className="flex flex-col gap-14">
        <Head center a="Credits," b="not invoices.">
          In the community cloud, what one person's app spends, the machine's owner earns. In an organization, nobody pays.
        </Head>
        <div className="mx-auto grid w-full max-w-[960px] gap-4 md:grid-cols-2">
          <Plan first name="Community cloud" figure={WELCOME.toLocaleString("en-US")} unit={<><Unit>credits</Unit> to start</>} line="Given to every new community account, so you can deploy at once."
            points={[`${UNIT_HOUR} credits an hour for each unit an app reserves: 0.25\u00a0core or 256\u00a0MB, whichever needs more`, "A warm standby copy costs a quarter of that", "Earn the same rate when apps run on your machines"]}>
            <Button size="lg" className="w-full" asChild><Link to="/signup">Get started</Link></Button>
          </Plan>
          <Plan name="Organization cloud" figure="Free" unit="on your servers" line="For a team, a lab or a class with machines of its own."
            points={["Runs only on your organization's servers", "Members bring servers, consumers deploy", "Every app's usage is recorded for the admin"]}>
            <Button size="lg" variant="secondary" className="w-full" asChild><Link to="/signup?org=">Create an organization</Link></Button>
          </Plan>
          <div className="md:col-span-2"><PriceFinder /></div>
        </div>
      </Container>
    </section>
  );
}

const faqs: [string, ReactNode][] = [
  ["Is it safe to share my laptop?", "Shared apps run in their own containers at the lowest CPU priority, with CPU, memory and process limits. The agent keeps a memory reserve for you and stops the newest app the moment you need it. You see sizes and usage, not whose apps they are or what they contain."],
  ["Can a machine's owner see my app?", "Apps run in isolated containers, but the owner of a machine has root on it, so environment variables are visible to them. Keep secrets out of community deployments, or deploy those apps on your organization's own servers."],
  ["What happens when a machine goes offline?", "A machine counts as offline after 30 seconds without checking in. A spot app restarts on another machine, a standby app's warm copy takes over, and an active app keeps serving from its other copies."],
  ["What can I deploy?", "Any public container image that listens on a port: an API, a website, a small service. The sizes go from small (0.5 core, 512 MB) to large (2 cores, 2 GB), and a custom size can be anything from 0.1 core and 128 MB up to 16 cores and 64 GB."],
  ["Which machines can share capacity?", "Windows laptops and PCs, and Macs with Apple chips, through the Meshly desktop app (it runs the agent in WSL on Windows and in a small Linux VM on a Mac), and Linux servers with Podman and systemd, through the meshly command."],
  ["What does it cost?", `In the community cloud, an app spends ${UNIT_HOUR} credits an hour for each unit it reserves, and new community accounts start with ${WELCOME.toLocaleString("en-US")} credits. You earn credits by sharing a machine. Inside an organization, apps cost nothing.`],
];

function Faq() {
  return (
    <section id="faq" className="scroll-mt-16 py-24 sm:py-32">
      <Container className="flex max-w-[800px] flex-col gap-10">
        <Head center a="Questions" b="people ask first." />
        <div className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {faqs.map(([q, a]) => (
            <details key={q} className="group px-5 sm:px-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
                {q}
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-border text-fg-3 transition-transform duration-200 ease-out group-open:rotate-45" aria-hidden><Plus className="size-4" /></span>
              </summary>
              <p className="max-w-[68ch] pb-6 text-base leading-6 text-fg-3">{a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="py-24 sm:py-32">
      <Container>
        <div className="surface-brand flex flex-col items-center rounded-[28px] px-6 py-20 text-center sm:py-24">
          <BrandDots />
          <Reveal><DotMark color="#0b0b0d" size={5} /></Reveal>
          <h2 className="mt-8 font-display text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[56px]">Compute together</h2>
          <p className="mt-4 max-w-[46ch] text-balance text-lg leading-7 text-white/90">Deploy your first image and get its URL, or share a machine and start earning credits.</p>
          <Link to="/signup" className="press mt-9 inline-flex h-12 items-center gap-2 rounded-full bg-[#0b0b0d] px-6 text-md font-medium text-white hover:bg-[#1d1d22] focus-visible:outline-white">Get started for free<ArrowRight className="size-4" aria-hidden /></Link>
        </div>
      </Container>
    </section>
  );
}

// The footer is one solid card, so the dots behind the page end at its edge
// instead of around every word.
export function Footer() {
  const repo = "https://github.com/devweekends/";
  const product: FootLink[] = [["How it works", "/#how"], ["Use cases", "/#use-cases"], ["Share a laptop", "/#share"], ["Organizations", "/#organizations"], ["Pricing", "/#pricing"], ["Download", "/download"]];
  const open: FootLink[] = [["Control plane", `${repo}meshly-control-plane`], ["Agent and desktop app", `${repo}meshly-agent`], ["Dashboard", `${repo}meshly-frontend`], ["JavaScript SDK", `${repo}meshly-sdk`], ["Releases", RELEASES], ["Docs", "https://docs.meshlycloud.com"], ["Engineering blog", "/blog"]];
  const account: FootLink[] = [["Log in", "/login"], ["Sign up", "/signup"]], legal: FootLink[] = [["Guides", "/guides"], ["FAQ", "/#faq"], ["Privacy", "/privacy"], ["Terms", "/terms"]];
  return (
    <footer className="pb-5 sm:pb-8">
      <Container>
        <div className="overflow-hidden rounded-[28px] border border-border bg-surface px-6 pt-10 sm:px-10 sm:pt-12">
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-[1.5fr_1fr_1fr_0.7fr]">
            <div className="col-span-2 flex flex-col items-start gap-4 md:col-span-3 lg:col-span-1">
              <Wordmark className="h-7" />
              <p className="max-w-[30ch] text-pretty text-md leading-6 text-fg-2">Built from unused capacity. Designed for developers.</p>
              <div className="flex items-center gap-2 lg:mt-auto">
                <Button asChild variant="secondary"><Link to="/signup">Get started</Link></Button>
                <ThemeButton />
              </div>
            </div>
            <FootLinks title="Product" links={product} />
            <FootLinks title="Open source" links={open} />
            <div className="col-span-2 grid grid-cols-2 content-start gap-x-6 gap-y-8 md:col-span-1 md:grid-cols-1">
              <FootLinks title="Account" links={account} />
              <FootLinks title="Help" links={legal} />
            </div>
          </div>
          <div className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border py-5 text-sm text-fg-2">
            <span>© {new Date().getFullYear()} Meshly</span>
            <span>A <a href="https://www.devweekends.com" target="_blank" rel="noreferrer" className="font-medium text-fg hover:underline">DevWeekends</a> community project</span>
          </div>
          <DotWord className="pt-4 sm:pt-6" />
        </div>
      </Container>
    </footer>
  );
}

type FootLink = [label: string, to: string];

function FootLinks({ title, links }: { title: string; links: FootLink[] }) {
  const look = "inline-flex w-fit items-center rounded text-fg-2 transition-colors duration-100 hover:text-fg pointer-coarse:min-h-11";
  return (
    <nav aria-label={title} className="flex flex-col gap-3 text-sm pointer-coarse:gap-0">
      <span className="font-medium text-fg pointer-coarse:pb-1">{title}</span>
      {links.map(([l, to]) => to.startsWith("http") ? <a key={to} href={to} target="_blank" rel="noreferrer" className={look}>{l}</a>
        : to.includes("#") ? <a key={to} href={to} className={look}>{l}</a>
        : <Link key={to} to={to} className={look}>{l}</Link>)}
    </nav>
  );
}

export function Landing() {
  const [who] = useWho();
  useEffect(() => {
    document.title = "Meshly: a cloud made of the computers you already have";
    return () => {
      document.title = "Meshly";
    };
  }, []);
  return (
    <div className="relative isolate min-h-full bg-bg">
      <Backdrop view={who} />
      <Nav />
      <main>
        <Hero />
        <Product />
        <HowItWorks />
        <UseCasesPart />
        <ThreeSteps />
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
