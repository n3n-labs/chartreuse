import { useEffect } from "react";
import { CHARTS } from "../lib/registry";
import { Link } from "react-router-dom";
import { ChartFrame } from "../components/ChartFrame";

// /qa mounts every chart at once (each links to /qa/<id>, its states side by side) and records render errors on window.__qa, for automated checks.
export function QA() {
  useEffect(() => { const w = window as any; w.__qa = { errors: [] as string[] }; const on = (e: ErrorEvent) => w.__qa.errors.push(String(e.message)); addEventListener("error", on);
    const orig = console.error; console.error = (...a: unknown[]) => { w.__qa.errors.push(a.map(String).join(" ").slice(0, 300)); orig(...a); };
    return () => { removeEventListener("error", on); console.error = orig; }; }, []);
  return <main className="wrap"><div className="grid">{CHARTS.map((m) => <div key={m.id}><ChartFrame meta={m} compact eager /><Link className="qa-link" to={`/qa/${m.id}`}>States: example, other data, phone →</Link></div>)}</div></main>;
}
