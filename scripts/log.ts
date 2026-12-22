// The public blog at /log/: stories from the build, from log/*.md (see log/README.md). Used by scripts/pages.ts, which
// writes the pages; this file also writes /log/rss.xml and a Markdown copy of each post (/log/<slug>.md) for agents.
// Only log/ is read. content/log.md holds private working notes and is never published from here.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

// query: the one search phrase the post is written to rank for (chartreuse-hq roadmap/keywords.md); it goes in the title, slug,
// first paragraph and summary (tests/log.test.ts checks), and into the Article JSON-LD keywords.
export type Post = { slug: string; title: string; date: string; summary: string; query: string; body: string; md: string; minutes: number };

const esc = (s: unknown) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// `title: …` lines between --- fences, then the Markdown body
export function parsePost(file: string, text: string): Post {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text.replace(/\r\n/g, "\n"));
  if (!m) throw new Error(`log/${file}: needs title, date, summary and query between --- lines at the top`);
  const head: Record<string, string> = {};
  for (const line of m[1].split("\n")) { const i = line.indexOf(":"); if (i > 0) head[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"(.*)"$/, "$1"); }
  const slug = file.replace(/\.md$/, "").replace(/^\d{4}-\d{2}-\d{2}-/, "");
  for (const k of ["title", "date", "summary", "query"]) if (!head[k]) throw new Error(`log/${file}: missing ${k}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(head.date)) throw new Error(`log/${file}: date must be YYYY-MM-DD`);
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error(`log/${file}: name must be YYYY-MM-DD-lowercase-words.md`);
  const md = m[2].trim();
  return { slug, title: head.title, date: head.date, summary: head.summary, query: head.query, md, body: mdToHtml(md), minutes: Math.max(1, Math.round(md.split(/\s+/).length / 220)) };
}

// Newest first; two posts on one day keep file-name order reversed (the later-named file first).
export function loadPosts(dir: string): Post[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}-.+\.md$/.test(f)).sort().reverse().map((f) => parsePost(f, readFileSync(join(dir, f), "utf8")));
}

// ---------- a deliberately small Markdown: paragraphs, ## and ### headings, - and 1. lists, ``` code, `code`, **bold**, *italic*, [links](url)
export function inline(s: string): string {
  const codes: string[] = [];
  let t = s.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  t = esc(t)
    // images first (else the link rule eats the [alt](src) inside them): https or site-relative sources only
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, src) => /^(https:\/\/|\/)/.test(src) ? `<img src="${src}" alt="${alt}" loading="lazy">` : alt)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, href) => /^(https?:\/\/|\/|#)/.test(href) ? `<a href="${href}">${text}</a>` : text)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, "$1<em>$2</em>");
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[+i])}</code>`);
}

export function mdToHtml(md: string): string {
  const out: string[] = [], lines = md.split("\n");
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (l.startsWith("```")) {
      const code: string[] = []; i++;
      while (i < lines.length && !lines[i].startsWith("```")) code.push(lines[i++]);
      i++; out.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`); continue;
    }
    const h = /^(#{2,3})\s+(.*)$/.exec(l);
    if (h) { out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    const listRe = /^\s*(?:[-*]|\d+\.)\s+/;
    if (listRe.test(l)) {
      const ordered = /^\s*\d+\./.test(l), items: string[] = [];
      while (i < lines.length && lines[i].trim()) {
        if (listRe.test(lines[i])) items.push(lines[i].replace(listRe, "")); else items[items.length - 1] += " " + lines[i].trim();
        i++;
      }
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag}>${items.map((x) => `<li>${inline(x)}</li>`).join("")}</${tag}>`); continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !lines[i].startsWith("```") && !/^#{2,3}\s/.test(lines[i]) && !listRe.test(lines[i])) para.push(lines[i++].trim());
    out.push(`<p>${inline(para.join(" "))}</p>`);
  }
  return out.join("\n");
}

// "2026-12-15" -> "15 Dec 2026"
export const niceDate = (d: string) => { const [y, m, day] = d.split("-").map(Number); return `${day} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`; };

// ---------- pages (same Page shape as scripts/pages.ts)
type Page = { path: string; file: string; title: string; description: string; body: string; jsonld: unknown[]; type?: string; extraHead?: string };
const AUTHOR = { "@type": "Person", name: "Neha Nupoor", url: "https://x.com/neha_nupoor" };
const FEED = `<link rel="alternate" type="application/rss+xml" title="Chartreuse.js blog" href="/log/rss.xml" />`;
const INTRO = "Essays about building Chartreuse.js, an open-source chart library with motion and sound.";

export function logPages(posts: Post[], site: string): Page[] {
  if (!posts.length) return [];
  const list: Page = {
    path: "/log/", file: "log/index.html", title: "Blog: building Chartreuse.js in public · Chartreuse",
    description: INTRO, extraHead: FEED,
    body: `<main class="wrap static log">
<header class="log-h"><p class="log-kicker"><a href="/">Chartreuse</a> / Blog</p><h1>Building Chartreuse</h1><p>${esc(INTRO)}</p><p class="log-meta"><a href="/log/rss.xml">RSS</a></p></header>
<ol class="log-list">${posts.map((p) => `<li><p class="log-date"><time datetime="${p.date}">${niceDate(p.date)}</time> · ${p.minutes} min read</p><h2><a href="/log/${p.slug}/">${esc(p.title)}</a></h2><p>${esc(p.summary)}</p></li>`).join("\n")}</ol></main>`,
    jsonld: [{ "@context": "https://schema.org", "@type": "Blog", name: "Chartreuse.js blog", description: INTRO, url: `${site}/log/`, author: AUTHOR,
      blogPost: posts.map((p) => ({ "@type": "BlogPosting", headline: p.title, datePublished: p.date, url: `${site}/log/${p.slug}/` })) }],
  };
  const pages = posts.map((p, i): Page => {
    const newer = posts[i - 1], older = posts[i + 1];
    return {
      path: `/log/${p.slug}/`, file: `log/${p.slug}/index.html`, title: `${p.title} · Chartreuse.js blog`, description: p.summary, type: "article",
      extraHead: `${FEED}<link rel="alternate" type="text/markdown" href="/log/${p.slug}.md" /><meta property="article:published_time" content="${p.date}" />`,
      body: `<main class="wrap static log log-post">
<article><header class="log-h"><p class="log-kicker"><a href="/log/">Blog</a> · <time datetime="${p.date}">${niceDate(p.date)}</time> · ${p.minutes} min read</p><h1>${esc(p.title)}</h1></header>
<div class="log-body">${p.body}</div></article>
<nav class="log-nav" aria-label="More posts">${older ? `<a href="/log/${older.slug}/"><span>Older</span>${esc(older.title)}</a>` : "<span></span>"}${newer ? `<a class="log-newer" href="/log/${newer.slug}/"><span>Newer</span>${esc(newer.title)}</a>` : ""}</nav>
<p class="log-meta"><a href="/log/">All posts</a> · <a href="/log/rss.xml">RSS</a> · <a href="/charts">See the charts</a></p></main>`,
      jsonld: [{ "@context": "https://schema.org", "@type": "Article", headline: p.title, description: p.summary, datePublished: p.date, dateModified: p.date,
        url: `${site}/log/${p.slug}/`, mainEntityOfPage: `${site}/log/${p.slug}/`, image: `${site}/og.png`, author: AUTHOR,
        publisher: { "@type": "Organization", name: "Chartreuse", url: site, logo: { "@type": "ImageObject", url: `${site}/apple-touch-icon.png` } },
        isPartOf: { "@type": "Blog", name: "Chartreuse.js blog", url: `${site}/log/` }, keywords: [p.query, "Chartreuse.js", "JavaScript charts"], about: "Chartreuse.js, a JavaScript chart library with motion and sound" }],
    };
  });
  return [list, ...pages];
}

export function rss(posts: Post[], site: string): string {
  const rfc = (d: string) => new Date(`${d}T16:00:00Z`).toUTCString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>Chartreuse.js blog</title><link>${site}/log/</link><description>${esc(INTRO)}</description><language>en</language>
<atom:link href="${site}/log/rss.xml" rel="self" type="application/rss+xml" />${posts[0] ? `<lastBuildDate>${rfc(posts[0].date)}</lastBuildDate>` : ""}
${posts.map((p) => `<item><title>${esc(p.title)}</title><link>${site}/log/${p.slug}/</link><guid isPermaLink="true">${site}/log/${p.slug}/</guid><pubDate>${rfc(p.date)}</pubDate><description>${esc(p.summary)}</description><content:encoded xmlns:content="http://purl.org/rss/1.0/modules/content/"><![CDATA[${p.body.replace(/]]>/g, "]]]]><![CDATA[>").replace(/href="\//g, `href="${site}/`)}]]></content:encoded></item>`).join("\n")}
</channel></rss>
`;
}

// rss.xml and one .md per post, into dist/log/
export function writeLogFiles(posts: Post[], dist: string, site: string) {
  if (!posts.length) return;
  const dir = join(dist, "log"); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "rss.xml"), rss(posts, site));
  for (const p of posts) writeFileSync(join(dir, `${p.slug}.md`), `# ${p.title}\n\n${niceDate(p.date)} · ${site}/log/${p.slug}/\n\n${p.md}\n`);
}
