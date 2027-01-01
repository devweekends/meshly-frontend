// The two small rules behind everything drawn in dots.

// bayer: when a dot turns on as a shade gets darker, from 0 to 1. An ordered
// dither: the same 8 by 8 pattern everywhere.
export function bayer(x: number, y: number) {
  let v = 0;
  for (let i = 0; i < 3; i++) { const a = (x >> i) & 1, b = (y >> i) & 1; v += ((a ^ b) * 2 + b) << (2 * (2 - i)); }
  return (v + 0.5) / 64;
}

// lot: a number from 0 to 1 that belongs to one dot, so its kind and its time
// look drawn by hand and not like a pattern.
export const lot = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
