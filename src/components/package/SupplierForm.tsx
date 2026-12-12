"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Icon } from "../ui/icons";
import {
  normalizeSupplierFormValues,
  serializeSupplierFormValues,
  supplierFormSchema,
  type SupplierFormValues,
  type SupplierPackageFile,
} from "@/lib/validation";
import { PACKAGE_COUNTRIES } from "@/lib/package-destinations";
import { uploadMediaFile } from "@/lib/media-api";
import { listAllSuppliers } from "@/lib/supplier-api";
import {
  SUPPLIER_SERVICE_GUIDE,
  getSupplierServiceClassName,
  type SupplierRecord,
} from "@/lib/supplier-types";
import { cn } from "@/lib/utils";
import BlogRichTextEditor from "@/components/blogs/RichTextEditorLazy";
import { saveButtonLabel, stepPreviousButtonClass, stepSaveButtonClass, type StepFormBaseProps } from "./step-form-props";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface SupplierFormProps extends StepFormBaseProps {
  onNext: (data: SupplierFormValues) => void;
  onPrevious: () => void;
  initialData?: SupplierFormValues & { supplierEmail?: string };
  /** ?disable=1 — skips zod validation so any step can continue. */
  skipValidation?: boolean;
}

const FIELD_HELP: Record<string, string> = {
  supplierDirectory:
    "Pick a supplier already saved in the supplier directory to auto-fill the contact details below. Every field stays editable.",
  supplierName: "Legal or trading name of the DMC, hotel group, or operator supplying this package.",
  supplierPackageName: "The supplier’s own product name for this itinerary or rate.",
  supplierCountry: "Country where the supplier is based or primarily operates.",
  contactPerson: "Primary contact for quotes, confirmations, and follow-ups.",
  supplierEmails: "Add one or more emails for sales, operations, or general enquiries. You can paste several at once, separated by commas.",
  supplierWhatsapp: "Direct contact number for the supplier contact (include the country code), e.g. +27 82 123 4567.",
  quotationUpload: "Upload the supplier quotation, brochure, or rate sheet. This file is attached automatically when sending a supplier quote email.",
  internalSupplierNotes:
    "This field is for important supplier details such as private/SIC options, responsiveness, and booking arrangements. It is visible to consultants internally, but not on the client-facing website.",
};

function FieldHelp({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-full bg-info-soft text-info hover:bg-info-soft transition-colors"
          aria-label="Field help"
        >
          <Icon name="Info" size={11} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[260px] text-left leading-relaxed">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

function FieldLabel({
  htmlFor,
  helpKey,
  children,
  required,
}: {
  htmlFor?: string;
  helpKey: keyof typeof FIELD_HELP;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <Label htmlFor={htmlFor} className="flex items-center gap-1.5 text-sm font-semibold text-ink-soft mb-1.5">
      <span>
        {children}
        {required ? <span className="text-red-400 ml-0.5">*</span> : null}
      </span>
      <FieldHelp text={FIELD_HELP[helpKey]} />
    </Label>
  );
}

const EMAIL_PLACEHOLDERS = [
  "supplier@company.com",
  "sales@company.com",
  "operations@company.com",
];

function matchingCountry(value: string): string | undefined {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return undefined;
  return PACKAGE_COUNTRIES.find((country) => country.toLowerCase() === trimmed);
}

function CountrySearchSelect({
  id,
  value,
  onChange,
  onBlur,
  className,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  className: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const options = useMemo(() => {
    const stored = value.trim();
    if (stored && !matchingCountry(stored)) return [stored, ...PACKAGE_COUNTRIES];
    return PACKAGE_COUNTRIES;
  }, [value]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return options;
    return options.filter((country) => country.toLowerCase().includes(query));
  }, [options, search]);

  const displayValue = matchingCountry(value) ?? value.trim();

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      listRef.current
        ?.querySelector<HTMLElement>("[data-active='true']")
        ?.scrollIntoView({ block: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [activeIndex, open, search]);

  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    if (!list) return;
    const onWheel = (event: WheelEvent) => {
      if (list.scrollHeight <= list.clientHeight) return;
      event.preventDefault();
      event.stopPropagation();
      list.scrollTop += event.deltaY;
    };
    list.addEventListener("wheel", onWheel, { passive: false });
    return () => list.removeEventListener("wheel", onWheel);
  }, [open]);

  function indexOfValue(list: readonly string[]) {
    const trimmed = value.trim().toLowerCase();
    if (!trimmed) return 0;
    const index = list.findIndex((country) => country.toLowerCase() === trimmed);
    return index >= 0 ? index : 0;
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setSearch("");
      onBlur?.();
      return;
    }
    setActiveIndex(indexOfValue(options));
  }

  function updateSearch(next: string) {
    setSearch(next);
    if (!next.trim()) {
      setActiveIndex(indexOfValue(options));
      return;
    }
    setActiveIndex(0);
  }

  function selectCountry(country: string) {
    onChange(matchingCountry(country) ?? country);
    handleOpenChange(false);
  }

  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0)));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const country = filtered[activeIndex];
      if (country) selectCountry(country);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      handleOpenChange(false);
    }
  }

  return (
    <div className="relative">
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-controls={`${id}-listbox`}
            aria-haspopup="listbox"
            aria-label="Supplier country"
            className={cn(
              className,
              "flex cursor-pointer items-center text-left font-normal",
              value.trim() ? "pr-16" : "pr-10"
            )}
          >
            <span className={cn("min-w-0 flex-1 truncate", displayValue ? "text-ink" : "text-ink-subtle")}>
              {displayValue || "Select country"}
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          side="bottom"
          collisionPadding={8}
          className="w-[var(--radix-popover-trigger-width)] bg-surface p-2"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            searchRef.current?.focus();
          }}
          onWheel={(event) => event.stopPropagation()}
        >
          <div className="relative mb-2 shrink-0">
            <Icon
              name="Search"
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle"
            />
            <Input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(event) => updateSearch(event.target.value)}
              onKeyDown={onSearchKeyDown}
              placeholder="Search countries"
              autoComplete="off"
              aria-label="Search countries"
              aria-controls={`${id}-listbox`}
              aria-activedescendant={
                filtered[activeIndex] ? `${id}-option-${activeIndex}` : undefined
              }
              className="h-9 rounded-[6px] border-line-strong pr-3 pl-8 text-sm"
            />
          </div>
          <div
            ref={listRef}
            id={`${id}-listbox`}
            role="listbox"
            aria-label="Countries"
            className="max-h-[min(70vh,28rem)] overflow-y-scroll overscroll-contain pr-1"
          >
            {filtered.length === 0 ? (
              <p className="px-2 py-3 text-xs text-ink-subtle">No matching country.</p>
            ) : (
              filtered.map((country, index) => {
                const selected = country.toLowerCase() === value.trim().toLowerCase();
                const active = index === activeIndex;
                return (
                  <button
                    key={country}
                    id={`${id}-option-${index}`}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    data-active={active ? "true" : "false"}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => selectCountry(country)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-[6px] px-2.5 py-2 text-left text-sm transition-colors",
                      selected
                        ? "bg-surface-muted font-medium text-ink"
                        : active
                          ? "bg-surface-muted text-ink-soft"
                          : "text-ink-soft hover:bg-surface-muted"
                    )}
                  >
                    <span className="truncate">{country}</span>
                    {selected ? <Icon name="Check" size={14} className="shrink-0 text-ink" /> : null}
                  </button>
                );
              })
            )}
          </div>
        </PopoverContent>
      </Popover>
      <Icon
        name="ChevronDown"
        size={16}
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-subtle"
      />
      {value.trim() ? (
        <button
          type="button"
          aria-label="Clear supplier country"
          className="absolute top-1/2 right-9 z-10 -translate-y-1/2 text-ink-subtle hover:text-ink-soft"
          onClick={() => onChange("")}
        >
          <Icon name="X" size={14} />
        </button>
      ) : null}
    </div>
  );
}

function SupplierDirectoryPicker({
  supplierId,
  supplierName,
  onSelect,
  onClear,
  className,
}: {
  supplierId: string;
  supplierName: string;
  onSelect: (supplier: SupplierRecord) => void;
  onClear: () => void;
  className: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [options, setOptions] = useState<SupplierRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      listAllSuppliers({ search: search.trim() || undefined })
        .then((suppliers) => {
          if (cancelled) return;
          setOptions(suppliers);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setOptions([]);
          setError(err instanceof Error ? err.message : "Could not load suppliers");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, search]);

  return (
    <div className="relative">
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) {
            setLoading(true);
            setError(null);
            return;
          }
          setSearch("");
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-label="Select supplier from directory"
            className={cn(
              className,
              "flex cursor-pointer items-center justify-between gap-2 text-left font-normal",
              supplierId ? "pr-16" : "pr-10"
            )}
          >
            <span
              className={cn(
                "min-w-0 flex-1 truncate",
                supplierId ? "text-ink" : "text-ink-subtle"
              )}
            >
              {supplierId ? supplierName || "Selected supplier" : "Search the supplier directory"}
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          side="bottom"
          collisionPadding={8}
          className="w-[var(--radix-popover-trigger-width)] bg-surface p-2"
          onWheel={(event) => event.stopPropagation()}
        >
          <div className="relative mb-2 shrink-0">
            <Icon
              name="Search"
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle"
            />
            <Input
              autoFocus
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search company, country, or contact"
              autoComplete="off"
              aria-label="Search suppliers"
              className="h-9 rounded-[6px] border-line-strong pr-3 pl-8 text-sm"
            />
          </div>
          <div
            role="listbox"
            aria-label="Suppliers"
            className="max-h-[min(70vh,20rem)] overflow-y-auto overscroll-contain pr-1"
          >
            {loading ? (
              <p className="px-2 py-3 text-xs text-ink-subtle">Loading suppliers…</p>
            ) : error ? (
              <p className="px-2 py-3 text-xs text-red-500">{error}</p>
            ) : options.length === 0 ? (
              <p className="px-2 py-3 text-xs text-ink-subtle">No suppliers found.</p>
            ) : (
              <>
                {options.map((supplier) => {
                  const selected = String(supplier.id) === supplierId;
                  return (
                    <button
                      key={supplier.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onSelect(supplier);
                        setOpen(false);
                        setSearch("");
                      }}
                      className={cn(
                        "flex w-full flex-col gap-0.5 rounded-[6px] px-2.5 py-2 text-left text-sm transition-colors",
                        selected
                          ? "bg-surface-muted font-medium text-ink"
                          : "text-ink-soft hover:bg-surface-muted"
                      )}
                    >
                      <span className="truncate">{supplier.company_name}</span>
                      <span className="truncate text-xs text-ink-subtle">
                        {[supplier.country, supplier.contact_person, supplier.email_address]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </PopoverContent>
      </Popover>
      <Icon
        name="ChevronDown"
        size={16}
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-subtle"
      />
      {supplierId ? (
        <button
          type="button"
          aria-label="Clear selected supplier"
          className="absolute top-1/2 right-9 z-10 -translate-y-1/2 text-ink-subtle hover:text-ink-soft"
          onClick={onClear}
        >
          <Icon name="X" size={14} />
        </button>
      ) : null}
    </div>
  );
}

export default function SupplierForm({
  onNext,
  onPrevious,
  initialData,
  isSaving = false,
  skipValidation = false,
}: SupplierFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  // Comma-separated entry: "a@x.com, b@y.com" becomes one email row each.
  const [bulkEmails, setBulkEmails] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    control,
    formState: { errors },
  } = useForm<SupplierFormValues>({
    resolver: skipValidation ? undefined : zodResolver(supplierFormSchema),
    defaultValues: normalizeSupplierFormValues(null),
  });

  const emails = watch("supplierEmails") ?? [""];
  const quotationFiles = watch("quotationFiles") ?? [];
  const supplierId = watch("supplierId") ?? "";
  const supplierName = watch("supplierName") ?? "";
  const internalNotes = watch("internalSupplierNotes") ?? "";

  // Picking a supplier copies its "Services offered" tags into the internal notes,
  // so surface what Bespoke / Luxury / Private actually mean.
  const notedServices = useMemo(() => {
    const haystack = ` ${internalNotes.toLowerCase().replace(/<[^>]*>/g, " ")} `;
    return SUPPLIER_SERVICE_GUIDE.filter((entry) =>
      entry.terms.some((term) => new RegExp(`[^a-z0-9]${term}[^a-z0-9]`).test(haystack))
    );
  }, [internalNotes]);

  useEffect(() => {
    reset(normalizeSupplierFormValues(initialData ?? null));
  }, [initialData, reset]);

  const handleNext = (data: SupplierFormValues) => {
    onNext(serializeSupplierFormValues(data));
  };

  const addEmail = () => {
    setValue("supplierEmails", [...emails, ""], { shouldDirty: true, shouldValidate: true });
  };

  /**
   * Takes a comma / semicolon / whitespace separated list of addresses and turns it
   * into individual email rows, de-duplicated and ignoring addresses already entered.
   */
  const commitBulkEmails = (raw: string) => {
    const parsed = raw
      .split(/[,;\s]+/)
      .map((email) => email.trim())
      .filter(Boolean);
    if (parsed.length === 0) {
      setBulkEmails("");
      return;
    }
    const merged = Array.from(
      new Set([...emails.map((email) => (email ?? "").trim()), ...parsed].filter(Boolean))
    );
    setValue("supplierEmails", merged, { shouldDirty: true, shouldValidate: true });
    setBulkEmails("");
  };

  const removeEmail = (index: number) => {
    if (emails.length <= 1) return;
    setValue(
      "supplierEmails",
      emails.filter((_, i) => i !== index),
      { shouldDirty: true, shouldValidate: true }
    );
  };

  function createFileId() {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
      return crypto.randomUUID();
    }
    return `file-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  const handleChooseFiles = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    setUploading(true);
    const uploaded: SupplierPackageFile[] = [];
    try {
      for (const file of Array.from(fileList)) {
        const result = await uploadMediaFile(file);
        uploaded.push({
          id: createFileId(),
          url: result.url,
          filename: result.filename || file.name,
          mimetype: result.mimetype || file.type,
          size: result.size ?? file.size,
        });
      }
      setValue("quotationFiles", [...quotationFiles, ...uploaded], {
        shouldDirty: true,
        shouldValidate: true,
      });
      toast.success(
        uploaded.length === 1
          ? `${uploaded[0].filename} uploaded`
          : `${uploaded.length} files uploaded`
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to upload file");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeQuotationFile = (id: string) => {
    setValue(
      "quotationFiles",
      quotationFiles.filter((file) => file.id !== id),
      { shouldDirty: true, shouldValidate: true }
    );
  };

  const applySupplier = (supplier: SupplierRecord) => {
    const emailList = [supplier.email_address, ...(supplier.additional_contacts ?? []).map((c) => c.email)]
      .map((email) => (email ?? "").trim())
      .filter(Boolean);
    const uniqueEmails = Array.from(new Set(emailList));

    setValue("supplierId", String(supplier.id), { shouldDirty: true, shouldValidate: true });
    setValue("supplierName", supplier.company_name ?? "", {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue("supplierCountry", supplier.country ?? "", { shouldDirty: true, shouldValidate: true });
    setValue("contactPerson", supplier.contact_person ?? "", {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue("supplierEmails", uniqueEmails.length ? uniqueEmails : [""], {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue("supplierWhatsapp", supplier.whatsapp_number ?? "", {
      shouldDirty: true,
      shouldValidate: true,
    });

    if (!(watch("internalSupplierNotes") ?? "").trim()) {
      const details = [supplier.services_offered, supplier.notes]
        .map((detail) => (detail ?? "").trim())
        .filter(Boolean)
        .join("\n");
      if (details) {
        setValue("internalSupplierNotes", details, { shouldDirty: true, shouldValidate: true });
      }
    }

    toast.success(`${supplier.company_name} details auto-filled`);
  };

  const clearSupplier = () => {
    setValue("supplierId", "", { shouldDirty: true, shouldValidate: true });
  };

  const inputClass =
    "w-full h-[42px] px-4 text-sm border border-line-strong rounded-[6px] bg-surface text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors";
  const errorClass = "text-xs text-red-500 mt-1";

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-4 animate-fade-in">
        <div className="bg-surface rounded-lg border border-line">
          <form className="p-6">
            <div className="mb-5">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-ink">Supplier Source</h2>
                <FieldHelp text="Internal supplier information used by Product and Ops. Not shown to clients." />
              </div>
              <p className="text-sm text-ink-subtle mt-1">
                Internal only. Capture supplier contact details and attach quotations for the team.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
              <div className="md:col-span-2">
                <FieldLabel htmlFor="supplierDirectory" helpKey="supplierDirectory">
                  Select from supplier directory
                </FieldLabel>
                <SupplierDirectoryPicker
                  supplierId={supplierId}
                  supplierName={supplierName}
                  onSelect={applySupplier}
                  onClear={clearSupplier}
                  className={inputClass}
                />
                <p className="text-xs text-ink-subtle mt-1.5">
                  Picking a saved supplier auto-fills the contact details below. You can still edit
                  every field.
                </p>
              </div>

              <div className="md:col-span-2">
                <FieldLabel htmlFor="supplierName" helpKey="supplierName" required>
                  Supplier name
                </FieldLabel>
                <Input
                  id="supplierName"
                  type="text"
                  placeholder="Example: African Safari Destination Management Company South Af"
                  className={inputClass}
                  {...register("supplierName")}
                />
                {errors.supplierName && <p className={errorClass}>{errors.supplierName.message}</p>}
                {supplierName.trim() && !supplierId ? (
                  <p className="mt-1.5 flex items-start gap-1.5 rounded-[6px] border border-warning/30 bg-warning-soft px-2.5 py-1.5 text-xs text-warning">
                    <Icon name="AlertTriangle" size={13} className="mt-0.5 shrink-0" />
                    <span>
                      &ldquo;{supplierName.trim()}&rdquo; is not linked to the supplier directory, so
                      the team cannot reuse its contacts or service tags.{" "}
                      <Link href="/suppliers" className="font-semibold underline">
                        Add it to the supplier directory
                      </Link>
                      .
                    </span>
                  </p>
                ) : null}
              </div>

              <div className="md:col-span-2">
                <FieldLabel htmlFor="supplierPackageName" helpKey="supplierPackageName" required>
                  Supplier package name
                </FieldLabel>
                <Input
                  id="supplierPackageName"
                  type="text"
                  placeholder="Example: 7D6N Cape Town, Garden Route and Safari Family Experi"
                  className={inputClass}
                  {...register("supplierPackageName")}
                />
                {errors.supplierPackageName && (
                  <p className={errorClass}>{errors.supplierPackageName.message}</p>
                )}
              </div>

              <div>
                <FieldLabel htmlFor="supplierCountry" helpKey="supplierCountry">
                  Supplier country
                </FieldLabel>
                <Controller
                  control={control}
                  name="supplierCountry"
                  render={({ field }) => (
                    <CountrySearchSelect
                      id="supplierCountry"
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      className={inputClass}
                    />
                  )}
                />
              </div>

              <div>
                <FieldLabel htmlFor="contactPerson" helpKey="contactPerson">
                  Contact person
                </FieldLabel>
                <Input
                  id="contactPerson"
                  type="text"
                  className={inputClass}
                  {...register("contactPerson")}
                />
              </div>

              <div className="md:col-span-2">
                <FieldLabel helpKey="supplierEmails">Supplier emails</FieldLabel>
                <div className="space-y-2">
                  {emails.map((_, index) => (
                    <div key={`supplier-email-${index}`} className="flex items-start gap-2">
                      <div className="flex-1">
                        <Input
                          id={index === 0 ? "supplierEmails" : `supplierEmails-${index}`}
                          type="email"
                          placeholder={EMAIL_PLACEHOLDERS[index] ?? "another@company.com"}
                          className={inputClass}
                          {...register(`supplierEmails.${index}`)}
                        />
                        {errors.supplierEmails?.[index] && (
                          <p className={errorClass}>
                            {errors.supplierEmails[index]?.message}
                          </p>
                        )}
                      </div>
                      {emails.length > 1 ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => removeEmail(index)}
                          className="h-[42px] w-[42px] shrink-0 border-line-strong text-ink-muted hover:text-danger hover:border-danger/30"
                          aria-label={`Remove email ${index + 1}`}
                        >
                          <Icon name="Trash2" size={16} />
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={addEmail}
                  className="mt-2 inline-flex items-center gap-1.5 h-9 px-3 text-sm border-line-strong text-ink-soft hover:bg-surface-muted"
                >
                  <Icon name="Plus" size={14} />
                  Add email
                </Button>

                <div className="mt-3">
                  <Label
                    htmlFor="supplierEmailsBulk"
                    className="mb-1.5 block text-xs font-semibold text-ink-soft"
                  >
                    Paste multiple emails at once
                  </Label>
                  <div className="flex items-start gap-2">
                    <Input
                      id="supplierEmailsBulk"
                      type="text"
                      value={bulkEmails}
                      onChange={(event) => setBulkEmails(event.target.value)}
                      onBlur={() => commitBulkEmails(bulkEmails)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === ",") {
                          event.preventDefault();
                          commitBulkEmails(bulkEmails);
                        }
                      }}
                      placeholder="sales@company.com, operations@company.com"
                      autoComplete="off"
                      className={inputClass}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => commitBulkEmails(bulkEmails)}
                      disabled={!bulkEmails.trim()}
                      className="h-[42px] shrink-0 border-line-strong px-3 text-sm text-ink-soft hover:bg-surface-muted"
                    >
                      Add
                    </Button>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-subtle">
                    Enter or paste several addresses separated by commas — each one becomes its own
                    email entry above.
                  </p>
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="supplierWhatsapp" helpKey="supplierWhatsapp">
                  Contact number
                </FieldLabel>
                <Input
                  id="supplierWhatsapp"
                  type="tel"
                  inputMode="tel"
                  placeholder="+27 82 123 4567"
                  className={inputClass}
                  {...register("supplierWhatsapp")}
                />
              </div>

              <div className="md:col-span-2">
                <FieldLabel helpKey="quotationUpload">
                  Upload supplier quotation, brochure or rate sheet
                </FieldLabel>
                <div className="rounded-[8px] border border-line bg-surface-muted p-5">
                  <Input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                    onChange={(event) => handleChooseFiles(event.target.files)}
                  />
                  <Button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-navy rounded-[6px] hover:bg-navy transition-colors disabled:opacity-60"
                  >
                    {uploading ? "Uploading..." : "Choose files"}
                  </Button>
                  <p className="text-sm text-ink-subtle mt-3">
                    These files are attached automatically when a supplier quote email is sent.
                  </p>
                  {quotationFiles.length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {quotationFiles.map((file) => (
                        <li
                          key={file.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2"
                        >
                          <a
                            href={file.url}
                            target="_blank"
                            rel="noreferrer"
                            className="min-w-0 truncate text-sm text-ink hover:text-brand"
                          >
                            {file.filename}
                          </a>
                          <button
                            type="button"
                            aria-label={`Remove ${file.filename}`}
                            className="shrink-0 text-ink-subtle hover:text-red-500"
                            onClick={() => removeQuotationFile(file.id)}
                          >
                            <Icon name="X" size={14} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="md:col-span-2">
                <FieldLabel htmlFor="internalSupplierNotes" helpKey="internalSupplierNotes">
                  Internal supplier notes
                </FieldLabel>
                <BlogRichTextEditor
                  value={watch("internalSupplierNotes") ?? ""}
                  onChange={(value) =>
                    setValue("internalSupplierNotes", value, { shouldDirty: true })
                  }
                  placeholder="Private/SIC options, responsiveness, booking arrangements, and anything consultants must know before quoting."
                  defaultHeight={180}
                  minHeight={140}
                  maxHeight={600}
                />
                <div className="mt-2 rounded-[6px] border border-line bg-surface-muted/60 px-3 py-2">
                  <p className="text-xs text-ink-subtle">
                    <span className="font-semibold text-ink-soft">Bespoke, Luxury, Private</span>{" "}
                    (and SIC) are <span className="font-medium">Services offered</span> tags stored on
                    the supplier&apos;s directory record. Selecting a supplier copies them here.
                    They are internal labels only — they do not change pricing, availability, or
                    anything clients see on the website.{" "}
                    <Link
                      href="/suppliers"
                      className="font-semibold text-brand underline"
                    >
                      {supplierId ? "Open the supplier record" : "Open the supplier directory"}
                    </Link>
                  </p>
                  {notedServices.length > 0 ? (
                    <ul className="mt-2 flex flex-wrap items-center gap-1.5">
                      <li className="text-[11px] font-medium text-ink-subtle">In these notes:</li>
                      {notedServices.map((entry) => (
                        <li key={entry.value}>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span
                                className={cn(
                                  "cursor-help rounded px-2 py-0.5 text-[11px] font-semibold",
                                  getSupplierServiceClassName(entry.value)
                                )}
                              >
                                {entry.label}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-[260px] text-xs leading-relaxed">
                              {entry.description}
                            </TooltipContent>
                          </Tooltip>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            </div>
          </form>
        </div>

        <div className="bg-surface rounded-lg border border-line px-6 py-4 flex items-center justify-between flex-wrap gap-3">
          <Button type="button" onClick={onPrevious} className={stepPreviousButtonClass}>
            ← Previous
          </Button>

          <p className="text-xs text-ink-subtle flex-1 text-center">
            Save as you go. Incomplete sections stay as draft.
          </p>

          <Button
            type="button"
            onClick={handleSubmit(handleNext)}
            disabled={isSaving}
            data-package-step-save="" className={stepSaveButtonClass}
          >
            {saveButtonLabel(isSaving)} →
          </Button>
        </div>
      </div>
    </TooltipProvider>
  );
}
