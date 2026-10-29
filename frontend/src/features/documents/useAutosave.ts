import { useCallback, useEffect, useRef, useState } from "react";
import { setDirty } from "@/lib/unsavedGuard";

export type SaveState = "saved" | "saving" | "unsaved" | "error";

interface Options<T> {
  value: T;
  save: (value: T) => Promise<unknown>;
  delayMs?: number;
  retryMs?: number;
  enabled?: boolean;
}

/** Debounced autosave with retry on failure and a beforeunload guard. The initial value counts as saved. */
export function useAutosave<T>({ value, save, delayMs = 1500, retryMs = 5000, enabled = true }: Options<T>) {
  const [state, setState] = useState<SaveState>("saved");
  const saved = useRef(JSON.stringify(value));
  const latest = useRef(value);
  const saveRef = useRef(save);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const inflight = useRef<Promise<void> | null>(null);
  latest.current = value;
  saveRef.current = save;

  const flush = useCallback(async (): Promise<void> => {
    clearTimeout(timer.current);
    if (inflight.current) await inflight.current;
    const snapshot = latest.current;
    const serialized = JSON.stringify(snapshot);
    if (serialized === saved.current) {
      setState("saved");
      return;
    }
    setState("saving");
    const run = (async () => {
      try {
        await saveRef.current(snapshot);
        saved.current = serialized;
        setState(JSON.stringify(latest.current) === serialized ? "saved" : "unsaved");
      } catch {
        setState("error");
        timer.current = setTimeout(() => void flush(), retryMs);
      }
    })();
    inflight.current = run;
    await run;
    inflight.current = null;
  }, [retryMs]);

  useEffect(() => {
    if (!enabled) return;
    if (JSON.stringify(value) === saved.current) return;
    setState((s) => (s === "error" ? s : "unsaved"));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), delayMs);
  }, [value, delayMs, flush, enabled]);

  useEffect(() => {
    setDirty(state !== "saved");
  }, [state]);

  // leaving the editor (in-app navigation) must not drop edits still waiting for the debounce or a retry
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      setDirty(false);
      if (JSON.stringify(latest.current) !== saved.current) void saveRef.current(latest.current).catch(() => {});
    },
    [],
  );

  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (JSON.stringify(latest.current) !== saved.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);

  /** Treat `v` as the persisted baseline (after a reload, restore or regeneration). */
  const reset = useCallback((v: T) => {
    clearTimeout(timer.current);
    saved.current = JSON.stringify(v);
    latest.current = v;
    setState("saved");
  }, []);

  return { state, saveNow: flush, reset };
}
