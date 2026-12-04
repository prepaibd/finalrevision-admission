"use client";
import { useEffect, useState, type ReactNode } from "react";
import { CAT, CATS, SUBJ, SUBJECTS, TYPES } from "@/lib/config";
import { countOf, facets } from "@/lib/query";
import { MenuIcon, SearchIcon } from "./Icons";
import type { Item, Prog, UiState } from "@/lib/types";

interface Props {
  S: UiState;
  items: Item[];
  frozen: Prog;
  commit: (fn: (s: UiState) => UiState, keepScroll?: boolean) => void;
  tweak: (fn: (s: UiState) => UiState) => void;
  openNav: () => void;
}

const WRITTEN_BAD = ["unattempted", "correct", "wrong"];
const reset = { papers: [] as string[], sets: [] as string[], weeks: [] as string[] };

function Chip({ label, pressed, onClick, cls }: { label: ReactNode; pressed: boolean; onClick: () => void; cls?: string }) {
  return <button type="button" className={"chip " + (cls || "")} aria-pressed={pressed} onClick={onClick}>{label}</button>;
}

function toggle(list: string[], v: string) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export function TopBar({ S, items, frozen, commit, tweak, openNav }: Props) {
  const sub = SUBJ[S.subj];
  const sn = sub ? sub.name : "All Subjects";
  const catLabel = S.cat === "all" ? "All Exams" : CAT[S.cat].name;

  const crumbs = S.savedView ? ["Saved Questions", sn, S.type, catLabel] : [sn, S.type, catLabel];
  if (S.papers.length) crumbs.push(S.papers.join(", "));
  if (S.sets.length) crumbs.push(S.sets.join(", "));
  if (S.weeks.length) crumbs.push(S.weeks.length === 1 ? "Week " + S.weeks[0] : S.weeks.length + " weeks");

  const f = facets(items, frozen, S);
  const cnt = (subj: string, type: string | null, cat: string) => countOf(items, frozen, subj, type, cat, S.savedView);
  const catCounts = CATS.map((c) => ({ c, n: cnt(S.subj, S.type, c.id) }));
  const activeCats = catCounts.filter((x) => x.n > 0).length;

  const availSubjs = S.savedView ? SUBJECTS.filter((s) => countOf(items, frozen, s.id, S.type, "all", true) > 0) : [];
  const showSubj = S.savedView && availSubjs.length > 1;
  const showPaper = S.cat === "paper_final" && f.papers.length > 1;
  const showSet = f.sets.length > 1;
  const showWeek = S.cat === "sets" && f.weeks.length > 1;
  const hasContext = showSubj || showPaper || showSet || showWeek;

  const [fOpen, setFOpen] = useState(false);
  const activeN = S.papers.length + S.sets.length + S.weeks.length + (S.status !== "all" ? 1 : 0) + (S.img ? 1 : 0) + (S.sol ? 1 : 0);

  // search: typing is local, the list updates 180 ms after the last keystroke
  const [text, setText] = useState(S.q);
  const [seenQ, setSeenQ] = useState(S.q);
  if (S.q !== seenQ) { setSeenQ(S.q); setText(S.q); }   // the view was reset elsewhere
  useEffect(() => {
    if (text === S.q) return;
    const t = setTimeout(() => commit((s) => ({ ...s, q: text }), true), 180);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <header className={"top" + (fOpen ? " fopen" : "")}>
      <div className="titlerow">
        <button type="button" className="menu-btn" aria-label="Open menu" onClick={openNav}><MenuIcon /></button>
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            {crumbs.map((c, i) => i === crumbs.length - 1 ? <b key={i}>{c}</b> : <span key={i}><span>{c}</span> <i aria-hidden="true">›</i></span>)}
          </nav>
          <h1>
            {S.savedView ? <><span className="sub">Saved Questions</span> · {S.type}</>
              : <><span className="sub">{sn}</span> · {S.type} · {catLabel}</>}
          </h1>
        </div>
        <div className="spacer" />
        <div className="search">
          <label htmlFor="q" className="visually-hidden">Search questions and options</label>
          <SearchIcon />
          <input id="q" type="search" placeholder="Search questions, options…" autoComplete="off" value={text}
            onChange={(e) => setText(e.target.value)} />
          <kbd aria-hidden="true">/</kbd>
        </div>
        <button type="button" className="fbtn" aria-expanded={fOpen} aria-controls="fpanel" onClick={() => setFOpen((v) => !v)}>
          Filters{activeN > 0 && <span className="fn">{activeN}</span>}
        </button>
        <div className="seg" role="group" aria-label="Language">
          {([["en", "EN"], ["bn", "বাং"]] as const).map(([k, t]) => (
            <button key={k} type="button" aria-pressed={S.lang === k} onClick={() => commit((s) => ({ ...s, lang: k }), true)}>{t}</button>
          ))}
        </div>
      </div>

      <div id="fpanel" className="fpanel">
      <div className="stagebar">
        <div className="seg" role="group" aria-label="Question format">
          {TYPES.map((t) => (
            <button key={t} type="button" aria-pressed={S.type === t}
              onClick={() => commit((s) => ({ ...s, type: t, status: t === "Written" && WRITTEN_BAD.includes(s.status) ? "all" : s.status }))}>
              {t}<span className="ct" style={{ fontSize: 11, opacity: 0.75, fontVariantNumeric: "tabular-nums" }}>{cnt(S.subj, t, "all")}</span>
            </button>
          ))}
        </div>
        <div className="catseg" role="group" aria-label="Preparation category">
          {catCounts.map(({ c, n }) => (
            <button key={c.id} type="button" className="catbtn" aria-pressed={S.cat === c.id} aria-disabled={n === 0 ? "true" : undefined}
              onClick={() => { if (n) commit((s) => ({ ...s, cat: c.id, ...reset })); }}>
              {c.name}<span className="ct">{n}</span>
            </button>
          ))}
          {(activeCats > 1 || S.savedView) && (
            <button type="button" className="catbtn" aria-pressed={S.cat === "all"} onClick={() => commit((s) => ({ ...s, cat: "all", ...reset }))}>
              All<span className="ct">{cnt(S.subj, S.type, "all")}</span>
            </button>
          )}
        </div>
        <label className="switch" htmlFor="reveal">
          <input type="checkbox" id="reveal" checked={S.reveal} onChange={(e) => tweak((s) => ({ ...s, reveal: e.target.checked }))} /> Show all answers
        </label>
      </div>

      <div className="filters">
        {showSubj && (
          <div className="fgroup">
            <span className="t">Subject</span>
            <Chip label="All" pressed={S.subj === "all"} onClick={() => commit((s) => ({ ...s, subj: "all", ...reset }))} />
            {availSubjs.map((s) => <Chip key={s.id} label={s.name} pressed={S.subj === s.id} onClick={() => commit((x) => ({ ...x, subj: s.id, ...reset }))} />)}
          </div>
        )}
        {showPaper && (
          <div className="fgroup">
            <span className="t">Paper</span>
            <Chip label="All" pressed={!S.papers.length} onClick={() => commit((s) => ({ ...s, papers: [] }))} />
            {f.papers.map((p) => <Chip key={p} label={p} pressed={S.papers.includes(p)} onClick={() => commit((s) => ({ ...s, papers: toggle(s.papers, p) }))} />)}
          </div>
        )}
        {showSet && (
          <div className="fgroup">
            <span className="t">Set</span>
            <Chip label="All" pressed={!S.sets.length} onClick={() => commit((s) => ({ ...s, sets: [] }))} />
            {f.sets.map((p) => <Chip key={p} label={p} pressed={S.sets.includes(p)} onClick={() => commit((s) => ({ ...s, sets: toggle(s.sets, p) }))} />)}
          </div>
        )}
        {showWeek && (
          <div className="fgroup">
            <span className="t">Week</span>
            <Chip label="All" pressed={!S.weeks.length} onClick={() => commit((s) => ({ ...s, weeks: [] }))} />
            {f.weeks.map((w) => <Chip key={w} cls="wk" label={w} pressed={S.weeks.includes(w)} onClick={() => commit((s) => ({ ...s, weeks: toggle(s.weeks, w) }))} />)}
          </div>
        )}
        {hasContext && <div className="vr" />}
        {S.type === "MCQ" && (
          <div className="fgroup">
            {([["all", "All"], ["unattempted", "Unattempted"], ["correct", "Correct"], ["wrong", "Wrong"]] as const).map(([k, t]) => (
              <Chip key={k} label={t} pressed={S.status === k} onClick={() => commit((s) => ({ ...s, status: k }))} />
            ))}
          </div>
        )}
        <div className="fgroup">
          <Chip label="Has image" pressed={S.img} onClick={() => commit((s) => ({ ...s, img: !s.img }))} />
          <Chip label="Has solution" pressed={S.sol} onClick={() => commit((s) => ({ ...s, sol: !s.sol }))} />
          {!S.savedView && <Chip label="★ Saved" pressed={S.status === "bookmarked"} onClick={() => commit((s) => ({ ...s, status: s.status === "bookmarked" ? "all" : "bookmarked" }))} />}
        </div>
      </div>
      </div>
    </header>
  );
}
