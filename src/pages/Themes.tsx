import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { byId } from "../lib/registry";
import { ChartFrame } from "../components/ChartFrame";
import { ThemePicker } from "../components/ThemePicker";
import { makeTheme, isHex, TONES, MODES, type Report } from "../lib/themegen";
import { applyCss, getLook, presetCss, PRESETS, blurbOf, inksOf, patternsOf, swatchBg, useLook, useDark, useThemeVersion, DEFAULT_PRESET, TONE_INFO } from "../lib/themeswitch";
import { sound } from "../lib/sound";
import { Select } from "../components/Select";
import "./themes.css";

const SHOW = ["grouped-bars", "stacked-area", "donut", "slope-chart", "dumbbell", "scatter"];
const FONTS = ["", "Inter", "Space Grotesk", "DM Sans", "Manrope", "Work Sans", "IBM Plex Sans", "Archivo", "Nunito", "Fraunces", "Source Serif 4", "Playfair Display"];
const START = ["#3366ff", "#ff9933"];

// Ready-made themes restyle the live charts below, in either tone, on any paper. The builder (Pro) turns 1-3 brand
// colours into a checked theme, previewed on the same charts; previewing is open to everyone, the file comes from the CLI.
export function Themes() {
  const [look, setLook] = useLook(); const dark = useDark(); const v = useThemeVersion();
  const [colors, setColors] = useState(START), [font, setFont] = useState(""), [name, setName] = useState("brand");
  const [mine, setMine] = useState(false), [copied, setCopied] = useState(false);
  const valid = colors.every((c) => isHex(c));
  const built = useMemo(() => { if (!valid) return null; try { return makeTheme({ brand: colors, name, tone: look.tone, fonts: font ? { body: font } : undefined }); } catch { return null; } }, [colors, font, name, valid, look.tone]);
  // the builder's theme is on the page while it is chosen (debounced so dragging a colour stays smooth)
  useEffect(() => { if (!mine || !built) return; const t = setTimeout(() => applyCss(built.css), 120); return () => clearTimeout(t); }, [mine, built]);
  useEffect(() => () => { applyCss(presetCss(getLook().preset)); }, []); // leaving: back to the chosen theme
  const pick = (p: string) => { if (mine) { setMine(false); applyCss(presetCss(p)); } setLook({ preset: p }); sound.chime(); };
  const edit = (i: number, c: string) => { setColors(colors.map((x, j) => (j === i ? c : x))); setMine(true); };
  const cmd = `npx chartreuse theme --from "${colors.join(",")}"${font ? ` --font "${font}"` : ""}${look.tone === "bold" ? " --tone bold" : ""} --name ${built?.name ?? "brand"}`;
  const mode = dark ? "dark" : "light";

  return (
    <main className="wrap">
      <header className="page-h"><h1>Themes</h1>
        <p>One file of tokens restyles all {byId.size} charts. Every theme comes in two tones, Soft and Bold, each in dark and light, and works on any paper. All of them keep the <Link to="/design">design language</Link>: six inks in a fixed order, grey for the rest, text never in a series colour, checked for colour-blind readers and contrast.</p></header>

      <section aria-labelledby="presets-h">
        <h2 className="sec" id="presets-h">Ready-made, free</h2>
        <div className="cr-tones">{TONES.map((t) => <p key={t}><b>{t === "soft" ? "Soft" : "Bold"}.</b> {TONE_INFO[t]}</p>)}</div>
        <div className="cr-presets">
          {PRESETS.map((p) => (
            <button key={p} type="button" className="cr-preset" aria-pressed={!mine && look.preset === p} onClick={() => pick(p)}>
              <span className="cr-sw big" aria-hidden="true" style={{ background: "var(--paper)" }}>{inksOf(p, look.tone, mode).map((c, i) => <i key={i} style={swatchBg(c, patternsOf(p)[i])} />)}</span>
              <b>{p}{p === DEFAULT_PRESET && <small>default</small>}</b><span>{blurbOf(p)}</span>
            </button>
          ))}
        </div>
        <ThemePicker themes={false} />
        <p className="cr-note">Use one: <code>npx chartreuse theme --preset {look.preset}{look.tone === "bold" ? " --tone bold" : ""}{look.paper ? ` --paper ${look.paper}` : ""}{look.pattern !== "none" ? ` --pattern ${look.pattern}` : ""}</code> writes it to <code>chartreuse/themes/</code>. Load it after <code>chartreuse.css</code>.</p>
      </section>

      <section className="cr-builder" aria-labelledby="builder-h">
        <h2 className="sec" id="builder-h">Your brand theme <Link to="/pricing" className="cr-pro" title="The builder's file is part of Pro">Pro</Link></h2>
        <p className="cr-note">Pick 1 to 3 brand colours. The builder keeps them where it can, fills the other inks, and moves lightness until every check passes in both tones, dark and light, on every paper. Try it here on the charts below; the file comes from the CLI with Pro.</p>
        <div className="cr-bform">
          {colors.map((c, i) => (
            <label key={i} className="cr-color">
              <span>Colour {i + 1}</span>
              <input type="color" value={isHex(c) && c.length === 7 ? c : "#000000"} onChange={(e) => edit(i, e.target.value)} aria-label={`Brand colour ${i + 1}`} />
              <input type="text" value={c} onChange={(e) => edit(i, e.target.value.trim())} spellCheck={false} aria-label={`Brand colour ${i + 1} as hex`} aria-invalid={!isHex(c)} />
              {colors.length > 1 ? <button type="button" className="cr-chip" onClick={() => { setColors(colors.filter((_, j) => j !== i)); setMine(true); }} aria-label={`Remove colour ${i + 1}`}>×</button> : <span />}
            </label>
          ))}
          {colors.length < 3 && <button type="button" className="cr-chip" onClick={() => { setColors([...colors, "#18a058"]); setMine(true); }}>+ Colour</button>}
          <div className="cr-color"><span id="tg-tone">Tone</span>
            <Select labelledBy="tg-tone" value={look.tone} onChange={(v) => { setLook({ tone: v as "soft" | "bold" }); setMine(true); }} options={TONES.map((t) => ({ value: t, label: t === "soft" ? "Soft" : "Bold" }))} /></div>
          <div className="cr-color"><span id="tg-font">Font</span>
            <Select labelledBy="tg-font" value={font} onChange={(v) => { setFont(v); setMine(true); }} options={FONTS.map((f) => ({ value: f, label: f || "Keep Chartreuse's" }))} /></div>
          <label className="cr-color"><span>Name</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} aria-label="Theme name" /></label>
          <button type="button" className="cr-chip" aria-pressed={mine} onClick={() => { if (mine) applyCss(presetCss(getLook().preset)); setMine(!mine); sound.chime(); }}>{mine ? "Showing your theme" : "Show on the charts"}</button>
        </div>
        {!valid && <p className="cr-err">Use hex colours like #3366ff.</p>}
        {built && (
          <div className="cr-bout">
            <div className="cr-inks">
              {TONES.flatMap((t) => MODES.map((m) => (
                <div key={t + m}><span className="cr-picker-l">{t} {m}</span>
                  <span className="cr-sw big" style={{ background: built[t][m].surface }}>{[1, 2, 3, 4, 5, 6].map((i) => <i key={i} title={`--c${i} ${built[t][m][`c${i}` as "c1"]}`} style={{ background: built[t][m][`c${i}` as "c1"], boxShadow: `inset 0 -5px 0 ${built[t][m][`c${i}-line` as "c1-line"]}` }} />)}</span>
                  <code className="cr-hexes">{[1, 2, 3, 4, 5, 6].map((i) => built[t][m][`c${i}` as "c1"]).join(" ")}</code></div>)))}
            </div>
            <ReportTable r={built.report} />
            <div className="cr-use">
              <h3>Use it <Link to="/pricing" className="cr-pro">Pro</Link></h3>
              <p className="cr-note">Run this in your project. It writes <code>chartreuse/themes/{built.name}.css</code> (both tones, dark and light, with its paper overrides) and prints the same checks.</p>
              <button type="button" className="cr-buy ghost" onClick={() => { navigator.clipboard?.writeText(cmd); setCopied(true); sound.pop(2); }}>{copied ? "Copied" : cmd}</button>
              <p className="cr-note">No Pro yet? <Link to="/pricing">$49 once</Link> gets the builder, clean video export and all 200 charts.</p>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="charts-h">
        <h2 className="sec" id="charts-h">On live charts</h2>
        <ThemePicker />
        <div className="grid" key={v}>{SHOW.map((id) => byId.get(id)).filter(Boolean).map((m) => <ChartFrame key={m!.id} meta={m!} compact eager />)}</div>
      </section>
    </main>
  );
}

function ReportTable({ r }: { r: Report }) {
  const labels = [...new Set(r.checks.map((c) => c.id))];
  const cols = TONES.flatMap((t) => MODES.map((m) => [t, m] as const));
  const cell = (id: string, t: string, m: string) => { const c = r.checks.find((x) => x.id === id && x.tone === t && x.mode === m)!;
    return <td key={t + m} className={`cr-${c.level}`} title={c.detail}>{c.level === "pass" ? "✓" : c.level === "warn" ? "!" : "✗"} {c.value}<small> / {c.need}</small></td>; };
  return (
    <div className="cr-report">
      <p className={r.ok ? "cr-ok" : "cr-bad"}>{r.ok ? `All ${r.checks.length} checks pass, in both tones, dark and light.` : `${r.checks.filter((c) => c.level === "fail").length} checks fail.`}</p>
      <table><thead><tr><th>Check</th>{cols.map(([t, m]) => <th key={t + m}>{t} {m}</th>)}</tr></thead>
        <tbody>{labels.map((id) => <tr key={id}><th scope="row">{r.checks.find((c) => c.id === id)!.label}</th>{cols.map(([t, m]) => cell(id, t, m))}</tr>)}</tbody></table>
      <p className="cr-note">ΔE is OKLab distance ×100 between neighbouring inks (fills and lines); colour-blind views are simulated (Machado 2009). Contrast is WCAG. Soft fills need 2:1 because lines and small dots use the deeper line shade.</p>
    </div>
  );
}
