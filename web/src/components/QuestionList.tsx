"use client";
import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { PAGE, SUBJ } from "@/lib/config";
import { groupKeyOf, groupTitleOf } from "@/lib/query";
import { QuestionCard, type CardProps } from "./QuestionCard";
import type { Item, Prog, UiState } from "@/lib/types";

type Handlers = Pick<CardProps, "onPick" | "onStar" | "onShow" | "onToggleSol" | "onRetry">;

interface Props extends Handlers {
  items: Item[];
  S: UiState;
  prog: Prog;
  shown: Set<string>;
  solOpen: Set<string>;
}

/** Renders PAGE cards at a time and loads more as the sentinel nears the viewport. */
export function QuestionList({ items, S, prog, shown, solOpen, ...h }: Props) {
  const [count, setCount] = useState(PAGE);
  const sentinel = useRef<HTMLDivElement>(null);
  const more = count < items.length;

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more) return;
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) setCount((c) => c + PAGE); }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, count]);

  if (!items.length) {
    return (
      <div className="empty">
        <b>{S.savedView ? "No saved questions in this view" : "No questions match"}</b>
        {S.savedView ? "Bookmark any question with the star button to collect it here." : "Try clearing a filter or searching something else."}
      </div>
    );
  }

  const groupCounts = new Map<string, number>();
  for (const it of items) { const g = groupKeyOf(it, S); groupCounts.set(g, (groupCounts.get(g) || 0) + 1); }

  return (
    <>
      {items.slice(0, count).map((it, i) => {
        const g = groupKeyOf(it, S);
        const header = i === 0 || groupKeyOf(items[i - 1], S) !== g;
        const n = groupCounts.get(g) || 0;
        return (
          <Fragment key={it.key}>
            {header && (
              <div className="divider" style={{ "--c": SUBJ[it.subj].c } as CSSProperties}>
                <span className="dot" />
                {groupTitleOf(it, S)}
                <span className="dct">{n} Q{n === 1 ? "" : "s"}</span>
              </div>
            )}
            <QuestionCard it={it} lang={S.lang} reveal={S.reveal} entry={prog[it.key]}
              isShown={shown.has(it.key)} isOpen={solOpen.has(it.key)} {...h} />
          </Fragment>
        );
      })}
      <div ref={sentinel} style={{ height: 1 }} />
    </>
  );
}
