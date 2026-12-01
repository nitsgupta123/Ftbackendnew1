"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface HoverTooltipProps {
  label: string;
  children: ReactNode;
  className?: string;
}

/**
 * Small portal-rendered tooltip used by the collapsed (rail) sidebar.
 * Rendered into `document.body` so the sidebar's `overflow` cannot clip it.
 */
export default function HoverTooltip({
  label,
  children,
  className = "",
}: HoverTooltipProps) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(
    null
  );

  const show = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    setPosition({ top: rect.top + rect.height / 2, left: rect.right + 8 });
  }, []);

  const hide = useCallback(() => setPosition(null), []);

  return (
    <>
      <div
        ref={anchorRef}
        className={className}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocusCapture={show}
        onBlurCapture={hide}
      >
        {children}
      </div>
      {position && typeof document !== "undefined"
        ? createPortal(
            <div
              role="tooltip"
              style={{ top: position.top, left: position.left }}
              className="pointer-events-none fixed z-[60] -translate-y-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[10.5px] font-medium leading-none text-surface shadow-[var(--shadow-pop)]"
            >
              {label}
            </div>,
            document.body
          )
        : null}
    </>
  );
}
