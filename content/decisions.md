# Decisions

| Date | Decision | Why | Alternatives turned down |
|---|---|---|---|
| 2026-12-06 | Launch free first: Pro charts live to try, not on sale; one switch turns the sale on later | reach first; selling waits on an open question (personal, not for posts) | Selling Pro at launch |
| 2026-12-05 | Geometry owns placement checks; Jev judges only meaning, on crops, as single contradiction claims | measured answers are exact and free; Jev flipped on whole frames | Asking Jev whether a note is clear of text |
| 2026-12-05 | One Git commit hook for content, with Jev deciding what is worth logging | a reminder on every commit is noise; Git hooks reach every agent | A Claude-only hook; reminding on every commit |
| 2026-12-05 | Charts take any data in their shape; key names are free | agents and users bring their own data; 100 charts only worked with their example | One chart per dataset; requiring the example's key names |
| 2026-12-05 | Users' data never gets the example's hints (words, groups, settings) | wrong words are worse than neutral ones | Keeping example words until overridden |
| 2026-12-05 | Callouts: label by default, ring for crowded charts, arrow only on request | arrows everywhere stopped meaning anything ("overindexed") | Arrow on every chart |
| 2026-12-05 | Title emphasis: ink (the finding's mark colour, pastel) on multicoloured charts, underline on one-colour ones | colour should tie the words to a mark; on one-colour charts it ties to nothing | Underline everywhere; ink everywhere |
| 2026-12-05 | Retire /themes; the theme gallery and brand builder live in the Studio | one place to style a chart | A separate Themes page |
| 2026-12-05 | An add-chart skill plus a grader for any agent adding a chart | correctness is checkable; taste gets a written quality bar | Rules in AGENTS.md only |
| 2026-12-05 | A callout only where it names the proving mark and the drawing does not already | redundant notes were most of the clutter | Keeping callouts and restyling them |
| 2026-12-03 | Play steps only where the story unfolds in time or stages | hover already reads items; steps were tours | Steps on every chart |
| 2026-12-03 | One sound budget: silent steps, at most ~3 sounds/s, quiet while drawing, per-chart mute | sound must support, never startle | Sound per step; per-chart rules |
| 2026-12-03 | Annotations are data (meta.annotations), not code | agents and the Studio can set them | Hand-drawn notes in each chart |
| 2026-12-03 | Themes style the chart frame; the app UI keeps one token set | a theme should not restyle the product | Themes restyling the whole app |
| 2026-12-03 | Find charts by pasting your data, in everyday words | people know their data, not chart names | Technical category browsing only |
| 2026-12-02 | Physics: Calm default, configurable bounce, springy hover off | restraint is the ASMR | Toy box mode (rejected) |
| 2026-11-30 | Build a chart library (Chartreuse), not one-off charts | Neha wants a library like a UI kit, usable by people and agents, for her posts and videos first | Charts per post with a generic library |
| 2026-11-30 | Colours from Iroshizuku inks, lighter rows 3–4 | her own taste; warmer and more distinctive than default palettes | Anthropic Economic Index palette; default d3 schemes |
| 2026-11-30 | Dark theme "Graphite" (warm charcoal) | reads like a new-age reading device, pairs with warm paper | Night e-paper, Amber dusk, Shin-kai navy |
| 2026-11-30 | Name: Chartreuse | colour of the brand green; "Chartereuse is final" | chartuse, iroshi |
| 2026-11-30 | Agent-first (llms.txt, catalogue, MCP, skill) | agents will choose charts for users; AEO matters | Web UI only |
| 2026-11-30 | Substack: PNG plus a link to the live chart | Substack can't run interactive charts | Embeds only |
| 2026-12-01 | Real public data only, never Neha's own dataset | trust and licences; examples must be checkable | Synthetic examples |
| 2026-12-01 | Group and filter by data type only; drop "niche" tag | people choose by the data they have, not by style | Style families (imagined, play, story, generative) |
| 2026-12-01 | Open core: free charts MIT, Pro paid | reach from free + agents; proof people pay from Pro | Pure OSS like unDraw; subscription |
| 2026-12-01 | 62 free (forms every library has) / 138 Pro | give people a reason to buy; free still covers every data type | 134 free / 66 Pro |
| 2026-12-01 | Price $49 once, one plan, USD | under-fifty feel; stronger signal than $29; 4–6× under dev kits | $129/$399; $39; tiers; launch discounts; PPP |
| 2026-12-01 | Polar as payment (merchant of record) | handles tax/VAT, receipts, refunds; ~4% + 40¢ | Gumroad (10%), Lemon Squeezy, Stripe alone, Etsy, Shopify, Envato |
| 2026-12-01 | Pro delivered as private GitHub repo access; Pro code MIT once bought | no licence server, no keys, no admin | Licence-key Worker (built, then removed) |
| 2026-12-01 | Low admin wins: no support email, no Discord, refunds without questions | Neha's admin aversion beats her wishes | Support desk, community |
| 2026-12-02 | Domain chartreuse.dev | ~$9 first year, ~$13/yr; plain name | chartreuse.studio (~$42/yr renewal), .ink |
| 2026-12-02 | Soft and Bold tones for every theme | gentle for posts, punchy for product videos | One tone |
| 2026-12-02 | Default = Iroshizuku Soft: pastel fills, deep shades for lines and dots | keeps the look she loves and stays readable (lines ≥3:1) | Deeper inks everywhere; keep pastels unchanged |
| 2026-12-02 | Backgrounds are a separate setting; Soft: warm paper + Midori cream; Bold: Frost + Steel | any theme on any paper | Paper fixed per theme |
| 2026-12-02 | Midori cream #f7f2e6, not the photo-matched #faf8e9 | the photo-matched one was too yellow | #faf8e9 |
| 2026-12-02 | Midori grid: uniform, gap at every crossing, no stronger every-5th line | matches her own notebook | Solid grid; major lines |
| 2026-12-02 | Black-and-white "ink" theme with hatching for later series | greys alone can't separate 6 series | Fewer series only |
| 2026-12-02 | Fonts by tone: Bold Geist/Geist Mono; Soft Inter Display/Hanken/Shantell Sans | clean like the working reference, with a polished hand for notes | Fraunces titles; Caveat hand |
| 2026-12-02 | Highlighter in lightened theme inks for Soft | the "one human touch" of the reference cover | — |
| 2026-12-02 | Video rendered on the buyer's machine, no AI | no cost to us, no tokens | Hosted rendering |
| 2026-12-02 | Watermark on free exports, clean on Pro | incentive to buy and free advertising | No watermark |
| 2026-12-02 | Sound themes in code (no files); videos with sound by default | small, licence-free; sound is part of the brand | Recorded sample packs; silent videos |
| 2026-12-02 | Citations small, animated, never covering the chart | required for CC BY data and honest; unobtrusive | Large source footers |
| 2026-12-02 | Example data via the user's agents now; free site tries at launch | zero cost now; best demo at launch | BYOK on the site |
| 2026-12-02 | Made-up data always labelled "Illustrative data, generated by AI, not real" | stop fake charts being shared as fact | Unlabelled examples |
| 2026-12-02 | PostHog, cookieless, IP discarded; CLI telemetry on by default with an off switch | track like a startup without a consent banner or personal data | Cloudflare analytics only; opt-in telemetry |
| 2026-12-02 | Every chart labelled "Works on mobile" / "Not recommended for mobile", strict rule | most viewing happens on phones | No label; lower thresholds |
| 2026-12-02 | Every chart follows the data's units and ranges | buyers chart their own numbers | Keep example units |
| 2026-12-02 | Founder mode: Claude decides, Neha backs; stops only at money, sign-ins, public/irreversible steps | momentum; Neha isn't the bottleneck | Approve every call |
| 2026-12-02 | Launch on Show HN, Tue 15 Dec 2026 | developers and creators who use agents | Product Hunt first |
