import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CHARTS } from "../lib/registry";
import { ChartFrame } from "../components/ChartFrame";
import { sound } from "../lib/sound";
import { track, checkoutUrl } from "../lib/track";
import { PRO_ON_SALE, proNotReleased } from "../lib/offer";

// One price, paid once, through Polar (merchant of record: card, Apple Pay, Google Pay, tax, receipts). Buying adds the
// buyer's GitHub account to the private Pro repo. The checkout link is set at build time; until then the button waits.
const CHECKOUT = import.meta.env.VITE_POLAR_CHECKOUT as string | undefined;
const free = CHARTS.filter((c) => c.tier === "free").length, pro = CHARTS.filter((c) => c.tier === "pro").length;
const SHOW = ["bar-race", "archipelago", "galton-board"];

export function Pricing() {
  const [copied, setCopied] = useState(false);
  const cmd = "npx chartreuse add dumbbell";
  useEffect(() => track("pricing.viewed", { checkout_open: Boolean(CHECKOUT), on_sale: PRO_ON_SALE }), []);
  const copy = <button type="button" className="cr-buy ghost" onClick={() => { navigator.clipboard?.writeText(cmd); setCopied(true); sound.pop(3); track("code.copied", { chart_id: "dumbbell", tier: "free", surface: "pricing" }); }}>{copied ? "Copied" : cmd}</button>;
  // Free first (docs/launch.md): until the switch is on, this page says what is free and that Pro is not released yet
  if (!PRO_ON_SALE) return (
    <main className="wrap">
      <header className="page-h"><h1>Free charts, and Pro to come</h1><p>{proNotReleased(pro)}</p></header>
      <div className="plans">
        <section className="plan">
          <h2>Free</h2>
          <ul><li>{free} charts across all ten data types</li><li>Ready-made themes, dark and light</li><li>MP4 and PNG export with a small Chartreuse mark</li><li>MIT licence, CLI, registry and MCP server for agents</li></ul>
          {copy}
        </section>
      </div>
      <h2 className="sec">Pro charts to try</h2>
      <div className="grid">{SHOW.map((id) => CHARTS.find((c) => c.id === id)).filter(Boolean).map((m) => <ChartFrame key={m!.id} meta={m!} compact />)}</div>
      <p style={{ padding: "8px 0 48px" }}><Link to="/charts">See all {CHARTS.length} charts</Link></p>
    </main>
  );
  return (
    <main className="wrap">
      <header className="page-h"><h1>Free to start. $49 for everything.</h1>
        <p>{free} everyday charts are free and open source. Pro adds {pro} charts nobody else has, clean video export and your own brand theme. Pay once, keep it.</p></header>
      <div className="plans">
        <section className="plan">
          <h2>Free</h2><p className="price">$0</p>
          <ul><li>{free} charts across all ten data types</li><li>Ready-made themes, dark and light</li><li>MP4 and PNG export with a small Chartreuse mark</li><li>MIT licence, CLI, registry and MCP server for agents</li></ul>
          {copy}
        </section>
        <section className="plan hot">
          <h2>Pro</h2><p className="price">$49 <small>once</small></p>
          <ul><li>All {CHARTS.length} charts: bar race, annotations, physics, imagined maps, data art</li><li>Clean MP4 and PNG export, no mark</li><li>Brand theme builder: your colours and fonts on every chart</li><li>MIT once bought: change it, ship it, publish it</li><li>Refund within 14 days, no questions</li></ul>
          {CHECKOUT ? <a className="cr-buy" href={CHECKOUT} onClick={(e) => { e.currentTarget.href = checkoutUrl(CHECKOUT); sound.chime(); }}>Buy Pro · $49</a> : <span className="cr-buy" aria-disabled="true">Opens at launch</span>}
        </section>
      </div>
      <h2 className="sec">What Pro adds</h2>
      <div className="grid">{SHOW.map((id) => CHARTS.find((c) => c.id === id)).filter(Boolean).map((m) => <ChartFrame key={m!.id} meta={m!} compact />)}</div>
      <section className="faq">
        <h2 className="sec">Questions</h2>
        <details><summary>Can I try Pro charts before buying?</summary><p>Yes. Every chart is live on this site with real data. Buying gets you the code, clean export and the theme builder.</p></details>
        <details><summary>How do I get it after paying?</summary><p>Checkout asks for your GitHub username and adds you to the private Pro repo. Accept the invite; <code>npx chartreuse add</code> then installs Pro charts with your GitHub login.</p></details>
        <details><summary>Can my agent use it?</summary><p>Yes. Agents read the catalogue (<a href="/llms.txt">llms.txt</a>) and install charts with the CLI or the MCP server, using the same GitHub login.</p></details>
        <details><summary>Who handles payment?</summary><p>Polar: cards, Apple Pay, Google Pay, sales tax and VAT, receipts and refunds.</p></details>
        <details><summary>Do you track me?</summary><p>No cookies and no names. The site counts visits, searches and clicks without cookies; the CLI and MCP server send anonymous usage counts (turn them off with <code>CHARTREUSE_TELEMETRY=0</code>). Details: <Link to="/privacy">Privacy</Link>.</p></details>
        <details><summary>Is the data included?</summary><p>Each example uses real public data with its source and licence named on the chart. Swap in your own rows with the same fields.</p></details>
      </section>
      <p style={{ padding: "8px 0 48px" }}><Link to="/charts">See all {CHARTS.length} charts</Link></p>
    </main>
  );
}
