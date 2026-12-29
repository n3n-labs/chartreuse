import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { parsePost, loadPosts, mdToHtml, inline, logPages, rss } from "../scripts/log.ts";

const ROOT = new URL("..", import.meta.url).pathname;

test("every post in log/ parses, newest first, with a summary short enough for search", () => {
  const posts = loadPosts(join(ROOT, "log"));
  assert.ok(posts.length > 0);
  for (let i = 1; i < posts.length; i++) assert.ok(posts[i - 1].date >= posts[i].date, "newest first");
  for (const p of posts) assert.ok(p.summary.length <= 170, `${p.slug}: summary ${p.summary.length} chars`);
  assert.equal(new Set(posts.map((p) => p.slug)).size, posts.length, "slugs are unique");
});

test("the public log never mentions selling or the private notes' reference material", () => {
  for (const p of loadPosts(join(ROOT, "log"))) assert.doesNotMatch(p.md, /\$\d|price|pricing|\bpro tier\b|\bbuy\b|checkout|polar|sponsor/i, p.slug);
});

test("a post needs title, date and summary", () => {
  assert.throws(() => parsePost("2026-12-01-x.md", "no head"));
  assert.throws(() => parsePost("2026-12-01-x.md", "---\ntitle: A\ndate: 2026-12-01\n---\nBody"));
  const p = parsePost("2026-12-01-hello-world.md", "---\ntitle: Hello: world\ndate: 2026-12-01\nsummary: S\nquery: q\n---\nBody");
  assert.equal(p.slug, "hello-world"); assert.equal(p.title, "Hello: world");
});

test("the small Markdown escapes HTML and keeps code literal", () => {
  assert.equal(inline("a `<img src=x>` **b** *c* [d](/e)"), 'a <code>&lt;img src=x&gt;</code> <strong>b</strong> <em>c</em> <a href="/e">d</a>');
  assert.equal(inline("[x](javascript:void)"), "x");
  // images: https or site-relative sources become a lazy <img>, before the link rule; anything else keeps only its alt text
  assert.equal(inline("![Oil, 2020](https://chartreuse.dev/log/media/a.png)"), '<img src="https://chartreuse.dev/log/media/a.png" alt="Oil, 2020" loading="lazy">');
  assert.equal(inline("see ![a <b>](/log/media/a.gif) and [d](/e)"), 'see <img src="/log/media/a.gif" alt="a &lt;b&gt;" loading="lazy"> and <a href="/e">d</a>');
  assert.equal(inline("![x](javascript:alert(1))"), "x)");
  assert.equal(inline("![x](http://example.com/a.png)"), "x");
  assert.equal(mdToHtml("## H\n\n- one\n- two\n\npara\nline"), "<h2>H</h2>\n<ul><li>one</li><li>two</li></ul>\n<p>para line</p>");
  assert.equal(mdToHtml("```\n<b>\n```"), "<pre><code>&lt;b&gt;</code></pre>");
});

test("pages carry Article JSON-LD and the feed lists every post", () => {
  const posts = loadPosts(join(ROOT, "log")), pages = logPages(posts, "https://chartreuse.dev");
  assert.equal(pages.length, posts.length + 1);
  assert.equal(pages[0].path, "/log/");
  for (const p of pages.slice(1)) { assert.equal((p.jsonld[0] as { "@type": string })["@type"], "Article"); assert.match(p.body, /<main class="wrap static log/); }
  const x = rss(posts, "https://chartreuse.dev");
  assert.equal((x.match(/<item>/g) || []).length, posts.length);
  assert.doesNotMatch(x, /href="\//, "links in the feed are absolute");
});

test("each post has an SEO job: its query is in the title, slug, summary and first paragraph, and it links to pages that exist", async () => {
  const { existsSync } = await import("node:fs");
  for (const p of loadPosts(join(ROOT, "log"))) {
    const q = p.query.toLowerCase(), first = p.md.split("\n\n")[0];
    // every word of the query, in any order ("bar chart race in JavaScript" counts for "bar chart race javascript")
    const has = (t: string) => q.split(/\s+/).every((w) => new RegExp(`\\b${w}\\b`, "i").test(t));
    assert.ok(has(p.title), `${p.slug}: title lacks "${q}"`);
    assert.ok(has(p.summary), `${p.slug}: summary lacks "${q}"`);
    assert.ok(has(first), `${p.slug}: first paragraph lacks "${q}"`);
    assert.equal(p.slug, q.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), `${p.slug}: slug should be the query`);
    const links = [...p.md.matchAll(/\]\((\/[^)#]*)\)/g)].map((m) => m[1]);
    assert.ok(links.length >= 2, `${p.slug}: at least two internal links`);
    for (const l of links) {
      const chart = /^\/charts\/([a-z0-9-]+)$/.exec(l);
      const ok = chart ? [...["compare","flow","hierarchy","maps","parts","relationships","scale","spread","text","time"]].some((f) => existsSync(join(ROOT, "src/charts", f, chart[1])))
        : l.startsWith("/docs/") ? existsSync(join(ROOT, "site-docs/src/content/docs", l.slice(6).replace(/\/$/, "") + ".md")) || existsSync(join(ROOT, "site-docs/src/content/docs", l.slice(6), "index.md")) || existsSync(join(ROOT, "site-docs/src/content/docs", l.slice(6), "index.mdx"))
        : /^\/(guides\/[a-z0-9-]+\/|for\/[a-z]+\/|compare\/)$/.test(l);
      assert.ok(ok, `${p.slug}: link ${l} has no page`);
    }
  }
});

test("each post ends by sending the reader to an install and a GitHub star (the 10k installs and stars goal)", () => {
  for (const p of loadPosts(join(ROOT, "log"))) {
    assert.match(p.md, /npx chartreuse(@[0-9.]+)? add [a-z0-9-]+/, `${p.slug}: no install command`);
    assert.match(p.md, /\]\(https:\/\/github\.com\/n3n-labs\/chartreuse(\?utm_source=[a-z][a-z0-9-]*)?\)/, `${p.slug}: no star link`);
  }
});
