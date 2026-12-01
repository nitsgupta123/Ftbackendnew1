"use client";

import Image from "next/image";
import { Icon } from "@/components/ui/icons";
import type { CmsPageRecord } from "@/lib/page-types";
import { formatPackageDateTime } from "@/lib/format-date";
import { sanitizeRichHtml } from "@/lib/sanitize-html";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface PageDetailsModalProps {
  page: CmsPageRecord | null;
  onClose: () => void;
}

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-warning-soft text-warning ring-amber-600/20",
  published: "bg-success-soft text-success ring-emerald-600/20",
  archived: "bg-surface-muted text-ink-soft ring-gray-500/10",
};

export default function PageDetailsModal({ page, onClose }: PageDetailsModalProps) {
  if (!page) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 cursor-default border-0 bg-black/40"
        aria-label="Close"
        onClick={onClose}
      />

      <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-surface rounded-xl shadow-xl border border-line">
        <div className="sticky top-0 flex items-center justify-between px-6 py-4 border-b border-line bg-surface z-10">
          <h2 className="text-lg font-bold text-ink pr-4">{page.title}</h2>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/pages/edit/${page.id}`}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line text-sm text-brand hover:bg-surface-muted"
            >
              <Icon name="Pencil" size={14} />
              Edit
            </Link>
            <Button variant="outline"
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-ink-subtle hover:text-ink-soft hover:bg-surface-muted"
            >
              <Icon name="X" size={20} />
            </Button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {page.featured_image_path && (
            <Image
              src={page.featured_image_path}
              alt={page.title}
              width={768}
              height={240}
              unoptimized
              className="w-full h-48 object-cover rounded-xl border border-line"
            />
          )}

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Slug</dt>
              <dd className="mt-0.5 font-mono text-ink">{page.slug}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Status</dt>
              <dd className="mt-0.5">
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ring-1 ring-inset ${
                    STATUS_STYLES[page.status] ?? STATUS_STYLES.draft
                  }`}
                >
                  {page.status}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Page Type</dt>
              <dd className="mt-0.5 text-ink">
                {page.page_type ? (
                  <span className="inline-flex rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium capitalize text-ink-soft">
                    {page.page_type}
                  </span>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Show in Nav</dt>
              <dd className="mt-0.5 text-ink">
                {page.show_in_nav ? (
                  <span className="inline-flex items-center rounded-full bg-success-soft px-2.5 py-1 text-xs font-medium text-success">
                    Yes
                  </span>
                ) : (
                  "No"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Display Order</dt>
              <dd className="mt-0.5 text-ink">{page.display_order}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Published</dt>
              <dd className="mt-0.5 text-ink">
                {page.published_at ? formatPackageDateTime(page.published_at) : "—"}
              </dd>
            </div>
          </dl>

          {page.excerpt && (
            <div>
              <h3 className="text-xs font-medium text-ink-muted uppercase mb-1">Excerpt</h3>
              <p className="text-sm text-ink-soft">{page.excerpt}</p>
            </div>
          )}

          {page.content && (
            <div>
              <h3 className="text-xs font-medium text-ink-muted uppercase mb-2">Content Preview</h3>
              <div
                className="prose prose-sm max-w-none text-ink-soft border border-line rounded-xl p-4 bg-surface-muted/50"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(page.content) }}
              />
            </div>
          )}

          {(page.seo_meta_title || page.seo_meta_description) && (
            <div className="border-t border-line pt-4">
              <h3 className="text-xs font-medium text-ink-muted uppercase mb-2">SEO</h3>
              {page.seo_meta_title && (
                <p className="text-sm text-ink font-medium">{page.seo_meta_title}</p>
              )}
              {page.seo_meta_description && (
                <p className="text-sm text-ink-soft mt-1">{page.seo_meta_description}</p>
              )}
            </div>
          )}

          <div className="text-xs text-ink-subtle border-t border-line pt-4">
            Created by {page.created_by ?? "—"} · Updated {formatPackageDateTime(page.updated_at)}
          </div>
        </div>
      </div>
    </div>
  );
}
