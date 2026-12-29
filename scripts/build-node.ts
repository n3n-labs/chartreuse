// Bundle the MCP server (and what it imports: the SDK, zod, src/lib/search.ts) into one plain-JS file the npm package
// ships, because Node won't strip TypeScript inside node_modules. The package then needs no runtime dependencies.
//   dist-node/mcp.mjs   run by `npx chartreuse@0.1.6 mcp`
import { build } from "esbuild";
import { copyFileSync } from "node:fs";

await build({
  entryPoints: [new URL("../mcp/server.ts", import.meta.url).pathname],
  outfile: new URL("../dist-node/mcp.mjs", import.meta.url).pathname,
  bundle: true, platform: "node", format: "esm", target: "node18", legalComments: "none", logLevel: "warning",
  banner: { js: "// Chartreuse MCP server, bundled (MIT). Source: mcp/server.ts\nimport { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
// dist-node/ai-sdk.mjs   `import { chartreuseTools } from "chartreuse/ai-sdk"`: the same tools for the Vercel AI SDK; `ai` stays the
// user's own (a peer dependency), everything else is bundled
await build({
  entryPoints: [new URL("../mcp/ai-sdk.ts", import.meta.url).pathname],
  outfile: new URL("../dist-node/ai-sdk.mjs", import.meta.url).pathname,
  bundle: true, platform: "node", format: "esm", target: "node18", legalComments: "none", logLevel: "warning", external: ["ai"],
  banner: { js: "// Chartreuse tools for the Vercel AI SDK, bundled (MIT). Source: mcp/ai-sdk.ts\nimport { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
copyFileSync(new URL("../mcp/ai-sdk.d.ts", import.meta.url), new URL("../dist-node/ai-sdk.d.ts", import.meta.url));
// dist-node/langchain.mjs   `import { chartreuseTools } from "chartreuse/langchain"`: the same tools as LangChain JS tools;
// @langchain/core stays the user's own (a peer dependency), everything else is bundled
await build({
  entryPoints: [new URL("../mcp/langchain.ts", import.meta.url).pathname],
  outfile: new URL("../dist-node/langchain.mjs", import.meta.url).pathname,
  bundle: true, platform: "node", format: "esm", target: "node18", legalComments: "none", logLevel: "warning", external: ["@langchain/core", "@langchain/core/*"],
  banner: { js: "// Chartreuse tools for LangChain JS, bundled (MIT). Source: mcp/langchain.ts\nimport { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
copyFileSync(new URL("../mcp/langchain.d.ts", import.meta.url), new URL("../dist-node/langchain.d.ts", import.meta.url));
console.log("build:node: dist-node/mcp.mjs, dist-node/ai-sdk.mjs, dist-node/langchain.mjs");
