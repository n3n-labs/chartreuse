# Site fonts

Self-hosted copies of Google Fonts files (latin and latin-ext subsets), declared in `index.html`. All are under the
SIL Open Font License 1.1, which allows redistribution: Inter (Rasmus Andersson), Hanken Grotesk (Alfredo Marco Pradil),
Geist and Geist Mono (Vercel), Shantell Sans (Shantell Martin, Arrow Type).

Each file name carries the font's Google Fonts version (inter-v21, ...). To update a font, download the new file under a new
name and change `index.html`: `/assets/*` is cached for a year as immutable (`public/_headers`), so a file must never change in place.
