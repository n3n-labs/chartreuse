// Site analytics (docs/metrics.md): PostHog Cloud in cookieless mode, so no cookies, no local or session storage for
// analytics and no consent banner. Off when VITE_POSTHOG_KEY is unset, on localhost, and for Neha's own visits
// (open any page once with ?internal=1; ?internal=0 undoes it). Events are object.action, snake_case.
// PostHog's library loads from its own CDN after the page is up and idle (the official snippet route), so the site bundle stays small.
import { useEffect, useRef } from "react";
import type { ChartMeta } from "./types";
import type { Hit } from "./search";

const KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const HOST = ((import.meta.env.VITE_POSTHOG_HOST as string | undefined) || "https://us.i.posthog.com").replace(/\/$/, "");

type PH = { init: (k: string, o: object) => void; capture: (e: string, p?: object) => void; register: (p: object) => void };
declare global { interface Window { posthog?: PH } }

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|.*\.localhost)$/;
function internal(): boolean {
  if (typeof location === "undefined") return true;
  const q = new URLSearchParams(location.search).get("internal");
  try { if (q === "1") localStorage.setItem("cr.internal", "1"); if (q === "0") localStorage.removeItem("cr.internal"); } catch {}
  let flag = q === "1"; try { flag ||= localStorage.getItem("cr.internal") === "1"; } catch {}
  return flag || LOCAL.test(location.hostname);
}
export const enabled = Boolean(KEY) && !internal();

// ---------- where this visit came from (first page of the visit, kept in memory only)
const AI = [["chatgpt.com", "chatgpt"], ["chat.openai.com", "chatgpt"], ["claude.ai", "claude"], ["perplexity.ai", "perplexity"], ["gemini.google.com", "gemini"],
  ["copilot.microsoft.com", "copilot"], ["chat.deepseek.com", "deepseek"], ["you.com", "you"], ["phind.com", "phind"], ["meta.ai", "meta_ai"], ["grok.com", "grok"]] as const;
const SEARCH = /(^|\.)(google|bing|duckduckgo|ecosia|yahoo|kagi|brave|startpage|baidu|yandex)\./;
const SOCIAL = /(^|\.)(x\.com|twitter\.com|t\.co|linkedin\.com|lnkd\.in|reddit\.com|news\.ycombinator\.com|bsky\.app|threads\.net|instagram\.com|facebook\.com|youtube\.com|substack\.com|mastodon\.)/;
export function classify(referrer: string, utmSource = ""): { referrer_domain: string; referrer_kind: string; ai_assistant?: string } {
  let domain = ""; try { domain = referrer ? new URL(referrer).hostname.replace(/^www\./, "") : ""; } catch {}
  const src = utmSource.toLowerCase(), ai = AI.find(([d, n]) => domain === d || domain.endsWith("." + d) || src === d || src === n);
  if (ai) return { referrer_domain: domain || src, referrer_kind: "ai_assistant", ai_assistant: ai[1] };
  if (src === "watermark") return { referrer_domain: domain, referrer_kind: "watermark" };
  if (!domain) return { referrer_domain: "", referrer_kind: src ? "campaign" : "direct" };
  if (typeof location !== "undefined" && domain === location.hostname) return { referrer_domain: domain, referrer_kind: "internal" };
  if (domain === "github.com" || domain.endsWith(".github.com")) return { referrer_domain: domain, referrer_kind: "github" };
  if (domain === "npmjs.com" || domain.endsWith(".npmjs.com")) return { referrer_domain: domain, referrer_kind: "npm" };
  if (SEARCH.test(domain)) return { referrer_domain: domain, referrer_kind: "search" };
  if (SOCIAL.test(domain)) return { referrer_domain: domain, referrer_kind: "social" };
  return { referrer_domain: domain, referrer_kind: "other" };
}
const landing = typeof location === "undefined" ? null : (() => {
  const q = new URLSearchParams(location.search), utm = Object.fromEntries(["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].map((k) => [k, (q.get(k) || "").slice(0, 100)]).filter(([, v]) => v));
  return { ...utm, ...classify(document.referrer, utm.utm_source), landing_path: location.pathname };
})();

// ---------- PostHog, loaded once, with a queue until it arrives
const queue: [string, object][] = [];
let ready = false;
function load() {
  if (!enabled || typeof document === "undefined") return;
  const s = document.createElement("script"); s.async = true; s.crossOrigin = "anonymous";
  s.src = HOST.replace(".i.posthog.com", "-assets.i.posthog.com") + "/static/array.js";
  s.onload = () => { const ph = window.posthog; if (!ph?.init) return;
    ph.init(KEY!, {
      api_host: HOST, defaults: "2026-08-30",
      cookieless_mode: "always",            // no cookies or storage; PostHog hashes the visit on its servers (enable it in project settings)
      persistence: "memory",                // belt and braces: nothing in cookies or storage even if a setting changes
      person_profiles: "identified_only",   // we never identify anyone
      capture_pageview: "history_change", capture_pageleave: true,
      autocapture: false,                   // only the events in docs/metrics.md
      disable_session_recording: true, disable_surveys: true,
      capture_exceptions: true,             // site JS errors (health)
      capture_performance: { web_vitals: true, network_timing: false },
      mask_all_text: true, mask_all_element_attributes: true,
    });
    if (landing) ph.register({ ...landing, site: "chartreuse" });
    ready = true; queue.splice(0).forEach(([e, p]) => ph.capture(e, p)); };
  document.head.appendChild(s);
}
// Speed (mobile LCP, 14 Dec): PostHog's 134 KB library waits until the page has loaded and the browser is idle, so it never
// competes with the first screen. A tap, key or scroll before then loads it at once; events wait in the queue meanwhile.
let started = false;
const start = () => { if (started) return; started = true; ["pointerdown", "keydown", "scroll"].forEach((e) => removeEventListener(e, start, true)); load(); };
const whenIdle = () => { if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 4000 }); else setTimeout(start, 2000); };
if (enabled) {
  ["pointerdown", "keydown", "scroll"].forEach((e) => addEventListener(e, start, { capture: true, passive: true, once: true }));
  if (document.readyState === "complete") whenIdle(); else addEventListener("load", whenIdle, { once: true });
}

/** Send one event. Strings are cut to 100 characters. Does nothing when analytics is off. */
export function track(event: string, props: Record<string, unknown> = {}) {
  if (!enabled) return;
  const p = Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined).map(([k, v]) => [k, typeof v === "string" ? v.slice(0, 100) : v]));
  if (ready && window.posthog) window.posthog.capture(event, p); else if (queue.length < 100) queue.push([event, p]);
}

export const chartProps = (m: ChartMeta) => ({ chart_id: m.id, family: m.family, tier: m.tier });

// ---------- search: one event when typing pauses, for the final query only
let searchTimer = 0, lastQuery = "";
export function trackSearch(q: string, hits: Hit[]) {
  clearTimeout(searchTimer); const query = q.trim().toLowerCase();
  if (!query || query === lastQuery) return;
  searchTimer = window.setTimeout(() => { lastQuery = query; const top = hits[0]?.meta;
    track("search.performed", { query: query.slice(0, 100), query_length: query.length, result_count: hits.length, zero_result: hits.length === 0,
      matched_family: top?.family, top_chart_id: top?.id, top_tier: top?.tier, top_why: hits[0]?.why }); }, 1200);
}

// ---------- chart frames: interactions read from the DOM, so ChartFrame needs no tracking code
// Each kind is sent once per chart per page view (except plays), so a scrub or a hover storm is one event.
const seen = new Set<string>();
function chartOf(el: Element): string | undefined {
  const art = el.closest("article.cr-card, article.cr-frame"); if (!art) return;
  const link = art.querySelector<HTMLAnchorElement>("a.cr-name")?.getAttribute("href");
  const m = (link || location.pathname).match(/^\/charts\/([a-z0-9-]+)/); return m?.[1];
}
function once(action: string, id: string, extra: object = {}) {
  const k = `${action}:${id}:${location.pathname}`; if (seen.has(k)) return; seen.add(k);
  track("chart.interacted", { chart_id: id, action, page: location.pathname, ...extra });
}
if (enabled && typeof document !== "undefined") {
  document.addEventListener("click", (e) => {
    const t = e.target as Element | null; if (!t?.closest) return;
    const id = chartOf(t);
    if (!id) return;
    const btn = t.closest("button"), label = (btn?.getAttribute("aria-label") || btn?.textContent || "").trim();
    if (btn && /^▶ Play$/.test(label)) track("chart.played", { chart_id: id, page: location.pathname });
    else if (btn && /^Read aloud$/.test(label)) once("read_aloud", id);
    else if (btn && /^Replay /.test(label)) once("replay", id);
    else if (t.closest(".cr-viz")) once("select_mark", id);
  }, { capture: true });
  document.addEventListener("input", (e) => { const t = e.target as Element | null; if (t?.matches?.(".cr-bar input[type=range]")) { const id = chartOf(t); if (id) once("scrub", id); } }, { capture: true });
  document.addEventListener("toggle", (e) => { const t = e.target as HTMLDetailsElement; if (t?.matches?.("details.cr-fold") && t.open) { const id = chartOf(t); if (id) once("details_opened", id); } }, { capture: true });
}

// ---------- look: one event per change of theme, tone, paper, pattern or dark/light
export function useTrackChange(name: string, value: Record<string, unknown>) {
  const first = useRef(true), key = JSON.stringify(value);
  useEffect(() => { if (first.current) { first.current = false; return; } track(name, value); }, [key]);
}
