"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { buildItems } from "@/lib/bank";
import { CAT, SUBJ } from "@/lib/config";
import { useProgress } from "@/lib/progress";
import { currentItems, normalize } from "@/lib/query";
import type { Bank, Prog, UiState, User } from "@/lib/types";
import { Lightbox } from "./Lightbox";
import { QuestionList } from "./QuestionList";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

const LS = (k: string) => {
  try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; }
};

function loadState(): UiState {
  const legacy = LS("lm_state") || {};
  const defaults: UiState = {
    subj: "physics", type: "MCQ", cat: "paper_final", papers: [], sets: [], weeks: [], savedView: false,
    lang: legacy.lang || "en", q: "", status: "all", img: false, sol: false, reveal: !!legacy.reveal,
    theme: legacy.theme || (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light"),
  };
  return { ...defaults, ...(LS("lm_state_v2") || {}) };
}

interface Props {
  bank: Bank;
  user: User;
  initialProg: Prog;
  initialDirty: string[];
  onSignOut: () => void;   // the user clicked "Sign out"
  onExpired: () => void;   // the server says the session is gone
}

export default function Study({ bank, user, initialProg, initialDirty, onSignOut, onExpired }: Props) {
  const ALL = useMemo(() => buildItems(bank), [bank]);
  const { prog, progRef, edit, clearAnswers, syncError, flushAll } = useProgress(initialProg, initialDirty, onExpired);

  // `frozen` is the progress the list was last filtered with: answering a question must not make it vanish
  // from an "Unattempted" view mid-session, so lists re-filter only when the user changes the view.
  const [frozen, setFrozen] = useState<Prog>(initialProg);
  const frozenRef = useRef(frozen);
  const [raw, setRaw] = useState<UiState>(loadState);
  const [epoch, setEpoch] = useState(0);
  const S = useMemo(() => normalize(raw, ALL, frozen), [raw, ALL, frozen]);

  const commit = useCallback((fn: (s: UiState) => UiState, keepScroll = false) => {
    frozenRef.current = progRef.current;
    setFrozen(progRef.current);
    setRaw((prev) => fn(normalize(prev, ALL, frozenRef.current)));
    setEpoch((e) => e + 1);
    if (!keepScroll) window.scrollTo({ top: 0 });
  }, [ALL, progRef]);
  const tweak = useCallback((fn: (s: UiState) => UiState) => setRaw((prev) => fn(prev)), []);

  const items = useMemo(() => currentItems(ALL, frozen, S), [ALL, frozen, S]);

  const [shown, setShown] = useState<Set<string>>(() => new Set());
  const [solOpen, setSolOpen] = useState<Set<string>>(() => new Set());
  const [navOpen, setNavOpen] = useState(false);
  const [lbSrc, setLbSrc] = useState<string | null>(null);

  // ----- page chrome: theme, accent colour, title, persisted view state -----
  useEffect(() => {
    const sub = SUBJ[S.subj];
    const root = document.documentElement;
    root.dataset.theme = S.theme;
    root.style.setProperty("--c", S.savedView ? "var(--star)" : sub ? sub.c : "var(--ink)");
    root.style.setProperty("--acc", S.savedView ? "var(--star)" : sub ? sub.c : "oklch(.55 .17 255)");
    const sn = sub ? sub.name : "All Subjects";
    const catLabel = S.cat === "all" ? "All Exams" : CAT[S.cat].name;
    document.title = (S.savedView ? `Saved · ${S.type}` : `${sn} · ${S.type} · ${catLabel}`) + " — Last Moment";
    localStorage.setItem("lm_state_v2", JSON.stringify(S));
  }, [S]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const input = document.getElementById("q");
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") { e.preventDefault(); input?.focus(); }
      if (e.key === "Escape" && document.activeElement === input) input?.blur();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  // ----- card actions -----
  const toggleIn = (setter: typeof setShown, key: string, on?: boolean) =>
    setter((prev) => { const n = new Set(prev); if (on ?? !n.has(key)) n.add(key); else n.delete(key); return n; });

  const onPick = useCallback((key: string, L: string) => edit(key, (e) => ({ ...e, p: L })), [edit]);
  const onShow = useCallback((key: string) => toggleIn(setShown, key, true), []);
  const onToggleSol = useCallback((key: string) => toggleIn(setSolOpen, key), []);
  const onRetry = useCallback((key: string) => {
    toggleIn(setShown, key, false);
    edit(key, (e) => { const { p, ...rest } = e; void p; return rest; });
  }, [edit]);
  const savedViewRef = useRef(false);
  useEffect(() => { savedViewRef.current = S.savedView || S.status === "bookmarked"; }, [S.savedView, S.status]);
  const onStar = useCallback((key: string) => {
    edit(key, (e) => ({ ...e, b: !e.b }));
    if (savedViewRef.current) commit((s) => s, true);   // the card may now belong in / out of the list
  }, [edit, commit]);

  // ----- summary (MCQ accuracy) -----
  const savedCount = useMemo(() => Object.values(prog).filter((v) => v.b).length, [prog]);
  let ok = 0, bad = 0;
  if (S.type === "MCQ") for (const i of items) { const p = prog[i.key]?.p; if (p) { if (p === i.en.a) ok++; else bad++; } }
  const n = items.length || 1;

  const resetAnswers = () => {
    if (!confirm("Clear your answers for the " + items.length + " questions in this view?")) return;
    const keys = items.map((i) => i.key);
    clearAnswers(keys);
    setShown((prev) => { const s = new Set(prev); keys.forEach((k) => s.delete(k)); return s; });
    commit((s) => s);
  };

  const sub = SUBJ[S.subj];
  return (
    <div className={"app" + (navOpen ? " nav" : "")} style={{ "--c": sub?.c } as CSSProperties}>
      <a href="#main-content" className="skip-link visually-hidden">Skip to questions</a>
      <Sidebar S={S} items={ALL} prog={frozen} savedCount={savedCount} user={user} syncError={syncError}
        commit={commit} tweak={tweak} closeNav={() => setNavOpen(false)}
        onSignOut={async () => { await flushAll(); onSignOut(); }} />
      <div className="scrim" onClick={() => setNavOpen(false)} />

      <div className="main">
        <TopBar S={S} items={ALL} frozen={frozen} commit={commit} tweak={tweak} openNav={() => setNavOpen(true)} />
        <main className="content" id="main-content" tabIndex={-1}
          onClick={(e) => { const t = e.target as HTMLElement; if (t instanceof HTMLImageElement && t.classList.contains("qimg")) setLbSrc(t.src); }}>
          <div className="summary">
            <span><b>{items.length}</b> question{items.length === 1 ? "" : "s"}</span>
            {S.type === "MCQ" && ok + bad > 0 && (
              <>
                <span>Attempted <b>{ok + bad}</b></span>
                <span style={{ color: "var(--ok)" }}>✓ <b style={{ color: "inherit" }}>{ok}</b></span>
                <span style={{ color: "var(--bad)" }}>✗ <b style={{ color: "inherit" }}>{bad}</b></span>
                <span>Accuracy <b>{Math.round((ok / (ok + bad)) * 100)}%</b></span>
                <div className="bar" title={`${ok} correct, ${bad} wrong, ${items.length - ok - bad} remaining`}>
                  <i className="g" style={{ width: `${(ok / n) * 100}%` }} /><i className="r" style={{ width: `${(bad / n) * 100}%` }} />
                </div>
                <button type="button" className="link" onClick={resetAnswers}>Reset answers</button>
              </>
            )}
          </div>
          <QuestionList key={epoch} items={items} S={S} prog={prog} shown={shown} solOpen={solOpen}
            onPick={onPick} onStar={onStar} onShow={onShow} onToggleSol={onToggleSol} onRetry={onRetry} />
        </main>
      </div>
      <Lightbox src={lbSrc} onClose={() => setLbSrc(null)} />
    </div>
  );
}
