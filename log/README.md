# Blog

The public blog (build in public) at [chartreuse.dev/log](https://chartreuse.dev/log/). One Markdown file per post, named
`YYYY-MM-DD-slug.md`, with `title`, `date`, `summary` and `query` at the top. `query` is the one search phrase the post is written to rank for (from chartreuse-hq `roadmap/keywords.md`); name the file after it and put it in the title, the first paragraph and the summary. Link to the chart, guide or docs page it's about. Don't take a topic the dev.to series (hq `drafts/devto/PLAN.md`) already owns. `scripts/log.ts` turns them into static pages, an
RSS feed (`/log/rss.xml`) and a Markdown copy per post for agents, at build time.

Only write here what is fine for anyone to read. The working notes in `content/log.md` stay private and are never read
by the build: copy an entry over by hand, in plain words, and leave out prices, people who didn't ask to be named,
costs, accounts and anything about selling.

Write each post as a short plain essay in the first person: one idea, real specifics, short sentences, no headings or bullet lists, no marketing words. Not release notes. Markdown kept small on purpose: paragraphs, `##` headings, lists, code blocks, `inline code`, **bold**, *italic* and links.
