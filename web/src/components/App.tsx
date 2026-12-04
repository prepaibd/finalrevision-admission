"use client";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { withLegacyImport } from "@/lib/progress";
import type { Bank, Prog, User } from "@/lib/types";
import { LoginScreen } from "./LoginScreen";
import Study from "./Study";

type Loaded = { bank: Bank; prog: Prog; dirty: string[] };

/** After sign-in: fetch the question bank and the user's saved progress, then show the study screen. */
function Workspace({ user, onSignOut, onExpired }: { user: User; onSignOut: () => void; onExpired: () => void }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [err, setErr] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let dead = false;
    Promise.all([api<Bank>("/content"), api<{ data: Prog }>("/me/progress")])
      .then(([bank, p]) => {
        if (dead) return;
        const { prog, dirty } = withLegacyImport(p.data, user.id);
        setData({ bank, prog, dirty });
      })
      .catch((e) => {
        if (dead) return;
        if (e instanceof ApiError && e.status === 401) onExpired();
        else setErr("Could not load the questions. Check your connection and try again.");
      });
    return () => { dead = true; };
  }, [user.id, attempt, onExpired]);

  if (err) {
    return (
      <div className="loading full" role="alert">
        <div style={{ textAlign: "center" }}>
          <p>{err}</p>
          <button type="button" className="btn pri" onClick={() => { setErr(""); setAttempt((a) => a + 1); }}>Try again</button>
        </div>
      </div>
    );
  }
  if (!data) return <div className="loading full" role="status">Loading questions…</div>;
  return <Study bank={data.bank} user={user} initialProg={data.prog} initialDirty={data.dirty} onSignOut={onSignOut} onExpired={onExpired} />;
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined); // undefined = still checking

  useEffect(() => {
    api<{ user: User }>("/me").then((r) => setUser(r.user)).catch(() => setUser(null));
  }, []);

  const signOut = useCallback(() => {
    api("/auth/logout", { method: "POST", body: {} }).catch(() => {}).finally(() => setUser(null));
  }, []);
  const sessionEnded = useCallback(() => setUser(null), []);

  if (user === undefined) return <div className="loading full" role="status">Loading…</div>;
  if (user === null) return <LoginScreen onSignedIn={setUser} />;
  return <Workspace user={user} onSignOut={signOut} onExpired={sessionEnded} />;
}
