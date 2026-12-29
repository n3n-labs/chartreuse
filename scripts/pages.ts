// Static HTML for search engines and answer-time agents, which read pages without running JavaScript. Runs after
// `vite build` and writes into dist/, using dist/index.html as the template, so the app still loads and takes over:
//   /                      index.html (home)            /charts           charts.html (every chart, by data type)
//   /charts/<id>           charts/<id>.html
//   /for/<type>/           for/<type>/index.html: "Animated charts for <plain label>", when to use each
//   /guides/animated-charts-for-video/                  /compare/         Chartreuse vs D3, ECharts, Recharts, Chart.js, Vega-Lite, Plot, AntV, Flourish, Datawrapper
//   /log/ and /log/<slug>/ the public build log (scripts/log.ts, posts in log/*.md), plus /log/rss.xml
//   sitemap.xml, robots.txt (AI crawlers allowed)
// Every page gets a <title>, meta description, canonical, Open Graph tags and JSON-LD. The base address is the
// public site (cli/site.mjs); CHARTREUSE_SITE overrides it.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { siteFrom } from "../cli/site.mjs";
import { FAMILIES } from "../src/lib/types.ts";
import { loadAll } from "./catalog.ts";
import { chartCount } from "./chart-count.ts";
const N = chartCount();
import { toTables, tableHtml } from "../src/lib/table.ts";
import { fmt } from "../src/lib/fmt.ts";
import { POPULAR } from "../src/lib/popular.ts";
import { loadPosts, logPages, writeLogFiles } from "./log.ts";

const ROOT = new URL("..", import.meta.url).pathname, DIST = join(ROOT, "dist");
// other names people search for, by chart id (CMO, chartreuse-hq drafts/seo-copy-2026-12-08.md)
const ALIASES: Record<string, string[]> = JSON.parse(readFileSync(join(ROOT, "scripts/aliases.json"), "utf8"));
export const aliasesFor = (id: string, cn: string) => (ALIASES[id] ?? []).filter((a) => a.toLowerCase() !== cn.toLowerCase());
const orList = (xs: string[]) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`;
const SITE = siteFrom(process.env.CHARTREUSE_SITE); // the public site unless CHARTREUSE_SITE says otherwise (cli/site.mjs)
const REPO = "https://github.com/n3n-labs/chartreuse";
const GH_PATH = "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8Z"; // src/components/GitHub.tsx

type Meta = { mobile?: "works" | "adapts" | "desktop"; mobileNote?: string; ratios?: string[]; bestRatio?: string; id: string; name: string; family: string; tier: "free"; summary: string; title: string; subtitle: string; howToRead: string;
  useWhen: string[]; avoidWhen: string[]; fields: { name: string; type: string; description: string }[]; interactions: string[]; motion: string; sound: string;
  tags: string[]; source: { title: string; publisher: string; url: string; license: string; retrieved: string }; note?: string };

export const esc = (s: unknown) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ld = (o: unknown) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
const famName = (id: string) => FAMILIES.find((f) => f.id === id)?.name ?? id;
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const ul = (xs: string[]) => `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
// meta description: whole words, at most n characters (search results cut near 155)
export const clip = (s: string, n = 155) => { const t = s.replace(/\s+/g, " ").trim(); if (t.length <= n) return t; const c = t.slice(0, n - 1); return c.slice(0, Math.max(c.lastIndexOf(" "), n * 0.6)).replace(/[\s,.;:(]+$/, "") + "…"; };
// "Sankey" -> "Sankey chart"; names that already say what they are keep their name ("World choropleth map")
export const chartName = (name: string) => /\b(chart|map|diagram|plot|graph|table|matrix|race|tree|cloud|stripes|gauge|calendar|timeline|grid|treemap|heatmap|histogram)s?$/i.test(name) ? name : `${name} chart`;
const crumbs = (items: [string, string][]) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + path })) });
const tierLabel = (_m: Meta) => "Free (MIT)"; // every chart is free and open source (Neha 2026-12-07)

export type Page = { path: string; file: string; title: string; description: string; body: string; jsonld: unknown[]; type?: string; extraHead?: string };

// ---------- shared chrome (the same classes the app uses, so the page looks right before the app takes over)
// The top bar as the app draws it (Top in src/main.tsx, with sound off and the dark theme's "Light" switch), so the first paint
// already looks like the page the app takes over: same height, same links, the phone Menu. Keep the two in step.
const REPO_LINKS = `<a class="cr-sm-docs" href="${REPO}" rel="noopener">GitHub</a>`;
const nav = (_total: number, path = "") => `<div class="cr-top"><div class="wrap"><a href="/" class="cr-logo"><i aria-hidden="true"></i>Chartreuse</a><button type="button" class="cr-say" aria-label="Hear how to say Chartreuse: shar-TROOZ" title="How to say it: shar-TROOZ (/ʃɑːrˈtruːz/)"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 6h3l4-3v10l-4-3H2z" fill="currentColor"></path><path d="M11 5.5a3.5 3.5 0 0 1 0 5M12.8 3.5a6 6 0 0 1 0 9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"></path></svg></button>
<nav class="cr-nav cr-fold-nav" id="cr-nav"><a href="/"${path === "/" || path === "/charts" ? ' class="active" aria-current="page"' : ""}>Home</a><a href="/studio">Studio</a><a href="/docs/agents/">For agents</a><a class="cr-sm-docs" href="/docs/">Docs</a><a class="cr-sm-docs" href="/docs/start/quickstart/">Quickstart</a><a class="cr-sm-docs" href="/docs/agents/mcp/">MCP server</a><a class="cr-sm-docs" href="/docs/agents/skill/">Agent skill</a>${REPO_LINKS}</nav>
<span class="cr-spacer"></span><a class="cr-chip cr-docs-btn" href="/docs/">Docs</a><a class="cr-chip cr-gh-icon" href="${REPO}" rel="noopener" aria-label="Chartreuse on GitHub" title="GitHub"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor"><path d="${GH_PATH}"></path></svg></a><a class="cr-chip cr-gh-star" href="${REPO}?utm_source=header" rel="noopener" title="Star on GitHub">★<span class="cr-long"> Star on GitHub</span></a>
<button type="button" class="cr-chip cr-sound" aria-pressed="false" aria-label="Sound off">♪<span class="cr-long"> Sound off</span></button><button type="button" class="cr-chip" aria-label="Switch to light">☀<span class="cr-long"> Light</span></button><button type="button" class="cr-chip cr-menu" aria-expanded="false" aria-controls="cr-nav">Menu</button></div></div>`;
const foot = `<footer class="foot wrap">Chartreuse · charts with motion and sound, for people and agents · every example uses real public data with its source ·
<a href="/guides/animated-charts-for-video/">Animated charts for video</a> · <a href="/guides/d3-alternative/">D3 alternative</a> · <a href="/guides/chartjs-alternative/">Chart.js alternative</a> · <a href="/guides/beautiful-charts/">Beautiful charts</a> · <a href="/guides/economist-style-charts/">Economist-style charts</a> · <a href="/guides/charts-like-claude/">Charts like Claude makes</a> · <a href="/compare/">Compare</a> · <a href="/log/">Blog</a> · <a href="/docs/">Docs</a> · <a href="/llms.txt">llms.txt</a> · <a href="/catalog.json">catalog.json</a><br><span class="cr-star-line">Made a chart you like? A star helps: <a href="${REPO}?utm_source=footer" rel="noopener">github.com/n3n-labs/chartreuse</a></span></footer>`;
const famLinks = (except = "") => `<ul>${FAMILIES.filter((f) => f.id !== except).map((f) => `<li><a href="/for/${f.id}/">${esc(f.name)}</a>: ${esc(f.blurb)}</li>`).join("")}</ul>`;
const installBlock = (id: string) => `<pre><code>npx chartreuse@0.1.6 add ${esc(id)}</code></pre>
<pre><code>import "./chartreuse/chartreuse.css";
import { mount } from "./chartreuse/lib/mount";
import render from "./chartreuse/charts/${esc(id)}/index";
import meta from "./chartreuse/charts/${esc(id)}/meta.json";
mount(document.getElementById("chart"), render, { meta, data: yourRows });</code></pre>`;
const chartItem = (m: Meta) => `<li><a href="/charts/${m.id}"><b>${esc(m.name)}</b></a> · ${esc(tierLabel(m))}. ${esc(m.summary)} <em>Use it when</em> ${esc(lower(m.useWhen[0]))}.</li>`;
const org = { "@type": "Person", name: "Neha Nupoor" };

// the example's data as an HTML table, so agents and search engines can read the numbers (first 300 rows of each table)
export const dataTable = (m: Meta & { __data?: unknown }) => m.__data === undefined ? "" : `<h3>Data</h3><div class="cr-table" role="region" tabindex="0" aria-label="Data table: ${esc(m.title)}">${
  tableHtml(toTables(m.__data, m as never, 300), `${m.title}. Source: ${m.source.publisher}, ${m.source.title}`, fmt, { more: `/charts/${m.id}.data.json` })}</div>`;

// ---------- pages
// The common name people search for, when the chart's own name differs ("Sorted bars" is what people call a bar chart).
// Ranked by search demand, 15 Dec 2026 (Google autocomplete + Wikipedia views; chartreuse-hq roadmap/keywords.md "Demand").
const SEARCH: Record<string, string> = { "sorted-bars": "Bar chart", "line-crosshair": "Line chart", donut: "Donut and pie chart", gantt: "Gantt chart",
  "event-timeline": "Timeline chart", "force-network": "Network graph", "correlation-heatmap": "Heatmap", "stacked-bars": "Stacked bar chart",
  "grouped-bars": "Grouped bar chart", scatter: "Scatter plot", bubble: "Bubble chart", radar: "Radar chart", histogram: "Histogram",
  "box-plot": "Box plot", "world-choropleth": "Choropleth map", funnel: "Funnel chart", waterfall: "Waterfall chart", sunburst: "Sunburst chart",
  area: "Area chart", treemap: "Treemap", "calendar-quilt": "Calendar heatmap", sankey: "Sankey diagram", "bar-race": "Bar chart race" };
function chartPage(m: Meta, all: Meta[]): Page {
  const fam = FAMILIES.find((f) => f.id === m.family)!, same = all.filter((c) => c.family === m.family && c.id !== m.id).slice(0, 12);
  const cn = chartName(m.name), aka = aliasesFor(m.id, cn);
  const desc = clip(`${cn}${aka.length ? ` (also called ${orList(aka.slice(0, 3))})` : ""}: ${lower(m.summary)} Free, MIT, with code and real data.`);
  const body = `<main class="wrap static">
<header class="page-h"><p style="font:500 13px var(--f-mono)"><a href="/for/${fam.id}/">${esc(fam.name)}</a> / ${esc(m.name)}</p><h1>${esc(cn)}</h1>${aka.length ? `<p class="aka">Also called ${esc(orList(aka.slice(0, 2)))}.</p>` : ""}<p>${esc(m.summary)}</p></header>
<div class="two"><section class="cr-frame"><p class="cr-eyebrow">${esc(tierLabel(m))} · ${esc(fam.name)} · <span title="${esc(m.mobileNote ?? "")}">${m.mobile === "works" ? "Works on mobile" : m.mobile === "adapts" ? "Adapts to mobile" : "Not recommended for mobile"}</span></p><h2 class="cr-title">${esc(m.title)}</h2><p class="cr-sub">${esc(m.subtitle)}</p>
<p>${esc(m.howToRead)}</p><p>On phones: ${m.mobile === "works" ? "works on mobile" : m.mobile === "adapts" ? "adapts to mobile with its own phone layout" : "best on a wider screen"}${m.mobileNote ? ` (${esc(m.mobileNote)})` : ""}. Video formats: ${m.ratios?.length ? `${esc(m.ratios.join(", "))}, best ${esc(m.bestRatio ?? "")}` : "best kept to the page"}.</p><p>Motion: ${esc(m.motion)}</p><p>Sound: ${esc(m.sound)} Sound is off until the viewer turns it on.</p>
<p>Source: <a href="${esc(m.source.url)}">${esc(m.source.title)}</a>, ${esc(m.source.publisher)} (${esc(m.source.license)}), retrieved ${esc(m.source.retrieved)}.${m.note ? ` ${esc(m.note)}` : ""}</p>
${dataTable(m)}</section>
<aside class="side"><div class="getcode"><b>Get the code</b><p>Free and open source (MIT). Installs as source you own.</p><code>npx chartreuse@0.1.6 add ${esc(m.id)}</code></div>
${aka.length > 2 ? `<div><b>Also called</b><p>${esc(aka.join(", "))}</p></div>` : ""}<div><b>Use it when</b>${ul(m.useWhen)}</div><div><b>Avoid it when</b>${ul(m.avoidWhen)}</div>
<div><h2 class="sec" style="font-size:inherit">How to make ${/^[aeiou]/i.test(cn) ? "an" : "a"} ${esc(cn)}</h2><p>Install it as source, then pass rows with the fields below. Works in plain JavaScript, React, Vue or Svelte.</p>${installBlock(m.id)}<p>As a video: <code>npx chartreuse@0.1.6 render ${esc(m.id)} --data rows.csv --format mp4</code>.</p></div>
<div><b>Fields</b><ul>${m.fields.map((f) => `<li><code>${esc(f.name)}</code> (${esc(f.type)}): ${esc(f.description)}</li>`).join("")}</ul>${(m as { needs?: string }).needs ? `<p><b>Data it needs:</b> ${esc((m as { needs?: string }).needs!)}</p>` : ""}</div>
<div><b>Interactions</b>${ul(m.interactions)}</div>
<div><a href="/charts/${m.id}.md">Markdown for agents</a> · <a href="/charts/${m.id}.json">full manifest</a> · <a href="/charts/${m.id}.data.json">example data</a></div>
<div><b>More ${esc(fam.name.toLowerCase())}</b><ul>${same.map((c) => `<li><a href="/charts/${c.id}">${esc(c.name)}</a></li>`).join("")}</ul></div></aside></div></main>`;
  const code = { "@context": "https://schema.org", "@type": "SoftwareSourceCode", name: `${cn} (Chartreuse)`, ...(aka.length ? { alternateName: aka } : {}), description: m.summary, url: `${SITE}/charts/${m.id}`,
    programmingLanguage: ["TypeScript", "JavaScript"], runtimePlatform: "Web browser", codeRepository: REPO, keywords: m.tags.join(", "), author: org,
    license: "https://opensource.org/licenses/MIT", isAccessibleForFree: true };
  return { path: `/charts/${m.id}`, file: `charts/${m.id}.html`, title: SEARCH[m.id] ? `${SEARCH[m.id]} in JavaScript: ${m.name.toLowerCase()} example and D3 code · Chartreuse` : `${cn} in JavaScript: D3 example, when to use it and code · Chartreuse`, description: desc, body,
    jsonld: [code, crumbs([["Charts", "/charts"], [fam.name, `/for/${fam.id}/`], [cn, `/charts/${m.id}`]])], extraHead: `<link rel="alternate" type="text/markdown" href="/charts/${m.id}.md" />` };
}

function familyPage(f: (typeof FAMILIES)[number], all: Meta[]): Page {
  const cs = all.filter((m) => m.family === f.id);
  const label = lower(f.name), ex = cs[0];
  const body = `<main class="wrap static">
<header class="page-h"><p style="font:500 13px var(--f-mono)"><a href="/charts">All charts</a> / ${esc(f.name)}</p><h1>Animated charts for ${esc(label)}</h1>
<p>${esc(f.blurb)} Chartreuse has ${cs.length} chart types for this data, all free and open source (MIT). Each is live with real public data, moves once when it scrolls into view, and can play sound if the viewer turns it on.</p></header>
<section class="side" style="padding-block:24px 8px"><h2 class="sec">What this data looks like</h2>
<p>${esc(f.blurb)} A typical table for it, from the ${esc(ex.name.toLowerCase())} example:</p>
<ul>${ex.fields.map((x) => `<li><code>${esc(x.name)}</code> (${esc(x.type)}): ${esc(x.description)}</li>`).join("")}</ul>
<p>Not sure? Describe your data on the <a href="/">search page</a>, or let an agent call <code>suggest_charts</code> on the <a href="/llms.txt">MCP server</a> with a few rows.</p>
<h2 class="sec">The charts</h2><p>Every one installs with no account, and can be tried on its page first.</p><ul>${cs.map(chartItem).join("")}</ul>
<h2 class="sec">Use one</h2><p>Install it as source you own, then pass your own rows with the same fields.</p>${installBlock(ex.id)}
<p>For a video: <code>npx chartreuse@0.1.6 render ${esc(ex.id)} --data rows.csv --format mp4 --size 1080x1920</code>. See <a href="/guides/animated-charts-for-video/">animated charts for video</a>.</p>
<h2 class="sec">Other kinds of data</h2>${famLinks(f.id)}</section></main>`;
  const list = { "@context": "https://schema.org", "@type": "CollectionPage", name: `Animated charts for ${label}`, description: f.blurb, url: `${SITE}/for/${f.id}/`,
    mainEntity: { "@type": "ItemList", numberOfItems: cs.length, itemListElement: cs.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m.name, url: `${SITE}/charts/${m.id}` })) } };
  return { path: `/for/${f.id}/`, file: `for/${f.id}/index.html`, title: `Animated charts for ${label} · Chartreuse`,
    description: clip(`${cs.length} animated chart types for ${label}, all free (MIT). ${f.blurb} When to use each, with real data and the code.`), body,
    jsonld: [list, crumbs([["Charts", "/charts"], [f.name, `/for/${f.id}/`]])] };
}

function homePage(all: Meta[]): Page {
  // The hero is the app's own hero (Home in src/pages/Home.tsx, same classes and words), so its text is the first paint and the
  // page's largest paint on phones comes before any JavaScript runs (mobile LCP). Keep the two in step.
  const n = all.length;
  const body = `<main class="hm static"><section class="hero wrap hm-sec hm-hero"><div class="hm-hero-text"><h1>Chart<span>reuse</span></h1>
      <p class="hm-tag">Charts that move. Data you can hear.</p>
<div class="hm-hero-btns"><a class="cr-chip hm-primary" href="/studio/bar-race?tab=data">Try your data</a><a class="cr-chip" href="/charts">Browse charts</a><button type="button" class="cr-chip hm-copy">Copy agent prompt</button></div>
<div class="hm-install"><div class="hm-tabs" role="tablist" aria-label="Install">${["CLI", "shadcn", "MCP", "Skill"].map((l, i) => `<button type="button" role="tab" aria-selected="${i === 0}" class="cr-chip" aria-pressed="${i === 0}">${l}</button>`).join("")}</div><div class="hm-code" role="tabpanel"><pre><code>npx chartreuse@0.1.6 add bar-race</code></pre><button type="button" class="cr-chip hm-copy">Copy</button></div></div></div></section>
<section class="wrap hm-sec hm-find"><h2 class="sec">${n} open-source charts</h2><p class="hm-lede">Describe your data to find a chart, or let your AI agent pick one for you.</p><div class="families">${FAMILIES.map((f) => `<a class="fam" href="/for/${f.id}/"><b>${esc(f.name)}</b><span>${esc(f.blurb)}</span><em>${all.filter((m) => m.family === f.id).length} charts</em></a>`).join("")}</div>
<section class="wrap hm-try"><h2 class="sec">Popular charts</h2><nav class="hm-pop"><ul>${POPULAR.map(([id, name]) => `<li><a class="cr-chip" href="/charts/${id}">${esc(name)}</a></li>`).join("")}</ul></nav></section>
<section id="film" class="wrap"><h2 class="sec">Make video explainers</h2><p><a href="/examples/chartreuse-studio.mp4">Watch the Studio launch film</a> or open Studio to make a <a href="/studio/bar-race?tab=export&amp;format=mp4">free MP4 with sound</a> or a <a href="/studio/bar-race?tab=export&amp;format=gif">looping GIF</a>.</p></section>
<div class="side" style="padding-bottom:48px"><h2 class="sec">Install</h2><p>Charts install as source into your project: <code>npx chartreuse@0.1.6 add dumbbell</code>. Agents can use the MCP server (<code>npx -y chartreuse@0.1.6 mcp</code>) or the Chartreuse skill; see <a href="/llms.txt">llms.txt</a>.</p>
<p><a href="/charts">See all ${all.length} charts</a> · <a href="/guides/animated-charts-for-video/">Animated charts for video</a> · <a href="/compare/">How it compares</a></p></div></section></main>`;
  return { path: "/", file: "index.html", title: "Chartreuse.js: JavaScript charts with motion and sound, by data type",
    description: `Chartreuse.js is a JavaScript chart library with motion and sound: ${all.length} chart types grouped by the data you have, all free (MIT). Install as source with a CLI, shadcn or an MCP server; export to MP4.`, body,
    jsonld: [{ "@context": "https://schema.org", "@type": "SoftwareSourceCode", name: "Chartreuse", alternateName: ["Chartreuse.js", "chartreuse (npm)"], description: "A JavaScript and TypeScript chart library with motion and sound, built for people and agents.", url: `${SITE}/`,
      codeRepository: REPO, programmingLanguage: ["TypeScript", "JavaScript"], license: "https://opensource.org/licenses/MIT", author: org },
      { "@context": "https://schema.org", "@type": "WebSite", name: "Chartreuse", url: `${SITE}/` }] };
}

function chartsPage(all: Meta[]): Page {
  const body = `<main class="wrap static"><header class="page-h"><h1>All charts</h1><p>${all.length} chart types, grouped by the data you have. Each is live, with real public data and its source.</p></header>
<section class="side" style="padding-block:24px 48px">${FAMILIES.map((f) => `<h2 class="sec"><a href="/for/${f.id}/">${esc(f.name)}</a></h2><ul>${all.filter((m) => m.family === f.id).map((m) => `<li><a href="/charts/${m.id}">${esc(m.name)}</a>: ${esc(m.summary)}</li>`).join("")}</ul>`).join("")}</section></main>`;
  return { path: "/charts", file: "charts.html", title: `All ${all.length} charts by data type · Chartreuse`, description: `Every Chartreuse chart, grouped by the data it shows: values per item, shares of a total, values over time, maps and more.`, body,
    jsonld: [{ "@context": "https://schema.org", "@type": "CollectionPage", name: "All Chartreuse charts", url: `${SITE}/charts`,
      mainEntity: { "@type": "ItemList", numberOfItems: all.length, itemListElement: all.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m.name, url: `${SITE}/charts/${m.id}` })) } }] };
}


function guidePage(all: Meta[]): Page {
  const pick = (ids: string[]) => ids.map((id) => all.find((m) => m.id === id)).filter(Boolean) as Meta[];
  const good = pick(["bar-race", "line-crosshair", "dumbbell", "waffle", "stacked-100", "warming-stripes", "scale-journey", "world-choropleth"]);
  const body = `<main class="wrap static"><header class="page-h"><p style="font:500 13px var(--f-mono)">Guide</p><h1>Animated charts for video</h1>
<p>How to turn a dataset into a short chart video for a post, a reel or an explainer, with Chartreuse or anything else.</p></header>
<section class="side" style="padding-block:24px 48px">
<h2 class="sec">1. One finding per chart</h2><p>A chart in a video is on screen for a few seconds. Decide the one thing the viewer should take away and write it as the title, in a sentence: "Solar overtook coal in 2024", not "Electricity by source". Cut every series that doesn't help that sentence.</p>
<h2 class="sec">2. Pick the chart by the data</h2><p>The data decides the form. Values over time want a line or a race; shares of a total want a stacked bar or a waffle; two values per item want a dumbbell. Start from the data you have:</p>${famLinks()}
<h2 class="sec">3. Motion that explains</h2><ul><li>Draw the final state first, then animate towards it once: grow, draw on, count up. The last frame should work as a still.</li>
<li>Move one thing at a time, in the order the narration mentions it.</li><li>Leave the finished chart on screen for at least two seconds before cutting away.</li><li>Avoid looping motion; it pulls the eye from the words.</li></ul>
<h2 class="sec">4. Size and legibility</h2><ul><li>Vertical video is 1080 by 1920; landscape is 1920 by 1080; square is 1080 by 1080.</li><li>On a phone, text under about 28 px at 1080 wide is hard to read. Fewer labels, bigger.</li>
<li>At most six colours; grey for everything that isn't the point.</li><li>Keep titles and captions out of the bottom fifth of a vertical frame, where apps put their own buttons.</li></ul>
<h2 class="sec">5. Render it</h2><p>Chartreuse records a chart's motion frame by frame in a headless browser and joins the frames into an MP4 on your own machine:</p>
<pre><code>npx chartreuse@0.1.6 add bar-race
npx chartreuse@0.1.6 render bar-race --data rows.csv --format mp4 --size 1080x1920 --theme theme.css</code></pre>
<p>The MP4 carries the chart's own sounds (the same synthesised set the site plays, in the --tone's set; <code>--silent</code> for none); add voice and music in your editor. Renders carry a small "Made with Chartreuse" mark; <code>--no-mark</code> leaves it off. <code>--format png</code> gives a still of the final frame.</p>
<h2 class="sec">Charts that work well in video</h2><ul>${good.map(chartItem).join("")}</ul>
<h2 class="sec">Other ways to do it</h2><ul><li><b>Remotion</b>: write the whole video in React, charts included. The better pick when the chart is one part of a longer programmatic video you already build in Remotion.</li>
<li><b>Flourish</b>: a hosted editor with a bar chart race and story templates; record the screen or use its export. The better pick if you don't want to touch code.</li>
<li><b>After Effects or Motion</b>: full control by hand. The better pick for a one-off where every frame is art-directed.</li></ul>
<p>Comparing chart libraries in general? See <a href="/compare/">how Chartreuse compares</a>.</p></section></main>`;
  return { path: "/guides/animated-charts-for-video/", file: "guides/animated-charts-for-video/index.html", title: "Animated charts for video: pick, animate and render to MP4 · Chartreuse",
    description: "How to make a chart video for a post or reel: one finding per chart, pick the form by the data, motion that explains, sizes for vertical video, and rendering to MP4.", body, type: "article",
    jsonld: [{ "@context": "https://schema.org", "@type": "TechArticle", headline: "Animated charts for video", description: "Pick, animate and render a chart to MP4 for a post, reel or explainer.", url: `${SITE}/guides/animated-charts-for-video/`, author: org, dateModified: new Date().toISOString().slice(0, 10) }] };
}

// Charts for AI agents: every chart tagged for agents, multi-agent systems or traces, so the page grows as such charts are added
export const AGENT_TAGS = ["AI agents", "multi-agent", "multi-agent system", "subagents", "agent trace", "orchestrator"];
export const isAgentChart = (m: Meta) => (m.tags ?? []).some((t) => AGENT_TAGS.includes(t));
function agentsGuidePage(all: Meta[]): Page {
  const charts = all.filter(isAgentChart), path = "/guides/visualize-multi-agent-systems/";
  const faq: [string, string][] = [
    ["How do I visualize a multi-agent system?", "Start from the log your framework already writes: one row per message or call, with who sent it, who received it and when. A message network replays those rows as a graph: each agent is a node, each message flies from sender to receiver in order, and the busiest agent or the orchestrator sits in the middle."],
    ["How do I show which agent controls which?", "Give each agent a parent: the orchestrator, sub-orchestrator or manager that directs it. With parents, the message network draws a radial control tree (the orchestrator in the middle, sub-orchestrators on the inner ring, their workers fanned out behind them) and the messages flow over it."],
    ["Is this only for AI agents?", "No. The data is a directed message log, so the same charts fit microservices calling each other, people emailing, or any sender and receiver over time."],
    ["What data format do the charts take?", "JSON or CSV rows such as { from, to, at, stage, tokens }, plus an optional agents list with a parent for each. Each chart's page lists its fields."]];
  const body = `<main class="wrap static"><header class="page-h"><p style="font:500 13px var(--f-mono)">Guide</p><h1>Visualize multi-agent systems</h1>
<p>Charts for AI agents, orchestrators, subagents and agent traces: who talks to whom, who directs whom, and how a run unfolds over time. The charts are not tied to AI: they take any log of messages between senders and receivers.</p></header>
<section class="side" style="padding-block:24px 48px">
<h2 class="sec">Charts for agents and traces</h2><ul>${charts.map(chartItem).join("")}</ul>
${faq.map(([q, a]) => `<h2 class="sec">${esc(q)}</h2><p>${esc(a)}</p>`).join("\n")}
<p>Install one as source: <code>npx chartreuse@0.1.6 add ${esc(charts[0]?.id ?? "message-network")}</code>, then <code>npx chartreuse@0.1.6 render ${esc(charts[0]?.id ?? "message-network")} --data run.json --format mp4</code> for a video of the run.</p>
<p>More by data type: <a href="/for/flow/">movement between stages</a> · <a href="/for/hierarchy/">groups within groups</a> · <a href="/llms.txt">llms.txt</a></p></section></main>`;
  return { path, file: "guides/visualize-multi-agent-systems/index.html", title: "Visualize multi-agent systems: agent network, orchestrator and trace charts · Chartreuse",
    description: "Animated charts for AI agents and multi-agent systems: replay who messaged whom, show which orchestrator directs which subagents, and read an agent trace over time. Open source, from any message log.", body, type: "article",
    jsonld: [{ "@context": "https://schema.org", "@type": "TechArticle", headline: "Visualize multi-agent systems", description: "Charts for AI agents, orchestrators, subagents and agent traces.", url: `${SITE}${path}`, author: org, dateModified: new Date().toISOString().slice(0, 10) },
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] };
}

// Charts for agent swarms: many agents at once (an orchestrator and parallel subagents, agent teams, 100-agent swarms).
// The FAQ answers the questions people ask in that wording; the chart list is every chart tagged for swarms or parallel work.
export const SWARM_TAGS = ["agent swarm", "parallel agents", "swarm", "concurrency", "fan-out fan-in"];
function swarmGuidePage(all: Meta[]): Page {
  const path = "/guides/visualize-agent-swarms/", pick = ["delegation-tree", "activity-lanes", "task-graph", "message-network", "span-waterfall", "message-sequence"];
  const charts = [...pick.map((id) => all.find((m) => m.id === id)).filter((m): m is Meta => !!m), ...all.filter((m) => !pick.includes(m.id) && (m.tags ?? []).some((t) => SWARM_TAGS.includes(t)))];
  const faq: [string, string][] = [
    ["How do I visualize parallel subagents?", "Log one row per span: which agent ran it, what kind of work it was (model time, a tool call, waiting) and when it started and ended. Activity lanes draw one lane per agent on a shared time axis, with a curve on top counting how many agents were busy at once, so you see straight away whether the swarm really ran in parallel or one agent did most of the work."],
    ["How do I draw an orchestrator and its workers?", "Give each agent a parent, a role and its tools. A delegation tree puts the orchestrator on a card at the top, the agents it hands work to on cards beneath it with their tools as chips and a status dot, and gathers what came back in a result card. Branches that failed stop short of the result with a cross."],
    ["How do I see what my Claude Code subagents are doing?", "Record each subagent's tool calls with their start and end times (a PreToolUse and PostToolUse hook that appends a line per call is enough), then feed the rows to activity lanes. Our own example is a real run: five subagents spawned at once on the Chartreuse repo, whose shell commands took a third of a second of a 40 second run."],
    ["How do I show a swarm of 100 agents?", "Activity lanes fold past about 25 lanes into one, while the busy-at-once curve still counts every agent. For the structure, a delegation tree switches to a stacked list when the team is too wide for a row of cards, and a message network draws up to about 30 agents as a radial control tree."],
    ["Is this only for AI agents?", "No. The data is a list of spans or a tree of who hands work to whom, so the same charts fit worker threads, CI jobs, build machines or a team and its owners."]];
  const body = `<main class="wrap static"><header class="page-h"><p style="font:500 13px var(--f-mono)">Guide</p><h1>Visualize agent swarms</h1>
<p>Charts for swarms of agents: an orchestrator and its parallel subagents, agent teams, or a hundred workers at once. See who hands work to whom, how parallel the run really was, and where it stalled. None is tied to AI: they take any list of spans or any tree of who delegates to whom.</p></header>
<section class="side" style="padding-block:24px 48px">
<h2 class="sec">Charts for swarms and parallel agents</h2><ul>${charts.map(chartItem).join("")}</ul>
${faq.map(([q, a]) => `<h2 class="sec">${esc(q)}</h2><p>${esc(a)}</p>`).join("\n")}
<p>Install one as source: <code>npx chartreuse@0.1.6 add activity-lanes</code>, then <code>npx chartreuse@0.1.6 render activity-lanes --data spans.json --format mp4</code> for a video of the run.</p>
<p>More: <a href="/guides/visualize-multi-agent-systems/">visualize multi-agent systems</a> · <a href="/for/time/">values over time</a> · <a href="/for/hierarchy/">groups within groups</a> · <a href="/llms.txt">llms.txt</a></p></section></main>`;
  return { path, file: "guides/visualize-agent-swarms/index.html", title: "Visualize agent swarms: parallel subagents, orchestrator and worker charts · Chartreuse",
    description: "Animated charts for agent swarms: activity lanes show how many subagents ran at once, a delegation tree shows the orchestrator, its workers and what came back. Open source, from any trace or span list.", body, type: "article",
    jsonld: [{ "@context": "https://schema.org", "@type": "TechArticle", headline: "Visualize agent swarms", description: "Charts for agent swarms, parallel subagents and orchestrator-worker systems.", url: `${SITE}${path}`, author: org, dateModified: new Date().toISOString().slice(0, 10) },
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] };
}

// ---------- search landing pages (chartreuse-hq roadmap/keywords.md, sections 1 and 2; Neha 15 Dec: "Let's compete with D3")
// One page per query cluster: the query as the H1, a direct answer first, fair comparisons, working commands, FAQPage JSON-LD.
type Guide = { slug: string; kicker: string; h1: string; title: string; description: string; lede: string; charts: string[];
  sections: [string, string][]; faq: [string, string][] };
const GUIDES: Guide[] = [
  { slug: "d3-alternative", kicker: "Compare", h1: "D3 vs Chartreuse: a D3 alternative for beautiful charts you can still edit",
    title: "D3 vs Chartreuse.js: a D3 alternative for beautiful charts · Chartreuse",
    description: `Looking for a D3 alternative? Chartreuse gives you ${N} finished, animated D3 charts copied into your project as source, so you start from a designed chart and still edit the D3.`,
    lede: `If you like what D3 can draw but not the weeks it takes to draw it well, start from a finished chart. Chartreuse is ${N} D3 charts that are already designed, animated and accessible, copied into your project as source with one command. You keep full D3 control; you skip the blank page.`,
    charts: ["beeswarm", "sankey", "ridgeline", "bump-chart", "streamgraph", "dumbbell", "chord", "bar-race"],
    sections: [
      ["When D3 is still the right choice", "Write D3 yourself when you need a form nobody ships, a one-off piece of interactive journalism, or full control over every pixel and transition from the first line. D3 is the most flexible tool there is, and every Chartreuse chart is D3 underneath, so nothing you learn there is wasted."],
      ["When a finished chart is faster", "Most charts people need are known forms: a beeswarm, a sankey, a ridgeline, a bump chart, a slope chart, a bar chart race. In plain D3 each one is a few hundred lines of scales, axes, layout, labels that don't collide, a phone layout, dark mode and an entrance animation. <code>npx chartreuse@0.1.6 add beeswarm</code> copies a chart that already does all of that into <code>src/chartreuse/</code>; pass your rows and it draws."],
      ["How it differs from other D3 alternatives", "Recharts, Chart.js, ECharts and Highcharts hide the drawing behind a config object: quick for standard bar, line and pie charts, hard to bend past the options they offer. Chartreuse gives you the render function itself, so the escape hatch is ordinary D3 code in your repo. Observable Plot and Vega-Lite are grammars for exploring data quickly; Chartreuse is a library of finished, publication-ready forms. See <a href=\"/compare/\">the full comparison</a>."],
      ["What you get that plain D3 doesn't give you", "A design system every chart shares (six colour-blind-checked inks, two tones, dark and light), titles that state the finding, a phone layout for most charts, motion that plays once and respects reduced motion, optional sound, keyboard reading of the marks on most charts, a data table for screen readers, and <code>npx chartreuse@0.1.6 render</code> to export the same chart as an MP4."],
      ["Try it", "<pre><code>npx chartreuse@0.1.6 add sankey</code></pre><p>Then import the chart, its meta and your rows and call <code>mount</code>. Every chart page shows the fields it needs and an example with real public data. Works in plain JavaScript, React, Vue and Svelte.</p>"],
    ],
    faq: [
      ["Is Chartreuse built on D3?", "Yes. Every chart is a D3 render function. It needs d3@7, and a few charts need one more package, which the CLI names."],
      ["Can I change a chart's code?", "Yes. npx chartreuse@0.1.6 add copies the chart's source into your project, so you edit it like any file you wrote. There is no runtime package to fork."],
      ["Is it free?", "Yes, MIT. Every chart, the CLI, video export and the theme builder are free and open source."],
      ["Which is easier than D3 for a beginner?", "For standard dashboard charts, Chart.js or Recharts. For editorial forms such as beeswarms, sankeys, ridgelines and bump charts, starting from a finished Chartreuse chart is easier than writing the D3 yourself."],
    ] },
  { slug: "chartjs-alternative", kicker: "Compare", h1: "A Chart.js alternative with animation: Chart.js vs Chartreuse.js",
    title: "Chart.js alternative with animation: Chart.js vs Chartreuse.js · Chartreuse",
    description: "Looking for a Chart.js alternative with better animation? Chartreuse.js is a free JavaScript chart library with designed motion, sound and MP4 export. When Chart.js is still the better pick.",
    lede: "Chart.js is the most popular JavaScript chart library for good reasons: one script, a config object, a canvas, and solid defaults for dashboards. If what you want is charts that move with intent (bars that race, lines that draw on, a ranking that re-forms), editorial forms Chart.js doesn't ship, or the same chart exported as a video, Chartreuse.js is the alternative to try.",
    charts: ["bar-race", "line-crosshair", "sorted-bars", "donut", "stacked-area", "bump-chart", "scatter", "radar"],
    sections: [
      ["When Chart.js is the better pick", "Dashboards with standard bar, line, pie, radar and scatter charts that update live; large datasets, where canvas beats SVG; a team that wants one npm package and a config object; and a big plugin ecosystem (zoom, annotations, data labels). Chart.js is MIT, mature and very well documented."],
      ["How animation differs", `Chart.js animates every chart the same way on load and on update: values tween from old to new, configurable by easing and duration. Chartreuse.js gives each of its ${N} charts its own entrance designed for that form: a bar race re-ranks year by year, a line draws on along time, a waffle pops in as a wave. Motion plays once, then the chart rests, and readers who ask for reduced motion see the final state.`],
      ["Things Chart.js doesn't do", "<ul><li><b>Export to video:</b> <code>npx chartreuse@0.1.6 render bar-race --data rows.csv --format mp4</code> renders 16:9, 1:1 or 9:16 MP4 for posts and reels.</li><li><b>Sound:</b> optional, off until the viewer turns it on, timed to the motion.</li><li><b>Editorial forms:</b> bar chart race, bump chart, slope chart, beeswarm, ridgeline, sankey, waffle, marimekko and more.</li><li><b>Source you own:</b> the chart is copied into your project as D3 code, not hidden behind options.</li><li><b>For AI agents:</b> an MCP server, an agent skill and llms.txt, so an agent picks the right chart for the data.</li></ul>"],
      ["Switching one chart", "<pre><code>npx chartreuse@0.1.6 add sorted-bars</code></pre><p>Pass the same rows you give Chart.js (one object per item) and call <code>mount</code>. You can run both libraries side by side and switch chart by chart.</p>"],
    ],
    faq: [
      ["What is the best Chart.js alternative with animation?", "For designed, per-chart motion, video export and editorial chart forms, Chartreuse.js. For standard dashboard charts with smooth updates, ECharts and ApexCharts are also strong. Chart.js itself is still a fine choice for dashboards."],
      ["Is Chartreuse.js free?", `Yes. All ${N} charts, the CLI, video export and the theme builder are MIT, with no paid tier.`],
      ["Does Chartreuse.js use canvas like Chart.js?", "No. Almost every chart is SVG drawn with D3, built for charts people read. Measured: 1,000 scatter points draw in about 60 ms. For hundreds of thousands of points, Chart.js or ECharts on canvas is the better pick."],
      ["Is Chartreuse.js the Scala Chartreuse?", "No. Chartreuse.js is a JavaScript and TypeScript chart library (npm chartreuse, chartreuse.dev). creativescala/chartreuse is an unrelated Scala project."],
    ] },
  { slug: "beautiful-charts", kicker: "Guide", h1: "Beautiful charts in JavaScript: what makes a chart look good, and charts that already do",
    title: `Beautiful charts in JavaScript: 8 rules and ${N} free charts · Chartreuse`,
    description: `How to make beautiful charts in JavaScript: a finding as the title, one highlight, quiet greys, direct labels, careful colour and gentle motion. Plus ${N} free MIT charts that follow the rules.`,
    lede: "A beautiful chart is a clear one: the title says what the data shows, one thing is highlighted and everything else steps back, labels sit next to what they name, and the colours are chosen, not defaulted. Here are the rules Chartreuse charts follow, so you can apply them anywhere, or start from a chart that already does.",
    charts: ["slope-chart", "dumbbell", "ridgeline", "waffle", "beeswarm", "streamgraph", "warming-stripes", "annotated-line"],
    sections: [
      ["1. Title the finding, not the topic", "\"Solar overtook coal in 2024\" beats \"Electricity by source\". One sentence under it says how to read the chart. This is the single biggest step from a default chart to a good one."],
      ["2. Highlight one thing, grey the rest", "Colour the series the story is about and draw everything else in a quiet grey. A chart with six bright colours has no focus."],
      ["3. Label directly", "Put the series name at the end of its line or beside its bar, in the text colour, instead of in a legend the eye has to travel to."],
      ["4. Choose colours that survive colour blindness and dark mode", "Neighbouring colours should stay distinct under protanopia and deuteranopia, and text should pass 4.5:1 contrast on every background. Chartreuse's six inks are checked for both in dark and light."],
      ["5. Fewer lines, no boxes", "Drop heavy borders, chart boxes, 3D and drop shadows. Light gridlines, or none, and numbers in a monospaced or tabular face so they line up."],
      ["6. Pick the form from the data", "Ranks over time want a bump chart, before-and-after wants a dumbbell or slope chart, a distribution wants a beeswarm or ridgeline, flows want a sankey. <a href=\"/charts\">Browse all charts by the data you have</a>."],
      ["7. Motion that explains, once", "Let the chart grow or draw on once when it comes into view, then rest. Nothing loops, and readers who ask for reduced motion see the final state."],
      ["8. Work on a phone", "Many readers are on a phone. Most Chartreuse charts fit a phone or draw their own phone layout, and each chart page says which."],
      ["Start from a beautiful chart", "<pre><code>npx chartreuse@0.1.6 add slope-chart</code></pre><p>Eight ready-made themes (<code>iroshizuku</code>, <code>ink</code>, <code>newsprint</code>, <code>mono</code>, <code>neon</code>, <code>nebula</code>, <code>sorbet</code>, <code>blueprint</code>) restyle every chart, and <code>npx chartreuse@0.1.6 theme --from \"#0f766e,#f59e0b\"</code> turns your brand colours into a checked theme. See <a href=\"/docs/guides/themes/\">themes</a>.</p>"],
    ],
    faq: [
      ["What is the most beautiful JavaScript chart library?", `It depends on the chart. For standard dashboards, shadcn/ui charts and Nivo look clean out of the box. For editorial forms with motion (slope charts, beeswarms, ridgelines, bar chart races), Chartreuse ships ${N} designed charts under MIT.`],
      ["How do I make my D3 charts look better?", "Title the finding, highlight one series and grey the rest, label directly, use colour-blind-safe colours, remove borders and boxes, and add one gentle entrance animation. Or start from a finished Chartreuse chart, which is D3 code you can edit."],
      ["Are these charts free?", `Yes, all ${N} are MIT, with no paid tier.`],
    ] },
  { slug: "economist-style-charts", kicker: "Guide", h1: "Economist-style charts in JavaScript: the editorial chart style, step by step",
    title: "Economist-style charts in JavaScript and D3 · Chartreuse",
    description: "How to make Economist-style and FT-style editorial charts in JavaScript: a headline that states the finding, a subtitle with units, one highlight colour, direct labels and a source line. Free MIT charts.",
    lede: "The editorial charts you see in The Economist, the Financial Times and other newsrooms share a few habits: a headline that states the finding, a short subtitle with the units, one highlight colour against greys, direct labels, and a source line. Chartreuse charts follow the same habits by default. (Chartreuse is not affiliated with any publication; this is a description of a style.)",
    charts: ["sorted-bars", "highlight-line", "dumbbell", "slope-chart", "small-multiple-lines", "diverging-bars", "dot-plot", "annotated-line"],
    sections: [
      ["The anatomy of an editorial chart", "<ul><li><b>Headline:</b> the finding, in a sentence (\"China passed the US as the largest CO₂ emitter in 2006\").</li><li><b>Subtitle:</b> what is measured, the units and the years.</li><li><b>One highlight:</b> the series that carries the story in a strong colour; the rest in grey.</li><li><b>Direct labels</b> at the end of lines, no legend box.</li><li><b>Light horizontal gridlines</b>, values on one axis only, no chart border.</li><li><b>Source line</b> at the bottom, with the publisher and the year.</li></ul>"],
      ["Make one with Chartreuse", "<pre><code>npx chartreuse@0.1.6 add highlight-line\nnpx chartreuse@0.1.6 theme --preset newsprint --out src/chartreuse/themes/newsprint.css</code></pre><p>Each chart draws a title, a subtitle and a source line from its meta, which you set for your data. The <code>newsprint</code> theme gives warm paper, serif type, an inky blue and an oxide red, close to a print-newsroom look. Or turn your own two brand colours into a checked theme with <code>npx chartreuse@0.1.6 theme --from</code>.</p>"],
      ["Which forms newsrooms use most", "Sorted bars, highlighted lines, dumbbells for before and after, slope charts for two points in time, small multiples for many countries, diverging bars for above and below a baseline, and dot plots for ranges. All of them are below with real public data."],
      ["For video and social", "Newsroom charts increasingly move. <code>npx chartreuse@0.1.6 render highlight-line --data rows.csv --format mp4</code> exports the same chart as a 16:9, 1:1 or 9:16 video with its entrance animation. See <a href=\"/guides/animated-charts-for-video/\">animated charts for video</a>."],
    ],
    faq: [
      ["How do I make a chart look like The Economist's?", "State the finding in the headline, add a subtitle with units, highlight one series and grey the rest, label lines directly, keep light horizontal gridlines only, and add a source line. Chartreuse charts do this by default; the newsprint theme adds serif type and print colours."],
      ["Is there a D3 template for Economist-style charts?", "Chartreuse charts are D3 render functions with editorial defaults; npx chartreuse@0.1.6 add highlight-line copies one into your project to edit."],
      ["Can I use my publication's colours?", "Yes. npx chartreuse@0.1.6 theme --from with your colours builds a dark and light theme and checks it for colour blindness and contrast."],
    ] },
  { slug: "charts-like-claude", kicker: "Guide", h1: "Charts like Claude makes, in your own app: get AI agents to draw better charts",
    title: "Charts like Claude makes, in your own app · Chartreuse",
    description: `Like the charts Claude draws in artifacts? Get the same polish in your own app, and give Claude Code, Cursor or any agent ${N} designed charts to pick from through an MCP server, a skill and llms.txt.`,
    lede: "When Claude or another AI assistant draws a chart, it usually writes React with Recharts or plain D3 on the spot. The results can look good, but every chart is improvised. Give the agent a library of designed charts instead and it picks the right form for your data, installs the source and fills in the title, subtitle and source line.",
    charts: ["bar-race", "slope-chart", "beeswarm", "sankey", "waffle", "agent-network"],
    sections: [
      ["Connect Chartreuse to your agent", `<pre><code>npx -y chartreuse@0.1.6 mcp</code></pre><p>The MCP server lets Claude Code, Claude Desktop, Cursor and other agents search the ${N} charts by the data you have, read when to use and avoid each one, and install it. There is also an agent skill and <a href="/llms.txt">llms.txt</a>. See <a href="/docs/agents/">Chartreuse for agents</a>.</p>`],
      ["A prompt that works", "<pre><code>Use Chartreuse (chartreuse.dev) to chart this CSV. Pick the chart type from its catalogue for this data, title it with the finding, and install it with npx chartreuse@0.1.6 add.</code></pre>"],
      ["Why designed charts beat improvised ones", "An agent writing a chart from scratch has to get scales, label collisions, colour contrast, dark mode, a phone layout and motion right every time. A designed chart has already solved those, so the agent's job shrinks to choosing the form and passing the data, which is what models are good at."],
      ["Inside Claude.ai artifacts", "Artifacts load code from a CDN, not from npm installs. A browser build of each chart for CDN imports is in progress; until then, use Chartreuse from Claude Code, Claude Desktop with MCP, or any coding agent."],
    ],
    faq: [
      ["What library does Claude use for charts?", "In artifacts, Claude usually writes React with Recharts, or D3 for custom forms, unless you ask for something else."],
      ["How do I get Claude to make better charts?", "Ask for a title that states the finding, one highlighted series and direct labels, or connect a chart library like Chartreuse through MCP so Claude picks from designed charts."],
      ["Does Chartreuse work with Cursor and other agents?", "Yes. Any agent that speaks MCP can use npx -y chartreuse@0.1.6 mcp, and any agent can read chartreuse.dev/llms.txt and the Markdown page of each chart."],
    ] },
];
function landingPage(g: Guide, all: Meta[]): Page {
  const path = `/guides/${g.slug}/`, cs = g.charts.map((id) => all.find((m) => m.id === id)).filter(Boolean) as Meta[];
  const others = GUIDES.filter((x) => x.slug !== g.slug);
  const body = `<main class="wrap static"><header class="page-h"><p style="font:500 13px var(--f-mono)">${esc(g.kicker)}</p><h1>${esc(g.h1)}</h1>
<p>${esc(g.lede)}</p></header>
<section class="side" style="padding-block:24px 48px">
${g.sections.map(([h, html]) => `<h2 class="sec">${esc(h)}</h2>${html.startsWith("<") ? html : `<p>${html}</p>`}`).join("\n")}
<h2 class="sec">Charts to start from</h2><ul>${cs.map(chartItem).join("")}</ul><p><a href="/charts">See all ${all.length} charts</a>.</p>
<h2 class="sec">Questions</h2>${g.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("\n")}
<h2 class="sec">Related</h2><ul>${others.map((x) => `<li><a href="/guides/${x.slug}/">${esc(x.h1.split(":")[0])}</a></li>`).join("")}<li><a href="/compare/">Chartreuse compared with D3, ECharts, Recharts and Chart.js</a></li><li><a href="/guides/animated-charts-for-video/">Animated charts for video</a></li></ul></section></main>`;
  return { path, file: `guides/${g.slug}/index.html`, title: g.title, description: clip(g.description), body, type: "article",
    jsonld: [{ "@context": "https://schema.org", "@type": "TechArticle", headline: g.h1, description: clip(g.description), url: `${SITE}${path}`, author: org, dateModified: new Date().toISOString().slice(0, 10) },
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: g.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      crumbs([["Home", "/"], [g.h1.split(":")[0], path]])] };
}

// The questions Show HN readers ask first; answers measured or checked on 14 Dec 2026 (the FAQ in site-docs says how).
const COMPARE_FAQ: [string, string][] = [
  ["Why not just use D3?", "Chartreuse charts are D3: each is a D3 render function, already designed, animated and voiced, copied into your project so you can edit it like any D3 code. If you need a form nobody ships, write D3."],
  ["Is it free?", "Yes. Every chart, the core, the CLI, the MCP server, video export and the theme builder are MIT, with no paid tier or account."],
  ["Does sound play by itself?", "No. Sound is off until the viewer turns it on, each chart has a mute button, and sound never carries information alone."],
  ["Is it accessible?", `Charts honour prefers-reduced-motion by showing the final state, are labelled with their title, and a Table button shows the data as an accessible table. On 212 of ${N} charts the keyboard reads the marks one by one: Tab to the chart, arrow keys between marks, Home and End, Escape to hide the tooltip. Six crosshair time charts are Table-only for now.`],
  ["Does it work with React, Vue, Svelte and Next.js?", "Yes. mount() works on any DOM element and returns a cleanup function. Charts draw in the browser, so in Next.js use a client component; for images or video on a server, use npx chartreuse@0.1.6 render."],
  ["What does the MCP server do?", "npx -y chartreuse@0.1.6 mcp gives an agent seven tools: it describes your data, gets charts that fit with reasons and ones to avoid, and returns the chart's source code to install, not a hosted image."],
];

const COMPARE: [string, string, string][] = [
  ["Chartreuse", "Charts that move and make sound, picked by data type, installed as source you own; an agent can choose, install and render one to MP4.", "You want animated charts for posts or videos, unusual forms (races, physics, imagined maps), or an AI agent to pick and install the chart. It is young, with a small community, and charts are drawn by a mount() call rather than a declarative component API."],
  ["Recharts", "React components for standard charts, configured with props.", "You are building a dashboard in React and want standard charts that update with your app's state, backed by a large community and many examples."],
  ["Chart.js", "A canvas chart library configured with one JavaScript object; works in any framework.", "You want the common chart types quickly, in any stack, with good performance on many points and lots of plugins."],
  ["D3", "A low-level toolkit for binding data to SVG, canvas and HTML. Chartreuse is built on it.", "You need a chart nobody ships and want full control over every mark, scale and transition, and you have time to build it."],
  ["Apache ECharts", "A large canvas/SVG chart library configured with one option object, with bindings for most frameworks.", "You have big data (tens of thousands of points and up), need server-side rendering, or want one library to cover dashboards, maps and 3D."],
  ["Vega-Lite", "A declarative JSON grammar of graphics; many notebooks and AI chat tools render it.", "You want a compact spec you can generate, store and diff, and charts made for exploring data, especially in notebooks."],
  ["Observable Plot", "A concise JavaScript grammar for exploratory charts, from the makers of D3.", "You are exploring data and want to try many views quickly with very little code."],
  ["AntV (G2, Ant Design Charts, mcp-server-chart)", "A big family of chart libraries; its MCP server returns a rendered chart image for an agent's data.", "You want many standard charts in the Ant Design ecosystem, or an agent that needs a picture of a chart rather than code."],
  ["shadcn/ui charts", "Copy-paste React chart components built on Recharts, styled to match shadcn/ui.", "Your app already uses shadcn/ui and you need standard bar, line, area and pie charts. Chartreuse charts also install through the shadcn CLI."],
  ["Flourish", "A hosted, no-code editor with templates, including bar chart races and scrolling stories.", "The person making the chart doesn't write code, or you want hosted interactive embeds and story templates edited in a browser."],
  ["Datawrapper", "A hosted, no-code editor used by many newsrooms for charts, maps and tables.", "You need clean, accessible, responsive charts and maps for articles, made by editors in a browser, with no motion needed."],
];
function comparePage(all: Meta[]): Page {
  const body = `<main class="wrap static"><header class="page-h"><p style="font:500 13px var(--f-mono)">Compare</p><h1>Chartreuse compared with D3, ECharts, Recharts, Chart.js, Vega-Lite, Observable Plot and more</h1>
<p>Each of these is the right pick for someone. This page says when, plainly. Chartreuse is the newest and smallest of them.</p></header>
<section class="side" style="padding-block:24px 48px">
<h2 class="sec">At a glance</h2><table style="border-collapse:collapse;width:100%"><thead><tr><th style="text-align:left">Tool</th><th style="text-align:left">What it is</th><th style="text-align:left">The better pick when</th></tr></thead>
<tbody>${COMPARE.map(([t, w, b]) => `<tr><td style="vertical-align:top;padding:6px 8px 6px 0"><b>${esc(t)}</b></td><td style="vertical-align:top;padding:6px 8px">${esc(w)}</td><td style="vertical-align:top;padding:6px 0 6px 8px">${esc(b)}</td></tr>`).join("")}</tbody></table>
<h2 class="sec">Code or no code</h2><p>Recharts, Chart.js, D3 and Chartreuse are code. Flourish and Datawrapper are hosted editors: nobody on the team needs to program, and the chart lives on their service.</p>
<h2 class="sec">Motion and video</h2><p>Chartreuse charts animate once when they come into view and can be recorded to MP4 with <code>npx chartreuse@0.1.6 render</code> (see <a href="/guides/animated-charts-for-video/">animated charts for video</a>). Recharts and Chart.js animate on load and on update, which suits dashboards. D3 can animate anything you write. Flourish's race and story templates move; Datawrapper charts are mostly still.</p>
<h2 class="sec">For AI agents</h2><p>Chartreuse ships an MCP server (<code>npx -y chartreuse@0.1.6 mcp</code>), an agent skill, <a href="/llms.txt">llms.txt</a> and a Markdown page per chart with use/avoid lists, so an agent can choose a chart for given data and install its source. Agents also write Recharts, Chart.js and D3 code well from what they learned in training; that is a fine route for standard charts.</p>
<h2 class="sec">Cost and licence</h2><p>Recharts, Chart.js and D3 are free and open source. So is Chartreuse: all ${all.length} charts, video export and the theme builder are MIT. Flourish and Datawrapper have free plans and paid plans; check their sites for current terms.</p>
<h2 class="sec">Size and dependencies</h2><p>There is no runtime package: <code>npx chartreuse@0.1.6 add</code> copies the chart and a small core into your project, so you ship only what you import. Measured 14 Dec 2026: one chart (dumbbell) with the core, minified, is 69 KB gzipped including the parts of D3 it uses; the stylesheet adds about 6 KB. Every chart needs <code>d3@7</code>; a few need one more package, which the CLI names.</p>
<h2 class="sec">Big data</h2><p>Almost every Chartreuse chart is SVG, one element per mark, built for charts people read. Measured with the scatter chart in headless Chromium: 1,000 points in about 60 ms, 5,000 in about 350 ms, 20,000 in about 1.2 s. For hundreds of thousands of points, ECharts, Chart.js or a WebGL library is the better pick.</p>
<h2 class="sec">Questions people ask</h2>${COMPARE_FAQ.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("\n")}
<p>More answers: <a href="/docs/start/faq/">the FAQ</a>.</p>
<h2 class="sec">Find a chart by your data</h2>${famLinks()}</section></main>`;
  return { path: "/compare/", file: "compare/index.html", title: "Chartreuse vs D3, ECharts, Recharts, Chart.js, Vega-Lite and Observable Plot: which to use", type: "article",
    description: "An honest comparison of chart tools: when D3, ECharts, Recharts, Chart.js, Vega-Lite, Observable Plot, Flourish, Datawrapper or Chartreuse is the better pick, with measured size and speed.", body,
    jsonld: [{ "@context": "https://schema.org", "@type": "Article", headline: "Chartreuse compared with D3, ECharts, Recharts, Chart.js, Vega-Lite and Observable Plot", url: `${SITE}/compare/`, author: org, dateModified: new Date().toISOString().slice(0, 10) },
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: COMPARE_FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] };
}

function studioPage(all: Meta[]): Page {
  const body = `<main class="wrap static"><header class="page-h"><h1>Studio</h1><p>Set the type, size and motion of a chart before you record it, then render it on your machine.</p></header>
<section class="side" style="padding-block:24px 48px"><p>Pick any of the ${all.length} charts, choose a theme, a sound set, a video size (vertical 1080 by 1920, square or landscape) and the motion speed, then copy the <code>npx chartreuse@0.1.6 render</code> command that records it to MP4 or PNG.</p>
<p>See <a href="/guides/animated-charts-for-video/">animated charts for video</a> for how to pick and pace a chart for a post or reel.</p></section></main>`;
  return { path: "/studio", file: "studio.html", title: "Studio: theme a chart and record it to MP4 · Chartreuse",
    description: clip("Set a chart's theme, sound, video size and motion, then render it to MP4 or PNG on your own machine with one command. Free and open source."), body,
    jsonld: [{ "@context": "https://schema.org", "@type": "WebApplication", name: "Chartreuse Studio", url: `${SITE}/studio`, applicationCategory: "DesignApplication", operatingSystem: "Any", isAccessibleForFree: true }] };
}

// ---------- write
const HEAD_RE = /<!--seo-->[\s\S]*?<!--\/seo-->|<title>[\s\S]*?<\/title>\s*<meta name="description"[^>]*>/;
export function render(tpl: string, p: Page, total: number) {
  const url = SITE + p.path;
  const head = `<!--seo--><title>${esc(p.title)}</title>
    <meta name="description" content="${esc(p.description)}" />
    <link rel="canonical" href="${esc(url)}" />
    <meta property="og:type" content="${p.type ?? "website"}" /><meta property="og:site_name" content="Chartreuse" />
    <meta property="og:title" content="${esc(p.title)}" /><meta property="og:description" content="${esc(p.description)}" /><meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="${SITE}/og.png" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta property="og:image:alt" content="Chartreuse: chart types with motion and sound, for people and AI agents" />
    <meta name="twitter:card" content="summary_large_image" /><meta name="twitter:title" content="${esc(p.title)}" /><meta name="twitter:description" content="${esc(p.description)}" /><meta name="twitter:image" content="${SITE}/og.png" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />${p.extraHead ?? ""}
    ${p.jsonld.map(ld).join("\n    ")}<!--/seo-->`;
  if (!HEAD_RE.test(tpl)) throw new Error("dist/index.html has no <title> + description to replace");
  return tpl.replace(HEAD_RE, () => head).replace(/<div id="root">[\s\S]*?<\/div>(?=\s*<\/body>|\s*<script)|<div id="root"><!--static-->[\s\S]*?<!--\/static--><\/div>/,
    () => `<div id="root"><!--static-->${nav(total, p.path)}\n${p.body}\n${foot}<!--/static--></div>`);
}

function main() {
  const tplPath = join(DIST, "index.html");
  if (!existsSync(tplPath)) { console.error("pages: run `vite build` first (no dist/index.html)"); process.exit(1); }
  const tpl = readFileSync(tplPath, "utf8");
  const all = (loadAll().out as Meta[]).sort((a, b) => a.name.localeCompare(b.name));
  const posts = loadPosts(join(ROOT, "log"));
  const pages: Page[] = [homePage(all), chartsPage(all), studioPage(all), guidePage(all), agentsGuidePage(all), swarmGuidePage(all), comparePage(all), ...GUIDES.map((g) => landingPage(g, all)), ...FAMILIES.map((f) => familyPage(f, all)), ...all.map((m) => chartPage(m, all)), ...logPages(posts, SITE)];
  for (const p of pages) { const f = join(DIST, p.file); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, render(tpl, p, all.length)); }
  writeLogFiles(posts, DIST, SITE);
  const today = new Date().toISOString().slice(0, 10);
  writeFileSync(join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${esc(SITE + p.path)}</loc><lastmod>${posts.find((x) => p.path === `/log/${x.slug}/`)?.date ?? today}</lastmod></url>`).join("\n")}\n  <url><loc>${SITE}/llms.txt</loc></url>\n</urlset>\n`);
  const bots = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot", "anthropic-ai", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "CCBot", "Bytespider", "Amazonbot", "meta-externalagent", "DuckAssistBot", "MistralAI-User"];
  writeFileSync(join(DIST, "robots.txt"), `# Everyone, including AI crawlers and answer engines, may read every page. Agents: start at /llms.txt.\nUser-agent: *\nAllow: /\n\n${bots.map((b) => `User-agent: ${b}\nAllow: /`).join("\n\n")}\n\nSitemap: ${SITE}/sitemap.xml\nSitemap: ${SITE}/docs/sitemap-index.xml\n`);
  console.log(`pages: ${pages.length} static pages, sitemap.xml, robots.txt · base ${SITE}`);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
