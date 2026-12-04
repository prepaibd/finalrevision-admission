"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";
import type { Prog } from "./types";

type Entry = { p?: string; b?: boolean };
type Change = { p: string | null; b: boolean } | null;

const FLUSH_MS = 800;
const CHUNK = 1500; // the API accepts up to 2000 keys per request

function toChange(e: Entry | undefined): Change {
  return e && (e.p || e.b) ? { p: e.p ?? null, b: !!e.b } : null;
}

/**
 * Answers and bookmarks. The server copy is the source of truth; every edit is applied locally at once and
 * sent in the background as the absolute state of each touched question (so retries and reordering are safe).
 */
export function useProgress(initial: Prog, initialDirty: string[], onSignedOut: () => void) {
  const [prog, setProg] = useState<Prog>(initial);
  const progRef = useRef(prog);
  const dirty = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef(false);
  const [syncError, setSyncErrorState] = useState(false);
  const syncErrorRef = useRef(false);
  const setSyncError = (v: boolean) => { syncErrorRef.current = v; setSyncErrorState(v); };
  const signedOut = useRef(onSignedOut);
  const flushRef = useRef<(keepalive?: boolean) => Promise<void>>(async () => {});
  useEffect(() => { signedOut.current = onSignedOut; });

  const flush = useCallback(async (keepalive = false) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (inflight.current || dirty.current.size === 0) return;
    const keys = [...dirty.current].slice(0, CHUNK);
    const changes: Record<string, Change> = {};
    for (const k of keys) changes[k] = toChange(progRef.current[k]);
    inflight.current = true;
    try {
      await api("/me/progress", { body: { changes }, keepalive });
      for (const k of keys) if (JSON.stringify(toChange(progRef.current[k])) === JSON.stringify(changes[k])) dirty.current.delete(k);
      setSyncError(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) signedOut.current();
      else {
        setSyncError(true);
        timer.current = setTimeout(() => void flushRef.current(), 5000); // retry later; nothing is lost
      }
    } finally {
      inflight.current = false;
    }
    if (dirty.current.size && !timer.current) timer.current = setTimeout(() => void flushRef.current(), FLUSH_MS);
  }, []);
  useEffect(() => { flushRef.current = flush; }, [flush]);

  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), FLUSH_MS);
  }, [flush]);

  /** Apply `fn` to one question's entry (return undefined to clear it). */
  const edit = useCallback((key: string, fn: (e: Entry) => Entry | undefined) => {
    const next = { ...progRef.current };
    const e = fn({ ...(next[key] ?? {}) });
    if (e && (e.p || e.b)) next[key] = e;
    else delete next[key];
    progRef.current = next;
    setProg(next);
    dirty.current.add(key);
    schedule();
  }, [schedule]);

  /** Clear the answers (not bookmarks) of many questions at once. */
  const clearAnswers = useCallback((keys: string[]) => {
    const next = { ...progRef.current };
    for (const k of keys) {
      if (!next[k]) continue;
      const { p: _drop, ...rest } = next[k];
      void _drop;
      if (rest.b) next[k] = rest;
      else delete next[k];
      dirty.current.add(k);
    }
    progRef.current = next;
    setProg(next);
    schedule();
  }, [schedule]);

  useEffect(() => {
    if (initialDirty.length) {
      initialDirty.forEach((k) => dirty.current.add(k));
      schedule();
    }
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush(true);
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide as never);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide as never);
      void flush(true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Send everything still pending (used before sign-out, while the session cookie is still valid). */
  const flushAll = useCallback(async () => {
    for (let i = 0; i < 20 && (dirty.current.size || inflight.current); i++) {
      if (inflight.current) await new Promise((r) => setTimeout(r, 100));
      else await flush();
      if (syncErrorRef.current) break;
    }
  }, [flush]);

  return { prog, progRef, edit, clearAnswers, syncError, flushAll };
}

/**
 * One-time import of progress saved by the old single-file site (localStorage "lm_prog") into a brand-new
 * account (nothing on the server yet). Returns the progress to start from and the keys that still need sending.
 */
export function withLegacyImport(server: Prog, userId: string): { prog: Prog; dirty: string[] } {
  const flag = "fr_imported_" + userId;
  if (Object.keys(server).length > 0 || localStorage.getItem(flag)) return { prog: server, dirty: [] };
  localStorage.setItem(flag, "1");
  try {
    const old = JSON.parse(localStorage.getItem("lm_prog") || "null") as Prog | null;
    if (!old || typeof old !== "object") return { prog: server, dirty: [] };
    const next: Prog = {};
    for (const [k, v] of Object.entries(old)) {
      if (v && (v.p || v.b)) next[k] = { ...(v.p ? { p: v.p } : {}), ...(v.b ? { b: true } : {}) };
    }
    return { prog: next, dirty: Object.keys(next) };
  } catch {
    return { prog: server, dirty: [] };
  }
}
