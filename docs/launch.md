# Chartreuse launch plan (agreed with Neha, 2026-12-01)

Free first (Neha 2026-12-06): Pro is not on sale until immigration advice clears selling; the switch is VITE_PRO_SALE / CHARTREUSE_PRO_SALE=1. When the sale opens, also restore the Pro wording in README.md, context7.json and skill/chartreuse/SKILL.md (static files the switch can't reach).

## Goal

**Reach, plus Neha using Chartreuse in her own posts and videos, plus a minimal proof that people will pay.**

- She learns marketing by doing it.
- Low admin beats every other wish: everything is set up once and then runs without upkeep.

## Who it's for

1. Creators and writers first.
2. Developers making videos with AI agents.

It is built for agents: an agent picks the chart, installs it, and renders the output.

## The offer

| | Free | Pro ($49 once) |
|---|---|---|
| Charts | **62** everyday forms every library has, 3–13 per data type, so agents always have a free answer | **+138**: everything nobody else has (bar race, annotations, highlights, story steps, physics, imagined places, data art, better versions of standard charts) |
| Video and images | MP4 and PNG with a small "Made with Chartreuse" mark (free advertising) | clean MP4 and PNG, no mark |
| Themes | about 6 ready-made themes (Iroshizuku is the default) | **brand-theme builder**: 1–3 brand colours (and fonts) in, a checked dark and light theme out |
| Licence | MIT | MIT once bought (buyers may publish it) |
| Delivery | public repo, npm, registry | Polar grants access to a private GitHub repo |

The pitch: "138 charts nobody else has, clean video and your own brand theme, for less than one month of most chart tools."

Rule for the split: a chart is free only if every free chart library already has it. Every chart stays viewable and tryable on the site. Moving a chart between tiers means changing its `tier` in `meta.json`.

## Themes and design language

- **A theme** is one tokens file: 6 inks, paper, surface, fg, muted, grid, rest, 3 fonts and a radius. Every chart reads only these tokens, so a theme restyles all 200 charts at once.
- **The design language** is one page every theme keeps, read by people and by agents through the skill:
  - at most 6 inks, always in a fixed order;
  - `rest` grey for marks that aren't highlighted;
  - text in text colours, never in a series colour;
  - subtle motion, sound off by default;
  - colours colourblind readers can tell apart, and readable contrast.
- **The builder** runs in the browser on the site and as `npx chartreuse theme --from "#hex,#hex"`. It shifts the inks until they pass the colourblind and contrast checks, in dark and light. No server and no AI.

## Video and image export (no AI, no tokens, nothing on Neha's side)

- `chartreuse render <id> --data rows.csv --format mp4|gif|png --size 1080x1920 [--theme theme.css]` runs on the buyer's machine.
- It opens a headless Chromium, steps the chart's motion frame by frame on a virtual clock, saves each frame, and joins them into an MP4 with ffmpeg (Remotion's method).
- Charts get a recorder-controlled clock (about 2 days of work); physics charts already use a fixed timestep.
- v1 is a silent MP4. Recording the synthesised sounds into the MP4 (with an OfflineAudioContext) comes in v2.
- Free renders carry the corner mark; Pro renders are clean.

## Pricing decisions

- **$49 one-time.** It keeps the "under fifty, no approval needed" feel. It sits 4–6 times under the developer kits ($199–299) and at the top of creator assets ($19–49).
- At $49 Polar keeps about 6–8% (5% + 50¢ worst case, +1.5% on non-US cards), so you take home about $45–46 a sale.
- **Left out on purpose:**
  - no tiers or team plan;
  - no discount codes or launch deals;
  - no prices by country;
  - no several currencies;
  - no price tests.
- **Check at setup:** whether Polar adds tax on top of the price or includes it. The aim is that the buyer sees one price and the EU VAT doesn't come out of the $49.
- Raise the price when the Pro set reaches about 100 charts. Earlier buyers keep what they have.

## Payment and delivery: Polar, once

Polar is the merchant of record. It handles:

- card, Apple Pay and Google Pay;
- tax worldwide;
- receipts.

It also grants buyers access to the private Pro repo. Refunds are approved with no questions, and a refund removes repo access automatically; test that in the Polar sandbox before launch.

- Disputes cost about $15 each, so the refund policy is stated plainly on the page.
- **No licence server.** The earlier Worker in `worker/` is replaced by GitHub repo access.
- No support email, no Discord, and issues off on the Pro repo. There's an FAQ instead.

## Channels

- **Sell:** only on Chartreuse's own site, through Polar.
- **Not using:** Etsy (buyers expect $3–10 Canva/After Effects files), Shopify (monthly fee, no tax handling, no traffic) and Envato (After Effects subscription market).
- **Later, maybe:** the Remotion Store. Its buyers are exactly ours, but it needs a Remotion add-on that has to be maintained.

## Agent discovery (one-time listings)

1. **Training data, which builds over months:**
   - the public open-source repo, with a README that says which chart for which data;
   - GitHub topics;
   - npm keywords;
   - the HN launch;
   - original chart posts on r/dataisbeautiful;
   - Neha's n3n posts.
2. **Search at answer time, which works straight away:** answer pages such as "best animated chart library for video", one per data type, and fair comparisons. `llms.txt` and the per-chart `.md` pages already exist.
3. **Directories:**
   - the official MCP registry, Smithery and Glama;
   - Context7;
   - skills.sh (the Chartreuse skill);
   - the Claude directory (a plugin with the skill and the MCP server);
   - the shadcn registry.
4. **Free first.** Agents recommend what they can install without paying. The MCP `get_code` tool offers a free chart of the same data type when asked for a Pro one.

## Build (about 3 weeks, then hands off)

- **Week 1:**
  - `chartreuse render` (frame clock, MP4/PNG, watermark on free);
  - themes: ready-made themes, the design-language page, the brand builder (site and CLI);
  - the agent skill;
  - pricing page and `get_code` updated for $49 and repo delivery;
  - drop the Worker and switch Pro delivery to the repo;
  - pin all versions;
  - the answer pages.
- **Week 2 (Neha, about an hour):** a Polar account (bank and ID check) and the product at $49 with GitHub repo access; the domain **chartreuse.dev** (chosen 2026-12-02; buy at Cloudflare Registrar, about $9 the first year then about $13/year, auto-renew on); the private Pro repo. Then I deploy the static site to Cloudflare, push the public repo, publish to npm, and submit the directory listings.
- **Week 3:** warm-up chart posts on X, then Show HN on a Tuesday or Wednesday morning (US time). Neha answers comments that day. After launch, a write-up of what worked.

## 90-day review

| Buyers | Do |
|---|---|
| 30+ (about $1,380 kept) | keep it; raise the price at about 100 Pro charts |
| 10–30 | the price is fine and the reach isn't: more posts, no discount |
| under 10 after HN and two pushes | make it all free, unDraw-style, and keep it for reach |

Also count GitHub stars (target 500) and Chartreuse charts in Neha's posts and videos (target 6+).
