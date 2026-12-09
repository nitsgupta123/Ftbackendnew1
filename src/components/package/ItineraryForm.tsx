"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../ui/icons";
import type { ItineraryData, ItineraryDay } from "@/lib/package-types";
import {
  clearItineraryDraft,
  coerceItineraryDays,
  dayHasUserContent,
  isEmptyRichText,
  parseDurationDays,
  readItineraryDraft,
  resolveItineraryDays,
  writeItineraryDraft,
} from "@/lib/itinerary-days";
import { itineraryImageAltError } from "@/lib/package-content";
import { uploadMediaFile } from "@/lib/media-api";
import { toast } from "sonner";
import { saveButtonLabel, stepPreviousButtonClass, stepSaveButtonClass, type StepFormBaseProps } from "./step-form-props";
import { Button } from "@/components/ui/button";
import BlogRichTextEditor from "@/components/blogs/RichTextEditorLazy";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { scrollNodeIntoAppView } from "@/lib/app-scroll";

interface ItineraryFormProps extends StepFormBaseProps {
  onNext: (data: ItineraryData) => void | boolean | Promise<void | boolean>;
  onPrevious: () => void;
  initialData?: ItineraryData | null;
  /** Package duration in days from Package Basics (`days` field). */
  packageDurationDays?: string | number | null;
  packageId?: number | null;
}

function ToggleBlock({
  label,
  enabled,
  onChange,
}: {
  label: string;
  enabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-full border border-line bg-surface">
      <span className="text-sm font-medium text-ink-soft">{label}</span>
      <ToggleSwitch
        checked={enabled}
        onCheckedChange={onChange}
        color="gold"
        aria-label={label}
      />
    </div>
  );
}

function PillTag({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center px-3 py-1 text-xs font-medium text-brand border border-brand/40 rounded-full bg-brand-soft">
      {label}
    </span>
  );
}

function storeRichText(html: string): string {
  return isEmptyRichText(html) ? "" : html;
}

function DayImageUpload({
  value,
  altText,
  onChange,
  onAltChange,
  onRemove,
}: {
  value: string | null | undefined;
  altText: string;
  onChange: (url: string | null) => void;
  onAltChange: (altText: string) => void;
  /** Clears the image and its alt text in one state update. */
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleUpload(file: File) {
    setUploading(true);
    setError(null);
    try {
      const result = await uploadMediaFile(file);
      onChange(result.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <Label className="block text-xs font-medium text-ink-soft mb-1.5">
        Day image
      </Label>
      <div className="rounded-lg border border-dashed border-line bg-surface-muted p-4">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp,image/svg+xml"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void handleUpload(file);
          }}
        />

        {value ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="overflow-hidden rounded-[10px] border border-line bg-surface shrink-0 w-full sm:w-40">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={value}
                alt={altText || "Day"}
                className="h-28 w-full object-cover"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="px-4 py-2 text-xs font-semibold text-brand bg-surface border border-brand rounded-[8px] hover:bg-brand-soft transition-colors"
              >
                {uploading ? "Uploading…" : "Replace"}
              </Button>
              <Button
                type="button"
                disabled={uploading}
                onClick={() => {
                  setError(null);
                  // One update: two separate patches would restore the removed URL
                  // because both are derived from the same stale day object.
                  onRemove();
                }}
                className="px-4 py-2 text-xs font-semibold text-danger bg-surface border border-danger rounded-[8px] hover:bg-danger-soft transition-colors"
              >
                Remove
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center py-2">
            <div className="w-11 h-11 rounded-full bg-surface border border-line flex items-center justify-center mb-2 shadow-sm">
              <Icon name="Upload" size={18} className="text-brand" />
            </div>
            <p className="text-xs text-ink-subtle mb-3">
              Optional photo for this day (JPEG, PNG, WebP)
            </p>
            <Button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="px-5 py-2 text-xs font-semibold text-brand bg-surface border border-brand rounded-[8px] hover:bg-brand-soft transition-colors"
            >
              {uploading ? "Uploading…" : "Upload image"}
            </Button>
          </div>
        )}

        {error ? <p className="mt-2 text-xs text-danger">{error}</p> : null}
      </div>
      <div className="mt-3">
        <Label className="block text-xs font-medium text-ink-soft mb-1.5">
          Alt text
        </Label>
        <Input
          type="text"
          placeholder="Describe the image for travellers who cannot see it"
          className="w-full h-[48px] px-4 text-sm border border-line rounded-[10px] bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
          value={altText}
          onChange={(event) => onAltChange(event.target.value)}
        />
        <p className="mt-1.5 text-xs text-ink-subtle">
          {value ? "Required for this image." : "Required once a day image is uploaded."}
        </p>
      </div>
    </div>
  );
}

interface DayCardProps {
  day: ItineraryDay;
  isOpen: boolean;
  onToggle: () => void;
  onChange: (day: ItineraryDay) => void;
}

/** The app bar now lives outside the content pane, so keep the day heading just below it. */
const DAY_HEADER_SCROLL_OFFSET = 16;

function scrollDayTitleIntoView(card: HTMLElement) {
  scrollNodeIntoAppView(card, DAY_HEADER_SCROLL_OFFSET);
}

function DayCard({ day, isOpen, onToggle, onChange }: DayCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const wasOpen = useRef(isOpen);
  const alignPending = useRef(false);

  useLayoutEffect(() => {
    const justOpened = isOpen && !wasOpen.current;
    wasOpen.current = isOpen;
    if (justOpened) alignPending.current = true;
    if (!isOpen) {
      alignPending.current = false;
      return;
    }
    if (!alignPending.current) return;

    const align = () => {
      const card = cardRef.current;
      if (!card) return;
      scrollDayTitleIntoView(card);
    };

    align();
    // A second pass catches layout from the day that just collapsed, and
    // keeps focus on the title from pushing the heading back under the header.
    const frame = window.requestAnimationFrame(() => {
      align();
      titleInputRef.current?.focus({ preventScroll: true });
      align();
      alignPending.current = false;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen]);

  const update = (patch: Partial<ItineraryDay>) => {
    onChange({ ...day, ...patch });
  };

  const inputClass =
    "w-full h-[48px] px-4 text-sm border border-line rounded-[10px] bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors";

  const textareaClass =
    "w-full px-4 py-3 text-sm border border-line rounded-[10px] bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors resize-y";

  const labelClass = "block text-xs font-medium text-ink-soft mb-1.5";

  return (
    <div
      ref={cardRef}
      className="bg-surface rounded-[16px] border border-line shadow-sm overflow-hidden scroll-mt-24"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full px-6 py-4 border-b border-line bg-surface-muted flex items-center justify-between gap-3 text-left hover:bg-surface-muted transition-colors"
      >
        <h3 className="text-base font-semibold text-ink">
          Day {day.dayNumber}
          {day.title ? (
            <span className="ml-2 font-normal text-ink-muted">— {day.title}</span>
          ) : null}
        </h3>
        <Icon
          name={isOpen ? "ChevronDown" : "ChevronRight"}
          size={18}
          className="text-ink-subtle shrink-0"
        />
      </button>

      {isOpen ? (
        <div className="p-6 space-y-5">
          <div>
            <Label className={labelClass}>Day title</Label>
            <Input
              ref={titleInputRef}
              type="text"
              placeholder="e.g., Arrival in Singapore"
              className={inputClass}
              value={day.title ?? ""}
              onChange={(e) => update({ title: e.target.value })}
            />
            <p className="mt-1.5 text-xs text-ink-subtle">
              Day {day.dayNumber} is added automatically. Enter only the title.
            </p>
          </div>

          <DayImageUpload
            value={day.imageUrl}
            altText={day.imageAlt ?? ""}
            onChange={(imageUrl) => update({ imageUrl })}
            onAltChange={(imageAlt) => update({ imageAlt })}
            onRemove={() => update({ imageUrl: null, imageAlt: "" })}
          />

          <div>
            <Label className={labelClass}>Description</Label>
            <BlogRichTextEditor
              value={day.description ?? ""}
              onChange={(html) => {
                const next = storeRichText(html);
                if (next === (day.description ?? "")) return;
                update({ description: next });
              }}
              placeholder="Structure this day for clients — morning, afternoon, evening, transfers, and what they will see…"
              defaultHeight={180}
              minHeight={120}
              maxHeight={640}
            />
            <p className="mt-1.5 text-xs italic text-ink-subtle">
              Use headings, bullets, and emphasis so the day reads clearly for consultants and clients.
            </p>
          </div>

          <div>
            <Label className={labelClass}>Highlights</Label>
            <Textarea
              placeholder="Key highlights for this day. Activities belong here."
              rows={3}
              className={textareaClass}
              value={day.highlights ?? ""}
              onChange={(e) => update({ highlights: e.target.value })}
            />
          </div>

          <div>
            <Label className={labelClass}>Dietary notes</Label>
            <Textarea
              placeholder="Dietary requirements or food availability notes..."
              rows={3}
              className={textareaClass}
              value={day.dietaryNotes ?? ""}
              onChange={(e) => update({ dietaryNotes: e.target.value })}
            />
          </div>

          <div>
            <Label className={labelClass}>Internal consultant notes</Label>
            <p className="mb-1.5 text-xs text-ink-subtle">
              Visible only to internal consultants. Clients do not see this on the website.
            </p>
            <Textarea
              placeholder="Notes visible only to consultants..."
              rows={4}
              className={textareaClass}
              value={day.internalNotes ?? ""}
              onChange={(e) => update({ internalNotes: e.target.value })}
            />
          </div>

          <div>
            <Label className={labelClass}>Meals</Label>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <ToggleBlock
                label="Breakfast"
                enabled={day.breakfast ?? false}
                onChange={(value) => update({ breakfast: value })}
              />
              <ToggleBlock
                label="Lunch"
                enabled={day.lunch ?? false}
                onChange={(value) => update({ lunch: value })}
              />
              <ToggleBlock
                label="Dinner"
                enabled={day.dinner ?? false}
                onChange={(value) => update({ dinner: value })}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function ItineraryForm({
  onNext,
  onPrevious,
  isSaving = false,
  initialData,
  packageDurationDays,
  packageId = null,
}: ItineraryFormProps) {
  const duration = parseDurationDays(packageDurationDays);
  const savedDays = useMemo(() => coerceItineraryDays(initialData), [initialData]);
  const savedKey = JSON.stringify(savedDays);
  const sourceKey = `${packageId ?? "new"}|${duration}|${savedKey}`;

  const [appliedSourceKey, setAppliedSourceKey] = useState(sourceKey);
  const [days, setDays] = useState<ItineraryDay[]>(() =>
    resolveItineraryDays(
      packageDurationDays,
      savedDays,
      readItineraryDraft(packageId)
    )
  );
  const [openDayNumber, setOpenDayNumber] = useState<number | null>(() =>
    duration >= 1 ? 1 : null
  );
  const daysRef = useRef(days);
  daysRef.current = days;

  if (appliedSourceKey !== sourceKey) {
    const nextDays = resolveItineraryDays(
      packageDurationDays,
      savedDays,
      readItineraryDraft(packageId),
      days
    );
    setAppliedSourceKey(sourceKey);
    setDays(nextDays);
    const nextOpen =
      duration < 1 ? null : openDayNumber != null && openDayNumber <= Math.max(duration, nextDays.length) ? openDayNumber : 1;
    if (nextOpen !== openDayNumber) setOpenDayNumber(nextOpen);
  }

  useEffect(() => {
    if (!packageId) return;
    if (days.some(dayHasUserContent)) {
      writeItineraryDraft(packageId, days);
      return;
    }
    // Package duration can arrive a render later. Don't drop a stored draft before those days exist.
    if (duration < 1 || savedDays.some(dayHasUserContent)) return;
    clearItineraryDraft(packageId);
  }, [packageId, days, duration, savedDays]);

  const updateDay = (index: number, day: ItineraryDay) => {
    setDays((prev) => prev.map((d, i) => (i === index ? day : d)));
  };

  const handleToggleDay = (dayNumber: number) => {
    setOpenDayNumber((prev) => (prev === dayNumber ? null : dayNumber));
  };

  const itineraryGuideTags = [
    "Automatic day numbers",
    "Day title",
    "Day image and alt text",
    "Highlights",
    "Dietary notes",
    "Internal consultant notes",
    "Meals",
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-surface rounded-lg border border-line px-6 pt-6 pb-5">
        <div className="flex items-center gap-2.5 mb-2">
          <h2 className="text-lg font-semibold text-ink">Itinerary</h2>
          <Button
            type="button"
            className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-line text-ink-subtle hover:bg-gray-300 hover:text-ink-muted transition-colors"
            title="Info"
          >
            <span className="text-[10.5px] font-bold leading-none">i</span>
          </Button>
        </div>
        <p className="text-sm text-ink-subtle leading-relaxed max-w-3xl">
          Day 1, Day 2 and so on are displayed automatically from the package duration.
          Enter only the title for each day. Activities belong in Highlights. Mobility
          and supplier notes belong in the day description.
        </p>
      </div>

      <div className="bg-brand-soft border border-brand/30 rounded-lg p-4">
        <p className="text-sm text-warning mb-3 leading-relaxed">
          {days.length >= 1 ? (
            <>
              {duration >= 1 ? (
                <>
                  Package duration is <strong>{duration} day{duration === 1 ? "" : "s"}</strong>
                  {" — "}
                  {days.length} itinerary day{days.length === 1 ? "" : "s"} ready to edit.
                </>
              ) : (
                <>
                  {days.length} itinerary day{days.length === 1 ? "" : "s"} restored.
                  Set <strong>Days</strong> under Package Basics if this count should change.
                </>
              )}
            </>
          ) : (
            <>
              Set <strong>Days</strong> under Package Basics to generate itinerary tabs
              automatically.
            </>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          {itineraryGuideTags.map((tag) => (
            <PillTag key={tag} label={tag} />
          ))}
        </div>
      </div>

      {days.length === 0 ? (
        <div className="bg-surface rounded-lg border border-dashed border-line px-6 py-10 text-center">
          <p className="text-sm text-ink-muted">
            No itinerary days yet. Go back to Package Basics and enter the package
            duration (Days).
          </p>
        </div>
      ) : (
        days.map((day, index) => (
          <DayCard
            key={day.dayNumber}
            day={day}
            isOpen={openDayNumber === day.dayNumber}
            onToggle={() => handleToggleDay(day.dayNumber)}
            onChange={(updated) => updateDay(index, updated)}
          />
        ))
      )}

      <div className="bg-surface rounded-lg border border-line px-6 py-4 flex items-center justify-between flex-wrap gap-3">
        <Button
          type="button"
          onClick={onPrevious}
          className={stepPreviousButtonClass}
        >
          <Icon name="ChevronLeft" size={16} />
          Previous
        </Button>

        <p className="text-xs text-ink-subtle flex-1 text-center">
          Save as you go. Incomplete sections stay as draft.
        </p>

        <Button
          type="button"
          onClick={() => {
            const daysToSave = daysRef.current;
            const altError = itineraryImageAltError(daysToSave);
            if (altError) {
              toast.error(altError);
              return;
            }
            const payload = { days: daysToSave };
            void Promise.resolve(onNext(payload)).then((saved) => {
              if (saved) clearItineraryDraft(packageId);
            });
          }}
          disabled={isSaving}
          data-package-step-save="" className={stepSaveButtonClass}
        >
          {saveButtonLabel(isSaving)}
          <Icon name="ChevronRight" size={16} />
        </Button>
      </div>
    </div>
  );
}
