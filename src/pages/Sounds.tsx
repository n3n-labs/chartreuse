import { Link } from "react-router-dom";
import { previewSound, previewPick } from "../lib/sound";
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
const ROLLS = CHARTS.filter((m) => Object.values(m.soundPicks ?? {}).includes("paper-roll"));
const SETS: [SoundTheme, string][] = [["quiet", "Quiet"], ["bold", "Bold"]];

export function Sounds() {
  return (
    <main className="wrap page-h cr-sounds">
      <h1>Sounds</h1>
      <p>Every sound a chart can make, in the two sets: Bold (glass and click) and Quiet (the default: the same sounds, an octave lower and gentler). Charts that unroll play the paper roll in both. Press to hear one; it plays even with sound off. Buttons on the site make no sound.</p>
      <table className="cr-sound-table"><thead><tr><th>Sound</th><th>When</th><th>Hear it</th><th>Charts</th></tr></thead><tbody>
        {ROWS.map(([name, role, args, when]) => { const ids = role === "highlight" ? [] : usedBy(role); return (
          <tr key={name}><td><b>{name}</b></td><td>{when}</td>
            <td><span className="cr-sound-btns">{SETS.map(([set, label]) => <button key={set} type="button" className="cr-chip" onClick={() => previewSound(role, set, ...args)} aria-label={`Play ${name}, ${label}`}>▶ {label}</button>)}</span></td>
            <td>{role === "highlight" ? `${hover} charts (hover)` : role === "step" ? "none (off)" : ids.length ? <details><summary>{ids.length} charts</summary>{ids.map((id, k) => <span key={id}>{k ? ", " : ""}<Link to={`/charts/${id}`}>{id}</Link></span>)}</details> : "none"}</td></tr>); })}
        <tr><td><b>Paper roll</b></td><td>Paper unrolling: charts that reveal left to right (flows, bars, lines) as they come in.</td>
          <td><span className="cr-sound-btns"><button type="button" className="cr-chip" onClick={() => previewPick("paper-roll", "appear", "quiet")} aria-label="Play Paper roll">▶ Play</button></span></td>
          <td><details><summary>{ROLLS.length} charts</summary>{ROLLS.map((m, k) => <span key={m.id}>{k ? ", " : ""}<Link to={`/charts/${m.id}`}>{m.id}</Link></span>)}</details></td></tr>
      </tbody></table>
    </main>
  );
}
