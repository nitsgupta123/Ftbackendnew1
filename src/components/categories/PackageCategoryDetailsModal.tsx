"use client";

import { Icon } from "@/components/ui/icons";
import type { PackageCategoryRecord } from "@/lib/category-types";
import { formatPackageDateTime } from "@/lib/format-date";import { Button } from "@/components/ui/button";
import Image from "next/image";

interface PackageCategoryDetailsModalProps {
  category: PackageCategoryRecord | null;
  onClose: () => void;
  onEdit?: (category: PackageCategoryRecord) => void;
}

export default function PackageCategoryDetailsModal({
  category,
  onClose,
  onEdit
}: PackageCategoryDetailsModalProps) {
  if (!category) return null;

  const imageSrc = category.image_path || category.icon_path;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 cursor-default border-0 bg-black/40"
        aria-label="Close"
        onClick={onClose}
      />

      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-surface rounded-xl shadow-xl border border-line">
        <div className="sticky top-0 flex items-center justify-between px-6 py-4 border-b border-line bg-surface">
          <h2 className="text-lg font-bold text-ink">{category.name}</h2>
          <Button variant="outline"
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-ink-subtle hover:text-ink-soft hover:bg-surface-muted">
            
            <Icon name="X" size={20} />
          </Button>
        </div>

        <div className="p-6 space-y-5">
          {imageSrc &&
          <Image
            src={imageSrc}
            alt={category.name}
            width={768}
            height={160}
            unoptimized
            className="w-full h-40 object-cover rounded-xl border border-line" />

          }

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Slug</dt>
              <dd className="mt-0.5 font-mono text-ink">{category.slug}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Status</dt>
              <dd className="mt-0.5 capitalize text-ink">{category.status}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Display Order</dt>
              <dd className="mt-0.5 text-ink">{category.display_order}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Featured</dt>
              <dd className="mt-0.5 text-ink">{category.is_featured ? "Yes" : "No"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Total Packages</dt>
              <dd className="mt-0.5 text-ink">{category.total_packages ?? 0}</dd>
            </div>
          </dl>

          {category.description &&
          <div>
              <h3 className="text-xs font-medium text-ink-muted uppercase mb-1">Description</h3>
              <p className="text-sm text-ink-soft leading-relaxed">{category.description}</p>
            </div>
          }

          {(category.seo_meta_title || category.seo_meta_description) &&
          <div className="border-t border-line pt-4">
              <h3 className="text-sm font-bold text-ink mb-2">SEO</h3>
              {category.seo_meta_title &&
            <p className="text-sm text-ink-soft">
                  <span className="font-medium">Title:</span> {category.seo_meta_title}
                </p>
            }
              {category.seo_meta_description &&
            <p className="text-sm text-ink-soft mt-1">
                  <span className="font-medium">Description:</span> {category.seo_meta_description}
                </p>
            }
            </div>
          }

          <div className="border-t border-line pt-4">
            <h3 className="text-sm font-bold text-ink mb-2">Audit Trail</h3>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-ink-muted">Created By</dt>
                <dd className="text-ink">{category.created_by ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Created At</dt>
                <dd className="text-ink">{formatPackageDateTime(category.created_at)}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Updated By</dt>
                <dd className="text-ink">{category.updated_by ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Updated At</dt>
                <dd className="text-ink">{formatPackageDateTime(category.updated_at)}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="sticky bottom-0 flex justify-end gap-3 px-6 py-4 border-t border-line bg-surface-muted/80">
          <Button variant="outline"
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-lg border border-line text-sm font-medium text-ink-soft hover:bg-surface">
            
            Close
          </Button>
          {onEdit &&
          <Button
            type="button"
            onClick={() => onEdit(category)}
            className="h-10 px-4 rounded-lg text-sm font-semibold text-white bg-brand hover:bg-brand/90">
            
              Edit Category
            </Button>
          }
        </div>
      </div>
    </div>);

}
