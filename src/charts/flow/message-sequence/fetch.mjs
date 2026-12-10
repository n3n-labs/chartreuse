// The same run the message-network and span-waterfall charts draw, parsed the same way (kept in step with
// src/charts/flow/message-network/fetch.mjs, so one run reads three ways).
// One real multi-agent run: ChatDev (OpenBMB, Apache-2.0) building a music player app on 24 Aug 2023, from the log the
// project publishes in its WareHouse folder (branch chatdev1.0, pinned commit). Every message between two agents becomes
// one row: when it was sent, who sent it, who it went to, the ChatDev phase it belongs to, and the reply's length in tokens.
// A phase opens with an instruction ("[Start Chat]", no token count: it is a template, not a model reply); each model
// reply is logged once per call (ChatDev prints a closing reply twice under both names, so same-second, same-token
// repeats are dropped). ChatDev writes dates as year-day-month; they are turned into ISO times here.
import { writeFileSync } from "node:fs";
const COMMIT = "31fd994416a251ecdeb1f0a73c329271743bfb56", RUN = "musicplayer_THUNLP_20230824113404";
const url = `https://raw.githubusercontent.com/OpenBMB/ChatDev/${COMMIT}/WareHouse/${RUN}/20230824113404.log`;
const text = await (await fetch(url)).text();
// ChatDev's phases folded into five stages, in the order the run goes through them
const STAGE = { DemandAnalysis: "Plan", LanguageChoose: "Plan", Coding: "Code", CodeComplete: "Code", ArtDesign: "Code", ArtIntegration: "Code",
  CodeReviewComment: "Review", CodeReviewModification: "Review", CodeReviewHuman: "Review", TestErrorSummary: "Test", TestModification: "Test",
  EnvironmentDoc: "Wrap up", Reflection: "Wrap up", Manual: "Wrap up" };
const messages = []; let assistant = null, tokens = null, pending = [];
for (const line of text.split("\n")) {
  const m = line.match(/^\[(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d:\d\d) INFO\] (.*)$/);
  if (!m) { const r = line.match(/^\| \*\*assistant_role_name\*\* \| (.*?) \|/); if (r) assistant = r[1];
    const c = line.match(/^completion_tokens: (\d+)/); if (c) tokens = +c[1]; continue; }
  const [, y, d, mo, hms, rest] = m, at = `${y}-${mo}-${d}T${hms}`;
  const s = rest.match(/^(.+?): \*\*\[Start Chat\]\*\*/);
  if (s && s[1] !== "User") { pending.push({ at, from: s[1], to: assistant }); continue; }
  const r = rest.match(/^(.+?): \*\*(.+?)<->(.+?) on : (\w+), turn \d+\*\*/);
  if (!r) continue;
  const [, who, a, b, phase] = r, last = messages[messages.length - 1];
  for (const p of pending) messages.push({ ...p, step: phase, stage: STAGE[phase] ?? phase, tokens: null }); pending = [];
  if (last && last.at === at && last.tokens === tokens && last.step === phase) continue; // the same reply logged twice
  messages.push({ at, from: who, to: who === a ? b : a, step: phase, stage: STAGE[phase] ?? phase, tokens });
}
const agents = [...new Set(messages.flatMap((x) => [x.from, x.to]))];
const stages = [...new Set(messages.map((x) => x.stage))];
const row = (o) => JSON.stringify(o).replace(/":/g, '": ').replace(/,"/g, ', "');
writeFileSync(new URL("./data.json", import.meta.url), `{\n "run": "ChatDev building a music player app",\n "stages": ${JSON.stringify(stages)},\n "agents": [\n  ${agents.map((name) => row({ name })).join(",\n  ")}\n ],\n "messages": [\n  ${messages.map(row).join(",\n  ")}\n ]\n}\n`);
const pc = (n) => messages.filter((x) => x.from === n || x.to === n).length;
console.log(messages.length, "messages", stages, agents.map((n) => `${n}: ${pc(n)}`));
