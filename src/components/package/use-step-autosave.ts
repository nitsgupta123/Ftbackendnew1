"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

/**
 * Field-level autosave for the add-package step forms.
 *
 * Every 10 seconds the named fields of the visible step are snapshotted into
 * localStorage (and flushed when the step changes), so a long form never loses
 * typed text even when the step cannot be saved to the API yet.
 */
export const AUTOSAVE_INTERVAL_MS = 10_000;

const STORAGE_PREFIX = "ft:add-package:autosave";

type FieldValue = string | boolean;
type FieldSnapshot = Record<string, FieldValue | FieldValue[]>;

interface StoredSnapshot {
  savedAt: number;
  values: FieldSnapshot;
}

function storageKey(scopeKey: string, step: number) {
  return `${STORAGE_PREFIX}:${scopeKey}:${step}`;
}

function isFormField(
  node: Element
): node is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement {
  return (
    node instanceof HTMLInputElement ||
    node instanceof HTMLTextAreaElement ||
    node instanceof HTMLSelectElement
  );
}

function collectFields(root: HTMLElement): FieldSnapshot {
  const values: FieldSnapshot = {};
  const fields = root.querySelectorAll("input[name], textarea[name], select[name]");

  fields.forEach((node) => {
    if (!isFormField(node)) return;
    const name = node.name;
    if (!name) return;

    if (node instanceof HTMLInputElement) {
      const type = node.type;
      if (
        type === "file" ||
        type === "password" ||
        type === "submit" ||
        type === "button" ||
        type === "reset"
      ) {
        return;
      }
      if (type === "checkbox") {
        const existing = values[name];
        if (Array.isArray(existing)) {
          if (node.checked) existing.push(node.value);
          return;
        }
        if (typeof existing === "boolean") {
          values[name] = node.checked ? [node.value] : [];
          return;
        }
        values[name] = node.checked;
        return;
      }
      if (type === "radio") {
        if (node.checked) values[name] = node.value;
        return;
      }
    }

    values[name] = node.value;
  });

  return values;
}

function setNativeValue(
  node: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
  value: string
) {
  const descriptor = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(node),
    "value"
  );
  descriptor?.set?.call(node, value);
  node.dispatchEvent(new Event("input", { bubbles: true }));
  node.dispatchEvent(new Event("change", { bubbles: true }));
}

function applySnapshot(root: HTMLElement, values: FieldSnapshot): number {
  let applied = 0;

  Object.entries(values).forEach(([name, value]) => {
    const nodes = Array.from(
      root.querySelectorAll(`[name="${CSS.escape(name)}"]`)
    ).filter(isFormField);

    nodes.forEach((node) => {
      if (node instanceof HTMLInputElement) {
        if (node.type === "checkbox") {
          const wanted = Array.isArray(value)
            ? value.includes(node.value)
            : Boolean(value);
          if (node.checked !== wanted) {
            node.checked = wanted;
            node.dispatchEvent(new Event("change", { bubbles: true }));
            applied += 1;
          }
          return;
        }
        if (node.type === "radio") {
          const wanted = Array.isArray(value) ? value[0] : value;
          const next = node.value === wanted;
          if (node.checked !== next) {
            node.checked = next;
            if (next) {
              node.dispatchEvent(new Event("change", { bubbles: true }));
              applied += 1;
            }
          }
          return;
        }
      }

      const next = Array.isArray(value) ? String(value[0] ?? "") : String(value ?? "");
      if (node.value === next) return;
      setNativeValue(node, next);
      applied += 1;
    });
  });

  return applied;
}

function readSnapshot(key: string): StoredSnapshot | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSnapshot;
    if (!parsed || typeof parsed !== "object" || !parsed.values) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface StepAutosaveState {
  /** Timestamp of the last local autosave for the visible step. */
  savedAt: number | null;
  /** True when a local snapshot exists for the visible step. */
  hasSnapshot: boolean;
  /** Refill the visible step with the stored snapshot; returns fields applied. */
  restore: () => number;
  /** Drop the stored snapshot for the visible step. */
  discard: () => void;
  /** Write the current fields now (used before switching steps). */
  flush: () => void;
}

interface UseStepAutosaveOptions {
  containerRef: RefObject<HTMLElement | null>;
  /** Package scope, e.g. `pkg-12` or `new`. */
  scopeKey: string;
  step: number;
  enabled?: boolean;
}

export function useStepAutosave({
  containerRef,
  scopeKey,
  step,
  enabled = true,
}: UseStepAutosaveOptions): StepAutosaveState {
  const lastSerializedRef = useRef<string>("");
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [hasSnapshot, setHasSnapshot] = useState(false);

  const persist = useCallback(() => {
    if (!enabled) return;
    const root = containerRef.current;
    if (!root) return;

    const values = collectFields(root);
    if (Object.keys(values).length === 0) return;

    const serialized = JSON.stringify(values);
    if (serialized === lastSerializedRef.current) return;

    const snapshot: StoredSnapshot = { savedAt: Date.now(), values };
    try {
      window.localStorage.setItem(
        storageKey(scopeKey, step),
        JSON.stringify(snapshot)
      );
      lastSerializedRef.current = serialized;
      setSavedAt(snapshot.savedAt);
      setHasSnapshot(true);
    } catch {
      // Storage full or blocked (private mode) — autosave is best effort.
    }
  }, [containerRef, enabled, scopeKey, step]);

  useEffect(() => {
    lastSerializedRef.current = "";
    let active = true;

    // Deferred so the stored snapshot never causes a hydration mismatch.
    const loadTimer = window.setTimeout(() => {
      if (!active) return;
      const stored = readSnapshot(storageKey(scopeKey, step));
      lastSerializedRef.current = stored ? JSON.stringify(stored.values) : "";
      setSavedAt(stored?.savedAt ?? null);
      setHasSnapshot(Boolean(stored));
    }, 0);

    const autosaveTimer = window.setInterval(persist, AUTOSAVE_INTERVAL_MS);
    return () => {
      active = false;
      window.clearTimeout(loadTimer);
      window.clearInterval(autosaveTimer);
      // No flush here: React already swapped the step form, so the DOM no
      // longer belongs to this step. The page flushes before switching.
    };
  }, [persist, scopeKey, step]);

  const restore = useCallback(() => {
    const root = containerRef.current;
    const stored = readSnapshot(storageKey(scopeKey, step));
    if (!root || !stored) return 0;
    const applied = applySnapshot(root, stored.values);
    lastSerializedRef.current = JSON.stringify(stored.values);
    return applied;
  }, [containerRef, scopeKey, step]);

  const discard = useCallback(() => {
    try {
      window.localStorage.removeItem(storageKey(scopeKey, step));
    } catch {
      // ignore
    }
    lastSerializedRef.current = "";
    setSavedAt(null);
    setHasSnapshot(false);
  }, [scopeKey, step]);

  return { savedAt, hasSnapshot, restore, discard, flush: persist };
}
