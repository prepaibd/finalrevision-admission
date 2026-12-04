export type Lang = "en" | "bn";
export type QType = "MCQ" | "Written";

/** One question as stored in the question bank (short keys keep the payload small). */
export interface Q {
  n: number;
  q: string;
  o?: string[];
  a?: string;
  s?: string;
  /** new step-by-step solution (Bangla only; see docs/SOLUTIONS_GUIDE.md); shown instead of `s` */
  x?: string;
  im?: string[];
}
export type Exam = Record<string, { en: Q[]; bn: Q[] }>;
export interface SetNode {
  _course?: string;
  _subj?: Record<string, string>;
  MCQ?: Exam;
  Written?: Exam;
}
export type Bank = Record<string, SetNode>;

export interface Item {
  key: string;
  set: string;
  setLabel: string;
  setRank: number;
  type: QType;
  subj: string;
  cat: string;
  catRank: number;
  week: string;
  examShort: string;
  paper: string;
  paperRank: number;
  n: number;
  en: Q;
  bn: Q;
}

/** question key -> {p: picked option letter, b: bookmarked} */
export type Prog = Record<string, { p?: string; b?: boolean }>;

export interface UiState {
  subj: string;
  type: QType;
  cat: string;
  papers: string[];
  sets: string[];
  weeks: string[];
  savedView: boolean;
  lang: Lang;
  q: string;
  status: string;
  img: boolean;
  sol: boolean;
  reveal: boolean;
  theme: "light" | "dark";
}

export interface User {
  id: string;
  email: string;
  name: string;
  picture: string;
}
