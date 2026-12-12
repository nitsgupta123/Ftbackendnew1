"use client";

import { useEffect, useState } from "react";
import { Icon } from "../ui/icons";
import BlogRichTextEditor from "@/components/blogs/RichTextEditorLazy";
import { ConsultantCrmPanels, DevicePreviewFrame } from "@/components/packages/PackageConsultantBrief";
import { mergeObjectionText } from "@/lib/package-content";
import CollapsibleSection from "./CollapsibleSection";
import type { ConsultantViewData, PackageRecord } from "@/lib/package-types";
import { saveButtonLabel, stepPreviousButtonClass, stepSaveButtonClass, type StepFormBaseProps } from "./step-form-props";
import { Button } from "@/components/ui/button";

interface ConsultantViewFormProps extends StepFormBaseProps {
  onNext: (data: ConsultantViewData) => void;
  onPrevious: () => void;
  initialData?: ConsultantViewData | null;
  packageRecord?: PackageRecord | null;
}

interface FieldConfig {
  label: string;
  placeholder: string;
  hint?: string;
  stateKey: keyof ConsultantViewData;
  wide?: boolean;
}

const FIELDS: FieldConfig[] = [
  {
    label: "Internal summary",
    placeholder: "Brief internal summary of the package...",
    stateKey: "internalSummary",
  },
  {
    label: "How to sell this package",
    placeholder: "Key selling points and approach tips...",
    stateKey: "howToSell",
  },
  {
    label: "Best client profile",
    placeholder: "Describe the ideal client persona for this package...",
    stateKey: "bestClientProfile",
  },
  {
    label: "Common objections and suggested responses",
    placeholder: "Write the objection, then the response consultants should use underneath it. One pair per block.",
    hint: "Combined field. Objections and the recommended responses live together so nothing gets mismatched.",
    stateKey: "commonObjections",
    wide: true,
  },
  {
    label: "Upsell ideas",
    placeholder: "Upgrade paths, add-ons, and cross-sell opportunities...",
    stateKey: "upsellIdeas",
  },
  {
    label: "Do not promise",
    placeholder: "Things consultants must not guarantee or promise...",
    stateKey: "doNotPromise",
  },
  {
    label: "Known risks",
    placeholder: "Potential risks, disclaimers, or watch-outs...",
    stateKey: "knownRisks",
  },
  {
    label: "Visa and passport reminders",
    placeholder: "Passport validity, likely visa needs, documents consultants should check early.",
    stateKey: "visaPassportReminders",
  },
  {
    label: "Halal and dietary positioning",
    placeholder: "How confidently we can position halal, vegetarian or other meal support.",
    stateKey: "halalDietaryPositioning",
  },
  {
    label: "Client suitability notes",
    placeholder: "Families, elderly travellers, mobility concerns, honeymooners, groups, first-time travellers.",
    stateKey: "clientSuitabilityNotes",
  },
  {
    label: "Urgency or follow-up guidance",
    placeholder: "When to call, when to follow up, when to re-check supplier rates.",
    stateKey: "urgencyFollowUpGuidance",
  },
];

function readValues(data?: ConsultantViewData | null): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of FIELDS) {
    values[field.stateKey] = data?.[field.stateKey] ?? "";
  }
  // Objections and responses are now one field; legacy rows are merged on read.
  values.commonObjections = mergeObjectionText(data);
  return values;
}

function ConsultantFieldCard({
  id,
  label,
  placeholder,
  hint,
  value,
  onChange,
  open,
  onToggle,
}: {
  id: string;
  label: string;
  placeholder: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  open: boolean;
  onToggle: (open: boolean) => void;
}) {
  return (
    <CollapsibleSection
      id={id}
      title={label}
      description={hint || placeholder}
      open={open}
      onToggle={onToggle}
    >
      <BlogRichTextEditor
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        defaultHeight={140}
        minHeight={120}
        maxHeight={480}
        compact
      />
    </CollapsibleSection>
  );
}

export default function ConsultantViewForm({
  onNext,
  onPrevious,
  isSaving = false,
  initialData,
  packageRecord,
}: ConsultantViewFormProps) {
  const [formValues, setFormValues] = useState<Record<string, string>>(() => readValues(initialData));
  // Each consultant field is its own collapsible section (checklist section 8).
  // Fields that already have content start open; empty ones stay collapsed.
  const [openMap, setOpenMap] = useState<Record<string, boolean>>({});
  const isOpen = (key: string) =>
    openMap[key] ?? Boolean((formValues[key] ?? "").replace(/<[^>]*>/g, "").trim());
  const setAllOpen = (open: boolean) =>
    setOpenMap(Object.fromEntries(FIELDS.map((field) => [field.stateKey, open])));
  const sectionToggleClass =
    "h-9 px-3 text-xs font-semibold rounded-lg border border-line bg-surface text-ink hover:bg-surface-muted transition-colors";

  useEffect(() => {
    setFormValues(readValues(initialData));
  }, [initialData]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-surface rounded-lg border border-line px-6 pt-6 pb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-ink">Consultant View</h2>
          <p className="text-sm text-ink-subtle mt-1.5 max-w-3xl leading-relaxed">
            The tour package details below are read-only and show every photo and section
            saved on this package. The consultant notes underneath are internal sales notes
            shown to consultants only.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setAllOpen(true)} className={sectionToggleClass}>
            Expand all
          </button>
          <button type="button" onClick={() => setAllOpen(false)} className={sectionToggleClass}>
            Collapse all
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-brand/30 bg-brand-soft px-5 py-4 text-sm text-brand-ink leading-relaxed">
        Consultants can view the supplier brochure, Internal Supplier Notes, package
        pricing, itinerary, hotels, inclusions, exclusions, Important Notes, and booking
        policies. They cannot edit those records.
      </div>

      <DevicePreviewFrame>
        <ConsultantCrmPanels pkg={packageRecord ?? null} />
      </DevicePreviewFrame>

      <div className="bg-surface rounded-lg border border-line px-6 pt-5 pb-4">
        <h3 className="text-sm font-bold text-ink">Consultant notes</h3>
        <p className="mt-1 text-xs text-ink-subtle">
          Internal sales notes shown to consultants only. Each field below opens and closes on its own.
        </p>
      </div>

      <div className="space-y-4">
        {FIELDS.map((field) => (
          <ConsultantFieldCard
            key={field.stateKey}
            id={`consultant-${field.stateKey}`}
            label={field.label}
            placeholder={field.placeholder}
            hint={field.hint}
            value={formValues[field.stateKey] || ""}
            onChange={(value) => setFormValues((prev) => ({ ...prev, [field.stateKey]: value }))}
            open={isOpen(field.stateKey)}
            onToggle={(open) => setOpenMap((prev) => ({ ...prev, [field.stateKey]: open }))}
          />
        ))}
      </div>

      <div className="bg-surface rounded-lg border border-line px-6 py-4 flex items-center justify-between flex-wrap gap-3">
        <Button type="button" onClick={onPrevious} className={stepPreviousButtonClass}>
          <Icon name="ChevronLeft" size={16} />
          Previous
        </Button>
        <p className="text-xs text-ink-subtle flex-1 text-center">Incomplete sections stay as draft.</p>
        <Button
          type="button"
          onClick={() =>
            onNext({
              ...(formValues as ConsultantViewData),
              // Objections and responses are stored together in commonObjections now.
              suggestedResponse: "",
            })
          }
          disabled={isSaving}
          data-package-step-save=""
          className={stepSaveButtonClass}
        >
          {saveButtonLabel(isSaving)}
          <Icon name="ChevronRight" size={16} />
        </Button>
      </div>
    </div>
  );
}
