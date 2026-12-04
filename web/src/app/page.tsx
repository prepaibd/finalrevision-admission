import Link from "next/link";
import { LandingDemo } from "@/components/LandingDemo";
import { SUBJECTS } from "@/lib/config";

const ROUNDS = [
  { name: "Paper Final", body: "Paper I and Paper II for each subject, kept separate so you revise one paper at a time." },
  { name: "Subject Final", body: "The whole subject in one sitting. Use it when the paper-wise rounds are done." },
  { name: "Weekly", body: "Weekly exam sets. Filter by set and week to pick up exactly where you stopped." },
];

const FEATURES = [
  { h: "English and বাংলা", p: "Switch any question between languages without losing your place." },
  { h: "Solutions beside the answer", p: "Over 1,900 questions carry a written explanation. Reveal it after you commit to an option." },
  { h: "Bookmarks and progress that follow you", p: "Sign in with Google and your picks and saved questions sync across phone and laptop." },
];

export default function Landing() {
  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="brand">
          <span className="logo">LM</span>
          <div><b>Last Moment</b><small>DU final revision</small></div>
        </div>
        <Link href="/study" className="lp-btn sm">Open question bank</Link>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-hero-copy">
            <p className="lp-eyebrow">DU admission · final revision</p>
            <h1>Revise the way the exam asks.</h1>
            <p className="lp-lede">
              3,500+ questions from paper finals, subject finals and weekly exams. Answer them one by one, check the
              solution, and bookmark what to see again.
            </p>
            <div className="lp-cta">
              <Link href="/study" className="lp-btn">Start studying</Link>
              <span className="lp-note">Free to browse. Google sign-in saves your progress.</span>
            </div>
          </div>
          <LandingDemo />
        </section>

        <section className="lp-band" aria-labelledby="subj">
          <h2 id="subj" className="lp-h2">Six subjects, MCQ and written</h2>
          <ul className="lp-subjects">
            {SUBJECTS.map((s) => (
              <li key={s.id} style={{ ["--c" as string]: s.c }}>
                <i className="dot" />{s.name}
              </li>
            ))}
          </ul>
        </section>

        <section className="lp-section" aria-labelledby="rounds">
          <div className="lp-split">
            <h2 id="rounds" className="lp-h2 big">Pick a round,<br />then a subject.</h2>
            <ol className="lp-rounds">
              {ROUNDS.map((r) => (
                <li key={r.name}><b>{r.name}</b><p>{r.body}</p></li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-section tight" aria-label="Features">
          <ul className="lp-feats">
            {FEATURES.map((f) => (
              <li key={f.h}><h3>{f.h}</h3><p>{f.p}</p></li>
            ))}
          </ul>
        </section>

        <section className="lp-final">
          <h2>The exam is close. Open a question.</h2>
          <Link href="/study" className="lp-btn inv">Start studying</Link>
        </section>
      </main>

      <footer className="lp-foot">
        <span>Last Moment · DU final revision</span>
        <span>finalrevision.prepaibd.com</span>
      </footer>
    </div>
  );
}
