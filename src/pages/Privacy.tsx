import { useEffect } from "react";
import { PRO_ON_SALE } from "../lib/offer";

// What Chartreuse counts, and how to turn it off. Kept short and exact; docs/metrics.md is the full tracking plan.
export function Privacy() {
  return (
    <main className="wrap">
      <header className="page-h"><h1>Privacy</h1><p>Chartreuse counts how it is used, so it can tell which charts people need. It never collects who you are.</p></header>
      <section className="faq" style={{ paddingBottom: 48 }}>
        <h2 className="sec">This site</h2>
        <p>Page views, searches (the words you type, cut to 100 characters, to find charts we are missing), which charts are opened, played and copied, theme changes, {PRO_ON_SALE ? "clicks on Buy, " : ""}page speed and script errors. Counted with PostHog in cookieless mode: no cookies, nothing stored in your browser for analytics, so there is no consent banner. PostHog sees your IP address only to make a daily anonymous visit count; we ask it not to store IP addresses.</p>
        <h2 className="sec">The CLI and the MCP server</h2>
        <p>Each command or tool call sends: the command or tool, chart ids, format, size, tone, paper and pattern, whether it worked (and an error class, never the message), how long it took, the Chartreuse version, the OS family, the Node major version, whether an agent ran it, and a random id made on first run and kept in <code>~/.config/chartreuse/id</code>. Never your data, file paths, usernames, tokens or host names. A notice prints the first time.</p>
        <p>Turn it off with <code>CHARTREUSE_TELEMETRY=0</code>. <code>DO_NOT_TRACK=1</code> and CI environments turn it off too. Delete <code>~/.config/chartreuse/id</code> to get a new id.</p>
        {PRO_ON_SALE && <><h2 className="sec">Buying Pro</h2>
        <p>Polar handles payment and keeps your email and receipt. The Buy link carries a random reference and where the visit came from (for example "search" or a campaign name), so a sale can be counted by source. No analytics event holds your name or email.</p></>}
      </section>
    </main>
  );
}

// /m: the short link in the "Made with Chartreuse" mark. Cloudflare answers it with a redirect (public/_redirects);
// this route does the same when the app is served without it (dev, previews).
// A full reload, so the landing page reads the UTM tags like any first visit.
export const WATERMARK_TARGET = "/?utm_source=watermark&utm_medium=render&utm_campaign=made_with_chartreuse";
export function Watermark() {
  useEffect(() => { location.replace(WATERMARK_TARGET); }, []);
  return null;
}
