// The licence Worker, with a fake R2 bucket and KV store and a stubbed Polar.
import test from "node:test";
import assert from "node:assert/strict";
import { handle, type Env } from "../worker/handler.ts";

const kv = new Map<string, string>();
const env = (over: Partial<Env> = {}): Env => ({
  PRO: { get: async (k) => (k === "r/archipelago.json" ? { text: async () => '{"name":"archipelago"}' } : null) },
  KV: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } },
  POLAR_TOKEN: "t", POLAR_ORG_ID: "org", POLAR_BENEFIT_ID: "ben", DAILY_LIMIT: "3", ...over });
const get = (path: string, key?: string, e = env()) => handle(new Request(`https://x${path}`, { headers: key ? { authorization: `Bearer ${key}` } : {} }), e);
const polar = (status: number, body: unknown) => { globalThis.fetch = (async () => new Response(JSON.stringify(body), { status })) as typeof fetch; };

test("no key: 401 with how to buy", async () => { const r = await get("/api/r/archipelago.json"); assert.equal(r.status, 401); assert.match((await r.json()).next, /pricing/); });
test("granted key gets the item", async () => { polar(200, { status: "granted", benefit_id: "ben" }); const r = await get("/api/r/archipelago.json", "GOOD-1"); assert.equal(r.status, 200); assert.equal((await r.json()).name, "archipelago"); });
test("revoked key: 403", async () => { polar(200, { status: "revoked", benefit_id: "ben" }); assert.equal((await get("/api/r/archipelago.json", "REVOKED-1")).status, 403); });
test("key for another product: 403", async () => { polar(200, { status: "granted", benefit_id: "other" }); assert.equal((await get("/api/r/archipelago.json", "OTHER-1")).status, 403); });
test("unknown key: 403", async () => { polar(404, {}); assert.equal((await get("/api/r/archipelago.json", "NOPE-1")).status, 403); });
test("Polar outage is not cached as a refusal", async () => { polar(500, {}); assert.equal((await get("/api/r/archipelago.json", "LATER-1")).status, 403);
  polar(200, { status: "granted", benefit_id: "ben" }); assert.equal((await get("/api/r/archipelago.json", "LATER-1")).status, 200); });
test("unknown chart: 404", async () => { polar(200, { status: "granted", benefit_id: "ben" }); assert.equal((await get("/api/r/nope.json", "GOOD-2")).status, 404); });
test("daily cap: 429 after the limit", async () => { polar(200, { status: "granted", benefit_id: "ben" }); const s = [];
  for (let i = 0; i < 4; i++) s.push((await get("/api/r/archipelago.json", "CAP-1")).status); assert.deepEqual(s, [200, 200, 200, 429]); });
test("check endpoint", async () => { const r = await handle(new Request("https://x/api/check", { method: "POST", body: JSON.stringify({ key: "DEV" }) }), env({ DEV_KEYS: "DEV" })); assert.deepEqual(await r.json(), { ok: true, plan: "pro" }); });
