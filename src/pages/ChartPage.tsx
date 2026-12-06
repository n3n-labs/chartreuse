import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { sound } from "../lib/sound";
import { CHARTS, byId } from "../lib/registry";
import { FAMILIES } from "../lib/types";
import { ChartFrame } from "../components/ChartFrame";
import { track, chartProps } from "../lib/track";
import { PRO_ON_SALE, PRO_NOT_RELEASED } from "../lib/offer";

export function ChartPage() {
  const { id = "" } = useParams(); const m = byId.get(id); const [copied, setCopied] = useState(false);
  useEffect(() => { if (m) track("chart.viewed", chartProps(m)); else track("chart.not_found", { chart_id: id }); }, [id]);
  if (!m) return <main className="wrap page-h"><h1>No chart called "{id}"</h1><p><Link to="/charts">See all charts</Link></p></main>;
  const fam = FAMILIES.find((f) => f.id === m.family)!, same = CHARTS.filter((c) => c.family === m.family && c.id !== m.id).slice(0, 12);
  const spec = { chart: m.id, data: `/charts/${m.id}.data.json`, title: m.title, subtitle: m.subtitle, fields: m.fields.map((f) => f.name) };
  return (
    <main className="wrap">
      <header className="page-h"><p style={{ font: "500 13px var(--ui-mono)" }}><Link to={`/charts?type=${fam.id}`}>{fam.name}</Link> / {m.name}</p><h1>{m.name}</h1><p>{m.summary}</p></header>
      <div className="two">
        <ChartFrame meta={m} key={m.id} />
        <aside className="side">
          <div className="getcode"><b>Get the code</b>
            {m.tier === "pro" ? PRO_ON_SALE ? <><p>Included in <Link to="/pricing">Pro</Link> ($49 once). Installs from your Pro access:</p><code>npx chartreuse add {m.id}</code></>
              : <><p><Link to="/pricing">{PRO_NOT_RELEASED}</Link>. Its code is not available; try it here, or use a free chart of the same data type:</p>
                <ul>{CHARTS.filter((c) => c.family === m.family && c.tier === "free").slice(0, 3).map((c) => <li key={c.id}><Link to={`/charts/${c.id}`}>{c.name}</Link></li>)}</ul></>
              : <><p>Free and open source (MIT). Installs as source you own.</p>
                <button type="button" className="cr-chip" onClick={() => { navigator.clipboard?.writeText(`npx chartreuse add ${m.id}`); setCopied(true); sound.pop(2); track("code.copied", { ...chartProps(m), surface: "chart_page" }); }}>{copied ? "Copied" : `npx chartreuse add ${m.id}`}</button></>}
          </div>
          {m.mobile && <div><b>Phones and video</b><p style={{ margin: "6px 0 0" }}>{m.mobile === "works" ? "Works on mobile" : m.mobile === "adapts" ? "Adapts to mobile: it draws its own phone layout" : "Not recommended for mobile: best on a wider screen"}. {m.mobileNote}</p>
            <p style={{ margin: "6px 0 0" }}>Video formats: {m.ratios?.length ? <>{m.ratios.join(", ")} (best {m.bestRatio})</> : "none passed the check"}. <code>npx chartreuse render {m.id} --size {({ "16:9": "1920x1080", "1:1": "1080x1080", "4:5": "1080x1350", "9:16": "1080x1920" } as const)[m.bestRatio ?? "16:9"]}</code></p></div>}
          <p><Link className="cr-chip" to={`/studio/${m.id}`}>Open in Studio</Link></p>
          <div><b>Use it when</b><ul>{m.useWhen.map((u) => <li key={u}>{u}</li>)}</ul></div>
          <div><b>Avoid it when</b><ul>{m.avoidWhen.map((u) => <li key={u}>{u}</li>)}</ul></div>
          <div><b>Fields</b><ul>{m.fields.map((f) => <li key={f.name}><code>{f.name}</code> ({f.type}): {f.description}</li>)}</ul></div>
          <div><b>Interactions</b><ul>{m.interactions.map((f) => <li key={f}>{f}</li>)}</ul></div>
          <div><b>Spec</b><pre>{JSON.stringify(spec, null, 2)}</pre></div>
          <div><a href={`/charts/${m.id}.md`}>Markdown for agents</a> · <a href={`/charts/${m.id}.json`}>full manifest</a></div>
          <div><b>More {fam.name.toLowerCase()}</b><ul>{same.map((c) => <li key={c.id}><Link to={`/charts/${c.id}`}>{c.name}</Link></li>)}</ul></div>
        </aside>
      </div>
    </main>
  );
}
