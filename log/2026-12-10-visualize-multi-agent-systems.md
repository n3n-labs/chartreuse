---
title: Visualize multi-agent systems from your agents' logs
date: 2026-12-10
query: visualize multi-agent systems
summary: To visualize multi-agent systems, start from the log of who messaged whom and when. I did it with my own agents; two of five never reported back.
---
To visualize multi-agent systems, start from their log: one row per message, with who sent it, to whom and when. A [message network](/charts/message-network) replays that log, a [delegation tree](/charts/delegation-tree) shows who handed work to whom, and [activity lanes](/charts/activity-lanes) show who was busy when.

I needed this for my own work: one agent in charge, the others doing what it says, messages going back and forth. There wasn't a chart for it, so I made one.

The message network takes a log of messages, who sent what to whom and when, and replays it. Each message travels from sender to receiver, and the lines get thicker as more messages go along them. It doesn't actually care that the senders are agents. Any log of messages works, from services calling each other to a team's email.

For the example I used a published run of ChatDev, a system where seven agents with job titles like CEO and CTO build an app together. This one built a music player. When you replay it, one thing is obvious right away: the programmer was in 45 of the 53 messages, and the four managers were in 12 between them. I'm not sure what to conclude from that, but it was funny to see.

For the next two charts I wanted data I knew was real, so I used my own. While my agent was building those charts, it started five subagents to do research, and I logged every command they ran.

The [delegation tree](/charts/delegation-tree) shows who handed work to whom and what came back. Two of the five subagents never reported back. Their lines just stop. The [activity lanes](/charts/activity-lanes) show each agent's work over time. All five worked at once for about 30 seconds. They ran 27 commands, which took a third of a second in total, out of 167 seconds of agent time. So they spent almost all their time thinking, which I suppose is what you'd hope.

My first delegation tree was a set of big glowing cards full of text. It looked like a wall of text in different colours. I redrew it with small flat dots and names, and kept the glow only for things that move. That's become a rule for all the charts.

To try them on your own agents' log:

```
npx chartreuse@0.1.6 add message-network
```

The [multi-agent systems guide](/guides/visualize-multi-agent-systems/) lists every chart that takes this kind of log, and [agent swarms](/guides/visualize-agent-swarms/) covers parallel subagents. If it saves you time, [a star on GitHub](https://github.com/n3n-labs/chartreuse?utm_source=blog) helps other people find it.
