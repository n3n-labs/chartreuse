// Chartreuse Pro licence Worker (Cloudflare). Serves Pro registry items from a private R2 bucket to licence holders.
//   GET  /api/r/<id>.json   Authorization: Bearer <licence key>   -> the item (shadcn registry-item JSON)
//   POST /api/check         { key }                                -> { ok, plan? } (for the CLI's `login`)
// A key is checked with Polar (POST /v1/license-keys/validate, organisation token) and the answer cached for an hour.
// Usage: unlimited projects and installs; a per-key daily cap (DAILY_LIMIT, default 1000 items) stops a key being
// shared publicly or scraped. No per-chart metering.
// Env: PRO (R2 bucket), KV (KV namespace: cache + counters), POLAR_TOKEN, POLAR_ORG_ID, POLAR_BENEFIT_ID (optional),
//      POLAR_API (default https://api.polar.sh; sandbox: https://sandbox-api.polar.sh), DEV_KEYS (comma list, tests only).
export type Bucket = { get(key: string): Promise<{ text(): Promise<string> } | null> };
export type Store = { get(key: string): Promise<string | null>; put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void> };
export type Env = { PRO: Bucket; KV: Store; POLAR_TOKEN?: string; POLAR_ORG_ID?: string; POLAR_BENEFIT_ID?: string; POLAR_API?: string; DEV_KEYS?: string; DAILY_LIMIT?: string };

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, POST, OPTIONS" };
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: { "content-type": "application/json", ...CORS, ...extra } });
const BUY = "Get a Pro licence at /pricing, then send it as 'Authorization: Bearer <key>' (CLI: npx chartreuse login <key>).";

async function sha(s: string) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join(""); }

export async function checkKey(key: string, env: Env): Promise<{ ok: boolean; why?: string }> {
  if (!key || key.length > 200) return { ok: false, why: "no key" };
  if (env.DEV_KEYS && env.DEV_KEYS.split(",").map((k) => k.trim()).includes(key)) return { ok: true };
  const id = `key:${await sha(key)}`, cached = await env.KV.get(id);
  if (cached) return JSON.parse(cached);
  if (!env.POLAR_TOKEN || !env.POLAR_ORG_ID) return { ok: false, why: "licence checks are not set up yet" };
  const r = await fetch(`${env.POLAR_API || "https://api.polar.sh"}/v1/license-keys/validate`, { method: "POST",
    headers: { authorization: `Bearer ${env.POLAR_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify({ key, organization_id: env.POLAR_ORG_ID }) });
  let res: { ok: boolean; why?: string };
  if (r.ok) { const k = await r.json() as { status?: string; benefit_id?: string };
    res = k.status !== "granted" ? { ok: false, why: `licence is ${k.status}` }
      : env.POLAR_BENEFIT_ID && k.benefit_id !== env.POLAR_BENEFIT_ID ? { ok: false, why: "this key is for another product" } : { ok: true };
  } else if (r.status === 404 || r.status === 422) res = { ok: false, why: "unknown key" };
  else return { ok: false, why: `licence check failed (${r.status}); try again` }; // never cache Polar outages
  await env.KV.put(id, JSON.stringify(res), { expirationTtl: res.ok ? 3600 : 300 });
  return res;
}

async function underCap(key: string, env: Env) {
  const day = new Date().toISOString().slice(0, 10), id = `use:${(await sha(key)).slice(0, 32)}:${day}`;
  const n = +(await env.KV.get(id) || 0) + 1, cap = +(env.DAILY_LIMIT || 1000);
  await env.KV.put(id, String(n), { expirationTtl: 172800 });
  return n <= cap;
}

export async function handle(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const key = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (url.pathname === "/api/check" && req.method === "POST") {
    const body = await req.json().catch(() => ({})) as { key?: string };
    const c = await checkKey(body.key || key, env); return json(c.ok ? { ok: true, plan: "pro" } : { ok: false, why: c.why }, c.ok ? 200 : 401);
  }
  const m = url.pathname.match(/^\/api\/r\/([a-z0-9-]+)\.json$/);
  if (!m || req.method !== "GET") return json({ error: "not found", routes: ["GET /api/r/<id>.json", "POST /api/check"] }, 404);
  const c = await checkKey(key, env);
  if (!c.ok) return json({ error: `Pro chart: ${c.why}.`, next: BUY }, key ? 403 : 401);
  if (!(await underCap(key, env))) return json({ error: "Daily install limit reached for this key; it resets at midnight UTC. Write to us if you need more." }, 429);
  const obj = await env.PRO.get(`r/${m[1]}.json`);
  if (!obj) return json({ error: `No Pro chart "${m[1]}". The list is at /r/index.json.` }, 404);
  return new Response(await obj.text(), { headers: { "content-type": "application/json", "cache-control": "private, no-store", ...CORS } });
}

export default { fetch: handle };
