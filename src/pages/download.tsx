import { Download, Info, ShieldCheck } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { StepList } from "../components/page";
import { Button } from "../components/ui/button";
import { Segmented } from "../components/ui/choice";
import { CopyField } from "../components/ui/copy";
import { Container, Eyebrow, Footer, Nav } from "./landing";

// The public download page: one way to install Meshly on each kind of
// computer, the visitor's own picked for them. Macs and Linux get a command
// (a Mac app downloaded in a browser is blocked by macOS until it is signed
// and notarized; a file curl fetches is not), Windows gets the app's zip.

type OS = "mac" | "windows" | "linux";

const names: Record<OS, string> = { mac: "Mac", windows: "Windows", linux: "Linux" };

// detect guesses the visitor's computer from what the browser says. A phone
// or tablet can't share, so it gets a note and the Mac steps to read.
function detect(): { os: OS; mobile: boolean } {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string; mobile?: boolean } };
  const ua = nav.userAgent;
  const platform = nav.userAgentData?.platform || nav.platform || "";
  // iPads say "Macintosh" but have a touch screen.
  const mobile = Boolean(nav.userAgentData?.mobile) || /Android|iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(platform) && nav.maxTouchPoints > 1);
  if (/Win/i.test(platform) || /Windows/i.test(ua)) return { os: "windows", mobile };
  if (!mobile && (/Linux|X11|CrOS/i.test(platform) || /Linux|X11|CrOS/i.test(ua))) return { os: "linux", mobile };
  return { os: "mac", mobile };
}

// intelMac says the browser reports an Intel Mac: only Chromium browsers
// tell (Safari reports every Mac as Intel), so "unknown" is the usual answer.
function useIntelMac(os: OS): boolean {
  const [intel, setIntel] = useState(false);
  useEffect(() => {
    const data = (navigator as Navigator & { userAgentData?: { getHighEntropyValues?: (h: string[]) => Promise<{ architecture?: string }> } }).userAgentData;
    if (os !== "mac" || !data?.getHighEntropyValues) return;
    data.getHighEntropyValues(["architecture"]).then((v) => setIntel(v.architecture === "x86")).catch(() => {});
  }, [os]);
  return intel;
}

type Downloads = { server: string; mb: number | null; arm: boolean; known: boolean };

// useDownloads is where this server's files are and what it offers: the
// control plane's own address (this page may be served from another host,
// such as Vercel) and the Windows app's size in MB, or null when the server
// doesn't offer it (a server set up without the desktop app). arm says it has
// the CLI for ARM Linux.
function useDownloads(): Downloads {
  const [state, setState] = useState<Downloads>({ server: window.location.origin, mb: null, arm: false, known: false });
  useEffect(() => {
    fetch("/api/v1/downloads")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.statusText))))
      .then((d: { server?: string; files?: Record<string, number> }) => {
        const n = d.files?.["Meshly.zip"];
        setState({ server: d.server || window.location.origin, mb: n === undefined ? null : Math.round(n / 1048576), arm: d.files?.["meshly-linux-arm64"] !== undefined, known: true });
      })
      .catch(() => setState((s) => ({ ...s, mb: 0, known: true })));
  }, []);
  return state;
}

function Note({ children, icon = Info }: { children: ReactNode; icon?: typeof Info }) {
  const Icon = icon;
  return (
    <p className="flex gap-2.5 rounded-lg border border-border bg-surface-2/70 px-3.5 py-3 text-sm text-fg-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-fg-3" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

function ScriptLink({ origin }: { origin: string }) {
  return (
    <a href={`${origin}/install.sh`} target="_blank" rel="noreferrer" className="link font-mono text-[12.5px]">
      install.sh
    </a>
  );
}

function MacSteps({ origin }: { origin: string }) {
  const intel = useIntelMac("mac");
  return (
    <>
      {intel && <Note>This Mac seems to have an Intel chip. Meshly shares Macs with Apple chips (M1 or later) only.</Note>}
      <StepList
        steps={[
          {
            title: "Open Terminal and paste this",
            body: (
              <>
                <p>Press ⌘ Space, type Terminal and press Return. Paste the command and press Return.</p>
                <CopyField prompt text={`curl -fsSL ${origin}/install.sh | sh`} label="Copy install command" />
                <p className="text-fg-3">
                  It puts Meshly in your Applications folder and opens it in your browser. No Homebrew and no admin password. Read it first if you like: <ScriptLink origin={origin} />.
                </p>
              </>
            ),
          },
          {
            title: "Create your account",
            body: <p>Meshly opens in your browser. While you sign up, it downloads Lima and a small Linux VM, about 1 GB, once. The VM can't see your files.</p>,
          },
          {
            title: "It starts sharing",
            body: <p>Meshly sets the VM up and starts sharing, a few minutes the first time. Its window shows what your Mac shares and earns, and lets you share it with Edorax's labs too.</p>,
          },
        ]}
      />
    </>
  );
}

function WindowsSteps({ origin, zip }: { origin: string; zip: Downloads }) {
  const missing = zip.known && zip.mb === null;
  return (
    <StepList
      steps={[
        {
          title: "Download the app",
          body: missing ? (
            <p>This server doesn't offer the Windows app. Ask its admin for Meshly.zip.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild>
                <a href={`${origin}/download/Meshly.zip`} download><Download />Download for Windows</a>
              </Button>
              {zip.mb ? <span className="text-fg-3 tnum">ZIP, {zip.mb} MB</span> : null}
            </div>
          ),
        },
        {
          title: <>Unzip it and open <b className="font-semibold">Meshly.exe</b></>,
          body: (
            <>
              <p>Right-click Meshly.zip, choose Extract All, then open Meshly.exe in the new folder.</p>
              <p className="text-fg-3">If Windows says it protected your PC, choose More info, then Run anyway.</p>
            </>
          ),
        },
        {
          title: "Create your account",
          body: <p>Meshly then installs its agent in WSL, Windows' own Linux, and starts sharing. Its window shows what your laptop shares and earns, and lets you share it with Edorax's labs too. If WSL is missing, Meshly shows the one command that adds it.</p>,
        },
      ]}
    />
  );
}

function LinuxSteps({ origin }: { origin: string }) {
  return (
    <StepList
      steps={[
        {
          title: "Run this as root",
          body: (
            <>
              <CopyField prompt text={`curl -fsSL ${origin}/install.sh | sudo sh`} label="Copy install command" />
              <p className="text-fg-3">It asks how much to share, then installs Podman if it's missing, the meshly command and the agent. Read it first if you like: <ScriptLink origin={origin} />.</p>
            </>
          ),
        },
        { title: "Create your account and allow it", body: <p>It opens your browser, or prints an address and a code on a computer without a screen. Sign up or log in, then allow the computer.</p> },
        { title: "It starts sharing", body: <p>The agent runs as a system service and keeps sharing after a restart. The terminal asks whether to share with Edorax's labs too, and your browser opens the computer's page with what it shares and earns.</p> },
      ]}
    />
  );
}

const requirements: Record<OS, string> = {
  mac: "Apple chip (M1 or later), macOS 13 or later",
  windows: "Windows 10 or 11, 64-bit",
  linux: "x86-64, with apt, dnf, zypper or pacman",
};
const armLinux = "x86-64 or 64-bit ARM, with apt, dnf, zypper or pacman";

export function DownloadPage() {
  const [params] = useSearchParams();
  const [{ os: detected, mobile }] = useState(detect);
  const asked = params.get("os");
  const [os, setOS] = useState<OS>(asked === "mac" || asked === "windows" || asked === "linux" ? asked : detected);
  const downloads = useDownloads();
  const origin = downloads.server;
  useEffect(() => {
    // Opened from the landing page's button, the page would keep its scroll.
    window.scrollTo(0, 0);
    document.title = "Download Meshly";
    return () => {
      document.title = "Meshly";
    };
  }, []);
  return (
    <div className="min-h-full bg-bg">
      <Nav />
      <main>
        <section className="relative overflow-hidden border-b border-border">
          <div aria-hidden className="hero-grid absolute inset-0 -z-10" />
          <Container className="flex flex-col items-center pb-10 pt-12 text-center sm:pb-12 sm:pt-16">
            <Eyebrow>Download</Eyebrow>
            <h1 className="mt-4 max-w-[18ch] text-balance font-display text-[38px] font-bold leading-[1.08] tracking-[-0.035em] sm:text-[52px]">
              Share your computer with Meshly
            </h1>
            <p className="mt-5 max-w-[52ch] text-pretty text-lg text-fg-2">
              Install Meshly, log in and press Share. Your computer earns credits for every minute apps run on it, and you can pause at any time.
            </p>
            <Segmented
              label="Your computer"
              value={os}
              onChange={setOS}
              options={(["mac", "windows", "linux"] as OS[]).map((k) => [k, names[k]])}
              className="mt-8"
            />
            <p className="mt-3 h-5 text-sm text-fg-3" aria-live="polite">
              {mobile ? "Open this page on the computer you want to share." : os === detected ? "Picked for this computer." : ""}
            </p>
          </Container>
        </section>
        <section className="pb-16 pt-10 sm:pb-20 sm:pt-12">
          <Container className="max-w-[720px]">
            <div className="rounded-xl border border-border bg-surface shadow-xs">
              <div className="flex flex-col gap-1 border-b border-border px-6 py-5">
                <h2 className="text-lg font-semibold">Meshly for {names[os]}</h2>
                <p className="text-sm text-fg-3">{os === "linux" && downloads.arm ? armLinux : requirements[os]}</p>
              </div>
              <div className="flex flex-col gap-6 p-6">
                {os === "mac" && <MacSteps origin={origin} />}
                {os === "windows" && <WindowsSteps origin={origin} zip={downloads} />}
                {os === "linux" && <LinuxSteps origin={origin} />}
              </div>
            </div>
            <div className="mt-6">
              <Note icon={ShieldCheck}>
                Shared apps run in their own Linux space with the lowest CPU priority and a memory reserve for you, and they can't see your files.{" "}
                <a href="/#share" className="link">How Meshly protects your computer</a>
              </Note>
            </div>
            <p className="mt-8 text-center text-sm text-fg-3">
              Already installed? <Link to="/login" className="link">Log in</Link> to see your machines and credits.
            </p>
          </Container>
        </section>
      </main>
      <Footer />
    </div>
  );
}
