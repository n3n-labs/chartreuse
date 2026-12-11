import { Link } from "react-router-dom";
import { useState } from "react";
import { previewSound, previewMotion, chooseMotionSound } from "../lib/sound";
import { MOTION_PICKS, CHORD_PICKS, getMotionPick, type MotionPick } from "../lib/soundsynth";
import type { Role, SoundTheme } from "../lib/soundsynth";
import { CHARTS } from "../lib/registry";

// /sounds: every chart sound, playable in each set, with the charts that make it (read from each chart's code).
const SRC = import.meta.glob("../charts/*/*/index.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const NAMES: Record<Role, string[]> = { appear: ["appear", "whoosh"], highlight: ["highlight", "pop"], step: ["step", "tick"], land: ["land", "plink"], reveal: ["reveal"], done: ["done", "chime"], tap: ["tap"], roll: ["roll"], play: ["play"], speak: ["speak"] };
const usedBy = (role: Role) => { const re = new RegExp(`sound\\.(${NAMES[role].join("|")})\\(`); const ids: string[] = [];
  for (const [path, code] of Object.entries(SRC)) if (re.test(code)) ids.push(path.split("/").slice(-2, -1)[0]); return ids.sort(); };
const hover = CHARTS.filter((m) => m.interactions?.length).length; // every chart that binds hover pops via the shared hover (src/lib/kit.ts)
const ROWS: [string, Role, unknown[], string][] = [
  ["Appear", "appear", [], "A chart or a big group of marks comes in (sankey's swish)."],
  ["Highlight", "highlight", [2], "You hover or pick a mark. Every chart with hover uses it."],
  ["Land", "land", [0.7], "Something lands or collides."],
  ["Settle", "land", [0.6, { settle: true, fill: 0.5, x: 0.5 }], "The last pieces come to rest."],
  ["Tap", "tap", [{ x: 0.5 }], "One small mark placed among many (waffle squares, dots)."],
  ["Roll", "roll", [0.8, { x: 0.5 }], "Things moving (physics charts)."],
  ["Reveal", "reveal", [], "A hidden layer or an answer is shown."],
  ["Done", "done", [], "The motion finished, or a moment the chart means (bar race: China passes the US)."],
  ["Play", "play", [[3, 5, 4, 8, 6, 9]], "A series played as notes."],
  ["Step", "step", [], "One step of Play or a slider. Off on every chart (decided 3 Dec)."],
];
const SETS: [SoundTheme, string][] = [["quiet", "Quiet"], ["bold", "Bold"]];

export function Sounds() {
  const [mp, setMp] = useState<MotionPick>(getMotionPick());
  return (
    <main className="wrap page-h cr-sounds">
      <h1>Sounds</h1>
      <h2 className="sec">Motion sound: pick one</h2>
      <p>The one sound a chart makes while it moves, timed to its motion. Press ▶ to hear it over a sample 1.6 s draw; press Use to put it on every chart (remembered in this browser), then open a chart and press ↻.</p>
      <table className="cr-sound-table"><tbody>
        {MOTION_PICKS.map((m) => <tr key={m.id}><td><b>{m.label}</b></td><td>{m.from}</td>
          <td><span className="cr-sound-btns"><button type="button" className="cr-chip" onClick={() => previewMotion(m.id, "quiet")}>▶ Quiet</button><button type="button" className="cr-chip" onClick={() => previewMotion(m.id, "bold")}>▶ Bold</button>
            <button type="button" className="cr-chip" aria-pressed={mp === m.id} onClick={() => { chooseMotionSound(m.id); setMp(m.id); }}>{mp === m.id ? "In use" : "Use"}</button></span></td></tr>)}
      </tbody></table>
      <h2 className="sec">Motion sound by direction</h2>
      <p>The sound above plays for charts that draw left to right. Charts that rise and charts whose marks pop in have their own.</p>
      <table className="cr-sound-table"><tbody>
        {CHORD_PICKS.map((m) => <tr key={m.id}><td><b>{m.label}</b></td><td>for charts drawn left to right: {m.from}</td>
          <td><span className="cr-sound-btns"><button type="button" className="cr-chip" onClick={() => previewMotion(`chord-${m.id}`, "quiet")}>▶ Quiet</button><button type="button" className="cr-chip" onClick={() => previewMotion(`chord-${m.id}`, "bold")}>▶ Bold</button></span></td></tr>)}
        {([["end", "One end pluck", "charts that draw several series one after another: one soft two-note pluck as the last lands"], ["up", "Rising plucks", "bars, areas and streams growing upwards: soft plucks climbing a five-note scale"], ["scatter", "Scattered plucks", "dots, bubbles and particles popping in: a handful of loose plucks, at most 4 a second"]] as const).map(([id, label, from]) =>
          <tr key={id}><td><b>{label}</b></td><td>{from}</td><td><span className="cr-sound-btns"><button type="button" className="cr-chip" onClick={() => previewMotion(id, "quiet")}>▶ Quiet</button><button type="button" className="cr-chip" onClick={() => previewMotion(id, "bold")}>▶ Bold</button></span></td></tr>)}
      </tbody></table>
      <h2 className="sec">Every other sound</h2>
      <p>Every sound a chart can make, in the two sets: Bold (glass and click) and Quiet (the default: the same sounds, an octave lower and gentler). Charts that unroll play the paper roll in both. Press to hear one; it plays even with sound off. Buttons on the site make no sound.</p>
      <table className="cr-sound-table"><thead><tr><th>Sound</th><th>When</th><th>Hear it</th><th>Charts</th></tr></thead><tbody>
        {ROWS.map(([name, role, args, when]) => { const ids = role === "highlight" ? [] : usedBy(role); return (
          <tr key={name}><td><b>{name}</b></td><td>{when}</td>
            <td><span className="cr-sound-btns">{SETS.map(([set, label]) => <button key={set} type="button" className="cr-chip" onClick={() => previewSound(role, set, ...args)} aria-label={`Play ${name}, ${label}`}>▶ {label}</button>)}</span></td>
            <td>{role === "highlight" ? `${hover} charts (hover)` : role === "step" ? "none (off)" : ids.length ? <details><summary>{ids.length} charts</summary>{ids.map((id, k) => <span key={id}>{k ? ", " : ""}<Link to={`/charts/${id}`}>{id}</Link></span>)}</details> : "none"}</td></tr>); })}
      </tbody></table>
    </main>
  );
}
