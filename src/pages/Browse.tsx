import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { CHARTS } from "../lib/registry";
import { FAMILIES } from "../lib/types";
import { sound } from "../lib/sound";
import { ChartFrame } from "../components/ChartFrame";
import { ThemePicker } from "../components/ThemePicker";
import { useThemeVersion } from "../lib/themeswitch";

// Every chart, filterable by the type of data you have; the filter lives in the address so a link shares it.
export function Browse() {
  const [p, setP] = useSearchParams(); const fam = p.get("family") || "", q = p.get("q") || "", mob = p.get("mobile") === "1", hands = p.get("interactive") === "1";
  const set = (k: string, v: string) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); setP(n, { replace: true }); sound.tick(); };
  const list = useMemo(() => CHARTS.filter((c) => (!fam || c.family === fam) && (!mob || c.mobile === "works" || c.mobile === "adapts") && (!hands || !!c.interactive?.length) && (!q || (c.name + " " + c.summary + " " + c.tags.join(" ")).toLowerCase().includes(q.toLowerCase()))), [fam, q, mob, hands]);
  const famInfo = FAMILIES.find((f) => f.id === fam), v = useThemeVersion(); // v: redraw canvas charts in a new look
  return (
    <main className="wrap">
      <header className="page-h"><h1>{famInfo ? famInfo.name : "All charts"}</h1><p>{famInfo ? famInfo.blurb : `${CHARTS.length} chart types, grouped by the data you have. Each is live, with real public data and its source.`}</p></header>
      <div className="filters">
        <input value={q} onChange={(e) => set("q", e.target.value)} placeholder="Filter by name or use" aria-label="Filter charts" />
        <button type="button" className="cr-chip" aria-pressed={!fam} onClick={() => set("family", "")}>All data</button>
        {FAMILIES.map((f) => <button key={f.id} type="button" className="cr-chip" aria-pressed={fam === f.id} onClick={() => set("family", fam === f.id ? "" : f.id)}>{f.name}</button>)}
        <button type="button" className="cr-chip" aria-pressed={mob} onClick={() => set("mobile", mob ? "" : "1")}>Works on mobile</button>
        <button type="button" className="cr-chip" aria-pressed={hands} title="Charts you can drag, slide, sort, filter, zoom or guess (hover doesn't count)" onClick={() => set("interactive", hands ? "" : "1")}>Interactive</button>
        <span style={{ marginLeft: "auto", font: "500 13px var(--f-mono)", color: "var(--muted)" }}>{list.length} shown</span>
      </div>
      <ThemePicker />
      <div className="grid" key={v}>{list.map((m) => <ChartFrame key={m.id} meta={m} compact />)}</div>
    </main>
  );
}
