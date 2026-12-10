// SAMPLE DATA, labelled as such in meta.json: an orchestrator agent's plan for a research report, written for this example.
// No public dataset publishes agent plans with task durations yet, so the shape follows the pattern Anthropic describes in
// "How we built our multi-agent research system" (a lead agent plans, parallel subagents search, results merge, a critic
// reviews). Each task lists the tasks it waits for (`after`) and how long it took, in minutes. Any dependency graph fits the
// same shape: a build pipeline, a project plan, a recipe.
import { writeFileSync } from "node:fs";
const tasks = [
  ["plan", "Plan the report", "Lead agent", 3, []],
  ["market", "Search market size", "Search agent 1", 8, ["plan"]],
  ["rivals", "Search competitors", "Search agent 2", 11, ["plan"]],
  ["prices", "Search pricing pages", "Search agent 3", 6, ["plan"]],
  ["filings", "Pull company filings", "Search agent 4", 14, ["plan"]],
  ["read", "Read and summarise sources", "Reader", 9, ["market", "rivals"]],
  ["table", "Extract a pricing table", "Reader", 4, ["prices"]],
  ["facts", "Check facts", "Verifier", 7, ["read", "filings"]],
  ["charts", "Build charts", "Analyst", 6, ["table", "market"]],
  ["draft", "Draft sections", "Writer", 12, ["facts"]],
  ["cite", "Add citations", "Citation agent", 5, ["facts"]],
  ["merge", "Merge draft and charts", "Lead agent", 3, ["draft", "charts", "cite"]],
  ["review", "Review against the brief", "Critic", 6, ["merge"]],
  ["revise", "Revise", "Writer", 5, ["review"]],
  ["publish", "Publish", "Lead agent", 1, ["revise"]],
].map(([id, label, group, duration, after]) => ({ id, label, group, duration, after }));
const row = (o) => JSON.stringify(o).replace(/":/g, '": ').replace(/,"/g, ', "');
writeFileSync(new URL("./data.json", import.meta.url), `{\n "sample": true,\n "tasks": [\n  ${tasks.map(row).join(",\n  ")}\n ]\n}\n`);
