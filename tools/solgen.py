#!/usr/bin/env python3
"""Helper for writing Bangla solutions in batches (see docs/SOLUTIONS_GUIDE.md).

  python3 tools/solgen.py status [subject]        done / total for every batch
  python3 tools/solgen.py next <subject>          print the first incomplete batch
  python3 tools/solgen.py show <BATCH-ID>         print one batch
  python3 tools/solgen.py pending <subject> [N]   ids of the next N incomplete batches (to hand out to parallel agents)
  python3 tools/solgen.py verify <subject> <file> validate a batch file without saving
  python3 tools/solgen.py add <subject> <file>    validate + merge {key: {"s":..., "flag"?:...}} (locked, safe in parallel);
                                                  completed batches are logged in content/solutions/PROGRESS.md
  python3 tools/solgen.py check [subject]         validate solution files
  python3 tools/solgen.py flags [subject]         list flagged entries

subject: physics | chemistry | math
"""
import datetime
import fcntl
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QDATA = os.path.join(ROOT, "content", "qdata.json")
SOLDIR = os.path.join(ROOT, "content", "solutions", "bn")
MEDIA = os.path.join(ROOT, "content", "media")
PROGRESS = os.path.join(ROOT, "content", "solutions", "PROGRESS.md")

SUBJECTS = ("physics", "chemistry", "math")
CODE = {"physics": "PHY", "chemistry": "CHE", "math": "MAT"}
# weekly exams: subject by question-number range (same as web/src/lib/config.ts)
WEEKLY = {"physics": ((1, 15), (1, 4)), "chemistry": ((16, 30), (5, 8)), "math": ((31, 45), (9, 12))}
SIZE = {"MCQ": 15, "Written": 4}
TCODE = {"MCQ": "MCQ", "Written": "WR"}
PAPER = (("Paper Final I", "PF1"), ("Paper Final II", "PF2"), ("Subject Final", "SF"))
LETTER = {"A": 0, "B": 1, "C": 2, "D": 3}


def load_bank():
    with open(QDATA, encoding="utf-8") as f:
        return json.load(f)


def sol_path(subj):
    return os.path.join(SOLDIR, subj + ".json")


def load_sol(subj):
    p = sol_path(subj)
    if not os.path.exists(p):
        return {}
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def save_sol(subj, data):
    os.makedirs(SOLDIR, exist_ok=True)
    data = dict(sorted(data.items(), key=lambda kv: KEY_ORDER.get(kv[0], 10**9)))
    tmp = sol_path(subj) + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, sol_path(subj))  # atomic: a crash never leaves a half-written file


def batches(D, subj):
    """Ordered list of (batch_id, [question records]) for one subject."""
    out = []

    def emit(src, typ, items):
        size = SIZE[typ]
        for i in range(0, len(items), size):
            bid = f"{CODE[subj]}-{src}-{TCODE[typ]}-{i // size + 1:02d}"
            out.append((bid, items[i:i + size]))

    def recs(st, typ, exam, keep=lambda n: True):
        v = D[st][typ][exam]
        r = []
        for en, bn in zip(v["en"], v["bn"]):
            if keep(en["n"]):
                r.append({"key": f"{st}|{typ}|{exam}|{en['n']}", "set": st, "type": typ, "exam": exam,
                          "n": en["n"], "en": en, "bn": bn})
        return r

    final_sets = [s for s in ("F1", "F2", "FA") if s in D]
    for typ in ("MCQ", "Written"):
        for label, pc in PAPER:
            for st in final_sets:
                for exam, s in D[st].get("_subj", {}).items():
                    if s == subj and exam.split(" · ", 1)[1] == label and exam in D[st].get(typ, {}):
                        emit(f"{st}{pc}", typ, recs(st, typ, exam))
    for typ in ("MCQ", "Written"):
        lo, hi = WEEKLY[subj][0 if typ == "MCQ" else 1]
        for st in sorted(s for s in D if not s.startswith("F")):
            for wk in sorted(D[st].get(typ, {})):
                emit(f"W{st}W{wk}", typ, recs(st, typ, wk, lambda n: lo <= n <= hi))
    return out


def all_batches(D):
    return {s: batches(D, s) for s in SUBJECTS}


KEY_ORDER = {}


def init_order(B):
    i = 0
    for s in SUBJECTS:
        for _, items in B[s]:
            for r in items:
                KEY_ORDER[r["key"]] = i
                i += 1


def media_dir(st):
    return os.path.join(MEDIA, "final" if st.startswith("F") else "w" + st)


def images(r):
    """Absolute paths of every image the question / options / old solution refer to (bn and en)."""
    def collect(q):
        txt = (q.get("q") or "") + "\n".join(q.get("o") or []) + (q.get("s") or "")
        found = re.findall(r"\[image:\s*([^\]\s][^\]]*)\]", txt) + list(q.get("im") or [])
        return [os.path.join(media_dir(r["set"]), p.strip().replace("images/", "", 1)) for p in found]

    paths = list(dict.fromkeys(collect(r["bn"]) or collect(r["en"])))  # bn figures; en only as fallback
    return paths


def print_batch(bid, items, sol):
    print(f"=== {bid}  ({len(items)} questions, {sum(r['key'] in sol for r in items)} already done) ===\n")
    for r in items:
        bn = r["bn"]
        done = " [DONE]" if r["key"] in sol else ""
        print(f"--- KEY: {r['key']}{done}")
        print("Q:", bn.get("q", ""))
        for i, o in enumerate(bn.get("o") or []):
            print(f"  {'ABCD'[i]}) {o}")
        a = r["en"].get("a") or bn.get("a")
        if a:
            print("KEY ANSWER:", a)
        old = (bn.get("s") or "").strip()
        print("OLD SOLUTION:", old if old else "(none)")
        for p in images(r):
            print("IMAGE:", p, "" if os.path.exists(p) else "  <-- MISSING")
        print()


def find_batch(B, bid):
    subj = {v: k for k, v in CODE.items()}.get(bid.split("-")[0])
    if not subj:
        sys.exit(f"unknown batch id {bid}")
    for b, items in B[subj]:
        if b == bid:
            return subj, items
    sys.exit(f"batch {bid} not found")


def cmd_status(B, subjs):
    for s in subjs:
        sol = load_sol(s)
        bl = B[s]
        q_total = sum(len(i) for _, i in bl)
        q_done = sum(r["key"] in sol for _, i in bl for r in i)
        b_done = sum(all(r["key"] in sol for r in i) for _, i in bl)
        print(f"{s:10s} questions {q_done}/{q_total}   batches {b_done}/{len(bl)}")
        if len(subjs) == 1:
            for bid, items in bl:
                d = sum(r["key"] in sol for r in items)
                mark = "x" if d == len(items) else ("~" if d else " ")
                print(f"  [{mark}] {bid}  {d}/{len(items)}")


def check_entry(key, e, rec):
    errs = []
    if not isinstance(e, dict) or not isinstance(e.get("s"), str) or not e["s"].strip():
        return ["missing or empty 's'"]
    s, flag = e["s"], e.get("flag", "")
    if set(e) - {"s", "flag"}:
        errs.append(f"unknown fields {sorted(set(e) - {'s', 'flag'})}")
    if s.count("\\(") != s.count("\\)"):
        errs.append(f"unbalanced \\( \\): {s.count(chr(92) + '(')} open vs {s.count(chr(92) + ')')} close")
    if s.count("\\[") != s.count("\\]"):
        errs.append("unbalanced \\[ \\]")
    if re.search(r"নম্বর\s*ব[ণন]্টন|marks\s+distribution|নম্বর।", s, re.I):
        errs.append("contains marks distribution")
    if "**" in s or re.search(r"^\s*(#|[-*•]\s)", s, re.M):
        errs.append("contains markdown (**, #, - or * bullets)")
    if re.search(r"\\frac\b", s):
        errs.append("use \\dfrac instead of \\frac (inline \\frac is too small to read)")
    if re.search(r"\bAI\b", s):
        errs.append("mentions AI")
    long = [ln for ln in s.split("\n") if len(re.sub(r"\\\(.*?\\\)", "x", ln)) > 220]
    if long:
        errs.append(f"{len(long)} line(s) read like a paragraph (split into one statement per line): {long[0][:60]}...")
    if rec["type"] == "MCQ":
        m = re.match(r"সঠিক উত্তর:\s*([ABCD])\)", s.strip())
        key_ans = rec["en"].get("a") or rec["bn"].get("a")
        if not m:
            errs.append("first line must be 'সঠিক উত্তর: X) ...'")
        elif key_ans and m.group(1) != key_ans and not flag.startswith("key-mismatch"):
            errs.append(f"answer {m.group(1)} != key {key_ans} (add a key-mismatch flag if the key is wrong)")
    return errs


def cmd_check(B, subjs):
    bad = 0
    for s in subjs:
        recs = {r["key"]: r for _, i in B[s] for r in i}
        try:
            sol = load_sol(s)
        except json.JSONDecodeError as ex:
            print(f"{s}: invalid JSON: {ex}")
            bad += 1
            continue
        for k, e in sol.items():
            if k not in recs:
                print(f"{s}: unknown key (not a {s} question): {k}")
                bad += 1
                continue
            for err in check_entry(k, e, recs[k]):
                print(f"{s}: {k}: {err}")
                bad += 1
        print(f"{s}: {len(sol)} entries checked")
    print("OK" if not bad else f"{bad} problem(s)")
    return bad


def cmd_add(B, subj, path, dry=False):
    """Validate a batch file; unless dry, merge it (under a lock) and log completed batches in PROGRESS.md."""
    with open(path, encoding="utf-8") as f:
        new = json.load(f)
    recs = {r["key"]: r for _, i in B[subj] for r in i}
    errs = 0
    for k, e in new.items():
        if k not in recs:
            print(f"unknown key for {subj}: {k}")
            errs += 1
            continue
        for err in check_entry(k, e, recs[k]):
            print(f"{k}: {err}")
            errs += 1
    touched = [(bid, items) for bid, items in B[subj] if any(r["key"] in new for r in items)]
    for bid, items in touched:
        missing = [r["key"] for r in items if r["key"] not in new]
        if missing:
            print(f"note: {bid} is missing {len(missing)} question(s) in this file, e.g. {missing[0]}")
    if errs:
        sys.exit(f"{errs} problem(s); nothing saved")
    if dry:
        print(f"OK: {len(new)} entries valid ({', '.join(b for b, _ in touched)}); not saved (verify only)")
        return
    os.makedirs(SOLDIR, exist_ok=True)
    with open(os.path.join(SOLDIR, ".lock"), "w") as lk:
        fcntl.flock(lk, fcntl.LOCK_EX)  # parallel agents: one writer at a time
        sol = load_sol(subj)
        replaced = sum(k in sol for k in new)
        sol.update(new)
        save_sol(subj, sol)
        done_now = [(bid, items) for bid, items in touched if all(r["key"] in sol for r in items)]
        if done_now:
            with open(PROGRESS, "a", encoding="utf-8") as f:
                for bid, items in done_now:
                    nflag = sum(bool(sol[r["key"]].get("flag")) for r in items)
                    f.write(f"{datetime.date.today()} | {bid} | {len(items)}/{len(items)} | flags: {nflag}\n")
    print(f"saved {len(new)} entries to {sol_path(subj)} ({replaced} replaced); total {len(sol)}")
    for bid, _ in done_now:
        print(f"batch complete, logged in PROGRESS.md: {bid}")


def cmd_flags(subjs):
    for s in subjs:
        for k, e in load_sol(s).items():
            if e.get("flag"):
                print(f"{k}\n   {e['flag']}")


def main():
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    D = load_bank()
    B = all_batches(D)
    init_order(B)
    cmd, rest = a[0], a[1:]

    def subj_arg(required):
        if rest and rest[0] in SUBJECTS:
            return [rest[0]]
        if rest:
            sys.exit(f"subject must be one of {SUBJECTS}")
        if required:
            sys.exit("give a subject: " + " | ".join(SUBJECTS))
        return list(SUBJECTS)

    if cmd == "status":
        cmd_status(B, subj_arg(False))
    elif cmd == "next":
        s = subj_arg(True)[0]
        sol = load_sol(s)
        for bid, items in B[s]:
            if not all(r["key"] in sol for r in items):
                return print_batch(bid, items, sol)
        print(f"all {s} batches are done")
    elif cmd == "show":
        if not rest:
            sys.exit("give a batch id, e.g. PHY-F1PF1-MCQ-01")
        s, items = find_batch(B, rest[0])
        print_batch(rest[0], items, load_sol(s))
    elif cmd in ("add", "verify"):
        if len(rest) != 2 or rest[0] not in SUBJECTS:
            sys.exit(f"usage: {cmd} <subject> <file.json>")
        cmd_add(B, rest[0], rest[1], dry=cmd == "verify")
    elif cmd == "pending":
        if not rest or rest[0] not in SUBJECTS:
            sys.exit("usage: pending <subject> [N]")
        s, n = rest[0], int(rest[1]) if len(rest) > 1 else 10
        sol = load_sol(s)
        ids = [bid for bid, items in B[s] if not all(r["key"] in sol for r in items)][:n]
        print("\n".join(ids) if ids else f"all {s} batches are done")
    elif cmd == "check":
        sys.exit(1 if cmd_check(B, subj_arg(False)) else 0)
    elif cmd == "flags":
        cmd_flags(subj_arg(False))
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
