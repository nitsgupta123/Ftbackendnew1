"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icons";

interface FormActionBarProps {
  savedAt: number | null;
  hasDraft: boolean;
  onRestore: () => void;
  onDiscard: () => void;
  /** Text shown before the first autosave happens. */
  hint?: string;
  children: ReactNode;
}

function formatClock(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/**
 * Sticky footer for editor forms: autosave status on the left, actions right.
 */
export default function FormActionBar({
  savedAt,
  hasDraft,
  onRestore,
  onDiscard,
  hint = "Draft autosaves every 10 seconds",
  children,
}: FormActionBarProps) {
  return (
    <div className="sticky bottom-3 z-20 flex flex-col gap-3 rounded-xl border border-line bg-surface/95 px-4 py-3 shadow-[0_6px_20px_rgba(15,23,42,0.08)] backdrop-blur sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-ink-subtle">
        <Icon name="Save" size={13} className="text-ink-subtle" />
        <span>
          {savedAt ? `Draft saved locally at ${formatClock(savedAt)}` : hint}
        </span>
        {hasDraft ? (
          <span className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={onRestore}
              className="rounded-md border border-line px-2 py-0.5 text-[11px] font-medium text-ink-soft transition-colors hover:bg-surface-muted"
            >
              Restore draft
            </button>
            <button
              type="button"
              onClick={onDiscard}
              className="rounded-md px-2 py-0.5 text-[11px] font-medium text-ink-subtle transition-colors hover:text-danger"
            >
              Discard
            </button>
          </span>
        ) : null}
      </div>
      <div className="flex items-center justify-end gap-3">{children}</div>
    </div>
  );
}
