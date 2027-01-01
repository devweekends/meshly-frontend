import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Segmented } from "../components/ui/choice";
import { WELCOME } from "../lib/prices";
import { Article, Bullets, Help, Steps, type Part, type Step } from "./parts";

// Guide: deploy an app. It follows the dashboard's own pages (pages/deploy.tsx
// and pages/import.tsx): change it with them.

type From = "image" | "github";

const live: Step["else"] = [
  ["It stays at Find a machine", <p>No computer has room for this size right now. The app starts by itself as soon as one has. To start sooner, delete it and deploy a smaller size.</p>],
  ["It says the app listens on another port", <p>Visitors are sent to a port where nothing answers. Press the button with the right port, and the app moves to it.</p>],
  ["The address says 502 Bad Gateway", <p>Nothing answered at the app's port. Look at the notices on the app's page, and at its Logs. An app that listens only on 127.0.0.1 can't be reached: make it listen on 0.0.0.0.</p>],
];

const steps: Record<From, Step[]> = {
  image: [
    {
      title: "Open a new deployment",
      body: (
        <>
          <p>In the dashboard, open Deployments and press New deployment.</p>
          <Button asChild size="lg" className="mt-4 min-h-11"><Link to="/deploy/new">New deployment</Link></Button>
        </>
      ),
      see: <>a form in four parts: Basics, Size & reliability, Environment and Review.</>,
    },
    {
      title: "Name an image",
      body: (
        <p>
          Leave Container image picked. Type the image's name, or press Hello world to try one that we know works. Meshly looks at the image and fills in the
          port. Give the app a name: it becomes the app's address.
        </p>
      ),
      see: <>the port filled in, and your name in the address.</>,
      else: [
        ["It says this image can't run here", <p>The image must be public and built for x86 (amd64). One built on a Mac with an Apple chip often isn't: build it again for <code>linux/amd64</code>.</p>],
        ["It says nothing may answer on this port", <p>The image says that it listens on another one. Press the button with that port.</p>],
      ],
    },
    {
      title: "Pick a size and how reliable it should be",
      body: (
        <p>
          Start with a small size. Reliability says what happens when the computer that runs your app goes away. Standby is already picked: a second copy waits,
          warm, on another computer. <Link className="link" to="/blog/redundant-compute">This post</Link> shows all three choices at work.
        </p>
      ),
      see: <>a summary of what you chose.</>,
      else: [["It says it won't start yet", <p>No computer has room for this size right now. Pick a smaller one, or go on: the app waits, and starts by itself.</p>]],
    },
    {
      title: "Add variables, if it needs any",
      body: <p>Type a name and a value, or paste a whole .env file. Hello world needs none, so press Continue.</p>,
      see: <>the last part of the form, with everything you chose.</>,
    },
    {
      title: "Press Create deployment",
      body: <p>The app's page opens and shows how far it is: Find a machine, Start, Live. The start takes from a few seconds to a minute.</p>,
      see: <>"Your app is live", and a Visit button that opens its address.</>,
      else: live,
    },
  ],
  github: [
    {
      title: "Open the import page",
      body: (
        <>
          <p>In the dashboard, open Deployments and press Import repository.</p>
          <Button asChild size="lg" className="mt-4 min-h-11"><Link to="/deploy/import">Import a repository</Link></Button>
        </>
      ),
      see: <>"Import from GitHub", with a field for a repository.</>,
    },
    {
      title: "Choose the repository",
      body: <p>Paste the address of a public repository. Or press Connect GitHub and pick from your own, private ones too. You choose which ones Meshly can read, and it can only read them.</p>,
      see: <>the repository's address in the field.</>,
    },
    {
      title: "Press Find apps",
      body: <p>Meshly reads the files to see which apps are in there. Nothing is built or run yet. If a folder has a Dockerfile, that is used. If not, Meshly works out the language by itself.</p>,
      see: <>"One app found", or a list of several.</>,
      else: [["It says \"We didn't find an app here\"", <p>Check the branch first. If the app lies deep inside the repository, press Enter the details by hand and give its folder.</p>]],
    },
    {
      title: "Check what it found",
      body: <p>Give the project a name, and choose how reliable it should be. If an app reads variables that have no value yet, they are listed here. You can add them now, or later in the app's Settings.</p>,
      see: <>the apps, each with what it needs.</>,
    },
    {
      title: "Review and deploy",
      body: <p>Press Review and deploy. With several apps in the repository, one button deploys them all. First Meshly turns your code into an image, which usually takes one to three minutes. Then it finds a computer and starts the app.</p>,
      see: <>the steps Build, Find a machine, Start and Live, and then a Visit button that opens the app's address.</>,
      else: [
        ["The build failed", <p>Open Builds on the app's page. The last lines of the log say what went wrong.</p>],
        ["It builds, but nobody answers", <p>An app from source must listen on the port in <code>$PORT</code>, and on 0.0.0.0, not only on 127.0.0.1.</p>],
        ...live.slice(0, 1),
      ],
    },
  ],
};

const account = `An account. New community accounts start with ${WELCOME.toLocaleString("en-US")} free credits, so you can try this without paying.`;

const needs: Record<From, string[]> = {
  image: [account, "A public container image, built for x86 (amd64). We also have a few to try.", "An app that answers web requests (HTTP) on one port."],
  github: [account, "A repository on GitHub with an app in it.", "An app that answers web requests (HTTP) on the port in $PORT."],
};

export default function DeployAnApp() {
  const [params, setParams] = useSearchParams(), from: From = params.get("from") === "github" ? "github" : "image";
  const pick = (to: From) => setParams((p) => { p.set("from", to); return p; }, { replace: true, preventScrollReset: true });
  const parts: Part[] = [
    ["need", "What you need", <Bullets items={needs[from]} />],
    ["steps", "Put it online", <Steps steps={steps[from]} />],
    ["page", "Your app's page", (
      <Bullets
        items={[
          <><b>Overview</b> shows where each copy runs, and if it is well.</>,
          <><b>Logs</b> is what your app prints. Look here first when something is off.</>,
          <><b>Metrics</b> is how much it uses.</>,
          <><b>Failovers</b> lists every time your app left a computer, and how long it took until visitors were answered again.</>,
          <><b>Settings</b> changes its variables while it runs.</>,
          <><b>Redeploy</b> starts it again with the newest image, or builds the newest code.</>,
        ]}
      />
    )],
    ["know", "Good to know", (
      <Bullets
        items={[
          <><b>It runs on a computer someone shares.</b> Its owner could, with enough effort, see what is in your app, its variables and secrets too. Don't put anything there that a stranger must not see. The <Link className="link" to="/privacy#who">privacy policy</Link> says more, and an organization can use its own servers.</>,
          <><b>Its disk doesn't last.</b> When the app moves, it starts fresh from the image. Keep what matters in a database outside the app.</>,
          <><b>Its address carries web traffic.</b> A website or an API works. A database can't be reached this way.</>,
        ]}
      />
    )],
    ["close", "Take it down", (
      <>
        <p>When you are done, delete the app, so that it stops spending credits. Open its page, then Settings, then Delete this deployment. Every copy stops, and the name is free again.</p>
        <div className="mt-5 max-w-[68ch] overflow-hidden rounded-lg border border-border bg-surface shadow-xs">
          <Help what="What happens when the credits run out"><p>Nothing new starts, and a while later running apps pause. They start again by themselves once you have credits. You earn some by <Link className="link" to="/guides/share-a-laptop">sharing a computer</Link>.</p></Help>
        </div>
      </>
    )],
  ];
  return (
    <Article
      lead={<div className="mb-12"><Segmented large label="Deploy from" value={from} onChange={pick} options={[["image", "An image"], ["github", "GitHub"]]} /></div>}
      parts={parts}
    />
  );
}
