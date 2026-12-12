"use client";

import Link from "next/link";
import { Icon } from "../ui/icons";
import { STEPS } from "@/lib/constants";
import { phaseForStep, substepForStep } from "./package-step-phases";
import type { PackageStatus } from "@/lib/package-types";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

interface PageHeaderProps {
  currentStep?: number;
  packageTitle?: string | null;
  isEditing?: boolean;
  status?: PackageStatus;
  isSaving?: boolean;
  onUseTemplate?: () => void;
  onDuplicate?: () => void;
  onPreview?: () => void;
  onSaveDraft?: () => void;
  onStatusChange?: (status: PackageStatus) => void;
}

const STATUS_OPTIONS: { value: PackageStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "pending_review", label: "Pending Review" },
  { value: "published", label: "Published" },
  { value: "archived", label: "Archived" },
];

export default function PageHeader({
  currentStep = 1,
  packageTitle,
  isEditing = false,
  status = "draft",
  isSaving = false,
  onUseTemplate,
  onDuplicate,
  onPreview,
  onSaveDraft,
  onStatusChange,
}: PageHeaderProps) {
  const currentStepData = STEPS.find((s) => s.number === currentStep);
  const currentPhase = phaseForStep(currentStep);
  const currentSubstep = substepForStep(currentStep);
  const selectValue = STATUS_OPTIONS.some((o) => o.value === status)
    ? status
    : "draft";

  return (
    <div className="mb-6">
      <Link
        href="/packages"
        className="mb-3 flex w-fit items-center gap-1.5 text-sm text-ink-subtle transition-colors hover:text-ink-soft"
      >
        <Icon name="ArrowLeft" size={16} />
        <span>Back to package list</span>
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-ink">
            {isEditing ? packageTitle || "Edit Package" : "Add Package"}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px]">
            <span className="text-ink-muted">
              Step {currentStep} of {STEPS.length}
            </span>
            <span className="h-1 w-1 rounded-full bg-line-strong" />
            <span className="font-medium text-ink">
              {currentStepData?.title ?? "Supplier Source"}
            </span>
            <span className="h-1 w-1 rounded-full bg-line-strong" />
            <span className="text-ink-muted">
              {currentPhase.label} · Substep {currentSubstep.index} of{" "}
              {currentSubstep.total}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <NativeSelect
              value={selectValue}
              disabled={isSaving}
              onChange={(e) =>
                onStatusChange?.(e.target.value as PackageStatus)
              }
              wrapperClassName="w-auto"
              className="h-10 w-auto min-w-[150px] cursor-pointer rounded-lg border border-line bg-surface pl-3 pr-8 text-sm text-ink-soft transition-colors hover:border-line-strong focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          </div>

          <Button variant="outline"
            type="button"
            onClick={onUseTemplate}
            disabled={isEditing || isSaving}
            className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line px-3 text-sm text-ink-soft transition-colors hover:bg-surface-muted disabled:opacity-40"
          >
            <Icon name="FileSpreadsheet" size={14} />
            <span className="hidden sm:inline">Use Template</span>
          </Button>

          <Button variant="outline"
            type="button"
            onClick={onDuplicate}
            disabled={isSaving}
            className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line px-3 text-sm text-ink-soft transition-colors hover:bg-surface-muted disabled:opacity-40"
          >
            <Icon name="Copy" size={14} />
            <span className="hidden sm:inline">Duplicate Existing</span>
          </Button>

          <Button variant="outline"
            type="button"
            onClick={onPreview}
            disabled={isSaving}
            className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line px-3 text-sm text-ink-soft transition-colors hover:bg-surface-muted disabled:opacity-40"
          >
            <Icon name="EyeIcon" size={14} />
            <span className="hidden sm:inline">Preview</span>
          </Button>

          <Button
            type="button"
            onClick={onSaveDraft}
            disabled={isSaving}
            className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-brand-solid px-3.5 text-[12.5px] font-medium text-on-brand-solid transition-colors hover:bg-brand-solid-hover disabled:opacity-60"
          >
            <Icon name="Save" size={14} />
            {isSaving ? "Saving..." : "Save Draft"}
          </Button>
        </div>
      </div>
    </div>
  );
}
