#!/usr/bin/env python3
"""Checks every callout (meta.annotations, docs/addons.md) in two parts, at 1080x1920 and 1920x1080:

1. Geometry, exact and at no charge: `chartreuse render --callout-report` measures what addons.ts placed, in page (CSS) px.
   A callout fails when its note covers any other text by more than 2 px, its arrow or ring runs over text for more than
   4 px, an arrow's tip ends more than 8 px from its mark's box, a label sits more than 24 px from its mark, a ring callout
   drew no ring or outline, or the callout wasn't drawn (rules: CALLOUT_RULES in cli/render.mjs).
2. Meaning, with Jev on full-resolution crops (label and arrow: the note with its mark; ring: the outlined mark and the
   caption, two crops per view, both views in one request). Three atomic claims in mismatch.py's style, each asked as "is
   this contradicted?": the note names its own mark (names), its numbers agree with the mark's value (numbers, reported
   only), and a reader takes it to be about that mark rather than one it sits on or beside (reads_as). Clear-of-text is
   geometry's, never Jev's. A P(contradicted) between 0.3 and 0.6 is asked twice more and the median kept. A claim fails when
   1 - P(contradicted) is under its JEV_PASS bar (calibrated, below).

One Jev request per chart. Merges into qa/callout-jev.json (named charts without a callout are skipped); prints the fails and
the cost. Exit 1 on any geometric fail or calibrated Jev fail.

  cd ~/Neha/Content && infisical run --env=dev --silent -- python3 ~/Neha/Devpod/chartreuse/qa/callout-jev.py [ids...] [--no-render]
  ... callout-jev.py --calibrate [--bad-dir DIR]   re-scores qa/callout-calibration.json (good and bad cases) and prints how the
                                                   threshold separates them; DIR holds the patched projects (overlap, far, noring)
--no-render reuses the PNGs and reports in qa/shots/callouts/ (they are rendered when missing). --geometry-only skips Jev.
"""
import base64, io, json, os, statistics, subprocess, sys, tempfile, time, uuid, urllib.request, urllib.error, concurrent.futures as cf
from pathlib import Path

API, MODEL, USD_PER_TOKEN = "https://api.typesafe.ai/v1/systemone", "jev-latest", 0.042 / 1e6
QA = Path(__file__).resolve().parent; ROOT = QA.parent; OUT = QA / "shots" / "callouts"; REPORT = QA / "callout-jev.json"
CALIBRATION = QA / "callout-calibration.json"
VIEWS = {"portrait": "1080x1920", "landscape": "1920x1080"}
# Calibrated 2026-12-05 on qa/callout-calibration.json (23 cases judged by eye, two runs; each case's "result" is the second):
# a claim passes at 1 - P(contradicted) >= its bar. names: meaning-good 0.63-0.96, a note naming another mark 0.03-0.08 (bar
# mid-gap). reads_as: meaning-good 0.58-0.96, meaning-bad 0.05-0.46 (Coal's label sitting in Gas's region 0.39-0.46), bar
# between. numbers is reported, never failed: a shipped note's absolute number beside a map's per-1,000 values scored
# 0.26-0.36 against 0.14-0.26 for a wrong number, too thin to gate on (the wrong-number case fails reads_as, 0.27-0.29).
# Both runs: 23/23 meaning verdicts and 23/23 geometry verdicts match the eye.
JEV_PASS = {"names": 0.35, "reads_as": 0.52, "numbers": None}
CALIBRATED = "2026-12-05"
UNSURE = (0.3, 0.6)   # a P(contradicted) in this band is asked twice more; the median of three is kept
PAD = 40              # crop margin round the note and its mark, page px
MAX_SIDE, MAX_RATIO, MAX_PIXELS, MIN_SIDE = 1568, 2.9, 1_000_000, 512   # what Jev accepts per image (small crops were refused)

STYLE_WORDS = {
    "label": "The note is written right beside its mark.",
    "arrow": "A hand-drawn arrow runs from the note to its mark.",
    "ring": "The mark is outlined or ringed in the first picture; the note is a caption under the chart, led by a small matching ring, in the second.",
}
CLAIMS = {
    "names": "The note is about `tied_mark`: any place, name, year or category the note names is `tied_mark`'s own label.",
    "numbers": "Every number in the note agrees with `tied_mark`'s value and with any number printed on or beside the marked data point in the pictures.",
    "reads_as": "A reader of the pictures takes the note to be about the marked data point, not about a different region, bar, dot, line or label it sits on or next to.",
}
QUESTION = "Is this statement contradicted by `note`, `tied_mark` or the pictures (the labels and numbers printed on or next to the marked data point)?"


def charts_with_callouts():
    out = {}
    for meta in sorted((ROOT / "src" / "charts").glob("*/*/meta.json")):
        m = json.loads(meta.read_text())
        if any(isinstance(a, dict) and a.get("type") == "callout" for a in m.get("annotations") or []): out[m["id"]] = m
    return out


def project():
    """A project with every chart installed (symlinks into src/), for `chartreuse render`."""
    p = Path(tempfile.mkdtemp(prefix="cr-callout-")); cr = p / "chartreuse"; (cr / "charts").mkdir(parents=True)
    for d in (ROOT / "src" / "charts").glob("*/*"):
        if (d / "meta.json").exists(): (cr / "charts" / d.name).symlink_to(d)
    (cr / "lib").symlink_to(ROOT / "src" / "lib"); (cr / "themes").symlink_to(ROOT / "src" / "themes"); (cr / "chartreuse.css").symlink_to(ROOT / "src" / "theme.css")
    return p


def render(name, cid, proj, flags=()):
    """Renders both views of one case; returns the views whose PNG and report exist."""
    for v, size in VIEWS.items():
        f, rep = OUT / f"{name}-{v}.png", OUT / f"{name}-{v}.json"
        r = subprocess.run(["node", str(ROOT / "cli" / "chartreuse.mjs"), "render", cid, "--dir", str(proj), "--format", "png", "--size", size,
                            "--out", str(f), "--callout-report", str(rep), *flags], capture_output=True, text=True, timeout=240, env={**os.environ, "CHARTREUSE_TELEMETRY": "0"})
        if r.returncode: print(f"  {name} {v}: render failed: {(r.stderr or r.stdout).strip().splitlines()[-1:]}")


def geometry(name):
    """{view: [callout rows]} and the list of fails, from the render reports."""
    out, fails = {}, []
    for v in VIEWS:
        p = OUT / f"{name}-{v}.json"
        if not p.exists(): fails.append(f"{v}: no report"); continue
        rep = json.loads(p.read_text()); rows = []
        for c in rep["callouts"]:
            rows.append({k: c[k] for k in ("style", "asked", "pass", "fails", "textOverlap", "overlapsText", "markOverlap", "tipToMark", "labelToMark", "ringsDrawn", "strokeOverText", "strokeCrosses")})
            fails += [f"{v} {c['style']}: {f}" for f in c["fails"]]
        if rep.get("missing") is not None or not rep["callouts"]: fails.append(f"{v}: callout not drawn (at {rep.get('missing')!r})")
        out[v] = rows
    return out, fails


def crops(name):
    """Full-resolution JPEG crops per view: [(key, bytes)] and the first report's callout (note text, mark label and value)."""
    from PIL import Image
    out, first = [], None
    for v in VIEWS:
        p, png = OUT / f"{name}-{v}.json", OUT / f"{name}-{v}.png"
        if not (p.exists() and png.exists()): continue
        rep = json.loads(p.read_text())
        if not rep["callouts"]: continue
        c = rep["callouts"][0]; first = first or c; k = rep["dpr"]; im = Image.open(png).convert("RGB")
        def cut(boxes, pad, key):
            x0 = min(b["x"] for b in boxes) - pad; y0 = min(b["y"] for b in boxes) - pad
            x1 = max(b["x"] + b["w"] for b in boxes) + pad; y1 = max(b["y"] + b["h"] for b in boxes) + pad
            X0, Y0, X1, Y1 = max(0, x0 * k), max(0, y0 * k), min(im.width, x1 * k), min(im.height, y1 * k)
            # Jev refuses a side over 1568 px, a ratio over 3:1 or over 1 MP ("Invalid image dimensions"): widen the short
            # side with more of the frame round it, then shrink
            w, h = X1 - X0, Y1 - Y0
            for lo, hi, size, full in ((0, 2, w, im.width), (1, 3, h, im.height)):  # and a short side under MIN_SIDE: more frame round it
                if size < MIN_SIDE: grow = (MIN_SIDE - size) / 2; c = [X0, Y0, X1, Y1]; c[lo], c[hi] = max(0, c[lo] - grow), min(full, c[hi] + grow); X0, Y0, X1, Y1 = c
            w, h = X1 - X0, Y1 - Y0
            if w > h * MAX_RATIO: grow = (w / MAX_RATIO - h) / 2; Y0, Y1 = max(0, Y0 - grow), min(im.height, Y1 + grow)
            elif h > w * MAX_RATIO: grow = (h / MAX_RATIO - w) / 2; X0, X1 = max(0, X0 - grow), min(im.width, X1 + grow)
            q = im.crop((int(X0), int(Y0), int(X1), int(Y1)))
            if q.width * q.height > MAX_PIXELS: f = (MAX_PIXELS / (q.width * q.height)) ** 0.5; q = q.resize((int(q.width * f), int(q.height * f)), Image.LANCZOS)
            if min(q.size) < MIN_SIDE: f = MIN_SIDE / min(q.size); q = q.resize((int(q.width * f), int(q.height * f)), Image.LANCZOS)
            q.thumbnail((MAX_SIDE, MAX_SIDE)); b = io.BytesIO(); q.save(b, "JPEG", quality=90); out.append((key, b.getvalue()))
        tip = [{"x": c["tip"][0], "y": c["tip"][1], "w": 0, "h": 0}] if c.get("tip") else []
        if c["style"] == "ring":
            cut([c["mark"], *c["rings"]], PAD, f"{v}_mark")
            cut([c["note"]], 28, f"{v}_caption")
        else: cut([c["note"], c["mark"], *tip], PAD, f"{v}_note_and_mark")
    return out, first


def ask(state, questions, assets, tries=3):
    for n in range(tries):  # a dropped connection or a 5xx gets two more goes
        try: return _ask(state, questions, assets)
        except Exception as e:
            if n == tries - 1 or "HTTP 4" in str(e): raise
            time.sleep(2 + n * 3)


def _ask(state, questions, assets):
    key = os.environ.get("TYPESAFE_API_KEY") or os.environ["JEV_API_KEY"]
    body = {"model": MODEL, "state": state, "questions": questions, "assets": assets}
    req = urllib.request.Request(API, data=json.dumps(body).encode(), method="POST",
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json", "TypeSafe-Danger-Zone-Images": "true"})
    try:
        with urllib.request.urlopen(req, timeout=180) as r: res = json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"Jev HTTP {e.code}: {e.read().decode(errors='replace')[:300]}") from None
    return {q: a["noul"] for q, a in res["answers"].items()}, res.get("usage", {}).get("input_tokens", 0)


def meaning(name, title):
    """{claim: 1 - median P(contradicted)}, {claim: [raw P]}, input tokens. Empty when there is nothing to crop or Jev fails."""
    pics, c = crops(name)
    if not pics: return {}, {}, 0
    state, assets = {"chart_title": title, "note": c["text"], "tied_mark": {"label": c["label"], "value": c["value"]}, "how_tied": STYLE_WORDS[c["style"]]}, {}
    for key, data in pics:
        ref = str(uuid.uuid4()); state[key] = ref
        assets[ref] = {"type": "image", "format": "jpg", "data_base64": base64.b64encode(data).decode()}
    qs = {k: {"type": "noul", "instructions": {"statement": s, "question": QUESTION}} for k, s in CLAIMS.items()}
    runs, tokens = {k: [] for k in qs}, 0
    try:
        a, t = ask(state, qs, assets); tokens += t
        for k, p in a.items(): runs[k].append(round(p, 3))
        unsure = {k: q for k, q in qs.items() if UNSURE[0] <= runs[k][0] <= UNSURE[1]}
        for _ in range(2 if unsure else 0):
            a, t = ask(state, unsure, assets); tokens += t
            for k, p in a.items(): runs[k].append(round(p, 3))
    except Exception as e:
        print(f"  {name}: Jev failed: {str(e)[:120]}"); return {}, runs, tokens
    return {k: round(1 - statistics.median(v), 3) for k, v in runs.items() if v}, runs, tokens


def check(name, title, use_jev=True):
    geo, gfails = geometry(name)
    scores, runs, tokens = meaning(name, title) if use_jev else ({}, {}, 0)
    jfails = [f"jev {k} {v:.2f}" for k, v in scores.items() if JEV_PASS.get(k) is not None and v < JEV_PASS[k]]
    return {"pass": not gfails and not jfails, "fails": gfails + jfails, "geometry": geo, "jev": scores, "jev_runs": runs}, tokens


def calibrate(bad_dir, use_jev):
    """Re-scores the labelled set: geometry against each case's geometry label, Jev against its meaning label, and prints
    the lowest claim score per case and the range of thresholds that would separate meaning-good from meaning-bad."""
    cal = json.loads(CALIBRATION.read_text()); main = project(); OUT.mkdir(parents=True, exist_ok=True)
    def one(case):
        proj = main if case.get("project", "main") == "main" else Path(bad_dir) / case["project"]
        if "--no-render" not in sys.argv or not (OUT / f"cal-{case['name']}-portrait.json").exists(): render(f"cal-{case['name']}", case["id"], proj, case.get("flags", []))
        meta = json.loads(next((ROOT / "src" / "charts").glob(f"*/{case['id']}/meta.json")).read_text())
        return case, *check(f"cal-{case['name']}", meta["title"], use_jev)
    tokens, rows = 0, []
    with cf.ThreadPoolExecutor(4) as ex:
        for case, res, t in ex.map(one, cal["cases"]): tokens += t; rows.append((case, res))
    print(f"{'case':34} {'geo':4} {'got':4} {'mean':4} " + " ".join(f"{k[:7]:>7}" for k in CLAIMS) + "    min")
    geo_right = 0
    for case, res in rows:
        gf = [f for f in res["fails"] if not f.startswith("jev")]; got = "bad" if gf else "good"; geo_right += got == case["geometry"]
        j = res["jev"]; low = min(j.values()) if j else float("nan")
        print(f"{case['name']:34} {case['geometry']:4} {got:4} {case['meaning']:4} " + " ".join(f"{j.get(k, float('nan')):7.2f}" for k in CLAIMS) + f"  {low:5.2f}" + ("" if got == case["geometry"] else "  geometry WRONG: " + "; ".join(gf)[:80]))
        case["result"] = {"geometry_fails": gf, "jev": j, "jev_runs": res["jev_runs"]}
    print(f"geometry: {geo_right}/{len(rows)} match the eye")
    for k in CLAIMS:
        good = [r["jev"][k] for c, r in rows if c["meaning"] == "good" and k in r["jev"]]; bad = [r["jev"][k] for c, r in rows if c["meaning"] == "bad" and k in r["jev"]]
        if good and bad: print(f"  {k:9} meaning-good {min(good):.2f}..{max(good):.2f} · meaning-bad {min(bad):.2f}..{max(bad):.2f} · bar {JEV_PASS[k]}")
    verdicts = [(c["meaning"], any(f.startswith("jev") for f in r["fails"])) for c, r in rows if r["jev"]]
    right = sum((m == "bad") == flagged for m, flagged in verdicts)
    print(f"jev: {right}/{len(verdicts)} meaning verdicts match the eye ({sum(m == 'good' and f for m, f in verdicts)} good flagged, {sum(m == 'bad' and not f for m, f in verdicts)} bad missed)")
    print(f"{tokens} input tokens · ${tokens * USD_PER_TOKEN:.4f}")
    CALIBRATION.write_text(json.dumps(cal, indent=1, ensure_ascii=False) + "\n")


def main():
    use_jev = "--geometry-only" not in sys.argv
    if "--calibrate" in sys.argv:
        bad = sys.argv[sys.argv.index("--bad-dir") + 1] if "--bad-dir" in sys.argv else str(QA / "shots" / "callout-bad")
        return calibrate(bad, use_jev)
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    have = charts_with_callouts(); skipped = [i for i in args if i not in have]
    if skipped: print("no callout, skipped: " + " ".join(skipped))
    ids = [i for i in args if i in have] if args else list(have); OUT.mkdir(parents=True, exist_ok=True)
    todo = [i for i in ids if "--no-render" not in sys.argv or any(not (OUT / f"{i}-{v}.json").exists() for v in VIEWS)]
    if todo:
        proj = project(); print(f"rendering {len(todo)} charts…")
        with cf.ThreadPoolExecutor(4) as ex: list(ex.map(lambda i: render(i, i, proj), todo))
    results, tokens = {}, 0
    with cf.ThreadPoolExecutor(6) as ex:
        for cid, (res, t) in zip(ids, ex.map(lambda i: check(i, have[i]["title"], use_jev), ids)): results[cid] = res; tokens += t
    # merge into the report: a run on a few charts keeps the others' results, and charts that lost their callout drop out
    old = json.loads(REPORT.read_text()).get("charts", {}) if REPORT.exists() else {}
    merged = {c: a for c, a in {**old, **results}.items() if c in have and isinstance(a, dict) and "geometry" in a}
    rules = next((json.loads((OUT / f"{i}-portrait.json").read_text())["rules"] for i in ids if (OUT / f"{i}-portrait.json").exists()), None)
    REPORT.write_text(json.dumps({"geometry_rules_px": rules, "jev_pass": JEV_PASS, "calibrated": CALIBRATED, "charts": dict(sorted(merged.items()))}, indent=1, ensure_ascii=False) + "\n")
    bad = {c: r for c, r in results.items() if not r["pass"]}
    for c, r in sorted(bad.items()): print(f"✗ {c}: " + "; ".join(r["fails"]))
    print(f"{len(results) - len(bad)}/{len(results)} charts: every callout placed cleanly and names its mark · {tokens} input tokens · ${tokens * USD_PER_TOKEN:.4f}")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
