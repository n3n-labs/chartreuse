# Theme file format (contract between themes, render and the site)

A theme is one CSS file that sets Chartreuse's tokens. Load it **after** `chartreuse.css`. Every chart reads only these tokens, so a theme restyles every chart.

```css
/* chartreuse theme: <name> */
:root {                                   /* dark (the default) */
  --paper: …; --surface: …; --raise: …; --fg: …; --fg-2: …; --muted: …; --grid: …; --line: …; --rest: …; --hl: …;
  --c1: …; --c2: …; --c3: …; --c4: …; --c5: …; --c6: …; --fail: …;
  --brand: …; --brand-ink: …;
  --f-display: …; --f-body: …; --f-mono: …;
  --r: 18px; color-scheme: dark;
}
@media (prefers-color-scheme: light) { :root:not([data-theme="dark"]) { /* light values */ } }
:root[data-theme="light"] { /* light values, repeated */ }
```

- Mode is chosen with `data-theme="dark" | "light"` on `<html>`; with neither set, the viewer's system setting decides.
- `--c1`…`--c6` are the series inks in fixed order; `--rest` is for marks that aren't highlighted; text never uses an ink.
- Fonts: a theme may start with an `@import` of a Google Fonts stylesheet, as its first line.
- Built-in themes live in `src/themes/<name>.css`; `iroshizuku` is the default and matches `src/theme.css`'s tokens.
- `chartreuse render --theme <file|preset>` and `chartreuse theme` both use this format.
