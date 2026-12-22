// One line, once per machine, after the first chart is added or rendered (whichever comes first): where to star the repo
// if you liked it. The link is tagged with where it was printed: cli (render) or cli-add (add).
// Off with CHARTREUSE_NO_STAR=1 (or CI=true). The flag file ~/.config/chartreuse/star-note means "already shown".
// It is printed for the person at the terminal; the CLI never stars anything itself.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { configDir } from "./telemetry.mjs";

export const starLine = (source = "cli") => `Made a chart you like? A star helps: https://github.com/n3n-labs/chartreuse?utm_source=${source}`;
export const STAR_LINE = starLine();
const ON = /^(1|true|yes|on)$/i;

/** Returns the line to print the first time, else null. Records that it was shown. Never throws. */
export function starNote(env = process.env, source = "cli") {
  try {
    if (ON.test(env.CHARTREUSE_NO_STAR || "") || ON.test(env.CI || "")) return null;
    const dir = configDir(env), file = join(dir, "star-note");
    if (existsSync(file)) return null;
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, `${new Date().toISOString()}\n`);
    return starLine(source);
  } catch { return null; }
}
