// Static HTML for search engines and answer-time agents, which read pages without running JavaScript. Runs after
// `vite build` and writes into dist/, using dist/index.html as the template, so the app still loads and takes over:
//   /                      index.html (home)            /charts           charts.html (every chart, by data type)
//   /charts/<id>           charts/<id>.html             /pricing          pricing.html
//   /for/<type>/           for/<type>/index.html: "Animated charts for <plain label>", free and Pro, when to use each
//   /guides/animated-charts-for-video/                  /compare/         Chartreuse vs Recharts, Chart.js, D3, Flourish, Datawrapper
//   sitemap.xml, robots.txt (AI crawlers allowed)
// Every page gets a <title>, meta description, canonical, Open Graph tags and JSON-LD. The base address is the
// public site (cli/site.mjs); CHARTREUSE_SITE overrides it.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { siteFrom } from "../cli/site.mjs";
import { FAMILIES } from "../src/lib/types.ts";
import { loadAll } from "./catalog.ts";
import { toTables, tableHtml } from "../src/lib/table.ts";
import { fmt } from "../src/lib/fmt.ts";
import { PRO_ON_SALE, PRO_NOT_RELEASED, proNotReleased } from "../cli/offer.mjs"; // free first: no price, Buy or Offer markup until CHARTREUSE_PRO_SALE=1

const ROOT = new URL("..", import.meta.url).pathname, DIST = join(ROOT, "dist");
const SITE = siteFrom(process.env.CHARTREUSE_SITE); // the public site unless CHARTREUSE_SITE says otherwise (cli/site.mjs)
const REPO = "https://github.com/n3n-labs/chartreuse";

type Meta = { mobile?: "works" | "adapts" | "desktop"; mobileNote?: string; ratios?: string[]; bestRatio?: string; id: string; name: string; family: string; tier: "free" | "pro"; summary: string; title: string; subtitle: string; howToRead: string;
  useWhen: string[]; avoidWhen: string[]; fields: { name: string; type: string; description: string }[]; interactions: string[]; motion: string; sound: string;
  tags: string[]; source: { title: string; publisher: string; url: string; license: string; retrieved: string }; note?: string };

export const esc = (s: unknown) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ld = (o: unknown) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
const famName = (id: string) => FAMILIES.find((f) => f.id === id)?.name ?? id;
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const ul = (xs: string[]) => `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
const tierLabel = (m: Meta) => (m.tier === "pro" ? (PRO_ON_SALE ? "Pro ($49 once)" : PRO_NOT_RELEASED) : "Free (MIT)");

export type Page = { path: string; file: string; title: string; description: string; body: string; jsonld: unknown[]; type?: string; extraHead?: string };

// ---------- shared chrome (the same classes the app uses, so the page looks right before the app takes over)
const nav = (total: number) => `<div class="cr-top"><div class="wrap"><a href="/" class="cr-logo"><i aria-hidden="true"></i>Chartreuse</a>
<nav class="cr-nav"><a href="/">Search</a><a href="/charts">All ${total}</a><a href="/pricing">${PRO_ON_SALE ? "Pricing" : "Pro"}</a><a href="/compare/">Compare</a><a href="/llms.txt">For agents</a></nav></div></div>`;
const foot = `<footer class="foot wrap">Chartreuse · charts with motion and sound, for people and agents · every example uses real public data with its source ·
<a href="/guides/animated-charts-for-video/">Animated charts for video</a> · <a href="/compare/">Compare</a> · <a href="/llms.txt">llms.txt</a> · <a href="/catalog.json">catalog.json</a></footer>`;
const famLinks = (except = "") => `<ul>${FAMILIES.filter((f) => f.id !== except).map((f) => `<li><a href="/for/${f.id}/">${esc(f.name)}</a>: ${esc(f.blurb)}</li>`).join("")}</ul>`;
const installBlock = (id: string) => `<pre><code>npx chartreuse add ${esc(id)}</code></pre>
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
function chartPage(m: Meta, all: Meta[]): Page {
  const fam = FAMILIES.find((f) => f.id === m.family)!, same = all.filter((c) => c.family === m.family && c.id !== m.id).slice(0, 12);
  const desc = `${m.summary} ${tierLabel(m)}. Example: ${m.title}.`.slice(0, 300);
  const body = `<main class="wrap static">
<header class="page-h"><p style="font:500 13px var(--f-mono)"><a href="/for/${fam.id}/">${esc(fam.name)}</a> / ${esc(m.name)}</p><h1>${esc(m.name)}</h1><p>${esc(m.summary)}</p></header>
<div class="two"><section class="cr-frame"><p class="cr-eyebrow">${esc(tierLabel(m))} · ${esc(fam.name)} · <span title="${esc(m.mobileNote ?? "")}">${m.mobile === "works" ? "Works on mobile" : m.mobile === "adapts" ? "Adapts to mobile" : "Not recommended for mobile"}</span></p><h2 class="cr-title">${esc(m.title)}</h2><p class="cr-sub">${esc(m.subtitle)}</p>
<p>${esc(m.howToRead)}</p><p>On phones: ${m.mobile === "works" ? "works on mobile" : m.mobile === "adapts" ? "adapts to mobile with its own phone layout" : "best on a wider screen"}${m.mobileNote ? ` (${esc(m.mobileNote)})` : ""}. Video formats: ${m.ratios?.length ? `${esc(m.ratios.join(", "))}, best ${esc(m.bestRatio ?? "")}` : "best kept to the page"}.</p><p>Motion: ${esc(m.motion)}</p><p>Sound: ${esc(m.sound)} Sound is off until the viewer turns it on.</p>
<p>Source: <a href="${esc(m.source.url)}">${esc(m.source.title)}</a>, ${esc(m.source.publisher)} (${esc(m.source.license)}), retrieved ${esc(m.source.retrieved)}.${m.note ? ` ${esc(m.note)}` : ""}</p>
${dataTable(m)}</section>
<aside class="side"><div class="getcode"><b>Get the code</b>${m.tier === "pro" && !PRO_ON_SALE
  ? `<p><a href="/pricing">${esc(PRO_NOT_RELEASED)}</a>. Its code is not available; try it here, or use a free chart of the same data type:</p><ul>${all.filter((c) => c.family === m.family && c.tier === "free").slice(0, 3).map((c) => `<li><a href="/charts/${c.id}">${esc(c.name)}</a></li>`).join("")}</ul>`
  : `<p>${m.tier === "pro" ? `Included in <a href="/pricing">Pro</a> ($49 once). Installs with the GitHub login that has Pro access.` : "Free and open source (MIT). Installs as source you own."}</p><code>npx chartreuse add ${esc(m.id)}</code>`}</div>
<div><b>Use it when</b>${ul(m.useWhen)}</div><div><b>Avoid it when</b>${ul(m.avoidWhen)}</div>
<div><b>Fields</b><ul>${m.fields.map((f) => `<li><code>${esc(f.name)}</code> (${esc(f.type)}): ${esc(f.description)}</li>`).join("")}</ul></div>
<div><b>Interactions</b>${ul(m.interactions)}</div>
<div><a href="/charts/${m.id}.md">Markdown for agents</a> · <a href="/charts/${m.id}.json">full manifest</a> · <a href="/charts/${m.id}.data.json">example data</a></div>
<div><b>More ${esc(fam.name.toLowerCase())}</b><ul>${same.map((c) => `<li><a href="/charts/${c.id}">${esc(c.name)}</a></li>`).join("")}</ul></div></aside></div></main>`;
  const code = { "@context": "https://schema.org", "@type": "SoftwareSourceCode", name: `${m.name} chart (Chartreuse)`, description: m.summary, url: `${SITE}/charts/${m.id}`,
    programmingLanguage: "TypeScript", runtimePlatform: "Web browser", codeRepository: REPO, keywords: m.tags.join(", "), author: org,
    ...(m.tier === "free" ? { license: "https://opensource.org/licenses/MIT", isAccessibleForFree: true } : !PRO_ON_SALE ? { isAccessibleForFree: false } : { isAccessibleForFree: false,
      offers: { "@type": "Offer", price: "49.00", priceCurrency: "USD", url: `${SITE}/pricing`, availability: "https://schema.org/InStock", description: "Chartreuse Pro, paid once" } }) };
  return { path: `/charts/${m.id}`, file: `charts/${m.id}.html`, title: `${m.name} chart: ${lower(m.summary.replace(/\.$/, ""))} · Chartreuse`.slice(0, 110), description: desc, body,
    jsonld: [code], extraHead: `<link rel="alternate" type="text/markdown" href="/charts/${m.id}.md" />` };
}

function familyPage(f: (typeof FAMILIES)[number], all: Meta[]): Page {
  const cs = all.filter((m) => m.family === f.id), free = cs.filter((m) => m.tier === "free"), pro = cs.filter((m) => m.tier === "pro");
  const label = lower(f.name), ex = free[0] ?? cs[0];
  const body = `<main class="wrap static">
<header class="page-h"><p style="font:500 13px var(--f-mono)"><a href="/charts">All charts</a> / ${esc(f.name)}</p><h1>Animated charts for ${esc(label)}</h1>
<p>${esc(f.blurb)} Chartreuse has ${cs.length} chart types for this data: ${free.length} free (MIT) and ${pro.length} in Pro${PRO_ON_SALE ? " ($49 once)" : " (not released yet)"}. Each is live with real public data, moves once when it scrolls into view, and can play sound if the viewer turns it on.</p></header>
<section class="side" style="padding-block:24px 8px"><h2 class="sec">What this data looks like</h2>
<p>${esc(f.blurb)} A typical table for it, from the ${esc(ex.name.toLowerCase())} example:</p>
<ul>${ex.fields.map((x) => `<li><code>${esc(x.name)}</code> (${esc(x.type)}): ${esc(x.description)}</li>`).join("")}</ul>
<p>Not sure? Describe your data on the <a href="/">search page</a>, or let an agent call <code>suggest_charts</code> on the <a href="/llms.txt">MCP server</a> with a few rows.</p>
<h2 class="sec">Free charts (MIT)</h2><p>Start here: these are the forms every chart library has, and they install with no account.</p><ul>${free.map(chartItem).join("")}</ul>
<h2 class="sec">Pro charts</h2><p>Pick one when it fits the story better than a free form: a race, annotations, steps, physics or a playful shape. Every one can be tried on its page first.</p><ul>${pro.map(chartItem).join("")}</ul>
<h2 class="sec">Use one</h2><p>Install it as source you own, then pass your own rows with the same fields.</p>${installBlock(ex.id)}
<p>For a video: <code>npx chartreuse render ${esc(ex.id)} --data rows.csv --format mp4 --size 1080x1920</code>. See <a href="/guides/animated-charts-for-video/">animated charts for video</a>.</p>
<h2 class="sec">Other kinds of data</h2>${famLinks(f.id)}</section></main>`;
  const list = { "@context": "https://schema.org", "@type": "CollectionPage", name: `Animated charts for ${label}`, description: f.blurb, url: `${SITE}/for/${f.id}/`,
    mainEntity: { "@type": "ItemList", numberOfItems: cs.length, itemListElement: cs.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m.name, url: `${SITE}/charts/${m.id}` })) } };
  return { path: `/for/${f.id}/`, file: `for/${f.id}/index.html`, title: `Animated charts for ${label} · Chartreuse`,
    description: `${cs.length} animated chart types for ${label}: ${free.length} free (MIT) and ${pro.length} Pro. ${f.blurb} When to use each, with real data and the code.`, body, jsonld: [list] };
}

function homePage(all: Meta[]): Page {
  const free = all.filter((m) => m.tier === "free").length;
  const body = `<main class="static"><section class="hero wrap"><h1>Chart<span>reuse</span></h1>
<p>${all.length} chart types with motion and sound, from bar charts to fantasy maps, grouped by the data you have. ${free} are free and open source (MIT); ${PRO_ON_SALE ? `Pro adds ${all.length - free} more for $49 once.` : `${all.length - free} more are Pro, not released yet, and live here to try.`}</p></section>
<section class="wrap"><h2 class="sec">What data do you have?</h2><div class="families">${FAMILIES.map((f) => `<a class="fam" href="/for/${f.id}/"><b>${esc(f.name)}</b><span>${esc(f.blurb)}</span><em>${all.filter((m) => m.family === f.id).length} charts</em></a>`).join("")}</div>
<div class="side" style="padding-bottom:48px"><h2 class="sec">Install</h2><p>Charts install as source into your project: <code>npx chartreuse add dumbbell</code>. Agents can use the MCP server (<code>npx -y chartreuse mcp</code>) or the Chartreuse skill; see <a href="/llms.txt">llms.txt</a>.</p>
<p><a href="/charts">See all ${all.length} charts</a> · <a href="/guides/animated-charts-for-video/">Animated charts for video</a> · <a href="/compare/">How it compares</a> · <a href="/pricing">${PRO_ON_SALE ? "Pricing" : "Pro"}</a></p></div></section></main>`;
  return { path: "/", file: "index.html", title: "Chartreuse: animated charts with motion and sound, by data type",
    description: `A chart library with motion and sound: ${all.length} chart types grouped by the data you have, ${free} free (MIT). Install as source with a CLI, shadcn or an MCP server; export to MP4.`, body,
    jsonld: [{ "@context": "https://schema.org", "@type": "SoftwareSourceCode", name: "Chartreuse", description: "A chart library with motion and sound, built for people and agents.", url: `${SITE}/`,
      codeRepository: REPO, programmingLanguage: "TypeScript", license: "https://opensource.org/licenses/MIT", author: org },
      { "@context": "https://schema.org", "@type": "WebSite", name: "Chartreuse", url: `${SITE}/` }] };
}

function chartsPage(all: Meta[]): Page {
  const body = `<main class="wrap static"><header class="page-h"><h1>All charts</h1><p>${all.length} chart types, grouped by the data you have. Each is live, with real public data and its source.</p></header>
<section class="side" style="padding-block:24px 48px">${FAMILIES.map((f) => `<h2 class="sec"><a href="/for/${f.id}/">${esc(f.name)}</a></h2><ul>${all.filter((m) => m.family === f.id).map((m) => `<li><a href="/charts/${m.id}">${esc(m.name)}</a>${m.tier === "pro" ? " (Pro)" : ""}: ${esc(m.summary)}</li>`).join("")}</ul>`).join("")}</section></main>`;
  return { path: "/charts", file: "charts.html", title: `All ${all.length} charts by data type · Chartreuse`, description: `Every Chartreuse chart, grouped by the data it shows: values per item, shares of a total, values over time, maps and more.`, body,
    jsonld: [{ "@context": "https://schema.org", "@type": "CollectionPage", name: "All Chartreuse charts", url: `${SITE}/charts`,
      mainEntity: { "@type": "ItemList", numberOfItems: all.length, itemListElement: all.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m.name, url: `${SITE}/charts/${m.id}` })) } }] };
}

function pricingPage(all: Meta[]): Page {
  const free = all.filter((m) => m.tier === "free").length, pro = all.length - free;
  if (!PRO_ON_SALE) return { path: "/pricing", file: "pricing.html", title: "Free charts, and Pro to come · Chartreuse", description: `${free} charts free under MIT. ${proNotReleased(pro)}`,
    body: `<main class="wrap static"><header class="page-h"><h1>Free charts, and Pro to come</h1><p>${esc(proNotReleased(pro))}</p></header>
<div class="plans"><section class="plan"><h2>Free</h2><ul><li>${free} charts across all ten data types</li><li>Ready-made themes, dark and light</li><li>MP4 and PNG export with a small Chartreuse mark</li><li>MIT licence, CLI, registry and MCP server for agents</li></ul><code>npx chartreuse add dumbbell</code></section></div>
<p style="padding:8px 0 48px"><a href="/charts">See all ${all.length} charts</a></p></main>`,
    jsonld: [{ "@context": "https://schema.org", "@type": "WebPage", name: "Chartreuse: free charts, and Pro to come", url: `${SITE}/pricing` }] };
  const body = `<main class="wrap static"><header class="page-h"><h1>Free to start. $49 for everything.</h1><p>${free} everyday charts are free and open source. Pro adds ${pro} charts nobody else has, clean video export and your own brand theme. Pay once, keep it.</p></header>
<div class="plans"><section class="plan"><h2>Free</h2><p class="price">$0</p><ul><li>${free} charts across all ten data types</li><li>Ready-made themes, dark and light</li><li>MP4 and PNG export with a small Chartreuse mark</li><li>MIT licence, CLI, registry and MCP server for agents</li></ul></section>
<section class="plan hot"><h2>Pro</h2><p class="price">$49 <small>once</small></p><ul><li>All ${all.length} charts: bar race, annotations, physics, imagined maps, data art</li><li>Clean MP4 and PNG export, no mark</li><li>Brand theme builder: your colours and fonts on every chart</li><li>MIT once bought: change it, ship it, publish it</li><li>Refund within 14 days, no questions</li></ul></section></div>
<section class="faq side" style="padding-bottom:48px"><h2 class="sec">Questions</h2>
<p><b>Can I try Pro charts before buying?</b> Yes. Every chart is live on this site with real data. Buying gets you the code, clean export and the theme builder.</p>
<p><b>How do I get it after paying?</b> Checkout asks for your GitHub username and adds you to the private Pro repo. Accept the invite; <code>npx chartreuse add</code> then installs Pro charts with your GitHub login.</p>
<p><b>Can my agent use it?</b> Yes. Agents read the catalogue (<a href="/llms.txt">llms.txt</a>) and install charts with the CLI or the MCP server, using the same GitHub login.</p>
<p><b>Who handles payment?</b> Polar: cards, Apple Pay, Google Pay, sales tax and VAT, receipts and refunds.</p></section></main>`;
  return { path: "/pricing", file: "pricing.html", title: "Pricing: free charts, or Pro for $49 once · Chartreuse", description: `${free} charts free under MIT. Pro is $49 once: ${pro} more charts, clean MP4 and PNG export, and a brand theme builder.`, body,
    jsonld: [{ "@context": "https://schema.org", "@type": "Product", name: "Chartreuse Pro", description: `All ${all.length} Chartreuse charts, clean video and image export, and a brand theme builder. Paid once; MIT once bought.`, url: `${SITE}/pricing`,
      brand: { "@type": "Brand", name: "Chartreuse" }, offers: { "@type": "Offer", price: "49.00", priceCurrency: "USD", availability: "https://schema.org/InStock", url: `${SITE}/pricing` } }] };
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
<pre><code>npx chartreuse add bar-race
npx chartreuse render bar-race --data rows.csv --format mp4 --size 1080x1920 --theme theme.css</code></pre>
<p>The MP4 carries the chart's own sounds (the same synthesised set the site plays, in the --tone's set; <code>--silent</code> for none); add voice and music in your editor. Free renders carry a small "Made with Chartreuse" mark; Pro renders are clean. <code>--format png</code> gives a still of the final frame.</p>
<h2 class="sec">Charts that work well in video</h2><ul>${good.map(chartItem).join("")}</ul>
<h2 class="sec">Other ways to do it</h2><ul><li><b>Remotion</b>: write the whole video in React, charts included. The better pick when the chart is one part of a longer programmatic video you already build in Remotion.</li>
<li><b>Flourish</b>: a hosted editor with a bar chart race and story templates; record the screen or use its export. The better pick if you don't want to touch code.</li>
<li><b>After Effects or Motion</b>: full control by hand. The better pick for a one-off where every frame is art-directed.</li></ul>
<p>Comparing chart libraries in general? See <a href="/compare/">how Chartreuse compares</a>.</p></section></main>`;
  return { path: "/guides/animated-charts-for-video/", file: "guides/animated-charts-for-video/index.html", title: "Animated charts for video: pick, animate and render to MP4 · Chartreuse",
    description: "How to make a chart video for a post or reel: one finding per chart, pick the form by the data, motion that explains, sizes for vertical video, and rendering to MP4.", body, type: "article",
    jsonld: [{ "@context": "https://schema.org", "@type": "TechArticle", headline: "Animated charts for video", description: "Pick, animate and render a chart to MP4 for a post, reel or explainer.", url: `${SITE}/guides/animated-charts-for-video/`, author: org, dateModified: new Date().toISOString().slice(0, 10) }] };
}

const COMPARE: [string, string, string][] = [
  ["Chartreuse", "Charts that move and make sound, picked by data type, installed as source you own; an agent can choose, install and render one to MP4.", "You want animated charts for posts or videos, unusual forms (races, physics, imagined maps), or an AI agent to pick and install the chart. It is young, with a small community, and charts are drawn by a mount() call rather than a declarative component API."],
  ["Recharts", "React components for standard charts, configured with props.", "You are building a dashboard in React and want standard charts that update with your app's state, backed by a large community and many examples."],
  ["Chart.js", "A canvas chart library configured with one JavaScript object; works in any framework.", "You want the common chart types quickly, in any stack, with good performance on many points and lots of plugins."],
  ["D3", "A low-level toolkit for binding data to SVG, canvas and HTML. Chartreuse is built on it.", "You need a chart nobody ships and want full control over every mark, scale and transition, and you have time to build it."],
  ["Flourish", "A hosted, no-code editor with templates, including bar chart races and scrolling stories.", "The person making the chart doesn't write code, or you want hosted interactive embeds and story templates edited in a browser."],
  ["Datawrapper", "A hosted, no-code editor used by many newsrooms for charts, maps and tables.", "You need clean, accessible, responsive charts and maps for articles, made by editors in a browser, with no motion needed."],
];
function comparePage(all: Meta[]): Page {
  const body = `<main class="wrap static"><header class="page-h"><p style="font:500 13px var(--f-mono)">Compare</p><h1>Chartreuse compared with Recharts, Chart.js, D3, Flourish and Datawrapper</h1>
<p>Each of these is the right pick for someone. This page says when, plainly. Chartreuse is the newest and smallest of them.</p></header>
<section class="side" style="padding-block:24px 48px">
<h2 class="sec">At a glance</h2><table style="border-collapse:collapse;width:100%"><thead><tr><th style="text-align:left">Tool</th><th style="text-align:left">What it is</th><th style="text-align:left">The better pick when</th></tr></thead>
<tbody>${COMPARE.map(([t, w, b]) => `<tr><td style="vertical-align:top;padding:6px 8px 6px 0"><b>${esc(t)}</b></td><td style="vertical-align:top;padding:6px 8px">${esc(w)}</td><td style="vertical-align:top;padding:6px 0 6px 8px">${esc(b)}</td></tr>`).join("")}</tbody></table>
<h2 class="sec">Code or no code</h2><p>Recharts, Chart.js, D3 and Chartreuse are code. Flourish and Datawrapper are hosted editors: nobody on the team needs to program, and the chart lives on their service.</p>
<h2 class="sec">Motion and video</h2><p>Chartreuse charts animate once when they come into view and can be recorded to MP4 with <code>npx chartreuse render</code> (see <a href="/guides/animated-charts-for-video/">animated charts for video</a>). Recharts and Chart.js animate on load and on update, which suits dashboards. D3 can animate anything you write. Flourish's race and story templates move; Datawrapper charts are mostly still.</p>
<h2 class="sec">For AI agents</h2><p>Chartreuse ships an MCP server (<code>npx -y chartreuse mcp</code>), an agent skill, <a href="/llms.txt">llms.txt</a> and a Markdown page per chart with use/avoid lists, so an agent can choose a chart for given data and install its source. Agents also write Recharts, Chart.js and D3 code well from what they learned in training; that is a fine route for standard charts.</p>
<h2 class="sec">Cost and licence</h2><p>Recharts, Chart.js and D3 are free and open source. Chartreuse's ${all.filter((m) => m.tier === "free").length} everyday charts are free (MIT); ${PRO_ON_SALE ? `the other charts, clean export and the theme builder are $49 once (<a href="/pricing">pricing</a>).` : `the other charts, clean export and the theme builder are <a href="/pricing">Pro</a>, not released yet.`} Flourish and Datawrapper have free plans and paid plans; check their sites for current terms.</p>
<h2 class="sec">Find a chart by your data</h2>${famLinks()}</section></main>`;
  return { path: "/compare/", file: "compare/index.html", title: "Chartreuse vs Recharts, Chart.js, D3, Flourish and Datawrapper: which to use", type: "article",
    description: "An honest comparison of chart tools: when Recharts, Chart.js, D3, Flourish, Datawrapper or Chartreuse is the better pick, for dashboards, articles, custom charts and video.", body,
    jsonld: [{ "@context": "https://schema.org", "@type": "Article", headline: "Chartreuse compared with Recharts, Chart.js, D3, Flourish and Datawrapper", url: `${SITE}/compare/`, author: org, dateModified: new Date().toISOString().slice(0, 10) }] };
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
    <meta name="twitter:card" content="summary" />${p.extraHead ?? ""}
    ${p.jsonld.map(ld).join("\n    ")}<!--/seo-->`;
  if (!HEAD_RE.test(tpl)) throw new Error("dist/index.html has no <title> + description to replace");
  return tpl.replace(HEAD_RE, () => head).replace(/<div id="root">[\s\S]*?<\/div>(?=\s*<\/body>|\s*<script)|<div id="root"><!--static-->[\s\S]*?<!--\/static--><\/div>/,
    () => `<div id="root"><!--static-->${nav(total)}\n${p.body}\n${foot}<!--/static--></div>`);
}

function main() {
  const tplPath = join(DIST, "index.html");
  if (!existsSync(tplPath)) { console.error("pages: run `vite build` first (no dist/index.html)"); process.exit(1); }
  const tpl = readFileSync(tplPath, "utf8");
  const all = (loadAll().out as Meta[]).sort((a, b) => a.name.localeCompare(b.name));
  const pages: Page[] = [homePage(all), chartsPage(all), pricingPage(all), guidePage(all), comparePage(all), ...FAMILIES.map((f) => familyPage(f, all)), ...all.map((m) => chartPage(m, all))];
  for (const p of pages) { const f = join(DIST, p.file); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, render(tpl, p, all.length)); }
  const today = new Date().toISOString().slice(0, 10);
  writeFileSync(join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${esc(SITE + p.path)}</loc><lastmod>${today}</lastmod></url>`).join("\n")}\n  <url><loc>${SITE}/llms.txt</loc></url>\n</urlset>\n`);
  const bots = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot", "anthropic-ai", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "CCBot", "Bytespider", "Amazonbot", "meta-externalagent", "DuckAssistBot", "MistralAI-User"];
  writeFileSync(join(DIST, "robots.txt"), `# Everyone, including AI crawlers and answer engines, may read every page. Agents: start at /llms.txt.\nUser-agent: *\nAllow: /\n\n${bots.map((b) => `User-agent: ${b}\nAllow: /`).join("\n\n")}\n\nSitemap: ${SITE}/sitemap.xml\n`);
  console.log(`pages: ${pages.length} static pages, sitemap.xml, robots.txt · base ${SITE}`);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
