import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CHARTS, byId } from "../lib/registry";
import { ChartFrame } from "../components/ChartFrame";

// /qa/<id>: one chart in the states a reviewer checks, side by side: its example, other data in the same shape
// (qa/other-data/<id>.json, the grade's fixture), and the phone layout (375 px wide). Light/Dark flips the whole page,
// because themes are set on the document. ← and → step through the charts in catalogue order.
const OTHER = import.meta.glob("../../qa/other-data/*.json", { import: "default" }) as Record<string, () => Promise<unknown>>;
const otherFor = (id: string) => OTHER[`../../qa/other-data/${id}.json`];

export function QAChart() {
  const { id = "" } = useParams(), nav = useNavigate(), meta = byId.get(id);
  const i = CHARTS.findIndex((m) => m.id === id), prev = CHARTS[(i - 1 + CHARTS.length) % CHARTS.length], next = CHARTS[(i + 1) % CHARTS.length];
  const [other, setOther] = useState<{ id: string; rows: unknown } | null>(null);
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || "dark");
  useEffect(() => { setOther(null); const load = otherFor(id); if (load) load().then((rows) => setOther({ id, rows })).catch(() => {}); }, [id]);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.target as Element)?.closest?.("input,textarea,select")) return;
      if (e.key === "ArrowLeft") nav(`/qa/${prev.id}`); else if (e.key === "ArrowRight") nav(`/qa/${next.id}`); };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  }, [nav, prev.id, next.id]);
  const options = useMemo(() => CHARTS.slice().sort((a, b) => a.name.localeCompare(b.name)), []);
  if (!meta) return <main className="wrap page-h"><h1>No chart called "{id}"</h1><p><Link to="/qa">All charts</Link></p></main>;
  const hasOther = !!otherFor(id);
  // as a user's data is drawn (chartreuse render --data, the Studio): none of the example's hints, its title or its notes
  const plain = { ...meta, title: `${meta.name}, other data`, subtitle: "", howToRead: "", hints: undefined, annotations: undefined, note: undefined } as typeof meta;
  return <main className="wrap qa-states">
    <div className="qa-bar">
      <Link className="cr-chip" to="/qa">All</Link>
      <Link className="cr-chip" to={`/qa/${prev.id}`} title="Previous chart (←)">← {prev.name}</Link>
      <select aria-label="Chart" value={id} onChange={(e) => nav(`/qa/${e.target.value}`)}>{options.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
      <Link className="cr-chip" to={`/qa/${next.id}`} title="Next chart (→)">{next.name} →</Link>
      <span className="cr-spacer" />
      <button type="button" className="cr-chip" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? "☀ Light" : "☾ Dark"}</button>
      <Link className="cr-chip" to={`/charts/${id}`}>Page ↗</Link>
    </div>
    <div className="qa-row" key={`${id}-${theme}`}>
      <section className="qa-col qa-wide"><h2 className="qa-h">Example</h2><ChartFrame meta={meta} eager /></section>
      <section className="qa-col qa-wide"><h2 className="qa-h">Other data</h2>
        {hasOther ? (other?.id === id ? <ChartFrame meta={plain} eager data={other.rows} /> : <p className="qa-note">Loading…</p>) : <p className="qa-note">No fixture at qa/other-data/{id}.json</p>}</section>
      <section className="qa-col qa-phone"><h2 className="qa-h">Phone, 375 px</h2><ChartFrame meta={meta} eager /></section>
    </div>
  </main>;
}
