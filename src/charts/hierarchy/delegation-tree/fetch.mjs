// A real swarm run of our own (MIT): on 10 Dec 2026 a Claude Code lead agent (the session building the swarm charts)
// spawned five research subagents at once on the chartreuse repo, one question each, and logged every shell command they
// ran (the same 27 records the activity-lanes chart draws). Three subagents handed a report back; two ended without one.
//   nodes: the lead, then the five subagents under it, with the question each was given as its role, the commands it ran
//     as its tools (first word of each logged command; "cd … && grep" logged as "cd", shown as "shell"), the count of
//     logged commands as its value, and "reported" or "no report" as its status.
//   result: what the reports fed, the lead's build plan.
// One subagent ("tree") passed other words than its name to the logger after its first command ("meta", "grep", "org",
// "links"); no other agent ran under those names, so they are its commands.
import { writeFileSync } from "node:fs";
const RAW = [{"agent":"tree","tool":"ls","start":1796942607205,"end":1796942607213,"rc":0},{"agent":"gotchas","tool":"wc","start":1796942607513,"end":1796942607518,"rc":0},{"agent":"search","tool":"wc","start":1796942607511,"end":1796942607522,"rc":0},{"agent":"catalog","tool":"cd","start":1796942607523,"end":1796942607528,"rc":0},{"agent":"gotchas","tool":"sed","start":1796942607643,"end":1796942607649,"rc":0},{"agent":"search","tool":"cat","start":1796942607666,"end":1796942607672,"rc":0},{"agent":"lanes","tool":"ls","start":1796942607886,"end":1796942607953,"rc":0},{"agent":"catalog","tool":"cd","start":1796942607959,"end":1796942607965,"rc":0},{"agent":"lanes","tool":"grep","start":1796942608479,"end":1796942608487,"rc":0},{"agent":"gotchas","tool":"sed","start":1796942608987,"end":1796942608992,"rc":0},{"agent":"meta","tool":"cd","start":1796942609615,"end":1796942609634,"rc":0},{"agent":"catalog","tool":"cd","start":1796942609708,"end":1796942609716,"rc":0},{"agent":"search","tool":"cat","start":1796942609777,"end":1796942609782,"rc":0},{"agent":"grep","tool":"cd","start":1796942609807,"end":1796942609813,"rc":0},{"agent":"search","tool":"cd","start":1796942609933,"end":1796942609979,"rc":0},{"agent":"gotchas","tool":"grep","start":1796942610845,"end":1796942610851,"rc":0},{"agent":"lanes","tool":"sed","start":1796942610878,"end":1796942610883,"rc":0},{"agent":"catalog","tool":"cd","start":1796942611774,"end":1796942611783,"rc":0},{"agent":"lanes","tool":"sed","start":1796942611908,"end":1796942611914,"rc":0},{"agent":"meta","tool":"cat","start":1796942612538,"end":1796942612544,"rc":0},{"agent":"search","tool":"cd","start":1796942612693,"end":1796942612707,"rc":0},{"agent":"lanes","tool":"grep","start":1796942612704,"end":1796942612721,"rc":0},{"agent":"search","tool":"cd","start":1796942613287,"end":1796942613297,"rc":0},{"agent":"grep","tool":"grep","start":1796942613329,"end":1796942613335,"rc":0},{"agent":"grep","tool":"grep","start":1796942616426,"end":1796942616434,"rc":0},{"agent":"org","tool":"sed","start":1796942617198,"end":1796942617204,"rc":0},{"agent":"links","tool":"grep","start":1796942620339,"end":1796942620361,"rc":0}];
const ALIAS = { meta: "tree", grep: "tree", org: "tree", links: "tree" };
const AGENTS = [
  ["catalog", "Catalog scout", "How the llms.txt agents list and the agent guide pick charts", "reported"],
  ["search", "Search scout", "How site search routes swarm and subagent queries", "reported"],
  ["gotchas", "Gotchas reader", "Pitfalls for a card tree and a lanes chart", "no report"],
  ["lanes", "Lane-chart scout", "How time charts draw bars on a time axis", "reported"],
  ["tree", "Tree-chart scout", "How hierarchy charts draw trees of boxes", "no report"],
];
const recs = RAW.map((r) => ({ ...r, agent: ALIAS[r.agent] ?? r.agent }));
const nodes = [{ id: "lead", name: "Lead agent", role: "Splits the swarm-chart research five ways", tools: ["Agent", "Bash", "Write"], status: "reported" }];
for (const [id, name, role, status] of AGENTS) {
  const mine = recs.filter((r) => r.agent === id);
  nodes.push({ id, name, parent: "lead", role, tools: [...new Set(mine.map((r) => (r.tool === "cd" ? "shell" : r.tool)))], status, value: mine.length });
}
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ nodes, result: { name: "Build plan", role: "The lead's plan for the two charts" } }, null, 1) + "\n");
console.log(nodes.map((n) => `${n.name}: ${n.tools.join(",")} ${n.value ?? ""}`).join("\n"));
