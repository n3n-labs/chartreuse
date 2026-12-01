import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { CHARTS } from "../lib/registry";
import { FAMILIES } from "../lib/types";
import { sound } from "../lib/sound";
import { ChartFrame } from "../components/ChartFrame";

// Every chart, filterable by data type and kind; the filter lives in the address so a link shares it.
export function Browse() {
  const [p, setP] = useSearchParams(); const fam = p.get("family") || "", kind = p.get("kind") || "", q = p.get("q") || "";
  const set = (k: string, v: string) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); setP(n, { replace: true }); sound.tick(); };
  const list = useMemo(() => CHARTS.filter((c) => (!fam || c.family === fam) && (!kind || c.kind === kind) && (!q || (c.name + " " + c.summary + " " + c.tags.join(" ")).toLowerCase().includes(q.toLowerCase()))), [fam, kind, q]);
  const famInfo = FAMILIES.find((f) => f.id === fam);
  return (
    <main className="wrap">
      <header className="page-h"><h1>{famInfo ? famInfo.name : "All charts"}</h1><p>{famInfo ? famInfo.blurb : `${CHARTS.length} chart types, grouped by the kind of data they show. Each is live, with real public data and its source.`}</p></header>
      <div className="filters">
        <input value={q} onChange={(e) => set("q", e.target.value)} placeholder="Filter by name or use" aria-label="Filter charts" />
        <button type="button" className="cr-chip" aria-pressed={!fam} onClick={() => set("family", "")}>All types</button>
        {FAMILIES.map((f) => <button key={f.id} type="button" className="cr-chip" aria-pressed={fam === f.id} onClick={() => set("family", fam === f.id ? "" : f.id)}>{f.name}</button>)}
      </div>
      <div className="filters">
        <button type="button" className="cr-chip" aria-pressed={!kind} onClick={() => set("kind", "")}>Standard and niche</button>
        <button type="button" className="cr-chip" aria-pressed={kind === "standard"} onClick={() => set("kind", "standard")}>Standard</button>
        <button type="button" className="cr-chip" aria-pressed={kind === "niche"} onClick={() => set("kind", "niche")}>Niche</button>
        <span style={{ marginLeft: "auto", font: "500 13px var(--f-mono)", color: "var(--muted)" }}>{list.length} shown</span>
      </div>
      <div className="grid">{list.map((m) => <ChartFrame key={m.id} meta={m} compact />)}</div>
    </main>
  );
}
