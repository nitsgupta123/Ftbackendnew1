"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { Icon } from "../ui/icons";

import { inclusionImportantInfo } from "@/lib/package-content";
import type { InclusionsData } from "@/lib/package-types";
import BlogRichTextEditor from "@/components/blogs/RichTextEditorLazy";
import { saveButtonLabel, stepPreviousButtonClass, stepSaveButtonClass, type StepFormBaseProps } from "./step-form-props";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleSwitch } from "@/components/ui/toggle-switch";

interface InclusionsFormProps extends StepFormBaseProps {
  onNext: (data: InclusionsData) => void;
  onPrevious: () => void;
  initialData?: InclusionsData | null;
  /** Notes still stored on Package Basics until this step is saved. */
  legacyImportantInfo?: string;
}

function readImportantInfo(
  data: InclusionsData | null | undefined,
  legacyImportantInfo?: string
): string {
  return inclusionImportantInfo(data, legacyImportantInfo);
}

function asStringArray(value: unknown, fallback: string[] = []): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }
  return fallback;
}

function inclusionsSyncKey(
  data: InclusionsData | null | undefined,
  legacyImportantInfo?: string
): string | null {
  if (!data && !legacyImportantInfo) return null;
  return JSON.stringify({
    included: asStringArray(data?.included),
    excluded: asStringArray(data?.excluded),
    optionalAddons: asStringArray(data?.optionalAddons),
    importantInfo: readImportantInfo(data, legacyImportantInfo),
    consultantMustExplain: data?.consultantMustExplain ?? true,
  });
}

/* -------------------------------------------------------------------------- */
/*  Tag Item Chip — inline edit + delete                                      */
/* -------------------------------------------------------------------------- */
const tagIconBtnClass =
  "inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-ink-subtle hover:text-ink hover:bg-surface-muted transition-colors";

function TagItem({
  label,
  onEdit,
  onRemove,
}: {
  label: string;
  onEdit: (next: string) => void;
  onRemove: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(label);
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isEditing) setDraft(label);
  }, [label, isEditing]);

  const commit = () => {
    const trimmed = (inputRef.current?.value ?? draft).trim();
    if (!trimmed) {
      setError(true);
      inputRef.current?.focus();
      return;
    }
    setError(false);
    if (trimmed !== label) onEdit(trimmed);
    setIsEditing(false);
  };

  const cancel = () => {
    setDraft(label);
    setError(false);
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="space-y-1">
        <div className="flex items-center gap-1.5">
          <Input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (error) setError(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commit();
              } else if (e.key === "Escape") {
                e.preventDefault();
                cancel();
              }
            }}
            aria-invalid={error || undefined}
            autoFocus
            className="flex-1 h-[38px] px-3 text-sm border border-line rounded-[8px] bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
          />
          <button
            type="button"
            onClick={commit}
            className={`${tagIconBtnClass} text-success hover:text-success hover:bg-success-soft`}
            aria-label="Save"
            title="Save"
          >
            <Check size={14} />
          </button>
          <button
            type="button"
            onClick={cancel}
            className={`${tagIconBtnClass} text-danger hover:text-danger hover:bg-danger-soft`}
            aria-label="Cancel"
            title="Cancel"
          >
            <X size={14} />
          </button>
        </div>
        {error && (
          <p className="text-xs text-danger">Enter a value before saving.</p>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 bg-surface border border-line rounded-[8px] px-3 py-[8px] transition-all duration-200 hover:border-line-strong">
      <span className="text-sm text-ink font-medium truncate pr-1">
        {label}
      </span>
      <div className="flex items-center gap-0.5 flex-shrink-0">
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className={tagIconBtnClass}
          aria-label={`Edit ${label}`}
          title="Edit"
        >
          <Pencil size={13} />
        </button>
        <button
          type="button"
          onClick={onRemove}
          className={`${tagIconBtnClass} hover:text-red-500 hover:bg-danger-soft`}
          aria-label={`Delete ${label}`}
          title="Delete"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Column 1: Included — always-visible input + "+ Add" button                */
/* -------------------------------------------------------------------------- */
function IncludedColumn({
  items,
  onAdd,
  onEdit,
  onRemove,
}: {
  items: string[];
  onAdd: (value: string) => void;
  onEdit: (index: number, value: string) => void;
  onRemove: (index: number) => void;
}) {
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const trimmed = (inputRef.current?.value ?? inputValue).trim();
    if (!trimmed) {
      setError(true);
      inputRef.current?.focus();
      return;
    }
    setError(false);
    onAdd(trimmed);
    setInputValue("");
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  return (
    <div className="bg-surface rounded-lg border border-line p-6 flex flex-col h-full">
      <h3 className="text-sm font-bold text-ink mb-4">Included</h3>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Input
            ref={inputRef}
            type="text"
            placeholder="Enter included item"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              if (error) setError(false);
            }}
            aria-invalid={error || undefined}
            className="w-full h-[44px] px-4 text-sm border border-line rounded-[10px] bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-all duration-200 hover:border-line-strong"
          />
          {error && (
            <p className="mt-1.5 text-xs text-danger">Enter an item before adding.</p>
          )}
        </div>

        <button
          type="submit"
          className="w-fit h-[42px] px-4 text-sm font-medium btn-blue-1 rounded-md inline-flex items-center justify-center gap-2 shadow-sm"
        >
          <Plus size={15} aria-hidden />
          Add
        </button>
      </form>

      {items.length > 0 && (
        <div className="space-y-2.5 mt-4">
          {items.map((item, idx) => (
            <TagItem
              key={`${item}-${idx}`}
              label={item}
              onEdit={(value) => onEdit(idx, value)}
              onRemove={() => onRemove(idx)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Column 2 / 3: Always-visible input + "+ Add" on top (like Included)       */
/* -------------------------------------------------------------------------- */
function TagColumnCard({
  title,
  items,
  onAdd,
  onEdit,
  onRemove,
  placeholder,
}: {
  title: string;
  items: string[];
  onAdd: (value: string) => void;
  onEdit: (index: number, value: string) => void;
  onRemove: (index: number) => void;
  placeholder: string;
}) {
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const trimmed = (inputRef.current?.value ?? inputValue).trim();
    if (!trimmed) {
      setError(true);
      inputRef.current?.focus();
      return;
    }
    setError(false);
    onAdd(trimmed);
    setInputValue("");
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  return (
    <div className="bg-surface rounded-lg border border-line p-6 flex flex-col h-full">
      <h3 className="text-sm font-bold text-ink mb-4">{title}</h3>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Input
            ref={inputRef}
            type="text"
            placeholder={placeholder}
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              if (error) setError(false);
            }}
            aria-invalid={error || undefined}
            className="w-full h-[44px] px-4 text-sm border border-line rounded-[10px] bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-all duration-200 hover:border-line-strong"
          />
          {error && (
            <p className="mt-1.5 text-xs text-danger">Enter an item before adding.</p>
          )}
        </div>

        <button
          type="submit"
          className="w-fit h-[42px] px-4 text-sm font-medium btn-blue-2 rounded-md inline-flex items-center justify-center gap-2 shadow-sm"
        >
          <Plus size={15} aria-hidden />
          Add
        </button>
      </form>

      {items.length > 0 && (
        <div className="space-y-2.5 mt-4">
          {items.map((item, idx) => (
            <TagItem
              key={`${item}-${idx}`}
              label={item}
              onEdit={(value) => onEdit(idx, value)}
              onRemove={() => onRemove(idx)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Footer Toggle Card                                                        */
/* -------------------------------------------------------------------------- */
function ConsultantToggleCard({
  active,
  onChange,
}: {
  active: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div
      onClick={() => onChange(!active)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onChange(!active);
        }
      }}
      className="flex items-center justify-between bg-surface border border-line rounded-lg px-5 py-4 cursor-pointer select-none transition-all duration-200 hover:border-line-strong focus:outline-none focus:ring-2 focus:ring-brand/20"
    >
      <span className="text-sm font-bold text-ink leading-snug max-w-[75%]">
        Consultant must explain these before booking
      </span>

      <div className="flex items-center gap-3 flex-shrink-0">
        <span
          className={`text-sm font-semibold transition-colors duration-200 ${
            active ? "text-success" : "text-ink-muted"
          }`}
        >
          {active ? "Yes" : "No"}
        </span>
        <ToggleSwitch
          checked={active}
          onCheckedChange={onChange}
          size="lg"
          color="emerald"
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Main InclusionsForm Component                                             */
/* -------------------------------------------------------------------------- */
export default function InclusionsForm({
  onNext,
  onPrevious,
  initialData,
  legacyImportantInfo,
  isSaving = false,
}: InclusionsFormProps) {
  const [included, setIncluded] = useState<string[]>(() => asStringArray(initialData?.included));
  const [excluded, setExcluded] = useState<string[]>(() =>
    asStringArray(initialData?.excluded, [
      "International",
      "Visa fees",
      "Travel insura",
      "City tax or to",
    ])
  );
  const [optionalAddons, setOptionalAddons] = useState<string[]>(() =>
    asStringArray(initialData?.optionalAddons, ["Travel insura", "Visa support", "Private guide"])
  );

  const [importantInfo, setImportantInfo] = useState(() =>
    readImportantInfo(initialData, legacyImportantInfo)
  );
  const [consultantMustExplain, setConsultantMustExplain] = useState(
    initialData?.consultantMustExplain ?? true
  );

  const syncKey = inclusionsSyncKey(initialData, legacyImportantInfo);
  const lastSyncedKey = useRef<string | null>(null);

  useEffect(() => {
    if (!syncKey) return;
    // Only re-hydrate when saved/server inclusions actually change (not on new object refs).
    if (lastSyncedKey.current === syncKey) return;
    lastSyncedKey.current = syncKey;

    if (initialData) {
      setIncluded(asStringArray(initialData.included));
      setExcluded(asStringArray(initialData.excluded));
      setOptionalAddons(asStringArray(initialData.optionalAddons));
      setConsultantMustExplain(initialData.consultantMustExplain ?? true);
    }
    setImportantInfo(readImportantInfo(initialData, legacyImportantInfo));
  }, [syncKey, initialData, legacyImportantInfo]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-surface rounded-lg border border-line px-6 pt-6 pb-5">
        <h2 className="text-lg font-bold text-ink">
          Inclusions, Exclusions & Add-ons
        </h2>
        <p className="text-sm text-ink-subtle mt-1.5 max-w-3xl leading-relaxed">
          Anything not included should be clearly excluded or listed as an
          optional add-on.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <IncludedColumn
          items={included}
          onAdd={(value) => setIncluded((prev) => [...prev, value])}
          onEdit={(index, value) =>
            setIncluded((prev) => prev.map((item, i) => (i === index ? value : item)))
          }
          onRemove={(index) =>
            setIncluded((prev) => prev.filter((_, i) => i !== index))
          }
        />

        <TagColumnCard
          title="Excluded"
          items={excluded}
          placeholder="Add exclusion"
          onAdd={(value) => setExcluded((prev) => [...prev, value])}
          onEdit={(index, value) =>
            setExcluded((prev) => prev.map((item, i) => (i === index ? value : item)))
          }
          onRemove={(index) =>
            setExcluded((prev) => prev.filter((_, i) => i !== index))
          }
        />

        <TagColumnCard
          title="Optional add-ons"
          items={optionalAddons}
          placeholder="Add optional"
          onAdd={(value) => setOptionalAddons((prev) => [...prev, value])}
          onEdit={(index, value) =>
            setOptionalAddons((prev) => prev.map((item, i) => (i === index ? value : item)))
          }
          onRemove={(index) =>
            setOptionalAddons((prev) => prev.filter((_, i) => i !== index))
          }
        />
      </div>

      <div className="bg-surface rounded-lg border border-line p-5">
        <h3 className="text-sm font-bold text-ink mb-1">Important Notes</h3>
        <p className="text-xs text-ink-subtle mb-3 leading-relaxed">
          Shown to clients. Use the formatting toolbar for bold, lists, and links.
          Put local fees, taxes, and booking conditions here. Non-refundable
          components stay under Booking Policy.
        </p>
        <BlogRichTextEditor
          value={importantInfo}
          onChange={setImportantInfo}
          placeholder="Enter important notes that will be visible to clients…"
          defaultHeight={180}
          minHeight={140}
          maxHeight={600}
        />
      </div>

      <ConsultantToggleCard
        active={consultantMustExplain}
        onChange={setConsultantMustExplain}
      />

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
          ... Incomplete sections stay as draft.
        </p>

        <Button
          type="button"
          onClick={() =>
            onNext({
              included,
              excluded,
              optionalAddons,
              importantInfo,
              consultantMustExplain,
            })
          }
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
