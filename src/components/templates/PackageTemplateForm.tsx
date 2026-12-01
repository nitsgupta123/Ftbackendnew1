"use client";

import { useEffect, useState } from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Icon } from "@/components/ui/icons";
import {
  createPackageTemplateSchema,
  type CreatePackageTemplateFormValues,
} from "@/lib/validation";
import { slugify } from "@/lib/slug";
import {
  TEMPLATE_STEP_OPTIONS,
  type PackageTemplateRecord,
} from "@/lib/package-template-types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { ToggleSwitch } from "@/components/ui/toggle-switch";

const inputClass =
  "w-full h-11 px-3 rounded-lg border border-line bg-surface text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand";
const textareaClass =
  "w-full px-3 py-2.5 rounded-lg border border-line bg-surface text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand resize-y min-h-[88px]";

interface PackageTemplateFormProps {
  initialData?: PackageTemplateRecord | null;
  isSaving?: boolean;
  onSubmit: (data: CreatePackageTemplateFormValues) => Promise<void>;
  onCancel: () => void;
}

function TemplateToggleField({
  label,
  enabled,
  onChange,
}: {
  label: string;
  enabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3">
      <span className="text-sm font-medium text-ink-soft">{label}</span>
      <ToggleSwitch checked={enabled} onCheckedChange={onChange} />
    </div>
  );
}

export default function PackageTemplateForm({
  initialData,
  isSaving = false,
  onSubmit,
  onCancel,
}: PackageTemplateFormProps) {
  const isEdit = Boolean(initialData);
  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CreatePackageTemplateFormValues>({
    resolver: zodResolver(createPackageTemplateSchema),
    defaultValues: {
      name: initialData?.name ?? "",
      slug: initialData?.slug ?? "",
      description: initialData?.description ?? "",
      template_type: initialData?.template_type ?? "partial",
      included_steps: initialData?.included_steps ?? [2, 7, 8],
      display_order: initialData?.display_order ?? 0,
      status: initialData?.status ?? "active",
      is_default: initialData?.is_default ?? false,
    },
  });

  const nameValue = useWatch({ control, name: "name" }) ?? "";
  const slugValue = useWatch({ control, name: "slug" }) ?? "";
  const includedSteps = useWatch({ control, name: "included_steps" }) ?? [];
  const [slugTouched, setSlugTouched] = useState(false);

  useEffect(() => {
    if (initialData) {
      reset({
        name: initialData.name,
        slug: initialData.slug,
        description: initialData.description ?? "",
        template_type: initialData.template_type,
        included_steps: initialData.included_steps,
        display_order: initialData.display_order,
        status: initialData.status,
        is_default: initialData.is_default,
      });
      queueMicrotask(() => setSlugTouched(true));
    }
  }, [initialData, reset]);

  useEffect(() => {
    if (!slugTouched && nameValue && !isEdit) {
      setValue("slug", slugify(nameValue));
    }
  }, [nameValue, slugTouched, setValue, isEdit]);

  useEffect(() => {
    if (includedSteps.length >= 8) {
      setValue("template_type", "full");
    } else if (includedSteps.length > 0) {
      setValue("template_type", "partial");
    }
  }, [includedSteps, setValue]);

  function toggleStep(step: number, checked: boolean) {
    const current = new Set(includedSteps);
    if (checked) {
      current.add(step);
    } else {
      current.delete(step);
    }
    setValue(
      "included_steps",
      [...current].sort((a, b) => a - b),
      { shouldValidate: true }
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="name" className="block text-sm font-semibold text-ink-soft mb-1.5">
            Template Name <span className="text-red-500">*</span>
          </Label>
          <Input id="name" className={inputClass} {...register("name")} />
          {errors.name && <p className="mt-1 text-xs text-danger">{errors.name.message}</p>}
        </div>

        <div>
          <Label htmlFor="slug" className="block text-sm font-semibold text-ink-soft mb-1.5">
            Slug
          </Label>
          <Input
            id="slug"
            className={inputClass}
            {...register("slug", {
              onChange: () => setSlugTouched(true),
            })}
          />
          {errors.slug && <p className="mt-1 text-xs text-danger">{errors.slug.message}</p>}
        </div>
      </div>

      <div>
        <Label htmlFor="description" className="block text-sm font-semibold text-ink-soft mb-1.5">
          Description
        </Label>
        <Textarea
          id="description"
          className={textareaClass}
          placeholder="Describe when to use this template and what it pre-fills…"
          {...register("description")}
        />
      </div>

      <div className="border border-line rounded-xl p-4 bg-surface-muted/50">
        <h3 className="text-sm font-bold text-ink mb-1">Included Wizard Steps</h3>
        <p className="text-xs text-ink-muted mb-4">
          Select which package wizard sections this template pre-fills when applied.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {TEMPLATE_STEP_OPTIONS.map((option) => {
            const checked = includedSteps.includes(option.step);
            return (
              <label
                key={option.step}
                className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 cursor-pointer transition-colors ${
                  checked
                    ? "border-brand/40 bg-brand/5"
                    : "border-line bg-surface hover:bg-surface-muted"
                }`}
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={(value) => toggleStep(option.step, value === true)}
                />
                <span className="text-sm text-ink-soft">
                  <span className="font-medium text-ink">{option.step}.</span> {option.label}
                </span>
              </label>
            );
          })}
        </div>
        {errors.included_steps && (
          <p className="mt-2 text-xs text-danger">{errors.included_steps.message}</p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <Label htmlFor="template_type" className="block text-sm font-semibold text-ink-soft mb-1.5">
            Template Type
          </Label>
          <NativeSelect id="template_type" className={inputClass} {...register("template_type")}>
            <option value="partial">Partial</option>
            <option value="full">Full</option>
          </NativeSelect>
        </div>

        <div>
          <Label htmlFor="display_order" className="block text-sm font-semibold text-ink-soft mb-1.5">
            Display Order
          </Label>
          <Input
            id="display_order"
            type="number"
            min="0"
            className={inputClass}
            {...register("display_order", { valueAsNumber: true })}
          />
        </div>

        <div>
          <Label htmlFor="status" className="block text-sm font-semibold text-ink-soft mb-1.5">
            Status
          </Label>
          <NativeSelect id="status" className={inputClass} {...register("status")}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </NativeSelect>
        </div>
      </div>

      <Controller
        control={control}
        name="is_default"
        render={({ field }) => (
          <TemplateToggleField
            label="Set as default template"
            enabled={field.value ?? false}
            onChange={field.onChange}
          />
        )}
      />

      {slugValue && (
        <p className="text-xs text-ink-subtle">
          Preview slug: <span className="font-mono text-ink-soft">{slugValue}</span>
        </p>
      )}

      <div className="flex items-center justify-end gap-3 pt-2">
        <Button variant="outline"
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="h-11 px-5 rounded-xl border border-danger/40 text-sm font-semibold text-danger hover:bg-danger-soft disabled:opacity-50"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="inline-flex h-11 px-5 items-center gap-2 text-sm font-semibold text-white bg-brand rounded-xl hover:bg-brand/90 disabled:opacity-50"
        >
          {isSaving && <Icon name="Loader2" size={16} className="animate-spin" />}
          {isSaving ? "Saving…" : isEdit ? "Update Template" : "Create Template"}
        </Button>
      </div>
    </form>
  );
}
