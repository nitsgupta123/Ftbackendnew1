import { Icon } from "@/components/ui/icons";
import type { PackageTemplatesStats } from "@/lib/package-template-types";

interface PackageTemplatesStatsGridProps {
  stats: PackageTemplatesStats | null;
  loading?: boolean;
}

function StatSkeleton() {
  return (
    <div className="bg-surface rounded-xl border border-line p-5 animate-pulse">
      <div className="w-12 h-12 rounded-full bg-surface-muted" />
      <div className="mt-4 h-7 w-16 bg-surface-muted rounded" />
      <div className="mt-2 h-4 w-24 bg-surface-muted rounded" />
    </div>
  );
}

const STAT_ITEMS = [
  {
    key: "total" as const,
    label: "Total Templates",
    icon: "FileSpreadsheet",
    iconBg: "bg-info-soft",
    iconColor: "text-info",
  },
  {
    key: "active" as const,
    label: "Active",
    icon: "CheckCircle",
    iconBg: "bg-success-soft",
    iconColor: "text-success",
  },
  {
    key: "full" as const,
    label: "Full Skeletons",
    icon: "FileStack",
    iconBg: "bg-violet-50",
    iconColor: "text-violet-600",
  },
  {
    key: "partial" as const,
    label: "Partial",
    icon: "List",
    iconBg: "bg-warning-soft",
    iconColor: "text-warning",
  },
];

export default function PackageTemplatesStatsGrid({
  stats,
  loading = false,
}: PackageTemplatesStatsGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        {STAT_ITEMS.map((item) => (
          <StatSkeleton key={item.key} />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
      {STAT_ITEMS.map((item) => (
        <div
          key={item.key}
          className="bg-surface rounded-xl border border-line p-5 hover:shadow-md transition-shadow"
        >
          <div className={`w-12 h-12 rounded-full ${item.iconBg} flex items-center justify-center`}>
            <Icon name={item.icon} size={22} className={item.iconColor} />
          </div>
          <p className="mt-4 text-[18px] font-semibold tracking-[-0.02em] text-ink leading-none">
            {(stats?.[item.key] ?? 0).toLocaleString()}
          </p>
          <p className="mt-2 text-sm font-medium text-ink-soft">{item.label}</p>
        </div>
      ))}
    </div>
  );
}
