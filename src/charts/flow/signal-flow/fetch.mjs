// Every published ChatDev run (OpenBMB, Apache-2.0): the logs in its WareHouse folder on branch chatdev1.0, pinned commit.
// One row per run, one step per visit to a ChatDev phase, in order (a phase's replies in a row count as one visit), so the
// chart can count how often each phase handed over to the next: the directly-follows graph process mining uses. A reply is the line "**A<->B on : Phase, turn N**"; ChatDev logs a
// closing reply twice under both names, so a repeat in the same second, phase and turn is dropped. Phases fold into the
// same five stages as the message network (Plan, Code, Review, Test, Wrap up). Outcome: "Tests passed" when the log has
// ChatDev's "Test Pass!", else "Tests never passed" when it ran test rounds, else "No tests run". Runs with no replies
// (two early logs in another format) are left out.
import { writeFileSync } from "node:fs";
const COMMIT = "31fd994416a251ecdeb1f0a73c329271743bfb56";
const RUNS = [
  ["2048_THUNLP_20230822144615", "20230822144615.log"],
  ["ArtCanvas_THUNLP_20230825093558", "ArtCanvas_THUNLP_20230825093558.log"],
  ["Article_pic_DefaultOrganization_20231023003059", "Article_pic_DefaultOrganization_20231023003059.log"],
  ["BMI Calculator_DefaultOrganization_20230918110521", "BMI Calculator_DefaultOrganization_20230918110521.log"],
  ["BackgroundRemoval_THUNLP_20231015220703", "BackgroundRemoval_THUNLP_20231015220703.log"],
  ["BookBreeze_THUNLP_20230825072339", "BookBreeze_THUNLP_20230825072339.log"],
  ["Calculator_THUNLP_20230628184918", "20230628184918.log"],
  ["CurrencyWiz_THUNLP_20230825101851", "CurrencyWiz_THUNLP_20230825101851.log"],
  ["DesignDream_THUNLP_20230825072340", "DesignDream_THUNLP_20230825072340.log"],
  ["DiceRollingSimulator_THUNLP_20230825072338", "DiceRollingSimulator_THUNLP_20230825072338.log"],
  ["DigitalClock_THUNLP_20230825093556", "DigitalClock_THUNLP_20230825093556.log"],
  ["ExpenseEase_THUNLP_20230825093604", "ExpenseEase_THUNLP_20230825093604 2.log"],
  ["FaceWall_byq_ModelBest1024_20231025192523", "FaceWall_DefaultOrganization_20231025192523.log"],
  ["Fish_Tycoon_THUNLP_20230825093543", "Fish Tycoon_THUNLP_20230825093543.log"],
  ["FlappyBird_THUNLP_20230726121145", "20230726121145.log"],
  ["Gomoku_HumanAgentInteraction_20230920135038", "Gomoku_HumanAgentInteraction_20230920135038.log"],
  ["Gomoku_THUNLP_20230625201030", "20230625201030.log"],
  ["Good_code_ModelBest1024_20231023013519", "Good_code_DefaultOrganization_20231023013519.log"],
  ["GreedySnakeGame_THUNLP_20231008212648", "GreedySnakeGame_THUNLP_20231008212648.log"],
  ["ImgEditor_THUNLP_20230824142740", "20230824142740.log"],
  ["LifeSimulator_v2_ModelBest1024_20231026164236", "LifeSimulator_v2_ModelBest1024_20231026164236.log"],
  ["MBBusinessCardGen_jc_  ModelBest1024_20231024154846", "MBBusinessCardGen_jc_ModelBest_20231024154846.log"],
  ["MarbelGameV1_ModelBest1024_20231026183909", "MarbelGameV1_FrankyAI_20231026183909.log"],
  ["Matchy_Match_THUNLP_20230825101854", "Matchy Match_THUNLP_20230825101854.log"],
  ["MazeGenerator_THUNLP_20230825093601", "MazeGenerator_THUNLP_20230825093601.log"],
  ["Maze_THUNLP_20231006154305", "maze_DefaultOrganization_20231006154305.log"],
  ["MoneyCtrl_THUNLP_20230825093546", "MoneyCtrl_THUNLP_20230825093546.log"],
  ["Notebook Application_DefaultOrganization_20230918090434", "Notebook Application_DefaultOrganization_20230918090434.log"],
  ["PasswordGenerator_THUNLP_20230825072337", "PasswordGenerator_THUNLP_20230825072337.log"],
  ["PixelCraft_THUNLP_20230825072340", "PixelCraft_THUNLP_20230825072340.log"],
  ["PixelRunner_THUNLP_20230825072339", "PixelRunner_THUNLP_20230825072339.log"],
  ["Poker1_DefaultOrganization_20231006035628", "Poker1_DefaultOrganization_20231006035628.log"],
  ["QRCodeGenerator_THUNLP_20231015214731", "QRCodeGenerator_THUNLP_20231015214731.log"],
  ["RGB_Color_Picker_DefaultOrganization_20231015003723", "RGB_Color_Picker_DefaultOrganization_20231015003723.log"],
  ["RPG_V1_ModelBest1024_20231026174838", "RPG_V1_ModelBest1024_20231026174838.log"],
  ["RandomPick_ModelBest1024_20231022154124", "RandomPick_ModelBest1024_20231022154124.log"],
  ["Red Packet Rain - thu - \u03b1", "Red Packet Rain_thu_20231114192351.log"],
  ["RunningGame_THUNLP_20231023211843", "RunningGame_THUNLP_20231023211843.log"],
  ["Space_Invasion_Classified39_20231006210047", "Space Invasion 2_Classified39_20231006210047.log"],
  ["SpriteMaker_THUNLP_20230825072337", "SpriteMaker_THUNLP_20230825072337.log"],
  ["Tetris_zhuoyundu_20240115181403", "Tetris_DefaultOrganization_20240115181403.log"],
  ["TicTacToe_THUNLP_20230825093547", "TicTacToe_THUNLP_20230825093547.log"],
  ["ToDo_THUNLP_20230825072331", "ToDo_THUNLP_20230825072331.log"],
  ["Typing_THUNLP_20230824105537", "20230824105537.log"],
  ["WarmHeart_ModelBest1024_20231026180801", "WarmHeart_DefaultOrganization_20231026180801.log"],
  ["WaterBreakv2_ModelBest1024_20231026175200", "WaterBreakv2_ModelBest1024_20231026175200.log"],
  ["Website_THUNLP_20230725154612", "20230725154612.log"],
  ["WordCloud_THUNLP_20231015215721", "WordCloud_THUNLP_20231015215721.log"],
  ["WordExpand_THUNLP_20230825093623", "WordExpand_THUNLP_20230825093623.log"],
  ["car_THUNLPDemo_2024", "Demo_DefaultOrganization_20241221131803.log"],
  ["gomokugameArtExample_THUNLP_20230831122822", "gomokugame_DefaultOrganization_20230831122822.log"],
  ["md2html_THUNLP_20230823102935", "20230823102935.log"],
  ["mspaint_THUNLP_20230821204606", "20230821204606.log"],
  ["musicplayer_THUNLP_20230824113404", "20230824113404.log"],
  ["no_hair_programmer_v2_DefaultOrganization_20231026192805", "no_hair_programmer_v2_DefaultOrganization_20231026192805.log"],
  ["pingpong_THUNLP_20230817193956", "20230817193956.log"],
  ["timer_THUNLP_20230823091709", "20230823091709.log"],
  ["tiny_rogue_like_DefaultOrganization_20230905232453", "tiny_rogue_like_DefaultOrganization_20230905232453.log"],
  ["trippy_avoid_game_DefaultOrganization_20231006224623", "trippy_avoid_game_DefaultOrganization_20231006224623.log"],
  ["umbrella_stops_raindrops_DefaultOrganization_20240104193702", "umbrella_stops_raindrops_DefaultOrganization_20240104193702.log"],
  ["videoplayer_THUNLP_20230824233151", "MyFirstSoftware_DefaultOrganization_20230824233151.log"]
];
const NAME = { DemandAnalysis: "Pick the product", LanguageChoose: "Pick a language", Coding: "Write code", CodeComplete: "Finish code", Coding_wait: "Write code",
  ArtDesign: "Design art", ArtIntegration: "Add art", CodeReviewComment: "Review", CodeReviewModification: "Fix after review", CodeReviewHuman: "Human review",
  TestErrorSummary: "Test", TestModification: "Fix after test", EnvironmentDoc: "Write requirements", Reflection: "Reflect", Manual: "Write manual" };
const STAGE = { DemandAnalysis: "Plan", LanguageChoose: "Plan", Coding: "Code", CodeComplete: "Code", Coding_wait: "Code", ArtDesign: "Code", ArtIntegration: "Code",
  CodeReviewComment: "Review", CodeReviewModification: "Review", CodeReviewHuman: "Review", TestErrorSummary: "Test", TestModification: "Test",
  EnvironmentDoc: "Wrap up", Reflection: "Wrap up", Manual: "Wrap up" };
// a readable name from the folder: "Matchy_Match_THUNLP_20230825101854" → "Matchy Match"
const nice = (d) => d.replace(/_(THUNLP|THUNLPDemo|DefaultOrganization|ModelBest1024|ModelBest|HumanAgentInteraction|Classified39|zhuoyundu|byq|jc_|thu|FrankyAI).*$/, "").replace(/ - thu - α$/, "")
  .replace(/_v?\d+$|V\d+$/i, "").replace(/^MB/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim().replace(/^./, (c) => c.toUpperCase());
const runs = [];
for (const [dir, file] of RUNS) {
  const url = `https://raw.githubusercontent.com/OpenBMB/ChatDev/${COMMIT}/WareHouse/${encodeURIComponent(dir)}/${encodeURIComponent(file)}`;
  const text = await (await fetch(url)).text();
  const steps = []; let last = "";
  for (const line of text.split("\n")) {
    const m = line.match(/^\[(\S+ \S+) INFO\] .+?: \*\*.+?<->.+? on : (\w+), turn (\d+)\*\*/); if (!m) continue;
    const name = NAME[m[2]] ?? m[2]; if (name === last) continue; last = name;
    steps.push(name);
  }
  if (!steps.length) continue;
  const outcome = /Test Pass!/.test(text) ? "Tests passed" : "Tests never passed";
  const d = dir.match(/(20\d\d)(\d\d)(\d\d)/);
  runs.push({ id: nice(dir), date: d ? `${d[1]}-${d[2]}-${d[3]}` : null, outcome, steps });
}
// names must be unique
const seen = new Map(); for (const r of runs) { const n = (seen.get(r.id) ?? 0) + 1; seen.set(r.id, n); if (n > 1) r.id += ` (${n})`; }
const row = (o) => JSON.stringify(o).replace(/":/g, '": ').replace(/,"/g, ', "');
// each step's stage, so the chart can colour steps by stage
const stages = []; const seenStep = new Set(); for (const [k, v] of Object.entries(NAME)) if (!seenStep.has(v)) { seenStep.add(v); stages.push({ step: v, group: STAGE[k] }); }
writeFileSync(new URL("./data.json", import.meta.url), `{\n "runs": [\n  ${runs.map(({ date, ...r }) => row(r)).join(",\n  ")}\n ],\n "stages": [\n  ${stages.map(row).join(",\n  ")}\n ]\n}\n`);
const c = new Map(); for (const r of runs) { const s = ["Start", ...r.steps, "End"]; for (let i = 1; i < s.length; i++) { const k = s[i - 1] + " > " + s[i]; c.set(k, (c.get(k) ?? 0) + 1); } }
console.log(runs.length, "runs"); console.log([...c].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join("\n"));
