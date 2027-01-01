import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";
import "./tour.css"; // after driver.js's own, which it restyles
import type { Me } from "../api";
import { inOrg, maintainsServers, runsOrg } from "../session";

// Driver.js puts titles and descriptions in the page as HTML. Keep them fixed
// text: never a name, or anything else a person typed.
interface Stop {
  at?: string; // the data-tour of what it points at; none = the middle of the page
  title: string;
  text: string;
}

// stops: what the tour shows, by kind of account. It points only at the shell,
// which is on every page, so it works wherever someone starts.
function stops(me: Me): Stop[] {
  const u = me.user;
  const org = inOrg(u);
  const deploy: Stop = {
    at: "nav-deploy",
    title: "Run your work",
    text: "Deployments are apps with a public URL. Jobs run once or on a schedule. A VPS is your own Linux machine, and a sandbox is a short-lived one for code you want kept apart.",
  };
  const provide: Stop = {
    at: "nav-provide",
    title: "Share a machine",
    text: "Add a laptop or a server with capacity to spare. It runs other people's apps and earns you credits.",
  };
  const middle: Stop[] = runsOrg(u)
    ? [
        { at: "nav-organization", title: "Run your organization", text: "Add servers first: your team's apps run on them. Then invite members, who bring servers, and consumers, who only deploy." },
        deploy,
      ]
    : maintainsServers(u)
      ? [{ at: "nav-organization", title: "Your servers", text: "Join your servers to your organization's pool here, and see how each one is doing." }, deploy]
      : org
        ? [deploy]
        : u.role === "provider"
          ? [provide, deploy]
          : [deploy, provide];
  return [
    { title: "Welcome to Meshly", text: "Take a short look around: where things are, and where to start." },
    // On a phone the pages are behind the menu button; on a wide screen that button isn't there.
    { at: "menu", title: "Find your way", text: org ? "Every page is in this menu: your apps, jobs, VPSs and sandboxes, and your organization's pages." : "Every page is in this menu: your apps, jobs, VPSs and sandboxes, the machines you share, and your credits." },
    ...middle,
    ...(org ? [] : [{ at: "credits", title: "Your credits", text: "What you run spends credits, and machines you share earn them. Your balance is always here." }]),
    { at: "search", title: "Jump anywhere", text: "Search for a page or an action from anywhere in the dashboard." },
    { at: "account", title: "Your account", text: "Settings, the theme and logging out. You can take this tour again from here." },
    { at: "add", title: "Start here", text: org ? `Add starts anything new: a deployment, a job or a VPS.${runsOrg(u) ? " They need a server to run on, so add that first." : ""}` : "Add starts anything new: a deployment, a job, a VPS or a machine to share." },
  ];
}

// onScreen finds the one of a stop's elements that shows now: the sidebar and
// the phone's top bar can both have it, and only one of them is visible.
const onScreen = (at: string) =>
  [...document.querySelectorAll(`[data-tour="${at}"]`)].find((el) => el.getClientRects().length > 0);

// runTour starts the tour and returns what stops it. onSeen runs when the
// person ends it (Done, Skip, the cross or Escape), not when the page does.
export function runTour(me: Me, onSeen: () => void): () => void {
  const steps: DriveStep[] = stops(me)
    .filter((s) => !s.at || onScreen(s.at)) // a folded group or a narrow window hides some
    .map((s, i) => ({
      element: s.at ? () => onScreen(s.at!)! : undefined,
      popover: {
        title: s.title,
        description: s.text,
        // Beside the sidebar, not over the pages it is about.
        ...(s.at?.startsWith("nav-") ? { side: "right" as const, align: "start" as const } : {}),
        ...(i === 0 ? { nextBtnText: "Show me around", showButtons: ["next", "close"] } : {}),
      },
    }));
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const d = driver({
    steps,
    animate: !calm,
    smoothScroll: false,
    popoverClass: "meshly-tour",
    overlayColor: "#101014",
    overlayOpacity: 0.55,
    overlayClickBehavior: "none", // a stray click shouldn't end a tour that shows itself once
    disableActiveInteraction: true,
    stagePadding: 6,
    stageRadius: 10,
    popoverOffset: 12,
    showProgress: true,
    progressText: "{{current}} of {{total}}",
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Done",
    closeBtnLabel: "Close the tour",
    onPopoverRender: (popover, { driver: dr }) => {
      if (!dr.isFirstStep()) return;
      const skip = document.createElement("button");
      skip.type = "button";
      skip.className = "driver-popover-footer-btn";
      skip.textContent = "Skip";
      skip.addEventListener("click", () => {
        onSeen();
        dr.destroy();
      });
      popover.footerButtons.prepend(skip);
    },
    onDestroyed: (_el, _step, { reason }) => {
      if (reason !== "api") onSeen(); // "api" is our own destroy()
    },
  });
  d.drive();
  return () => d.destroy();
}
