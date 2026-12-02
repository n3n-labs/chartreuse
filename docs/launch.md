# Chartreuse launch plan (agreed with Neha, 2026-12-01)

## Goal

**Reach, plus Neha using Chartreuse in her own posts and videos, plus a minimal proof that people will pay.**

- She learns marketing by doing it.
- Low admin beats every other wish: everything is set up once and then runs without upkeep.

## Who it's for

1. Creators and writers first.
2. Developers making videos with AI agents.

It is built for agents: an agent picks the chart, installs it, and renders the output.

## The offer

| | Free | Pro |
|---|---|---|
| Charts | 134 everyday forms, all ten data types | +66 signature forms (physics, imagined places, guess and reveal, data art, expert forms) |
| Outputs | live chart code | **finished outputs**: PNG and MP4 (9:16, 16:9) from your data, rendered on your own machine by your own agent |
| Licence | MIT | MIT once bought (buyers may publish it) |
| Price | $0 | **$49 once**, USD, one price |
| Delivery | public repo, npm, registry | Polar grants access to a private GitHub repo |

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
  - `chartreuse render <id> --data rows.csv --format mp4|png --size 1080x1920`, run locally with Playwright;
  - the agent skill;
  - drop the Worker and switch Pro delivery to the repo;
  - pin all versions;
  - the answer pages.
- **Week 2 (Neha, about an hour):** a Polar account (bank and ID check) and the product at $49 with GitHub repo access; a domain; the private Pro repo. Then I deploy the static site to Cloudflare, push the public repo, publish to npm, and submit the directory listings.
- **Week 3:** warm-up chart posts on X, then Show HN on a Tuesday or Wednesday morning (US time). Neha answers comments that day. After launch, a write-up of what worked.

## 90-day review

| Buyers | Do |
|---|---|
| 30+ (about $1,380 kept) | keep it; raise the price at about 100 Pro charts |
| 10–30 | the price is fine and the reach isn't: more posts, no discount |
| under 10 after HN and two pushes | make it all free, unDraw-style, and keep it for reach |

Also count GitHub stars (target 500) and Chartreuse charts in Neha's posts and videos (target 6+).
