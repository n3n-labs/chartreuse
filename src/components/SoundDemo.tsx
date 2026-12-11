import { previewSound } from "../lib/sound";
import type { Role, SoundTheme } from "../lib/soundsynth";

// /design: press a role to hear it in each set. A press is a request to hear it, so it plays even with sound off.
const SETS: [SoundTheme, string][] = [["quiet", "Quiet · bold, lower and gentler (default)"], ["bold", "Bold · glass and click"]];
const PADS: [string, Role, unknown[]][] = [["appear", "appear", []], ["highlight", "highlight", [2]], ["step", "step", []], ["land soft", "land", [0.2]],
  ["land hard", "land", [1]], ["settle", "land", [0.6, { settle: true, fill: 0.1, x: 0.5 }]], ["settle, full", "land", [0.6, { settle: true, fill: 0.9, x: 0.5 }]],
  ["tap left", "tap", [{ x: 0.1 }]], ["tap right", "tap", [{ x: 0.9 }]], ["roll", "roll", [0.8, { x: 0.5 }]], ["reveal", "reveal", []], ["done", "done", []], ["play", "play", [[3, 5, 4, 8, 6, 9]]]];

export function SoundDemo() {
  return (
    <div className="cr-demo" aria-label="Hear each sound role in each set" style={{ flexDirection: "column", alignItems: "stretch", gap: 10 }}>
      {SETS.map(([set, label]) => (
        <div key={set} style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          <b style={{ minWidth: "11rem", fontSize: 14 }}>{label}</b>
          {PADS.map(([name, role, args]) => (
            <button key={name} type="button" className="cr-chip" onClick={() => previewSound(role, set, ...args)} aria-label={`Play ${name} in ${set}`}>{name}</button>
          ))}
        </div>
      ))}
      <p className="cr-note">Bold is glass and click; Quiet, the default, is the same an octave lower and gentler. Charts that unroll play the paper roll in both. On charts, sound stays off until you turn it on.</p>
    </div>
  );
}
