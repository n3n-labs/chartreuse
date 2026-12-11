# Chartreuse design tokens

Every colour of every Chartreuse theme, read from the theme files, so an agent can use them without opening the site. As JSON: [/tokens.json](/tokens.json). In a page, each is a CSS variable: `--paper`, `--surface`, `--fg`, … and series `--c1`…`--c6` (fills) and `--c1-line`…`--c6-line` (lines), plus `--c7` and `--c7-line` in themes with a seventh. Theme files: `/themes/<name>.css`.

## Rules
- Series colours go in this fixed order (series 1 is the first group). Plan for six (every theme has six); past six, fold the rest into "Other" in `rest`. A theme may add a seventh (iroshizuku does): series 7 then takes it, and in a six-colour theme it repeats series 1.
- One accent per chart: the mark that carries the message gets a series colour, everything else `rest`.
- Fills use `series`; lines and small dots use `seriesLine` (the same hue, deep enough for 3:1 contrast).
- No black or dark borders on shapes. If a filled shape needs an edge, use its own colour a shade or two darker (Chartreuse does `color-mix(in oklab, <fill> 80%, black)`), never the background colour or black.
- Flat: no 3D, no gradients on static marks; glow only on moving things that need attention.
- Soft is the default tone; Bold is the stronger set. Dark and light come from the reader's system unless the page sets data-theme.

## iroshizuku (the default)
The default: graphite dark, warm paper light, Iroshizuku inks.

### iroshizuku · soft

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#5493e6` | `#6ca7f5` | `#5493e6` | `#5892df` |
| 2 | `#d27831` | `#e38d4f` | `#d27831` | `#d07c3d` |
| 3 | `#0eaa91` | `#16bfa4` | `#0eaa91` | `#23a28c` |
| 4 | `#9c7edd` | `#ad92ec` | `#9c7edd` | `#9d82db` |
| 5 | `#b98a07` | `#cb9d33` | `#b98a07` | `#b68a1c` |
| 6 | `#d56a8e` | `#e680a1` | `#d56a8e` | `#d67192` |
| 7 | `#576dc6` | `#6a80d4` | `#576dc6` | `#586cbf` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#1a1714` | `#f6f3ec` |
| surface | card background | `#211d19` | `#fbf9f4` |
| raise | raised card | `#2a2520` | `#fffdf8` |
| fg | text | `#ede6da` | `#1f1c18` |
| fg-2 | secondary text | `#cfc6b8` | `#4a443c` |
| muted | labels and axes | `#a39a8c` | `#6f675c` |
| grid | grid lines | `#2c2823` | `#e3ddd0` |
| line | rules and borders | `#39322b` | `#d8d0c0` |
| rest | muted marks (everything but the accent) | `#4d463d` | `#d6cebf` |
| hl | highlight band | `#29241f` | `#efe9dc` |
| brand | brand accent | `#b5d44a` | `#b5d44a` |
| fail | error | `#f08a86` | `#b32a28` |

### iroshizuku · bold

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#5493e6` | `#5892df` | `#5493e6` | `#5892df` |
| 2 | `#d27831` | `#d07c3d` | `#d27831` | `#d07c3d` |
| 3 | `#0eaa91` | `#23a28c` | `#0eaa91` | `#23a28c` |
| 4 | `#9c7edd` | `#9d82db` | `#9c7edd` | `#9d82db` |
| 5 | `#b98a07` | `#b68a1c` | `#b98a07` | `#b68a1c` |
| 6 | `#d56a8e` | `#d67192` | `#d56a8e` | `#d67192` |
| 7 | `#576dc6` | `#586cbf` | `#576dc6` | `#586cbf` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#1a1714` | `#f6f3ec` |
| surface | card background | `#211d19` | `#fbf9f4` |
| raise | raised card | `#2a2520` | `#fffdf8` |
| fg | text | `#ede6da` | `#1f1c18` |
| fg-2 | secondary text | `#cfc6b8` | `#4a443c` |
| muted | labels and axes | `#a39a8c` | `#6f675c` |
| grid | grid lines | `#2c2823` | `#e3ddd0` |
| line | rules and borders | `#39322b` | `#d8d0c0` |
| rest | muted marks (everything but the accent) | `#4d463d` | `#d6cebf` |
| hl | highlight band | `#29241f` | `#efe9dc` |
| brand | brand accent | `#b5d44a` | `#b5d44a` |
| fail | error | `#f08a86` | `#b32a28` |

## ink
Black and white: true ink on paper, greys in measured steps, patterns where grey runs out.

### ink · soft

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#d4d4d4` | `#343434` | `#f0f0f0` | `#161616` |
| 2 | `#848484` | `#797979` | `#a0a0a0` | `#585858` |
| 3 | `#545454` | `#acacac` | `#6f6f6f` | `#8a8a8a` |
| 4 | `#b9b9b9` | `#4a4a4a` | `#d5d5d5` | `#2a2a2a` |
| 5 | `#6c6c6c` | `#929292` | `#878787` | `#707070` |
| 6 | `#9e9e9e` | `#616161` | `#bababa` | `#404040` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#111111` | `#f2f2f2` |
| surface | card background | `#181818` | `#fafafa` |
| raise | raised card | `#1f1f1f` | `#fdfdfd` |
| fg | text | `#ededed` | `#161616` |
| fg-2 | secondary text | `#c4c4c4` | `#3d3d3d` |
| muted | labels and axes | `#9a9a9a` | `#636363` |
| grid | grid lines | `#242424` | `#e2e2e2` |
| line | rules and borders | `#2e2e2e` | `#d4d4d4` |
| rest | muted marks (everything but the accent) | `#454545` | `#cdcdcd` |
| hl | highlight band | `#222222` | `#eaeaea` |
| brand | brand accent | `#ededed` | `#161616` |
| fail | error | `#f5f5f5` | `#161616` |

### ink · bold

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#f0f0f0` | `#161616` | `#f0f0f0` | `#161616` |
| 2 | `#a0a0a0` | `#585858` | `#a0a0a0` | `#585858` |
| 3 | `#6f6f6f` | `#8a8a8a` | `#6f6f6f` | `#8a8a8a` |
| 4 | `#d5d5d5` | `#2a2a2a` | `#d5d5d5` | `#2a2a2a` |
| 5 | `#878787` | `#707070` | `#878787` | `#707070` |
| 6 | `#bababa` | `#404040` | `#bababa` | `#404040` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#111111` | `#f2f2f2` |
| surface | card background | `#181818` | `#fafafa` |
| raise | raised card | `#1f1f1f` | `#fdfdfd` |
| fg | text | `#ededed` | `#161616` |
| fg-2 | secondary text | `#c4c4c4` | `#3d3d3d` |
| muted | labels and axes | `#9a9a9a` | `#636363` |
| grid | grid lines | `#242424` | `#e2e2e2` |
| line | rules and borders | `#2e2e2e` | `#d4d4d4` |
| rest | muted marks (everything but the accent) | `#454545` | `#cdcdcd` |
| hl | highlight band | `#222222` | `#eaeaea` |
| brand | brand accent | `#ededed` | `#161616` |
| fail | error | `#f5f5f5` | `#161616` |

## newsprint
Warm newsprint, serif type, inky blue and oxide red.

### newsprint · soft

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#8db2ee` | `#87ace7` | `#517abc` | `#254c8a` |
| 2 | `#fb8e7c` | `#f48876` | `#c74d3c` | `#b23a2a` |
| 3 | `#60c2cd` | `#57b5bf` | `#5ed9e6` | `#0098a4` |
| 4 | `#8b9b57` | `#79884c` | `#7e903e` | `#465400` |
| 5 | `#c89fdb` | `#c199d4` | `#c595db` | `#9365a7` |
| 6 | `#beb36b` | `#b9ac65` | `#cec068` | `#8a7b1d` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#1a1710` | `#f8f3e9` |
| surface | card background | `#1f1c15` | `#fdf9ef` |
| raise | raised card | `#27231c` | `#fffcf7` |
| fg | text | `#ede9e1` | `#1e1b16` |
| fg-2 | secondary text | `#cdc8bf` | `#4c4941` |
| muted | labels and axes | `#a49e92` | `#6c675c` |
| grid | grid lines | `#29261e` | `#e3ded4` |
| line | rules and borders | `#322f27` | `#d6d1c8` |
| rest | muted marks (everything but the accent) | `#4c4941` | `#d3cfc5` |
| hl | highlight band | `#25221b` | `#eee9df` |
| brand | brand accent | `#5688c7` | `#1d4e89` |
| fail | error | `#ff7e77` | `#b33736` |

### newsprint · bold

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#517abc` | `#254c8a` | `#517abc` | `#254c8a` |
| 2 | `#c74d3c` | `#b23a2a` | `#c74d3c` | `#b23a2a` |
| 3 | `#5ed9e6` | `#0098a4` | `#5ed9e6` | `#0098a4` |
| 4 | `#7e903e` | `#465400` | `#7e903e` | `#465400` |
| 5 | `#c595db` | `#9365a7` | `#c595db` | `#9365a7` |
| 6 | `#cec068` | `#8a7b1d` | `#cec068` | `#8a7b1d` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#1a1710` | `#f8f3e9` |
| surface | card background | `#1f1c15` | `#fdf9ef` |
| raise | raised card | `#27231c` | `#fffcf7` |
| fg | text | `#ede9e1` | `#1e1b16` |
| fg-2 | secondary text | `#cdc8bf` | `#4c4941` |
| muted | labels and axes | `#a49e92` | `#6c675c` |
| grid | grid lines | `#29261e` | `#e3ded4` |
| line | rules and borders | `#322f27` | `#d6d1c8` |
| rest | muted marks (everything but the accent) | `#4c4941` | `#d3cfc5` |
| hl | highlight band | `#25221b` | `#eee9df` |
| brand | brand accent | `#5688c7` | `#1d4e89` |
| fail | error | `#ff7e77` | `#b33736` |

## mono
Pure greys, monospaced headings, one signal orange.

### mono · soft

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#fc8f6e` | `#f58968` | `#ff5a1f` | `#f04b00` |
| 2 | `#5dbeea` | `#63afd3` | `#1ca6d9` | `#0079a1` |
| 3 | `#d2ab59` | `#c7a660` | `#ebbd57` | `#936e00` |
| 4 | `#d599d8` | `#ce92d1` | `#c07bc4` | `#945198` |
| 5 | `#83c485` | `#77b779` | `#60ad64` | `#045e17` |
| 6 | `#a7ace2` | `#9da3ef` | `#b8beff` | `#424091` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#171717` | `#f3f3f3` |
| surface | card background | `#1c1c1c` | `#f9f9f9` |
| raise | raised card | `#232323` | `#fdfdfd` |
| fg | text | `#e9e9e9` | `#1c1c1c` |
| fg-2 | secondary text | `#c9c9c9` | `#494949` |
| muted | labels and axes | `#9e9e9e` | `#676767` |
| grid | grid lines | `#262626` | `#dedede` |
| line | rules and borders | `#2f2f2f` | `#d1d1d1` |
| rest | muted marks (everything but the accent) | `#494949` | `#cfcfcf` |
| hl | highlight band | `#222222` | `#e9e9e9` |
| brand | brand accent | `#ff5a1f` | `#c73d00` |
| fail | error | `#ff7e77` | `#b33736` |

### mono · bold

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#ff5a1f` | `#f04b00` | `#ff5a1f` | `#f04b00` |
| 2 | `#1ca6d9` | `#0079a1` | `#1ca6d9` | `#0079a1` |
| 3 | `#ebbd57` | `#936e00` | `#ebbd57` | `#936e00` |
| 4 | `#c07bc4` | `#945198` | `#c07bc4` | `#945198` |
| 5 | `#60ad64` | `#045e17` | `#60ad64` | `#045e17` |
| 6 | `#b8beff` | `#424091` | `#b8beff` | `#424091` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#171717` | `#f3f3f3` |
| surface | card background | `#1c1c1c` | `#f9f9f9` |
| raise | raised card | `#232323` | `#fdfdfd` |
| fg | text | `#e9e9e9` | `#1c1c1c` |
| fg-2 | secondary text | `#c9c9c9` | `#494949` |
| muted | labels and axes | `#9e9e9e` | `#676767` |
| grid | grid lines | `#262626` | `#dedede` |
| line | rules and borders | `#2f2f2f` | `#d1d1d1` |
| rest | muted marks (everything but the accent) | `#494949` | `#cfcfcf` |
| hl | highlight band | `#222222` | `#e9e9e9` |
| brand | brand accent | `#ff5a1f` | `#c73d00` |
| fail | error | `#ff7e77` | `#b33736` |

## neon
Deep violet night with electric magenta, cyan and lime.

### neon · soft

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#ea8cd0` | `#e386c9` | `#ff2bd6` | `#f415cc` |
| 2 | `#59ebe5` | `#31918d` | `#00e9e3` | `#00938f` |
| 3 | `#b3ba44` | `#a5ac4f` | `#eaf300` | `#888e00` |
| 4 | `#a2a8ff` | `#9aa0ff` | `#8688ff` | `#4a3cc2` |
| 5 | `#fd8d7b` | `#f68675` | `#fb5a46` | `#ba0d01` |
| 6 | `#59c2d9` | `#76afbd` | `#00aac6` | `#005766` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#0c0a18` | `#f3f2ff` |
| surface | card background | `#110f1d` | `#f9f8ff` |
| raise | raised card | `#181525` | `#fdfcff` |
| fg | text | `#e9e7f9` | `#1b1a26` |
| fg-2 | secondary text | `#c8c6dc` | `#484658` |
| muted | labels and axes | `#9693ae` | `#67647d` |
| grid | grid lines | `#1a1827` | `#dedcf2` |
| line | rules and borders | `#222030` | `#d1cfe5` |
| rest | muted marks (everything but the accent) | `#3b394b` | `#cecce2` |
| hl | highlight band | `#161423` | `#e9e7fd` |
| brand | brand accent | `#ff2bd6` | `#cb00a9` |
| fail | error | `#ff7e77` | `#b33736` |

### neon · bold

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#ff2bd6` | `#f415cc` | `#ff2bd6` | `#f415cc` |
| 2 | `#00e9e3` | `#00938f` | `#00e9e3` | `#00938f` |
| 3 | `#eaf300` | `#888e00` | `#eaf300` | `#888e00` |
| 4 | `#8688ff` | `#4a3cc2` | `#8688ff` | `#4a3cc2` |
| 5 | `#fb5a46` | `#ba0d01` | `#fb5a46` | `#ba0d01` |
| 6 | `#00aac6` | `#005766` | `#00aac6` | `#005766` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#0c0a18` | `#f3f2ff` |
| surface | card background | `#110f1d` | `#f9f8ff` |
| raise | raised card | `#181525` | `#fdfcff` |
| fg | text | `#e9e7f9` | `#1b1a26` |
| fg-2 | secondary text | `#c8c6dc` | `#484658` |
| muted | labels and axes | `#9693ae` | `#67647d` |
| grid | grid lines | `#1a1827` | `#dedcf2` |
| line | rules and borders | `#222030` | `#d1cfe5` |
| rest | muted marks (everything but the accent) | `#3b394b` | `#cecce2` |
| hl | highlight band | `#161423` | `#e9e7fd` |
| brand | brand accent | `#ff2bd6` | `#cb00a9` |
| fail | error | `#ff7e77` | `#b33736` |

## nebula
Indigo night HUD: violet, magenta and pink inks lit with a soft glow, gradient fills and gentle shadows.

### nebula · soft

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#b4a0ff` | `#ae99fb` | `#8b5cf6` | `#8b5cf6` |
| 2 | `#c267a7` | `#b55b9b` | `#ed05c1` | `#ed05c1` |
| 3 | `#ff939c` | `#f6838e` | `#ff5972` | `#f5375e` |
| 4 | `#3ac4e0` | `#56b3c9` | `#00d4f6` | `#0096af` |
| 5 | `#e3a341` | `#c7a475` | `#ffb334` | `#694500` |
| 6 | `#98e188` | `#4e943e` | `#2b9300` | `#309909` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#0d0a1d` | `#f2f2ff` |
| surface | card background | `#120f23` | `#f9f8ff` |
| raise | raised card | `#18162a` | `#fcfcff` |
| fg | text | `#e8e7fe` | `#1b192a` |
| fg-2 | secondary text | `#c7c5e2` | `#48465e` |
| muted | labels and axes | `#9593b6` | `#666384` |
| grid | grid lines | `#1a182d` | `#dddbf8` |
| line | rules and borders | `#232136` | `#d0ceeb` |
| rest | muted marks (everything but the accent) | `#3c3a51` | `#cdcce9` |
| hl | highlight band | `#171429` | `#e8e7ff` |
| brand | brand accent | `#8e5ffa` | `#7e4de6` |
| fail | error | `#ff7e77` | `#b33736` |

### nebula · bold

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#8b5cf6` | `#8b5cf6` | `#8b5cf6` | `#8b5cf6` |
| 2 | `#ed05c1` | `#ed05c1` | `#ed05c1` | `#ed05c1` |
| 3 | `#ff5972` | `#f5375e` | `#ff5972` | `#f5375e` |
| 4 | `#00d4f6` | `#0096af` | `#00d4f6` | `#0096af` |
| 5 | `#ffb334` | `#694500` | `#ffb334` | `#694500` |
| 6 | `#2b9300` | `#309909` | `#2b9300` | `#309909` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#0d0a1d` | `#f2f2ff` |
| surface | card background | `#120f23` | `#f9f8ff` |
| raise | raised card | `#18162a` | `#fcfcff` |
| fg | text | `#e8e7fe` | `#1b192a` |
| fg-2 | secondary text | `#c7c5e2` | `#48465e` |
| muted | labels and axes | `#9593b6` | `#666384` |
| grid | grid lines | `#1a182d` | `#dddbf8` |
| line | rules and borders | `#232136` | `#d0ceeb` |
| rest | muted marks (everything but the accent) | `#3c3a51` | `#cdcce9` |
| hl | highlight band | `#171429` | `#e8e7ff` |
| brand | brand accent | `#8e5ffa` | `#7e4de6` |
| fail | error | `#ff7e77` | `#b33736` |

## sorbet
Peach, lemon and mint on a warm cream, round and friendly.

### sorbet · soft

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#ffad93` | `#ef8c6d` | `#ff8a65` | `#d76642` |
| 2 | `#b7933e` | `#987c3f` | `#b08500` | `#7e5e00` |
| 3 | `#6bc79d` | `#5eba91` | `#4cbf8f` | `#12976a` |
| 4 | `#c79de6` | `#c197df` | `#b180d4` | `#8656a6` |
| 5 | `#51a9a8` | `#529393` | `#008c8c` | `#006566` |
| 6 | `#9dc9f7` | `#61b0fe` | `#95c9ff` | `#418ad1` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#1c1611` | `#fbf1ea` |
| surface | card background | `#211b16` | `#fff8f2` |
| raise | raised card | `#29221d` | `#fffcfa` |
| fg | text | `#efe8e2` | `#201b17` |
| fg-2 | secondary text | `#d0c7c0` | `#4f4742` |
| muted | labels and axes | `#a79c93` | `#70655d` |
| grid | grid lines | `#2b241f` | `#e6ddd6` |
| line | rules and borders | `#352e28` | `#d9d0c9` |
| rest | muted marks (everything but the accent) | `#4f4742` | `#d7cdc6` |
| hl | highlight band | `#27211b` | `#f1e8e0` |
| brand | brand accent | `#ff8a65` | `#b84a25` |
| fail | error | `#ff7e77` | `#b33736` |

### sorbet · bold

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#ff8a65` | `#d76642` | `#ff8a65` | `#d76642` |
| 2 | `#b08500` | `#7e5e00` | `#b08500` | `#7e5e00` |
| 3 | `#4cbf8f` | `#12976a` | `#4cbf8f` | `#12976a` |
| 4 | `#b180d4` | `#8656a6` | `#b180d4` | `#8656a6` |
| 5 | `#008c8c` | `#006566` | `#008c8c` | `#006566` |
| 6 | `#95c9ff` | `#418ad1` | `#95c9ff` | `#418ad1` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#1c1611` | `#fbf1ea` |
| surface | card background | `#211b16` | `#fff8f2` |
| raise | raised card | `#29221d` | `#fffcfa` |
| fg | text | `#efe8e2` | `#201b17` |
| fg-2 | secondary text | `#d0c7c0` | `#4f4742` |
| muted | labels and axes | `#a79c93` | `#70655d` |
| grid | grid lines | `#2b241f` | `#e6ddd6` |
| line | rules and borders | `#352e28` | `#d9d0c9` |
| rest | muted marks (everything but the accent) | `#4f4742` | `#d7cdc6` |
| hl | highlight band | `#27211b` | `#f1e8e0` |
| brand | brand accent | `#ff8a65` | `#b84a25` |
| fail | error | `#ff7e77` | `#b33736` |

## blueprint
Drafting-table blue paper, cyan lines, technical type.

### blueprint · soft

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#6bbbee` | `#5faee1` | `#5ec0fd` | `#268fca` |
| 2 | `#ed997b` | `#dc9880` | `#b95c3a` | `#842b02` |
| 3 | `#a3e5a4` | `#539155` | `#6dba70` | `#3b8841` |
| 4 | `#d599d8` | `#ce92d1` | `#c07bc4` | `#945198` |
| 5 | `#e1a262` | `#db9c5c` | `#feb263` | `#ae6700` |
| 6 | `#6abde3` | `#75adc9` | `#0086b1` | `#005572` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#091d30` | `#e5f2ff` |
| surface | card background | `#0f2236` | `#eff7ff` |
| raise | raised card | `#162a3e` | `#f5faff` |
| fg | text | `#daecff` | `#0e1d2c` |
| fg-2 | secondary text | `#b3cce6` | `#364b61` |
| muted | labels and axes | `#86a5c5` | `#4b6785` |
| grid | grid lines | `#192c40` | `#c6def9` |
| line | rules and borders | `#22364a` | `#b9d1eb` |
| rest | muted marks (everything but the accent) | `#3c5166` | `#b7cfe9` |
| hl | highlight band | `#15283c` | `#d4e9ff` |
| brand | brand accent | `#4fc3f7` | `#00739b` |
| fail | error | `#ff7e77` | `#b33736` |

### blueprint · bold

| Series | Dark | Light | Dark line | Light line |
|---|---|---|---|---|
| 1 | `#5ec0fd` | `#268fca` | `#5ec0fd` | `#268fca` |
| 2 | `#b95c3a` | `#842b02` | `#b95c3a` | `#842b02` |
| 3 | `#6dba70` | `#3b8841` | `#6dba70` | `#3b8841` |
| 4 | `#c07bc4` | `#945198` | `#c07bc4` | `#945198` |
| 5 | `#feb263` | `#ae6700` | `#feb263` | `#ae6700` |
| 6 | `#0086b1` | `#005572` | `#0086b1` | `#005572` |

| Token | Use | Dark | Light |
|---|---|---|---|
| paper | page background | `#091d30` | `#e5f2ff` |
| surface | card background | `#0f2236` | `#eff7ff` |
| raise | raised card | `#162a3e` | `#f5faff` |
| fg | text | `#daecff` | `#0e1d2c` |
| fg-2 | secondary text | `#b3cce6` | `#364b61` |
| muted | labels and axes | `#86a5c5` | `#4b6785` |
| grid | grid lines | `#192c40` | `#c6def9` |
| line | rules and borders | `#22364a` | `#b9d1eb` |
| rest | muted marks (everything but the accent) | `#3c5166` | `#b7cfe9` |
| hl | highlight band | `#15283c` | `#d4e9ff` |
| brand | brand accent | `#4fc3f7` | `#00739b` |
| fail | error | `#ff7e77` | `#b33736` |
