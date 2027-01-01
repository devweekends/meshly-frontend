import type { ComponentType, LazyExoticComponent } from "react";
import { load } from "../lib/load";
import { DeployCover, ServerCover, StopCover } from "./covers";
import { Hero as Wall } from "./edorax-labs-figures";
import { Hero as Towers } from "./kvm-and-pvm-figures";
import { Hero as World } from "./public-address-figures";
import { Hero } from "./redundant-compute-figures";
import { ShareCover } from "./share-a-laptop-figures";

// Every guide and every post, in the order they are listed. The index pages and
// the addresses come from here; the text of each one is loaded when it is opened.

export interface Entry {
  slug: string;
  title: string;
  line: string; // one or two sentences: under its title, and in the lists
  Cover: ComponentType<{ className?: string }>;
  Body: LazyExoticComponent<ComponentType>;
}
export interface PostEntry extends Entry { date: string; minutes: number }

export const guides: Entry[] = [
  {
    slug: "share-a-laptop",
    title: "Share a Windows laptop or a Mac",
    line: "From the download to the first app that runs on it. You choose how much to share, and you can pause whenever you like.",
    Cover: ShareCover,
    Body: load(() => import("./share-a-laptop")),
  },
  {
    slug: "share-a-server",
    title: "Share a Linux server",
    line: "One command, two questions and a click in your browser. It runs as a service, so it keeps sharing after a restart.",
    Cover: ServerCover,
    Body: load(() => import("./share-a-server")),
  },
  {
    slug: "deploy-an-app",
    title: "Deploy your first app",
    line: "From a container image or a GitHub repository to an address that anyone can open.",
    Cover: DeployCover,
    Body: load(() => import("./deploy-an-app")),
  },
  {
    slug: "pause-or-remove",
    title: "Pause, stop or remove Meshly",
    line: "Take a break, stop sharing for good, or take Meshly off your computer: on Windows, a Mac and a Linux server.",
    Cover: StopCover,
    Body: load(() => import("./pause-or-remove")),
  },
];

export const posts: PostEntry[] = [
  {
    slug: "redundant-compute",
    title: "What happens when the laptop running your app closes",
    line: "Every computer on Meshly belongs to someone who can close it at any moment. Here is how a second, warm copy keeps your app up, and what it can't do.",
    date: "1 January 2027",
    minutes: 5,
    Cover: Hero,
    Body: load(() => import("./redundant-compute")),
  },
  {
    slug: "kvm-and-pvm",
    title: "Real virtual machines on servers that don't offer them",
    line: "Our labs need virtual machines, and many rented servers can't run any. Here is how we pick between KVM and PVM, and what each of them costs.",
    date: "1 January 2027",
    minutes: 5,
    Cover: Towers,
    Body: load(() => import("./kvm-and-pvm")),
  },
  {
    slug: "edorax-labs",
    title: "A fresh Linux machine for everyone who presses Start",
    line: "Edorax teaches Linux, Docker and Kubernetes in real terminals. Here is what happens between its Start button and a machine on a computer that somebody shares.",
    date: "1 January 2027",
    minutes: 4,
    Cover: Wall,
    Body: load(() => import("./edorax-labs")),
  },
  {
    slug: "public-address",
    title: "How an app on a laptop gets a public address",
    line: "No open port and no router settings. The laptop calls out, and visitors come back down the same line. The same idea can join your own servers in a private network.",
    date: "1 January 2027",
    minutes: 5,
    Cover: World,
    Body: load(() => import("./public-address")),
  },
];
