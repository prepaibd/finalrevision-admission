import { CATS, SUBJ } from "./config";
import { hasImg, plain } from "./bank";
import type { Item, Prog, UiState } from "./types";

export function pool(items: Item[], prog: Prog, subj: string, type: string | null, cat: string, savedOnly: boolean) {
  return items.filter((it) => {
    if (savedOnly && !prog[it.key]?.b) return false;
    if (subj !== "all" && it.subj !== subj) return false;
    if (type && it.type !== type) return false;
    if (cat && cat !== "all" && it.cat !== cat) return false;
    return true;
  });
}

export function countOf(items: Item[], prog: Prog, subj: string, type: string | null, cat: string, savedOnly = false) {
  let n = 0;
  for (const it of items) {
    if (savedOnly && !prog[it.key]?.b) continue;
    if (subj !== "all" && it.subj !== subj) continue;
    if (type && it.type !== type) continue;
    if (cat && cat !== "all" && it.cat !== cat) continue;
    n++;
  }
  return n;
}

export function facets(items: Item[], prog: Prog, S: UiState) {
  const base = pool(items, prog, S.subj, S.type, S.cat, S.savedView);
  const paperMap = new Map<string, number>();
  const setMap = new Map<string, number>();
  const weekSet = new Set<string>();
  for (const it of base) {
    if (it.paper && !paperMap.has(it.paper)) paperMap.set(it.paper, it.paperRank);
    if (!setMap.has(it.setLabel)) setMap.set(it.setLabel, it.setRank);
    if (it.cat === "sets") weekSet.add(it.week);
  }
  const byRank = (a: [string, number], b: [string, number]) => a[1] - b[1] || a[0].localeCompare(b[0]);
  return {
    papers: [...paperMap.entries()].sort(byRank).map((x) => x[0]),
    sets: [...setMap.entries()].sort(byRank).map((x) => x[0]),
    weeks: [...weekSet].sort(),
  };
}

const MCQ_STATUSES = ["unattempted", "correct", "wrong"];

/** Make a state consistent with the data: valid subject/type/category, no filters that match nothing. */
export function normalize(S: UiState, items: Item[], prog: Prog): UiState {
  const s = { ...S };
  if (s.subj !== "all" && !SUBJ[s.subj]) s.subj = "physics";
  if (s.type !== "MCQ" && s.type !== "Written") s.type = "MCQ";
  if (s.cat !== "all" && !CATS.some((c) => c.id === s.cat)) s.cat = "paper_final";
  if (s.cat !== "all" && countOf(items, prog, s.subj, s.type, s.cat, s.savedView) === 0) {
    if (s.savedView) s.cat = "all";
    else s.cat = CATS.find((c) => countOf(items, prog, s.subj, s.type, c.id, false) > 0)?.id ?? "all";
  }
  if (s.type === "Written" && MCQ_STATUSES.includes(s.status)) s.status = "all";
  const f = facets(items, prog, s);
  s.papers = s.papers.filter((x) => f.papers.includes(x));
  s.sets = s.sets.filter((x) => f.sets.includes(x));
  s.weeks = s.weeks.filter((x) => f.weeks.includes(x));
  return s;
}

export function currentItems(items: Item[], prog: Prog, S: UiState): Item[] {
  const base = pool(items, prog, S.subj, S.type, S.cat, S.savedView);
  const pSet = new Set(S.papers);
  const sSet = new Set(S.sets);
  const wSet = new Set(S.weeks);
  const q = S.q.trim().toLowerCase();
  return base.filter((it) => {
    if (pSet.size && !pSet.has(it.paper)) return false;
    if (sSet.size && !sSet.has(it.setLabel)) return false;
    if (wSet.size && !wSet.has(it.week)) return false;
    if (S.img && !hasImg(it)) return false;
    if (S.type === "MCQ") {
      if (S.sol && !(it.en.s || "").replace(/\[image:\s*#?\s*\]/g, "").trim()) return false;
      const p = prog[it.key]?.p;
      if (S.status === "unattempted" && p) return false;
      if (S.status === "correct" && p !== it.en.a) return false;
      if (S.status === "wrong" && (!p || p === it.en.a)) return false;
    } else if (S.sol && !(it.en.s || "").trim()) return false;
    if (!S.savedView && S.status === "bookmarked" && !prog[it.key]?.b) return false;
    if (q) {
      const t = (plain(it[S.lang] || it.en) + " " + it.n).toLowerCase();
      if (!t.includes(q)) return false;
    }
    return true;
  });
}

export function groupKeyOf(it: Item, S: UiState) {
  if (it.cat === "sets") return `${it.cat}|${it.set}|${it.week}|${S.subj === "all" || S.savedView ? it.subj : ""}`;
  return `${it.cat}|${it.subj}|${it.week}|${it.set}`;
}

export function groupTitleOf(it: Item, S: UiState) {
  const sub = SUBJ[it.subj];
  const showSubj = S.subj === "all" || S.savedView;
  if (it.cat === "sets") return `${it.setLabel} · Week ${it.week}` + (showSubj ? ` · ${sub.name}` : "");
  return (showSubj ? `${sub.name} · ` : "") + `${it.examShort} · ${it.setLabel}`;
}
