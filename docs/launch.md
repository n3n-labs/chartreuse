# Chartreuse launch plan (2026-12-01)

## The model: open core, pay once

**Recommendation: open core, not pure OSS like unDraw, and not a subscription.**

- **unDraw-style (all free, no account)** gets reach and backlinks but no income. unDraw's owner funds it from other work.
- **Subscription** fits a hosted service with running costs. Chartreuse is code you copy into your project, and buyers in this market pay once: Tailwind Plus, Motion+ and the shadcn "Pro" block kits (Magic UI, Aceternity) are all one-time.
- **Open core** gives both: 134 everyday charts free under MIT bring traffic, GitHub stars and, most of all, **agents**. An agent picks the free option it can install without asking. The 66 signature charts nobody else has are what people pay for.

## Free vs Pro: the rule

- **Free (134):** every form a person expects from a chart library: bars, lines, areas, scatter, maps, trees, flows, distributions, text. Every data type keeps at least 6 free charts, so nobody gets stuck.
- **Pro (66):** the signature forms: physics (marble race, galton board, gravity sort, physics drop), imagined places (archipelago, kingdom map, metro map, weather map), guess-and-reveal and scrolly story mechanics, generative data art, and expert forms (horizon, hive plot, UpSet, raincloud, word tree).
- **Warming stripes stays free on purpose.** It is the best-known data-art chart and a good hook.

Each chart's `meta.json` has `"tier": "free" | "pro"`. Moving a chart between tiers means changing that one field.

## Pricing

| Plan | Price | Who |
|---|---|---|
| Free | $0 | 134 charts, MIT, CLI, registry, MCP |
| Pro | **$129 once** | 1 person, all 200, unlimited projects incl. client work, future Pro charts included |
| Team | **$399 once** | up to 10 people, one key each, company invoice |

Reasoning:

- The Pro kits it sits next to run about $129–299 one-time. A new brand with 66 charts should launch at the low end.
- Raise the price as the Pro set grows (say $149 at 100 Pro charts). Early buyers keep everything they paid for.
- Optional: a launch week at $99.

## Payment: Polar

Polar acts as merchant of record, so it handles:

- card payment;
- sales tax and VAT worldwide, which matters because Neha would otherwise have to register for tax in each country;
- invoices and refunds;
- a licence key it issues automatically.

Its fee is about 4% + 40¢ per sale. Lemon Squeezy (about 5% + 50¢) is the fallback. Stripe alone would leave the tax with her.

The Worker checks each key with Polar's server-side validate call (`POST /v1/license-keys/validate`, organisation token). It also checks that the key belongs to the Pro benefit. Answers are cached for an hour; a Polar outage is never cached as a refusal.

## How usage is handled

- **No metering.** Buyers get unlimited projects, installs and renders, and the code runs on their side, so we have no running cost per use.
- **One daily cap per key** (1,000 installs a day, `DAILY_LIMIT`). It stops a leaked key from becoming a public download source.
- **Revoking a key in Polar** (a refund, or a leaked key) cuts it off within an hour.
- **Honest limit:** the live site shows Pro charts working, so their compiled code reaches every visitor's browser. The licence sells the clean source, updates and agent installs, as Tailwind Plus does. Don't spend effort on obfuscation.

## Agent access (built)

| Channel | What it gives |
|---|---|
| `/llms.txt`, `/llms-full.txt`, `/charts/<id>.md` | the catalogue, use/avoid lists and fields, open to every agent (including Pro charts, so agents can recommend them) |
| `/r/index.json`, `/r/<id>.json` | shadcn-format registry items: `npx shadcn add <url>` works; Pro items at `/api/r/<id>.json` with `Authorization: Bearer <key>` |
| `npx chartreuse add <id>` | the CLI: core plus chart as source, prints the npm deps and a `mount()` snippet; `login <key>` for Pro |
| MCP server (`npm run mcp`) | `suggest_charts`, `profile_data`, `get_chart`, `get_example_data`, `get_code`. For a Pro chart without a key, `get_code` explains the licence and suggests a free chart of the same type. |

## What is built and tested locally

- Tier on every chart.
- Pro badge, "Get the code" panel and `/pricing`.
- `mount()`, so a chart can be used without React.
- Registry builder (`npm run registry`):
  - free items go to `public/r`;
  - Pro items go only to `dist-pro/r`, which is gitignored.
- CLI.
- Licence Worker (`worker/handler.ts`, 9 tests), run inside the dev server with the test key `dev-pro-key`.
- MIT `LICENSE` and a draft `LICENSE-PRO.md`.
- `scripts/export-oss.mjs`, which writes the public repo without the Pro charts.

Tested end to end in a throwaway project:

1. list;
2. add a free chart;
3. a Pro chart refused without a key;
4. a wrong key refused;
5. login;
6. Pro installs;
7. all four charts draw from `mount()` alone (Jev 0.91).

## What Neha does (nothing here has happened yet)

1. **Name and domain.** Check that `chartreuse` is free on npm. If not, use `@chartreuse/cli` or another name. Buy a domain (chartreuse.dev / .ink / getchartreuse.com).
2. **Polar account:**
   - create the organisation and two products (Pro $129, Team $399) with a licence key benefit;
   - copy the organisation id, benefit id and an organisation access token with `license_keys:write`;
   - test the whole flow in the Polar sandbox first.
3. **Cloudflare** (she already uses it for R2):
   - create the private R2 bucket `chartreuse-pro` and a KV namespace;
   - `wrangler secret put` POLAR_TOKEN / POLAR_ORG_ID / POLAR_BENEFIT_ID;
   - build with `CHARTREUSE_SITE=https://<domain> VITE_POLAR_CHECKOUT_PERSONAL=… VITE_POLAR_CHECKOUT_TEAM=… npm run build`;
   - upload `dist-pro/r/*` to the bucket;
   - `wrangler deploy`.
4. **Public repo:** run `node scripts/export-oss.mjs ../chartreuse-oss` and push it to a new public GitHub repo. This private repo stays the source.
5. **Publish the CLI to npm**, with the default `SITE` in `cli/chartreuse.mjs` set to the domain.
6. **Legal pass** on `LICENSE-PRO.md`, a terms page and a privacy page. Polar's checkout covers buyer terms for payment.
7. **Launch posts:** X (her account) and Show HN; later, listings in the shadcn registry directory and MCP directories.

## Open decisions

1. "Every Pro chart we add" is a lifetime-updates promise. The alternative is one year of updates, then a renewal at a discount. **Recommendation: keep lifetime at launch.**
2. Team at $399 for 10 people, or per-seat pricing. **Recommendation: flat $399.**
3. A hosted render API (PNG/MP4 export for Substack and video) would be the one metered, monthly product. **Recommendation: later, once Pro sells.**
