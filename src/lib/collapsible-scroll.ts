"use client";

import { scrollNodeIntoAppView } from "@/lib/app-scroll";

/**
 * Minimum offset (px) kept above a section header when the page scrolls to it,
 * so the sticky package toolbar never covers the collapsed section title.
 */
export const COLLAPSIBLE_SCROLL_OFFSET = 96;

/** Sticky toolbar inside the step panel; its height is measured at scroll time. */
export const STICKY_BAR_SELECTOR = "[data-package-sticky]";

/** Offset that keeps the heading clear of whatever sticky bar is on screen. */
function stickyOffset(fallback: number): number {
  if (typeof document === "undefined") return fallback;
  const bar = document.querySelector<HTMLElement>(STICKY_BAR_SELECTOR);
  if (!bar) return fallback;
  const height = Math.round(bar.getBoundingClientRect().height);
  return Math.max(fallback, height + 16);
}

/**
 * Scrolls a collapsible section header into view with the shared offset.
 *
 * The admin shell scrolls inside `[data-app-scroll]`, not the window, and the
 * expanded content changes the layout height — so the scroll runs on the app
 * pane after two frames, once the section has opened and settled.
 */
export function scrollCollapsibleIntoView(
  id: string | null | undefined,
  offset: number = COLLAPSIBLE_SCROLL_OFFSET
): void {
  if (!id || typeof window === "undefined") return;

  window.requestAnimationFrame(() => {
    const element = document.getElementById(id);
    if (!element) return;
    window.requestAnimationFrame(() => {
      // `scrollNodeIntoAppView` targets the scroll pane and falls back to the window.
      scrollNodeIntoAppView(element, stickyOffset(offset));
    });
  });
}
