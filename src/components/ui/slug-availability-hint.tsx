"use client";

import { Icon } from "@/components/ui/icons";
import type { SlugAvailabilityState } from "@/components/ui/use-slug-availability";

interface SlugAvailabilityHintProps {
  state: SlugAvailabilityState;
  onUseSuggestion?: (suggestion: string) => void;
}

/** Inline "available / already in use" feedback under a URL slug input. */
export default function SlugAvailabilityHint({
  state,
  onUseSuggestion,
}: SlugAvailabilityHintProps) {
  if (state.status === "idle") return null;

  if (state.status === "checking") {
    return (
      <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-subtle">
        <Icon name="Loader2" size={12} className="animate-spin" />
        Checking availability…
      </p>
    );
  }

  if (state.status === "error") {
    return (
      <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-subtle">
        <Icon name="AlertCircle" size={12} />
        Could not check availability right now.
      </p>
    );
  }

  if (state.status === "available") {
    return (
      <p className="mt-1 flex items-center gap-1.5 text-xs text-success">
        <Icon name="Check" size={12} />
        This slug is available.
      </p>
    );
  }

  return (
    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-danger">
      <Icon name="AlertCircle" size={12} />
      <span>This slug is already in use.</span>
      {state.suggestion && onUseSuggestion && (
        <button
          type="button"
          onClick={() => onUseSuggestion(state.suggestion as string)}
          className="font-semibold underline underline-offset-2 hover:text-danger/80"
        >
          Use “{state.suggestion}”
        </button>
      )}
    </p>
  );
}
