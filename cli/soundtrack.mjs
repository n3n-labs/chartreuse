// The sound track for `chartreuse render`: the page records every sound the chart makes (role, set, clock time) while
// the recorder steps its virtual clock (window.__crSoundLog, filled by chartreuse/lib/sound.ts); afterwards the same
// page synthesises those events offline with the very voices the site plays (chartreuse/lib/soundsynth.ts, an
// OfflineAudioContext at 48 kHz), and ffmpeg levels the track to about -18 LUFS (one fixed gain; a transparent peak
// limiter takes at most a few dB off the sharpest clicks so peaks stay under -1.5 dBFS) and muxes it into the MP4 as AAC. `speak` (the browser's voice) is left out of videos.
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";

export const TARGET_LUFS = -18, MAX_PEAK = -1.5, MAX_GAIN = 20, MAX_LIMIT = 4;

// does the project's installed core have the synth (older cores don't: render silent and say how to update)
export const hasSynth = (lib) => existsSync(join(lib, "soundsynth.ts")) && existsSync(join(lib, "sound.ts"));

// appended to the page bundle's entry: exposes the offline renderer
export const synthEntry = (lib) => `
import { renderTrack as __crRenderTrack, wav as __crWav } from ${JSON.stringify(join(lib, "soundsynth"))};
window.__crSoundTrack = async (seconds, shift) => {
  const events = (window.__crSoundLog || []).slice();
  const b = await __crRenderTrack(events, seconds, { sampleRate: 48000, shift });
  const bytes = __crWav(b); let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  const roles = {}; events.forEach((e) => { roles[e.role] = (roles[e.role] || 0) + 1; });
  return { wav: btoa(s), count: events.length, roles, first: events.length ? events[0].t : null };
};`;

// runs before the page's scripts: start the log (sound.ts records into it even with sound off)
export const startLog = () => { window.__crSoundLog = []; };

const run = (bin, args) => new Promise((res, rej) => {
  const p = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe"] }); let err = "";
  p.stderr.on("data", (d) => (err += d)); p.on("error", rej); p.on("close", (c) => (c ? rej(new Error(`ffmpeg failed: ${err.trim().split("\n").slice(-3).join(" ")}`)) : res(err)));
});

// integrated loudness and sample peak of the mono track as the stereo AAC will carry it (ffmpeg's EBU R128 meter)
export async function loudness(bin, file) {
  const log = await run(bin, ["-hide_banner", "-nostats", "-i", file, "-af", "pan=stereo|c0=c0|c1=c0,ebur128=peak=sample", "-f", "null", "-"]);
  const sum = log.slice(log.lastIndexOf("Summary:"));
  const num = (re) => { const m = sum.match(re); return m && m[1] !== "-inf" ? +m[1] : null; };
  return { lufs: num(/I:\s+(-?[\d.]+|-inf) LUFS/), peak: num(/Peak:\s+(-?[\d.]+|-inf) dBFS/) };
}

// page → WAV → levelled AAC muxed with the silent video. Returns what it did, for the summary line.
export async function addSoundTrack({ page, bin, video, out, dir, frames, fps, step }) {
  const seconds = frames / fps;
  // a frame is captured after the clock moved one step, so a sound at clock time t shows at video time t - step
  const r = await page.evaluate(([s, sh]) => window.__crSoundTrack(s, sh), [seconds, -step]);
  const wavFile = join(dir, "sound.wav"); writeFileSync(wavFile, Buffer.from(r.wav, "base64"));
  const m = await loudness(bin, wavFile);
  const gain = m.lufs == null || m.lufs <= -69 ? 0 : Math.min(MAX_GAIN, TARGET_LUFS - m.lufs, MAX_PEAK + MAX_LIMIT - (m.peak ?? -99));
  await run(bin, ["-y", "-loglevel", "error", "-i", video, "-i", wavFile, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
    "-af", `pan=stereo|c0=c0|c1=c0,volume=${gain.toFixed(2)}dB,alimiter=limit=${(10 ** (MAX_PEAK / 20)).toFixed(3)}:attack=1:release=40:level=disabled`, "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-t", seconds.toFixed(3), "-movflags", "+faststart", out]);
  return { count: r.count, roles: r.roles, first: r.first, gain, lufs: m.lufs == null ? null : m.lufs + gain };
}
