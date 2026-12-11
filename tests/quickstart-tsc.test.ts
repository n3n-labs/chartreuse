// The Quickstart must pass `npm run build` (tsc, then vite build) in a fresh Vite vanilla-ts app, not only `npm run dev`
// (onboarding audit 2026-12-11, finding 2). This installs the registry items the way the Quickstart script does, writes
// step 2's code as the docs show it, and type-checks it with the template's strict settings.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
// the Quickstart's chart, and the three the agent prompt installs when a project has no data
const IDS = ["dumbbell", "bar-race", "sankey", "world-choropleth"];

test("the Quickstart code type-checks in a fresh Vite vanilla-ts app", () => {
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "scripts/registry.ts"], { cwd: ROOT, stdio: "ignore" });
  const app = mkdtempSync(join(tmpdir(), "cr-quickstart-"));
  try {
    symlinkSync(join(ROOT, "node_modules"), join(app, "node_modules"));
    const src = join(app, "src");
    for (const id of ["core", ...IDS]) for (const f of JSON.parse(readFileSync(join(ROOT, "public/r", `${id}.json`), "utf8")).files) {
      mkdirSync(dirname(join(src, f.target)), { recursive: true }); writeFileSync(join(src, f.target), f.content);
    }
    // step 2, word for word from the docs
    const doc = readFileSync(join(ROOT, "site-docs/src/content/docs/start/quickstart.md"), "utf8");
    writeFileSync(join(src, "main.ts"), doc.split("## 2. Draw it")[1].match(/```ts\n([\s\S]*?)```/)![1]);
    // the other charts, mounted the same way
    writeFileSync(join(src, "more.ts"), `import { mount } from "./chartreuse/lib/mount";\n` + IDS.slice(1).map((id, i) =>
      `import r${i} from "./chartreuse/charts/${id}/index";\nimport m${i} from "./chartreuse/charts/${id}/meta.json";\nimport d${i} from "./chartreuse/charts/${id}/data.json";\nmount(document.body, r${i}, { meta: m${i}, data: d${i} });\n`).join(""));
    writeFileSync(join(src, "env.d.ts"), `declare module "*.css";\n`);
    // Vite's vanilla-ts tsconfig (strict, no unused locals or parameters), minus options this TypeScript doesn't know
    writeFileSync(join(app, "tsconfig.json"), JSON.stringify({ compilerOptions: {
      target: "ES2022", module: "ESNext", lib: ["ES2022", "DOM", "DOM.Iterable"], skipLibCheck: true, types: [],
      moduleResolution: "bundler", allowImportingTsExtensions: true, resolveJsonModule: true, verbatimModuleSyntax: true,
      moduleDetection: "force", noEmit: true, strict: true, noUnusedLocals: true, noUnusedParameters: true, noFallthroughCasesInSwitch: true,
    }, include: ["src"] }));
    let out = "";
    try { execFileSync(join(ROOT, "node_modules/.bin/tsc"), ["-p", app], { encoding: "utf8" }); }
    catch (e) { out = String((e as { stdout?: string }).stdout ?? e); }
    assert.equal(out.replaceAll(app + "/", ""), "", "tsc errors in a fresh Vite app");
  } finally { rmSync(app, { recursive: true, force: true }); }
});
