---
title: llms.txt and machine-readable files
description: Every file an agent can read on chartreuse.dev without running JavaScript, and what each holds.
---

Everything on chartreuse.dev is also available as plain text or JSON, so agents that only read the web can use it.

## The catalogue

| URL | What it holds |
|---|---|
| [`/llms.txt`](https://chartreuse.dev/llms.txt) | What Chartreuse is, how to choose, how to install, and every chart with a one-line summary, grouped by data type |
| [`/llms-full.txt`](https://chartreuse.dev/llms-full.txt) | Every chart's full page in one file |
| [`/catalog.json`](https://chartreuse.dev/catalog.json) | Every chart as JSON: id, family, summary, use/avoid lists, fields, mobile fit, video formats |
| `/charts/<id>.md` | One chart's page as Markdown, e.g. [`/charts/dumbbell.md`](https://chartreuse.dev/charts/dumbbell.md) |
| `/charts/<id>.json` | One chart's manifest (`meta.json`) |
| `/charts/<id>.data.json` | One chart's real example data |
| `/r/index.json`, `/r/<id>.json` | The registry, in shadcn format |
| [`/schema/v1/meta.json`](https://chartreuse.dev/schema/v1/meta.json) | JSON Schema for `meta.json` |
| `/for/<type>/` | One answer page per data type, e.g. [`/for/time/`](https://chartreuse.dev/for/time/) |

Chart pages are also served as static HTML with the data as a table, so crawlers that don't run JavaScript see the numbers.

## These docs

| URL | What it holds |
|---|---|
| [`/docs/llms.txt`](/docs/llms.txt) | An index of these docs |
| [`/docs/llms-full.txt`](/docs/llms-full.txt) | All of these docs in one file |
| [`/docs/llms-small.txt`](/docs/llms-small.txt) | A shorter version, for small context windows |

Each docs page is also served as Markdown at the same address plus `.md` (for example [`/docs/start/quickstart.md`](/docs/start/quickstart.md)), and has a **Copy Markdown** button.
