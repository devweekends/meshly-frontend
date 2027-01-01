import { Link } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Article, Bullets, type Part } from "./parts";
import { OwnNetwork, Swap, TurnAround } from "./public-address-figures";

// Post: how visitors reach an app behind a home router, and how one owner's
// servers reach each other. What it says is what the agent does (meshly-agent,
// internal/agent/tunnel.go and vpsnet.go).

const Out = ({ to, children }: { to: string; children: string }) => <a className="link" href={to} target="_blank" rel="noreferrer">{children}</a>;

// The private network. It stands by itself: without this entry in parts, the
// rest of the post still reads from start to end.
const network: Part = ["network", "A private network for your own servers", (
  <>
    <p>
      Some things should have no public address at all. On Meshly you can also run VPSs, small servers of your own that keep their disk. Say your website runs
      on one and its database on another, on two computers in two homes. The website has to reach the database. Nobody else should.
    </p>
    <p>
      The same idea works here, one level deeper. Each VPS on the private network has a <Out to="https://www.wireguard.com/">WireGuard</Out> tunnel that its
      computer opens outwards, to a gateway run by Meshly. The gateway joins the tunnels of one owner into one network. There, every VPS has a private address,
      and they can talk on any port, databases included.
    </p>
    <OwnNetwork />
    <p>
      The address belongs to the VPS and not to the computer. When a VPS moves, the new computer opens a new tunnel with a new key, and the gateway forgets the
      old one. So the address always leads to the copy that counts.
    </p>
    <p>
      Why a gateway in the middle, and not a direct line between every two servers? A direct line is shorter, and there are good tools for it. But two
      computers behind two home routers often can't find a way to each other, and then you need something in the middle anyway. We chose the way that works behind any ordinary home router. It costs a detour, and the gateway has to be there.
    </p>
    <p>
      This part is built, and its code is open with the rest. It needs a gateway to be running. Whether your VPS can use it today is shown on its page, under
      Networking. Apps are not on this network: if one app needs another, it uses the public address.
    </p>
  </>
)];

const parts: Part[] = [
  ["home", "A laptop has no address", (
    <>
      <p>
        You deploy a website on Meshly, and it lands on a laptop in somebody's living room. A minute later, a visitor on the other side of the world opens its
        address and sees the page. Between the two there is a home router, and its job is to prevent exactly this.
      </p>
      <p>
        A router gives every device at home an address that only works at home, and lets them share one public address. Often not even that one belongs to the
        home: many internet providers put a whole neighbourhood behind a single address. The old answer is to open a port on the router by hand. We can't ask
        that of people who do us a favour by sharing their computer, and we wouldn't want to. An open port is open to everybody.
      </p>
    </>
  )],
  ["around", "Turn the call around", (
    <>
      <p>
        But routers let calls out. Every website you open works that way: your computer calls, the router remembers, and the answer may come in. So we don't
        call the laptop. The laptop calls us.
      </p>
      <TurnAround />
      <p>
        For the meeting point in the middle we use <Out to="https://github.com/andydunstall/piko">Piko</Out>, an open source proxy made for this. Meshly's agent
        opens a WebSocket to it, which is an ordinary web connection that stays open, and registers the app under its name. Requests for that name then come
        down the connection, one after another or many at once. The agent hands each to the app, and sends the answer back.
      </p>
      <p>
        Every app that serves has a tunnel of its own, so apps on one computer come and go without touching each other. It also gives us a very cheap switch. A
        copy with a tunnel has visitors, and a copy without one has none. Our <Link className="link" to="/blog/redundant-compute">post about warm
        standbys</Link> is about what you can do with that.
      </p>
    </>
  )],
  ["last", "Open it last, close it first", (
    <p>
      A tunnel says one thing: send me visitors. So it is the last step of a start. The agent waits until the app answers on its port or, if the app has a
      health check, until that passes, and only then opens the tunnel. A visitor never meets an app that is still waking up. When an app leaves a computer, the
      order is turned around: first the tunnel closes, then the app stops.
    </p>
  )],
  ["swap", "Change a tunnel while people use it", (
    <>
      <p>
        A computer gets the right to serve an app for a short time only, and has to renew it. We want that: a computer that leaves loses the right by itself. But a
        tunnel shows its right only once, when it opens. So to renew it, the tunnel has to be replaced, on a live website, again and again.
      </p>
      <p>
        Close the old one and open a new one, and whoever comes in between gets an error. It would be a short gap, but it would come back all day. So we do it
        in the other order:
      </p>
      <Swap />
      <p>
        For a moment the app has two tunnels, and requests go to either. That is fine, because both end at the same app. This pattern is called make before
        break, and it is useful far beyond tunnels: whenever something must be replaced while in use, ask if the new one can be there first.
      </p>
    </>
  )],
  ["cost", "What it costs", (
    <Bullets
      items={[
        <><b>A detour.</b> Every request goes through Meshly on its way to the computer, and every answer on its way back. If the visitor sits next to the laptop, that is a long way round.</>,
        <><b>Web traffic only.</b> The public address speaks HTTP. A website or an API works. A database or a mail server can't be reached this way.</>,
        <><b>A home's upload speed.</b> Home lines are usually built to download. A page with a few images is no problem, a site full of videos is.</>,
        <><b>A meeting point that we have to run.</b> The computers can come and go. The place where visitors and tunnels meet has to stay.</>,
      ]}
    />
  )],
  network,
  ["same", "One rule behind it", (
    <>
      <p>
        A shared computer never waits for a call from outside. Its work, its visitors and its terminals all arrive over connections that it opened itself. That
        one rule keeps the owner's router as it is, needs no settings, and goes on working when the laptop moves from home to a café and back.
      </p>
      <p>
        The agent's side of all this is in <Out to="https://github.com/devweekends/meshly-agent">meshly-agent</Out>. To see it from a visitor's side, deploy
        something small and open its address. The guide to <Link className="link" to="/guides/deploy-an-app">your first app</Link> takes you there.
      </p>
      <Button asChild size="lg" className="mt-7 min-h-11"><Link to="/deploy/new">Deploy an app</Link></Button>
    </>
  )],
];

export default function PublicAddress() {
  return <Article parts={parts} />;
}
