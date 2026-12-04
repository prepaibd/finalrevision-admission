"use client";
import { useState } from "react";

const Q = {
  en: {
    q: "What is the ratio of circumference and diameter of a circle?",
    o: ["Perimeter of polygon", "Diameter of circle", "Constant", "Inversely proportional"],
    s: "The ratio of circumference to diameter is π, which is a constant.",
  },
  bn: {
    q: "বৃত্তের পরিধি ও ব্যাসের অনুপাত কোনটি?",
    o: ["বহুভুজের পরিসীমা", "বৃত্তের ব্যাস", "ধ্রুবক", "ব্যস্তানুপাতিক"],
    s: "বৃত্তের পরিধি ও ব্যাসের অনুপাত π, যা একটি ধ্রুবক।",
  },
};
const ANSWER = 2;
const L = ["A", "B", "C", "D"];

export function LandingDemo() {
  const [lang, setLang] = useState<"en" | "bn">("en");
  const [pick, setPick] = useState<number | null>(null);
  const d = Q[lang];
  const right = pick === ANSWER;

  return (
    <figure className="lp-demo" aria-label="Interactive sample question">
      <div className="lp-demo-head">
        <span className="lp-demo-tag"><i style={{ background: "oklch(.56 .18 295)" }} />Math · MCQ</span>
        <div className="seg" role="group" aria-label="Language">
          <button aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
          <button aria-pressed={lang === "bn"} onClick={() => setLang("bn")} lang="bn">বাং</button>
        </div>
      </div>
      <p className="lp-demo-q" lang={lang === "bn" ? "bn" : "en"}>{d.q}</p>
      <div className="lp-opts" role="group" aria-label="Options">
        {d.o.map((o, i) => {
          const state = pick === null ? "" : i === ANSWER ? "ok" : i === pick ? "bad" : "dim";
          return (
            <button key={i} className={`lp-opt ${state}`} disabled={pick !== null} onClick={() => setPick(i)}>
              <b>{L[i]}</b><span lang={lang === "bn" ? "bn" : "en"}>{o}</span>
            </button>
          );
        })}
      </div>
      <div className="lp-sol" aria-live="polite">
        {pick === null ? (
          <span className="lp-hint">Pick an option. This is how every question works.</span>
        ) : (
          <>
            <strong className={right ? "ok" : "bad"}>{right ? "Correct" : `Not quite. The answer is ${L[ANSWER]}.`}</strong>
            <span lang={lang === "bn" ? "bn" : "en"}>{d.s}</span>
            <button className="link" onClick={() => setPick(null)}>Try again</button>
          </>
        )}
      </div>
    </figure>
  );
}
