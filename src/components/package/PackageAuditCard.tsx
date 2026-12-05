"use client";

import { DEFAULT_AUDIT_USER } from "@/lib/audit-context";
import { formatPackageDateTime } from "@/lib/format-date";
import type { PackageRecord } from "@/lib/package-types";

interface PackageAuditCardProps {
  packageData?: PackageRecord | null;
}

function formatAuditDateTime(value: string | null | undefined): string {
  const formatted = formatPackageDateTime(value);
  if (!value || formatted === "—") return "—";
  return formatted.endsWith(" SGT") ? formatted : `${formatted} SGT`;
}

export default function PackageAuditCard({ packageData }: PackageAuditCardProps) {
  const createdBy = packageData?.created_by ?? null;
  const updatedBy = packageData?.updated_by ?? null;
  const createdAt = packageData?.created_at ?? null;
  const updatedAt = packageData?.updated_at ?? null;
  const actingUser = updatedBy ?? createdBy ?? DEFAULT_AUDIT_USER;
  const createdSummary = createdBy
    ? `${createdBy} · ${formatAuditDateTime(createdAt)}`
    : "—";
  const updatedSummary = updatedBy
    ? `${updatedBy} · ${formatAuditDateTime(updatedAt)}`
    : "—";

  return (
    <div className="rounded-[16px] border border-line bg-surface px-3.5 py-3 shadow-sm">
      <h3 className="text-[12px] font-semibold text-ink mb-2">Audit trail</h3>

      <dl className="space-y-1.5 text-[11px] leading-snug">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="flex-shrink-0 text-ink-muted">Created</dt>
          <dd
            className="min-w-0 truncate text-right font-medium text-ink"
            title={createdSummary}
          >
            {createdSummary}
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <dt className="flex-shrink-0 text-ink-muted">Updated</dt>
          <dd
            className="min-w-0 truncate text-right font-medium text-ink"
            title={updatedSummary}
          >
            {updatedSummary}
          </dd>
        </div>
      </dl>

      {!packageData && (
        <p className="mt-2 border-t border-line pt-1.5 text-[10.5px] leading-snug text-ink-muted">
          First save is attributed to{" "}
          <span className="font-medium text-ink">{actingUser}</span>.
        </p>
      )}
    </div>
  );
}

export function formatAuditSummary(pkg: PackageRecord): string {
  const date = formatAuditDateTime(pkg.updated_at);
  const user = pkg.updated_by ?? pkg.created_by;
  return user ? `${date} · ${user}` : date;
}
