// Build the one-click MCP bundle (MCPB, formerly DXT) for Claude Desktop: dist-mcpb/chartreuse-<version>.mcpb.
// The bundle carries the already-bundled stdio server (dist-node/mcp.mjs, no dependencies), so it runs on the host's own
// Node with no npx or network install. Its tools read the catalogue from chartreuse.dev, as `npx chartreuse@0.1.6 mcp` does.
// Usage: npm run pack:mcpb. With --site (the last step of npm run build) it also copies the bundle to dist/chartreuse.mcpb,
// served at https://chartreuse.dev/chartreuse.mcpb for the docs' one-click link.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(root + "package.json", "utf8"));
const manifest = JSON.parse(readFileSync(root + "mcpb/manifest.json", "utf8"));
if (manifest.version !== pkg.version) throw new Error(`mcpb/manifest.json is ${manifest.version}, package.json is ${pkg.version}`);
if (!existsSync(root + "dist-node/mcp.mjs")) throw new Error("dist-node/mcp.mjs is missing: run npm run build:node first");

const stage = root + "dist-mcpb/stage/";
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage + "server", { recursive: true });
writeFileSync(stage + "manifest.json", JSON.stringify(manifest, null, 2) + "\n");
cpSync(root + "mcpb/icon.png", stage + "icon.png");
cpSync(root + "dist-node/mcp.mjs", stage + "server/index.mjs");
cpSync(root + "LICENSE", stage + "LICENSE");
// The server reads its version from ../package.json (telemetry and serverInfo); keep only what it needs.
writeFileSync(stage + "package.json", JSON.stringify({ name: pkg.name, version: pkg.version, type: "module", license: pkg.license }, null, 2) + "\n");

const out = root + `dist-mcpb/chartreuse-${pkg.version}.mcpb`;
execFileSync("npx", ["-y", "@anthropic-ai/mcpb@2.1.2", "pack", stage, out], { stdio: "inherit" });
if (process.argv.includes("--site")) { mkdirSync(root + "dist", { recursive: true }); cpSync(out, root + "dist/chartreuse.mcpb"); }
console.log("pack-mcpb: " + out);
