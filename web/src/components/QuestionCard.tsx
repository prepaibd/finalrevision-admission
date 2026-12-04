"use client";
import { memo, useState, type CSSProperties } from "react";
import { EyeIcon, StarIcon } from "./Icons";
import { Rich } from "./Rich";
import { SUBJ } from "@/lib/config";
import { imageUrl, rich, unlinkedImages } from "@/lib/bank";
import type { Item, Lang } from "@/lib/types";

export interface CardProps {
  it: Item;
  lang: Lang;
  reveal: boolean;
  entry: { p?: string; b?: boolean } | undefined;
  isShown: boolean;
  isOpen: boolean;
  onPick: (key: string, letter: string) => void;
  onStar: (key: string) => void;
  onShow: (key: string) => void;
  onToggleSol: (key: string) => void;
  onRetry: (key: string) => void;
}

export const QuestionCard = memo(function QuestionCard(p: CardProps) {
  const { it, lang, reveal, entry, isShown, isOpen } = p;
  const q = it[lang] || it.en;
  const correct = it.en.a;
  const sub = SUBJ[it.subj];
  const cur = entry?.p;
  const starred = !!entry?.b;
  const isMCQ = it.type === "MCQ";
  const rev = reveal || isShown || !!cur;

  const extra = unlinkedImages(it.en);
  const showExtra = extra.length > 0 && !/\[image:/.test(it.en.q || "");

  const showSol = isMCQ ? rev && isOpen : isOpen || reveal;
  const rawSol = (q.s || it.en.s || "").trim();
  const noSol = !rawSol || /^\[image:\s*#?\s*\]$/.test(rawSol);
  const newSol = (q.x || "").trim();
  const [showOld, setShowOld] = useState(false);
  const viewOld = showOld && !noSol;
  const parts = noSol ? [] : rawSol.split(/\n?\s*(?:Marks Distribution:?|নম্বর বণ্টন[:ঃ]?)/i);

  return (
    <article className={"card" + (starred ? " bookmarked" : "")} style={{ "--c": sub.c } as CSSProperties} id={"q-" + it.key}>
      <div className="chead">
        <span className="num">Q{it.n}</span>
        <span className="tag s">{sub.name}</span>
        {it.cat === "sets" ? (
          <span className="tag">{it.setLabel} · W-{it.week}</span>
        ) : (
          <>
            <span className="tag">{it.examShort}</span>
            <span className="tag">{it.setLabel}</span>
          </>
        )}
        <span className="st">
          {isMCQ && cur && <span className={"stat " + (cur === correct ? "ok" : "bad")}>{cur === correct ? "Correct" : "Wrong"}</span>}
        </span>
        <button type="button" className="star" aria-pressed={starred} title="Save for later"
          aria-label={`Save question ${it.n}`} onClick={() => p.onStar(it.key)}>
          <StarIcon />
        </button>
      </div>

      <Rich className="qtext" html={rich(q.q, it.set, !isMCQ)} />
      {showExtra && extra.map((src) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={src} className="qimg" loading="lazy" src={imageUrl(it.set, src)} alt="Question figure" />
      ))}

      <div>
        {isMCQ && (
          <div className="opts">
            {(q.o || it.en.o || []).map((t, i) => {
              const L = "ABCD"[i];
              let cls = "opt";
              if (rev && L === correct) cls += " correct";
              else if (cur === L && cur !== correct) cls += " wrong";
              return (
                <button key={L} type="button" className={cls} disabled={rev} onClick={() => p.onPick(it.key, L)}>
                  <span className="l">{L}</span>
                  <Rich as="span" className="t" html={rich(t, it.set)} />
                </button>
              );
            })}
          </div>
        )}

        <div className="actions">
          {isMCQ ? (
            <>
              {!rev ? (
                <button type="button" className="btn pri" onClick={() => p.onShow(it.key)}><EyeIcon />Show answer</button>
              ) : (
                <span className="ans">Answer: {correct}</span>
              )}
              {rev && <button type="button" className="btn" onClick={() => p.onToggleSol(it.key)}>{isOpen ? "Hide solution" : "Solution"}</button>}
              {((rev && cur) || isShown) && <button type="button" className="btn" onClick={() => p.onRetry(it.key)}>Retry</button>}
            </>
          ) : (
            <button type="button" className="btn pri" onClick={() => p.onToggleSol(it.key)}><EyeIcon />{isOpen ? "Hide solution" : "Show solution"}</button>
          )}
        </div>

        {showSol && (
          <div className="sol">
            <div className="solhead">
              <h4>{!newSol ? "Solution" : viewOld ? "Old solution" : "সমাধান"}</h4>
              {newSol && !noSol && (
                <button type="button" className="btn oldbtn" aria-pressed={viewOld} onClick={() => setShowOld((v) => !v)}>
                  {viewOld ? "New solution" : "Old solution"}
                </button>
              )}
            </div>
            {newSol && !viewOld ? (
              <Rich className="body xsol" html={rich(newSol, it.set)} />
            ) : noSol ? (
              <div className="body none">No solution provided for this question.</div>
            ) : (
              <>
                <Rich className="body" html={rich(parts[0], it.set)} />
                {parts[1] && (
                  <div className="marks">
                    <h4>Marks distribution</h4>
                    <Rich html={rich(parts[1].trim(), it.set)} />
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </article>
  );
});
