"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icons";

type ListPageHeaderAction =
  | {
      label: string;
      onClick: () => void;
      href?: never;
      icon?: string;
    }
  | {
      label: string;
      href: string;
      onClick?: never;
      icon?: string;
    };

interface ListPageHeaderProps {
  icon: string;
  title: string;
  description: string;
  action?: ListPageHeaderAction;
  back?: {
    href: string;
    label: string;
  };
}

export const headerActionClassName =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md border border-brand-solid bg-brand-solid px-3.5 text-[12.5px] font-medium !text-on-brand-solid transition-colors hover:bg-brand-solid-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30";

export default function ListPageHeader({
  icon,
  title,
  description,
  action,
  back,
}: ListPageHeaderProps) {
  const actionIcon = action?.icon ?? "Plus";

  return (
    <div className="mb-6">
      {back && (
        <Link
          href={back.href}
          className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[12.5px] font-medium text-ink-soft shadow-sm transition-colors hover:border-brand hover:bg-brand-soft hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
        >
          <Icon name="ArrowLeft" size={14} />
          <span>{back.label}</span>
        </Link>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-[18px] font-semibold tracking-[-0.02em] text-ink">
            <Icon name={icon} size={18} className="shrink-0 text-ink-subtle" />
            <span className="truncate">{title}</span>
          </h1>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-ink-muted">
            {description}
          </p>
        </div>

        {action?.href ? (
          <Link href={action.href} className={headerActionClassName}>
            <Icon name={actionIcon} size={15} />
            {action.label}
          </Link>
        ) : action?.onClick ? (
          <button
            type="button"
            onClick={action.onClick}
            className={headerActionClassName}
          >
            <Icon name={actionIcon} size={15} />
            {action.label}
          </button>
        ) : null}
      </div>
    </div>
  );
}
