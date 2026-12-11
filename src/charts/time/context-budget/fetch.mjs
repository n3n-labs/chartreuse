// One real agent run's context, call by call: ChatDev (OpenBMB, Apache-2.0) building a music player app with GPT-4 on
// 24 Aug 2023, from the log it publishes in WareHouse (branch chatdev1.0, pinned commit; the same run as the message network).
// ChatDev logs the exact prompt and reply token counts of every call ("prompt_tokens", "completion_tokens"). Each phase
// starts a fresh chat: its opening prompt ("[Start Chat]") holds the role's system prompt, the phase's instructions and,
// from coding on, the whole codebase. That opening prompt is split by character count into "Code" (lines inside the code
// blocks it carries) and "Instructions" (the rest), scaled so the two add up to the logged prompt tokens of the phase's
// first call; a later call in the same chat adds "Chat so far" (its prompt tokens minus the first call's). "Reply" is the
// logged completion tokens. The limit is GPT-4's 8,192-token window, which prompt and reply share.
import { writeFileSync } from "node:fs";
const COMMIT = "31fd994416a251ecdeb1f0a73c329271743bfb56", RUN = "musicplayer_THUNLP_20230824113404";
const text = await (await fetch(`https://raw.githubusercontent.com/OpenBMB/ChatDev/${COMMIT}/WareHouse/${RUN}/20230824113404.log`)).text();
const PHASE = { DemandAnalysis: "Plan", LanguageChoose: "Plan", Coding: "Code", CodeComplete: "Code", CodeReviewComment: "Review", CodeReviewModification: "Review",
  TestErrorSummary: "Test", TestModification: "Test", EnvironmentDoc: "Wrap up", Reflection: "Wrap up", Manual: "Wrap up" };
const blocks = text.split(/\n(?=\[\d{4}-\d\d-\d\d \d\d:\d\d:\d\d INFO\])/);
const turns = [], events = []; let phase = null, open = null, first = null;
for (const b of blocks) {
  const head = b.split("\n")[0];
  const ph = b.match(/\*\*phase_name\*\* \| (\w+) \|/); if (ph) phase = ph[1];
  if (/\*\*\[Start Chat\]\*\*/.test(head)) {
    const body = b.split("\n").slice(1).join("\n"); let inCode = false, code = 0, rest = 0;
    for (const l of body.split("\n")) { if (/^```/.test(l.trim())) { inCode = !inCode; continue; } if (inCode) code += l.length + 1; else rest += l.length + 1; }
    open = { code, rest }; first = null; continue;
  }
  if (/OpenAI_Usage_Info Receive/.test(head) && open) {
    const p = +b.match(/prompt_tokens: (\d+)/)[1], c = +b.match(/completion_tokens: (\d+)/)[1];
    let instr, codeT, chat = 0;
    if (first == null) { first = p; codeT = Math.round((p * open.code) / (open.code + open.rest)); instr = p - codeT; open.split = [instr, codeT]; events.push({ turn: turns.length + 1, kind: "new chat", label: phase }); }
    else { [instr, codeT] = open.split; chat = Math.max(0, p - first); }
    turns.push({ turn: turns.length + 1, phase: PHASE[phase] ?? phase, step: phase, Instructions: instr, Code: codeT, "Chat so far": chat, Reply: c });
  }
}
const row = (o) => JSON.stringify(o).replace(/":/g, '": ').replace(/,"/g, ', "');
writeFileSync(new URL("./data.json", import.meta.url), `{\n "run": "ChatDev building a music player app (GPT-4)",\n "limit": 8192,\n "parts": ["Code", "Instructions", "Chat so far", "Reply"],\n "turns": [\n  ${turns.map(row).join(",\n  ")}\n ],\n "events": [\n  ${events.map(row).join(",\n  ")}\n ]\n}\n`);
const tot = (t) => t.Instructions + t.Code + t["Chat so far"] + t.Reply, big = turns.reduce((a, t) => (tot(t) > tot(a) ? t : a));
console.log(turns.length, "calls;", events.length, "chats; biggest", big.turn, tot(big), "code share", (big.Code / tot(big)).toFixed(2));
console.log(turns.map((t) => `${t.turn}:${t.step}:${tot(t)}:${Math.round((100 * t.Code) / tot(t))}%`).join(" "));
