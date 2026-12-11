# Feeds behind "Real world data for today"

Checked 2026-12-11 with `curl -H 'Origin: https://chartreuse.dev'`, the way a browser asks. A feed stays only if it needs no key, answers browser (CORS) requests, and one request per visitor per day can't reach its limit. Code: `src/lib/feeds.ts` (pool), `src/lib/rotation.ts` (which feed on which day), `src/lib/today.ts` (fetch, cache, fallbacks). Tests: `tests/feeds.test.ts` on the samples in `tests/fixtures/feeds/` (refresh with `node --experimental-strip-types --no-warnings scripts/feed-samples.ts`).

## Kept (15)

| id | Source | Chart | Notes |
|---|---|---|---|
| `usgs-quakes` | USGS M4.5+ day feed | bubble map | CORS `*`, static file |
| `open-meteo` | Open-Meteo forecast | lines | CORS `*`; free tier 10,000 calls a day, 1 request here |
| `air-quality-day` | Open-Meteo air quality (CAMS) | lines | same |
| `air-quality-now` | Open-Meteo air quality | sorted bars | same |
| `marine-waves` | Open-Meteo marine | sorted bars | same |
| `daylight-hours` | Open-Meteo forecast | sorted bars | same; polar night in December |
| `wind-gusts` | Open-Meteo forecast | sorted bars | same |
| `noaa-tides` | NOAA CO-OPS predictions | lines | CORS `*`; 6 requests (one per port); answers 504 now and then, so the feed carries on with at least 4 of 6 ports |
| `wikipedia-most-read` | Wikimedia featured feed | sorted bars | CORS `*`; yesterday's list, so the feed asks for yesterday |
| `wikipedia-on-this-day` | Wikimedia on-this-day (selected) | sorted bars | CORS `*`; events by century |
| `eonet-events` | NASA EONET | sorted bars | CORS `*`; wildfires left out (7,000+ open, they swamp everything) |
| `hacker-news` | HN Search (Algolia) | sorted bars | one request for the front page; CORS answers with the asking origin |
| `crypto-market-cap` | CoinGecko markets | sorted bars | CORS `*`; free tier is rate-limited per IP (about 5 to 15 a minute), fine at 1 a day |
| `crypto-week` | CoinGecko markets, 7-day sparkline | lines | same |
| `exchange-rates` | Frankfurter (ECB rates) | lines | CORS `*`; no key, no stated limit |

## Dropped

| Candidate | Why |
|---|---|
| NASA near-Earth asteroids (api.nasa.gov NeoWs) | needs `api_key`; `DEMO_KEY` is shared and capped at 30 an hour and 50 a day per IP, so it is a key in all but name |
| JPL close approaches (ssd-api.jpl.nasa.gov) | answers 200 but sends no `Access-Control-Allow-Origin`, so browsers block it |
| Open-Meteo river discharge (flood API) | works, but its 5 km grid only hits the river at the exact cell: Rhine at Cologne read 2 m³/s, 1 grid step away 790. Wrong numbers on a hero chart are worse than none |
| ISS positions (wheretheiss.at; CORS and limits were fine) | the only chart for points on a map is the bubble map, which sizes circles by earthquake energy: the ISS rendered as "Now alone: 55% of all 19 quakes of M0.5+". Needs its own chart before it can come back |
| Open-Notify ISS position | `http` only, blocked as mixed content on an https page |
| Hacker News Firebase API | top stories is one request, but each story's score is another: 31 requests per visitor |
| NOAA space weather Kp | CORS fine, but one series (a single line) draws thin on the line charts |
| Coinpaprika | 503 on the test request |
| Coinbase exchange rates | fiat only, no history; Frankfurter does it better |

## How the day is picked

UTC days since 1970 are cut into cycles as long as the pool. Each cycle plays every feed once, in a shuffle seeded by the cycle number (and `SALT`). The shuffle is built so a feed never comes back sooner than 14 days after it last played, across cycle boundaries too (a test checks five years). Same date, same feed, for everyone. `SALT` was chosen so Tue 15 Dec 2026 lands on `usgs-quakes`, the bubble map; changing `SALT` or the pool changes every day's pick.

If the pick fails, the next two feeds in the shuffle are tried (5 s each), then the last day saved in the browser (`cr.today.v2`), then the bubble map's built-in example with a note.
