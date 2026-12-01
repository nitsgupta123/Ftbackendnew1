"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNavPathActive } from "@/lib/nav-active";
import type { NavItem } from "@/lib/types";

const PANEL_WIDTH = 236;
const PANEL_OFFSET = 8;
const CLOSE_DELAY = 140;
const ANIMATION_MS = 150;

const linkBase =
  "flex items-center justify-between gap-2 rounded-md px-2 py-[5px] text-[12.5px] transition-colors";

interface SidebarFlyoutProps {
  item: NavItem;
  children: ReactNode;
  className?: string;
}

/**
 * Nested menu shown next to a collapsed (rail) sidebar entry that owns children.
 * Rendered in a portal with fixed positioning so the sidebar cannot clip it.
 */
export default function SidebarFlyout({
  item,
  children,
  className = "",
}: SidebarFlyoutProps) {
  const pathname = usePathname();
  const triggerRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);
  const unmountTimer = useRef<number | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(
    null
  );
  const [isOpen, setIsOpen] = useState(false);

  const clearCloseTimer = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const clearUnmountTimer = useCallback(() => {
    if (unmountTimer.current !== null) {
      window.clearTimeout(unmountTimer.current);
      unmountTimer.current = null;
    }
  }, []);

  const open = useCallback(() => {
    clearCloseTimer();
    clearUnmountTimer();
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const rows = item.children?.length ?? 0;
    const estimatedHeight = Math.min(420, 64 + rows * 30);
    const maxTop = Math.max(8, window.innerHeight - estimatedHeight - 8);
    setPosition({
      top: Math.min(Math.max(8, rect.top), maxTop),
      left: rect.right + PANEL_OFFSET,
    });
    // Let the closed state paint first so the slide-in transition runs.
    window.requestAnimationFrame(() => setIsOpen(true));
  }, [clearCloseTimer, clearUnmountTimer, item.children?.length]);

  const close = useCallback(() => {
    setIsOpen(false);
    clearUnmountTimer();
    unmountTimer.current = window.setTimeout(
      () => setPosition(null),
      ANIMATION_MS
    );
  }, [clearUnmountTimer]);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimer.current = window.setTimeout(close, CLOSE_DELAY);
  }, [clearCloseTimer, close]);

  useEffect(
    () => () => {
      clearCloseTimer();
      clearUnmountTimer();
    },
    [clearCloseTimer, clearUnmountTimer]
  );

  // Close after navigating.
  useEffect(() => {
    setIsOpen(false);
    setPosition(null);
  }, [pathname]);

  useEffect(() => {
    if (!position) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", scheduleClose);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", scheduleClose);
    };
  }, [position, scheduleClose, close]);

  const renderTitle = (label: string, href?: string) => {
    const active = href ? isNavPathActive(pathname, href) : false;
    const titleClass = `flex items-center justify-between gap-2 rounded-md px-2 pb-1 pt-1.5 text-[12px] font-semibold text-ink ${
      href ? "transition-colors hover:bg-surface-muted" : ""
    }`;

    return (
      <>
        {href ? (
          <Link
            href={href}
            role="menuitem"
            onClick={close}
            className={titleClass}
          >
            <span className="truncate">{label}</span>
            {active && (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
            )}
          </Link>
        ) : (
          <p className={titleClass}>{label}</p>
        )}
        <hr className="mx-1 mb-1 mt-0.5 border-t border-line" />
      </>
    );
  };

  const renderLink = (label: string, href: string, indent = false) => {
    const active = isNavPathActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        role="menuitem"
        onClick={close}
        className={`${linkBase} ${indent ? "pl-4" : ""} ${
          active
            ? "bg-surface-muted font-medium text-ink"
            : "text-ink-soft hover:bg-surface-muted hover:text-ink"
        }`}
      >
        <span className="truncate">{label}</span>
        {active && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />}
      </Link>
    );
  };

  return (
    <>
      <div
        ref={triggerRef}
        className={className}
        onMouseEnter={open}
        onMouseLeave={scheduleClose}
        onClick={open}
        onFocusCapture={open}
        onBlurCapture={scheduleClose}
      >
        {children}
      </div>
      {position && typeof document !== "undefined"
        ? createPortal(
            <div
              role="menu"
              aria-label={item.label}
              style={{
                top: position.top,
                left: position.left,
                width: PANEL_WIDTH,
              }}
              onMouseEnter={clearCloseTimer}
              onMouseLeave={scheduleClose}
              onFocusCapture={clearCloseTimer}
              onBlurCapture={scheduleClose}
              className={`fixed z-[60] max-h-[70vh] overflow-y-auto rounded-lg border border-line bg-surface p-1.5 shadow-[var(--shadow-pop)] transition-[opacity,transform] duration-150 ease-out will-change-transform ${
                isOpen
                  ? "translate-x-0 opacity-100"
                  : "pointer-events-none -translate-x-2 opacity-0"
              }`}
            >
              {renderTitle(item.label, item.href)}

              {item.children?.map((child) => {
                if (child.children?.length) {
                  return (
                    <div key={child.label} className="mt-1">
                      {renderTitle(child.label, child.href)}
                      {child.children.map((leaf) =>
                        leaf.href ? renderLink(leaf.label, leaf.href, true) : null
                      )}
                    </div>
                  );
                }
                return child.href ? renderLink(child.label, child.href) : null;
              })}
            </div>,
            document.body
          )
        : null}
    </>
  );
}
