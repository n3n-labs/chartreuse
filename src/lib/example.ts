// The example's words stay with the example's data. A chart's meta.hints hold the example's words and tuned settings
// ("was recycled", "the rest was buried, burned or lost"); on anyone else's rows they print false copy. The registry stamps
// each installed meta.json with `example`: fingerprints of its data.json and its hints. mount() then leaves the hints out
// when the data is not the example's and the hints are still the example's (an edited meta.hints, or hints passed to mount,
// are the user's own and stay). `chartreuse render` and the Studio already drop them; this covers mount() used directly.
export type ExampleStamp = { data: string; hints: string; words?: string };

/** A short, stable fingerprint of a JSON value (FNV-1a over its JSON text). */
export function fingerprint(v: unknown): string {
  const s = JSON.stringify(v) ?? ""; let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}

/** The stamp the registry writes into an installed meta.json (scripts/registry.ts). */
export const stampOf = (data: unknown, hints: unknown, words?: [string?, string?]): ExampleStamp => ({ data: fingerprint(data), hints: fingerprint(hints ?? {}), ...(words ? { words: fingerprint(words) } : {}) });

/** The hints a chart should draw with: the example's only on the example's data; `own` (mount's hints option) on top. */
/** `words`: true when the data is not the example's but the title and how-to-read line still are (mount warns). */
export function hintsFor(meta: { hints?: Record<string, unknown>; example?: ExampleStamp; title?: string; howToRead?: string }, data: unknown, own?: Record<string, unknown> | null): { hints: Record<string, unknown> | undefined; dropped: string[]; words: boolean } {
  const ex = meta.example, base = meta.hints, other = !!ex && fingerprint(data) !== ex.data;
  const words = other && !!ex!.words && fingerprint([meta.title, meta.howToRead]) === ex!.words;
  const foreign = !!(other && base && Object.keys(base).length && fingerprint(base) === ex!.hints);
  const kept = foreign ? {} : base;
  return { hints: own ? { ...(kept || {}), ...own } : kept, dropped: foreign ? Object.keys(base!).filter((k) => !own || !(k in own)) : [], words };
}
