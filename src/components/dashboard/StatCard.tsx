import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import type { StatCardData } from "@/lib/dashboard-data";

export default function StatCard({
  label,
  value,
  change,
  icon,
  href,
}: StatCardData) {
  const isPositive = change > 0;
  const isNeutral = change === 0;

  return (
    <Link
      href={href}
      className="group block w-full rounded-lg border border-line bg-surface p-4 transition-colors hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11.5px] font-medium text-ink-muted">{label}</span>
        <Icon
          name={icon}
          size={15}
          className="shrink-0 text-ink-subtle transition-colors group-hover:text-ink-muted"
        />
      </div>

      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-[21px] leading-none font-semibold tracking-[-0.02em] text-ink tabular-nums">
          {value.toLocaleString()}
        </span>
        <span
          className={`text-[11.5px] font-medium tabular-nums ${
            isNeutral
              ? "text-ink-subtle"
              : isPositive
                ? "text-success"
                : "text-danger"
          }`}
        >
          {isNeutral ? "0%" : `${isPositive ? "+" : ""}${change}%`}
        </span>
      </div>

      <p className="mt-1.5 text-[10.5px] text-ink-subtle">vs last month</p>
    </Link>
  );
}
