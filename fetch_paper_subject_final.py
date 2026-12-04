#!/usr/bin/env python3
"""Download Paper Final / Subject Final exams (Physics, Chemistry, Higher Math,
Biology) from online.udvash-unmesh.com/Routine/PastExams into
Paper-Subject-Final/Set-N/{MCQ,Written}/<exam>_<type>_Set-N.json (+ images/).

Credentials are read from credentials.txt (line 2 = reg no, 'password:' line).
Run:  .venv/bin/python fetch_paper_subject_final.py
"""
import json, os, re, sys, time
import requests
from bijoy import to_unicode
from bs4 import BeautifulSoup

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "Paper-Subject-Final")
B = "https://online.udvash-unmesh.com"
SUBJECTS = {"Biology": [70, 92, 93], "Physics": [71, 88, 89],
            "Chemistry": [72, 86, 87], "HigherMath": [73, 90, 91]}
# Varsity KA offline (3281) for everything; Medical offline (3268) only adds the
# Biology paper/subject finals that the Varsity course lacks.
COURSES = {"3281": None, "3268": {"Biology"}, "3285": {"HigherMath"}}

lines = [l.strip() for l in open(os.path.join(ROOT, "credentials.txt")) if l.strip()]
REG = lines[0]
PW = next(l.split(":", 1)[1].strip() for l in lines if l.lower().startswith("password"))

S = requests.Session()
S.headers["User-Agent"] = "Mozilla/5.0"


def get(url, **kw):
    for i in range(4):
        try:
            r = S.get(url, timeout=60, **kw)
            if r.status_code == 200:
                return r
        except requests.RequestException:
            pass
        time.sleep(2 * (i + 1))
    raise RuntimeError("GET failed " + url)


def login():
    h = get(B + "/Account/Login").text
    tok = re.search(r'name="__RequestVerificationToken"[^>]*value="([^"]+)"', h).group(1)
    r = S.post(B + "/Account/Login", data={"Identifier": REG, "Password": PW,
               "__RequestVerificationToken": tok, "returnUrl": ""}, allow_redirects=False)
    if r.status_code != 302 or "Login" in r.headers.get("location", ""):
        sys.exit("login failed")


def list_exams():
    found = {}
    for subj, ids in SUBJECTS.items():
        for sid in ids:
            for p in range(12):
                h = S.post(B + "/Routine/LoadExamRoutineAjax", data={
                    "courseId": 0, "subjectId": sid, "examPlatform": 0, "pageNumber": p}).text
                blocks = h.split("uu-routine-item uu-exam-card")[1:]
                if not blocks:
                    break
                for b in blocks:
                    t = re.search(r'uu-routine-title">\s*(.*?)\s*</h2>', b, re.S).group(1).strip()
                    m = re.search(r'data-routineId="(\d+)" data-examId="(\d+)" data-courseId="(\d+)"', b)
                    rid, eid, cid = m.groups()
                    if cid not in COURSES or "Live" in t:
                        continue
                    if COURSES[cid] and subj not in COURSES[cid]:
                        continue
                    if not re.search(r"(Paper|Subject) Final", t):
                        continue
                    found[(cid, eid)] = dict(subject=subj, title=re.sub(r"\s+", " ", t),
                                             course=cid, routine=rid, exam=eid)
    return list(found.values())


def slug(s):
    return re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-")


def sets_of(ex):
    h = get(f"{B}/Exam/Question", params={"courseId": ex["course"], "routineId": ex["routine"],
            "examId": ex["exam"], "studentProgramId": 7375080}).text
    soup = BeautifulSoup(h, "html.parser")
    out = set()
    for a in soup.select("a.question-solution"):
        out.add((int(a["data-examtype"]), int(a["data-uniqueset"])))
    return sorted(out)


def img_save(url, name):
    os.makedirs(os.path.join(OUT, "images"), exist_ok=True)
    if url.startswith("data:"):
        import base64, hashlib
        head, b64 = url.split(",", 1)
        ext = "." + (re.search(r"image/(\w+)", head).group(1).replace("jpeg", "jpg") if "image/" in head else "png")
        rel = f"images/{name}{ext}"
        path = os.path.join(OUT, rel)
        if not os.path.exists(path):
            open(path, "wb").write(base64.b64decode(b64))
        return rel
    if url.startswith("//"):
        url = "https:" + url
    elif url.startswith("/"):
        url = B + url
    ext = os.path.splitext(url.split("?")[0])[1] or ".png"
    rel = f"images/{name}{ext}"
    path = os.path.join(OUT, rel)
    if not os.path.exists(path):
        open(path, "wb").write(get(url).content)
    return rel


BIJOY = set()  # span classes using SutonnyMJ on the page being parsed


def text_of(node, ctx, imgs):
    """Return text with math kept as \\( ... \\) and images replaced by markers."""
    if node is None:
        return ""
    node = BeautifulSoup(str(node), "html.parser")
    if BIJOY:
        # merge runs of adjacent Bijoy spans: a vowel sign can sit in its own span
        for par in node.find_all(True):
            run = []
            for ch in list(par.children) + [None]:
                ok = (ch is not None and getattr(ch, "name", None) == "span"
                      and set(ch.get("class") or []) & BIJOY and not ch.find(True))
                if ok:
                    run.append(ch)
                    continue
                if run:
                    run[0].string = to_unicode("".join(x.get_text() for x in run))
                    for x in run[1:]:
                        x.string = ""
                    run = []
    for im in node.find_all("img"):
        if im.get("src", "#") in ("#", ""):
            im.decompose()
            continue
        imgs.append(img_save(im["src"], f"{ctx}_{len(imgs) + 1}"))
        im.replace_with(f"[image: {imgs[-1]}] ")
    for br in node.find_all("br"):
        br.replace_with("\n")
    parts = []
    for p in node.find_all("p") or [node]:
        parts.append(p.get_text("", strip=False).replace("\xa0", " ").strip())
    return re.sub(r"[ \t]+", " ", "\n".join(x for x in parts if x)).strip()


def parse(html, ctx, is_mcq, bn=False):
    BIJOY.clear()
    if bn:
        BIJOY.update(re.findall(r"span\.(pt-[\w-]+)\s*\{[^}]*font-family:\s*SutonnyMJ", html))
    soup = BeautifulSoup(html, "html.parser")
    qs = []
    for i, blk in enumerate(soup.select("div.questionBlock"), 1):
        n = re.search(r"\d+", blk.select_one(".serial").get_text())
        n = int(n.group()) if n else i
        imgs = []
        c = f"{ctx}_q{n:02d}"
        q = {"number": n, "question": text_of(blk.select_one(".questionText"), c, imgs)}
        if is_mcq:
            opts, ans = [], ""
            for o in blk.select(".questionOption"):
                lab = o.select_one(".input-group-text").get_text(strip=True)
                opts.append({"label": lab, "text": text_of(o.select_one(".questionTable label"), c + "_" + lab, imgs)})
                if o.select_one(".fa-check"):
                    ans = lab
            q["options"], q["correct_answer"] = opts, ans
        sol = blk.select_one(".solveText")
        if sol:
            for sp in sol.select("span"):
                if sp.get_text(strip=True) == "Solution:":
                    sp.decompose()
            q["solution"] = text_of(sol, c + "_sol", imgs)
        else:
            q["solution"] = ""
        q["images"] = imgs
        qs.append(q)
    return qs


def main():
    login()
    exams = list_exams()
    print(len(exams), "exams")
    for ex in sorted(exams, key=lambda e: (e["subject"], e["title"], e["course"])):
        base = f"{ex['subject']}_{slug(ex['title'])}_C{ex['course']}"
        for etype, st in sets_of(ex):
            kind = {1: "MCQ", 3: "Written"}.get(etype)
            if not kind:
                continue
            d = os.path.join(OUT, f"Set-{st}", kind)
            os.makedirs(d, exist_ok=True)
            fn = os.path.join(d, f"{base}_{kind}_Set-{st}.json")
            if os.path.exists(fn):
                continue
            res, src = {}, {}
            for lang, ver in (("bn", 1), ("en", 2)):
                url = (f"{B}/Exam/DisplayQuestion?courseId={ex['course']}&routineId={ex['routine']}"
                       f"&examId={ex['exam']}&examType={etype}&uniqueset={st}&solve=1"
                       f"&questionVersion={ver}&sheetType=solvesheet")
                src[lang] = url
                ctx = f"{base}_{kind}_set{st}_{lang}"
                try:
                    res[lang] = parse(get(url).text, ctx, kind == "MCQ", lang == "bn")
                except RuntimeError:
                    res[lang] = []
            if not (res["en"] or res["bn"]):
                print("  empty:", fn)
                continue
            json.dump({"exam": ex["title"], "subject": ex["subject"], "course_id": ex["course"],
                       "set": st, "type": kind, "total_questions": len(res["en"] or res["bn"]),
                       "source": src, "math_format": "LaTeX inside \\( ... \\)",
                       "questions": res}, open(fn, "w", encoding="utf-8"),
                      ensure_ascii=False, indent=1)
            print("  saved", os.path.relpath(fn, ROOT), len(res["en"]), len(res["bn"]))


if __name__ == "__main__":
    main()
