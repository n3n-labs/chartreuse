// The sound track for `chartreuse render`: the page records every sound the chart makes (role, set, clock time) while
// the recorder steps its virtual clock (window.__crSoundLog, filled by chartreuse/lib/sound.ts); afterwards the same
// page synthesises those events offline with the very voices the site plays (chartreuse/lib/soundsynth.ts, an
// OfflineAudioContext at 48 kHz). Then ffmpeg cleans and levels it: steady tones found in the quiet parts are notched out
// and a light broadband noise reduction runs (the video pipeline's hum fix, ported here), one fixed gain levels it to the
// --sound-level target (render defaults to normal, about -18 LUFS; ambient, about -30 LUFS with peaks at most -12 dBFS, sits under a voice-over), and
// a soft limiter keeps any hit within about 6 dB of the typical hit. Muxed into the MP4 as AAC. `speak` is left out of videos.
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";

// --sound-level: integrated loudness targets (LUFS); peaks sit at most 18 dB over the target (ambient: -12 dBFS), never over -1.5
export const LEVELS = { ambient: -30, soft: -24, normal: -18 };
export const TARGET_LUFS = LEVELS.ambient, MAX_PEAK = -1.5, MAX_GAIN = 24, HIT_SPAN = 6;
export const levelFor = (level = "ambient", volume = 1) => {
  const lufs = LEVELS[level] ?? LEVELS.ambient, v = Math.max(0, Math.min(1, +volume)), vdb = v > 0 ? 20 * Math.log10(v) : -Infinity;
  return { lufs: lufs + vdb, peak: Math.min(MAX_PEAK, lufs + 18) + Math.min(0, vdb) };
};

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

// ---- cleanup: steady tones in the quiet parts (ported from the video pipeline's hum.py; Node only, no Python) ----
const SR = 48000, dbOf = (x) => 20 * Math.log10(Math.max(x, 1e-9));
function monoOf(wavBytes) { // 16-bit stereo WAV → mono float
  const d = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength), ch = d.getUint16(22, true), n = Math.floor((wavBytes.byteLength - 44) / 2 / ch), x = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < ch; c++) s += d.getInt16(44 + (i * ch + c) * 2, true); x[i] = s / ch / 32768; }
  return x;
}
function fftMag(re) { // in-place radix-2 FFT of a real block; returns |X| for bins 0..N/2
  const N = re.length, im = new Float64Array(N);
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < N; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const p = i + k, q = p + len / 2, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
      re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } } }
  const m = new Float64Array(N / 2 + 1); for (let i = 0; i <= N / 2; i++) m[i] = Math.hypot(re[i], im[i]); return m;
}
// the noise floor (mean level of the quietest quarter of 50 ms windows; digital silence skipped), the typical loud level,
// and steady tones in the quiet parts: >10 dB over their ±15-bin neighbourhood, 20 Hz-8 kHz, within 60 dB of the loud parts
export function analyse(x, N = 32768) {
  const win = SR * 0.05, n = Math.floor(x.length / win), rms = [];
  for (let i = 0; i < n; i++) { let s = 0; for (let j = i * win; j < (i + 1) * win; j++) s += x[j] * x[j]; rms.push(Math.sqrt(s / win)); }
  const live = rms.map((r, i) => [r, i]).filter(([r]) => r > 1e-6).sort((a, b) => a[0] - b[0]);
  if (live.length < 3) return { floor: null, loud: null, gaps: null, tones: [] };
  const quiet = live.slice(0, Math.max(3, live.length >> 2)), loud = live.slice(-Math.max(3, Math.floor(live.length / 10)));
  const mean = (a) => a.reduce((s, [r]) => s + r, 0) / a.length, floor = dbOf(mean(quiet)), loudDb = dbOf(mean(loud));
  let q = []; for (const [, i] of quiet.sort((a, b) => a[1] - b[1])) for (let j = i * win; j < (i + 1) * win; j++) q.push(x[j]);
  while (q.length < N) q.push(0);
  const han = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1))), spec = new Float64Array(N / 2 + 1); let segs = 0;
  for (let i = 0; i + N <= q.length; i += N / 2) { const m = fftMag(Float64Array.from({ length: N }, (_, k) => q[i + k] * han[k])); for (let k = 0; k < m.length; k++) spec[k] += m[k]; segs++; }
  const sd = Array.from(spec, (v) => dbOf(v / segs / (N / 4))), f = (i) => i * SR / N, tones = [];
  for (let i = 17; i < sd.length - 17 && f(i) < 8000; i++) {
    if (f(i) <= 20 || sd[i] <= -100 || sd[i] < loudDb - 60) continue;
    let pk = true; for (let k = -2; k <= 2; k++) if (sd[i + k] > sd[i]) pk = false; if (!pk) continue;
    const nb = sd.slice(i - 15, i + 16).sort((a, b) => a - b)[15];
    if (sd[i] - nb > 10) tones.push({ hz: Math.round(f(i) * 10) / 10, db: sd[i], above: sd[i] - nb });
  }
  return { floor, loud: loudDb, gaps: gapFloor(rms, loudDb), tones: tones.sort((a, b) => b.above - a.above).slice(0, 10) };
}
// the noise floor between hits, for the before/after check: the energy of every 50 ms window more than 30 dB under the
// loud parts, digital silence included (a synthesised track is mostly silence, so the quietest-quarter floor above jumps around)
function gapFloor(rms, loudDb) {
  const gaps = rms.filter((r) => dbOf(r) < loudDb - 30); if (!gaps.length) return null;
  return dbOf(Math.sqrt(gaps.reduce((s, r) => s + r * r, 0) / gaps.length));
}
export const notches = (tones) => tones.map((t) => `equalizer=f=${t.hz}:t=h:w=5:g=-30`);

// afftdn delays the sound by its analysis frame (25 ms with ffmpeg-static 6): measured once on a short tone burst, then
// cut off the front (after padding the end), so the sound stays in sync with the picture
const NR = "afftdn=nr=10:nf=-75:tn=1";
async function nrDelay(bin, dir) {
  const n = SR / 5, b = Buffer.alloc(44 + n * 2), probe = join(dir, "nr-probe.wav"), raw = join(dir, "nr-probe.f32");
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < 480; i++) b.writeInt16LE(Math.round(16000 * Math.sin(2 * Math.PI * 1000 * i / SR)), 44 + (4800 + i) * 2);
  writeFileSync(probe, b); await run(bin, ["-y", "-loglevel", "error", "-i", probe, "-af", `apad=pad_dur=0.2,${NR}`, "-f", "f32le", "-c:a", "pcm_f32le", raw]);
  const { readFileSync } = await import("node:fs"), y = new Float32Array(new Uint8Array(readFileSync(raw)).buffer);
  const at = y.findIndex((v) => Math.abs(v) > 0.05); return at < 0 ? 0 : Math.max(0, at - 4800);
}

const readWav = (file) => import("node:fs").then(({ readFileSync }) => new Uint8Array(readFileSync(file)));

// page → WAV → cleaned, levelled AAC muxed with the silent video. Returns what it did, for the summary line.
export async function addSoundTrack({ page, bin, video, out, dir, frames, fps, step, speed = 1, level = "ambient", volume = 1, shift = 0 }) {
  const seconds = frames / fps;
  // a frame is captured after the clock moved one step, so a sound at clock time t shows at video time t - step
  const r = await page.evaluate(([s, sh, sp]) => window.__crSoundTrack(s, sh, sp), [seconds, -step + shift, speed]); // shift: ms later (--cover adds a frame at the start)
  const bytes = Buffer.from(r.wav, "base64"), wavFile = join(dir, "sound.wav"); writeFileSync(wavFile, bytes);
  if (process.env.CHARTREUSE_SOUND_EVENTS) writeFileSync(process.env.CHARTREUSE_SOUND_EVENTS, JSON.stringify(r.events)); // debugging: the recorded events
  const want = levelFor(level, volume), m = await loudness(bin, wavFile), typ = typicalPeak(bytes) ?? -99, raw = analyse(monoOf(bytes));
  // gain: reach the target, but keep typical hits 1 dB under the peak ceiling; anything more than HIT_SPAN dB over the
  // typical hit (rare stacked hits) is held there by a soft limiter with a slow-ish attack
  let gain = m.lufs == null || m.lufs <= -69 || want.lufs === -Infinity ? 0 : Math.min(MAX_GAIN, want.lufs - m.lufs, want.peak - 1 - typ);
  const tones = raw.tones; // steady tones in the quiet parts, notched before anything else
  // alimiter takes a limit from -24 dBFS up: a chart that made no sound (typ -99) gets a silent track, not an ffmpeg error
  const ceilOf = (g) => Math.max(-24, Math.min(want.peak, typ + g + HIT_SPAN));
  const cleanFile = join(dir, "sound-clean.wav"), lag = await nrDelay(bin, dir);
  const clean = (g, ceil) => run(bin, ["-y", "-loglevel", "error", "-i", wavFile, "-af", [...notches(tones), want.lufs === -Infinity ? "volume=0" : `volume=${g.toFixed(2)}dB`,
    `apad=pad_len=${lag}`, NR, `atrim=start_sample=${lag}`, "asetpts=PTS-STARTPTS",
    `alimiter=limit=${(10 ** (ceil / 20)).toFixed(4)}:attack=5:release=60:level=disabled:latency=1`].join(","), "-c:a", "pcm_s16le", cleanFile]);
  const mux = () => run(bin, ["-y", "-loglevel", "error", "-i", video, "-i", cleanFile, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
    "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-t", seconds.toFixed(3), "-movflags", "+faststart", out]);
  let ceil = ceilOf(gain); await clean(gain, ceil); await mux();
  // AAC can overshoot sharp hits a little: measure the finished file, and if its peak is over, lower gain and ceiling once
  let fin = await loudness(bin, out);
  if (fin.peak != null && fin.peak > want.peak) { const over = fin.peak - want.peak + 0.2; gain -= over; ceil -= over; await clean(gain, ceil); await mux(); fin = await loudness(bin, out); }
  const cb = await readWav(cleanFile), after = analyse(monoOf(cb));
  return { count: r.count, roles: r.roles, first: r.first, gain, lufs: fin.lufs, peak: fin.peak, tones: tones.map((t) => t.hz),
    floor: { before: raw.gaps == null ? null : raw.gaps + gain, after: after.gaps }, hits: { before: typ + gain, after: typicalPeak(cb) } };
}
