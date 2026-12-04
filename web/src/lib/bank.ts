import { CAT, SUBJ, SUBJECTS, TYPES } from "./config";
import type { Bank, Item, Q, QType } from "./types";

const isF = (set: string) => String(set).startsWith("F");

export const setLabelOf = (set: string) =>
  set === "FA" ? "Attempted" : isF(set) ? "Set " + String(set).slice(1) : "Set " + set;

export const setRankOf = (set: string) => {
  if (set === "FA") return 99;
  const num = parseInt(String(set).replace(/^F/, ""), 10);
  return Number.isNaN(num) ? 50 : num;
};

export function paperInfo(examShort: string): { label: string; rank: number } {
  const rest = examShort.replace(/^Paper Final\s*/i, "").trim();
  if (!rest) return { label: "Paper Final", rank: 0 };
  const m = rest.match(/^(I|II|III|\d+)(\s*·.*)?$/i);
  if (m) {
    const tok = m[1].toUpperCase();
    const r = tok === "I" ? 1 : tok === "II" ? 2 : tok === "III" ? 3 : parseInt(tok, 10) || 10;
    return { label: "Paper " + tok + (m[2] || ""), rank: r };
  }
  return { label: rest, rank: 20 };
}

/** Flatten the question bank into one sorted list of items. */
export function buildItems(D: Bank): Item[] {
  const ALL: Item[] = [];
  for (const set of Object.keys(D)) {
    const node = D[set];
    const f = isF(set);
    const sLabel = setLabelOf(set);
    const sRank = setRankOf(set);
    for (const type of TYPES) {
      const bucket = node[type] || {};
      for (const w of Object.keys(bucket)) {
        const { en, bn } = bucket[w];
        const examShort = f ? w.split(" · ").slice(1).join(" · ") || w : `Week ${w}`;
        const cat = !f ? "sets" : /Subject Final/i.test(w) ? "subject_final" : "paper_final";
        const pInfo = cat === "paper_final" ? paperInfo(examShort) : { label: "", rank: 0 };
        en.forEach((q, i) => {
          const sid = f
            ? node._subj?.[w]
            : SUBJECTS.find((s) => {
                const r = type === "MCQ" ? s.mcq : s.wr;
                return q.n >= r[0] && q.n <= r[1];
              })?.id;
          if (!sid || !SUBJ[sid]) return;
          ALL.push({
            key: `${set}|${type}|${w}|${q.n}`, // also the key under which progress is stored
            set, setLabel: sLabel, setRank: sRank,
            type: type as QType, subj: sid, cat, catRank: CAT[cat].rank,
            week: w, examShort,
            paper: pInfo.label, paperRank: pInfo.rank,
            n: q.n, en: q, bn: (bn && bn[i]) || q,
          });
        });
      }
    }
  }
  ALL.sort((a, b) => {
    if (a.catRank !== b.catRank) return a.catRank - b.catRank;
    if (a.cat === "sets") {
      if (a.setRank !== b.setRank) return a.setRank - b.setRank;
      if (a.week !== b.week) return a.week.localeCompare(b.week);
      if (SUBJ[a.subj].rank !== SUBJ[b.subj].rank) return SUBJ[a.subj].rank - SUBJ[b.subj].rank;
      return a.n - b.n;
    }
    if (SUBJ[a.subj].rank !== SUBJ[b.subj].rank) return SUBJ[a.subj].rank - SUBJ[b.subj].rank;
    if (a.paperRank !== b.paperRank) return a.paperRank - b.paperRank;
    if (a.paper !== b.paper) return a.paper.localeCompare(b.paper);
    if (a.setRank !== b.setRank) return a.setRank - b.setRank;
    return a.n - b.n;
  });
  return ALL;
}

export const hasImg = (it: Item) =>
  (it.en.im && it.en.im.length > 0) || /\[image:\s*images/.test((it.en.q || "") + (it.en.s || ""));

export const plain = (q: Q) => ((q.q || "") + " " + (q.o || []).join(" ")).replace(/\[image:[^\]]*\]/g, "");

/* ---------- rich text ---------- */
export const esc = (s: string) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Question figures live in content/media/{w1,w2,final}/ and are served by nginx at /media/. */
export const imageUrl = (set: string, p: string) =>
  `/media/${isF(set) ? "final" : "w" + set}/${encodeURI(p.trim().replace(/^images\//, ""))}`;

/** Escape, then turn [image: path] markers into <img>. Everything user-visible is escaped first. */
export function rich(raw: string | undefined, set: string, sub = false): string {
  let s = esc(raw || "");
  s = s.replace(/\[image:\s*#?\s*\]/g, "");
  s = s.replace(
    /\[image:\s*([^\]\s][^\]]*)\]/g,
    (_, p: string) => `<img class="qimg" loading="lazy" src="${imageUrl(set, p)}" alt="Question figure">`,
  );
  if (sub) s = s.replace(/(\(\d+\))\s+(\([bcdবগঘ]\)|\([খ]\))/g, "$1\n$2");
  return s;
}

export function unlinkedImages(q: Q): string[] {
  const txt = (q.q || "") + (q.s || "") + (q.o || []).join("");
  return (q.im || []).filter((p) => !txt.includes(p));
}

