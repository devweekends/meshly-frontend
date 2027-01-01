import { Link } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Downloads, OneOfMany, PressStart } from "./edorax-labs-figures";
import { Article, Bullets, type Part } from "./parts";

// Post: how Edorax's labs run on Meshly. Our side is what the Labs API
// (meshly-control-plane, contracts/labs-api.yaml) and the agent do; about
// Edorax it says only what its public pages show.

const Out = ({ to, children }: { to: string; children: string }) => <a className="link" href={to} target="_blank" rel="noreferrer">{children}</a>;

const parts: Part[] = [
  ["button", "A button that promises a machine", (
    <>
      <p>
        Edorax is the learning platform of DevWeekends. In <Out to="https://www.edorax.com/labs">its labs</Out>, people learn Linux, Docker and Kubernetes by
        using them: a real terminal, a few tasks, and checks that look at what they did. Some labs run on the learner's own computer, in a desktop app. Others
        start in the browser, and need a machine from somewhere else. This post is about those.
      </p>
      <p>
        It is an odd thing to host. Somebody may press Start at any hour, and wants a machine now, not in five minutes. They will break it, because a good lab
        asks them to. Then they want a new one. Half an hour later nobody needs it any more.
      </p>
      <p>
        If you rent servers for this, they stand idle at night and are too few when a class begins. Shared computers suit it better. A session is short, nothing
        in it has to be kept, and a new machine is as good as the old one. Of everything that runs on Meshly, labs mind the least where they run.
      </p>
    </>
  )],
  ["split", "Who does what", (
    <>
      <p>
        There is one clear line between the two. Edorax does the teaching: the texts, the tasks, what each check looks for, and how far a learner has come.
        Meshly does the machines. Between the two is a small API: start a session, run this check, open a terminal, stop, start again, throw away.
      </p>
      <p>Two decisions about that API matter more than its size.</p>
      <Bullets
        items={[
          <><b>Only Edorax's server talks to it.</b> The learner's browser never holds a key of ours. To open a terminal, it gets an address from Edorax that works once.</>,
          <><b>Meshly doesn't know who is learning.</b> A session comes with an id that means something to Edorax and nothing to us. There is no name in it, and no email.</>,
        ]}
      />
    </>
  )],
  ["start", "From Start to the end", (
    <>
      <p>Here is one lab, from the button to the moment its machine is gone.</p>
      <PressStart />
      <p>
        The terminal is the part with the most parts. The shared computer sits behind somebody's home router, and nobody can connect to it from outside. So it
        keeps a connection open to Meshly, and the terminal travels down that one. How this works for apps is the subject
        of <Link className="link" to="/blog/public-address">another post</Link>.
      </p>
    </>
  )],
  ["once", "Prepare once, wake many", (
    <>
      <p>
        A lab's machine needs work before anyone can use it. Packages have to be there, the system has to start, files have to be put in place, and something
        may have to be broken on purpose so that the learner can repair it. Doing that for every session would be slow, and it would give the same result each
        time.
      </p>
      <p>
        So a computer does it once for each lab. Then it freezes the machine, in the middle of running, and keeps its memory and its disk. This is a snapshot.
        When a learner comes, a copy wakes up from it and goes on as if nothing had happened.
      </p>
      <OneOfMany />
      <p>
        The copy of the disk costs almost nothing. It shares every block with the original until somebody changes one. And if a learner wrecks the machine, we
        don't repair it. We throw it away and wake another.
      </p>
      <p>
        Some labs need more than one machine, for example to learn how to manage servers over SSH. Those machines get a private network of their own, and find
        each other by name. Labs about Docker or system services get a machine that boots a whole system. In every case these are real virtual machines, also
        on servers that don't offer any: <Link className="link" to="/blog/kvm-and-pvm">that is a story of its own</Link>.
      </p>
    </>
  )],
  ["ahead", "Download before the learner comes", (
    <>
      <p>
        A snapshot makes the second start quick. The first one would still have to wait for downloads: system images, packages, tools, over somebody's home internet,
        with a learner looking at the screen. That can take minutes, and a faster processor doesn't help.
      </p>
      <p>
        So a computer that joins the labs now downloads first and takes learners after, beginning with the labs that are used the most. Done the simple way, this fetches the same things again and again, because every lab lists what it needs as if it were alone. But labs are built from
        the same parts. One list of packages serves many of them, and a tool that several labs use is one file. Once they share a cache, it looks like this:
      </p>
      <Downloads />
    </>
  )],
  ["closed", "A room with no way out", (
    <>
      <p>
        While a lab runs, its machines have no internet. This protects the person who lends the computer: nothing that a learner does in a lab leaves from their address, and a lab has no connection to the other devices at home.
      </p>
      <p>
        It is good for the labs too. Everything a lab needs must be inside before it starts, so it can't depend on a download that is slow today
        or gone tomorrow. A lab that worked last month works the same way now.
      </p>
    </>
  )],
  ["cannot", "What it can't do", (
    <Bullets
      items={[
        <><b>A session doesn't outlive its computer.</b> If the owner closes the laptop, the lab ends, and the learner starts a fresh one. For half an hour of practice that is a fair trade. For work you want to keep, it would be the wrong one.</>,
        <><b>It isn't a place for your files.</b> A session ends after a while, and everything in it goes.</>,
        <><b>Not every computer can lend itself.</b> A lab needs a computer that can run virtual machines. The app says so when yours can't.</>,
        <><b>The first start of a new lab is slower.</b> Somewhere, the machine has to be prepared for the first time.</>,
      ]}
    />
  )],
  ["lend", "Lend a computer to learners", (
    <>
      <p>
        If you share a laptop or a server with Meshly, you can lend it to learners instead. It then runs labs in place of other people's apps, and you can stop
        at any time. The guides show where the switch is, for <Link className="link" to="/guides/share-a-laptop#labs">a laptop</Link> and
        for <Link className="link" to="/guides/share-a-server#labs">a server</Link>.
      </p>
      <p>
        The code on our side is open: the sessions are in <Out to="https://github.com/devweekends/meshly-control-plane">meshly-control-plane</Out>, the machines
        and the downloads in <Out to="https://github.com/devweekends/meshly-agent">meshly-agent</Out>.
      </p>
      <Button asChild size="lg" className="mt-7 min-h-11"><Link to="/guides/share-a-laptop">Share a laptop</Link></Button>
    </>
  )],
];

export default function EdoraxLabs() {
  return <Article parts={parts} />;
}
