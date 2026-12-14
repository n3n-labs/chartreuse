# Directory listings: what to submit, in order

Prepared on 2026-12-02; nothing here is submitted yet. Do them after the public repo is pushed and `chartreuse` is on npm
(the npm name was free on 2026-12-02). Every file named below is already in the repo root unless noted.

Owner placeholders done 2026-12-07 (GTM): listing files now name `n3n-labs/chartreuse` and `io.github.n3n-labs/chartreuse`; glama.json keeps `neha-nupoor` as the maintainer (her GitHub login). The official MCP registry publishes from `.github/workflows/publish-mcp.yml` (GitHub OIDC; the device-flow login cannot publish to an org namespace). Still to fix: the GitHub owner `neha-nupoor` (package.json `repository`, `mcpName`; server.json;
.claude-plugin/*; glama.json) and the site address (`CHARTREUSE_URL` default in `cli/pro.mjs`, `CHARTREUSE_SITE` when
building). Bump the version in package.json, server.json (twice) and .claude-plugin/plugin.json together.

## 1. npm (first: the others point at it)

1. `npm login` (Neha: browser sign-in and 2FA).
2. `npm pack --dry-run`: the list should be `cli/`, `dist-node/`, `skill/`, README.md, LICENSE, package.json.
3. `npm publish --access public` (2FA code). Optional later: publish from GitHub Actions with trusted publishing for provenance.
4. Check: `npx -y chartreuse list` from an empty folder.

## 2. Official MCP registry (registry.modelcontextprotocol.io)

Files: `server.json` (schema 2025-12-11, validated) and `"mcpName": "io.github.n3n-labs/chartreuse"` in package.json,
which must be in the published npm version (the registry reads it to prove the package is ours).

1. `brew install mcp-publisher`.
2. `mcp-publisher login github`: Neha opens github.com/login/device, types the code, clicks Authorize.
3. `mcp-publisher publish` from the repo root.
4. Check: `curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.n3n-labs/chartreuse"`.

## 3. Glama (glama.ai/mcp/servers)

File: `glama.json` (maintainers). Glama indexes public MCP repos on GitHub by itself; it checks the licence, that the server starts, and repo health.

1. Neha signs in to glama.ai with GitHub.
2. If Chartreuse isn't listed after a few days: "Add Server" on glama.ai/mcp/servers, paste the repo URL.
3. On the server's page click "Claim" (works because glama.json names her). Claim again whenever glama.json changes.

## 4. Smithery (smithery.ai)

File: `smithery.yaml` (stdio, `npx -y chartreuse mcp`). Not confirmed: Smithery's docs could not be read on 2026-12-02, and
search snippets say local servers are now published as an MCPB bundle (`mcpb init`, `mcpb pack`, then
`smithery mcp publish ./server.mcpb -n <org>/chartreuse`). Read smithery.ai/docs first and use whichever is current.

1. Neha signs in to smithery.ai with GitHub.
2. Either "Publish server" → pick the GitHub repo (smithery.yaml route), or build the MCPB bundle and run the CLI publish above.

## 5. Context7 (context7.com)

File: `context7.json` (indexes `skill/` and the per-chart Markdown pages in `public/charts/`, with five rules).

1. Neha opens context7.com/add-library → GitHub tab → pastes the public repo URL → Submit.
2. Optional, to manage it: sign in, open context7.com/n3n-labs/chartreuse/admin, "Claim to manage", copy the given `url`
   and `public_key` into context7.json, push, then "Claim Library".

## 6. skills.sh

Files: `skill/chartreuse/SKILL.md`, and `skills.sh.json` (`paths: ["./skill"]`, because `skill/` is not one of the folders it scans by default).
No submission: a repo appears once people install it with telemetry on.

1. Check it installs: `npx skills add n3n-labs/chartreuse --list` (should show `chartreuse`).
2. Put that install line in the README, posts and the HN launch; installs rank it.

## 7. Claude: plugin marketplace and the Claude directory

Files: `.claude-plugin/plugin.json` (the skill and the MCP server `npx -y chartreuse mcp`) and `.claude-plugin/marketplace.json`.
`claude plugin validate --strict .` passes.

1. Works now (checked 2026-12-14 with Claude Code 2.1): `/plugin marketplace add n3n-labs/chartreuse`, then `/plugin install chartreuse@chartreuse`.
2. Claude directory (claude.ai/directory): Neha, signed in on a paid plan, opens claude.ai/directory/manage → submit plugin →
   repo URL. It is reviewed before it appears. The listing reads `icon`, `documentationUrl`, `supportUrl`, `privacyPolicyUrl` and
   `termsOfServiceUrl` from plugin.json if present: add them once the site has those pages (the FAQ can be the support URL).

## 8. shadcn registry directory (ui.shadcn.com/docs/directory)

Needs the site live over HTTPS with the registry at `https://<site>/r/<name>.json` (already built by `npm run registry`).
Not ready yet: the directory wants a `registry.json` (`$schema: https://ui.shadcn.com/schema/registry.json`, `name`, `homepage`,
`items`) at the registry root, and items listed there without inline `content`; ours is `/r/index.json` with content inside each item.
Generate `public/r/registry.json` in `scripts/registry.ts` before submitting.

1. Fork shadcn-ui/ui; add to `apps/v4/registry/directory.json`:
   `{ "name": "@chartreuse", "homepage": "https://<site>", "url": "https://<site>/r/{name}.json", "description": "Charts with motion and sound, by data type.", "logo": "<inline svg>" }`.
2. `pnpm validate:registries`, then open the PR (Neha clicks "Create pull request" on GitHub). Listed once merged.

## Also, once (training data)

- GitHub repo topics: charts, data-visualization, animated-charts, d3, mcp, mcp-server, agent-skills, claude-code, shadcn, video.
- Answer pages are in the site build: `/for/<data type>/`, `/guides/animated-charts-for-video/`, `/compare/`, plus `sitemap.xml`
  and `robots.txt`. Submit the sitemap in Google Search Console and Bing Webmaster Tools after the domain is live.
