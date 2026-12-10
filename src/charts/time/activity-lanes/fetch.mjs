// A real swarm run of our own: on 10 Dec 2026 a Claude Code lead agent (the session building this chart) spawned five
// research subagents at once on the chartreuse repo, each with one question about how to build the swarm charts. Every
// shell command a subagent ran went through a small logger that wrote its start and end in milliseconds; the lead wrote
// the moment it spawned them. Those 27 records are below, as logged (MIT, ours).
//   lanes: the lead, then the five subagents in spawn order.
//   shell: one span per logged command, named by its first word ("cd …&& grep" logged as "cd", shown as "shell").
//   thinking: the subagent's own model time, from the spawn (or the end of its last command) to its next command.
//   waiting: the lead, from the spawn until the last subagent command.
// One subagent ("tree") passed other words than its own name to the logger after its first command ("meta", "grep",
// "org", "links"); no other agent ran under those names, so they are its commands. What each subagent did after its last
// command (writing its report) was not logged, so each lane ends there.
import { writeFileSync } from "node:fs";
const SPAWN = 1796942580391;
const RAW = [{"agent":"tree","tool":"ls","start":1796942607205,"end":1796942607213,"rc":0},{"agent":"gotchas","tool":"wc","start":1796942607513,"end":1796942607518,"rc":0},{"agent":"search","tool":"wc","start":1796942607511,"end":1796942607522,"rc":0},{"agent":"catalog","tool":"cd","start":1796942607523,"end":1796942607528,"rc":0},{"agent":"gotchas","tool":"sed","start":1796942607643,"end":1796942607649,"rc":0},{"agent":"search","tool":"cat","start":1796942607666,"end":1796942607672,"rc":0},{"agent":"lanes","tool":"ls","start":1796942607886,"end":1796942607953,"rc":0},{"agent":"catalog","tool":"cd","start":1796942607959,"end":1796942607965,"rc":0},{"agent":"lanes","tool":"grep","start":1796942608479,"end":1796942608487,"rc":0},{"agent":"gotchas","tool":"sed","start":1796942608987,"end":1796942608992,"rc":0},{"agent":"meta","tool":"cd","start":1796942609615,"end":1796942609634,"rc":0},{"agent":"catalog","tool":"cd","start":1796942609708,"end":1796942609716,"rc":0},{"agent":"search","tool":"cat","start":1796942609777,"end":1796942609782,"rc":0},{"agent":"grep","tool":"cd","start":1796942609807,"end":1796942609813,"rc":0},{"agent":"search","tool":"cd","start":1796942609933,"end":1796942609979,"rc":0},{"agent":"gotchas","tool":"grep","start":1796942610845,"end":1796942610851,"rc":0},{"agent":"lanes","tool":"sed","start":1796942610878,"end":1796942610883,"rc":0},{"agent":"catalog","tool":"cd","start":1796942611774,"end":1796942611783,"rc":0},{"agent":"lanes","tool":"sed","start":1796942611908,"end":1796942611914,"rc":0},{"agent":"meta","tool":"cat","start":1796942612538,"end":1796942612544,"rc":0},{"agent":"search","tool":"cd","start":1796942612693,"end":1796942612707,"rc":0},{"agent":"lanes","tool":"grep","start":1796942612704,"end":1796942612721,"rc":0},{"agent":"search","tool":"cd","start":1796942613287,"end":1796942613297,"rc":0},{"agent":"grep","tool":"grep","start":1796942613329,"end":1796942613335,"rc":0},{"agent":"grep","tool":"grep","start":1796942616426,"end":1796942616434,"rc":0},{"agent":"org","tool":"sed","start":1796942617198,"end":1796942617204,"rc":0},{"agent":"links","tool":"grep","start":1796942620339,"end":1796942620361,"rc":0}];
const ALIAS = { meta: "tree", grep: "tree", org: "tree", links: "tree" };
const ROLE = { catalog: "Catalog scout", search: "Search scout", gotchas: "Gotchas reader", lanes: "Lane-chart scout", tree: "Tree-chart scout" };
const order = ["catalog", "search", "gotchas", "lanes", "tree"];
const s = (ms) => Math.round(ms - SPAWN) / 1000;
const recs = RAW.map((r) => ({ ...r, agent: ALIAS[r.agent] ?? r.agent })).sort((a, b) => a.start - b.start);
const spans = [];
let lastEnd = 0;
for (const a of order) {
  let t = SPAWN;
  for (const r of recs.filter((r) => r.agent === a)) {
    spans.push({ agent: ROLE[a], kind: "thinking", start: s(t), end: s(r.start) });
    spans.push({ agent: ROLE[a], kind: "shell", name: r.tool === "cd" ? "shell" : r.tool, start: s(r.start), end: s(r.end), status: r.rc ? "error" : "ok" });
    t = r.end; lastEnd = Math.max(lastEnd, r.end);
  }
}
spans.unshift({ agent: "Lead agent", kind: "waiting", name: "waiting for subagents", start: 0, end: s(lastEnd) });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ spans }, null, 1) + "\n");
const busy = spans.filter((x) => x.kind !== "waiting"), tot = busy.reduce((a, x) => a + x.end - x.start, 0), sh = busy.filter((x) => x.kind === "shell").reduce((a, x) => a + x.end - x.start, 0);
console.log(spans.length, "spans; agent-seconds", tot.toFixed(1), "shell", sh.toFixed(3), (100 * sh / tot).toFixed(2) + "%");
