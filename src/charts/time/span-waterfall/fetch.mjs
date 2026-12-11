// One real multi-agent run as a trace: ChatDev (OpenBMB, Apache-2.0) building a music player app on 24 Aug 2023, from the
// log the project publishes in its WareHouse folder (branch chatdev1.0, pinned commit). The same run the message-network
// and message-sequence charts draw, here as nested spans: the run, its five stages, each two-agent chat (a ChatDev phase),
// and inside each chat every model call and every test run.
//   model call: from the previous event in its chat (the chat's start, or the last reply) to the logged reply, with its
//     prompt and completion tokens; a call ChatDev had to retry after a timeout is split at each logged retry, and the
//     failed attempts get status "error".
//   test run: ChatDev runs the generated app between chats and hands the report to the next chat, so the run belongs to
//     that chat; the log stamps it with one second, so it is a short span, with status "error" when the report says an
//     error occurred.
// ChatDev writes dates as year-day-month; they are turned into ISO times here.
import { writeFileSync } from "node:fs";
const COMMIT = "31fd994416a251ecdeb1f0a73c329271743bfb56", RUN = "musicplayer_THUNLP_20230824113404";
const url = `https://raw.githubusercontent.com/OpenBMB/ChatDev/${COMMIT}/WareHouse/${RUN}/20230824113404.log`;
const lines = (await (await fetch(url)).text()).split("\n");
const STAGE = { DemandAnalysis: "Plan", LanguageChoose: "Plan", Coding: "Code", CodeComplete: "Code", ArtDesign: "Code", ArtIntegration: "Code",
  CodeReviewComment: "Review", CodeReviewModification: "Review", CodeReviewHuman: "Review", TestErrorSummary: "Test", TestModification: "Test",
  EnvironmentDoc: "Wrap up", Reflection: "Wrap up", Manual: "Wrap up" };
// ChatDev's phase names in plain words
const WORDS = { DemandAnalysis: "Choose the product", LanguageChoose: "Choose the language", Coding: "Write the code", CodeComplete: "Complete the code",
  CodeReviewComment: "Review the code", CodeReviewModification: "Fix review comments", TestErrorSummary: "Summarise test errors", TestModification: "Fix test errors",
  EnvironmentDoc: "Write requirements", Reflection: "Reflect on the task", Manual: "Write the manual" };
const iso = (y, d, mo, hms) => `${y}-${mo}-${d}T${hms}`;
const spans = [], chats = [];
let chat = null, last = null, assistant = null, waiting = [];
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const r = line.match(/^\| \*\*assistant_role_name\*\* \| (.*?) \|/); if (r) assistant = r[1];
  const m = line.match(/^\[(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d:\d\d) (INFO|WARNING)\] (.*)$/);
  if (!m) continue;
  const [, y, d, mo, hms, lvl, rest] = m, at = iso(y, d, mo, hms);
  const s = rest.match(/^(.+?): \*\*\[Start Chat\]\*\*/);
  if (s && s[1] !== "User") { chat = { id: `c${chats.length + 1}`, from: s[1], to: assistant, start: at, end: at, calls: [], tests: waiting }; chats.push(chat); last = at; waiting = []; continue; }
  if (!chat) continue;
  if (lvl === "WARNING" && /Retrying/.test(rest)) { chat.calls.push({ start: last, end: at, status: "error" }); last = at; continue; }
  if (/\[OpenAI_Usage_Info Receive\]/.test(rest)) {
    const tok = (k) => +lines.slice(i + 1, i + 4).join("\n").match(new RegExp(`${k}: (\\d+)`))[1];
    chat.calls.push({ start: last, end: at, inputTokens: tok("prompt_tokens"), outputTokens: tok("completion_tokens"), status: "ok" }); last = at; chat.end = at; continue;
  }
  const p = rest.match(/<->(.+?) on : (\w+), turn \d+\*\*/); if (p) { chat.phase = p[2]; chat.end = at; continue; }
  if (/\[Test Reports\]/.test(rest)) {
    const report = lines.slice(i + 1, i + 4).join(" ").trim();
    if (!waiting.some((t) => t.start === at)) waiting.push({ start: at, report });
  }
}
const runStart = chats[0].start, runEnd = chats[chats.length - 1].end;
spans.push({ id: "run", name: "Build a music player app", agent: "ChatDev", kind: "agent", start: runStart, end: runEnd, status: "ok" });
const stages = [...new Set(chats.map((c) => STAGE[c.phase]))];
for (const st of stages) {
  const cs = chats.filter((c) => STAGE[c.phase] === st);
  spans.push({ id: st.toLowerCase().replace(/\W+/g, "-"), parent: "run", name: st, agent: "ChatDev", kind: "agent", start: cs[0].start, end: cs[cs.length - 1].end, status: "ok" });
}
for (const c of chats) {
  const pid = STAGE[c.phase].toLowerCase().replace(/\W+/g, "-");
  const failed = c.calls.some((k) => k.status === "error");
  spans.push({ id: c.id, parent: pid, name: WORDS[c.phase] ?? c.phase, agent: c.to, kind: "agent", start: c.start, end: c.end, status: "ok", ...(failed ? { note: "retried after a timeout" } : {}) });
  c.tests.forEach((t, k) => spans.push({ id: `${c.id}t${k + 1}`, parent: c.id, name: "Run the app", agent: c.from, kind: "tool", start: t.start, end: t.start, status: /error/i.test(t.report) ? "error" : "ok", ...(/error/i.test(t.report) ? { error: t.report.replace(/^An error occurred: /, "") } : {}) }));
  // the chat's agent answers first and the two take turns; a timed-out attempt belongs to the call it was retrying
  let turn = 0;
  c.calls.forEach((k, j) => spans.push({ id: `${c.id}m${j + 1}`, parent: c.id, name: k.status === "error" ? "Model call (timed out)" : "Model call", agent: (k.status === "error" ? turn : turn++) % 2 === 0 ? c.to : c.from, kind: "llm", start: k.start, end: k.end, ...(k.inputTokens != null ? { inputTokens: k.inputTokens, outputTokens: k.outputTokens } : {}), status: k.status }));
}
const row = (o) => JSON.stringify(o).replace(/":/g, '": ').replace(/,"/g, ', "');
writeFileSync(new URL("./data.json", import.meta.url), `{\n "trace": "ChatDev building a music player app",\n "spans": [\n  ${spans.map(row).join(",\n  ")}\n ]\n}\n`);
const sec = (s) => (Date.parse(s.end + "Z") - Date.parse(s.start + "Z")) / 1000;
console.log(spans.length, "spans;", stages.map((st) => `${st} ${sec(spans.find((s) => s.name === st))}s`).join(", "), "; run", sec(spans[0]), "s");
console.log("errors", spans.filter((s) => s.status === "error").length, "tests", spans.filter((s) => s.kind === "tool").length);
