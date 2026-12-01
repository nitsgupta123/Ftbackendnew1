"use client";

import { useEffect, useState } from "react";
import { checkBlogSlugAvailability } from "@/lib/blog-api";
import { checkPageSlugAvailability } from "@/lib/page-api";
import { slugify } from "@/lib/slug";

export type SlugAvailabilityStatus =
  | "idle"
  | "checking"
  | "available"
  | "taken"
  | "error";

export interface SlugAvailabilityState {
  status: SlugAvailabilityStatus;
  /** Alternative slug the server would generate if the current one is taken. */
  suggestion: string | null;
}

interface UseSlugAvailabilityOptions {
  /** Raw slug (or title-derived slug) currently typed in the form. */
  slug: string;
  kind: "page" | "blog";
  /** Record id to ignore while editing, so a post does not clash with itself. */
  excludeId?: number;
  delayMs?: number;
}

/**
 * Debounced "is this URL slug still free?" lookup against
 * /api/pages|blogs/slug-availability. The status is derived from the last
 * response, so the effect never calls setState synchronously.
 */
export function useSlugAvailability({
  slug,
  kind,
  excludeId,
  delayMs = 450,
}: UseSlugAvailabilityOptions): SlugAvailabilityState {
  const normalized = slugify(slug);
  const [result, setResult] = useState<{
    slug: string;
    available: boolean;
    suggestion: string | null;
  } | null>(null);
  const [failedSlug, setFailedSlug] = useState<string | null>(null);

  useEffect(() => {
    if (!normalized) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      const request =
        kind === "blog"
          ? checkBlogSlugAvailability(normalized, excludeId)
          : checkPageSlugAvailability(normalized, excludeId);

      request
        .then((data) => {
          if (cancelled) return;
          setResult({
            slug: normalized,
            available: data.available,
            suggestion: data.suggestion ?? null,
          });
          setFailedSlug(null);
        })
        .catch(() => {
          if (cancelled) return;
          setFailedSlug(normalized);
        });
    }, delayMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [normalized, kind, excludeId, delayMs]);

  if (!normalized) return { status: "idle", suggestion: null };
  if (failedSlug === normalized) return { status: "error", suggestion: null };
  if (result && result.slug === normalized) {
    return result.available
      ? { status: "available", suggestion: null }
      : { status: "taken", suggestion: result.suggestion };
  }
  return { status: "checking", suggestion: null };
}

export default useSlugAvailability;
