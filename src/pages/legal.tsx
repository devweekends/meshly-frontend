import { ReactNode, useEffect } from "react";
import { Link, NavLink } from "react-router-dom";
import { Backdrop } from "../components/dither-field";
import { Wordmark } from "../components/logo";
import { supportEmail } from "../lib/support";
import { cn } from "../lib/utils";

// The privacy policy and the terms: public pages, in plain words, that say
// what the platform really does. Google links to them from its sign-in screen
// and needs them to show Meshly's name there. Keep them true when the
// platform changes (what is collected, how long it is kept, who sees it, what
// credits cost). They cover meshlycloud.com only.

const updated = "1 January 2027";
const contact = supportEmail;

type Section = [id: string, title: string, body: ReactNode];

function LegalLayout({ title, intro, short, sections }: { title: string; intro: ReactNode; short: ReactNode[]; sections: Section[] }) {
  useEffect(() => {
    // A link to one part (#credits) goes there; anything else starts at the top.
    const at = document.getElementById(window.location.hash.slice(1));
    if (at) {
      at.scrollIntoView();
      // The fonts can arrive after that and move the text: go there again,
      // unless the reader has scrolled meanwhile.
      const y = window.scrollY;
      document.fonts?.ready.then(() => requestAnimationFrame(() => at.isConnected && window.scrollY === y && at.scrollIntoView()));
    } else window.scrollTo(0, 0);
  }, [title]);
  return (
    <div className="relative isolate min-h-full bg-bg">
      <Backdrop />
      <header className="mx-auto flex h-16 w-full max-w-[1080px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex min-h-11 items-center rounded-md" aria-label="Meshly home">
          <Wordmark className="h-6" />
        </Link>
        <nav aria-label="Legal pages" className="flex gap-1 text-sm">
          {([["/privacy", "Privacy"], ["/terms", "Terms"]] as const).map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) => cn("inline-flex min-h-11 items-center rounded-full px-4 hover:text-fg", isActive ? "font-medium text-fg" : "text-fg-2")}>
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <div className="mx-auto grid w-full max-w-[1080px] gap-12 px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_220px]">
        <main data-quiet className="w-full max-w-[72ch]">
          <h1 className="font-display text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-fg-2">Last updated {updated}</p>
          <div className="mt-6 text-base leading-relaxed text-fg-2">{intro}</div>
          <div className="mt-8 rounded-xl border border-border bg-surface p-5 sm:p-6">
            <h2 className="text-md font-semibold text-fg">In short</h2>
            <div className="mt-3 text-base leading-relaxed text-fg-2"><List items={short} /></div>
          </div>
          <div className="mt-10 flex flex-col gap-10">
            {sections.map(([id, name, body]) => (
              <section key={id} id={id} className="flex scroll-mt-8 flex-col gap-3">
                <h2 className="text-lg font-semibold tracking-[-0.01em] text-fg">{name}</h2>
                <div className="flex flex-col gap-3 text-base leading-relaxed text-fg-2">{body}</div>
              </section>
            ))}
          </div>
          <footer className="mt-14 flex flex-wrap gap-x-6 border-t border-border pt-4 text-sm text-fg-2">
            <Link to="/privacy" className="inline-flex min-h-11 items-center hover:text-fg">Privacy policy</Link>
            <Link to="/terms" className="inline-flex min-h-11 items-center hover:text-fg">Terms and conditions</Link>
            <a href={`mailto:${contact}`} className="inline-flex min-h-11 items-center hover:text-fg">{contact}</a>
          </footer>
        </main>
        <nav aria-label="On this page" className="hidden lg:block">
          <div data-quiet className="sticky top-8 flex flex-col text-sm">
            <p className="pb-2 font-medium text-fg">On this page</p>
            {sections.map(([id, name]) => (
              <a key={id} href={`#${id}`} className="rounded-md py-1.5 text-fg-2 hover:text-fg">{name}</a>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-fg-4">
      {items.map((item, i) => <li key={i}>{item}</li>)}
    </ul>
  );
}

const B = ({ children }: { children: ReactNode }) => <span className="font-medium text-fg">{children}</span>;
const Mail = () => <a href={`mailto:${contact}`} className="link font-medium">{contact}</a>;

const privacy: Section[] = [
  ["collect", "What we collect", (
    <List
      items={[
        <><B>Your account:</B> your name, email address, whether you mainly deploy or share machines, and which cloud you belong to (the community cloud, or an organization and your role in it).</>,
        <><B>Your password,</B> if you set one: only a salted one-way hash of it. When you choose it, we ask Have I Been Pwned whether it has leaked before. We send the first five characters of a hash, never the password.</>,
        <><B>Signing in with Google or GitHub:</B> your name, your email address and that service's ID for you; for GitHub, also your username. Google also offers us your profile picture; we don't keep it.</>,
        <><B>Connecting GitHub:</B> the access token GitHub gives us, stored encrypted. We use it to list the repositories you allow and to read the ones you deploy. You can disconnect on the import page, and revoke Meshly's access on GitHub at any time.</>,
        <><B>Apps and jobs:</B> the image or repository, their settings and variables, their secrets (stored encrypted), the logs they write, and how much CPU and memory they use.</>,
        <><B>Virtual servers (VPSs):</B> the same, and the server's disk, the encrypted copies and snapshots we keep so it can be restored on another machine, the addresses it has had, and the SSH public keys you add.</>,
        <><B>Sandboxes:</B> their template or image, settings and labels, the API keys you store for them (encrypted), the volumes you make with their encrypted copies, and the websites a sandbox was stopped from reaching. The commands and files you send pass through our servers.</>,
        <><B>Labs:</B> when a learning platform such as Edorax starts a lab for you, it sends us its own ID for you, not your name or email. We keep that ID, which lab it was and when it ran. The platform's own privacy policy covers the rest.</>,
        <><B>Machines you share:</B> the machine's name, operating system and hardware, its version of Meshly, how much of it you share, its public IP address, when it is online, and how busy it is. We don't read your files.</>,
        <><B>Usage and credits:</B> what ran on which machine and for how long, and the credits earned and spent.</>,
        <><B>Payments:</B> when you buy credits, the amount, the payment's reference, the transfer ID you give us and your receipt. You pay from your own bank or wallet, and we never ask for card numbers.</>,
        <><B>Use case requests:</B> the email address and the text you send with the form on our front page.</>,
        <><B>Requests to our site:</B> our servers and Cloudflare see your IP address and your browser's details on each request. We use them to keep the service secure and working.</>,
        <><B>Sign-ins and account changes:</B> when you sign up, sign in, fail to sign in, confirm your email, change or reset your password, connect or disconnect Google or GitHub, or your role changes, we record when, your IP address and your browser or app. The same goes for changing your email. For each device you are signed in on we keep its browser or app, its IP address and when it was last used: you see them on the Account page. Only the team that runs Meshly sees this record; we use it to protect accounts and to look into abuse.</>,
        <><B>How you use the site:</B> the pages you open, where you came from, roughly where you are (from your IP address), your browser and device, and how long you stay, through Google Analytics and PostHog. PostHog also records sessions: what the page showed, and your clicks, scrolls and mouse movements, so we can see where people get stuck. It never records what you type in a field. While you are signed in, and on every page of the dashboard, it also blanks out all the text on the page, so a recording shows the layout and your clicks but not your apps, servers, keys or settings. Page addresses are sent without the part after a <code>?</code> or <code>#</code>, where codes and tokens can be, except the <code>utm_</code> tags that say which post or link a visit came from.</>,
        <><B>The bot check:</B> on the sign-up, password reset and use case forms, Cloudflare Turnstile checks that a person, not a script, is using the page. It looks at your browser and how it behaves, and usually needs no click. It doesn't track you across sites.</>,
        <><B>In your browser:</B> a cookie that keeps you signed in (for up to 30 days), two cookies that last 10 minutes while you sign in with Google or GitHub, and a few settings, such as your theme and the cloud you picked. Google Analytics and PostHog set their own cookies, which tell your visits apart. We use no advertising cookies.</>,
      ]}
    />
  )],
  ["why", "Why we use it", (
    <>
      <List
        items={[
          "To run the service: sign you in, run what you deploy, show its logs and figures, move it when a machine goes offline, and keep track of credits and payments.",
          "To keep the service safe: spot abuse, keep bots from making accounts, and find and fix problems.",
          "To make it better: see which pages people use and where they get stuck.",
          "To write to you: links to confirm your email, password resets, changes to your account, low credits, receipts, answers to your requests, and important changes to Meshly.",
        ]}
      />
      <p>We don't sell your data, we don't show ads, we don't use it for advertising, and we send no marketing emails.</p>
    </>
  )],
  ["who", "Who else can see it", (
    <>
      <p>
        <B>The owner of the machine it runs on.</B> In the community cloud, your app, VPS or sandbox runs on a computer that another member shares.
        That person controls their computer and could, with enough effort, see its files, memory and network traffic, and the variables and secrets it
        receives. Don't put anything on the community cloud that you couldn't let a stranger see. An organization can run such apps and VPSs on its own
        servers.
      </p>
      <p>
        <B>API keys you give a host</B> are handled in two ways. An app gets a stand-in key, and the real one stays on our servers. For a sandbox, the
        machine it runs on adds the real key, so that machine's owner could read it. Sandboxes run only on machines our team has approved.
      </p>
      <List
        items={[
          <><B>Your organization's admins,</B> if you belong to one: they see its members, apps, servers and usage.</>,
          <><B>The team that runs Meshly,</B> who can see what is on the platform in order to run it.</>,
          <><B>Visitors to your apps and links,</B> who see whatever you show them. Your app can see its visitors' IP addresses.</>,
          <><B>Websites your app talks to,</B> which see the IP address of the machine it runs on, or of our gateway.</>,
          <><B>Authorities,</B> if the law requires us to share something.</>,
        ]}
      />
      <p>We also rely on these services, and each sees only what its job needs:</p>
      <List
        items={[
          <><B>Amazon Web Services:</B> our main servers, and the encrypted copies of VPS disks and sandbox volumes.</>,
          <><B>Cloudflare:</B> our domain, the traffic to it, email sent to our support address, and the bot check.</>,
          <><B>Google Analytics:</B> the visits above. We don't link it to Google's advertising.</>,
          <><B>PostHog:</B> the visits and the session recordings above.</>,
          <><B>Resend:</B> the emails we send you.</>,
          <><B>Google and GitHub:</B> when you sign in with them, connect GitHub, or open our download page, which asks GitHub for the newest release.</>,
          <><B>Have I Been Pwned:</B> the leaked password check above.</>,
          <><B>Container registries</B> such as Docker Hub: to read the images you deploy.</>,
          <><B>Let's Encrypt:</B> certificates for custom domains, which are public.</>,
          <><B>The companies we rent gateway servers from:</B> network traffic of VPSs and sandboxes that use a gateway.</>,
        ]}
      />
    </>
  )],
  ["where", "Where it is kept", (
    <p>
      Our main servers are in Sydney, Australia. Machines in the community cloud can be in any country, so what you run there, and its data, can be
      too. An organization's apps and VPSs run on its own servers. Its sandboxes and labs do too when there is room, and otherwise on community
      machines.
    </p>
  )],
  ["how-long", "How long we keep it", (
    <List
      items={[
        "Your account, until you delete it, or until your organization's admin removes you from it. Deleting it removes your apps, jobs, VPSs, sandboxes, volumes and machines, and your name, email address and sign-in records.",
        "Our encrypted backups can still hold a deleted account until newer backups replace them. We open them only to restore the service.",
        "The searchable history of your apps' logs for 7 days, CPU and memory figures for 30 days, and the labs log for 14 days.",
        "What you deploy, until you delete it. Its secrets, disk copies and snapshots then go too. A record that it existed, with its name, settings and times, stays with your usage history.",
        "A paused sandbox's memory and files, for up to 7 days. A volume, until you delete it.",
        "Usage, credit and payment records, also after your account is gone. They then carry an ID in place of your name and email address.",
        "After you delete your account, a scrambled form of its email address that we can't turn back, so that one address gets the free credits once.",
        "Which VPS had which address, and when, so that we can look into abuse later.",
        "Use case requests, until we have dealt with them and delete them.",
        "Our web server's log of requests, with IP addresses, for about two weeks.",
        "Visits in Google Analytics and PostHog, as long as each keeps them (Google Analytics: 14 months at most; PostHog: as its plan keeps them). Session recordings in PostHog: 30 days at most.",
        "The record of sign-ins and account changes, with IP addresses, for 1 year.",
        "The sign-in cookies, for 10 minutes; the session cookie, for up to 30 days or until you log out.",
      ]}
    />
  )],
  ["choices", "Your choices", (
    <List
      items={[
        "Delete your apps, jobs, VPSs, sandboxes, volumes, keys and machines at any time in the dashboard.",
        "On the Account page: change your name and email, see how and where you are signed in, connect or disconnect Google and GitHub, download a copy of your data, and delete your account.",
        "Block Google Analytics and PostHog with your browser's tracking protection or a content blocker. The site works the same without them. The bot check must load for you to sign up or reset a password.",
        <>To object to how we use your data, or to delete a request you sent or an account you can't sign in to, write to <Mail />.</>,
      ]}
    />
  )],
  ["security", "Security", (
    <p>
      Passwords are stored only as salted hashes (PBKDF2). Secrets, GitHub tokens and disk copies are encrypted. The site is served over HTTPS only. No
      system is perfectly secure: if you find a problem, please tell us at <Mail />.
    </p>
  )],
  ["children", "Children", <p>Meshly accounts are not for anyone under 16.</p>],
  ["changes", "Changes", (
    <p>
      When this page changes, the date at the top changes too. If a change matters, we'll tell signed-in users on the dashboard or by email before it
      takes effect.
    </p>
  )],
  ["contact", "Contact", <p>Questions, requests or complaints: <Mail />.</p>],
];

export function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy policy"
      intro={
        <p>
          Meshly runs apps, servers, sandboxes and labs on computers that people share, and on organizations' own servers. This page says what we
          collect, why, who else can see it, how long we keep it, and what you can do about it. It covers meshlycloud.com. Meshly is open source, so
          someone else can run their own, and then their rules apply. Meshly is an early project run by a small team. If anything here is unclear, write
          to <Mail />.
        </p>
      }
      short={[
        <>On the community cloud, what you deploy runs on <B>another member's computer</B>, and that person could look inside it.</>,
        "We keep what we need to run your apps, count credits and keep accounts safe.",
        "We count visits and record sessions to improve the site, with what you type left out, and the dashboard's text blanked out.",
        "No ads, and we don't sell your data.",
        "You can download your data and delete your account yourself, on the Account page.",
      ]}
      sections={privacy}
    />
  );
}

const terms: Section[] = [
  ["service", "The service", (
    <>
      <p>
        Meshly runs apps, jobs, virtual servers (VPSs), sandboxes and labs on capacity that people share, and on organizations' own servers. It is an
        early project and it changes often: features may change or stop, and we can't promise that the service or your apps will always be up.
      </p>
      <p>
        These terms cover meshlycloud.com. Meshly's code is open source under the MIT licence, which covers the code itself. If someone else runs their
        own Meshly, their terms apply there.
      </p>
    </>
  )],
  ["account", "Your account", (
    <List
      items={[
        "You must be at least 16.",
        "Give your real name and an email address you use.",
        "Keep your password, API keys and your Google or GitHub account safe. You are responsible for what happens under your account.",
      ]}
    />
  )],
  ["organizations", "Organizations", (
    <List
      items={[
        "An organization's admins decide who belongs to it and what they can do.",
        "An admin can remove you. Your account is then deleted, your apps stop, and servers you added leave the organization.",
        "An organization is responsible for its own servers and for what its members do on Meshly.",
        "Its sandboxes and labs can run on community machines when its own servers have no room.",
      ]}
    />
  )],
  ["not-allowed", "What you may not do", (
    <>
      <p>Don't use Meshly to:</p>
      <List
        items={[
          "break the law or anyone's rights;",
          "send spam, spread malware, phish, or attack or scan other systems;",
          "mine cryptocurrency;",
          "look into or interfere with other people's apps, data or machines;",
          "get around limits, credits or billing, for example with several accounts;",
          "overload the platform or other people's machines on purpose.",
        ]}
      />
      <p>We may stop apps or suspend accounts that do.</p>
    </>
  )],
  ["agents", "AI agents and API keys", (
    <List
      items={[
        "What a program or an AI agent does with your API key counts as done by you, including the credits it spends.",
        "Keep your keys private. If one leaks, revoke it in the dashboard.",
        "You choose which websites a sandbox may reach. Follow those websites' rules, and the rules of the AI services you use.",
      ]}
    />
  )],
  ["sharing", "Sharing a machine", (
    <List
      items={[
        "Share only a machine you own, or one you have permission to share.",
        "Meshly runs other people's apps on it, using the CPU, memory, disk and network you share. If you share with labs, learners' lab machines run on it. Your own use of the machine comes first.",
        "What runs on your machine uses your internet connection, so websites can see your IP address. Check that your internet provider allows this.",
        "The Meshly app installs what it needs to run (a small Linux system, for example) and updates itself.",
        "Don't look into or interfere with what runs on your machine.",
        "You earn credits for it, not money.",
        "You can stop sharing at any time. What runs on your machine then moves to other machines where it can.",
      ]}
    />
  )],
  ["credits", "Credits", (
    <>
      <p>
        You earn credits while your machines run other people's apps, and spend them while yours run. A new account starts with some, once its email address is confirmed. The dashboard shows
        what things cost before you start them, and we may change prices and how credits are earned.
      </p>
      <List
        items={[
          "Keeping a VPS's disk, its snapshots or a public address costs credits too, also while the VPS is off.",
          "At zero credits, nothing new starts and sandboxes end. Apps pause and VPSs power off about an hour later. They start again by themselves once you have credits.",
          "Your balance can go a little below zero, for what ran or was kept in the meantime.",
          "Credits aren't money. You can't sell them, or turn earned credits into cash.",
        ]}
      />
    </>
  )],
  ["buying", "Buying credits and refunds", (
    <List
      items={[
        "Where credits are on sale, the Credits page shows the price and the ways to pay, such as a bank transfer or a wallet.",
        "Write the payment's reference on your transfer. A person on our team checks that the money arrived and then adds your credits, so it can take a while.",
        "A payment we haven't received expires after 14 days. If your money arrives later, write to us and we'll sort it out.",
        <>If a payment went wrong, or you want your money back for credits you haven't used, write to <Mail />. We look at each case. Money goes back the way it came, and its credits leave your balance.</>,
      ]}
    />
  )],
  ["content", "Your content", (
    <p>
      Your code, images and data stay yours. You allow us, and the machines that run them, to store, copy and run them only to provide the service to
      you. You must have the right to deploy what you deploy, and you are responsible for what your apps do.
    </p>
  )],
  ["backups", "Your data and backups", (
    <List
      items={[
        "Apps can restart on another machine at any time. Files an app writes to its own disk can be lost then, so keep them in a database or storage of your own.",
        "We copy VPS disks and sandbox volumes about once a minute, where the machine can. If a machine dies, the newest changes can be lost.",
        "A sandbox's files go when it ends, unless they are on a volume.",
        "These copies are for moving to another machine. Keep your own backups of anything that matters.",
      ]}
    />
  )],
  ["ending", "Ending", (
    <p>
      You can stop using Meshly at any time and delete your account on the Account page (see the <Link to="/privacy#choices" className="link">privacy policy</Link>). We
      may suspend or close accounts that break these terms or put other people at risk, and we'll tell you why where we can.
    </p>
  )],
  ["guarantees", "No guarantees", (
    <p>
      Meshly is provided as it is. Apps may stop, move to another machine or lose data, especially on shared laptops that go offline. Other members own
      the machines in the community cloud, and we can't promise what they do.
    </p>
  )],
  ["liability", "Our liability", (
    <p>
      As far as the law allows, we are not liable for indirect losses, or for lost data, profits or business, that come from using Meshly or from not
      being able to use it. Nothing here takes away rights that the law gives you and that can't be given up.
    </p>
  )],
  ["changes", "Changes to these terms", (
    <p>
      When these terms change, the date at the top changes too. If a change matters, we'll tell signed-in users on the dashboard or by email before it
      takes effect. Using Meshly after that means you accept the new terms.
    </p>
  )],
  ["contact", "Contact", <p>Questions about these terms: <Mail />.</p>],
];

export function TermsPage() {
  return (
    <LegalLayout
      title="Terms and conditions"
      intro={
        <p>
          These terms are the agreement between you and Meshly when you use meshlycloud.com. Please read them with the{" "}
          <Link to="/privacy" className="link font-medium">privacy policy</Link>. By creating an account or using Meshly, you accept them.
        </p>
      }
      short={[
        "You are responsible for what you run, and for what your AI agents run.",
        "Share only machines you are allowed to share, and don't look into other people's apps.",
        "Credits aren't money. At zero, your apps pause until you have credits again.",
        "Meshly is an early project. Keep your own backups.",
      ]}
      sections={terms}
    />
  );
}
