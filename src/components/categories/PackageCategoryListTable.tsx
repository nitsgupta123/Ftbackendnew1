"use client";

import { useState } from "react";
import Image from "next/image";
import { Icon } from "@/components/ui/icons";
import { deleteCategory } from "@/lib/category-api";
import type { PackageCategoryRecord } from "@/lib/category-types";
import { formatPackageDateTime } from "@/lib/format-date";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";

const GOLD = "#2563EB";

const STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  active: {
    badge: "bg-success-soft text-success ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
  inactive: {
    badge: "bg-surface-muted text-ink-soft ring-gray-500/10",
    dot: "bg-gray-400",
  },
};

interface PackageCategoryListTableProps {
  categories: PackageCategoryRecord[];
  loading?: boolean;
  emptyMessage?: string;
  canDelete?: boolean;
  onView?: (category: PackageCategoryRecord) => void;
  onEdit?: (category: PackageCategoryRecord) => void;
  onCreate?: () => void;
  onCategoryRemoved?: (id: number) => void;
}

function CategoryImage({ category }: { category: PackageCategoryRecord }) {
  const src = category.image_path || category.icon_path;
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    const initial = category.name.trim().charAt(0).toUpperCase() || "?";
    return (
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sm font-semibold ring-1"
        style={{
          backgroundColor: `${GOLD}12`,
          color: GOLD,
          borderColor: `${GOLD}25`,
        }}
      >
        {initial}
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={category.name}
      width={40}
      height={40}
      unoptimized
      className="h-10 w-10 rounded-lg object-cover border border-line shrink-0"
      onError={() => setHasError(true)}
    />
  );
}

function CategoryRowActions({
  category,
  canDelete,
  onView,
  onEdit,
  onCategoryRemoved,
}: {
  category: PackageCategoryRecord;
  canDelete?: boolean;
  onView?: (category: PackageCategoryRecord) => void;
  onEdit?: (category: PackageCategoryRecord) => void;
  onCategoryRemoved?: (id: number) => void;
}) {
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    if (!window.confirm(`Delete "${category.name}"? This cannot be undone.`)) return;

    setBusy(true);
    try {
      await deleteCategory(category.id);
      onCategoryRemoved?.(category.id);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Failed to delete category");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center justify-end gap-1.5">
      <Button
        type="button"
        variant="ghost"
        onClick={() => onView?.(category)}
        className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-surface text-brand hover:bg-brand-soft hover:border-brand/30 disabled:opacity-40 transition-colors"
        title="View category"
      >
        <Icon name="Eye" size={15} />
      </Button>
      <Button
        type="button"
        variant="ghost"
        onClick={() => onEdit?.(category)}
        className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-surface text-brand hover:bg-brand-soft hover:border-brand/30 disabled:opacity-40 transition-colors"
        title="Edit category"
      >
        <Icon name="Pencil" size={15} />
      </Button>
      {canDelete && (
        <Button
          type="button"
          variant="ghost"
          onClick={handleDelete}
          disabled={busy}
          className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:bg-danger-soft hover:border-danger/30 hover:text-danger disabled:opacity-40 transition-colors"
          title="Delete category"
        >
          <Icon name="Trash2" size={15} />
        </Button>
      )}
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="divide-y divide-line">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-4">
          <Skeleton className="h-10 w-10 rounded-lg shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-6 w-16 rounded-full" />
          <Skeleton className="h-8 w-16" />
        </div>
      ))}
    </div>
  );
}

export default function PackageCategoryListTable({
  categories,
  loading = false,
  emptyMessage = "No categories found.",
  canDelete = false,
  onView,
  onEdit,
  onCreate,
  onCategoryRemoved,
}: PackageCategoryListTableProps) {
  if (loading) {
    return <LoadingSkeleton />;
  }

  if (!categories.length) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
        <div
          className="flex h-14 w-14 items-center justify-center rounded-xl ring-1 mb-4"
          style={{ backgroundColor: `${GOLD}10`, color: GOLD, borderColor: `${GOLD}25` }}
        >
          <Icon name="FileText" size={24} />
        </div>
        <p className="text-sm font-medium text-ink-soft">{emptyMessage}</p>
        {onCreate && (
          <Button
            type="button"
            onClick={onCreate}
            className="mt-4 inline-flex h-10 items-center gap-2 px-5 text-sm font-semibold text-white rounded-lg shadow-sm hover:opacity-90"
            style={{ backgroundColor: GOLD }}
          >
            <Icon name="FileText" size={16} />
            Create Category
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table className="w-full text-sm">
        <TableHeader>
          <TableRow className="border-b border-line bg-surface-muted hover:bg-surface-muted">
            <TableHead className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Category
            </TableHead>
            <TableHead className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted hidden md:table-cell">
              Slug
            </TableHead>
            <TableHead className="text-center px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Packages
            </TableHead>
            <TableHead className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Status
            </TableHead>
            <TableHead className="text-center px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted hidden sm:table-cell">
              Order
            </TableHead>
            <TableHead className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted hidden lg:table-cell">
              Updated
            </TableHead>
            <TableHead className="text-right px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-line">
          {categories.map((category) => {
            const statusStyle = STATUS_STYLES[category.status] ?? STATUS_STYLES.inactive;

            return (
              <TableRow
                key={category.id}
                className="group hover:bg-brand-soft/60 transition-colors"
              >
                <TableCell className="px-4 py-3.5">
                  <div className="flex items-center gap-3 min-w-[180px]">
                    <CategoryImage category={category} />
                    <div className="min-w-0">
                      <p className="font-medium text-ink truncate group-hover:text-brand transition-colors">
                        {category.name}
                      </p>
                      {category.is_featured && (
                        <span
                          className="inline-flex items-center gap-1 mt-0.5 text-xs font-medium"
                          style={{ color: GOLD }}
                        >
                          <Icon name="Star" size={12} />
                          Featured
                        </span>
                      )}
                      {!category.is_featured && (
                        <p className="mt-0.5 text-xs text-ink-subtle font-mono md:hidden truncate">
                          /{category.slug}
                        </p>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="px-4 py-3.5 hidden md:table-cell">
                  <code className="text-xs text-ink-soft bg-surface-muted px-2 py-1 rounded-md border border-line">
                    {category.slug}
                  </code>
                </TableCell>
                <TableCell className="px-4 py-3.5 text-center">
                  <span className="inline-flex min-w-[2rem] items-center justify-center rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-ink-soft">
                    {category.total_packages ?? 0}
                  </span>
                </TableCell>
                <TableCell className="px-4 py-3.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium capitalize ring-1 ring-inset ${statusStyle.badge}`}
                  >
                    <span className={`size-1.5 rounded-full ${statusStyle.dot}`} />
                    {category.status}
                  </span>
                </TableCell>
                <TableCell className="px-4 py-3.5 text-center hidden sm:table-cell">
                  <span className="inline-flex size-7 items-center justify-center rounded-md bg-surface-muted text-xs font-medium text-ink-soft border border-line">
                    {category.display_order}
                  </span>
                </TableCell>
                <TableCell className="px-4 py-3.5 text-ink-muted text-xs hidden lg:table-cell">
                  {formatPackageDateTime(category.updated_at)}
                </TableCell>
                <TableCell className="px-4 py-3.5">
                  <CategoryRowActions
                    category={category}
                    canDelete={canDelete}
                    onView={onView}
                    onEdit={onEdit}
                    onCategoryRemoved={onCategoryRemoved}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
