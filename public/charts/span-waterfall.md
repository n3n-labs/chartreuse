# Trace waterfall

> Use a trace waterfall to show how one run of an agent, request or build spent its time: every span on a time axis, indented under the span that started it, with failures marked. Takes a list of spans { id, parent, name, start, end } (OpenTelemetry's shape, agent and tokens optional).

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add span-waterfall`, or registry item `/r/span-waterfall.json` (until the npm package is out, only the registry item works)
- Example: **Half of a 37-minute agent run went to a test loop that hit the same error five times** (ChatDev's AI agents building a music player app, 24 August 2023: the run, its stages, each two-agent chat and the model calls and test runs inside)
- How to read it: Each bar is one span from its start to its end, indented under the span that started it; model calls are the solid pieces inside each chat, diamonds are test runs and crosses mark failures.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: none passed; closest 9:16

## Use it when
- you have a trace: spans with a start, an end and a parent (OpenTelemetry, Langfuse, LangSmith, Phoenix, a CI log)
- where the time went in one run matters: the slow stage, the loop, the retries
- spans nest, overlap or run in parallel
- up to a few hundred spans (past about 40 rows the deepest level draws inside its parent's row)

## Avoid it when
- the items do not nest (use time ranges)
- you are comparing many runs, not reading one (use a box plot of durations)
- only the totals per agent or tool matter (use bars or a treemap)
- spans have no times, only an order (use a message sequence)

## Data it needs
One object (not a list of rows) with keys `trace`, `spans`; its fields: `spans[].id`, `spans[].name`, `spans[].start` required; `spans[].parent`, `spans[].end`, `spans[].agent`, `spans[].kind`, `spans[].status`, `spans[].error`, `spans[].note`, `spans[].inputTokens`, `spans[].outputTokens`, `trace` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `spans[].id` (id): the span's id, which children name as their parent
- `spans[].parent` (id): the id of the span that started this one; leave it out for the root
- `spans[].name` (text): what the span did, in words (a stage, a chat, a model call, a tool)
- `spans[].start` (date): when it started: an ISO date-time (read as UTC without a zone) or seconds from the start of the trace
- `spans[].end` (date): when it ended, in the same form; leave it out for an instant
- `spans[].agent` (category): the agent, service or person that ran it, shown on hover
- `spans[].kind` (category): what kind of span it is (agent, llm, tool or any word), shown on hover; spans too short to draw as a bar become diamonds
- `spans[].status` (category): error marks a failure (a red piece and a cross); anything else is fine
- `spans[].error` (text): the error message, shown on hover
- `spans[].note` (text): a note shown on hover
- `spans[].inputTokens` (number, unit "tokens", format count): tokens sent to the model in a call
- `spans[].outputTokens` (number, unit "tokens", format count): tokens the model wrote back
- `trace` (text): the trace's name

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a row for its length, when it started, its agent, tokens and failures
- Play steps through the run's stages
- Motion: A playhead sweeps the run from start to end once; each span grows behind it and every failure lands with a cross as the playhead passes. Reduced motion shows the finished trace.
- Sound: A soft entrance, a low knock as each failure lands and a pop on hover. Quiet between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "span-waterfall",
  "title": "Half of a 37-minute agent run went to a test loop that hit the same error five times",
  "subtitle": "ChatDev's AI agents building a music player app, 24 August 2023: the run, its stages, each two-agent chat and the model calls and test runs inside",
  "data": "/charts/span-waterfall.data.json"
}
```

## Source
ChatDev run log: a music player app (WareHouse), OpenBMB (Tsinghua University NLP group), ChatDev (Apache License 2.0), retrieved 2026-12-10: https://github.com/OpenBMB/ChatDev/tree/chatdev1.0/WareHouse/musicplayer_THUNLP_20230824113404

Note: One run of ChatDev 1.0 with GPT-3.5, as its authors published it; the same run the message network and message sequence charts draw. A model call runs from the previous event in its chat to the logged reply. Each test run ran the generated app and failed with "module 'os' has no attribute 'setsid'" (a Unix-only call on Windows). Two calls in the last chat timed out and were retried.

Live: /charts/span-waterfall · Manifest: /charts/span-waterfall.json · Tags: trace, waterfall, spans, agent trace, AI agents, multi-agent, subagents, LLM, observability, OpenTelemetry, latency, timeline, profiling, animated
