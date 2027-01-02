// The address, title and summary of every guide and post, in the order they are
// listed. No imports here: the build reads this file too, for the pages that
// search engines get (src/seo.ts).

export interface Text {
  slug: string;
  title: string;
  line: string; // one or two sentences: under its title, in the lists and in search results
}
export interface PostText extends Text { date: string; minutes: number }

export const guideTexts = [
  {
    slug: "share-a-laptop",
    title: "Share a Windows laptop or a Mac",
    line: "From the download to the first app that runs on it. You choose how much to share, and you can pause whenever you like.",
  },
  {
    slug: "share-a-server",
    title: "Share a Linux server",
    line: "One command, two questions and a click in your browser. It runs as a service, so it keeps sharing after a restart.",
  },
  {
    slug: "deploy-an-app",
    title: "Deploy your first app",
    line: "From a container image or a GitHub repository to an address that anyone can open.",
  },
  {
    slug: "pause-or-remove",
    title: "Pause, stop or remove Meshly",
    line: "Take a break, stop sharing for good, or take Meshly off your computer: on Windows, a Mac and a Linux server.",
  },
] as const satisfies readonly Text[];

export const postTexts = [
  {
    slug: "redundant-compute",
    title: "What happens when the laptop running your app closes",
    line: "Every computer on Meshly belongs to someone who can close it at any moment. Here is how a second, warm copy keeps your app up, and what it can't do.",
    date: "1 January 2027",
    minutes: 5,
  },
  {
    slug: "kvm-and-pvm",
    title: "Real virtual machines on servers that don't offer them",
    line: "Our labs need virtual machines, and many rented servers can't run any. Here is how we pick between KVM and PVM, and what each of them costs.",
    date: "1 January 2027",
    minutes: 5,
  },
  {
    slug: "edorax-labs",
    title: "A fresh Linux machine for everyone who presses Start",
    line: "Edorax teaches Linux, Docker and Kubernetes in real terminals. Here is what happens between its Start button and a machine on a computer that somebody shares.",
    date: "1 January 2027",
    minutes: 4,
  },
  {
    slug: "public-address",
    title: "How an app on a laptop gets a public address",
    line: "No open port and no router settings. The laptop calls out, and visitors come back down the same line. The same idea can join your own servers in a private network.",
    date: "1 January 2027",
    minutes: 5,
  },
] as const satisfies readonly PostText[];
