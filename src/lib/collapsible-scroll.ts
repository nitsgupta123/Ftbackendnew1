"use client";

/**
 * Offset (px) kept above a section header when the page scrolls to it, so the
 * sticky package header never covers the collapsed section title.
 */
export const COLLAPSIBLE_SCROLL_OFFSET = 96;

/** Scrolls a collapsible section header into view with the shared offset. */
export function scrollCollapsibleIntoView(
  id: string | null | undefined,
  offset: number = COLLAPSIBLE_SCROLL_OFFSET
): void {
  if (!id || typeof window === "undefined") return;

  window.requestAnimationFrame(() => {
    const element = document.getElementById(id);
    if (!element) return;
    const top = element.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), left: 0, behavior: "smooth" });
  });
}
