import { useEffect } from "react";
import { CHARTS } from "../lib/registry";
import { ChartFrame } from "../components/ChartFrame";

// /qa mounts every chart at once and records render errors on window.__qa, for automated checks.
export function QA() {
  useEffect(() => { const w = window as any; w.__qa = { errors: [] as string[] }; const on = (e: ErrorEvent) => w.__qa.errors.push(String(e.message)); addEventListener("error", on);
    const orig = console.error; console.error = (...a: unknown[]) => { w.__qa.errors.push(a.map(String).join(" ").slice(0, 300)); orig(...a); };
    return () => { removeEventListener("error", on); console.error = orig; }; }, []);
  return <main className="wrap"><div className="grid">{CHARTS.map((m) => <ChartFrame key={m.id} meta={m} compact eager />)}</div></main>;
}
