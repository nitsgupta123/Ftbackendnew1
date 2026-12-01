"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Icon } from "@/components/ui/icons";
import { deletePage } from "@/lib/page-api";
import type { CmsPageRecord } from "@/lib/page-types";
import { formatPackageDateTime } from "@/lib/format-date";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";

const STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  draft: {
    badge: "bg-warning-soft text-warning ring-amber-600/20",
    dot: "bg-amber-500",
  },
  published: {
    badge: "bg-success-soft text-success ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
  archived: {
    badge: "bg-surface-muted text-ink-soft ring-gray-500/10",
    dot: "bg-gray-400",
  },
};

interface PageListTableProps {
  pages: CmsPageRecord[];
  loading?: boolean;
  emptyMessage?: string;
  canDelete?: boolean;
  onView?: (page: CmsPageRecord) => void;
  onPageRemoved?: (id: number) => void;
}

const actionIconClass =
  "inline-flex items-center justify-center size-8 rounded-lg border border-line bg-surface text-brand hover:bg-brand-soft hover:border-brand/30 disabled:opacity-40 disabled:cursor-not-allowed transition-colors";

function PageThumbnail({ page }: { page: CmsPageRecord }) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !page.featured_image_path) {
    return (
      <div className="h-10 w-14 rounded-lg bg-surface-muted flex items-center justify-center text-ink-subtle">
        <Icon name="FileStack" size={18} />
      </div>
    );
  }

  return (
    <Image
      src={page.featured_image_path}
      alt={page.title}
      width={56}
      height={40}
      unoptimized
      className="h-10 w-14 rounded-lg object-cover border border-line"
      onError={() => setHasError(true)}
    />
  );
}

function PageRowActions({
  page,
  canDelete,
  onView,
  onPageRemoved,
}: {
  page: CmsPageRecord;
  canDelete?: boolean;
  onView?: (page: CmsPageRecord) => void;
  onPageRemoved?: (id: number) => void;
}) {
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    if (!window.confirm(`Delete "${page.title}"? This cannot be undone.`)) return;

    setBusy(true);
    try {
      await deletePage(page.id);
      onPageRemoved?.(page.id);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Failed to delete page");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="ghost"
        onClick={() => onView?.(page)}
        className={actionIconClass}
        title="View"
      >
        <Icon name="Eye" size={16} />
      </Button>
      <Link href={`/pages/edit/${page.id}`} className={actionIconClass} title="Edit">
        <Icon name="Pencil" size={16} />
      </Link>
      {canDelete && (
        <Button
          type="button"
          variant="ghost"
          onClick={handleDelete}
          disabled={busy}
          className={actionIconClass}
          title="Delete"
        >
          <Icon name="Trash2" size={16} />
        </Button>
      )}
    </div>
  );
}

export default function PageListTable({
  pages,
  loading = false,
  emptyMessage = "No pages found.",
  canDelete = false,
  onView,
  onPageRemoved,
}: PageListTableProps) {
  const resolvePublishedByName = (page: CmsPageRecord) => page.created_by ?? "â€”";
  const resolveUpdatedByName = (page: CmsPageRecord) =>
    page.updated_by ?? page.created_by ?? "â€”";

  if (loading) {
    return (
      <div className="p-12 text-center text-sm text-ink-muted">
        Loading pagesâ€¦
      </div>
    );
  }

  if (!pages.length) {
    return (
      <div className="p-12 text-center text-sm text-ink-muted">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table className="w-full text-sm">
        <TableHeader>
          <TableRow className="border-b border-line bg-surface-muted hover:bg-surface-muted">
            <TableHead className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap">
                Image
            </TableHead>
            <TableHead className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap">
                Title
            </TableHead>
            <TableHead className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap">
                Type
            </TableHead>
            <TableHead className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap">
                Status
            </TableHead>
            <TableHead className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap">
                Nav
            </TableHead>
            <TableHead className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap">
                Order
            </TableHead>
            <TableHead className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap">
                Published
            </TableHead>
            <TableHead className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap">
                Updated
            </TableHead>
            <TableHead className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap">
                Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-line">
            {pages.map((page) => (
              <TableRow key={page.id} className="group hover:bg-brand-soft/60 transition-colors">
                <TableCell className="px-4 py-3">
                  <PageThumbnail page={page} />
                </TableCell>
                <TableCell className="px-4 py-3">
                  <div className="font-medium text-ink max-w-xs truncate group-hover:text-brand transition-colors">
                    {page.title}
                  </div>
                  <div className="text-xs text-ink-subtle font-mono mt-0.5">{page.slug}</div>
                </TableCell>
                <TableCell className="px-4 py-3 text-ink-soft capitalize">
                  {page.page_type ?? "â€”"}
                </TableCell>
                <TableCell className="px-4 py-3">
                  {(() => {
                    const statusStyle = STATUS_STYLES[page.status] ?? STATUS_STYLES.draft;
                    return (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium capitalize ring-1 ring-inset ${statusStyle.badge}`}
                  >
                    <span className={`size-1.5 rounded-full ${statusStyle.dot}`} />
                    {page.status}
                  </span>
                    );
                  })()}
                </TableCell>
                <TableCell className="px-4 py-3 text-ink-soft">
                  {page.show_in_nav ? (
                    <Icon name="Check" size={16} className="text-success" />
                  ) : (
                    "â€”"
                  )}
                </TableCell>
                <TableCell className="px-4 py-3 text-ink-soft">{page.display_order}</TableCell>
                <TableCell className="px-4 py-3 text-ink-soft text-xs">
                  <div className="space-y-0.5">
                    <p>{page.published_at ? formatPackageDateTime(page.published_at) : "â€”"}</p>
                    <p className="text-[10.5px] text-ink-subtle">By {resolvePublishedByName(page)}</p>
                  </div>
                </TableCell>
                <TableCell className="px-4 py-3 text-ink-soft text-xs">
                  <div className="space-y-0.5">
                    <p>{formatPackageDateTime(page.updated_at)}</p>
                    <p className="text-[10.5px] text-ink-subtle">By {resolveUpdatedByName(page)}</p>
                  </div>
                </TableCell>
                <TableCell className="px-4 py-3">
                  <PageRowActions
                    page={page}
                    canDelete={canDelete}
                    onView={onView}
                    onPageRemoved={onPageRemoved}
                  />
                </TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>
    </div>
  );
}
