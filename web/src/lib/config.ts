export interface Subject {
  id: string;
  name: string;
  c: string;
  mcq: [number, number];
  wr: [number, number];
}

export const SUBJECTS: Subject[] = [
  { id: "physics", name: "Physics", c: "oklch(.58 .16 255)", mcq: [1, 15], wr: [1, 4] },
  { id: "chemistry", name: "Chemistry", c: "oklch(.6 .12 195)", mcq: [16, 30], wr: [5, 8] },
  { id: "math", name: "Math", c: "oklch(.56 .18 295)", mcq: [31, 45], wr: [9, 12] },
  { id: "biology", name: "Biology", c: "oklch(.58 .15 145)", mcq: [46, 60], wr: [13, 16] },
  { id: "bangla", name: "Bangla", c: "oklch(.66 .16 55)", mcq: [61, 75], wr: [17, 19] },
  { id: "english", name: "English", c: "oklch(.6 .19 355)", mcq: [76, 90], wr: [20, 22] },
];
export const SUBJ: Record<string, Subject & { rank: number }> = Object.fromEntries(
  SUBJECTS.map((s, i) => [s.id, { ...s, rank: i }]),
);

export const TYPES = ["MCQ", "Written"] as const;

export const CATS = [
  { id: "paper_final", name: "Paper Final", rank: 0 },
  { id: "subject_final", name: "Subject Final", rank: 1 },
  { id: "sets", name: "Weekly", rank: 2 },
] as const;
export const CAT: Record<string, (typeof CATS)[number]> = Object.fromEntries(CATS.map((c) => [c.id, c]));

export const PAGE = 20;
