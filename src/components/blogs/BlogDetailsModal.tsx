"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Icon } from "@/components/ui/icons";
import { formatBlogStatusLabel, type BlogPostRecord } from "@/lib/blog-types";
import { sanitizeRichHtml } from "@/lib/sanitize-html";
import { listPackages } from "@/lib/package-api";
import { formatPackageDateTime, formatPackageDateTimeSgt } from "@/lib/format-date";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface BlogDetailsModalProps {
  post: BlogPostRecord | null;
  onClose: () => void;
}

export default function BlogDetailsModal({ post, onClose }: BlogDetailsModalProps) {
  const [relatedLabels, setRelatedLabels] = useState<string[]>([]);

  useEffect(() => {
    if (!post?.related_package_ids?.length) {
      queueMicrotask(() => setRelatedLabels([]));
      return;
    }

    const ids = new Set(post.related_package_ids);
    listPackages()
      .then((result) => {
        const labels = result.packages
          .filter((pkg) => ids.has(pkg.id))
          .map((pkg) => pkg.package_title || `Package #${pkg.id}`);
        const missing = post.related_package_ids
          .filter((id) => !result.packages.some((pkg) => pkg.id === id))
          .map((id) => `Package #${id}`);
        setRelatedLabels([...labels, ...missing]);
      })
      .catch(() => {
        setRelatedLabels(post.related_package_ids.map((id) => `Package #${id}`));
      });
  }, [post]);

  if (!post) return null;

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
          <h2 className="text-lg font-bold text-ink pr-4">{post.title}</h2>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/blogs/edit/${post.id}`}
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
          {post.featured_image_path && (
            <Image
              src={post.featured_image_path}
              alt={post.title}
              width={768}
              height={240}
              unoptimized
              className="w-full h-48 object-cover rounded-xl border border-line"
            />
          )}

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Slug</dt>
              <dd className="mt-0.5 font-mono text-ink">{post.slug}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Status</dt>
              <dd className="mt-0.5 capitalize text-ink">
                {formatBlogStatusLabel(post.status)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Category</dt>
              <dd className="mt-0.5 text-ink">{post.category_name ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Author</dt>
              <dd className="mt-0.5 text-ink">{post.author_name ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Featured</dt>
              <dd className="mt-0.5 text-ink">{post.is_featured ? "Yes" : "No"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted uppercase">Published</dt>
              <dd className="mt-0.5 text-ink">
                {post.published_at ? formatPackageDateTimeSgt(post.published_at) : "—"}
              </dd>
            </div>
          </dl>

          {post.excerpt && (
            <div>
              <h3 className="text-xs font-medium text-ink-muted uppercase mb-1">Excerpt</h3>
              <p className="text-sm text-ink-soft">{post.excerpt}</p>
            </div>
          )}

          {post.tags.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-ink-muted uppercase mb-2">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex px-2.5 py-0.5 rounded-full text-xs bg-surface-muted text-ink-soft"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {relatedLabels.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-ink-muted uppercase mb-2">
                Related Packages
              </h3>
              <div className="flex flex-wrap gap-2">
                {relatedLabels.map((label) => (
                  <span
                    key={label}
                    className="inline-flex px-2.5 py-0.5 rounded-full text-xs bg-brand-soft text-ink-soft ring-1 ring-line"
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {post.content && (
            <div>
              <h3 className="text-xs font-medium text-ink-muted uppercase mb-2">Content Preview</h3>
              <div
                className="blog-content-preview prose prose-sm max-w-none text-ink-soft border border-line rounded-xl p-4 bg-surface-muted/50"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(post.content) }}
              />
            </div>
          )}

          {(post.seo_meta_title || post.seo_meta_description) && (
            <div className="border-t border-line pt-4">
              <h3 className="text-xs font-medium text-ink-muted uppercase mb-2">SEO</h3>
              {post.seo_meta_title && (
                <p className="text-sm text-ink font-medium">{post.seo_meta_title}</p>
              )}
              {post.seo_meta_description && (
                <p className="text-sm text-ink-soft mt-1">{post.seo_meta_description}</p>
              )}
            </div>
          )}

          <div className="text-xs text-ink-subtle border-t border-line pt-4">
            Created by {post.created_by ?? "—"} · Updated {formatPackageDateTime(post.updated_at)}
          </div>
        </div>
      </div>
    </div>
  );
}
