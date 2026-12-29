# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Report it privately from this repository's **Security** tab: **Report a vulnerability** (GitHub private vulnerability reporting). Only the maintainers see it.

Include what you found, how to reproduce it, and the version (from `npm ls chartreuse`, or the commit). You will get a reply within 7 days, and a fix or a plan within 30 days for a confirmed issue. We credit reporters in the release notes unless you ask us not to.

## Supported versions

Security fixes go into the latest release on npm. Charts are copied into your project as source, so after a fix, run `npx chartreuse@0.1.6 add <id>` again to update a chart you installed.

## Scope

In scope: the CLI (`cli/`), the MCP server (`mcp/`), the registry items and the chart code they install, and the video renderer. The PostHog key in `.env.production` is a public, write-only project key by design and is not a finding.
