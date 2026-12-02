#!/usr/bin/env node
// Daily numbers that live outside the site and the CLI, sent to PostHog as events (docs/metrics.md, "Sources outside PostHog").
// Run by .github/workflows/metrics.yml every morning; safe to run again (each event has a fixed uuid, so PostHog keeps one).
//   node scripts/metrics-sync.mjs [--dry-run] [--date YYYY-MM-DD] [--package chartreuse] [--repo owner/name] [--pro-repo owner/name] [--days 35]
// Sources, each skipped with a log line when its secret or the thing itself is missing:
//   npm      api.npmjs.org downloads (public)                         -> snapshot.daily {source: "npm"}
//   github   repo stars/forks/watchers (public), traffic views,
//            clones, referrers, paths (GITHUB_TOKEN, push access)     -> snapshot.daily {source: "github" | "github_referrer" | "github_path"}
//   pro repo collaborators and pending invites (GITHUB_TOKEN, admin)  -> snapshot.daily {source: "github_pro"}
//   polar    orders and refunds (POLAR_TOKEN, orders:read)            -> order.paid, order.refunded, snapshot.daily {source: "polar"}
// Env: POSTHOG_KEY (project key), POSTHOG_HOST (default https://us.i.posthog.com), GITHUB_TOKEN, POLAR_TOKEN, POLAR_API (sandbox: https://sandbox-api.polar.sh).
// No personal data: Polar orders become amounts, currency, country, product and UTM tags; never names, emails or customer ids.
import { createHash } from "node:crypto";

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); const eq = argv.find((a) => a.startsWith(`--${k}=`)); return eq ? eq.split("=")[1] : i >= 0 ? argv[i + 1] : d; };
const DRY = argv.includes("--dry-run") || !process.env.POSTHOG_KEY;
const DATE = opt("date", new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10)); // two days ago, UTC: npm and GitHub traffic are final by then
const PKG = opt("package", "chartreuse"), REPO = opt("repo", "neha-nupoor/chartreuse"), PRO_REPO = opt("pro-repo", process.env.CHARTREUSE_PRO_REPO || "neha-nupoor/chartreuse-pro");
const DAYS = Number(opt("days", 35));
const GH = process.env.GITHUB_TOKEN, POLAR = process.env.POLAR_TOKEN, POLAR_API = (process.env.POLAR_API || "https://api.polar.sh").replace(/\/$/, "");
const HOST = (process.env.POSTHOG_HOST || "https://us.i.posthog.com").replace(/\/$/, "");
const DISTINCT = "chartreuse-metrics-sync";

const log = (...a) => console.error("metrics-sync:", ...a);
const uuid = (...parts) => { const h = createHash("sha256").update(parts.join("|")).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; };
const noon = `${DATE}T12:00:00Z`;
const snap = (source, props, key = "") => ({ event: "snapshot.daily", uuid: uuid("snapshot", source, key, DATE), distinct_id: DISTINCT, timestamp: noon,
  properties: { source, date: DATE, ...props, $process_person_profile: false, $geoip_disable: true, $lib: "chartreuse-metrics-sync" } });

async function getJson(url, headers = {}) {
  const r = await fetch(url, { headers: { "user-agent": "chartreuse-metrics-sync", ...headers }, signal: AbortSignal.timeout(20000) });
  const body = await r.json().catch(() => null);
  return { ok: r.ok, status: r.status, body };
}
const gh = (path, auth = GH) => getJson(`https://api.github.com${path}`, { accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", ...(auth ? { authorization: `Bearer ${auth}` } : {}) });

// ---------- npm
async function npm() {
  const day = await getJson(`https://api.npmjs.org/downloads/point/${DATE}/${PKG}`);
  if (!day.ok) { log(`npm: skipped (${day.status}: ${day.body?.error || "no data"} for "${PKG}")`); return []; }
  const end = new Date(`${DATE}T00:00:00Z`), start = new Date(end.getTime() - 6 * 864e5).toISOString().slice(0, 10);
  const week = await getJson(`https://api.npmjs.org/downloads/point/${start}:${DATE}/${PKG}`);
  return [snap("npm", { package: PKG, downloads_day: day.body.downloads, downloads_7d: week.ok ? week.body.downloads : undefined })];
}

// ---------- GitHub: public counts, then traffic with a token
async function github() {
  const repo = await gh(`/repos/${REPO}`);
  if (!repo.ok) { log(`github: skipped (${repo.status} for ${REPO}${GH ? "" : "; no GITHUB_TOKEN, public data only"})`); return []; }
  const r = repo.body, out = [];
  const props = { repo: REPO, stars: r.stargazers_count, forks: r.forks_count, watchers: r.subscribers_count, open_issues: r.open_issues_count };
  if (!GH) { log("github: no GITHUB_TOKEN, so no traffic (views, clones, referrers); stars and forks only"); out.push(snap("github", props)); return out; }
  const [views, clones, refs, paths] = await Promise.all(["views?per=day", "clones?per=day", "popular/referrers", "popular/paths"].map((p) => gh(`/repos/${REPO}/traffic/${p}`)));
  const onDay = (list) => (list || []).find((x) => String(x.timestamp).startsWith(DATE)) || { count: 0, uniques: 0 };
  if (views.ok) { const d = onDay(views.body.views); Object.assign(props, { views_day: d.count, view_uniques_day: d.uniques, views_14d: views.body.count, view_uniques_14d: views.body.uniques }); }
  else log(`github: traffic views ${views.status} (the token needs push access to ${REPO})`);
  if (clones.ok) { const d = onDay(clones.body.clones); Object.assign(props, { clones_day: d.count, clone_uniques_day: d.uniques, clones_14d: clones.body.count }); }
  out.push(snap("github", props));
  if (refs.ok) for (const x of refs.body || []) out.push(snap("github_referrer", { repo: REPO, referrer: x.referrer, count_14d: x.count, uniques_14d: x.uniques }, x.referrer));
  if (paths.ok) for (const x of (paths.body || []).slice(0, 10)) out.push(snap("github_path", { repo: REPO, path: x.path, count_14d: x.count, uniques_14d: x.uniques }, x.path));
  return out;
}

// ---------- the private Pro repo: buyers who accepted the invite, and invites still waiting (counts only)
async function proRepo() {
  if (!GH) { log("github_pro: skipped (no GITHUB_TOKEN)"); return []; }
  const count = async (path) => { let n = 0; for (let page = 1; page < 50; page++) { const r = await gh(`${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`); if (!r.ok) return r.ok === false && page === 1 ? null : n; n += r.body.length; if (r.body.length < 100) return n; } return n; };
  const collaborators = await count(`/repos/${PRO_REPO}/collaborators?affiliation=direct`), pending = await count(`/repos/${PRO_REPO}/invitations`);
  if (collaborators === null) { log(`github_pro: skipped (no admin access to ${PRO_REPO})`); return []; }
  return [snap("github_pro", { repo: PRO_REPO, collaborators, pending_invites: pending ?? undefined })];
}

// ---------- Polar: orders of the last DAYS days (refunds can come later), one event each, plus the day's totals
async function polar() {
  if (!POLAR) { log("polar: skipped (no POLAR_TOKEN)"); return []; }
  const since = new Date(Date.now() - DAYS * 864e5).toISOString(), orders = [];
  for (let page = 1; page < 100; page++) {
    const r = await getJson(`${POLAR_API}/v1/orders/?limit=100&page=${page}&sorting=-created_at&created_after=${encodeURIComponent(since)}`, { authorization: `Bearer ${POLAR}`, accept: "application/json" });
    if (!r.ok) { log(`polar: ${r.status} on page ${page}${page === 1 ? "; skipped" : ""}`); if (page === 1) return []; break; }
    orders.push(...r.body.items); if (page >= (r.body.pagination?.max_page ?? 1)) break;
  }
  const out = [], day = { orders: 0, gross_cents: 0, net_cents: 0, tax_cents: 0, fee_cents: 0, refunded_cents: 0 };
  for (const o of orders) {
    if (!["paid", "refunded", "partially_refunded"].includes(o.status)) continue;
    const md = o.metadata || {}, oid = createHash("sha256").update(String(o.id)).digest("hex").slice(0, 16);
    const props = { order: oid, product: o.product?.name, currency: o.currency, country: o.billing_address?.country || "unknown",
      gross_cents: o.total_amount, net_cents: o.net_amount, tax_cents: o.tax_amount, fee_cents: o.platform_fee_amount, refunded_cents: o.refunded_amount,
      utm_source: md.utm_source || "none", utm_medium: md.utm_medium, utm_campaign: md.utm_campaign, utm_content: md.utm_content,
      checkout_ref: typeof md.reference_id === "string" ? md.reference_id.slice(0, 40) : undefined,
      $process_person_profile: false, $geoip_disable: true, $lib: "chartreuse-metrics-sync" };
    out.push({ event: "order.paid", uuid: uuid("order.paid", o.id), distinct_id: `order_${oid}`, timestamp: o.created_at, properties: props });
    if (o.refunded_amount > 0) out.push({ event: "order.refunded", uuid: uuid("order.refunded", o.id, o.refunded_amount), distinct_id: `order_${oid}`, timestamp: o.modified_at || o.created_at, properties: props });
    if (String(o.created_at).startsWith(DATE)) { day.orders++; day.gross_cents += o.total_amount || 0; day.net_cents += o.net_amount || 0; day.tax_cents += o.tax_amount || 0; day.fee_cents += o.platform_fee_amount || 0; day.refunded_cents += o.refunded_amount || 0; }
  }
  out.push(snap("polar", { ...day, orders_in_window: orders.length, window_days: DAYS }));
  return out;
}

async function main() {
  const batch = [];
  for (const [name, f] of [["npm", npm], ["github", github], ["github_pro", proRepo], ["polar", polar]]) {
    try { const ev = await f(); batch.push(...ev); log(`${name}: ${ev.length} event${ev.length === 1 ? "" : "s"}`); } catch (e) { log(`${name}: failed (${e.name}: ${String(e.message).slice(0, 120)}); skipped`); }
  }
  for (const e of batch) for (const k of Object.keys(e.properties)) if (e.properties[k] === undefined) delete e.properties[k];
  if (DRY) { log(`dry run${process.env.POSTHOG_KEY ? "" : " (no POSTHOG_KEY)"}: would send ${batch.length} events to ${HOST}/batch/`); console.log(JSON.stringify({ api_key: process.env.POSTHOG_KEY ? "<POSTHOG_KEY>" : "<unset>", batch }, null, 2)); return; }
  if (!batch.length) { log("nothing to send"); return; }
  const r = await fetch(`${HOST}/batch/`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ api_key: process.env.POSTHOG_KEY, historical_migration: false, batch }), signal: AbortSignal.timeout(20000) });
  log(`sent ${batch.length} events: ${r.status}`); if (!r.ok) process.exitCode = 1;
}
main();
