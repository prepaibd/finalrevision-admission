"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";

interface GoogleId {
  initialize(cfg: { client_id: string; callback: (r: { credential: string }) => void; auto_select?: boolean }): void;
  renderButton(el: HTMLElement, opts: Record<string, unknown>): void;
}
declare global {
  interface Window { google?: { accounts: { id: GoogleId } } }
}

const GSI = "https://accounts.google.com/gsi/client";

function loadGsi(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts) return resolve();
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GSI}"]`);
    const s = existing ?? Object.assign(document.createElement("script"), { src: GSI, async: true, defer: true });
    s.addEventListener("load", () => resolve());
    s.addEventListener("error", () => reject(new Error("Could not load Google sign-in")));
    if (!existing) document.head.appendChild(s);
  });
}

export function LoginScreen({ onSignedIn }: { onSignedIn: (u: User) => void }) {
  const btn = useRef<HTMLDivElement>(null);
  const [cfg, setCfg] = useState<{ google_client_id: string; dev_login: boolean } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");

  useEffect(() => {
    api<{ google_client_id: string; dev_login: boolean }>("/auth/config").then(setCfg).catch(() => setErr("Cannot reach the server. Please try again."));
  }, []);

  useEffect(() => {
    if (!cfg?.google_client_id) return;
    let dead = false;
    loadGsi().then(() => {
      if (dead || !btn.current || !window.google) return;
      window.google.accounts.id.initialize({
        client_id: cfg.google_client_id,
        callback: async ({ credential }) => {
          setBusy(true); setErr("");
          try {
            const r = await api<{ user: User }>("/auth/google", { body: { id_token: credential } });
            onSignedIn(r.user);
          } catch (e) {
            setErr(e instanceof Error ? e.message : "Sign-in failed.");
            setBusy(false);
          }
        },
      });
      window.google.accounts.id.renderButton(btn.current, { theme: "outline", size: "large", shape: "pill", text: "continue_with", width: 300 });
    }).catch((e) => setErr(e.message));
    return () => { dead = true; };
  }, [cfg, onSignedIn]);

  const devLogin = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await api<{ user: User }>("/auth/dev-login", { body: { email } });
      onSignedIn(r.user);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Sign-in failed.");
      setBusy(false);
    }
  };

  return (
    <div className="gate">
      <div className="gate-card">
        <div className="logo" aria-hidden="true">LM</div>
        <h1>Last Moment</h1>
        <p>DU admission final revision. Sign in to open the question bank and keep your progress on every device.</p>
        {cfg?.google_client_id && <div className="gbtn" ref={btn} aria-busy={busy} />}
        {cfg && !cfg.google_client_id && !cfg.dev_login && <p className="err">Google sign-in is not configured on this server.</p>}
        {cfg?.dev_login && (
          <>
            <div className="devtag">Local testing only</div>
            <form onSubmit={devLogin}>
              <input type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email for test sign-in" />
              <button type="submit" className="btn pri" disabled={busy}>Sign in</button>
            </form>
          </>
        )}
        {err && <div className="err" role="alert">{err}</div>}
        <div className="note">We only use your Google name, email and photo to save your progress.</div>
      </div>
    </div>
  );
}
