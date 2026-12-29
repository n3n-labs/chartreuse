---
title: Look format
description: "The look JSON the Studio writes and chartreuse render --look reads: theme, tone, type sizes, fonts, frame, motion and add-ons."
---


A look is how a chart is shown: theme, type, frame and motion, in one JSON file. Make one in the Studio (`/studio/<id>`, or `npx chartreuse@0.1.6 studio <id>` for the link), then render with it:

```bash
npx chartreuse@0.1.6 render dumbbell --look look.json --format mp4 --size 1080x1920
```

A look never edits a chart file. The code is `src/lib/look.ts` (installed with the core as `chartreuse/lib/look.ts`); the site, `mount()` and `chartreuse render` all apply it with the same functions.

## Shape

Every key is optional: a missing key takes its default, so a look file usually holds only what you changed. `v` is the format's version.

```jsonc
{
  "v": 1,
  "theme": "iroshizuku",        // a ready-made theme (iroshizuku, ink, newsprint, mono, neon, nebula, sorbet, blueprint) or chartreuse/themes/<name>.css
  "tone": "soft",               // soft | bold
  "paper": "warm",              // warm | cream | frost | steel | own (the theme's own); left out with a theme other than iroshizuku, it is own
  "pattern": "none",            // none | card-dots | graph (the Studio: Plain, Dot grid, Graph paper); page-dots is accepted and is card-dots in a frame
  "mode": "dark",               // dark | light
  "text": {
    "title": null,              // px of the output image, 12-240; null: the frame's default for the size (51 at 9:16, 42 at 1:1, 45 at 16:9)
    "subtitle": null,           // the how-to-read line, px of the output image, 8-120; null: 26 at 9:16, else 23
    "labels": 1,                // scale of labels, axis ticks and other chart text, 0.5-3 (1 = the chart's own size)
    "values": 1,                // scale of values (text.v), 0.5-3
    "big": 1,                   // scale of display numbers (text.big), 0.5-3
    "weights": { "title": null, "labels": null, "values": null },   // 300 | 400 | … | 900; null: the theme's
    "fonts": { "display": "", "body": "", "hand": "" },            // "" (the tone's own) or a name from the list below
    "eyebrowSpacing": null      // letter-spacing of the eyebrow, em, 0-0.6; null: 0.18
  },
  "frame": {
    "size": "1080x1920",        // "WxH" of the output, both even, 200-4096
    "padding": null,            // px of the output image, 0-400; null: 60 at 9:16, else 48
    "radius": 0,                // px; above 0 the card sits on the paper with that margin and those corners
    "title": true, "howToRead": true, "eyebrow": true,
    "citation": true,           // the source line; only your own data (--data) can drop it
    "legend": true,             // legends drawn with kit.legend (class cr-legend)
    "detail": true,             // the detail strip on web pages (videos never show it)
    "watermark": true           // the Studio's preview of the "Made with Chartreuse" mark (free renders have it, Pro are clean)
  },
  "motion": {
    "speed": null,              // null: automatic, from the Play steps, so a video lands around 8-15 s (short charts stay 1x);
                                // or 0.25-3: chart time against video time (2 = twice as fast, half as long); sounds follow it
    "faster": 1,                // 1 | 1.5 | 2 | 3: on top of the speed (the Studio's Faster control, render --faster)
    "sound": false,             // a sound track in the video
    "soundTheme": "auto",       // auto (bold tone: bold, else quiet) | quiet | bold ("soft" is gone since 11 Dec and loads as quiet). Part of the look: a chart's own default never overrides it
    "soundLevel": "ambient",    // ambient (about -30 LUFS, peaks at most -12 dBFS: sits under a voice-over) | soft (-24) | normal (-18)
    "soundVolume": 1            // 0-1, on top of the level (0.5 is 6 dB quieter, 0 silent); live playback follows both
  },
  "annotations": true,          // underlines, highlighter, badges, arrows and notes (the eyebrow has its own switch)
  "addons": null,               // null: the chart's own add-ons (meta.annotations); [] none; or a list (/docs/guides/callouts/):
                                //   [{ "type": "callout", "at": "2024", "text": "{label}: {value}" },
                                //    { "type": "underline", "words": "warmest", "in": "title", "ink": 1 }]
  "physics": {                  // physics charts only; each reads the keys its meta.physics lists (see below)
    "gravity": 1,               // 0.2-3, × the chart's own
    "restitution": null,        // bounciness, 0-1; null: the chart's own
    "friction": null,           // 0-1; null: the chart's own
    "drag": null,               // air drag, 0-1; null: the chart's own
    "size": 1,                  // ball or particle size, 0.5-2, × the chart's own
    "count": 1,                 // how many balls or blocks, 0.25-2, × the chart's own (where the count isn't the data)
    "seed": null                // a whole number; null: the chart's own. The same seed gives the same result
  },
  "feel": {                     // every chart (src/lib/feel.ts); see Feel below
    "preset": "calm",           // calm | lively (springiness 1)
    "springiness": 0,           // 0-1: 0 the plain eases; above, transitions settle on a soft spring (1: about 1.5% overshoot)
    "hover": true               // a hovered mark leans and swells a little and settles back
  }
}
```

## Physics

Physics charts list the settings they read in `meta.physics` (galton-board: gravity, restitution, size, seed; physics-drop: gravity, restitution, friction, drag, size, seed; pile-up: all seven; others fewer). The Studio's Physics section shows only those, and a change re-runs the simulation; MCP `get_chart` lists them. A chart reads them with `ctx.physics({ seed, restitution, friction, drag })`, its own defaults in, the look's values out (plus `rand`, a random number generator seeded by `seed`); at the defaults it looks as it always did.

```bash
npx chartreuse@0.1.6 render galton-board --physics gravity=2 --physics restitution=0.8 --format mp4
```

`--physics key=value` is repeatable, goes over the look's `physics`, and takes `own` to go back to the chart's own value. Renders run on a fixed clock with seeded randomness, so the same settings and seed give the same video.

## Feel

How marks move and react, on every chart. Two settings:

- **Hover** (on by default): a hovered mark leans towards the pointer (at most about 2°), swells (at most about 4%) and settles back with no overshoot; its neighbours ripple, barely.
- **Springiness** (off by default): entries, updates and highlights run on a soft spring that overshoots at most about 1.5% (at 1) and settles; entering marks follow each other in a short domino (15 ms a mark at most) with a soft click as each lands. No wobble, no squash, no finishing pulse. On physics charts with springiness on, once the drop has settled you can grab and fling a ball, double-tap (or shake the phone) to shake the chart, and everything springs back into its exact place.

Presets: **Calm** (springiness 0, the default) and **Lively** (springiness 1); both keep the hover setting. Reduced motion always gets Calm with no hover. Old looks with `"preset": "toybox"` load as Lively, and the retired `wobble`, `squash`, `physics.spin` and `physics.trails` are accepted and dropped. `mount(el, render, { meta, data, feel: { springiness: 1, hover: false } })` sets it without a look.

Physics charts bounce a little more than they used to by default (galton-board's balls bounce two or three times on their pile; physics-drop restitution 0.55; bubble-pit 0.65; spring-bars 0.6; pile-up 0.12); that is the chart's own physics, not Feel.

Fonts (Google Fonts, loaded only when chosen): display and body: Inter, Hanken Grotesk, Geist, Space Grotesk, DM Sans, Manrope, Archivo, IBM Plex Sans, Source Serif 4; display only: Fraunces, Playfair Display; hand: Shantell Sans, Caveat, Patrick Hand.

**Pixels.** Sizes in px are pixels of the output image. Landscape and square renders draw at 1.5 device pixels per CSS pixel (1080 wide = 720 CSS px); portrait renders (9:16, 4:5) lay out at a phone's 390 CSS px, so 1080 wide is about 2.77. Either way a 72 px title is 72 pixels tall in the video; the Studio previews each size the same way. `mount()` on a web page takes `lookOpts: { dpr }` (default 1: look px are CSS px).

## With the CLI

- `--look look.json` fills in every flag you don't give: `--theme`, `--tone`, `--paper`, `--pattern`, `--mode`, `--size`, and the sound (`motion.sound`, `motion.soundTheme`, `motion.soundLevel` as `--sound-level`, `motion.soundVolume` as `--sound-volume`). **Flags you give win**: `--look look.json --mode light` renders light whatever the look says.
- Type, frame, annotations and speed are applied in the page by `look.ts`.
- The file is checked before anything renders, and every problem is listed with its path: `text.labels: is a number from 0.5 to 3, not 9`, `text.titel: unknown key (did you mean text.title?)`.
- A look that hides the source line on the example's data keeps it (the licence asks for the credit) and says so; with `--data` it drops it like `--no-source`.
- `npx chartreuse@0.1.6 studio <id> [--look look.json]` prints the Studio link with that look, to tweak it further.

## In code

```ts
import { mount } from "./chartreuse/lib/mount";
import look from "./look.json";
mount(el, render, { meta, data, look });                 // look px are CSS px
```

`applyLook(frame, look, { dpr, video })` returns `{ update, scan, stop }` for live changes (the Studio uses it); `validateLook(json)` returns `{ look, errors }`; `encodeLook`/`decodeLook` are the `?look=` link (base64url of what differs from the default).

## How the text sizes work

Frame text (title, how-to-read, eyebrow) is CSS scoped to the frame. Chart text is drawn by each chart, often with an inline `font-size`, so the look scales it after drawing: every SVG text's own size (the chart's inline size, or the stylesheet's for its class) is kept in `data-cr-fs`, and the text gets that size times the scale for its class (`big`, `v`, else labels; annotations keep theirs). What the look wrote is kept in `data-cr-fs-set`, so re-applying never compounds, and a chart that redraws a text with a new size is seen and scaled from the new size. A MutationObserver re-applies it on every redraw. Weights are CSS (`!important`, so they win over a chart's inline weight). Canvas charts draw their own text: the scales don't reach it.
