"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FieldValues, UseFormReset, UseFormWatch } from "react-hook-form";

/**
 * Draft autosave for long editor forms (pages, blog posts).
 *
 * Every 10 seconds the current react-hook-form values are written to
 * localStorage so typed text survives a reload, crash or accidental
 * navigation. Nothing is sent to the API: the user still presses Save.
 */
export const DRAFT_AUTOSAVE_INTERVAL_MS = 10_000;

const STORAGE_PREFIX = "ft:form-draft";

interface StoredDraft {
  savedAt: number;
  values: Record<string, unknown>;
  extra?: Record<string, unknown>;
}

export interface DraftAutosaveState {
  /** Timestamp of the last local snapshot, null when nothing is stored. */
  savedAt: number | null;
  /** True when a snapshot exists in localStorage for this scope. */
  hasDraft: boolean;
  /** Write the current values immediately. */
  flush: () => void;
  /** Load the stored snapshot back into the form. */
  restore: () => boolean;
  /** Remove the stored snapshot. */
  discard: () => void;
}

interface UseDraftAutosaveOptions<T extends FieldValues> {
  /** Unique key for the record being edited, e.g. `page:new` or `blog:12`. */
  scopeKey: string;
  watch: UseFormWatch<T>;
  reset: UseFormReset<T>;
  /** Values kept outside react-hook-form (e.g. a comma separated tag input). */
  getExtra?: () => Record<string, unknown>;
  applyExtra?: (extra: Record<string, unknown>) => void;
  enabled?: boolean;
}

function readDraft(key: string): StoredDraft | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDraft;
    if (!parsed || typeof parsed !== "object" || !parsed.values) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function useDraftAutosave<T extends FieldValues>({
  scopeKey,
  watch,
  reset,
  getExtra,
  applyExtra,
  enabled = true,
}: UseDraftAutosaveOptions<T>): DraftAutosaveState {
  const key = `${STORAGE_PREFIX}:${scopeKey}`;
  const lastSerializedRef = useRef("");
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [hasDraft, setHasDraft] = useState(false);

  // Kept in refs so inline callbacks do not re-create the autosave interval.
  const getExtraRef = useRef(getExtra);
  const applyExtraRef = useRef(applyExtra);

  useEffect(() => {
    getExtraRef.current = getExtra;
    applyExtraRef.current = applyExtra;
  }, [applyExtra, getExtra]);

  const flush = useCallback(() => {
    if (!enabled) return;
    const values = watch() as Record<string, unknown>;
    const extra = getExtraRef.current?.() ?? {};
    if (Object.keys(values).length === 0) return;

    const serialized = JSON.stringify({ values, extra });
    if (serialized === lastSerializedRef.current) return;

    const draft: StoredDraft = { savedAt: Date.now(), values, extra };
    try {
      window.localStorage.setItem(key, JSON.stringify(draft));
      lastSerializedRef.current = serialized;
      setSavedAt(draft.savedAt);
      setHasDraft(true);
    } catch {
      // Storage full or blocked (private mode) — autosave is best effort.
    }
  }, [enabled, key, watch]);

  useEffect(() => {
    let active = true;

    // Deferred so the stored draft never causes a hydration mismatch.
    const loadTimer = window.setTimeout(() => {
      if (!active) return;
      const stored = readDraft(key);
      lastSerializedRef.current = stored
        ? JSON.stringify({ values: stored.values, extra: stored.extra ?? {} })
        : "";
      setSavedAt(stored?.savedAt ?? null);
      setHasDraft(Boolean(stored));
    }, 0);

    const autosaveTimer = window.setInterval(flush, DRAFT_AUTOSAVE_INTERVAL_MS);
    const handleBeforeUnload = () => flush();
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      active = false;
      window.clearTimeout(loadTimer);
      window.clearInterval(autosaveTimer);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [flush, key]);

  const restore = useCallback(() => {
    const stored = readDraft(key);
    if (!stored) return false;
    reset(stored.values as T, { keepDefaultValues: true });
    if (stored.extra) applyExtraRef.current?.(stored.extra);
    lastSerializedRef.current = JSON.stringify({
      values: stored.values,
      extra: stored.extra ?? {},
    });
    setSavedAt(stored.savedAt);
    setHasDraft(true);
    return true;
  }, [key, reset]);

  const discard = useCallback(() => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
    lastSerializedRef.current = "";
    setSavedAt(null);
    setHasDraft(false);
  }, [key]);

  return { savedAt, hasDraft, flush, restore, discard };
}
