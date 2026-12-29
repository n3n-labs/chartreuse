import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { NoIndex } from "../lib/seo";
import { sound } from "../lib/sound";
import { CHARTS, byId } from "../lib/registry";
import { FAMILIES, LABELS, labelsOf } from "../lib/types";
import { ChartFrame } from "../components/ChartFrame";
import { track, chartProps } from "../lib/track";
import { StarAfterCopy } from "../components/StarAfterCopy";
import "./chartpage.css";
import ALIASES from "../../scripts/aliases.json";

// "Sankey" → "Sankey chart", the words people search for (same rule as chartName in scripts/pages.ts; keep the two in step)
const chartName = (name: string) => /\b(chart|map|diagram|plot|graph|table|matrix|race|tree|cloud|stripes|gauge|calendar|timeline|grid|treemap|heatmap|histogram)s?$/i.test(name) ? name : `${name} chart`;

// The sidebar works like Studio's settings panel: the install line on top, then the details in a segmented control, one
// group at a time. It is sticky beside the chart and scrolls inside itself, so the page never grows a long empty column.
const TABS = [{ id: "when", label: "When" }, { id: "fields", label: "Fields" }, { id: "video", label: "Video" }, { id: "agents", label: "Agents" }] as const;
type Tab = (typeof TABS)[number]["id"];
const MOB = { works: "Works on mobile", adapts: "Adapts to mobile", desktop: "Wide screens" } as const;
const SIZE = { "16:9": "1920x1080", "1:1": "1080x1080", "4:5": "1080x1350", "9:16": "1080x1920" } as const;

export function ChartPage() {
  const { id = "" } = useParams(); const m = byId.get(id); const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<Tab>("when");
  useEffect(() => { if (m) track("chart.viewed", chartProps(m)); else track("chart.not_found", { chart_id: id }); setCopied(false); }, [id]);
  // the sticky sidebar sits under the site's bar, whatever its height
  const mainRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => { const bar = document.querySelector<HTMLElement>(".cr-top"), el = mainRef.current; if (!el) return;
    const on = () => el.style.setProperty("--cp-top", `${bar && getComputedStyle(bar).position === "sticky" ? bar.offsetHeight : 0}px`);
    on(); const ro = bar ? new ResizeObserver(on) : null; if (bar) ro!.observe(bar); return () => ro?.disconnect(); }, [!!m]);
  if (!m) return <main className="wrap page-h"><NoIndex /><h1>No chart called "{id}"</h1><p><Link to="/charts">See all charts</Link></p></main>;
  const fam = FAMILIES.find((f) => f.id === m.family)!, same = CHARTS.filter((c) => c.family === m.family && c.id !== m.id).slice(0, 12);
  const spec = { chart: m.id, data: `/charts/${m.id}.data.json`, title: m.title, subtitle: m.subtitle, fields: m.fields.map((f) => f.name) };
  const cn = chartName(m.name), aka = ((ALIASES as Record<string, string[]>)[m.id] ?? []).filter((a) => a.toLowerCase() !== cn.toLowerCase());
  const cmd = `npx chartreuse@0.1.6 add ${m.id}`, render = `npx chartreuse@0.1.6 render ${m.id} --size ${SIZE[m.bestRatio ?? "16:9"]}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(cmd); }
    catch { track("clipboard.failed", { chart_id: m.id, where: "chart_page" }); window.prompt("Copy the install command", cmd); return; }
    setCopied(true); sound.pop(2); track("code.copied", { ...chartProps(m), surface: "chart_page" }); };
  const onKey = (e: KeyboardEvent) => { const i = TABS.findIndex((t) => t.id === tab), n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!n) return;
    e.preventDefault(); const next = TABS[(i + n + TABS.length) % TABS.length].id; setTab(next); document.getElementById(`cp-tab-${next}`)?.focus(); };
  return (
    <main className="wrap" ref={mainRef}>
      <header className="page-h"><p style={{ font: "500 13px var(--ui-mono)" }}><Link to={`/charts?type=${fam.id}`}>{fam.name}</Link> / {m.name}</p><h1>{cn}</h1>{aka.length > 0 && <p className="cp-aka">Also called {aka.slice(0, 3).join(", ")}.</p>}<p>{m.summary}</p></header>
      <div className="cp-two">
        <div className="cp-main">
          <ChartFrame meta={m} key={m.id} labels />
          {same.length > 0 && <nav className="cp-more" aria-label={`More ${fam.name.toLowerCase()}`}><span className="cp-l">More {fam.name.toLowerCase()}</span>
            <div className="cp-chips">{same.map((c) => <Link key={c.id} className="cr-chip" to={`/charts/${c.id}`}>{c.name}</Link>)}</div></nav>}
        </div>
        <aside className="cp-side" aria-label="About this chart">
          <div className="cp-tags">
            <span className="cp-tag">{fam.name}</span>
            {m.mobile && <span className="cp-tag" title={m.mobileNote}>{MOB[m.mobile]}</span>}
            {LABELS.filter((l) => l.id !== "mobile" && labelsOf(m).includes(l.id)).map((l) => <Link key={l.id} className="cp-tag" to={`/charts?label=${l.id}`} title={l.id === "interactive" ? m.interactions.join(", ") : l.blurb}>{l.name}</Link>)}
          </div>
          <section className="cp-get" aria-labelledby="cp-get-l">
            <span className="cp-l" id="cp-get-l">Get the code</span>
            <div className="cp-cmd"><code>{cmd}</code><button type="button" onClick={copy} aria-label={`Copy ${cmd}`}>{copied ? "Copied" : "Copy"}</button></div>
            {copied && <StarAfterCopy where="chart_page" chartId={m.id} />}
            <div className="cp-get-row"><span className="cp-note">MIT. Installs as source you own.</span><Link className="cr-chip" to={`/studio/${m.id}`}>Open in Studio</Link></div>
          </section>
          <div className="cp-tabs" role="tablist" aria-label="Details" onKeyDown={onKey}>
            {TABS.map((t) => <button key={t.id} id={`cp-tab-${t.id}`} type="button" role="tab" className="cp-tab" aria-selected={tab === t.id} aria-controls="cp-panel" tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)}>{t.label}</button>)}
          </div>
          <div className="cp-panel" id="cp-panel" role="tabpanel" aria-labelledby={`cp-tab-${tab}`} tabIndex={0}>
            {tab === "when" && <>
              <div className="cp-group"><span className="cp-l cp-yes">Use it when</span><ul>{m.useWhen.map((u) => <li key={u}>{u}</li>)}</ul></div>
              <div className="cp-group"><span className="cp-l cp-no">Avoid it when</span><ul>{m.avoidWhen.map((u) => <li key={u}>{u}</li>)}</ul></div>
            </>}
            {tab === "fields" && <>
              <dl className="cp-fields">{m.fields.map((f) => <div key={f.name}><dt><code>{f.name}</code><span className="cp-type">{f.type}</span></dt><dd>{f.description}</dd></div>)}</dl>
              {m.interactions.length > 0 && <div className="cp-group"><span className="cp-l">Interactions</span><ul>{m.interactions.map((f) => <li key={f}>{f}</li>)}</ul></div>}
            </>}
            {tab === "video" && <>
              {m.mobile && <div className="cp-group"><span className="cp-l">Phones</span><p className="cp-note">{m.mobile === "works" ? "Works on mobile." : m.mobile === "adapts" ? "Adapts to mobile: it draws its own phone layout." : "Not recommended for mobile: best on a wider screen."} {m.mobileNote}</p></div>}
              <div className="cp-group"><span className="cp-l">Video formats</span>
                <p className="cp-note">{m.ratios?.length ? <>{m.ratios.join(", ")} (best {m.bestRatio})</> : "None passed the check yet."}</p>
                {m.ratios?.length ? <pre className="cp-pre">{render}</pre> : null}</div>
              <p className="cp-note"><Link to={`/studio/${m.id}`}>Open in Studio</Link> to set the look and export a video.</p>
            </>}
            {tab === "agents" && <>
              <div className="cp-group"><span className="cp-l">Spec</span><pre className="cp-pre">{JSON.stringify(spec, null, 2)}</pre></div>
              <p className="cp-note"><a href={`/charts/${m.id}.md`}>Markdown for agents</a> · <a href={`/charts/${m.id}.json`}>Full manifest</a></p>
            </>}
          </div>
        </aside>
      </div>
      <section className="cp-howto" aria-labelledby="cp-howto-h">
        <h2 id="cp-howto-h">How to make {/^[aeiou]/i.test(cn) ? "an" : "a"} {cn} in JavaScript</h2>
        <p>Copy the chart into your project as source (MIT), then pass rows with {m.fields.length === 1 ? "this field" : "these fields"}: {m.fields.map((f) => f.name).join(", ")}. It draws with D3 and works in plain JavaScript, React, Vue and Svelte.</p>
        <pre className="cp-pre">{`${cmd}\n\nimport "./chartreuse/chartreuse.css";\nimport { mount } from "./chartreuse/lib/mount";\nimport render from "./chartreuse/charts/${m.id}/index";\nimport meta from "./chartreuse/charts/${m.id}/meta.json";\nmount(document.getElementById("chart"), render, { meta, data: yourRows });`}</pre>
        <p className="cp-note">As a video: <code>{render}</code>. Agents: <a href={`/charts/${m.id}.md`}>this chart in Markdown</a>.</p>
      </section>
    </main>
  );
}
