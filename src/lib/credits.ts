import type { Credits } from "../api";

// How long a community balance lasts at what its running apps cost right now,
// less what its shared machines earn, and when to warn (decision 0030): with
// under two hours left, or once it is used up. At zero, sandboxes end and,
// an hour later, apps pause and VPSs power off (decision 0052): the warning
// says so early.
export const lowHours = 2;

export interface Runway {
  spend: number; // credits an hour, now
  earn: number;
  left: string; // "6 h 40 min", or "" when the balance isn't going down
  low: boolean; // warn: under lowHours left, or used up
  out: boolean; // used up
}

// runway: extraPerHour is an app about to be deployed, counted in.
export function runway(c?: Credits, extraPerHour = 0): Runway {
  const spend = (c?.spend_per_hour ?? 0) + extraPerHour;
  const earn = c?.earn_per_hour ?? 0;
  const balance = c?.balance ?? 0;
  const net = spend - earn;
  const out = !!c && balance <= 0;
  const hours = net > 0 ? Math.max(0, balance) / net : Infinity;
  return { spend, earn, left: net > 0 ? lasts(hours) : "", low: !!c && (out || hours < lowHours), out };
}

// lastsFor: how long the balance lasts, as a sentence or a figure, or that it
// isn't going down because machines earn as much as apps spend.
export const lastsFor = (r: Runway, say: (left: string) => string) => (r.left ? say(r.left) : "Not going down");

// lasts: hours as people say them, rounded so a guess doesn't look exact:
// "25 min", "6 h 40 min", "14 h", "3 d 4 h".
export function lasts(hours: number) {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  const min = hours < 10 ? Math.round(hours * 6) * 10 : Math.round(hours) * 60;
  const h = Math.floor(min / 60), m = min % 60;
  if (h >= 48) return `${Math.floor(h / 24)} d${h % 24 ? ` ${h % 24} h` : ""}`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
