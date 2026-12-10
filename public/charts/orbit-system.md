# Orbit system

> Use an orbit system to show items with two measures at once: distance from the centre is one value, the size of each planet is another, and speed can carry a third.

- Data type: Several measures per item (`relationships`)
- Free (MIT): install with `npx chartreuse add orbit-system`, or registry item `/r/orbit-system.json` (until the npm package is out, only the registry item works)
- Example: **TRAPPIST-1's seven Earth-sized worlds race round their star in years of 1.5 to 19 days** (The planets of TRAPPIST-1: distance from the star (au), size (Earth radii) and year length (days))
- How to read it: Each ring is a planet's orbit, its distance from the star to scale; dot size is the planet's size, and they move at their real relative speeds.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9 (best 16:9)

## Use it when
- a few items that share a centre, each with a distance and a size
- the order outward from the centre is the story
- motion can show a third measure, such as speed

## Avoid it when
- more than about 10 items
- the distances span many orders of magnitude (use a log scale or a zoom ladder)
- readers need exact comparisons of size

## Data it needs
A list of rows, one object per row (the example has 7): `planet`, `au`, `radius`, `days`, `insolation` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `planet` (category): the planet's letter, b to h
- `au` (number, unit "AU", format decimal): orbit's semi-major axis, astronomical units; sets the ring
- `radius` (number, unit "Earth radii", format decimal): planet radius, Earth radii; sets the dot
- `days` (number, unit "days", format decimal): orbital period, Earth days; sets the speed
- `insolation` (number, unit "× Earth", format decimal): starlight received, relative to Earth; sets the colour

## Interactions, motion, sound
- hover or tap a planet or its row to read its orbit, size, year and sunlight
- Pause orbits stops the motion
- Motion: The orbits ring out from the star, then the planets circle it at their true relative speeds: b's 1.5-day year takes four seconds, h's 18.8-day year almost fifty.
- Sound: A soft pop on hover, pitched by planet. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "orbit-system",
  "title": "TRAPPIST-1's seven Earth-sized worlds race round their star in years of 1.5 to 19 days",
  "subtitle": "The planets of TRAPPIST-1: distance from the star (au), size (Earth radii) and year length (days)",
  "data": "/charts/orbit-system.data.json"
}
```

## Source
Planetary Systems table (TRAPPIST-1, default parameter set), NASA Exoplanet Archive (NASA / Caltech-IPAC) (Public (NASA Exoplanet Archive data are free to use with acknowledgement)), retrieved 2026-12-01: https://exoplanetarchive.ipac.caltech.edu/

Note: Orbits are drawn as circles at their semi-major axis; planet sizes are exaggerated against the orbits. The starting positions are spread for legibility; they are not the planets' real positions today. The Earth's-sunlight ring is interpolated between planets d and e.

Live: /charts/orbit-system · Manifest: /charts/orbit-system.json · Tags: orbits, planets, solar system, exoplanets, radial, two values, space, astronomy
