import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import type { QuickActionItem } from "@/lib/dashboard-data";

interface QuickActionsProps {
  actions: QuickActionItem[];
}

export default function QuickActions({ actions }: QuickActionsProps) {
  return (
    <div className="bg-surface rounded-xl border border-line p-5 h-full">
      <h3 className="text-base font-semibold text-ink mb-4">Quick Actions</h3>

      <ul className="space-y-1">
        {actions.map((action) => (
          <li key={action.label}>
            <Link
              href={action.href}
              className="flex items-center gap-3 p-2.5 -mx-2.5 rounded-lg hover:bg-surface-muted transition-colors group"
            >
              <div
                className={`w-8 h-8 rounded-lg ${action.iconBg} flex items-center justify-center flex-shrink-0`}
              >
                <Icon name={action.icon} size={15} className={action.iconColor} />
              </div>
              <span className="flex-1 text-sm text-ink-soft group-hover:text-ink">
                {action.label}
              </span>
              <Icon
                name="ChevronRight"
                size={16}
                className="text-ink-subtle group-hover:text-ink-muted transition-colors"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
