"use client";
import type { CSSProperties } from "react";
import { CATS, SUBJECTS, TYPES } from "@/lib/config";
import { countOf } from "@/lib/query";
import { ChevIcon, LogoutIcon, MoonIcon, StarIcon } from "./Icons";
import type { Item, Prog, UiState, User } from "@/lib/types";

interface Props {
  S: UiState;
  items: Item[];
  prog: Prog;
  savedCount: number;
  user: User;
  syncError: boolean;
  commit: (fn: (s: UiState) => UiState, keepScroll?: boolean) => void;
  tweak: (fn: (s: UiState) => UiState) => void;
  closeNav: () => void;
  onSignOut: () => void;
}

const WRITTEN_BAD = ["unattempted", "correct", "wrong"];
const reset = { papers: [], sets: [], weeks: [] };

export function Sidebar({ S, items, prog, savedCount, user, syncError, commit, tweak, closeNav, onSignOut }: Props) {
  const subject = (id: string, name: string, color: string) => {
    const tot = countOf(items, prog, id, null, "all", false);
    const open = !S.savedView && S.subj === id;
    return (
      <div key={id} className={"subj" + (open ? " open active" : "")} style={{ "--c": color } as CSSProperties}>
        <button type="button" className="row" aria-expanded={open}
          onClick={() => commit((s) => ({ ...s, savedView: false, subj: id, ...reset, status: s.status === "bookmarked" ? "all" : s.status }))}>
          <span className="dot" /><span className="nm">{name}</span><span className="ct">{tot}</span><ChevIcon />
        </button>
        <div className="kids">
          {TYPES.map((t) => {
            const tOpen = open && S.type === t;
            return (
              <div key={t} className={"type-node" + (tOpen ? " open active" : "")}>
                <button type="button" className="kid" aria-expanded={tOpen}
                  onClick={() => commit((s) => ({ ...s, savedView: false, subj: id, type: t, ...reset,
                    status: t === "Written" && WRITTEN_BAD.includes(s.status) ? "all" : s.status }))}>
                  <span className="nm">{t}</span><span className="ct">{countOf(items, prog, id, t, "all", false)}</span><ChevIcon />
                </button>
                <div className="leaves">
                  {CATS.map((c) => {
                    const n = countOf(items, prog, id, t, c.id, false);
                    const disabled = n === 0;
                    return (
                      <button key={c.id} type="button" className="leaf" aria-current={tOpen && S.cat === c.id ? "true" : undefined}
                        aria-disabled={disabled ? "true" : undefined}
                        onClick={() => {
                          if (disabled) return;
                          commit((s) => ({ ...s, savedView: false, subj: id, type: t, cat: c.id, ...reset,
                            status: t === "Written" && WRITTEN_BAD.includes(s.status) ? "all" : s.status }));
                          closeNav();
                        }}>
                        <span>{c.name}</span><span className="ct">{n}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <aside className="side" id="side" aria-label="Study navigation">
      <div className="brand">
        <div className="logo" aria-hidden="true">LM</div>
        <div><b>Last Moment</b><small>Subject › Format › Exam</small></div>
      </div>
      <div>
        <div className="lbl">Preparation Path</div>
        <nav aria-label="Subjects">
          {SUBJECTS.map((s) => subject(s.id, s.name, s.c))}
          <div className="tree-sep" />
          {subject("all", "All Subjects", "var(--ink)")}
        </nav>
      </div>
      <div className="sidefoot">
        <button type="button" className="sidebtn" aria-pressed={S.savedView}
          onClick={() => {
            commit((s) => {
              if (!s.savedView) {
                let type = s.type;
                if (countOf(items, prog, "all", type, "all", true) === 0) {
                  const other = type === "MCQ" ? "Written" : "MCQ";
                  if (countOf(items, prog, "all", other, "all", true) > 0) type = other;
                }
                return { ...s, savedView: true, subj: "all", cat: "all", ...reset, type, status: s.status === "bookmarked" ? "all" : s.status };
              }
              return { ...s, savedView: false, subj: s.subj === "all" ? "physics" : s.subj };
            });
            closeNav();
          }}>
          <StarIcon />Saved questions<span className="ct">{savedCount}</span>
        </button>
        <button type="button" className="sidebtn" onClick={() => tweak((s) => ({ ...s, theme: s.theme === "dark" ? "light" : "dark" }))}>
          <MoonIcon /><span>{S.theme === "dark" ? "Light mode" : "Dark mode"}</span>
        </button>
        <div className="userchip">
          {user.picture ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.picture} alt="" referrerPolicy="no-referrer" />
          ) : (
            <span className="ava" aria-hidden="true">{(user.name || user.email)[0].toUpperCase()}</span>
          )}
          <div className="who"><b>{user.name || user.email}</b><small>{user.email}</small></div>
        </div>
        {syncError && <div className="sync-warn" role="status">Offline — changes will sync when reconnected.</div>}
        <button type="button" className="sidebtn" onClick={onSignOut}><LogoutIcon />Sign out</button>
      </div>
    </aside>
  );
}
