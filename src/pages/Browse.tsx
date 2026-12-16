import { useLayoutEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { CHARTS } from "../lib/registry";
import { CHART_COUNT } from "../lib/count";
import { FAMILIES, LABELS, RATIOS, labelsOf, type ChartMeta, type Label } from "../lib/types";
import { search, suggest } from "../lib/search";
import { describe, looksLikeData } from "../lib/profile";
import { sound } from "../lib/sound";
import { ChartFrame } from "../components/ChartFrame";
import { Drop, LookBar } from "../components/ThemePicker";
import { useThemeVersion } from "../lib/themeswitch";

const RATIO_HINT: Record<string, string> = { "16:9": "Wide: video, slides", "1:1": "Square post", "4:5": "Portrait post", "9:16": "Reels and stories" };

// Every chart. The box takes plain words ("sales by month") or pasted data (CSV, TSV, JSON or a list of numbers): data is
// profiled in the page and the grid shows the charts that fit it. Every filter lives in the address so a link shares it.
export function Browse() {
  const [p, setP] = useSearchParams();
  const q = p.get("q") || "", type = p.get("type") || p.get("family") || "", ratio = p.get("ratio") || "";
  // labels in the address as ?label=physics,asmr (every one must fit); the older ?mobile=1 and ?interactive=1 links still work
  const picked = new Set([...(p.get("label") || "").split(",").filter(Boolean), ...(["mobile", "interactive"] as const).filter((k) => p.get(k) === "1")]) as Set<Label>;
  const flip = (l: Label) => { const n = new URLSearchParams(p), next = new Set(picked); n.delete("mobile"); n.delete("interactive");
    if (next.has(l)) next.delete(l); else next.add(l); const v = LABELS.filter((x) => next.has(x.id)).map((x) => x.id).join(","); if (v) n.set("label", v); else n.delete("label"); setP(n, { replace: true }); };
  const pickedKey = [...picked].sort().join(",");
  const set = (k: string, v: string) => { const n = new URLSearchParams(p); if (k === "type") n.delete("family"); if (v) n.set(k, v); else n.delete(k); setP(n, { replace: true }); };
  const clear = () => { const n = new URLSearchParams(p); ["type", "family", "ratio", "label", "mobile", "interactive", "free"].forEach((k) => n.delete(k)); setP(n, { replace: true }); };
  const isData = looksLikeData(q);

  const { list, note } = useMemo(() => {
    let base: ChartMeta[] = CHARTS, note = "";
    if (isData) {
      try {
        const { hits, profile } = suggest("", q, CHARTS), fams = profile?.families ?? [];
        base = (fams.length ? hits.filter((h) => fams.includes(h.meta.family)) : hits).map((h) => h.meta);
        note = fams.length ? `Looks like: ${describe(profile!)}` : "Couldn't tell what this data is. Try rows with a header line, like month,sales.";
      } catch { base = []; note = "Couldn't read that as data. Try CSV rows with a header line, JSON, or a list of numbers."; }
    } else if (q.trim()) base = search(q, CHARTS).map((h) => h.meta);
    const list = base.filter((c) => (!type || c.family === type) && (!ratio || !!c.ratios?.includes(ratio as never))
      && (!picked.size || [...picked].every((l) => labelsOf(c).includes(l))));
    return { list, note };
  }, [q, isData, type, ratio, pickedKey]);

  const box = useRef<HTMLTextAreaElement>(null); // grows to show pasted rows (up to about six), one line for words
  useLayoutEffect(() => { const t = box.current; if (!t) return; t.style.height = "auto"; t.style.height = `${Math.min(t.scrollHeight + 2, 150)}px`; }, [q]);
  const famInfo = FAMILIES.find((f) => f.id === type), v = useThemeVersion(); // v: redraw canvas charts in a new look
  const none = !type && !ratio && !picked.size;
  return (
    <main className="wrap">
      <header className="page-h"><h1>{famInfo ? famInfo.everyday : "All charts"}</h1><p>{famInfo ? famInfo.blurb : `${CHART_COUNT} chart types. Describe your data or paste it, and see the charts that fit. Each is live, with real public data and its source.`}</p></header>
      <div className="browse-top">
      <div className="filters">
        <textarea ref={box} rows={1} value={q} onChange={(e) => set("q", e.target.value)} placeholder="Describe or paste your data" aria-label="Describe or paste your data" spellCheck={false} data-data={isData} />
        <span className="filters-n">{list.length} shown</span>
        <div className="filters-labels" role="group" aria-label="Filter by label">
        <button type="button" className="cr-chip" aria-pressed={none} onClick={clear}>All</button>
        {LABELS.map((l) => <button key={l.id} type="button" className="cr-chip" aria-pressed={picked.has(l.id)} title={l.blurb} onClick={() => flip(l.id)}>{l.name}</button>)}
        </div>
      </div>
      {note && <p className="filters-note" role="status">{note}</p>}
      <LookBar lead={<>
        <Drop label="Type" value={type} onPick={(x) => set("type", x)} options={[{ value: "", label: "Any" }, ...FAMILIES.map((f) => ({ value: f.id, label: f.everyday, hint: f.example }))]} />
        <Drop label="Ratio" value={ratio} onPick={(x) => set("ratio", x)} options={[{ value: "", label: "Any" }, ...RATIOS.map((r) => ({ value: r, label: r, hint: RATIO_HINT[r] }))]} />
        <span className="cr-lookbar-sep" aria-hidden="true" />
      </>} />
      </div>
      <div className="grid" key={v}>{list.map((m) => <ChartFrame key={m.id} meta={m} compact labels />)}</div>
    </main>
  );
}
