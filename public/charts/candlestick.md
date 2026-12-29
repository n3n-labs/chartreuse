# Candlestick chart

> Use a candlestick chart to show where a price opened, closed and how far it swung in each day, week or month.

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse@0.1.6 add candlestick`, or registry item `/r/candlestick.json`
- Example: **In one week of April 2020, US oil fell to −$37 a barrel and came back** (WTI crude oil, US dollars a barrel, by week, 2020; candles are built from daily spot prices)
- How to read it: Each bar runs from a week's opening price to its close and the thin line spans its lowest to highest, all taken from daily prices.
- Labels: Classic
- Phone: Not recommended for mobile (On a phone marks are too small to see or tap (checked by eye)) · Video formats: 9:16 (best 9:16)

## Use it when
- prices with an open, a high, a low and a close for each period
- how far a price swung inside a period matters as much as where it ended
- readers know market charts, or you can explain one candle

## Avoid it when
- you have one value per period (use a line)
- readers only need the trend (use a line or an area)
- several prices compared at once (use index to 100)
- the audience has never read a candle and there is no room to explain it

## Data it needs
A list of rows, one object per row (the example has 52): `date`, `open`, `high`, `low`, `close` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `date` (date): the start of the period: a day, week, month or time
- `open` (number, unit "USD", format currency): the price at the start of the period
- `high` (number, unit "USD", format currency): the highest price in the period
- `low` (number, unit "USD", format currency): the lowest price in the period
- `close` (number, unit "USD", format currency): the price at the end of the period

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a candle for its open, close, high and low
- on a phone, Play walks the candles in 11 or 12 stretches
- Motion: Candles fill in left to right, each growing out of its open; then the longest wick runs out to its number.
- Sound: A rising chord as the candles fill in, and one reveal when the longest wick reaches its end; a soft pop on hover; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "candlestick",
  "title": "In one week of April 2020, US oil fell to −$37 a barrel and came back",
  "subtitle": "WTI crude oil, US dollars a barrel, by week, 2020; candles are built from daily spot prices",
  "data": "/charts/candlestick.data.json"
}
```

## Source
Crude oil prices: West Texas Intermediate, Cushing, Oklahoma (DCOILWTICO), US Energy Information Administration, via FRED (Public domain), retrieved 2026-12-15: https://fred.stlouisfed.org/series/DCOILWTICO

Note: The source has one price a day, so each candle is built from daily prices: the open is the last price of the week before, the close is the week's last price, and the high and low are the highest and lowest of those. Swings within a day are not shown. The low is the spot price, −$36.98 on 20 April 2020; the futures contract settled at −$37.63 that day.

Live: /charts/candlestick · Manifest: /charts/candlestick.json · Tags: candlestick, OHLC, stock chart, price, trading, finance, open high low close, oil, volatility
