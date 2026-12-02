// The sound track for `chartreuse render`: the page records every sound the chart makes (role, set, clock time) while
// the recorder steps its virtual clock (window.__crSoundLog, filled by chartreuse/lib/sound.ts); afterwards the same
// page synthesises those events offline with the very voices the site plays (chartreuse/lib/soundsynth.ts, an
// OfflineAudioContext at 48 kHz), and ffmpeg levels the track to about -18 LUFS (one fixed gain; a transparent peak
// limiter at -2.5 dBFS takes at most a few dB off rare stacked hits, so true peaks after AAC stay under about -1.5 dBFS) and muxes it into the MP4 as AAC. `speak` (the browser's voice) is left out of videos.
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";

export const TARGET_LUFS = -18, MAX_PEAK = -1.5, MAX_GAIN = 24, MAX_LIMIT = 5;

// does the project's installed core have the synth (older cores don't: render silent and say how to update)
export const hasSynth = (lib) => existsSync(join(lib, "soundsynth.ts")) && existsSync(join(lib, "sound.ts"));

// appended to the page bundle's entry: exposes the offline renderer
export const synthEntry = (lib) => `
import { renderTrack as __crRenderTrack, wav as __crWav } from ${JSON.stringify(join(lib, "soundsynth"))};
window.__crSoundTrack = async (seconds, shift, speed = 1) => {
  const events = (window.__crSoundLog || []).slice();
  const b = await __crRenderTrack(events, seconds, { sampleRate: 48000, shift, speed });
  const bytes = __crWav(b); let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  const roles = {}; events.forEach((e) => { roles[e.role] = (roles[e.role] || 0) + 1; });
  return { wav: btoa(s), count: events.length, roles, first: events.length ? events[0].t : null, events };
};`;

// runs before the page's scripts: start the log (sound.ts records into it even with sound off)
export const startLog = () => { window.__crSoundLog = []; };

const run = (bin, args) => new Promise((res, rej) => {
  const p = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe"] }); let err = "";
  p.stderr.on("data", (d) => (err += d)); p.on("error", rej); p.on("close", (c) => (c ? rej(new Error(`ffmpeg failed: ${err.trim().split("\n").slice(-3).join(" ")}`)) : res(err)));
});

// integrated loudness and sample peak of the stereo track (ffmpeg's EBU R128 meter)
export async function loudness(bin, file) {
  const log = await run(bin, ["-hide_banner", "-nostats", "-i", file, "-vn", "-af", "ebur128=peak=sample", "-f", "null", "-"]);
  const sum = log.slice(log.lastIndexOf("Summary:"));
  const num = (re) => { const m = sum.match(re); return m && m[1] !== "-inf" ? +m[1] : null; };
  return { lufs: num(/I:\s+(-?[\d.]+|-inf) LUFS/), peak: num(/Peak:\s+(-?[\d.]+|-inf) dBFS/) };
}

// the typical peak: the 90th percentile of the loudest 20 ms blocks that have sound in them. Gain is set so typical hits pass
// the limiter untouched; only rare stacked hits (at most MAX_LIMIT dB over) are limited.
export function typicalPeak(wavBytes) {
  const d = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength), ch = d.getUint16(22, true), n = (wavBytes.byteLength - 44) / 2, blk = 960 * ch, peaks = [];
  for (let i = 0; i < n; i += blk) { let p = 0; for (let j = i; j < Math.min(n, i + blk); j++) p = Math.max(p, Math.abs(d.getInt16(44 + j * 2, true))); if (p > 33) peaks.push(p / 32768); }
  if (!peaks.length) return null; peaks.sort((x, y) => x - y); return 20 * Math.log10(peaks[Math.floor(peaks.length * 0.9)]);
}

// page → WAV → levelled AAC muxed with the silent video. Returns what it did, for the summary line.
export async function addSoundTrack({ page, bin, video, out, dir, frames, fps, step, speed = 1 }) {
  const seconds = frames / fps;
  // a frame is captured after the clock moved one step, so a sound at clock time t shows at video time t - step
  const r = await page.evaluate(([s, sh, sp]) => window.__crSoundTrack(s, sh, sp), [seconds, -step, speed]);
  const bytes = Buffer.from(r.wav, "base64"), wavFile = join(dir, "sound.wav"); writeFileSync(wavFile, bytes);
  if (process.env.CHARTREUSE_SOUND_EVENTS) writeFileSync(process.env.CHARTREUSE_SOUND_EVENTS, JSON.stringify(r.events)); // debugging: the recorded events
  const m = await loudness(bin, wavFile), typ = typicalPeak(bytes) ?? -99;
  let gain = m.lufs == null || m.lufs <= -69 ? 0 : Math.min(MAX_GAIN, TARGET_LUFS - m.lufs, MAX_PEAK - 1 - typ, MAX_PEAK + MAX_LIMIT - (m.peak ?? -99));
  const mux = (g, ceil = MAX_PEAK - 1) => run(bin, ["-y", "-loglevel", "error", "-i", video, "-i", wavFile, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
    "-af", `volume=${g.toFixed(2)}dB,alimiter=limit=${(10 ** (ceil / 20)).toFixed(3)}:attack=1:release=40:level=disabled`, "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-t", seconds.toFixed(3), "-movflags", "+faststart", out]);
  await mux(gain);
  // AAC can overshoot sharp hits by a few dB: measure the finished file, and if its peak is over, lower the gain and the
  // limiter's ceiling by that much, once
  let fin = await loudness(bin, out);
  if (fin.peak != null && fin.peak > MAX_PEAK) { const over = fin.peak - MAX_PEAK + 0.2; gain -= over; await mux(gain, MAX_PEAK - 1 - over); fin = await loudness(bin, out); }
  return { count: r.count, roles: r.roles, first: r.first, gain, lufs: fin.lufs, peak: fin.peak };
}
