---
title: Telemetry and privacy
description: What anonymous usage counts the CLI and MCP server send, what they never send, and how to turn them off.
---

The CLI and the MCP server send anonymous usage counts so we can see which charts people use and what breaks.

## What is sent

The command or tool, chart ids, format, size, tone, paper and pattern, success or an error class, duration, the Chartreuse version, OS family, Node major version, whether an agent ran it and which one (Claude Code, GitHub Copilot, OpenCode, Codex, Gemini CLI or Cursor), a `via` source tag (`skill`, `mcp`, `ai-sdk` or `langchain` when the agent skill, the MCP server, the `chartreuse/ai-sdk` tools or the `chartreuse/langchain` tools run it, otherwise `direct`), a `ref` tag when you set `CHARTREUSE_REF` (the docs recipes set it, e.g. `recipe-langgraph`, so we can tell which page helped), and a random id kept in `~/.config/chartreuse/id`.

## What is never sent

Your data, your `need` text, file paths, usernames, tokens or host names.

A notice prints on first run.

## Turning it off

Any of these turns it off:

```bash
export CHARTREUSE_TELEMETRY=0
export DO_NOT_TRACK=1
```

It's also off when `CI=true`.

## The website

chartreuse.dev uses PostHog without cookies. Details are on the [privacy page](/privacy).
