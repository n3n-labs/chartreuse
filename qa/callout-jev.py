#!/usr/bin/env python3
"""Jev checks every callout: renders each chart that has a callout (meta.annotations, docs/addons.md) at 1080x1920 and
1920x1080, then asks, per view, whether the note is tied to one data mark you can tell (beside it, an arrow's tip on it, or
a matching ring on it) and whether it stays clear of the chart's text and marks. One request per chart; yes/no "noul" answers (0-1, higher = yes). Merges into
qa/callout-jev.json (named charts without a callout are skipped); prints the charts under the bar and the cost. Exit 1 when any answer is under PASS.

  cd ~/Neha/Content && infisical run --env=dev --silent -- python3 ~/Neha/Devpod/chartreuse/qa/callout-jev.py [ids...] [--no-render]
--no-render reuses the PNGs in qa/shots/callouts/ (they are rendered when missing).
"""
import base64, io, json, os, subprocess, sys, tempfile, uuid, urllib.request, urllib.error, concurrent.futures as cf
from pathlib import Path

API, MODEL, USD_PER_TOKEN = "https://api.typesafe.ai/v1/systemone", "jev-latest", 0.042 / 1e6
QA = Path(__file__).resolve().parent; ROOT = QA.parent; OUT = QA / "shots" / "callouts"; REPORT = QA / "callout-jev.json"
PASS = 0.5
QS = {
    "tied": "In `{v}` there is one short handwritten note about one data mark. It is tied to its mark in one of three ways: written right beside it, joined to it by a hand-drawn arrow whose tip ends on it, or shown as a caption led by a small ring that matches a ring or outline drawn on the mark. Can you tell exactly which one mark (a dot, bar, line end, square or shape) the note is about?",
    "clear": "In `{v}`, does the handwritten note avoid covering the chart's own text, labels and data marks?",
}
VIEWS = {"portrait": "1080x1920", "landscape": "1920x1080"}

def charts_with_callouts():
    out = []
    for meta in sorted((ROOT / "src" / "charts").glob("*/*/meta.json")):
        m = json.loads(meta.read_text())
        if any(isinstance(a, dict) and a.get("type") == "callout" for a in m.get("annotations") or []): out.append(m["id"])
    return out

def project():
    """A project with every chart installed (symlinks into src/), for `chartreuse render`."""
    p = Path(tempfile.mkdtemp(prefix="cr-callout-")); cr = p / "chartreuse"; (cr / "charts").mkdir(parents=True)
    for d in (ROOT / "src" / "charts").glob("*/*"):
        if (d / "meta.json").exists(): (cr / "charts" / d.name).symlink_to(d)
    (cr / "lib").symlink_to(ROOT / "src" / "lib"); (cr / "themes").symlink_to(ROOT / "src" / "themes"); (cr / "chartreuse.css").symlink_to(ROOT / "src" / "theme.css")
    return p

def render(cid, proj):
    for v, size in VIEWS.items():
        f = OUT / f"{cid}-{v}.png"
        r = subprocess.run(["node", str(ROOT / "cli" / "chartreuse.mjs"), "render", cid, "--dir", str(proj), "--format", "png", "--size", size, "--out", str(f)],
                           capture_output=True, text=True, timeout=180, env={**os.environ, "CHARTREUSE_TELEMETRY": "0"})
        if r.returncode: print(f"  {cid} {v}: render failed: {(r.stderr or r.stdout).strip().splitlines()[-1:]}")

def jpeg(path):
    from PIL import Image
    im = Image.open(path).convert("RGB"); im.thumbnail((1568, 1568)); b = io.BytesIO(); im.save(b, "JPEG", quality=88); return b.getvalue()

def ask(state, questions, assets, tries=3):
    for n in range(tries):  # a dropped connection or a 5xx gets two more goes
        try: return _ask(state, questions, assets)
        except Exception as e:
            if n == tries - 1 or "HTTP 4" in str(e): raise
            import time; time.sleep(2 + n * 3)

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

def check(cid):
    state, assets, qs = {"chart": cid}, {}, {}
    for v in VIEWS:
        f = OUT / f"{cid}-{v}.png"
        if not f.exists(): continue
        ref = str(uuid.uuid4()); state[v] = ref
        assets[ref] = {"type": "image", "format": "jpg", "data_base64": base64.b64encode(jpeg(f)).decode()}
        for k, q in QS.items(): qs[f"{v}.{k}"] = {"type": "noul", "instructions": q.format(v=v)}
    if not qs: return cid, {}, 0
    try: answers, tokens = ask(state, qs, assets)
    except Exception as e: print(f"  {cid}: Jev failed: {str(e)[:120]}"); return cid, {}, 0
    return cid, answers, tokens

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    have = charts_with_callouts(); skipped = [i for i in args if i not in have]
    if skipped: print("no callout, skipped: " + " ".join(skipped))
    ids = [i for i in args if i in have] if args else have; OUT.mkdir(parents=True, exist_ok=True)
    if "--no-render" not in sys.argv or any(not (OUT / f"{i}-portrait.png").exists() for i in ids):
        proj = project(); print(f"rendering {len(ids)} charts…")
        with cf.ThreadPoolExecutor(4) as ex: list(ex.map(lambda i: render(i, proj), ids))
    results, tokens = {}, 0
    with cf.ThreadPoolExecutor(6) as ex:
        for cid, answers, t in ex.map(check, ids): results[cid] = answers; tokens += t
    # merge into the report: a run on a few charts keeps the others' scores, and charts that lost their callout drop out
    old = json.loads(REPORT.read_text()).get("charts", {}) if REPORT.exists() else {}
    merged = {c: a for c, a in {**old, **results}.items() if c in have}
    REPORT.write_text(json.dumps({"pass": PASS, "charts": dict(sorted(merged.items()))}, indent=1) + "\n")
    low = {c: {k: v for k, v in a.items() if v < PASS} for c, a in results.items()}; low = {c: a for c, a in low.items() if a}
    for c, a in sorted(low.items()): print(f"✗ {c}: " + ", ".join(f"{k} {v:.2f}" for k, v in a.items()))
    print(f"{len(results) - len(low)}/{len(results)} charts: every note is tied to its mark and clear · {tokens} input tokens · ${tokens * USD_PER_TOKEN:.4f}")
    sys.exit(1 if low else 0)

if __name__ == "__main__":
    main()
