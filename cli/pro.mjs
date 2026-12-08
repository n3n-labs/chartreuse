// Shared by the CLI commands: does this machine's GitHub login have Chartreuse Pro?
// Pro = read access to the private repo that buying Pro grants (CHARTREUSE_PRO_REPO). No server, no keys.
// The answer is cached for 7 days in ~/.config/chartreuse/pro.json so commands work offline after one check.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import { siteFrom } from "./site.mjs";
import { PRO_ON_SALE } from "./offer.mjs"; // free first: no price or Buy wording until CHARTREUSE_PRO_SALE=1

export const SITE = siteFrom(process.env.CHARTREUSE_URL); // the public site unless CHARTREUSE_URL says otherwise (cli/site.mjs)
export const PRO_REPO = process.env.CHARTREUSE_PRO_REPO || "n3n-labs/chartreuse-pro";
export const PRO_HELP = PRO_ON_SALE ? `This is part of Chartreuse Pro ($49 once): ${SITE}/pricing. After buying, accept the GitHub invite, then sign in with \`gh auth login\` (or set GITHUB_TOKEN).`
  : `This is part of Chartreuse Pro, which is not released yet, so its code is not available. Every chart is live to try at ${SITE}/charts; free charts of the same data type install now.`;
const CACHE = join(homedir(), ".config", "chartreuse", "pro.json");

export function ghToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  try { return execFileSync("gh", ["auth", "token"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; }
}

// Fetch a file from the Pro repo (raw). Throws with PRO_HELP when there is no access.
export async function proFile(path, token = ghToken()) {
  if (!token) throw new Error(PRO_HELP);
  const r = await fetch(`https://api.github.com/repos/${PRO_REPO}/contents/${path}`, { headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github.raw+json", "user-agent": "chartreuse-cli" } });
  if (r.status === 401 || r.status === 403 || r.status === 404) throw new Error(`No access to the Pro repo with this GitHub login. ${PRO_HELP}`);
  if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${path}; try again.`);
  return r.text();
}

export async function hasPro() {
  if (process.env.CHARTREUSE_PRO === "1") return true; // tests and local development only
  const token = ghToken(); if (!token) return false;
  try { const c = JSON.parse(readFileSync(CACHE, "utf8")); if (c.repo === PRO_REPO && Date.now() - c.at < 7 * 864e5) return c.pro; } catch {}
  let pro = false;
  try { const r = await fetch(`https://api.github.com/repos/${PRO_REPO}`, { headers: { authorization: `Bearer ${token}`, "user-agent": "chartreuse-cli" } }); pro = r.ok; } catch { return false; } // offline: not cached
  try { mkdirSync(dirname(CACHE), { recursive: true }); writeFileSync(CACHE, JSON.stringify({ repo: PRO_REPO, pro, at: Date.now() })); } catch {}
  return pro;
}
export const cacheExists = () => existsSync(CACHE);
