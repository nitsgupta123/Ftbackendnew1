"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icons";
import { scrollCollapsibleIntoView } from "@/lib/collapsible-scroll";

/**
 * Full-width collapsible card used by the package steps (Booking Policy,
 * Consultant View, …). The whole row is the clickable header, and opening a
 * section scrolls its header to the top of the viewport with the shared
 * sticky-header offset.
 */
export default function CollapsibleSection({
  id,
  title,
  description,
  summary,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  /** Short line shown under the title (visible when collapsed too). */
  summary?: string;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      className="bg-surface rounded-lg border border-line overflow-hidden"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          const next = !open;
          onToggle(next);
          if (next) scrollCollapsibleIntoView(id);
        }}
        className="flex w-full items-center justify-between gap-3 bg-surface-muted px-6 py-4 text-left"
      >
        <span className="min-w-0">
          <span className="block text-sm font-bold text-ink">{title}</span>
          {(summary || description) && (
            <span className="mt-0.5 block text-xs text-ink-muted">
              {summary || description}
            </span>
          )}
        </span>
        <Icon
          name={open ? "ChevronDown" : "ChevronRight"}
          size={16}
          className="shrink-0 text-ink-subtle"
        />
      </button>

      {open && <div className="px-6 py-5">{children}</div>}
    </div>
  );
}
