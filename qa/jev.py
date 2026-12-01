#!/usr/bin/env python3
"""Jev checks every chart's screenshots (qa/shots/<id>-{dark,light,phone}.jpg): one request per chart, yes/no "noul"
answers per question per view. Writes qa/jev-report.json; prints flagged charts and the cost.

  cd ~/Neha/Content && infisical run --env=dev --silent -- python3 ~/Neha/Devpod/chartreuse/qa/jev.py [ids...] [--estimate]
--estimate checks the first chart only and prints the projected cost of all charts.
"""
import base64, json, os, sys, urllib.request, urllib.error, uuid, concurrent.futures as cf
from pathlib import Path

API, MODEL, USD_PER_TOKEN = "https://api.typesafe.ai/v1/systemone", "jev-latest", 0.042 / 1e6
QA = Path(__file__).resolve().parent; SHOTS = QA / "shots"
QS = {
    "drawn": "Does `{v}` show a complete chart or diagram, with no large blank area where the chart should be?",
    "labels": "In `{v}`, are all the text labels readable, with no labels overlapping each other?",
    "edges": "In `{v}`, is everything inside the frame, with no text or marks cut off at the edges?",
    "contrast": "In `{v}`, is all the text clearly readable against its background?",
}
VIEWS = ["dark", "light", "phone"]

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
    for v in VIEWS:
        f = SHOTS / f"{cid}-{v}.jpg"
        if not f.exists(): continue
        ref = str(uuid.uuid4()); state[v] = ref
        assets[ref] = {"type": "image", "format": "jpg", "data_base64": base64.b64encode(f.read_bytes()).decode()}
        for k, q in QS.items(): qs[f"{v}.{k}"] = {"type": "noul", "instructions": q.format(v=v)}
    if not qs: return cid, {}, 0
    ans, tok = ask(state, qs, assets)
    return cid, ans, tok

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]; est = "--estimate" in sys.argv
    ids = args or sorted({p.name.rsplit("-", 1)[0] for p in SHOTS.glob("*-dark.jpg")})
    if est: ids_run = ids[:1]
    else: ids_run = ids
    out, tokens = {}, 0
    with cf.ThreadPoolExecutor(8) as ex:
        for cid, ans, tok in ex.map(check, ids_run):
            out[cid] = ans; tokens += tok
    if est:
        print(json.dumps({"checked": ids_run, "tokens": tokens, "usd": round(tokens * USD_PER_TOKEN, 5),
                          "projected_all": {"charts": len(ids), "usd": round(tokens * USD_PER_TOKEN * len(ids), 4)}, "answers": out}, indent=1)); return
    flagged = {c: {q: round(p, 2) for q, p in a.items() if p < 0.5} for c, a in out.items()}
    flagged = {c: f for c, f in flagged.items() if f}
    (QA / "jev-report.json").write_text(json.dumps({"tokens": tokens, "usd": round(tokens * USD_PER_TOKEN, 4), "flagged": flagged, "answers": out}, indent=1))
    print(json.dumps({"charts": len(out), "tokens": tokens, "usd": round(tokens * USD_PER_TOKEN, 4), "flagged": flagged}, indent=1))

if __name__ == "__main__": main()
