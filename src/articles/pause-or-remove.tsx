import { Link, useSearchParams } from "react-router-dom";
import { useState } from "react";
import { Button } from "../components/ui/button";
import { Segmented } from "../components/ui/choice";
import { MESHLY } from "../lib/releases";
import { Article, Command, Commands, Steps, type Part, type Step } from "./parts";
import { WaysOut } from "./pause-or-remove-figures";

// Guide: pause, stop sharing, or take Meshly off a computer. It follows the
// desktop app, the dashboard's machine page (pages/provide.tsx) and meshly leave
// (meshly-agent, cmd/meshly/leave.go): change it with them.

type On = "windows" | "mac" | "server";
const names: Record<On, string> = { windows: "Windows", mac: "Mac", server: "Linux server" };

const stop: Step = {
  title: "Press Stop sharing this machine in the dashboard",
  body: <p>Open Machines, and then this computer. The button is near the end of the page. If VPSs run here, press Move its VPSs away first, and wait until they have moved.</p>,
  see: <>a question that names this computer. Press Stop sharing, and it leaves your list. Its apps move to other computers at once.</>,
};

const pauseInApp: Step = {
  title: "Pause, and log out of Meshly",
  body: <p>In the Meshly app, press Pause sharing. Then open Settings and press Log out. While someone is logged in, the app starts sharing again by itself.</p>,
  see: <>the Log in page.</>,
};

const remove: Record<On, Step[]> = {
  windows: [
    pauseInApp,
    stop,
    { title: "Close the Meshly window", body: <p>The app ends with its window.</p>, see: <>no Meshly window, and none in the taskbar.</> },
    {
      title: "Clean up inside Ubuntu",
      body: (
        <>
          <p>Meshly's agent and the apps ran in Ubuntu. Open Ubuntu from the Start menu. First stop the agent:</p>
          <Command text="sudo bash /opt/meshly/stop-agent.sh" label="Copy the command that stops the agent" />
          <p>Then get the <code>meshly</code> command and let it clean up. It lists what it found, and deletes nothing until you type <code>delete everything</code>.</p>
          <Command text={`sudo curl -fsSL ${MESHLY}/download/meshly-linux-amd64 -o /usr/local/bin/meshly && sudo chmod +x /usr/local/bin/meshly && sudo meshly leave --everything`} label="Copy the command that cleans up" />
          <p>Last, delete what is left of the agent itself:</p>
          <Command text="sudo rm -r /opt/meshly /var/log/meshly-agent.log" label="Copy the command that deletes the agent" />
        </>
      ),
      see: <>"Meshly is gone from this server." after the second command.</>,
      else: [["You installed Ubuntu only for Meshly", (
        <>
          <p>Then you can delete the whole Ubuntu instead. Open PowerShell and run this. It deletes everything inside Ubuntu, your own files there too, and can't be undone.</p>
          <Command text="wsl --unregister Ubuntu" label="Copy the command that deletes Ubuntu" />
        </>
      )]],
    },
    {
      title: "Delete the app",
      body: <p>Delete the folder you unzipped, with Meshly.exe and the folder named agent in it. Then press the Windows key and R, type <code>%LOCALAPPDATA%</code>, press Enter, and delete the folder Meshly there. It holds the app's settings. Restart the PC once.</p>,
      see: <>nothing named Meshly in either place. WSL stays, because other programs may use it.</>,
    },
  ],
  mac: [
    pauseInApp,
    stop,
    {
      title: "Quit Meshly",
      body: <p>Meshly runs in the background and has no icon in the Dock. Open Activity Monitor, search for Meshly, select it, press the stop button at the top and choose Quit.</p>,
      see: <>no Meshly in the list any more.</>,
    },
    {
      title: "Delete its Linux machine",
      body: (
        <>
          <p>The apps ran in a small Linux machine named meshly. Open Terminal and paste this. It stops that machine and deletes it, and touches no other.</p>
          <Command text={`for lima in "$HOME/Library/Application Support/Meshly/lima/"*/bin/limactl; do "$lima" stop meshly; "$lima" delete meshly; done`} label="Copy the command that deletes the Linux machine" />
        </>
      ),
      see: <>a line that says the machine was deleted. If it says first that the machine wasn't running, that is fine.</>,
      else: [["It says \"no matches found\"", (
        <>
          <p>Your Mac had Lima before Meshly came, and Meshly used that one. Then this does the same:</p>
          <Command text="limactl stop meshly; limactl delete meshly" label="Copy the command for a Mac with its own Lima" />
        </>
      )]],
    },
    {
      title: "Move the app and its folder to the Trash",
      body: (
        <>
          <p>Do this only after step 4, which needs a tool in that folder. In Finder, press ⇧ ⌘ G, and go to each of these two places. Move what is named Meshly to the Trash.</p>
          <Commands items={[["~/Applications", "The app."], ["~/Library/Application Support", "The folder with its settings and its tools."]]} />
        </>
      ),
      see: <>nothing named Meshly in either place.</>,
    },
  ],
  server: [
    {
      title: "Let its VPSs move first",
      body: <p>Open Machines in the dashboard, and then this server. If VPSs run here, press Move its VPSs away, and wait until they have moved. The next step deletes the disks of those that stay.</p>,
      see: <>no VPS on the server's page.</>,
    },
    {
      title: "Look at what would go",
      body: <><p>This only lists, and deletes nothing:</p><Command text="sudo meshly leave --everything --dry-run" label="Copy the command that only lists" /></>,
      see: <>the apps' containers, their images, the settings, the service and the agent.</>,
    },
    {
      title: "Delete everything of Meshly",
      body: <><p>It shows the list again, and waits until you type <code>delete everything</code>. This can't be undone.</p><Command text="sudo meshly leave --everything" label="Copy the command that removes Meshly" /></>,
      see: <>"Meshly is gone from this server.", and the server is no longer in the dashboard. Podman and WireGuard stay, because other programs may use them.</>,
      else: [["One of the steps failed", <p>Run the same command again. It does only what is left.</p>]],
    },
  ],
};

export default function PauseOrRemove() {
  const [params, setParams] = useSearchParams(), asked = params.get("on");
  const [guess] = useState<On>(() => { const on = navigator.platform || navigator.userAgent; return /Mac|iPhone|iPad/i.test(on) ? "mac" : /Linux/i.test(on) && !/Android/i.test(navigator.userAgent) ? "server" : "windows"; });
  const on: On = asked === "windows" || asked === "mac" || asked === "server" ? asked : guess, server = on === "server";
  const pick = (to: On) => setParams((p) => { p.set("on", to); return p; }, { replace: true, preventScrollReset: true });
  const parts: Part[] = [
    ["which", "Which one do you want?", <WaysOut />],
    ["pause", "Take a break", server ? (
      <>
        <p>On the server, run one of these. A paused server stays paused after a restart.</p>
        <Commands items={[["sudo meshly pause", "The apps here move to other computers, and no new ones come."], ["sudo meshly resume", "It takes apps again."]]} />
      </>
    ) : (
      <>
        <p>In the Meshly app, press <b>Pause sharing</b>. The apps here move to other computers, and no new ones come. The button turns into <b>Resume sharing</b>, which brings new ones.</p>
        <p>Closing the window isn't a break, and neither is logging out. The computer goes on sharing until you pause it, or until it sleeps.</p>
      </>
    )],
    ["stop", "Stop sharing for good", (
      <>
        <p>This takes the computer off your list, and leaves Meshly on it. You can join again later, with the same steps as the first time.</p>
        <Steps
          steps={[
            stop,
            server
              ? { title: "Stop the agent", body: <><p>On the server, run:</p><Command text="sudo meshly leave" label="Copy the command that stops the agent" /></>, see: <>that the agent has stopped. It won't start again after a restart. Its files stay, so joining again is quick.</> }
              : { title: "Log out of Meshly", body: <p>In the app, open Settings and press Log out. Close the window.</p>, see: <>the Log in page before you close it.</> },
          ]}
        />
        <Button asChild size="lg" variant="secondary" className="mt-7 min-h-11"><Link to="/provide">Open Machines</Link></Button>
      </>
    )],
    ["remove", server ? "Take Meshly off the server" : on === "mac" ? "Take Meshly off your Mac" : "Take Meshly off your PC", <Steps steps={remove[on]} />],
    ["account", "Your account stays", (
      <p>
        None of this touches your account, your credits or the apps that you deployed. They run on other people's computers. To take one of those down, see the
        last part of <Link className="link" to="/guides/deploy-an-app#close">Deploy your first app</Link>.
      </p>
    )],
  ];
  return (
    <Article
      lead={<div className="mb-12"><Segmented large label="Your computer" value={on} onChange={pick} options={(Object.keys(names) as On[]).map((k) => [k, names[k]])} /></div>}
      parts={parts}
    />
  );
}
