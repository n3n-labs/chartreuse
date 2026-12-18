// Every docs page's front matter must parse, or the whole docs build (and so every deploy) fails. The common slip:
// an unquoted title or description with ": " in it, which YAML reads as a nested mapping (PR 116).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : /\.mdx?$/.test(n) ? [p] : []; });

test("docs front matter: plain scalars hold no ': ' or ' #'", () => {
  const bad: string[] = [];
  for (const f of walk("site-docs/src/content/docs")) {
    const m = readFileSync(f, "utf8").match(/^---\n([\s\S]*?)\n---/);
    assert.ok(m, `${f}: no front matter`);
    for (const line of m![1].split("\n")) {
      const kv = line.match(/^\s*(?:- )?([A-Za-z_]+):\s+(.+)$/); if (!kv) continue;
      const v = kv[2].trim();
      if (/^["'|>[{]/.test(v)) continue; // quoted, block or flow: fine
      if (/: |\s#/.test(v)) bad.push(`${f}: ${kv[1]}`);
    }
  }
  assert.deepEqual(bad, []);
});
