import { ReactNode, useEffect } from "react";
import { Link } from "react-router-dom";
import { Backdrop } from "../components/dither-field";
import { Wordmark } from "../components/logo";

// The privacy policy and the terms: public pages, in plain words, that say
// what the platform really does. Google links to them from its sign-in screen
// and needs them to show Meshly's name there. Keep them true when the
// platform changes (what is collected, how long it is kept, who sees it).

const updated = "27 December 2026";
const contact = "support@meshlycloud.com";

function LegalLayout({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · Meshly`;
    window.scrollTo(0, 0);
    return () => {
      document.title = "Meshly";
    };
  }, [title]);
  return (
    <div className="relative isolate min-h-full bg-bg">
      <Backdrop />
      <header className="flex h-16 items-center px-6">
        <Link to="/" className="flex items-center rounded-md" aria-label="Meshly home">
          <Wordmark className="h-6" />
        </Link>
      </header>
      <main data-quiet className="mx-auto w-full max-w-[72ch] px-4 pb-20 pt-6 sm:pt-10">
        <h1 className="font-display text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-fg-3">Last updated {updated}</p>
        <div className="mt-6 text-base leading-relaxed text-fg-2">{intro}</div>
        <div className="mt-10 flex flex-col gap-10">{children}</div>
        <footer className="mt-14 flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-6 text-sm text-fg-3">
          <Link to="/privacy" className="hover:text-fg">Privacy policy</Link>
          <Link to="/terms" className="hover:text-fg">Terms of service</Link>
          <a href={`mailto:${contact}`} className="hover:text-fg">{contact}</a>
        </footer>
      </main>
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold tracking-[-0.01em] text-fg">{title}</h2>
      <div className="flex flex-col gap-3 text-base leading-relaxed text-fg-2">{children}</div>
    </section>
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

export function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy policy"
      intro={
        <p>
          Meshly (meshlycloud.com) runs people's apps on computers that other people share, and on organizations' own servers. This page says what we
          collect, why, who else can see it, and what you can do about it. Meshly is an early project run by a small team. If anything here is unclear,
          write to <Mail />.
        </p>
      }
    >
      <Part title="What we collect">
        <List
          items={[
            <><B>Your account:</B> your name, email address, whether you mainly deploy or share machines, and which cloud you belong to (the community cloud, or an organization and your role in it). If you set a password, we keep only a salted one-way hash of it, never the password itself.</>,
            <><B>Signing in with Google or GitHub:</B> your name, your email address and that service's ID for you; for GitHub, also your username. Google also offers us your profile picture; we don't keep it.</>,
            <><B>Connecting GitHub:</B> the access token GitHub gives us, stored encrypted. We use it to list the repositories you allow and to read the ones you deploy. You can disconnect on the import page, and revoke Meshly's access on GitHub at any time.</>,
            <><B>What you deploy:</B> your apps, jobs and virtual servers (VPSs): the image or repository, their settings and variables, and their secrets (stored encrypted); the logs your apps write; and how much CPU and memory they use. For a VPS, also its disk, the encrypted copies we keep so it can be restored on another machine, and the SSH public keys you add.</>,
            <><B>Machines you share:</B> the machine's name, operating system and hardware, how much of it you share, its public IP address, when it is online, and how busy it is.</>,
            <><B>Usage and credits:</B> which app ran on which machine and for how long, and the credits earned and spent.</>,
            <><B>Requests to our site:</B> our servers and Cloudflare see your IP address and your browser's details on each request. We use them to keep the service secure and working.</>,
            <><B>Sign-ins and account changes:</B> when you sign up, sign in, fail to sign in, change or reset your password, connect or disconnect Google or GitHub, or your role changes, we record when, your IP address and your browser or app. Only the team that runs Meshly sees this record; we use it to protect accounts and to look into abuse.</>,
            <><B>In your browser:</B> a cookie that keeps you signed in (for up to 30 days), two cookies that last 10 minutes while you sign in with Google or GitHub, and a few settings kept in your browser (your theme and the cloud you picked). We use no advertising or analytics cookies and no tracking tools.</>,
          ]}
        />
      </Part>

      <Part title="Why we use it">
        <List
          items={[
            "To run the service: sign you in, run your apps, show their logs and metrics, move them when a machine goes offline, and keep track of credits.",
            "To keep the service safe: spot abuse, and find and fix problems.",
            "To contact you about your account or about important changes.",
          ]}
        />
        <p>We don't sell your data and we don't show ads.</p>
      </Part>

      <Part title="Who else can see it">
        <p>
          <B>The owner of the machine your app runs on.</B> In the community cloud, your app runs on a computer that another member shares. That person
          controls their computer and could, with enough effort, see your app's files, memory and network traffic, and the variables and secrets your app
          receives. API keys that you give a host stay on our servers, and your app gets a stand-in key instead. Don't put anything on the community cloud
          that you couldn't let a stranger see; use an organization's own servers for that.
        </p>
        <List
          items={[
            <><B>Your organization's admins,</B> if you belong to one: they see its members, apps, servers and usage.</>,
            <><B>The team that runs Meshly,</B> who can see everything on the platform in order to run it.</>,
            <><B>The services we rely on:</B> Amazon Web Services (our servers, in Sydney, Australia, and the encrypted copies of VPS disks), Cloudflare (our domain and the traffic to it), Google and GitHub (when you sign in with them or connect GitHub), container registries such as Docker Hub (to read the images you deploy), and Let's Encrypt (certificates for custom domains).</>,
            <><B>Visitors to your apps,</B> who see whatever your apps show them.</>,
            <><B>Authorities,</B> if the law requires us to share something.</>,
          ]}
        />
      </Part>

      <Part title="How long we keep it">
        <List
          items={[
            "Your account, until you ask us to delete it.",
            "The searchable history of your apps' logs for 7 days, and CPU and memory figures for 30 days.",
            "Your apps, jobs and machines, until you remove them. Usage and credit records, while your account exists.",
            "The encrypted copies of a VPS's disk, while the VPS exists.",
            "The sign-in cookies, for 10 minutes; the session cookie, for up to 30 days or until you log out.",
            "The record of sign-ins and account changes, with IP addresses, for 1 year.",
          ]}
        />
      </Part>

      <Part title="Your choices">
        <List
          items={[
            "Remove your apps, jobs, VPSs and machines at any time in the dashboard.",
            "See how you sign in, and connect or disconnect Google and GitHub, on the Account page.",
            <>To get a copy of your data, correct it, or delete your account, write to <Mail />. There's no button for this yet.</>,
          ]}
        />
      </Part>

      <Part title="Security">
        <p>
          Passwords are stored only as salted hashes (PBKDF2). Secrets and GitHub tokens are encrypted. The site is served over HTTPS only. No system is
          perfectly secure: if you find a problem, please tell us at <Mail />.
        </p>
      </Part>

      <Part title="Children">
        <p>Meshly is not for anyone under 16.</p>
      </Part>

      <Part title="Changes">
        <p>
          When this page changes, the date at the top changes too. If a change matters, we'll tell signed-in users on the dashboard or by email before it
          takes effect.
        </p>
      </Part>

      <Part title="Contact">
        <p>Questions, requests or complaints: <Mail />.</p>
      </Part>
    </LegalLayout>
  );
}

export function TermsPage() {
  return (
    <LegalLayout
      title="Terms of service"
      intro={
        <p>
          These terms are the agreement between you and Meshly (meshlycloud.com) when you use the service. Please read them with the{" "}
          <Link to="/privacy" className="link font-medium">privacy policy</Link>. By creating an account or using Meshly, you accept them.
        </p>
      }
    >
      <Part title="The service">
        <p>
          Meshly runs apps, jobs and virtual servers on capacity that people share, and on organizations' own servers. It is an early project and it
          changes often: features may change or stop, and we can't promise that the service or your apps will always be up.
        </p>
      </Part>

      <Part title="Your account">
        <List
          items={[
            "You must be at least 16.",
            "Give your real name and an email address you use.",
            "Keep your password and your Google or GitHub account safe. You are responsible for what happens under your account.",
            "In an organization, its admins decide who belongs to it and what they can do.",
          ]}
        />
      </Part>

      <Part title="What you may not do">
        <p>Don't use Meshly to:</p>
        <List
          items={[
            "break the law or anyone's rights;",
            "send spam, spread malware, phish, or attack or scan other systems;",
            "mine cryptocurrency;",
            "look into or interfere with other people's apps, data or machines, or get around limits, credits or billing;",
            "overload the platform or other people's machines on purpose.",
          ]}
        />
        <p>We may stop apps or suspend accounts that do.</p>
      </Part>

      <Part title="Sharing a machine">
        <List
          items={[
            "Share only a machine you own, or one you have permission to share.",
            "Meshly runs other people's apps in containers on it, using the CPU, memory, disk and network you share. Your own use of the machine comes first.",
            "Don't look into or interfere with the apps that run on your machine.",
            "You can stop sharing at any time. The apps on your machine then move to other machines.",
          ]}
        />
      </Part>

      <Part title="Credits">
        <p>
          Credits keep sharing fair: you earn them while your machines run other people's apps and spend them when your apps run. They aren't money.
          They can't be bought, sold or exchanged for cash, and we may change how they are earned and spent.
        </p>
      </Part>

      <Part title="Your content">
        <p>
          Your code, images and data stay yours. You allow us to store, copy and run them only to provide the service to you. You must have the right to
          deploy what you deploy, and you are responsible for what your apps do.
        </p>
      </Part>

      <Part title="Ending">
        <p>
          You can stop using Meshly at any time and ask us to delete your account (see the privacy policy). We may suspend or close accounts that break
          these terms or put other people at risk, and we'll tell you why where we can.
        </p>
      </Part>

      <Part title="No guarantees">
        <p>
          Meshly is provided as it is. Apps may stop, move to another machine or lose data, especially on shared laptops that go offline. Keep your own
          backups of anything that matters.
        </p>
      </Part>

      <Part title="Our liability">
        <p>
          As far as the law allows, we are not liable for indirect losses, or for lost data, profits or business, that come from using Meshly or from
          not being able to use it.
        </p>
      </Part>

      <Part title="Changes to these terms">
        <p>
          When these terms change, the date at the top changes too. If a change matters, we'll tell signed-in users on the dashboard or by email before it
          takes effect. Using Meshly after that means you accept the new terms.
        </p>
      </Part>

      <Part title="Contact">
        <p>Questions about these terms: <Mail />.</p>
      </Part>
    </LegalLayout>
  );
}
