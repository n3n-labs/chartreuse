#!/usr/bin/env python3
"""Jev looks at every chart's phone screenshot and 9:16 export (qa/shots/mobile/<id>-phone.jpg, <id>-story.png from
qa/mobile-audit.mjs): one request per chart, a yes/no "noul" (0-1, higher = yes) per question. Merges the answers into
qa/mobile-audit.json under charts.<id>.jev and prints the lowest scores and the cost. docs/mobile.md.

  cd ~/Neha/Content && infisical run --env=dev --silent -- python3 ~/Neha/Devpod/chartreuse-wt/mobile/qa/mobile-jev.py [ids...] [--estimate]
"""
import base64, io, json, os, sys, time, uuid, urllib.request, urllib.error, concurrent.futures as cf
from pathlib import Path

API, MODEL, USD_PER_TOKEN = "https://api.typesafe.ai/v1/systemone", "jev-latest", 0.042 / 1e6
QA = Path(__file__).resolve().parent; SHOTS = QA / "shots" / "mobile"; AUDIT = QA / "mobile-audit.json"
QS = {
    "phone": {
        "readable": "`{v}` is a chart on a phone screen at actual size. Can every label and number in the chart be read without zooming in?",
        "overlap": "In `{v}`, are the chart's labels free of overlaps, with no text drawn on top of other text?",
        "cut": "In `{v}`, is every label fully visible at the top, bottom and left, with no words cut off there?",
        "noscroll": "Does the chart in `{v}` make sense as shown, without needing to scroll sideways to see the rest of it?",
    },
    "story": {
        "readable": "`{v}` is a vertical video frame. When it fills a phone screen, can every label and number in the chart be read?",
        "overlap": "In `{v}`, are the chart's labels free of overlaps and fully inside the frame?",
    },
}
FILES = {"phone": "{id}-phone.jpg", "story": "{id}-story.png"}
MAX_SIDE, MAX_RATIO, MAX_PIXELS = 1568, 3, 1_000_000

def fit(path):
    from PIL import Image
    im = Image.open(path).convert("RGB"); w, h = im.size
    if h > MAX_RATIO * w or w > MAX_RATIO * h:
        nw, nh = max(w, -(-h // MAX_RATIO)), max(h, -(-w // MAX_RATIO)); bg = Image.new("RGB", (nw, nh), im.getpixel((1, 1)))
        bg.paste(im, ((nw - w) // 2, (nh - h) // 2)); im = bg
    im.thumbnail((MAX_SIDE, MAX_SIDE)); w, h = im.size
    if w * h > MAX_PIXELS: k = (MAX_PIXELS / (w * h)) ** 0.5; im = im.resize((int(w * k), int(h * k)))
    buf = io.BytesIO(); im.save(buf, "JPEG", quality=80); return buf.getvalue()

def ask(state, questions, assets):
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
    for v, name in FILES.items():
        f = SHOTS / name.format(id=cid)
        if not f.exists(): continue
        ref = str(uuid.uuid4()); state[v] = ref
        assets[ref] = {"type": "image", "format": "jpg", "data_base64": base64.b64encode(fit(f)).decode()}
        for k, q in QS[v].items(): qs[f"{v}.{k}"] = {"type": "noul", "instructions": q.format(v=v)}
    if not qs: return cid, {}, 0
    err = ""
    for attempt in range(3):
        try: ans, tok = ask(state, qs, assets); return cid, ans, tok
        except Exception as e: err = str(e)[:200]; time.sleep(2 * (attempt + 1))
    return cid, {"_error": err}, 0

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]; est = "--estimate" in sys.argv
    audit = json.loads(AUDIT.read_text())
    ids = args or sorted(audit["charts"])
    run = ids[:1] if est else ids
    out, tokens = {}, 0
    with cf.ThreadPoolExecutor(8) as ex:
        for cid, ans, tok in ex.map(check, run): out[cid] = ans; tokens += tok
    usd = round(tokens * USD_PER_TOKEN, 5)
    if est: print(json.dumps({"tokens": tokens, "usd": usd, "projected_all": round(usd * len(ids), 4), "answers": out}, indent=1)); return
    for cid, ans in out.items():
        if cid in audit["charts"]: audit["charts"][cid]["jev"] = {k: round(v, 2) for k, v in ans.items()} if "_error" not in ans else ans
    audit["jev"] = {"tokens": tokens, "usd": usd, "charts": len(out)}
    AUDIT.write_text(json.dumps(audit, indent=1))
    low = sorted(((min((v for k, v in a.items() if k != "_error"), default=1), c) for c, a in out.items()))[:20]
    print(json.dumps({"charts": len(out), "tokens": tokens, "usd": usd, "failed": [c for c, a in out.items() if "_error" in a], "lowest": low}, indent=1))

if __name__ == "__main__": main()
