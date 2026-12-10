# Context-window budget

> Use a context-window budget to show what fills a model's context on each call or turn, part by part, against its limit, and where the context starts again. Takes any { limit?, parts?, turns: [{ turn, phase?, <part>: tokens, ... }], events?: [{ turn, kind }] }: an AI agent's calls split into system prompt, tools, history, tool results, code and reply, or any budget filled step by step (memory, disk, a cache).

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add context-budget`, or registry item `/r/context-budget.json` (until the npm package is out, only the registry item works)
- Example: **Two in five of the run's 148,000 tokens were the app's code, sent again with every call** (Tokens per GPT-4 call while ChatDev's agents built a music player app, 24 August 2023)
- How to read it: Each bar is one model call, split into the code it carried, its instructions, the chat so far and the reply, against GPT-4's 8,192-token window; a triangle marks a fresh chat.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: none passed; closest 16:9

## Use it when
- you have token counts (or any budget) per call or turn, split into parts
- the story is what eats the budget: code, tool output, history, the system prompt
- you want the limit, the peak and the resets (new chats, compactions, summaries) in one view
- between 5 and about 300 calls

## Avoid it when
- only the total per call matters (use a line or bars)
- the parts are not shares of one budget (use small multiples)
- calls overlap in time and duration matters (use a trace waterfall)

## Data it needs
One object (not a list of rows) with keys `run`, `limit`, `parts`, `turns`, `events`; its fields: `turns[].Code`, `turns[].Instructions`, `turns[].Chat so far`, `turns[].Reply` required; `turns[].turn`, `turns[].phase`, `turns[].step`, `limit`, `events[].turn`, `events[].kind` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `turns[].turn` (id): the call or turn number
- `turns[].phase` (category): the stage the call belongs to: shaded bands above the bars (optional)
- `turns[].step` (text): a finer name for the call, shown on hover (optional)
- `turns[].Code` (number, unit "tokens", format count): tokens of code carried in the prompt
- `turns[].Instructions` (number, unit "tokens", format count): tokens of system prompt and instructions
- `turns[].Chat so far` (number, unit "tokens", format count): tokens of earlier messages in the same chat
- `turns[].Reply` (number, unit "tokens", format count): tokens the model wrote back
- `limit` (number, unit "tokens", format count): the context window, in the same unit: a dashed line (optional)
- `events[].turn` (id): the call where the context starts again (optional)
- `events[].kind` (category): what happened: new chat, compaction, summary (optional)

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a call for its total, its share of the limit and every part
- the button replays the run
- Motion: The calls fill in from left to right, each bar rising part by part, while the headline share counts up as the leading part arrives. Reduced motion shows the finished bars.
- Sound: A soft tap at each fresh chat and a chime at the end; a pop on hover. Quiet between replays; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "context-budget",
  "title": "Two in five of the run's 148,000 tokens were the app's code, sent again with every call",
  "subtitle": "Tokens per GPT-4 call while ChatDev's agents built a music player app, 24 August 2023",
  "data": "/charts/context-budget.data.json"
}
```

## Source
ChatDev run log: a music player app (WareHouse), OpenBMB (Tsinghua University NLP group), ChatDev (Apache License 2.0), retrieved 2026-12-10: https://github.com/OpenBMB/ChatDev/tree/chatdev1.0/WareHouse/musicplayer_THUNLP_20230824113404

Note: Prompt and reply totals per call are ChatDev's own logged counts. The split of each prompt into code and instructions is by character share of the chat's opening prompt (lines inside its code blocks are code), scaled to the logged count; 'Chat so far' is a later call's prompt minus the chat's first. The same run as the message network.

Live: /charts/context-budget · Manifest: /charts/context-budget.json · Tags: context window, context engineering, tokens, token usage, token budget, LLM, prompt, prompt size, AI agents, multi-agent, multi-agent system, agent trace, compaction, memory, cost, stacked bars, budget, limit, animated
