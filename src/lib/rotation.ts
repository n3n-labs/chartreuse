// Which feed on which day. Days are UTC days since 1970, so everyone, wherever they are, gets the same feed for the same date.
// The days are cut into cycles as long as the pool; each cycle plays every feed once, in a shuffle seeded by the cycle number.
// A feed repeats exactly one cycle later, except across a cycle boundary, where the shuffle is built so that it never comes back
// sooner than MIN_GAP days after it last played. No randomness at run time: same pool and same date always give the same feed.
export const MIN_GAP = 14;
export const SALT = 1; // changes every shuffle at once; picked so Tue 15 Dec 2026 (Show HN day) lands on the earthquake map

export const dayNumber = (d: Date) => Math.floor(d.getTime() / 864e5);

const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const cache = new Map<string, number[][]>();
// Order of the n feeds in cycle c (indexes 0..n-1).
function order(c: number, n: number): number[] {
  const k = `${n}:${SALT}`, orders = cache.get(k) || (cache.set(k, []), cache.get(k)!);
  while (orders.length <= c) {
    const i = orders.length, rand = rng(i * 7919 + SALT * 104729 + n);
    let left = Array.from({ length: n }, (_, j) => j), next: number[] = [];
    if (i === 0) { while (left.length) next.push(left.splice(Math.floor(rand() * left.length), 1)[0]); }
    else {
      const prevPos = new Map(orders[i - 1].map((f, p) => [f, p])), slack = Math.max(0, n - MIN_GAP);
      for (let q = 0; q < n; q++) { // a feed may sit at slot q only if it last played at slot p <= q + slack
        const ok = left.filter((f) => prevPos.get(f)! <= q + slack);
        const f = ok[Math.floor(rand() * ok.length)];
        next.push(f); left = left.filter((x) => x !== f);
      }
    }
    orders.push(next);
  }
  return orders[c];
}

// The index into the pool for a day (offset moves on to the following days: 1 = tomorrow's feed, the first fallback).
export function feedIndex(day: Date, n: number, offset = 0) {
  const d = dayNumber(day) + offset, c = Math.floor(d / n);
  return order(c, n)[d - c * n];
}
// Today's feed first, then the ones that follow it in the shuffle: the order to try them in.
export const feedOrder = (day: Date, n: number) => Array.from({ length: n }, (_, o) => feedIndex(day, n, o));
