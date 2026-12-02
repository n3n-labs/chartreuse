// Bundle the MCP server (and what it imports: the SDK, zod, src/lib/search.ts) into one plain-JS file the npm package
// ships, because Node won't strip TypeScript inside node_modules. The package then needs no runtime dependencies.
//   dist-node/mcp.mjs   run by `npx chartreuse mcp`
import { build } from "esbuild";

await build({
  entryPoints: [new URL("../mcp/server.ts", import.meta.url).pathname],
  outfile: new URL("../dist-node/mcp.mjs", import.meta.url).pathname,
  bundle: true, platform: "node", format: "esm", target: "node18", legalComments: "none", logLevel: "warning",
  banner: { js: "// Chartreuse MCP server, bundled (MIT). Source: mcp/server.ts\nimport { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
console.log("build:node: dist-node/mcp.mjs");
