/**
 * Scroll helpers for the admin shell.
 *
 * The shell keeps the top bar outside the scrolling area, so page content scrolls
 * inside `<main data-app-scroll>` instead of the window. Anything that needs to
 * scroll a section into view must therefore target that pane and fall back to the
 * window (login screen, print view, tests).
 */

export const APP_SCROLL_SELECTOR = "[data-app-scroll]";

export function appScrollContainer(node: HTMLElement | null): HTMLElement | null {
  return node?.closest<HTMLElement>(APP_SCROLL_SELECTOR) ?? null;
}

/** Scroll the app content pane (or the window) so `node` sits `offset` px below the top. */
export function scrollNodeIntoAppView(node: HTMLElement | null, offset = 0) {
  if (!node) {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    return;
  }

  const container = appScrollContainer(node);
  if (container) {
    const top =
      node.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop -
      offset;
    container.scrollTo({ top: Math.max(0, top), left: 0, behavior: "auto" });
    return;
  }

  const top = node.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top: Math.max(0, top), left: 0, behavior: "auto" });
}
