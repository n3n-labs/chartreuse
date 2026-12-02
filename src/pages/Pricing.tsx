import { useState } from "react";
import { Link } from "react-router-dom";
import { CHARTS } from "../lib/registry";
import { ChartFrame } from "../components/ChartFrame";
import { sound } from "../lib/sound";

// Checkout links come from Polar (merchant of record: it handles card payment, tax and invoices, and issues the licence key).
// Until they are set at build time the buttons say the shop opens at launch.
const CHECKOUT = { personal: import.meta.env.VITE_POLAR_CHECKOUT_PERSONAL as string | undefined, team: import.meta.env.VITE_POLAR_CHECKOUT_TEAM as string | undefined };
const free = CHARTS.filter((c) => c.tier === "free").length, pro = CHARTS.filter((c) => c.tier === "pro").length;
const SHOW = ["archipelago", "galton-board", "kingdom-map"];

function Buy({ href, label }: { href?: string; label: string }) {
  return href ? <a className="cr-buy" href={href} onClick={() => sound.chime()}>{label}</a> : <span className="cr-buy" aria-disabled="true">Opens at launch</span>;
}

export function Pricing() {
  const [copied, setCopied] = useState(false);
  const cmd = "npx chartreuse add dumbbell";
  return (
    <main className="wrap">
      <header className="page-h"><h1>Free to start. Pay once for the rest.</h1>
        <p>{free} charts are free and open source. Pro adds {pro} more: the physics, the imagined maps, the guessing games and the data art. Pay once, keep it forever.</p></header>
      <div className="plans">
        <section className="plan">
          <h2>Free</h2><p className="price">$0</p>
          <ul><li>{free} charts across all ten data types</li><li>Motion, sound, dark and light</li><li>MIT licence: use anywhere, change anything</li><li>CLI, registry and MCP server for agents</li></ul>
          <button type="button" className="cr-buy ghost" onClick={() => { navigator.clipboard?.writeText(cmd); setCopied(true); sound.pop(3); }}>{copied ? "Copied" : cmd}</button>
        </section>
        <section className="plan hot">
          <h2>Pro <span className="cr-pro">one person</span></h2><p className="price">$129 <small>once</small></p>
          <ul><li>All {CHARTS.length} charts, and every Pro chart we add</li><li>Unlimited projects, including client work</li><li>Your licence key works in the CLI and for your agents</li><li>14-day refund, no questions</li></ul>
          <Buy href={CHECKOUT.personal} label="Buy Pro" />
        </section>
        <section className="plan">
          <h2>Team</h2><p className="price">$399 <small>once</small></p>
          <ul><li>Everything in Pro for up to 10 people</li><li>One key per person, managed by you</li><li>Invoice with your company's details</li></ul>
          <Buy href={CHECKOUT.team} label="Buy Team" />
        </section>
      </div>
      <h2 className="sec">What Pro adds</h2>
      <div className="grid">{SHOW.map((id) => CHARTS.find((c) => c.id === id)).filter(Boolean).map((m) => <ChartFrame key={m!.id} meta={m!} compact />)}</div>
      <section className="faq">
        <h2 className="sec">Questions</h2>
        <details><summary>Can I see Pro charts before buying?</summary><p>Yes. Every chart is live on this site with its data, use and avoid lists. The licence unlocks the source to install in your own project.</p></details>
        <details><summary>How do agents use it?</summary><p>The catalogue, chart pages and example data are open to any agent (<a href="/llms.txt">llms.txt</a>). To install Pro code, give the agent your key as <code>CHARTREUSE_KEY</code>. Installs are unlimited; a daily cap stops a leaked key being abused.</p></details>
        <details><summary>Who handles payment?</summary><p>Polar, as merchant of record: cards, sales tax and VAT, invoices and refunds. Your key arrives by email right after paying.</p></details>
        <details><summary>Is the data included?</summary><p>Each example uses real public data with its source and licence named on the chart. Swap in your own rows with the same fields.</p></details>
      </section>
      <p style={{ padding: "8px 0 48px" }}><Link to="/charts">See all {CHARTS.length} charts</Link></p>
    </main>
  );
}
