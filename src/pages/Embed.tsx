import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { byId, loadChart } from "../lib/registry";
import { mount } from "../lib/mount";
import { applyCss, presetCss } from "../lib/themeswitch";
import type { Addon } from "../lib/addons";
import type { ChartMeta } from "../lib/types";
import "./studio.css";

// /embed/<id>: one chart's card on a bare page, as a page on a phone or laptop shows it. The Studio frames it in an iPhone or a
// MacBook (an iframe at the device's screen size, so the site's phone CSS and the chart's own phone layout apply) and sends
// the look's theme, your rows (with their own labels: src/lib/ownlabels.ts) and add-ons with postMessage: { type: "cr-embed", theme, tone, paper, pattern, mode, data, labels,
// source, addons }. Same origin only.
export type EmbedState = { theme?: string; tone?: "soft" | "bold"; paper?: string; pattern?: string; mode?: "dark" | "light"; data?: unknown; labels?: Partial<ChartMeta>; source?: ChartMeta["source"] | string | false; addons?: Addon[] | null; nonce?: number };

export function Embed() {
  const { id = "" } = useParams(), meta = byId.get(id), el = useRef<HTMLDivElement>(null);
  const [st, setSt] = useState<EmbedState | null>(null);
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.origin !== location.origin || e.data?.type !== "cr-embed") return; setSt(e.data as EmbedState); };
    addEventListener("message", on); parent.postMessage({ type: "cr-embed-ready" }, location.origin);
    document.documentElement.classList.add("cr-embed");
    return () => removeEventListener("message", on);
  }, []);
  useEffect(() => {
    if (!st) return;
    // the look on this page only: nothing saved, so the site's own theme (and the Studio around this frame) stay as they are
    const d = document.documentElement.dataset; if (st.mode) d.theme = st.mode; else delete d.theme;
    d.tone = st.tone ?? "soft"; d.pattern = st.pattern ?? "none"; if (st.paper && st.paper !== "own") d.paper = st.paper; else delete d.paper;
    applyCss(presetCss(st.theme ?? "iroshizuku") ?? null);
  }, [st?.theme, st?.tone, st?.paper, st?.pattern, st?.mode]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!meta || !st || !el.current) return;
    let dead = false, stop = () => {};
    loadChart(meta.id).then((m) => { if (dead || !m || !el.current) return;
      stop = mount(el.current, m.render, { meta: st.data ? { ...meta, hints: {}, ...st.labels } : meta, data: st.data ?? m.data, /* your rows: no example words */ source: st.source === undefined ? meta.source : st.source, addons: st.addons ?? undefined }); });
    return () => { dead = true; stop(); };
  }, [meta, st?.data, JSON.stringify(st?.labels), st?.source, JSON.stringify(st?.addons), st?.theme, st?.tone, st?.paper, st?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!meta) return <p className="wrap">No chart "{id}".</p>;
  return <main className="cr-embed-page"><div ref={el} /></main>;
}
