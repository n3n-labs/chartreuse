// File size before rendering: a rough estimate from the video's length, fps and size, so long charts are flagged up front
// (CLI before it renders, and the Studio's Get it panel). Bytes per pixel per frame measured on real renders (2026-12-02):
// GIF 0.023 (bar-race, 800 wide, 12 fps), MP4 H.264 crf 18 about 0.0012-0.002 (galton-board, waffle, bar-race at 1080x1920).
export const GIF_MAX = 5e6, MP4_WARN = 50e6;
const GIF_BPP = 0.023, MP4_BPP = 0.002, ENTRY_MS = 4000, HOLD_MS = 1500;

// the render's own timeline: entry motion, Play steps (700 ms, quicker when many, about 30 s at most), then a 1.5 s hold
export function videoSeconds({ steps = 0, speed = 1, seconds = null } = {}) {
  if (seconds != null) return seconds;
  const every = Math.round(Math.max(300, Math.min(700, 30000 / Math.max(1, steps))));
  const cap = Math.min(60000 / Math.min(1, speed), (12000 + steps * every) / speed);
  return (Math.min(cap, (ENTRY_MS + steps * every) / speed) + HOLD_MS) / 1000;
}
// Video length scales with the data (2026-12-03): a long chart is sped up so its video lands around 8-15 s, aiming at 12.
// The base speed comes from the Play step count and the entry motion (about 4 s); a short chart stays at 1× (never slowed).
// `faster` (1, 1.5, 2, 3: the Studio's Faster control, --faster) multiplies it. An explicit speed (--speed, a look's
// motion.speed) replaces the automatic base.
export const VIDEO_AIM = 12, VIDEO_MAX = 15, FASTER = [1, 1.5, 2, 3];
export function autoSpeed({ steps = 0 } = {}) {
  const s1 = videoSeconds({ steps, speed: 1 }); if (s1 <= VIDEO_MAX) return 1;
  return Math.min(3, Math.ceil(((s1 - HOLD_MS / 1000) / (VIDEO_AIM - HOLD_MS / 1000)) * 20) / 20);
}
export function effectiveSpeed({ steps = 0, speed = null, faster = 1 } = {}) {
  return +(((speed ?? autoSpeed({ steps })) * (faster || 1))).toFixed(3);
}
// GIF tries 1080 wide at 15 fps, then 800 wide, then 800 at 12 fps, then speeds up to fit (cli/render.mjs encodeGif)
export function estimate({ format, W, H, seconds, fps }) {
  if (format === "gif") {
    const f0 = fps ?? 15, at = (w, f) => GIF_BPP * w * Math.round(w * H / W) * f * seconds;
    const bytes = at(Math.min(1080, W), f0), small = at(Math.min(800, W), Math.min(12, f0));
    return { bytes, speedup: small > GIF_MAX ? Math.ceil((small / GIF_MAX) ** 1.45 * 1.05 * 10) / 10 : 1, shrinks: bytes > GIF_MAX };
  }
  if (format === "mp4") return { bytes: MP4_BPP * W * H * (fps ?? 30) * seconds, speedup: 1, shrinks: false };
  return { bytes: 0, speedup: 1, shrinks: false };
}
const mb = (b) => (b >= 10e6 ? Math.round(b / 1e6) : Math.round(b / 1e5) / 10);
// the warning line, or null when the size is fine
export function sizeWarning(e, format) {
  if (format === "gif" && e.shrinks) return e.speedup > 1
    ? `About ${mb(e.bytes)} MB as a GIF: we'll speed it up ${e.speedup}× to fit ${GIF_MAX / 1e6} MB. Use MP4 to keep normal speed.`
    : `About ${mb(e.bytes)} MB as a GIF: we'll make it 800 wide (and 12 fps if needed) to fit ${GIF_MAX / 1e6} MB. Use MP4 to keep full size.`;
  if (format === "mp4" && e.bytes > MP4_WARN) return `About ${mb(e.bytes)} MB as an MP4: over ${MP4_WARN / 1e6} MB, which some sites refuse. Shorten it (--seconds, a faster speed) or use a smaller size.`;
  return null;
}
