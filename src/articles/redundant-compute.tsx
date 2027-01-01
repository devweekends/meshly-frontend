import { Link } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Article, Bullets, type Part } from "./parts";
import { CloseTheLaptop, ThreeWays, TwoSigns } from "./redundant-compute-figures";

// Post: how a warm standby keeps an app up when a computer leaves. What it says
// is what the scheduler (meshly-control-plane) and the agent (meshly-agent) do.

const repo = "https://github.com/devweekends/";

const parts: Part[] = [
  ["leave", "Every computer here can leave", (
    <>
      <p>
        In a data centre, a server that goes away is an accident. On Meshly it is an ordinary event. Apps run on laptops and servers that people share, and
        those people shut the lid, get on a train, restart for an update, or open a game and want their memory back. None of them owes anyone a warning.
      </p>
      <p>So we don't ask how to stop computers from leaving. We ask what your visitors notice when one does.</p>
      <p>
        The simple answer is to start the app again somewhere else. That works, and our cheapest option does exactly that. But look at what has to happen
        between the lid closing and the next answered request: notice it, pick another computer, download the image, start the app, wait until it is ready.
        The download and the start are the slow parts, and they depend on the size of your app and on somebody's home internet.
      </p>
    </>
  )],
  ["before", "Do the slow part before you need it", (
    <>
      <p>
        A standby is a second copy of your app, on a second computer, with the slow part already done. Its image is there. Its container runs. Its health
        check passes, and goes on being checked. The one thing it doesn't have is visitors.
      </p>
      <p>
        That is possible because of how visitors reach an app on Meshly. The computer that runs it opens a tunnel out to us, and requests come back down that
        tunnel, so nobody has to open a port on a home router. A copy with a tunnel serves. A copy without one is just a program that runs quietly. The
        difference between the two is one connection, and that is what makes the switch cheap.
      </p>
      <p>
        Where the second copy goes matters as much as having one. Two copies of one app never share a computer. Beyond that, the scheduler prefers a computer
        that is usually online, has plenty of room, belongs to somebody else and sits on another network, because two laptops in one flat tend to go offline
        together. That part is a preference and not a rule. In a small community there may be only one flat.
      </p>
    </>
  )],
  ["close", "Close the laptop", (
    <>
      <p>Here is the whole move. Close the laptop, and watch the last row of dots: each one is a visitor's request. Then try it without a standby.</p>
      <CloseTheLaptop />
    </>
  )],
  ["sure", "The hard part is being sure", (
    <>
      <p>
        Moving an app is easy. Knowing that you should is not. A laptop that closes doesn't say goodbye, it just stops. From the outside, that looks the same
        as a bad moment on the Wi-Fi. Act too early and every hiccup costs a move. Act too late and your visitors look at errors.
      </p>
      <p>
        Each computer keeps one request open to Meshly that asks: what should I run? The answer comes when something changes, or after a short while with
        nothing new, and then the computer asks again. The request carries its state up and its work down. And because it never stops coming, it is also the
        computer's sign of life. There is no separate heartbeat to build, or to get wrong.
      </p>
      <p>The tunnel is a second sign, on a connection of its own. So we look at both.</p>
      <TwoSigns />
      <p>
        None of this is needed when an owner presses Pause, or stops Meshly properly. Then the computer says goodbye, and its apps move at once.
      </p>
    </>
  )],
  ["handover", "The handover", (
    <>
      <p>
        Once a computer counts as gone, so do the copies on it, and the scheduler runs straight away. It makes one small change at a time. First, the standby
        becomes the primary. That is a change to a row in a database, not a deployment. The computer that holds it hears about it immediately, because the
        request it keeps open is answered. It opens the tunnel under the same name as before, so the address stays the same and no DNS record has to change.
      </p>
      <p>
        Then the scheduler looks again. This app should have one primary and one standby, and now it has no standby, so a new one is placed on a third
        computer. The order matters: visitors first, then the safety net.
      </p>
      <p>
        There is no special program for failures here. There is a statement of what should be running, and a loop that closes the gap. A laptop that vanished,
        an owner who wants the memory back and a copy that keeps failing its health check all end in the same few lines of code. Code that runs every day is
        code we trust on a bad day.
      </p>
    </>
  )],
  ["wakes", "When the old laptop wakes up", (
    <>
      <p>
        The first laptop doesn't know that it was replaced. It wakes with the app still in memory and believes it is the primary. Two rules keep it from doing
        harm.
      </p>
      <p>
        The first is its own. A computer that hasn't heard from Meshly for a while closes its tunnels, and keeps them closed until Meshly has confirmed its
        work. The second is the answer it then gets. The list of what it should run is always the whole list, never "add this" or "drop that". The app isn't on
        it any more, so the old copy is removed. A computer that missed an hour of changes needs one answer to be right again.
      </p>
    </>
  )],
  ["price", "What you pay for it", (
    <>
      <p>
        A warm copy takes memory on someone's computer and serves nobody. That is the price, and not every app is worth it. So you choose, for each app, when
        you deploy it.
      </p>
      <ThreeWays />
      <p>
        A standby costs less than a copy that serves, and it is what a new deployment gets unless you pick something else. Active closes the gap almost
        completely, but you pay for every copy, and your app has to cope with several copies at once: a login kept in the memory of one is unknown to the
        others.
      </p>
    </>
  )],
  ["cannot", "What a standby can't do", (
    <Bullets
      items={[
        <><b>It doesn't save the requests on their way.</b> Whoever was talking to the closed laptop gets an error, and so do new visitors until the handover is done. We are talking about seconds, but not about zero.</>,
        <><b>It doesn't copy your data.</b> It is a second copy of the program, not of what the first one wrote to its disk or kept in memory. Keep what matters in a database outside the app.</>,
        <><b>It needs a second computer with room.</b> Without one, your app runs on a single copy until there is one, and the dashboard says so.</>,
        <><b>It doesn't fix a bug.</b> If a certain request brings your app down, the standby has the same bug.</>,
      ]}
    />
  )],
  ["yours", "See it on your own app", (
    <>
      <p>
        Meshly writes down every failover: which computer the app left, where it went, and how long it took until visitors were answered again. You find them
        on the app's page, under Failovers.
      </p>
      <p>
        The code is open. The scheduler is in <a className="link" href={`${repo}meshly-control-plane`} target="_blank" rel="noreferrer">meshly-control-plane</a>,
        and the part that runs on each computer is in <a className="link" href={`${repo}meshly-agent`} target="_blank" rel="noreferrer">meshly-agent</a>.
      </p>
      <Button asChild size="lg" className="mt-7 min-h-11"><Link to="/deploy/new">Deploy an app</Link></Button>
    </>
  )],
];

export default function RedundantCompute() {
  return <Article parts={parts} />;
}
