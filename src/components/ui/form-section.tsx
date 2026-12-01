"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icons";

interface FormSectionProps {
  /** Icon name from `@/components/ui/icons`. */
  icon?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Card with a titled header used to group related fields in long editor forms.
 */
export default function FormSection({
  icon,
  title,
  description,
  actions,
  children,
  className,
}: FormSectionProps) {
  return (
    <section
      className={`rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className ?? ""}`}
    >
      <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex min-w-0 items-start gap-2.5">
          {icon ? (
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-muted text-ink-subtle">
              <Icon name={icon} size={14} />
            </span>
          ) : null}
          <div className="min-w-0">
            <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{title}</h3>
            {description ? (
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-subtle">{description}</p>
            ) : null}
          </div>
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </header>
      <div className="space-y-4 p-4">{children}</div>
    </section>
  );
}
