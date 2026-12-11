// Call a Chartreuse MCP tool from the shell (for agents without MCP set up):
//   npm run -s call -- suggest_charts '{"need":"how each region changed between two years"}'
//   npm run -s call -- get_chart '{"id":"dumbbell"}'
import { spawn } from "node:child_process";
const [tool, json = "{}"] = process.argv.slice(2);
if (!tool) { console.error("usage: npm run -s call -- <tool> '<json args>'   tools: list_families, suggest_charts, profile_data, get_chart, get_example_data"); process.exit(1); }
const srv = spawn(process.execPath, ["--experimental-strip-types", "--no-warnings", new URL("./server.ts", import.meta.url).pathname], { stdio: ["pipe", "pipe", "inherit"] });
let buf = "";
srv.stdout.on("data", (d) => { buf += d; for (const line of buf.split("\n").slice(0, -1)) { const m = JSON.parse(line); if (m.id === 2) { console.log(m.result?.content?.[0]?.text ?? JSON.stringify(m)); srv.kill(); } } buf = buf.slice(buf.lastIndexOf("\n") + 1); });
const send = (o: object) => srv.stdin.write(JSON.stringify(o) + "\n");
send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "cli", version: "0" } } });
send({ jsonrpc: "2.0", method: "notifications/initialized" });
send({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: tool, arguments: JSON.parse(json) } });
