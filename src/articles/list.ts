import type { ComponentType, LazyExoticComponent } from "react";
import { load } from "../lib/load";
import { DeployCover, ServerCover, StopCover } from "./covers";
import { Hero as Wall } from "./edorax-labs-figures";
import { Hero as Towers } from "./kvm-and-pvm-figures";
import { Hero as World } from "./public-address-figures";
import { Hero } from "./redundant-compute-figures";
import { ShareCover } from "./share-a-laptop-figures";
import { guideTexts, postTexts, type PostText, type Text } from "./texts";

// Every guide and every post: its words (texts.ts), its cover and its text,
// which is loaded when it is opened. The index pages and the addresses come
// from here; the types make sure that each one has all of them.

interface Look { Cover: ComponentType<{ className?: string }>; Body: LazyExoticComponent<ComponentType> }
export type Entry = Text & Look;
export type PostEntry = PostText & Look;

const guideLooks: Record<(typeof guideTexts)[number]["slug"], Look> = {
  "share-a-laptop": { Cover: ShareCover, Body: load(() => import("./share-a-laptop")) },
  "share-a-server": { Cover: ServerCover, Body: load(() => import("./share-a-server")) },
  "deploy-an-app": { Cover: DeployCover, Body: load(() => import("./deploy-an-app")) },
  "pause-or-remove": { Cover: StopCover, Body: load(() => import("./pause-or-remove")) },
};

const postLooks: Record<(typeof postTexts)[number]["slug"], Look> = {
  "redundant-compute": { Cover: Hero, Body: load(() => import("./redundant-compute")) },
  "kvm-and-pvm": { Cover: Towers, Body: load(() => import("./kvm-and-pvm")) },
  "edorax-labs": { Cover: Wall, Body: load(() => import("./edorax-labs")) },
  "public-address": { Cover: World, Body: load(() => import("./public-address")) },
};

export const guides: Entry[] = guideTexts.map((t) => ({ ...t, ...guideLooks[t.slug] }));
export const posts: PostEntry[] = postTexts.map((t) => ({ ...t, ...postLooks[t.slug] }));
