// Keyboard reading of chart marks (src/lib/keys.ts, through bind() in src/lib/kit.ts), in a real Chromium: one tab stop per
// chart, arrows / Home / End step through the marks, focus shows the hover tooltip and grows the mark slightly with a thin white-ish border (no ring, no glow), Escape hides the tooltip, and a
// mouse reader gets no extra tab stops and no outline. Skips when no Chromium is installed (as `chartreuse render` would fail).
import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const page = build({
  stdin: { resolveDir: process.cwd(), contents: `
    import { selectAll, select } from "d3";
    import { bind } from "./src/lib/kit";
    import { tip } from "./src/lib/ctx";
    import { startFeel } from "./src/lib/feel";
    const el = document.getElementById("viz");
    startFeel(el, { sound: {}, reduced: true, physical: false });
    const details = [];
    const ctx = { el, tip, detail: (d) => details.push(d), sound: { pop() {} } };
    function draw(rows) {
      const svg = select(el).selectAll("svg").data([0]).join("svg").attr("viewBox", "0 0 400 100").attr("width", 400).attr("role", "img").attr("aria-label", "Test chart");
      const bars = svg.selectAll("rect.bar").data(rows, (d) => d.k).join("rect").attr("class", "bar").attr("x", (d, i) => d.x ?? 10 + i * 90).attr("y", 20).attr("width", 60).attr("height", 60).style("fill", "#b5d44a");
      bind(ctx, bars, (d) => ({ label: d.k, value: String(d.v) }));
      // the same marks' labels, bound too (as many charts do): read once, not twice
      const labs = svg.selectAll("text.lab").data(rows, (d) => d.k).join("text").attr("class", "lab").attr("x", (d, i) => (d.x ?? 10 + i * 90) + 10).attr("y", 95).text((d) => d.k);
      bind(ctx, labs, (d) => ({ label: d.k, value: String(d.v) }));
    }
    window.cr = { draw, details };
    draw([{ k: "A", v: 1 }, { k: "B", v: 2 }, { k: "C", v: 3 }, { k: "D", v: 4 }]);` },
  bundle: true, format: "iife", platform: "browser", write: false, logLevel: "silent",
}).then(({ outputFiles }) => outputFiles[0].text);

async function browser() {
  let pw: any; try { pw = await import("playwright-core"); } catch { return null; }
  const tries = [process.env.CHROME ? { executablePath: process.env.CHROME } : null, {}, { executablePath: "/opt/pw-browsers/chromium" }, { channel: "chrome" }, { channel: "chromium" }].filter(Boolean);
  for (const t of tries) { try { return await pw.chromium.launch({ headless: true, ...t }); } catch { /* next */ } }
  return null;
}

test("chart marks can be read with the keyboard, and a mouse reader sees no change", async (t) => {
  const b = await browser(); if (!b) { t.skip("no Chromium"); return; }
  try {
    const p = await b.newPage(); const errors: string[] = []; p.on("pageerror", (e: Error) => errors.push(e.message));
    await p.setContent(`<!doctype html><style>:root{--brand:#b5d44a;--fg:#111}.cr-tip{position:fixed;opacity:0}.cr-tip.on{opacity:1}</style><button id="before">before</button><div id="viz" class="cr-viz"></div><button id="after">after</button>`);
    await p.addScriptTag({ content: await page });
    await p.waitForTimeout(50);
    const state = () => p.evaluate(() => {
      const a = document.activeElement, tipEl = document.querySelector(".cr-tip"), ring = (a as HTMLElement | null)?.closest?.("#viz") ? getComputedStyle(a as Element).outlineStyle : "none";
      return { focus: a?.getAttribute("aria-label") ?? a?.id ?? null, stops: document.querySelectorAll("#viz [tabindex='0']").length, withTabindex: document.querySelectorAll("#viz [tabindex]").length,
        tip: tipEl?.classList.contains("on") ? tipEl.textContent : null, ring, role: document.querySelector("#viz svg")?.getAttribute("role"),
        glowing: [...document.querySelectorAll("#viz [data-cr-key]")].filter((n) => (n as HTMLElement).style.scale === "1.08").map((n) => n.getAttribute("aria-label")),
        filters: [...document.querySelectorAll("#viz *")].filter((n) => getComputedStyle(n).filter !== "none").length };
    });

    let s = await state();
    assert.equal(s.stops, 1, "one tab stop per chart"); assert.equal(s.withTabindex, 1, "the other marks carry no tabindex"); assert.equal(s.role, "group");
    assert.equal(s.ring, "none");

    // a mouse reader: hovering and clicking a mark shows the tooltip as before, with no outline
    await p.hover("#viz rect.bar:nth-of-type(3)"); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(80);
    s = await state(); assert.equal(s.ring, "none"); assert.match(String(s.tip), /^C/); assert.deepEqual(s.glowing, [], "no growth for a mouse");
    await p.mouse.move(0, 0);

    await p.focus("#before"); await p.keyboard.press("Tab"); await p.waitForTimeout(80);
    s = await state(); assert.equal(s.focus, "A, 1"); assert.equal(s.ring, "none", "no focus outline"); assert.match(String(s.tip), /^A/);
    assert.deepEqual(s.glowing, ["A, 1"], "only the focused mark grows"); assert.equal(s.filters, 0, "no glow or filter"); assert.match(await p.evaluate(() => (document.activeElement as HTMLElement).style.stroke), /white/, "a white-ish border");

    const press = async (k: string) => { await p.keyboard.press(k); await p.waitForTimeout(60); return state(); };
    s = await press("ArrowRight"); assert.equal(s.focus, "B, 2"); assert.match(String(s.tip), /^B/); assert.equal(s.stops, 1); assert.deepEqual(s.glowing, ["B, 2"]);
    s = await press("ArrowDown"); assert.equal(s.focus, "C, 3");
    s = await press("End"); assert.equal(s.focus, "D, 4");
    s = await press("ArrowRight"); assert.equal(s.focus, "D, 4", "stays on the last mark");
    s = await press("Home"); assert.equal(s.focus, "A, 1");
    s = await press("ArrowLeft"); assert.equal(s.focus, "A, 1", "stays on the first mark");
    s = await press("ArrowUp"); assert.equal(s.focus, "A, 1");
    s = await press("Escape"); assert.equal(s.tip, null, "Escape hides the tooltip"); assert.equal(s.focus, "A, 1"); 
    s = await press("Enter"); assert.match(String(s.tip), /^A/);
    s = await press("ArrowRight"); assert.equal(s.focus, "B, 2");

    // Tab leaves the chart in one press, and Shift+Tab comes back to the mark last read
    s = await press("Tab"); assert.equal(s.focus, "after"); assert.equal(s.ring, "none"); assert.equal(s.tip, null); assert.deepEqual(s.glowing, [], "the mark settles back when focus leaves"); assert.equal(await p.evaluate(() => (document.querySelector("#viz rect.bar:nth-of-type(2)") as HTMLElement).style.stroke), "", "its border goes too");
    s = await press("Shift+Tab"); assert.equal(s.focus, "B, 2");

    // a redraw that replaces marks (a bar race): still exactly one stop, and the new values are read
    await p.evaluate(() => (window as any).cr.draw([{ k: "E", v: 5 }, { k: "B", v: 22 }, { k: "F", v: 6 }]));
    await p.waitForTimeout(50);
    s = await state(); assert.equal(s.stops, 1);
    s = await press("ArrowRight"); assert.equal(s.focus, "F, 6");
    s = await press("Home"); assert.equal(s.focus, "E, 5");
    // arrows follow where marks sit, not the order they were drawn in (a scatter)
    await p.evaluate(() => (window as any).cr.draw([{ k: "P", v: 1, x: 300 }, { k: "Q", v: 2, x: 10 }, { k: "R", v: 3, x: 150 }]));
    await p.waitForTimeout(50);
    await p.focus("#before"); s = await press("Tab"); assert.equal(s.focus, "Q, 2", "Tab lands on the leftmost mark");
    s = await press("End"); assert.equal(s.focus, "P, 1");
    s = await press("Home"); assert.equal(s.focus, "Q, 2");
    s = await press("ArrowRight"); assert.equal(s.focus, "R, 3");
    s = await press("ArrowRight"); assert.equal(s.focus, "P, 1");
    // a light page: a 1px darker edge of the mark's own ink and a faint lift shadow, never a white border
    await p.evaluate(() => document.documentElement.style.setProperty("--paper", "#f6f3ec"));
    await p.focus("#before"); await p.keyboard.press("Tab"); await p.waitForTimeout(60);
    const lit = await p.evaluate(() => { const st = (document.activeElement as HTMLElement).style; return { stroke: st.stroke, width: st.strokeWidth, filter: st.filter }; });
    assert.match(lit.stroke, /black/); assert.equal(lit.width, "1px"); assert.match(lit.filter, /^drop-shadow\(.* 0px 1px 1\.5px\)$/);
    assert.deepEqual(errors, []);
  } finally { await b.close(); }
});
