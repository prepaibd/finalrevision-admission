import Link from "next/link";
import { LandingDemo } from "@/components/LandingDemo";
import { SUBJECTS } from "@/lib/config";

const ROUNDS = [
  { name: "পেপার ফাইনাল", body: "প্রতিটি বিষয়ের পেপার ১ ও পেপার ২ আলাদা, যাতে একবারে একটি পেপার ঝালাই করতে পারো।" },
  { name: "সাবজেক্ট ফাইনাল", body: "পুরো বিষয় এক বসায়। পেপারভিত্তিক রাউন্ড শেষ হলে এটি দিয়ে যাচাই করো।" },
  { name: "উইকলি", body: "সাপ্তাহিক পরীক্ষার সেট। সেট ও সপ্তাহ বেছে ঠিক যেখানে থেমেছিলে সেখান থেকে শুরু করো।" },
];

const FEATURES = [
  { h: "বাংলা ও English", p: "যেকোনো প্রশ্ন এক ট্যাপে দুই ভাষায় দেখো, জায়গা হারাবে না।" },
  { h: "উত্তরের পাশেই সমাধান", p: "১,৯০০+ প্রশ্নের লিখিত ব্যাখ্যা আছে। অপশন বেছে নেওয়ার পর সমাধান দেখো।" },
  { h: "বুকমার্ক ও অগ্রগতি সব ডিভাইসে", p: "গুগল দিয়ে লগ ইন করলে তোমার উত্তর ও সেভ করা প্রশ্ন ফোন ও ল্যাপটপে মিলে যাবে।" },
];

export default function Landing() {
  return (
    <div className="lp" lang="bn">
      <header className="lp-nav">
        <div className="brand">
          <span className="logo">LM</span>
          <div><b>লাস্ট মোমেন্ট</b><small>ডিইউ ফাইনাল রিভিশন</small></div>
        </div>
        <nav className="lp-auth" aria-label="অ্যাকাউন্ট">
          <Link href="/study" className="lp-btn sm">লগ ইন / সাইন ইন</Link>
          <Link href="/study" className="lp-btn sm solid">ড্যাশবোর্ড</Link>
        </nav>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-hero-copy">
            <p className="lp-eyebrow">ঢাকা বিশ্ববিদ্যালয় ভর্তি · ফাইনাল রিভিশন</p>
            <h1>পরীক্ষা যেভাবে প্রশ্ন করে, সেভাবেই রিভিশন।</h1>
            <p className="lp-lede">
              পেপার ফাইনাল, সাবজেক্ট ফাইনাল ও উইকলি পরীক্ষার ৩,৫০০+ প্রশ্ন। একটি একটি করে উত্তর দাও,
              সমাধান মিলিয়ে নাও, আর পরে দেখার জন্য বুকমার্ক করো।
            </p>
            <div className="lp-cta">
              <Link href="/study" className="lp-btn">পড়া শুরু করো</Link>
              <Link href="/study" className="lp-btn ghost">লগ ইন করো</Link>
              <span className="lp-note">দেখা সম্পূর্ণ ফ্রি। গুগল দিয়ে লগ ইন করলে অগ্রগতি সেভ হবে।</span>
            </div>
          </div>
          <LandingDemo />
        </section>

        <section className="lp-band" aria-labelledby="subj">
          <h2 id="subj" className="lp-h2">ছয়টি বিষয়, MCQ ও লিখিত</h2>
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
            <h2 id="rounds" className="lp-h2 big">আগে রাউন্ড,<br />তারপর বিষয়।</h2>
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
          <h2>পরীক্ষা কাছেই। একটি প্রশ্ন খুলে বসো।</h2>
          <Link href="/study" className="lp-btn inv">পড়া শুরু করো</Link>
        </section>
      </main>

      <footer className="lp-foot">
        <span>লাস্ট মোমেন্ট · ডিইউ ফাইনাল রিভিশন</span>
        <span>finalrevision.prepaibd.com</span>
      </footer>
    </div>
  );
}
