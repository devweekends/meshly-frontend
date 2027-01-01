import { Link } from "react-router-dom";
import { MESHLY } from "../lib/releases";
import { before } from "./before";
import { Article, Bullets, Command, Commands, Help, Steps, type Part, type Step } from "./parts";

// Guide: share a Linux server. It follows the installer (meshly-control-plane,
// install.sh) and meshly join (meshly-agent, cmd/meshly): change it with them.

const steps: Step[] = [
  {
    title: "Run one command on the server",
    body: (
      <>
        <p>Log in to the server, over SSH for example, and paste this:</p>
        <Command text={`curl -fsSL ${MESHLY}/install.sh | sudo sh`} label="Copy the install command" />
        <p>
          It installs Podman, which runs the apps, if the server doesn't have it yet, and then the <code>meshly</code> command. You can{" "}
          <a className="link" href={`${MESHLY}/install.sh`} target="_blank" rel="noreferrer">read the script</a> first.
        </p>
      </>
    ),
    see: <>a line that says how many cores and how much memory the server has, and how much of it you can share.</>,
    else: [
      ["It says to run it as root", <p>The command needs <code>sudo</code> in front of <code>sh</code>, as above. Your user must be allowed to use it.</p>],
      ["It says the agent runs on 64-bit x86 and ARM only", <p>This server has another kind of processor, and can't share.</p>],
      ["It says there is no systemd running", <p>Meshly runs as a systemd service. Some containers and small systems don't have systemd, and can't share.</p>],
      ["It says to install Podman yourself", <p>Meshly doesn't know this system's package manager, or the install failed. Install Podman with it, then run the command again.</p>],
    ],
  },
  {
    title: "Say how much to share",
    body: <p>It asks for the CPU cores to share, and then for the memory. Type a number, or press Enter to share the most it offers. The rest stays for the system.</p>,
    see: <>both questions answered, and then the sign-in.</>,
  },
  {
    title: "Allow it in your browser",
    body: (
      <p>
        On a server without a screen, the terminal prints an address and a code. Open the address on any device, a phone works too. Sign up or log in, check
        that the page shows the same code, and press Allow.
      </p>
    ),
    see: <>"allowed as" and your email, back in the terminal.</>,
    else: [
      ["It says the code expired", <p>Run the command again. You get a new code.</p>],
      ["The code on the page is a different one", <p>Don't press Allow. Close the page, and open the address from your own terminal.</p>],
    ],
  },
  {
    title: "Wait until it joins",
    body: <p>Meshly starts its agent as a system service. You can close the terminal after this step: the server goes on sharing, after a restart too.</p>,
    see: <>"joined as" and the server's name in the terminal, and the server under Machines in the dashboard.</>,
    else: [["It says the agent has not synced yet", <p>The agent runs, but hasn't reached Meshly. Check that the server can open websites, then run <code>meshly logs</code> to see what it is trying.</p>]],
  },
];

const parts: Part[] = [
  ["need", "What you need", (
    <Bullets
      items={[
        "A Linux server with a 64-bit processor, x86 or ARM.",
        "A system with systemd, such as Ubuntu, Debian or Fedora.",
        <>A user who may use <code>sudo</code>.</>,
        "An account. You can make one on the way.",
      ]}
    />
  )],
  before,
  ["steps", "Set it up", <Steps steps={steps} />],
  ["later", "Once it shares", (
    <>
      <p>Apps arrive by themselves, when someone deploys one that fits. These commands work on the server at any time:</p>
      <Commands
        items={[
          ["meshly status", "What it shares, when it last spoke to Meshly, and its version."],
          ["meshly logs", "What the agent is doing now."],
          ["sudo meshly limits --cpu 2000 --mem 4096", "Shares another amount. 1000 is one core, and the memory is in MB."],
          ["sudo meshly pause", "Takes a break. The apps here move to other computers."],
          ["sudo meshly resume", "Takes apps again."],
        ]}
      />
      <p>The agent updates itself. To stop sharing, or to take Meshly off the server, follow <Link className="link" to="/guides/pause-or-remove?on=server">Pause, stop or remove Meshly</Link>.</p>
    </>
  )],
  ["trouble", "If something looks wrong", (
    <div className="mt-5 max-w-[68ch] overflow-hidden rounded-lg border border-border bg-surface shadow-xs">
      <Help what="It shares, but no app comes"><p>That is normal for a while. Apps go to computers that have room for them and are usually online. An app needs memory as well as cores, so a server that shares very little of one gets few apps.</p></Help>
      <Help what="The dashboard says it is offline"><p>Run <code>meshly status</code> on the server. If it is paused, resume it. If its last contact was long ago, look at <code>meshly logs</code>, and check the server's internet.</p></Help>
      <Help what="You have no browser anywhere near"><p>Open the address on your phone. The server itself never needs a browser.</p></Help>
    </div>
  )],
  ["labs", "Share with learners instead", (
    <p>
      Meshly can also lend your server to Edorax, the learning platform of DevWeekends, for its hands-on labs. It then runs labs instead of apps, each in small
      virtual machines of its own. If your server can do that, the command asks about it at the end, and <code>sudo meshly labs on</code> does the same later.
      Why some servers can and some can't is a story of its own: <Link className="link" to="/blog/kvm-and-pvm">real virtual machines on servers that don't offer them</Link>.
    </p>
  )],
];

export default function ShareAServer() {
  return <Article parts={parts} />;
}
