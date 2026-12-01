import { Icon } from "@/components/ui/icons";

interface SummaryItem {
  label: string;
  value: number;
  icon: string;
  iconColor: string;
  key?: string;
}

interface ContentSummaryProps {
  items: SummaryItem[];
  loading?: boolean;
}

export default function ContentSummary({ items, loading = false }: ContentSummaryProps) {
  return (
    <div className="bg-surface rounded-xl border border-line p-5">
      <h3 className="text-base font-semibold text-ink mb-4">Content Summary</h3>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {(loading && !items.length ? Array.from({ length: 6 }, (_, index) => ({
          label: "Loading",
          value: 0,
          icon: "LayoutDashboard",
          iconColor: "text-ink-subtle",
          key: `summary-${index}`,
        })) : items).map((item, index) => (
          <div
            key={"key" in item ? (item.key as string) : item.label}
            className="flex items-center gap-3 p-3 rounded-lg bg-surface-muted hover:bg-surface-muted transition-colors"
          >
            <Icon name={item.icon} size={20} className={item.iconColor} />
            <div>
              <p className="text-lg font-bold text-ink">{item.value}</p>
              <p className="text-xs text-ink-muted">{item.label}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
