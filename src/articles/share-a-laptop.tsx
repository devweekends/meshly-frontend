import { Download } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Segmented } from "../components/ui/choice";
import { fileURL, MESHLY, useRelease } from "../lib/releases";
import { before } from "./before";
import { Article, Bullets, Command, Help, Steps, type Part, type Step } from "./parts";
import { HowMuch } from "./share-a-laptop-figures";

// Guide: share a Windows laptop or a Mac with the desktop app. It follows the
// app's own screens (meshly-agent, cmd/meshly-desktop): change it with them.

type On = "windows" | "mac";

// The choice is in the address (?on=mac), so a link opens the right steps.
// Without it, the steps are for the computer the page is read on.
function useOn(): [On, (on: On) => void] {
  const [params, setParams] = useSearchParams();
  const [guess] = useState<On>(() => (/Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? "mac" : "windows"));
  const asked = params.get("on");
  const pick = (on: On) => setParams((p) => { p.set("on", on); return p; }, { replace: true, preventScrollReset: true });
  return [asked === "mac" || asked === "windows" ? asked : guess, pick];
}

const signIn = (
  <p>Meshly opens on its Sign up page. Continue with Google or GitHub, which opens your browser and brings you back, or use your name, your email and a password. If you have an account, log in.</p>
);

const choose: Step = {
  title: "Choose how much to share",
  body: (
    <>
      <p>Pick Light, Balanced or More, or Custom to set the cores and the memory yourself. Nothing is shared until you press the button under it.</p>
      <HowMuch />
    </>
  ),
  see: <>what stays free for you, and a button that names what you are about to share.</>,
};

const firstApp: Step = {
  title: "Wait for the first app",
  body: <p>There is nothing more to do. Meshly sends your computer an app when someone deploys one that fits. That can take a while.</p>,
  see: <>"Waiting for the first app", and later "1 app running here". Running here lists each app's size and what it uses, not whose it is or what is in it.</>,
};

function GetWindows() {
  const release = useRelease(true);
  return <Button asChild size="lg" className="mt-4 min-h-11"><a href={fileURL("Meshly.zip", release)} download><Download />Download for Windows</a></Button>;
}

const steps: Record<On, Step[]> = {
  windows: [
    { title: "Download the app", body: <><p>Meshly for Windows is one zip file.</p><GetWindows /></>, see: <>Meshly.zip in your Downloads folder.</> },
    {
      title: "Unzip it and open Meshly.exe",
      body: <p>Right-click Meshly.zip, choose Extract All, and open Meshly.exe in the new folder. Leave the folder named agent beside it.</p>,
      see: <>a window with a Sign up page.</>,
      else: [
        ["Windows says it protected your PC", <p>Choose More info, then Run anyway.</p>],
        ["Meshly says \"Unzip first.\"", <p>It was opened from inside the zip. Close it, right-click Meshly.zip, choose Extract All, and open Meshly.exe from the new folder.</p>],
      ],
    },
    {
      title: "Sign up or log in",
      body: signIn,
      see: <>a card named "Share this laptop".</>,
      else: [
        ["The card says \"One step before sharing\"", (
          <>
            <p>Apps run in WSL, Windows' own Linux, and your PC doesn't have it yet. Open PowerShell as administrator and run:</p>
            <Command text="wsl --install -d Ubuntu" label="Copy the WSL command" />
            <p>Restart the PC. Open Ubuntu once from the Start menu and finish its setup. Then open Meshly again.</p>
          </>
        )],
        ["The browser signed in, but Meshly didn't", <p>A sign-in that takes too long is dropped. Press the same button in Meshly again.</p>],
      ],
    },
    choose,
    {
      title: "Press Share and let it set up",
      body: <p>Meshly links the laptop to your account, then installs Podman, which runs the apps, and its own agent inside Ubuntu. It shows every step. Podman takes the longest: usually 1 to 3 minutes the first time.</p>,
      see: <>a tick at each step, and then "This laptop is sharing".</>,
      else: [["It says \"Setup stopped\"", <p>The step that failed is marked. Open Details under it to see why, then press Try again. If a download stopped, check your internet first.</p>]],
    },
    firstApp,
  ],
  mac: [
    {
      title: "Paste one command in Terminal",
      body: (
        <>
          <p>Press ⌘ Space, type Terminal and press Return. Then paste this, and press Return.</p>
          <Command text={`curl -fsSL ${MESHLY}/install.sh | sh`} label="Copy the install command" />
          <p>It needs no password and no Homebrew. You can <a className="link" href={`${MESHLY}/install.sh`} target="_blank" rel="noreferrer">read the script</a> first.</p>
        </>
      ),
      see: <>Meshly open in your browser. It is also in the Applications folder inside your home folder, where you open it next time.</>,
      else: [
        ["It says to run it without sudo", <p>Paste the command as it is above. On a Mac, Meshly installs for you alone and never needs an admin.</p>],
        ["It says this Mac has an Intel chip", <p>Meshly shares Macs with an Apple chip, M1 or later. An Intel Mac can use Meshly, but can't share.</p>],
      ],
    },
    {
      title: "Sign up or log in",
      body: <>{signIn}<p>While you do that, Meshly downloads Lima and a small Linux machine for the apps to run in, about 1 GB, once. That machine can't see your files.</p></>,
      see: <>a card that asks how much of this Mac to share.</>,
      else: [["The card says \"Getting this Mac ready\"", <p>The download is still running. Leave the page open. The choice comes when it is done.</p>]],
    },
    choose,
    {
      title: "Press Share and let it set up",
      body: <p>Meshly starts its Linux machine, links the Mac to your account, and installs Podman, which runs the apps, and its own agent. It shows every step. The first time takes a few minutes.</p>,
      see: <>a tick at each step, and then "This laptop is sharing".</>,
      else: [["It says \"Setup stopped\"", <p>The step that failed is marked. Open Details under it to see why, then press Try again. If a download stopped, check your internet first.</p>]],
    },
    firstApp,
  ],
};

const needs: Record<On, string[]> = {
  windows: ["Windows 10 or 11, 64-bit.", "WSL with Ubuntu. If your PC doesn't have it, step 3 shows the one command that adds it.", "An account. You can make one in the app."],
  mac: ["An Apple chip, M1 or later.", "macOS 13 or later.", "Room and internet for a download of about 1 GB, once.", "An account. You can make one in the app."],
};

export default function ShareALaptop() {
  const [on, setOn] = useOn(), it = on === "mac" ? "Mac" : "laptop";
  const parts: Part[] = [
    ["need", "What you need", <Bullets items={needs[on]} />],
    before,
    ["steps", "Set it up", <Steps steps={steps[on]} />],
    ["after", "Once it shares", (
      <>
        <Bullets
          items={[
            <><b>Your own work comes first.</b> Apps run at the lowest priority, and Meshly keeps some memory aside for you. If you need more, the newest app leaves and goes to another computer.</>,
            <><b>To take a break, press Pause sharing.</b> The apps here move to other computers. Resume sharing brings new ones.</>,
            <><b>Closing the window doesn't stop it.</b> Neither does logging out of Meshly. Pause does.</>,
            <><b>A {it} that sleeps doesn't share.</b> Its apps move to other computers. To share for longer, plug it in and keep it awake.</>,
            <><b>After a restart, open Meshly again.</b> It starts sharing by itself.</>,
            <><b>To share more or less, press Change.</b> You see the same choices as in the setup.</>,
            <><b>Meshly updates itself.</b> When it says "Restart to update", press it. Sharing goes on in the meantime.</>,
          ]}
        />
        <p>To stop for good, or to take Meshly off this computer, follow <Link className="link" to={`/guides/pause-or-remove?on=${on}`}>Pause, stop or remove Meshly</Link>.</p>
      </>
    )],
    ["trouble", "If something looks wrong", (
      <div className="mt-5 max-w-[68ch] overflow-hidden rounded-lg border border-border bg-surface shadow-xs">
        <Help what={"It says \"Sharing has stopped\""}><p>{on === "mac" ? "Meshly's Linux machine stops when the Mac restarts." : "Windows may have stopped Ubuntu."} Meshly starts it again within a minute. You can also press Start sharing.</p></Help>
        <Help what={"It says \"Join Meshly again\""}><p>Your account doesn't list this {it} any more, for example because it was removed in the dashboard. Choose how much to share and press the button to join again.</p></Help>
        <Help what="It shares, but no app comes"><p>That is normal for a while. Apps go to computers that have room for them and are usually online. An app needs memory as well as cores, so a {it} that shares very little of one gets few apps.</p></Help>
      </div>
    )],
    ["labs", "Share with learners instead", (
      <p>
        Meshly can also lend your {it} to Edorax, the learning platform of DevWeekends, for its hands-on labs. It then runs labs instead of apps. Each lab runs in
        small virtual machines of its own that can't reach your files, your network or the internet. You turn it on in the app, under Edorax labs.{" "}
        {on === "mac" ? "It needs an M3 chip or later, and macOS 15 or later." : "It needs Windows 11, and virtualization switched on in the PC's firmware."}
      </p>
    )],
  ];
  return (
    <Article
      lead={
        <div className="mb-12 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Segmented large label="Your computer" value={on} onChange={setOn} options={[["windows", "Windows"], ["mac", "Mac"]]} />
          <span className="text-md text-fg-3">A Linux server? <Link className="link" to="/guides/share-a-server">It takes one command.</Link></span>
        </div>
      }
      parts={parts}
    />
  );
}
