"use client";

import { useState } from "react";
import { GUIDE_ITEMS, STEPS } from "@/lib/constants";
import { Icon } from "../ui/icons";

interface GuideCardProps {
  /** Called when a guide is opened; receives its related step and details. */
  onGuideClick?: (step: number, title: string, description: string) => void;
}

/**
 * Accordion of package guides. Only one guide is expanded at a time; opening a
 * guide also jumps to the step it explains.
 */
export default function GuideCard({ onGuideClick }: GuideCardProps) {
  const [openTitle, setOpenTitle] = useState<string | null>(null);

  return (
    <div className="bg-brand-soft rounded-[16px] border border-brand p-3.5">
      <h3 className="text-[13px] font-semibold text-ink mb-1">Package Guide</h3>
      <p className="text-[11px] text-ink-muted mb-2 leading-snug">
        Open a guide to see the step it explains.
      </p>

      <div className="space-y-1.5">
        {GUIDE_ITEMS.map((item) => {
          const open = openTitle === item.title;
          const step = STEPS.find((entry) => entry.number === item.step);

          return (
            <div
              key={item.title}
              className="overflow-hidden rounded-[10px] border border-brand/40 bg-surface"
            >
              <button
                type="button"
                aria-expanded={open}
                onClick={() => {
                  setOpenTitle(open ? null : item.title);
                  if (!open) onGuideClick?.(item.step, item.title, item.description);
                }}
                className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left transition-colors hover:bg-brand-soft"
              >
                <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-ink-soft">
                  {item.title}
                </span>
                <Icon
                  name={open ? "ChevronUp" : "ChevronDown"}
                  size={12}
                  className="flex-shrink-0 text-ink-subtle"
                />
              </button>

              {open && (
                <div className="space-y-1.5 border-t border-brand/20 px-2.5 py-2">
                  <p className="text-[11px] leading-snug text-ink-muted">{item.description}</p>
                  {step && (
                    <p className="text-[10.5px] font-semibold text-brand-ink">
                      Step {step.number} · {step.title}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => onGuideClick?.(item.step, item.title, item.description)}
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-brand-ink hover:underline"
                  >
                    Open step
                    <Icon name="ChevronRight" size={11} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}


