#!/usr/bin/env python3
"""Higher Math Paper/Subject Final (Varsity KA in-branch, course 3281) only exposes
'View Result' on Past Exams. The result page contains the full paper (MCQ + Written)
with correct answers and solutions, so read the questions from there.

Output: Paper-Subject-Final/Attempted/{MCQ,Written}/Math_<exam>_<type>.json
Run:  .venv/bin/python fetch_math_results.py
"""
import importlib.util, json, os, re
from bs4 import BeautifulSoup

ROOT = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("f", os.path.join(ROOT, "fetch_paper_subject_final.py"))
f = importlib.util.module_from_spec(spec); spec.loader.exec_module(f)

EXAMS = [  # (title, routine, exam) -- course 3281, from Past Exams (in-branch)
    ("Subject Final MCQ and Written Exam Math", 174906, 132382),
    ("Paper Final MCQ and Written Exam Math-I", 173949, 132380),
    ("Paper Final MCQ and Written Exam Math-II", 174434, 132381),
]
f.login()
for title, rid, eid in EXAMS:
    url = f"{f.B}/Exam/Result?courseId=3281&routineId={rid}&examId={eid}&studentProgramId=7375080"
    soup = BeautifulSoup(f.get(url).text, "html.parser")
    parts = {"MCQ": soup.select_one(".mcq-exam-body"),
             "Written": soup.select_one(".TakeExamBody:not(.mcq-exam-body)")}
    for kind, node in parts.items():
        if node is None:
            print("no", kind, title); continue
        base = "Math_" + f.slug(title)
        qs = f.parse(str(node), f"{base}_{kind}_attempted", kind == "MCQ", True)
        d = os.path.join(f.OUT, "Attempted", kind); os.makedirs(d, exist_ok=True)
        json.dump({"exam": title, "subject": "HigherMath", "course_id": "3281", "set": "attempted",
                   "type": kind, "total_questions": len(qs),
                   "source": {"result_page": url}, "math_format": "LaTeX inside \\( ... \\)",
                   "note": "Paper taken in the in-branch exam, read from the result page (one language, mixed).",
                   "questions": {"en": qs, "bn": qs}},
                  open(os.path.join(d, f"{base}_{kind}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("saved", kind, title, len(qs))
