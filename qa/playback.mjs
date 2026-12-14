// Run against a Vite preview or a deployed site: node qa/playback.mjs http://127.0.0.1:4173
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const baseURL = process.argv[2] || "http://127.0.0.1:4173";
const browser = await chromium.launch({ executablePath: process.env.CR_CHROME });
try {
  const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 960 } });
  const errors = [];
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.origin === new URL(baseURL).origin || url.protocol === "data:" ? route.continue() : route.abort();
  });
  page.on("pageerror", e => { errors.push(e.message); console.error(e.message); });
  page.setDefaultTimeout(15000);
  await page.addInitScript(() => {
    // Count both D3 and native callbacks, including any listeners outside D3's registry.
    const listeners = new WeakMap();
    window.hoverCount = n => listeners.get(n)?.size ?? 0;
    for (const op of ["addEventListener", "removeEventListener"]) {
      const original = EventTarget.prototype[op];
      EventTarget.prototype[op] = function (type, fn, ...args) {
        if (type === "pointerenter" && this instanceof SVGGElement) {
          if (!listeners.has(this)) listeners.set(this, new Set());
          listeners.get(this)[op === "addEventListener" ? "add" : "delete"](fn);
        }
        return original.call(this, type, fn, ...args);
      };
    }
    // Measure the signal arriving at the speakers, including the chart's mute and master gain.
    const connect = AudioNode.prototype.connect;
    window.peak = 0;
    window.__crSoundLog = [];
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) {
        const meter = this.context.createAnalyser();
        meter.fftSize = 4096;
        connect.call(this, meter);
        const samples = new Float32Array(meter.fftSize);
        setInterval(() => {
          meter.getFloatTimeDomainData(samples);
          for (const x of samples) window.peak = Math.max(window.peak, Math.abs(x));
        }, 25);
      }
      return connect.call(this, target, ...args);
    };
  });
  await page.goto("/charts/bar-race", { waitUntil: "domcontentloaded" });
  const card = page.locator(".cr-frame").filter({ has: page.locator(".cr-playb") }).first();
  const slider = card.locator('input[type="range"]');
  const play = card.locator(".cr-playb");
  const mute = card.locator(".cr-snd");
  const bars = card.locator("g.b");
  const first = bars.first().locator("rect");
  await first.waitFor();
  const sound = page.locator(".cr-sound").first();
  if (await sound.getAttribute("aria-pressed") !== "true") await sound.click();
  await card.getByRole("button", { name: "Replay Bar race", exact: true }).click();
  await page.mouse.move(5, 5);
  await page.waitForFunction(() => window.peak > 0.0001);
  await page.waitForFunction(() => document.querySelector("g.b rect")?.getAttribute("width") > 5);
  await page.waitForFunction(() => ![...document.querySelectorAll("g.b, g.b *")].some(n => n.__transition));
  const report = async label => {
    const reading = await page.evaluate(() => ({ peak: window.peak, cues: window.__crSoundLog.map(s => s.role) }));
    console.log(label, reading);
    return reading;
  };
  const reset = async () => {
    await page.waitForTimeout(600); // leave time for the previous cue's release and the analyser buffer
    await page.evaluate(() => { window.peak = 0; window.__crSoundLog.length = 0; });
  };
  assert.ok((await report("replay")).peak > 0);
  await reset();
  await first.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const name = (await bars.first().locator("text.n").textContent()).trim();
  await first.hover();
  await page.locator(".cr-tip.on").waitFor();
  const tip = await page.locator(".cr-tip.on").innerText();
  assert.ok(tip.includes(name) && tip.includes("2025") && tip.includes("#1") && tip.includes("12,417"), tip);
  await page.waitForFunction(() => window.peak > 0.0001);
  assert.ok((await report("hover")).cues.includes("highlight"));
  await first.click();
  assert.ok((await card.locator(".cr-d1").innerText()).includes(name));
  await mute.click();
  await reset();
  await bars.nth(1).locator("rect").hover();
  await page.waitForTimeout(450);
  const quiet = await report("muted hover");
  assert.deepEqual(quiet.cues, []);
  assert.ok(quiet.peak < 0.00001, "previous sound tail must be below -100 dBFS");
  await mute.click();
  await reset();
  await first.hover();
  await page.waitForFunction(() => window.peak > 0.0001);
  await report("unmuted hover");
  await slider.focus();
  await slider.press("End");
  await slider.press("Home");
  assert.equal(await card.locator(".cr-step").innerText(), "1950");
  await play.click();
  await page.waitForFunction(() => document.querySelector(".cr-step")?.textContent === "1951");
  const widths = await page.evaluate(async () => {
    const values = new Set();
    for (let i = 0; i < 15; i++) {
      await new Promise(requestAnimationFrame);
      // The leader fills a fixed share of the axis, so measure the full field.
      values.add([...document.querySelectorAll("g.b rect")].map(n => n.getAttribute("width")).join(","));
    }
    return values.size;
  });
  assert.ok(widths > 1, "bars must animate between years");
  await play.click();
  const paused = await slider.inputValue();
  await page.waitForTimeout(900);
  assert.equal(await slider.inputValue(), paused);
  await reset();
  await slider.press("End");
  assert.equal(await card.locator(".cr-step").innerText(), "2025");
  await page.waitForTimeout(300);
  assert.deepEqual((await report("last year")).cues, []); // the bar race has no closing cue
  console.log("hover, click, scrub, play and pause passed. Distinct width samples:", widths);
  // Each bar gets one tooltip and one hover reaction, even after a full trip through the dataset.
  await slider.focus();
  for (let i = 0; i < 75; i++) {
    await slider.press("ArrowLeft");
    if (i === 18) {
      assert.equal(await card.locator(".cr-step").innerText(), "2006");
      await page.waitForTimeout(250);
      await report("2006 crossover");
    }
  }
  await page.waitForFunction(() => document.querySelectorAll("g.b").length === 10);
  const counts = await bars.evaluateAll(nodes => nodes.map(n => window.hoverCount(n)));
  console.log("after scrubbing", counts.reduce((a,b) => a+b, 0), "pointerenter handlers");
  assert.deepEqual(counts, Array(10).fill(2));

  await page.goto("/", { waitUntil: "domcontentloaded" });
  const hero = page.locator(".hm-hero-chart .cr-step");
  await page.mouse.move(5, 5);
  await hero.waitFor();
  const nextYear = from => page.waitForFunction(y => document.querySelector(".hm-hero-chart .cr-step")?.textContent !== y, from);
  await nextYear(await hero.innerText());
  const visibility = hidden => page.evaluate(h => {
    Object.defineProperty(document, "hidden", { configurable: true, value: h });
    document.dispatchEvent(new Event("visibilitychange"));
    return document.querySelector(".hm-hero-chart .cr-step").textContent;
  }, hidden);
  const held = await visibility(true);
  await page.waitForTimeout(1600);
  assert.equal(await hero.innerText(), held);
  await visibility(false);
  await nextYear(held);
  console.log("homepage autoplay paused for simulated hidden tab and resumed");

  // No theme change during this test. Waiting for one to release old roots leaks whole drawings.
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => { window.oldDrawings = []; });
  for (let i = 0; i < 40; i++) {
    await page.evaluate(index => {
      const demo = document.querySelector(".hm-hero-chart");
      window.oldDrawings.push(new WeakRef(demo.querySelector(".cr-viz svg")));
      demo.querySelectorAll(".hm-tabs button")[(index + 1) % 4].click();
    }, i);
    await page.waitForFunction(() => {
      const current = document.querySelector(".hm-hero-chart .cr-viz svg");
      return current && current !== window.oldDrawings.at(-1).deref();
    });
  }
  await page.waitForTimeout(5100); // the last staggered animation and its labels can finish
  await cdp.send("HeapProfiler.collectGarbage");
  await cdp.send("HeapProfiler.collectGarbage");
  const remaining = await page.evaluate(() => ({
    retained: window.oldDrawings.filter(w => w.deref()).length,
    current: document.querySelectorAll(".hm-hero-chart .cr-viz svg").length,
  }));
  console.log("after 40 switches", remaining);
  assert.deepEqual(remaining, { retained: 0, current: 1 });

  const phone = await browser.newPage({ viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  phone.on("pageerror", e => errors.push(e.message));
  await phone.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort());
  await phone.goto(new URL("/charts/bar-race", baseURL).href, { waitUntil: "domcontentloaded" });
  await phone.locator(".cr-frame g.b rect").first().tap({timeout: 15000});
  await phone.locator(".cr-frame .cr-d1").filter({hasText: "China"}).waitFor({timeout: 5000});
  console.log("touch selection passed with reduced motion");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
