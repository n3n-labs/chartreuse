// The CLI's one-time "A star helps" line (cli/star.mjs): shown once per machine, never in CI, off with CHARTREUSE_NO_STAR=1.
// The skill may point to the repo only when the user likes the chart, and stars only when asked.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-ignore: plain JS module
import { starNote, STAR_LINE } from "../cli/star.mjs";

const fresh = () => ({ CHARTREUSE_CONFIG_DIR: join(mkdtempSync(join(tmpdir(), "cr-star-")), "cfg") });

test("star line shows once, then records it", () => {
  const env = fresh();
  assert.equal(starNote(env), STAR_LINE);
  assert.ok(existsSync(join(env.CHARTREUSE_CONFIG_DIR, "star-note")));
  assert.equal(starNote(env), null);
});

test("star line is off with CHARTREUSE_NO_STAR=1 and in CI, and leaves no flag", () => {
  for (const extra of [{ CHARTREUSE_NO_STAR: "1" }, { CI: "true" }]) {
    const env = { ...fresh(), ...extra };
    assert.equal(starNote(env), null);
    assert.ok(!existsSync(join(env.CHARTREUSE_CONFIG_DIR, "star-note")));
  }
});

test("star line names the public repo", () => assert.match(STAR_LINE, /^Made a chart you like\? A star helps: https:\/\/github\.com\/n3n-labs\/chartreuse\?utm_source=cli$/));

test("skill mentions the repo only when the user likes the chart, stars only on request", () => {
  const skill = readFileSync(new URL("../skill/chartreuse/SKILL.md", import.meta.url), "utf8");
  assert.match(skill, /## If the user says they like the chart/);
  assert.match(skill, /only if the user explicitly asks/);
  assert.equal((skill.match(/n3n-labs\/chartreuse/g) || []).length, 2); // the link once, the star command once
});

test("star line tags where it was printed (add prints cli-add)", () => {
  const dir = mkdtempSync(join(tmpdir(), "cr-star-")), env = { CHARTREUSE_CONFIG_DIR: dir };
  assert.match(starNote(env, "cli-add") ?? "", /\?utm_source=cli-add$/);
  assert.equal(starNote(env), null); // still once per machine, whichever command shows it first
});
