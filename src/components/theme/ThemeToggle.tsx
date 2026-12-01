"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/icons";
import { useTheme } from "@/components/theme/ThemeProvider";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  className?: string;
}

// `true` only after hydration, so the server HTML and the first client render
// always agree on the icon (no hydration mismatch warning).
const noopSubscribe = () => () => {};

export default function ThemeToggle({ className }: ThemeToggleProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const isDark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-ink-muted",
        "transition-colors hover:bg-surface-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30",
        className,
      )}
    >
      <Icon name={isDark ? "Sun" : "Moon"} size={16} />
    </button>
  );
}
