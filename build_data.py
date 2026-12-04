#!/usr/bin/env python3
"""Bundle every Weekly Exam/Set-*/{MCQ,Written}/W-XX_*.json into data.js (window.QDATA).

Run:  python3 build_data.py
Writes:
  data.js                  legacy single-file site (index.html, no server needed)
  content/qdata.json       same data for the FastAPI backend (baked into the api image)
  content/media/{w1,w2,final}/   question figures, served by nginx at /media/
"""
import shutil
import glob
import json
import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))
out = {}  # out[set][type][week] = {en:[...], bn:[...]}


def slim(q):
    r = {"n": q["number"], "q": q["question"]}
    if q.get("options"):
        r["o"] = [o["text"] for o in q["options"]]
    if q.get("correct_answer"):
        r["a"] = q["correct_answer"]
    if q.get("solution"):
        r["s"] = q["solution"]
    if q.get("images"):
        r["im"] = q["images"]
    return r


for path in sorted(glob.glob(os.path.join(ROOT, "Weekly Exam", "Set-*", "*", "W-*.json"))):
    with open(path, encoding="utf-8") as f:
        d = json.load(f)
    m = re.search(r"W-(\d+)_(MCQ|Written)_Set-(\d+)", os.path.basename(path))
    week, typ, st = m.group(1), m.group(2), m.group(3)
    out.setdefault(st, {}).setdefault(typ, {})[week] = {
        lang: [slim(q) for q in d["questions"][lang]] for lang in ("en", "bn")
    }
    out[st].setdefault("_course", d.get("course", ""))

# ---- Paper-Subject-Final -> sets "F1"/"F2"; each exam keeps its own subject ----
FSUBJ = {"Physics": "physics", "Chemistry": "chemistry", "HigherMath": "math", "Biology": "biology"}
TAG = {"3268": "Medical", "3285": "Engineering"}
ROMAN = {"1": "I", "2": "II"}


def exam_label(d):
    t, cid = d["exam"], str(d.get("course_id", ""))
    kind = "Subject Final" if "Subject Final" in t else "Paper Final"
    part = ""
    for w in ("Botany", "Zoology"):
        if w in t:
            part = " " + w
    m = re.search(r"-\s*(II|I)\s*$", t.strip())
    if m:
        part = " " + m.group(1)
    tag = " · " + TAG[cid] if cid in TAG else ""
    return f"{kind}{part}{tag}"


for path in sorted(glob.glob(os.path.join(ROOT, "Paper-Subject-Final", "*", "*", "*.json"))):
    with open(path, encoding="utf-8") as f:
        d = json.load(f)
    key = "FA" if d["set"] == "attempted" else "F" + str(d["set"])
    typ = d["type"]
    label = exam_label(d)
    node = out.setdefault(key, {"_course": "Paper & Subject Final" + (" · attempted paper" if key == "FA" else ""), "_subj": {}})
    wk = f"{label}"
    # same label for two subjects (e.g. 'Subject Final') -> prefix subject
    wk = f"{d['subject'].replace('HigherMath', 'Higher Math')} · {label}"
    node["_subj"][wk] = FSUBJ[d["subject"]]
    node.setdefault(typ, {})[wk] = {lang: [slim(q) for q in d["questions"][lang]] for lang in ("en", "bn")}

# ---- new Bangla solutions (content/solutions/bn/<subject>.json, see docs/SOLUTIONS_GUIDE.md) -> field "x" ----
SOLDIR = os.path.join(ROOT, "content", "solutions", "bn")
for path in sorted(glob.glob(os.path.join(SOLDIR, "*.json"))):
    with open(path, encoding="utf-8") as f:
        sols = json.load(f)
    merged = 0
    for key, e in sols.items():
        st, typ, exam, n = key.split("|")
        exam_node = out.get(st, {}).get(typ, {}).get(exam)
        idx = next((i for i, q in enumerate(exam_node["en"]) if q["n"] == int(n)), None) if exam_node else None
        if idx is None:
            print("  solution for unknown question skipped:", key)
            continue
        exam_node["bn"][idx]["x"] = e["s"]
        merged += 1
    print(f"solutions merged from {os.path.basename(path)}: {merged}/{len(sols)}")

with open(os.path.join(ROOT, "data.js"), "w", encoding="utf-8") as f:
    f.write("window.QDATA=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
print("data.js written:", round(os.path.getsize(os.path.join(ROOT, "data.js")) / 1e6, 2), "MB")

# ---- deployable content: JSON for the API + figures for nginx ----
CONTENT = os.path.join(ROOT, "content")
os.makedirs(CONTENT, exist_ok=True)
with open(os.path.join(CONTENT, "qdata.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
print("content/qdata.json written:", round(os.path.getsize(os.path.join(CONTENT, "qdata.json")) / 1e6, 2), "MB")

MEDIA = os.path.join(CONTENT, "media")
shutil.rmtree(MEDIA, ignore_errors=True)
for src, dst in (("Weekly Exam/Set-1/images", "w1"), ("Weekly Exam/Set-2/images", "w2"), ("Paper-Subject-Final/images", "final")):
    shutil.copytree(os.path.join(ROOT, src), os.path.join(MEDIA, dst))
print("content/media copied:", sum(len(fs) for _, _, fs in os.walk(MEDIA)), "files")
