# Site fonts

Self-hosted copies of Google Fonts files (latin and latin-ext subsets), declared in `index.html`. All are under the
SIL Open Font License 1.1, which allows redistribution: Inter (Rasmus Andersson), Hanken Grotesk (Alfredo Marco Pradil),
Geist and Geist Mono (Vercel), Shantell Sans (Shantell Martin, Arrow Type).

Each file name carries the font's Google Fonts version (inter-v21, ...). To update a font, download the new file under a new
name and change `index.html`: `/assets/*` is cached for a year as immutable (`public/_headers`), so a file must never change in place.

These are the Latin subsets, copied from `public/assets/fonts` for `chartreuse render`: a render inlines them when the
project has no Fontsource package for a family, so videos use the real fonts with no network (Google Fonts is often
blocked in sandboxes and CI).

The other ready-made themes' fonts are here too, under their Fontsource file names (Latin, normal style), so `newsprint`,
`mono` and `blueprint` render offline as well: Archivo, Playfair Display, IBM Plex Sans and Source Serif 4 (variable, every
weight), DM Mono 400/500, Space Mono 400/700 and IBM Plex Mono 400/500/600 (the weights the themes load). All SIL Open Font
License 1.1, taken from the Fontsource npm packages (5.3.x).
