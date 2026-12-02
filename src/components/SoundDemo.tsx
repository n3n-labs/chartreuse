import { previewSound } from "../lib/sound";
import type { Role, SoundTheme } from "../lib/soundsynth";

// /design: press a role to hear it in each set. A press is a request to hear it, so it plays even with sound off.
const SETS: [SoundTheme, string][] = [["soft", "Soft · paper and wood"], ["bold", "Bold · glass and click"], ["quiet", "Quiet · ink"]];
const PADS: [string, Role, unknown[]][] = [["appear", "appear", []], ["highlight", "highlight", [2]], ["step", "step", []], ["land soft", "land", [0.2]],
  ["land hard", "land", [1]], ["reveal", "reveal", []], ["done", "done", []], ["play", "play", [[3, 5, 4, 8, 6, 9]]]];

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
      <p className="cr-note">Quiet leaves out appear, reveal and soft landings. On charts, sound stays off until you turn it on.</p>
    </div>
  );
}
