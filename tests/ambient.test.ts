// Ambient sound levels, the hum finder, and the size warning before a render (cli/soundtrack.mjs, cli/estimate.mjs)
import { test } from "node:test";
import assert from "node:assert/strict";
import { levelFor, analyse } from "../cli/soundtrack.mjs";
import { estimate, sizeWarning, videoSeconds } from "../cli/estimate.mjs";
import { levelGain } from "../src/lib/soundsynth.ts";

test("sound levels: ambient by default, -30 LUFS with peaks at most -12 dBFS; volume on top", () => {
  assert.deepEqual(levelFor(), { lufs: -30, peak: -12 });
  assert.equal(levelFor("normal").peak, -1.5);
  assert.ok(Math.abs(levelFor("soft", 0.5).lufs - (-24 - 6.02)) < 0.01);
  assert.ok(Math.abs(levelGain() - 10 ** (-12 / 20)) < 1e-9 && levelGain("normal", 0) === 0);
});

test("the hum finder sees a steady tone in the quiet parts", () => {
  const sr = 48000, x = new Float32Array(sr * 4);
  for (let i = 0; i < x.length; i++) x[i] = 0.001 * Math.sin(2 * Math.PI * 234 * i / sr) + (i % sr < 2400 ? 0.3 * Math.sin(i / 3) : 0);
  const a = analyse(x);
  assert.ok(a.tones.some((t: { hz: number }) => Math.abs(t.hz - 234) < 3), JSON.stringify(a.tones));
});

test("size warnings: a long GIF says how much it will be sped up; short ones and normal MP4s don't warn", () => {
  const long = estimate({ format: "gif", W: 1080, H: 1920, seconds: videoSeconds({ steps: 66 }) });
  assert.match(sizeWarning(long, "gif")!, /^About \d+ MB as a GIF: we'll speed it up [\d.]+× to fit 5 MB\. Use MP4 to keep normal speed\.$/);
  assert.equal(sizeWarning(estimate({ format: "gif", W: 1080, H: 1080, seconds: 3 }), "gif"), null);
  assert.equal(sizeWarning(estimate({ format: "mp4", W: 1080, H: 1920, seconds: 30 }), "mp4"), null);
  assert.match(sizeWarning(estimate({ format: "mp4", W: 1920, H: 1080, seconds: 600 }), "mp4")!, /as an MP4: over 50 MB/);
});
