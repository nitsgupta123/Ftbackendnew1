"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "../ui/icons";
import { scrollCollapsibleIntoView } from "@/lib/collapsible-scroll";
import type {
  BookingRange,
  ChildPriceType,
  DepartureDateEntry,
  DepartureMonth,
  DepartureStatus,
  DiscountType,
  HotelCategoryKey,
  HotelCategoryPricing,
  PackagePricingType,
  PricingAdultTier,
  PricingBlackout,
  PricingChildRow,
  PricingData,
  PricingDetailsBlock,
  PricingPromotion,
  PricingTravelPeriod,
} from "@/lib/package-types";
import { STANDARD_SEASON_NAMES } from "@/lib/package-content";
import {
  saveButtonLabel,
  stepPreviousButtonClass,
  stepSaveButtonClass,
  type StepFormBaseProps,
} from "./step-form-props";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";

interface PricingFormProps extends StepFormBaseProps {
  onNext: (data: PricingData) => void;
  onPrevious: () => void;
  initialData?: PricingData | null;
}

const HOTEL_CATEGORIES: { key: HotelCategoryKey; label: string }[] = [
  { key: "3star", label: "3 Star" },
  { key: "4star", label: "4 Star" },
  { key: "5star", label: "5 Star" },
];

const DEPARTURE_STATUSES: { value: DepartureStatus; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "guaranteed", label: "Guaranteed Departure" },
  { value: "limited", label: "Limited Availability" },
  { value: "sold_out", label: "Sold Out" },
  { value: "cancelled", label: "Cancelled" },
];

const CHILD_TYPES: ChildPriceType[] = [
  "child_with_bed",
  "child_without_bed",
  "infant",
];

const CHILD_TYPE_LABELS: Record<ChildPriceType, string> = {
  child_with_bed: "Child With Bed",
  child_without_bed: "Child Without Bed",
  infant: "Infant",
};

const CHILD_TYPE_ADD_LABELS: Record<ChildPriceType, string> = {
  child_with_bed: "Add Child With Bed Price",
  child_without_bed: "Add Child Without Bed Price",
  infant: "Add Infant Price",
};

const addButtonClass =
  "mt-3 w-fit h-10 px-5 text-sm font-medium rounded-[10px] transition-colors flex items-center gap-2";
const addButtonDarkClass = `${addButtonClass} btn-blue-1`;
const addButtonGoldClass = `${addButtonClass} btn-blue-2`;
const addButtonOutlineClass = `${addButtonClass} text-ink bg-surface border border-line hover:bg-surface-muted`;
const iconBtnClass =
  "inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-line bg-surface text-ink-muted hover:text-ink hover:border-line-strong transition-colors";
const tableInputClass =
  "w-full h-[40px] px-3 text-sm border border-line rounded-[8px] bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors";
const inputClass =
  "w-full h-[48px] px-4 text-sm border border-line rounded-lg bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors";
const labelClass = "block text-sm font-medium text-ink-soft mb-1.5";
const sectionCardClass =
  "bg-surface rounded-lg border border-line p-6";
const dateInputClass = `${tableInputClass} pr-9 [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer`;

function uid(prefix = "id") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

type DatePickerHandle = { open: () => void };

function openDatePicker(picker: DatePickerHandle | null | undefined) {
  picker?.open();
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function yearChoices(selected?: number) {
  const current = new Date().getFullYear();
  const start = Math.min(current - 5, selected ?? current);
  const end = Math.max(current + 6, selected ?? current);
  const years: number[] = [];
  for (let year = start; year <= end; year += 1) years.push(year);
  return years;
}

function DateInput({
  value,
  onChange,
  onFocus,
  disabled,
  inputRef,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  disabled?: boolean;
  inputRef?: (el: DatePickerHandle | null) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const parsed = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const selectedYear = parsed ? Number(parsed[1]) : undefined;
  const selectedMonth = parsed ? Number(parsed[2]) : undefined;
  const today = new Date();
  const [viewYear, setViewYear] = useState(selectedYear ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedMonth ?? today.getMonth() + 1);

  useEffect(() => {
    inputRef?.({ open: () => setOpen(true) });
    return () => inputRef?.(null);
    // The parent ref callback only stores this handle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cells = monthCalendarCells(viewYear, viewMonth);
  const viewMonthValue = String(viewMonth).padStart(2, "0");

  return (
    <Popover
      open={open && !disabled}
      onOpenChange={(next) => {
        if (disabled) return;
        if (next) {
          const current = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
          const now = new Date();
          setViewYear(current ? Number(current[1]) : now.getFullYear());
          setViewMonth(current ? Number(current[2]) : now.getMonth() + 1);
        }
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          onFocus={onFocus}
          className={`${className ?? dateInputClass} relative text-left disabled:cursor-not-allowed disabled:opacity-60`}
        >
          <span className={value ? "text-ink" : "text-ink-subtle"}>
            {value ? formatIsoDateLabel(value) : "dd-mm-yyyy"}
          </span>
          <Icon
            name="Calendar"
            size={14}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[300px] p-3">
        <div className="grid grid-cols-2 gap-2">
          <NativeSelect
            className={tableInputClass}
            value={viewMonthValue}
            onChange={(event) => setViewMonth(Number(event.target.value))}
          >
            {MONTH_NAMES.map((name, index) => (
              <option key={name} value={String(index + 1).padStart(2, "0")}>
                {name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            className={tableInputClass}
            value={String(viewYear)}
            onChange={(event) => setViewYear(Number(event.target.value))}
          >
            {yearChoices(viewYear).map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[10.5px] font-medium text-ink-subtle">
          {WEEKDAY_LABELS.map((label) => (
            <span key={label} className="h-7 leading-7">
              {label}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell, index) =>
            cell ? (
              <button
                key={cell}
                type="button"
                onClick={() => {
                  onChange(cell);
                  setOpen(false);
                }}
                className={`h-8 rounded-full text-sm transition-colors ${
                  value === cell
                    ? "bg-brand text-white"
                    : "text-ink hover:bg-brand-soft"
                }`}
              >
                {Number(cell.slice(-2))}
              </button>
            ) : (
              <span key={`blank-${index}`} className="h-8" />
            ),
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function MonthYearInput({
  value,
  onChange,
  onFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
}) {
  const parsed = monthDateBounds(value);
  const [month, setMonth] = useState(
    parsed ? String(parsed.month).padStart(2, "0") : "",
  );
  const [year, setYear] = useState(parsed ? String(parsed.year) : "");

  useEffect(() => {
    const next = monthDateBounds(value);
    if (!next) return;
    setMonth(String(next.month).padStart(2, "0"));
    setYear(String(next.year));
  }, [value]);

  const commit = (nextMonth: string, nextYear: string) => {
    setMonth(nextMonth);
    setYear(nextYear);
    onChange(nextMonth && nextYear ? `${nextYear}-${nextMonth}` : "");
  };

  return (
    <div className="grid grid-cols-2 gap-2">
      <NativeSelect
        className={inputClass}
        value={month}
        onFocus={onFocus}
        onChange={(event) => commit(event.target.value, year)}
      >
        <option value="">Month</option>
        {MONTH_NAMES.map((name, index) => (
          <option key={name} value={String(index + 1).padStart(2, "0")}>
            {name}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        className={inputClass}
        value={year}
        onFocus={onFocus}
        onChange={(event) => commit(month, event.target.value)}
      >
        <option value="">Year</option>
        {yearChoices(parsed?.year).map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

function createAdultTiers(): PricingAdultTier[] {
  return [1, 2].map((n) => ({
    id: uid(`pax-${n}`),
    pax: `${n} Pax`,
    netPrice: "",
    margin: "",
    retailPrice: "",
  }));
}

function createChildRow(type: ChildPriceType): PricingChildRow {
  return {
    id: uid("child"),
    type,
    netPrice: "",
    margin: "",
    retailPrice: "",
  };
}

function ensurePromotion(row: PricingPromotion): PricingPromotion {
  return {
    ...row,
    bookingFrom: row.bookingFrom || row.validFrom || "",
    bookingTo: row.bookingTo || row.validTo || "",
    travelFrom: row.travelFrom || "",
    travelTo: row.travelTo || "",
  };
}

function ensurePricing(pricing: PricingDetailsBlock | undefined): PricingDetailsBlock {
  return {
    adultTiers: pricing?.adultTiers?.length ? pricing.adultTiers : createAdultTiers(),
    childRows: pricing?.childRows ?? [],
    promotions: (pricing?.promotions ?? []).map(ensurePromotion),
  };
}

function createPricingDetails(): PricingDetailsBlock {
  return {
    adultTiers: createAdultTiers(),
    childRows: [],
    promotions: [],
  };
}

function createBookingRange(name = ""): BookingRange {
  return {
    id: uid("range"),
    name,
    fromDate: "",
    toDate: "",
    blackouts: [],
    pricing: createPricingDetails(),
  };
}

function createDepartureDate(): DepartureDateEntry {
  return {
    id: uid("dep"),
    date: "",
    status: "active",
    pricing: createPricingDetails(),
  };
}

function createDepartureMonth(month = ""): DepartureMonth {
  return {
    id: uid("month"),
    month,
    dates: [createDepartureDate()],
  };
}

function createHotelCategory(category: HotelCategoryKey): HotelCategoryPricing {
  return {
    category,
    blackouts: [],
    bookingRanges: [
      createBookingRange("Low Season"),
      createBookingRange("High Season"),
      createBookingRange("Peak Season"),
    ],
    departureMonths: [createDepartureMonth()],
  };
}

function createDefaultHotelCategories(): HotelCategoryPricing[] {
  return HOTEL_CATEGORIES.map(({ key }) => createHotelCategory(key));
}

function clonePricing(pricing: PricingDetailsBlock): PricingDetailsBlock {
  return {
    adultTiers: pricing.adultTiers.map((row) => ({ ...row, id: uid("pax") })),
    childRows: pricing.childRows.map((row) => ({ ...row, id: uid("child") })),
    promotions: pricing.promotions.map((row) => ({ ...row, id: uid("promo") })),
  };
}

function formatMonthLabel(value: string) {
  if (!value) return "Untitled month";
  const [year, month] = value.split("-");
  if (!year || !month) return value;
  const date = new Date(Number(year), Number(month) - 1, 1);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

function formatDisplayDate(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const WEEKDAY_LABELS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function monthDateBounds(monthValue: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(monthValue);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || month < 1 || month > 12) return null;
  const dayCount = new Date(year, month, 0).getDate();
  const min = `${match[1]}-${match[2]}-01`;
  const max = `${match[1]}-${match[2]}-${String(dayCount).padStart(2, "0")}`;
  return { year, month, dayCount, min, max };
}

function dateInMonth(date: string, monthValue: string) {
  const bounds = monthDateBounds(monthValue);
  if (!bounds || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  return date >= bounds.min && date <= bounds.max;
}

function monthCalendarCells(year: number, month: number) {
  const dayCount = new Date(year, month, 0).getDate();
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const leadingBlanks = (firstWeekday + 6) % 7;
  const cells: Array<string | null> = Array.from(
    { length: leadingBlanks },
    () => null,
  );
  for (let day = 1; day <= dayCount; day += 1) {
    cells.push(
      `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    );
  }
  return cells;
}

function formatIsoDateLabel(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function scheduledDays(monthValue: string) {
  const bounds = monthDateBounds(monthValue);
  if (!bounds) return [];
  return monthCalendarCells(bounds.year, bounds.month).filter(
    (cell): cell is string => Boolean(cell),
  );
}

function DepartureDateSelect({
  value,
  month,
  onChange,
  onFocus,
  inputRef,
}: {
  value: string;
  month: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  inputRef?: (el: DatePickerHandle | null) => void;
}) {
  const bounds = monthDateBounds(month);
  const cells = scheduledDays(month);
  const label = bounds ? formatMonthLabel(month) : "";
  const [open, setOpen] = useState(false);

  useEffect(() => {
    inputRef?.({ open: () => setOpen(true) });
    return () => inputRef?.(null);
    // The parent ref callback only stores this handle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Popover open={open && Boolean(bounds)} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={!bounds}
          onFocus={onFocus}
          className={`${dateInputClass} relative text-left disabled:cursor-not-allowed disabled:opacity-60`}
          title={
            bounds
              ? `Scheduled departure dates in ${label}`
              : "Select a departure month first"
          }
        >
          <span className={value ? "text-ink" : "text-ink-subtle"}>
            {value
              ? formatIsoDateLabel(value)
              : bounds
                ? "dd-mm-yyyy"
                : "Select month first"}
          </span>
          <Icon
            name="Calendar"
            size={14}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[300px] p-3">
        <div className="mb-2 text-xs font-medium text-ink">
          {bounds ? label : "Select a departure month first"}
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[10.5px] font-medium text-ink-subtle">
          {WEEKDAY_LABELS.map((weekday) => (
            <span key={weekday} className="h-7 leading-7">
              {weekday}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell, index) =>
            cell ? (
              <button
                key={cell}
                type="button"
                onClick={() => {
                  onChange(cell);
                  setOpen(false);
                }}
                className={`h-8 rounded-full text-sm transition-colors ${
                  value === cell
                    ? "bg-brand text-white"
                    : "text-ink hover:bg-brand-soft"
                }`}
              >
                {Number(cell.slice(-2))}
              </button>
            ) : (
              <span key={`blank-${index}`} className="h-8" />
            ),
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function hydrateCategories(initial?: PricingData | null): HotelCategoryPricing[] {
  if (initial?.hotelCategories?.length) {
    const byKey = new Map(
      initial.hotelCategories.map((item) => [item.category, item]),
    );
    return HOTEL_CATEGORIES.map(({ key }) => {
      const existing = byKey.get(key);
      if (!existing) return createHotelCategory(key);
      const legacyBlackouts = (existing.bookingRanges ?? []).flatMap(
        (range) => range.blackouts ?? [],
      );
      const blackouts = existing.blackouts?.length ? existing.blackouts : legacyBlackouts;
      return {
        category: key,
        blackouts,
        bookingRanges: existing.bookingRanges?.length
          ? existing.bookingRanges.map((range) => ({
              ...range,
              blackouts: [],
              pricing: ensurePricing(range.pricing),
            }))
          : createHotelCategory(key).bookingRanges,
        departureMonths: existing.departureMonths?.length
          ? existing.departureMonths.map((month) => ({
              ...month,
              season: month.season ?? STANDARD_SEASON_NAMES[0],
              dates: (month.dates ?? []).map((date) => ({
                ...date,
                pricing: ensurePricing(date.pricing),
              })),
            }))
          : createHotelCategory(key).departureMonths,
      };
    });
  }
  return createDefaultHotelCategories();
}

/* -------------------------------------------------------------------------- */
/*  Shared pricing tables                                                     */
/* -------------------------------------------------------------------------- */

function AdultPricingTable({
  rows,
  onChange,
}: {
  rows: PricingAdultTier[];
  onChange: (rows: PricingAdultTier[]) => void;
}) {
  const update = (id: string, field: keyof PricingAdultTier, value: string) => {
    onChange(rows.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  };

  const remove = (id: string) => {
    if (rows.length <= 1) return;
    onChange(rows.filter((row) => row.id !== id));
  };

  const add = () => {
    onChange([
      ...rows,
      {
        id: uid("pax"),
        pax: `${rows.length + 1} Pax`,
        netPrice: "",
        margin: "",
        retailPrice: "",
      },
    ]);
  };

  return (
    <div>
      <div className="overflow-x-auto -mx-2 sm:mx-0">
        <div className="min-w-[720px] px-2 sm:px-0">
          <div className="grid grid-cols-[1.1fr_1fr_1fr_1fr_88px] gap-3 text-xs font-semibold text-ink uppercase tracking-wide pb-3 border-b border-line">
            <span>Pax</span>
            <span>Net Price</span>
            <span>Margin</span>
            <span>Retail Price</span>
            <span aria-hidden="true" />
          </div>
          <div className="divide-y divide-gray-50">
            {rows.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-[1.1fr_1fr_1fr_1fr_88px] gap-3 py-2.5 items-center"
              >
                <Input
                  type="text"
                  className={tableInputClass}
                  value={row.pax}
                  onChange={(e) => update(row.id, "pax", e.target.value)}
                  placeholder="e.g. 2 Pax"
                />
                <Input
                  type="text"
                  className={tableInputClass}
                  value={row.netPrice}
                  onChange={(e) => update(row.id, "netPrice", e.target.value)}
                  placeholder="0.00"
                />
                <Input
                  type="text"
                  className={tableInputClass}
                  value={row.margin}
                  onChange={(e) => update(row.id, "margin", e.target.value)}
                  placeholder="0%"
                />
                <Input
                  type="text"
                  className={tableInputClass}
                  value={row.retailPrice}
                  onChange={(e) => update(row.id, "retailPrice", e.target.value)}
                  placeholder="0.00"
                />
                <div className="flex items-center justify-center">
                  <button
                    type="button"
                    className={iconBtnClass}
                    title="Delete row"
                    disabled={rows.length <= 1}
                    onClick={() => remove(row.id)}
                  >
                    <Icon name="Trash2" size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Button type="button" onClick={add} className={addButtonDarkClass}>
        <Icon name="Plus" size={14} />
        Add Pax Tier
      </Button>
    </div>
  );
}

function ChildPricingSection({
  rows,
  onChange,
}: {
  rows: PricingChildRow[];
  onChange: (rows: PricingChildRow[]) => void;
}) {
  const ordered = CHILD_TYPES.map((type) => rows.find((row) => row.type === type)).filter(
    (row): row is PricingChildRow => Boolean(row),
  );
  const availableTypes = CHILD_TYPES.filter(
    (type) => !rows.some((row) => row.type === type),
  );

  const add = (type: ChildPriceType) => onChange([...rows, createChildRow(type)]);

  const remove = (id: string) => onChange(rows.filter((row) => row.id !== id));

  const update = (id: string, field: keyof PricingChildRow, value: string) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, [field]: value } : row)));

  const addChildButtonClass =
    "inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-muted";

  return (
    <div>
      <p className="text-sm text-ink-subtle">
        Hidden by default. Add pricing only when it applies to this season.
      </p>

      {ordered.length > 0 && (
        <div className="mt-4 overflow-x-auto -mx-2 sm:mx-0">
          <div className="min-w-[720px] px-2 sm:px-0">
            <div className="grid grid-cols-[1.3fr_1fr_1fr_1fr_44px] gap-3 text-xs font-semibold text-ink uppercase tracking-wide pb-3 border-b border-line">
              <span>Type</span>
              <span>Net Price</span>
              <span>Margin</span>
              <span>Retail Price</span>
              <span aria-hidden="true" />
            </div>
            <div className="divide-y divide-gray-50">
              {ordered.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-[1.3fr_1fr_1fr_1fr_44px] gap-3 py-2.5 items-center"
                >
                  <span className="text-sm font-medium text-ink">
                    {CHILD_TYPE_LABELS[row.type]}
                  </span>
                  <Input
                    type="text"
                    className={tableInputClass}
                    value={row.netPrice}
                    onChange={(e) => update(row.id, "netPrice", e.target.value)}
                    placeholder="0.00"
                  />
                  <Input
                    type="text"
                    className={tableInputClass}
                    value={row.margin}
                    onChange={(e) => update(row.id, "margin", e.target.value)}
                    placeholder="0%"
                  />
                  <Input
                    type="text"
                    className={tableInputClass}
                    value={row.retailPrice}
                    onChange={(e) => update(row.id, "retailPrice", e.target.value)}
                    placeholder="0.00"
                  />
                  <div className="flex items-center justify-center">
                    <button
                      type="button"
                      className={iconBtnClass}
                      title={`Remove ${CHILD_TYPE_LABELS[row.type]} pricing`}
                      onClick={() => remove(row.id)}
                    >
                      <Icon name="Trash2" size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {availableTypes.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {availableTypes.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => add(type)}
              className={addChildButtonClass}
            >
              <Icon name="Plus" size={14} />
              {CHILD_TYPE_ADD_LABELS[type]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function createPromotion(): PricingPromotion {
  return {
    id: uid("promo"),
    title: "",
    bookingFrom: "",
    bookingTo: "",
    travelFrom: "",
    travelTo: "",
    discountType: "percentage",
    value: "",
    active: true,
  };
}

function promotionDiscountLabel(promo: PricingPromotion) {
  const value = promo.value.trim();
  if (!value) return "No discount set";
  return promo.discountType === "percentage" ? `${value}% off` : `${value} off`;
}

function dateWindowLabel(from: string, to: string) {
  if (!from && !to) return "Any date";
  const start = from ? formatIsoDateLabel(from) : "Any";
  const end = to ? formatIsoDateLabel(to) : "Any";
  return `${start} – ${end}`;
}

function promotionWindowSummary(promo: PricingPromotion) {
  return `Book ${dateWindowLabel(promo.bookingFrom, promo.bookingTo)} · Travel ${dateWindowLabel(
    promo.travelFrom,
    promo.travelTo,
  )}`;
}

/** Today + offset in the `YYYY-MM-DD` shape the date fields store. */
function isoDay(offsetDays: number) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

/** Last day of the month `offsetMonths` away from today. */
function isoMonthEnd(offsetMonths: number) {
  const today = new Date();
  const date = new Date(today.getFullYear(), today.getMonth() + offsetMonths + 1, 0);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

interface WindowPreset {
  label: string;
  from: string;
  to: string;
}

function bookingWindowPresets(): WindowPreset[] {
  return [
    { label: "Any dates", from: "", to: "" },
    { label: "Next 7 days", from: isoDay(0), to: isoDay(7) },
    { label: "Next 30 days", from: isoDay(0), to: isoDay(30) },
    { label: "Rest of month", from: isoDay(0), to: isoMonthEnd(0) },
  ];
}

function travelWindowPresets(): WindowPreset[] {
  return [
    { label: "Any dates", from: "", to: "" },
    { label: "Next 3 months", from: isoDay(0), to: isoMonthEnd(2) },
    { label: "Next 6 months", from: isoDay(0), to: isoMonthEnd(5) },
    { label: "Rest of year", from: isoDay(0), to: `${new Date().getFullYear()}-12-31` },
  ];
}

interface PromotionErrors {
  title?: string;
  value?: string;
  bookingWindow?: string;
  travelWindow?: string;
}

function promotionErrors(promo: PricingPromotion): PromotionErrors {
  const errors: PromotionErrors = {};
  if (!promo.title.trim()) {
    errors.title = "Give this offer a name, e.g. Early Bird.";
  }

  const raw = promo.value.trim();
  if (!raw) {
    errors.value =
      promo.discountType === "percentage"
        ? "Enter a percentage, e.g. 10."
        : "Enter an amount, e.g. 100.";
  } else if (!Number.isFinite(Number(raw)) || Number(raw) <= 0) {
    errors.value = "Use a number greater than zero.";
  } else if (promo.discountType === "percentage" && Number(raw) > 100) {
    errors.value = "A percentage discount cannot exceed 100.";
  }

  if (promo.bookingFrom && promo.bookingTo && promo.bookingFrom > promo.bookingTo) {
    errors.bookingWindow = "The booking end date falls before the start date.";
  }
  if (promo.travelFrom && promo.travelTo && promo.travelFrom > promo.travelTo) {
    errors.travelWindow = "The travel end date falls before the start date.";
  }

  return errors;
}

function PromotionsSection({
  rows,
  onChange,
}: {
  rows: PricingPromotion[];
  onChange: (rows: PricingPromotion[]) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<PricingPromotion>(createPromotion);

  const openCreate = () => {
    setDraft(createPromotion());
    setModalOpen(true);
  };

  const openEdit = (row: PricingPromotion) => {
    setDraft({ ...row });
    setModalOpen(true);
  };

  const closeModal = () => setModalOpen(false);

  const saveDraft = () => {
    const exists = rows.some((row) => row.id === draft.id);
    onChange(
      exists
        ? rows.map((row) => (row.id === draft.id ? draft : row))
        : [...rows, draft],
    );
    setModalOpen(false);
  };

  const remove = (id: string) => onChange(rows.filter((row) => row.id !== id));

  const toggleActive = (id: string) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, active: !row.active } : row)));

  const discountTypeLabel = (type: PricingPromotion["discountType"]) =>
    type === "percentage" ? "Percentage" : "Fixed Amount";

  const valueLabel = (row: PricingPromotion) => {
    const value = row.value.trim();
    if (!value) return "—";
    return row.discountType === "percentage" ? `${value}%` : value;
  };

  const promoGrid = "grid grid-cols-[1.4fr_1fr_1fr_1fr_0.7fr_0.9fr_104px] gap-3";

  return (
    <div>
      <div className="overflow-x-auto -mx-2 sm:mx-0">
        <div className="min-w-[860px] px-2 sm:px-0">
          <div
            className={`${promoGrid} text-xs font-semibold text-ink uppercase tracking-wide pb-3 border-b border-line`}
          >
            <span>Promotion Title</span>
            <span>Valid From</span>
            <span>Valid To</span>
            <span>Discount Type</span>
            <span>Value</span>
            <span>Status</span>
            <span aria-hidden="true" />
          </div>
          <div className="divide-y divide-gray-50">
            {rows.map((row) => (
              <div key={row.id} className={`${promoGrid} py-2.5 items-center`}>
                <span
                  className="truncate text-sm font-medium text-ink"
                  title={`${promotionDiscountLabel(row)} · ${promotionWindowSummary(row)}`}
                >
                  {row.title || "Untitled promotion"}
                </span>
                <span className="text-sm text-ink-soft">
                  {row.bookingFrom ? formatIsoDateLabel(row.bookingFrom) : "—"}
                </span>
                <span className="text-sm text-ink-soft">
                  {row.bookingTo ? formatIsoDateLabel(row.bookingTo) : "—"}
                </span>
                <span className="text-sm text-ink-soft">
                  {discountTypeLabel(row.discountType)}
                </span>
                <span className="text-sm text-ink-soft">{valueLabel(row)}</span>
                <span>
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      row.active
                        ? "bg-success-soft text-success border border-success/30"
                        : "bg-surface-muted text-ink-muted border border-line"
                    }`}
                  >
                    {row.active ? "Active" : "Inactive"}
                  </span>
                </span>
                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    className={iconBtnClass}
                    title="Edit promotion"
                    onClick={() => openEdit(row)}
                  >
                    <Icon name="Pencil" size={14} />
                  </button>
                  <button
                    type="button"
                    className={iconBtnClass}
                    title={row.active ? "Deactivate" : "Activate"}
                    onClick={() => toggleActive(row.id)}
                  >
                    <Icon name="Power" size={14} />
                  </button>
                  <button
                    type="button"
                    className={iconBtnClass}
                    title="Delete promotion"
                    onClick={() => remove(row.id)}
                  >
                    <Icon name="Trash2" size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {rows.length === 0 && (
        <p className="pt-3 text-sm text-ink-subtle">
          No promotions yet. Use Add Promotion to create promotional pricing.
        </p>
      )}

      <p className="pt-3 text-xs text-ink-subtle">
        Discount types: Percentage · Fixed Amount. Use Edit, Activate / Deactivate, or
        Delete on any row.
      </p>

      <Button type="button" onClick={openCreate} className={addButtonGoldClass}>
        <Icon name="Plus" size={14} />
        Add Promotion
      </Button>

      <PromotionModal
        open={modalOpen}
        isEditing={rows.some((row) => row.id === draft.id)}
        value={draft}
        onChange={setDraft}
        onClose={closeModal}
        onSave={saveDraft}
      />
    </div>
  );
}

function PromotionModal({
  open,
  isEditing,
  value,
  onChange,
  onClose,
  onSave,
}: {
  open: boolean;
  isEditing: boolean;
  value: PricingPromotion;
  onChange: (promotion: PricingPromotion) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const update = <K extends keyof PricingPromotion>(field: K, next: PricingPromotion[K]) =>
    onChange({ ...value, [field]: next });

  const [touched, setTouched] = useState({ title: false, value: false });
  const markTouched = (field: "title" | "value") =>
    setTouched((current) => (current[field] ? current : { ...current, [field]: true }));

  const errors = promotionErrors(value);
  const canSave = Object.keys(errors).length === 0;
  const isPercentage = value.discountType === "percentage";
  const discountPresets = isPercentage ? ["5", "10", "15", "20", "25"] : ["50", "100", "200", "500"];
  const bookingPresets = bookingWindowPresets();
  const travelPresets = travelWindowPresets();

  /** Only digits and a single decimal point survive typing or paste. */
  const setValue = (raw: string) => {
    const cleaned = raw.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
    update("value", cleaned);
  };

  const presetChip = (label: string, selected: boolean, onClick: () => void) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
        selected
          ? "border-brand bg-brand/10 text-brand"
          : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink"
      }`}
    >
      {label}
    </button>
  );

  const fieldError = (message?: string) =>
    message ? (
      <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-danger">
        <Icon name="AlertCircle" size={11} />
        {message}
      </p>
    ) : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        setTouched({ title: false, value: false });
        onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader className="gap-1">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
              <Icon name="Megaphone" size={16} />
            </span>
            <div className="min-w-0">
              <DialogTitle>{isEditing ? "Edit promotion" : "New promotion"}</DialogTitle>
              <DialogDescription>
                The discount applies to the retail price only while the booking window and
                the travel window both match. Leave a window empty to always apply.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="rounded-[12px] border border-brand/25 bg-brand/5 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-brand">
                Website preview
              </p>
              <p className="mt-1 truncate text-base font-semibold text-ink">
                {value.title.trim() || "Untitled promotion"}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="rounded-full border border-brand/30 bg-surface px-2.5 py-1 text-[11px] font-bold text-brand">
                {promotionDiscountLabel(value)}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
                  value.active
                    ? "border-success/30 bg-success-soft text-success"
                    : "border-line bg-surface-muted text-ink-muted"
                }`}
              >
                {value.active ? "Active" : "Inactive"}
              </span>
            </div>
          </div>
          <div className="mt-3 space-y-1 text-xs text-ink-soft">
            <p className="flex items-center gap-1.5">
              <Icon name="Calendar" size={12} className="text-ink-subtle" />
              Book {dateWindowLabel(value.bookingFrom, value.bookingTo)}
            </p>
            <p className="flex items-center gap-1.5">
              <Icon name="Globe" size={12} className="text-ink-subtle" />
              Travel {dateWindowLabel(value.travelFrom, value.travelTo)}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <Label className={labelClass}>Promotion title</Label>
            <Input
              type="text"
              className={tableInputClass}
              value={value.title}
              onChange={(event) => update("title", event.target.value)}
              onBlur={() => markTouched("title")}
              placeholder="e.g. Early Bird"
            />
            {fieldError(touched.title ? errors.title : undefined)}
          </div>

          <div className="rounded-[10px] border border-line bg-surface-muted p-3">
            <p className="mb-2 text-sm font-semibold text-ink">Discount</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className={labelClass}>Discount type</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: "percentage" as DiscountType, label: "Percentage", icon: "Percent" },
                      { key: "fixed" as DiscountType, label: "Fixed amount", icon: "DollarSign" },
                    ] satisfies { key: DiscountType; label: string; icon: string }[]
                  ).map((option) => {
                    const selected = value.discountType === option.key;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() => update("discountType", option.key)}
                        className={`flex h-[40px] items-center justify-center gap-1.5 rounded-[8px] border text-xs font-semibold transition-colors ${
                          selected
                            ? "border-brand bg-brand/10 text-brand"
                            : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink"
                        }`}
                      >
                        <Icon name={option.icon} size={13} />
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <Label className={labelClass}>
                  {isPercentage ? "Discount (%)" : "Discount amount"}
                </Label>
                <div className="relative">
                  <Input
                    type="text"
                    inputMode="decimal"
                    className={`${tableInputClass} pr-10`}
                    value={value.value}
                    onChange={(event) => setValue(event.target.value)}
                    onBlur={() => markTouched("value")}
                    placeholder={isPercentage ? "10" : "100"}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-ink-subtle">
                    {isPercentage ? "%" : "off"}
                  </span>
                </div>
                {fieldError(touched.value ? errors.value : undefined)}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-subtle">
                Quick fill
              </span>
              {discountPresets.map((preset) =>
                presetChip(preset, value.value === preset, () => update("value", preset)),
              )}
            </div>
          </div>

          <div className="rounded-[10px] border border-line bg-surface-muted p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">Booking window</p>
              <div className="flex flex-wrap gap-1.5">
                {bookingPresets.map((preset) =>
                  presetChip(
                    preset.label,
                    value.bookingFrom === preset.from && value.bookingTo === preset.to,
                    () => onChange({ ...value, bookingFrom: preset.from, bookingTo: preset.to }),
                  ),
                )}
              </div>
            </div>
            <p className="text-xs text-ink-subtle mt-0.5 mb-3">
              Dates the customer must book for this offer to apply.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className={labelClass}>Valid From</Label>
                <DateInput
                  className={inputClass}
                  value={value.bookingFrom}
                  onChange={(next) => update("bookingFrom", next)}
                />
              </div>
              <div>
                <Label className={labelClass}>Valid To</Label>
                <DateInput
                  className={inputClass}
                  value={value.bookingTo}
                  onChange={(next) => update("bookingTo", next)}
                />
              </div>
            </div>
            {fieldError(errors.bookingWindow)}
          </div>

          <div className="rounded-[10px] border border-line bg-surface-muted p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">Travel window</p>
              <div className="flex flex-wrap gap-1.5">
                {travelPresets.map((preset) =>
                  presetChip(
                    preset.label,
                    value.travelFrom === preset.from && value.travelTo === preset.to,
                    () => onChange({ ...value, travelFrom: preset.from, travelTo: preset.to }),
                  ),
                )}
              </div>
            </div>
            <p className="text-xs text-ink-subtle mt-0.5 mb-3">
              Travel dates this offer applies to.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className={labelClass}>From date</Label>
                <DateInput
                  className={inputClass}
                  value={value.travelFrom}
                  onChange={(next) => update("travelFrom", next)}
                />
              </div>
              <div>
                <Label className={labelClass}>To date</Label>
                <DateInput
                  className={inputClass}
                  value={value.travelTo}
                  onChange={(next) => update("travelTo", next)}
                />
              </div>
            </div>
            {fieldError(errors.travelWindow)}
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-line bg-surface p-3">
            <Checkbox
              className="mt-0.5"
              checked={value.active}
              onCheckedChange={(checked) => update("active", checked === true)}
            />
            <span>
              <span className="block text-sm font-medium text-ink">Active</span>
              <span className="block text-xs text-ink-subtle">
                Inactive promotions stay saved but are never shown on the website.
              </span>
            </span>
          </label>
        </div>

        <DialogFooter showCloseButton>
          <span className="mr-auto hidden text-[11px] text-ink-subtle sm:block">
            {canSave ? "Ready to save." : "Finish the highlighted fields to save."}
          </span>
          <Button
            type="button"
            onClick={onSave}
            disabled={!canSave}
            className={addButtonDarkClass}
          >
            Save promotion
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PricingDetailsEditor({
  pricing,
  onChange,
  afterPax,
}: {
  pricing: PricingDetailsBlock;
  onChange: (pricing: PricingDetailsBlock) => void;
  afterPax?: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h4 className="text-sm font-semibold text-ink mb-3">Adult Pricing</h4>
        <div className="bg-surface rounded-lg border border-line p-4">
          <AdultPricingTable
            rows={pricing.adultTiers}
            onChange={(adultTiers) => onChange({ ...pricing, adultTiers })}
          />
        </div>
      </div>

      <div>
        <h4 className="text-sm font-semibold text-ink mb-3">Child Pricing</h4>
        <div className="bg-surface rounded-lg border border-line p-4">
          <ChildPricingSection
            rows={pricing.childRows}
            onChange={(childRows) => onChange({ ...pricing, childRows })}
          />
        </div>
      </div>

      {afterPax}

      <div>
        <h4 className="text-sm font-semibold text-ink mb-1">Promotions</h4>
        <p className="mb-3 max-w-3xl text-xs leading-relaxed text-ink-subtle">
          A promotion shows on the website as soon as it is saved and active, but the discount
          only applies while the booking window is open and the travel date is inside the travel
          window. When the booking window closes the promotion stops applying on its own and the
          package falls back to its normal price — the package is never unpublished for this.
          Promotions are managed centrally under Promotions as well, and their landing page is
          the website landing page those packages are assigned to.
        </p>
        <div className="bg-surface rounded-lg border border-line p-4">
          <PromotionsSection
            rows={pricing.promotions}
            onChange={(promotions) => onChange({ ...pricing, promotions })}
          />
        </div>
      </div>
    </div>
  );
}

function BlackoutDatesSection({
  rows,
  onChange,
}: {
  rows: PricingBlackout[];
  onChange: (rows: PricingBlackout[]) => void;
}) {
  const add = (kind: "single" | "range") => {
    onChange([
      ...rows,
      {
        id: uid("blackout"),
        kind,
        fromDate: "",
        toDate: "",
        reason: "",
      },
    ]);
  };

  const update = (id: string, field: keyof PricingBlackout, value: string) => {
    onChange(
      rows.map((row) => {
        if (row.id !== id) return row;
        if (field === "fromDate" && row.kind === "single") {
          return { ...row, fromDate: value, toDate: value };
        }
        return { ...row, [field]: value };
      }),
    );
  };

  const remove = (id: string) => {
    onChange(rows.filter((row) => row.id !== id));
  };

  return (
    <div>
      <div className="overflow-x-auto -mx-2 sm:mx-0">
        <div className="min-w-[760px] px-2 sm:px-0">
          <div className="grid grid-cols-[100px_1fr_1fr_1.4fr_88px] gap-3 text-xs font-semibold text-ink uppercase tracking-wide pb-3 border-b border-line">
            <span>Type</span>
            <span>From Date</span>
            <span>To Date</span>
            <span>Reason</span>
            <span>Actions</span>
          </div>
          <div className="divide-y divide-gray-50">
            {rows.length === 0 && (
              <p className="text-sm text-ink-subtle py-4">
                No blackout dates for this hotel category.
              </p>
            )}
            {rows.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-[100px_1fr_1fr_1.4fr_88px] gap-3 py-2.5 items-center"
              >
                <span className="text-xs font-medium text-ink-soft">
                  {row.kind === "single" ? "Single" : "Range"}
                </span>
                <DateInput
                  value={row.fromDate}
                  onChange={(value) => update(row.id, "fromDate", value)}
                />
                <DateInput
                  value={row.kind === "single" ? row.fromDate : row.toDate}
                  disabled={row.kind === "single"}
                  onChange={(value) => update(row.id, "toDate", value)}
                />
                <Input
                  type="text"
                  className={tableInputClass}
                  value={row.reason}
                  onChange={(e) => update(row.id, "reason", e.target.value)}
                  placeholder="e.g. Chinese New Year"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className={iconBtnClass}
                    title="Delete"
                    onClick={() => remove(row.id)}
                  >
                    <Icon name="Trash2" size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => add("single")} className={addButtonDarkClass}>
          <Icon name="Plus" size={14} />
          Add Single Date
        </Button>
        <Button type="button" onClick={() => add("range")} className={addButtonOutlineClass}>
          <Icon name="Plus" size={14} />
          Add Date Range
        </Button>
      </div>
    </div>
  );
}

function BookingRangesEditor({
  ranges,
  onChange,
}: {
  ranges: BookingRange[];
  onChange: (ranges: BookingRange[]) => void;
}) {
  const rangeFromDateRefs = useRef<Record<string, DatePickerHandle | null>>({});

  const updateRange = (id: string, patch: Partial<BookingRange>) => {
    onChange(ranges.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  return (
    <div className="space-y-6">
      {ranges.length === 0 && (
        <p className="text-sm text-ink-subtle">
          Add a season to set adult, child, and infant prices.
        </p>
      )}
      {ranges.map((range) => (
        <div
          key={range.id}
          className="rounded-lg border border-line bg-surface-muted p-4 space-y-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h4 className="text-sm font-semibold text-ink">
                {range.name || "Untitled season"}
              </h4>
              <p className="text-xs text-ink-muted mt-1">
                {range.fromDate || range.toDate
                  ? `${formatDisplayDate(range.fromDate)} – ${formatDisplayDate(range.toDate)}`
                  : "Set the season dates, then enter prices for this season only."}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className={iconBtnClass}
                title="Duplicate season"
                onClick={() => {
                  const duplicate: BookingRange = {
                    ...range,
                    id: uid("range"),
                    name: `${range.name || "Season"} (copy)`,
                    blackouts: [],
                    pricing: clonePricing(range.pricing),
                  };
                  onChange([...ranges, duplicate]);
                }}
              >
                <Icon name="Copy" size={14} />
              </button>
              <button
                type="button"
                className={iconBtnClass}
                title="Delete season"
                onClick={() => onChange(ranges.filter((item) => item.id !== range.id))}
              >
                <Icon name="Trash2" size={14} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr_1fr_auto] gap-3 items-end">
            <div>
              <Label className={labelClass}>Season name</Label>
              <Input
                type="text"
                className={inputClass}
                value={range.name}
                onChange={(e) => updateRange(range.id, { name: e.target.value })}
                placeholder="e.g. High Season"
              />
            </div>
            <div>
              <Label className={labelClass}>From date</Label>
              <DateInput
                value={range.fromDate}
                className={`${inputClass} pr-9 [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer`}
                inputRef={(el) => {
                  rangeFromDateRefs.current[range.id] = el;
                }}
                onChange={(value) => updateRange(range.id, { fromDate: value })}
              />
            </div>
            <div>
              <Label className={labelClass}>To date</Label>
              <DateInput
                value={range.toDate}
                className={`${inputClass} pr-9 [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer`}
                onChange={(value) => updateRange(range.id, { toDate: value })}
              />
            </div>
            <button
              type="button"
              className={`${iconBtnClass} mb-1.5`}
              title="Edit dates"
              onClick={() => openDatePicker(rangeFromDateRefs.current[range.id])}
            >
              <Icon name="Pencil" size={14} />
            </button>
          </div>

          <PricingDetailsEditor
            pricing={ensurePricing(range.pricing)}
            onChange={(pricing) => updateRange(range.id, { pricing })}
          />
        </div>
      ))}

      <Button
        type="button"
        className={addButtonDarkClass}
        onClick={() =>
          onChange([
            ...ranges,
            createBookingRange(`Season ${ranges.length + 1}`),
          ])
        }
      >
        <Icon name="Plus" size={14} />
        Add Season
      </Button>
    </div>
  );
}

function isStandardSeason(name: string): boolean {
  return STANDARD_SEASON_NAMES.some((season) => season.toLowerCase() === name.trim().toLowerCase());
}

function readTravelPeriods(range: BookingRange): PricingTravelPeriod[] {
  if (range.travelPeriods?.length) {
    return range.travelPeriods.map((period) => ({
      id: period.id || uid("period"),
      fromDate: period.fromDate ?? "",
      toDate: period.toDate ?? "",
    }));
  }
  return [
    {
      id: `${range.id}-period`,
      fromDate: range.fromDate ?? "",
      toDate: range.toDate ?? "",
    },
  ];
}

function withTravelPeriods(range: BookingRange, periods: PricingTravelPeriod[]): BookingRange {
  const first = periods[0];
  return {
    ...range,
    travelPeriods: periods,
    fromDate: first?.fromDate ?? "",
    toDate: first?.toDate ?? "",
  };
}

function upsertSeasonRange(
  categories: HotelCategoryPricing[],
  seasonName: string,
  categoryKey: HotelCategoryKey | null,
  updater: (range: BookingRange) => BookingRange
): HotelCategoryPricing[] {
  return categories.map((category) => {
    if (categoryKey && category.category !== categoryKey) return category;
    const index = category.bookingRanges.findIndex(
      (range) => range.name.trim().toLowerCase() === seasonName.toLowerCase()
    );
    if (index === -1) {
      return {
        ...category,
        bookingRanges: [...category.bookingRanges, updater(createBookingRange(seasonName))],
      };
    }
    return {
      ...category,
      bookingRanges: category.bookingRanges.map((range, rangeIndex) =>
        rangeIndex === index ? updater(range) : range
      ),
    };
  });
}

function seasonAnchor(seasonName: string) {
  return seasonName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

/* -------------------------------------------------------------------------- */
/*  Fixed departure: scheduled dates live inside their season                 */
/* -------------------------------------------------------------------------- */

function departureSeason(month: DepartureMonth): string {
  return (month.season ?? STANDARD_SEASON_NAMES[0]).trim();
}

function readSeasonMonths(months: DepartureMonth[], seasonName: string): DepartureMonth[] {
  const key = seasonName.trim().toLowerCase();
  return months
    .filter((month) => departureSeason(month).toLowerCase() === key)
    .map((month) => ({ ...month, season: seasonName }));
}

function writeSeasonMonths(
  months: DepartureMonth[],
  seasonName: string,
  next: DepartureMonth[]
): DepartureMonth[] {
  const key = seasonName.trim().toLowerCase();
  const others = months.filter((month) => departureSeason(month).toLowerCase() !== key);
  return [...others, ...next.map((month) => ({ ...month, season: seasonName }))];
}

function countSeasonDepartures(months: DepartureMonth[]): number {
  return months.reduce(
    (total, month) => total + month.dates.filter((date) => Boolean(date.date)).length,
    0
  );
}

/**
 * Scheduled departure dates for one season.
 * Month → days in that month → one row per departure. No prices here: every date
 * uses the pricing configured for its season (the pricing block sits right below).
 */

function SeasonDepartureDates({
  months,
  onChange,
  seasonName,
  categoryLabel,
}: {
  months: DepartureMonth[];
  onChange: (next: DepartureMonth[]) => void;
  seasonName: string;
  categoryLabel: string;
}) {
  const updateMonth = (monthId: string, updater: (month: DepartureMonth) => DepartureMonth) =>
    onChange(months.map((month) => (month.id === monthId ? updater(month) : month)));

  const removeMonth = (monthId: string) =>
    onChange(months.filter((month) => month.id !== monthId));

  const updateDate = (
    monthId: string,
    dateId: string,
    updater: (date: DepartureDateEntry) => DepartureDateEntry
  ) =>
    updateMonth(monthId, (month) => ({
      ...month,
      dates: month.dates.map((date) => (date.id === dateId ? updater(date) : date)),
    }));

  const removeDate = (monthId: string, dateId: string) =>
    updateMonth(monthId, (month) => ({
      ...month,
      dates:
        month.dates.length > 1
          ? month.dates.filter((date) => date.id !== dateId)
          : [createDepartureDate()],
    }));

  const total = countSeasonDepartures(months);

  return (
    <div className="space-y-3">
      <div>
        <h4 className="text-sm font-semibold text-ink">Scheduled departure dates</h4>
        <p className="mt-0.5 text-xs text-ink-muted">
          Only these {categoryLabel} dates can be booked, and each one uses the {seasonName}{" "}
          pricing below. Pick a month, then choose the day of every departure.
        </p>
      </div>

      {months.length === 0 ? (
        <p className="rounded-[10px] border border-dashed border-line bg-surface px-3 py-3 text-xs text-ink-muted">
          No {seasonName} departures yet. Add a month, then pick the day of each departure.
        </p>
      ) : null}

      {months.map((month) => (
        <div key={month.id} className="rounded-[10px] border border-line bg-surface p-3">
          <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="w-full sm:max-w-[220px]">
              <Label className={labelClass}>Month</Label>
              <MonthYearInput
                value={month.month}
                onChange={(nextMonth) =>
                  updateMonth(month.id, (current) => ({
                    ...current,
                    month: nextMonth,
                    dates: current.dates.map((date) =>
                      date.date && nextMonth && !dateInMonth(date.date, nextMonth)
                        ? { ...date, date: "" }
                        : date
                    ),
                  }))
                }
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-ink-muted">
                {month.dates.filter((date) => date.date).length} scheduled
              </span>
              <button
                type="button"
                className={iconBtnClass}
                title="Remove month"
                onClick={() => removeMonth(month.id)}
              >
                <Icon name="Trash2" size={14} />
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {month.dates.map((departure, index) => (
              <div
                key={departure.id}
                className="grid grid-cols-1 gap-2 sm:grid-cols-[1.3fr_1.2fr_40px] sm:items-end"
              >
                <div>
                  <Label className={labelClass}>Departure {index + 1}</Label>
                  <DepartureDateSelect
                    value={departure.date}
                    month={month.month}
                    onChange={(value) =>
                      updateDate(month.id, departure.id, (date) => ({ ...date, date: value }))
                    }
                  />
                </div>
                <div>
                  <Label className={labelClass}>Status</Label>
                  <NativeSelect
                    className={tableInputClass}
                    value={departure.status}
                    onChange={(event) =>
                      updateDate(month.id, departure.id, (date) => ({
                        ...date,
                        status: event.target.value as DepartureStatus,
                      }))
                    }
                  >
                    {DEPARTURE_STATUSES.map((status) => (
                      <option key={status.value} value={status.value}>
                        {status.label}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <button
                  type="button"
                  className={iconBtnClass}
                  title="Remove departure date"
                  onClick={() => removeDate(month.id, departure.id)}
                >
                  <Icon name="Trash2" size={14} />
                </button>
              </div>
            ))}
          </div>

          <Button
            type="button"
            className={`${addButtonOutlineClass} mt-3`}
            onClick={() =>
              updateMonth(month.id, (current) => ({
                ...current,
                dates: [...current.dates, createDepartureDate()],
              }))
            }
          >
            <Icon name="Plus" size={14} />
            Add date to {formatMonthLabel(month.month) || "this month"}
          </Button>
        </div>
      ))}

      <Button
        type="button"
        className={addButtonOutlineClass}
        onClick={() => onChange([...months, createDepartureMonth()])}
      >
        <Icon name="Plus" size={14} />
        Add month
      </Button>

      <p className="text-xs text-ink-muted">
        {total
          ? `${total} departure date${total === 1 ? "" : "s"} in ${seasonName}.`
          : `No dates selected for ${seasonName} yet.`}{" "}
        Unavailable dates are simply left out — fixed departures do not use blackout dates.
      </p>
    </div>
  );
}

function SeasonPricingBoard({
  categories,
  onChange,
  mode = "general",
}: {
  categories: HotelCategoryPricing[];
  onChange: (categories: HotelCategoryPricing[]) => void;
  /** `fixed_departure` swaps travel periods + blackouts for scheduled departure dates. */
  mode?: "general" | "fixed_departure";
}) {
  const isFixed = mode === "fixed_departure";
  const [openCategory, setOpenCategory] = useState<HotelCategoryKey | "">("3star");
  const [openSeason, setOpenSeason] = useState<string>("");
  const [openBlackouts, setOpenBlackouts] = useState<HotelCategoryKey | "">("");
  const [openExtra, setOpenExtra] = useState(false);

  const seasonRange = (categoryKey: HotelCategoryKey, seasonName: string) => {
    const category = categories.find((item) => item.category === categoryKey);
    return (
      category?.bookingRanges.find(
        (range) => range.name.trim().toLowerCase() === seasonName.toLowerCase()
      ) ?? createBookingRange(seasonName)
    );
  };

  const updateSeason = (
    categoryKey: HotelCategoryKey,
    seasonName: string,
    updater: (range: BookingRange) => BookingRange
  ) => onChange(upsertSeasonRange(categories, seasonName, categoryKey, updater));

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        {isFixed
          ? "Open a hotel category to configure its seasons. Inside each season add the scheduled departure dates and set adult and child pricing once — every date in that season follows it, so there is no per-date pricing to repeat."
          : "Open a hotel category to configure its seasons, travel periods, adult pricing, child pricing and promotions. Blackout dates apply to the selected hotel category across all its seasons."}
      </p>

      {HOTEL_CATEGORIES.map((tab) => {
        const categoryOpen = openCategory === tab.key;
        const current = categories.find((item) => item.category === tab.key);
        const extras = (current?.bookingRanges ?? []).filter(
          (range) => !isStandardSeason(range.name)
        );
        const blackouts = current?.blackouts ?? [];
        const seasonNames = isFixed
          ? [...STANDARD_SEASON_NAMES, ...extras.map((range) => range.name)]
          : STANDARD_SEASON_NAMES;
        return (
          <div
            key={tab.key}
            id={`pricing-category-${tab.key}`}
            className="overflow-hidden rounded-lg border border-line bg-surface"
          >
            <button
              type="button"
              aria-expanded={categoryOpen}
              onClick={() => {
                const next = categoryOpen ? "" : tab.key;
                setOpenCategory(next);
                setOpenSeason("");
                setOpenBlackouts("");
                setOpenExtra(false);
                if (next) scrollCollapsibleIntoView(`pricing-category-${next}`);
              }}
              className="flex w-full items-center justify-between gap-3 bg-surface-muted px-4 py-4 text-left"
            >
              <span>
                <span className="block text-sm font-semibold text-ink">{tab.label}</span>
                <span className="mt-0.5 block text-xs text-ink-muted">
                  {isFixed
                    ? "Seasonal pricing and scheduled departure dates"
                    : "Seasonal pricing and blackout dates"}
                </span>
              </span>
              <Icon
                name={categoryOpen ? "ChevronDown" : "ChevronRight"}
                size={16}
                className="text-ink-subtle"
              />
            </button>

            {categoryOpen ? (
              <div className="space-y-3 border-t border-line px-4 py-4">
                {seasonNames.map((seasonName) => {
                  const range = seasonRange(tab.key, seasonName);
                  const seasonOpen = openSeason === seasonName;
                  const periods = readTravelPeriods(range);
                  const seasonMonths = isFixed
                    ? readSeasonMonths(current?.departureMonths ?? [], seasonName)
                    : [];
                  const departureCount = countSeasonDepartures(seasonMonths);
                  const periodLabel = periods
                    .filter((period) => period.fromDate || period.toDate)
                    .map(
                      (period) =>
                        `${formatDisplayDate(period.fromDate)} – ${formatDisplayDate(period.toDate)}`
                    )
                    .join(" · ");
                  return (
                    <div
                      key={isFixed ? range.id : seasonName}
                      id={`pricing-season-${tab.key}-${seasonAnchor(seasonName)}`}
                      className="overflow-hidden rounded-lg border border-line bg-surface-muted"
                    >
                      <button
                        type="button"
                        aria-expanded={seasonOpen}
                        onClick={() => {
                          const next = seasonOpen ? "" : seasonName;
                          setOpenSeason(next);
                          if (next) {
                            scrollCollapsibleIntoView(
                              `pricing-season-${tab.key}-${seasonAnchor(next)}`
                            );
                          }
                        }}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                      >
                        <span>
                          <span className="block text-sm font-semibold text-ink">
                            {seasonName}
                          </span>
                          <span className="mt-0.5 block text-xs text-ink-muted">
                            {isFixed
                              ? departureCount
                                ? `${departureCount} departure date${departureCount === 1 ? "" : "s"} · pricing for ${tab.label}`
                                : "No departure dates yet"
                              : periodLabel || "Travel periods, pricing and promotions"}
                          </span>
                        </span>
                        <Icon
                          name={seasonOpen ? "ChevronDown" : "ChevronRight"}
                          size={16}
                          className="text-ink-subtle"
                        />
                      </button>

                      {seasonOpen ? (
                        <div className="space-y-5 border-t border-line px-4 py-4">
                          {isFixed ? (
                            <div className="space-y-4">
                              {isStandardSeason(seasonName) ? null : (
                                <div className="sm:max-w-[280px]">
                                  <Label className={labelClass}>Season name</Label>
                                  <Input
                                    value={range.name}
                                    onChange={(event) => {
                                      const nextName = event.target.value;
                                      setOpenSeason(nextName);
                                      onChange(
                                        categories.map((item) =>
                                          item.category === tab.key
                                            ? {
                                                ...item,
                                                bookingRanges: item.bookingRanges.map((entry) =>
                                                  entry.id === range.id
                                                    ? { ...entry, name: nextName }
                                                    : entry
                                                ),
                                                departureMonths: (
                                                  item.departureMonths ?? []
                                                ).map((month) =>
                                                  departureSeason(month).toLowerCase() ===
                                                  seasonName.trim().toLowerCase()
                                                    ? { ...month, season: nextName }
                                                    : month
                                                ),
                                              }
                                            : item
                                        )
                                      );
                                    }}
                                  />
                                </div>
                              )}
                              <SeasonDepartureDates
                                months={seasonMonths}
                                seasonName={seasonName}
                                categoryLabel={tab.label}
                                onChange={(next) =>
                                  onChange(
                                    categories.map((item) =>
                                      item.category === tab.key
                                        ? {
                                            ...item,
                                            departureMonths: writeSeasonMonths(
                                              item.departureMonths ?? [],
                                              seasonName,
                                              next
                                            ),
                                          }
                                        : item
                                    )
                                  )
                                }
                              />
                            </div>
                          ) : (
                          <div className="space-y-3">
                            <div>
                              <h4 className="text-sm font-semibold text-ink">Travel periods</h4>
                              <p className="mt-0.5 text-xs text-ink-muted">
                                Applicable to {tab.label} – {seasonName} only.
                              </p>
                            </div>
                            {periods.map((period, index) => (
                              <div
                                key={period.id}
                                className="rounded-[10px] border border-line bg-surface p-3"
                              >
                                <div className="mb-2 flex items-center justify-between gap-3">
                                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                                    Travel period {index + 1}
                                  </p>
                                  <button
                                    type="button"
                                    className={iconBtnClass}
                                    title="Remove travel period"
                                    disabled={periods.length <= 1}
                                    onClick={() => {
                                      const next = periods.filter(
                                        (item) => item.id !== period.id
                                      );
                                      updateSeason(tab.key, seasonName, (currentRange) =>
                                        withTravelPeriods(
                                          currentRange,
                                          next.length ? next : periods
                                        )
                                      );
                                    }}
                                  >
                                    <Icon name="Trash2" size={14} />
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  <div>
                                    <Label className={labelClass}>From date</Label>
                                    <DateInput
                                      value={period.fromDate}
                                      onChange={(value) => {
                                        const next = periods.map((item) =>
                                          item.id === period.id ? { ...item, fromDate: value } : item
                                        );
                                        updateSeason(tab.key, seasonName, (currentRange) =>
                                          withTravelPeriods(currentRange, next)
                                        );
                                      }}
                                    />
                                  </div>
                                  <div>
                                    <Label className={labelClass}>To date</Label>
                                    <DateInput
                                      value={period.toDate}
                                      onChange={(value) => {
                                        const next = periods.map((item) =>
                                          item.id === period.id ? { ...item, toDate: value } : item
                                        );
                                        updateSeason(tab.key, seasonName, (currentRange) =>
                                          withTravelPeriods(currentRange, next)
                                        );
                                      }}
                                    />
                                  </div>
                                </div>
                              </div>
                            ))}
                            <Button
                              type="button"
                              className={addButtonOutlineClass}
                              onClick={() => {
                                const next = [
                                  ...periods,
                                  { id: uid("period"), fromDate: "", toDate: "" },
                                ];
                                updateSeason(tab.key, seasonName, (currentRange) =>
                                  withTravelPeriods(currentRange, next)
                                );
                              }}
                            >
                              <Icon name="Plus" size={14} />
                              Add travel period
                            </Button>
                          </div>
                          )}

                          <PricingDetailsEditor
                            pricing={ensurePricing(range.pricing)}
                            onChange={(pricing) =>
                              updateSeason(tab.key, seasonName, (currentRange) => ({
                                ...currentRange,
                                pricing,
                              }))
                            }
                          />
                        </div>
                      ) : null}
                    </div>
                  );
                })}

                {isFixed ? (
                  <Button
                    type="button"
                    className={addButtonOutlineClass}
                    onClick={() => {
                      const taken = [...STANDARD_SEASON_NAMES, ...extras.map((range) => range.name)];
                      let nextName = `Season ${extras.length + 1}`;
                      let counter = extras.length + 1;
                      while (taken.some((name) => name.trim().toLowerCase() === nextName.toLowerCase())) {
                        counter += 1;
                        nextName = `Season ${counter}`;
                      }
                      onChange(
                        categories.map((item) =>
                          item.category === tab.key
                            ? {
                                ...item,
                                bookingRanges: [
                                  ...item.bookingRanges,
                                  createBookingRange(nextName),
                                ],
                              }
                            : item
                        )
                      );
                      setOpenSeason(nextName);
                    }}
                  >
                    <Icon name="Plus" size={14} />
                    Add season (Mid, Special, …)
                  </Button>
                ) : (
                <div
                  id={`pricing-additional-seasons-${tab.key}`}
                  className="rounded-lg border border-dashed border-line"
                >
                  <button
                    type="button"
                    onClick={() => {
                      const next = !openExtra;
                      setOpenExtra(next);
                      if (next) {
                        scrollCollapsibleIntoView(`pricing-additional-seasons-${tab.key}`);
                      }
                    }}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-ink"
                  >
                    Additional seasons
                    <Icon
                      name={openExtra ? "ChevronDown" : "ChevronRight"}
                      size={16}
                      className="text-ink-subtle"
                    />
                  </button>
                  {openExtra ? (
                    <div className="border-t border-line px-4 py-4">
                      <BookingRangesEditor
                        ranges={extras}
                        onChange={(nextExtras) =>
                          onChange(
                            categories.map((item) =>
                              item.category === tab.key
                                ? {
                                    ...item,
                                    bookingRanges: [
                                      ...item.bookingRanges.filter((range) =>
                                        isStandardSeason(range.name)
                                      ),
                                      ...nextExtras,
                                    ],
                                  }
                                : item
                            )
                          )
                        }
                      />
                    </div>
                  ) : null}
                </div>
                )}

                {!isFixed ? (
                  <div
                    id={`pricing-blackouts-${tab.key}`}
                    className="overflow-hidden rounded-lg border border-line"
                  >
                  <button
                    type="button"
                    aria-expanded={openBlackouts === tab.key}
                    onClick={() => {
                      const next = openBlackouts === tab.key ? "" : tab.key;
                      setOpenBlackouts(next);
                      if (next) scrollCollapsibleIntoView(`pricing-blackouts-${next}`);
                    }}
                    className="flex w-full items-center justify-between gap-3 bg-surface-muted px-4 py-3 text-left"
                  >
                    <span>
                      <span className="block text-sm font-semibold text-ink">
                        Blackout dates
                      </span>
                      <span className="mt-0.5 block text-xs text-ink-muted">
                        Applies to all seasons under {tab.label}
                      </span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-ink-muted">
                      {blackouts.length
                        ? `${blackouts.length} blackout${blackouts.length === 1 ? "" : "s"}`
                        : "None"}
                      <Icon
                        name={openBlackouts === tab.key ? "ChevronDown" : "ChevronRight"}
                        size={16}
                        className="text-ink-subtle"
                      />
                    </span>
                  </button>
                  {openBlackouts === tab.key ? (
                    <div className="border-t border-line bg-surface p-4">
                      <p className="mb-3 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs leading-relaxed text-amber-950">
                        Blackouts apply to every season under {tab.label}. A single date blocks
                        that one day; a from–to range blocks every day inside it. Each blocked
                        day is sent to the website as an unavailable date, so a stay that spans a
                        blackout cannot be booked online for that range — the consultant quotes
                        it manually instead.
                      </p>
                      <BlackoutDatesSection
                        rows={blackouts}
                        onChange={(nextBlackouts) =>
                          onChange(
                            categories.some((item) => item.category === tab.key)
                              ? categories.map((item) =>
                                  item.category === tab.key
                                    ? { ...item, blackouts: nextBlackouts }
                                    : item
                                )
                              : [
                                  ...categories,
                                  { ...createHotelCategory(tab.key), blackouts: nextBlackouts },
                                ]
                          )
                        }
                      />
                    </div>
                  ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Main PricingForm                                                          */
/* -------------------------------------------------------------------------- */

export default function PricingForm({
  onNext,
  onPrevious,
  initialData,
  isSaving = false,
}: PricingFormProps) {
  const [pricingType, setPricingType] = useState<PackagePricingType>(
    initialData?.pricingType ?? "general",
  );
  const [hotelCategories, setHotelCategories] = useState<HotelCategoryPricing[]>(
    () => hydrateCategories(initialData),
  );
  // Re-sync when the saved pricing reloads (e.g. after Save & Continue then
  // Previous) without calling setState inside an effect.
  const pricingSyncKey = JSON.stringify(initialData ?? null);
  const [appliedPricingKey, setAppliedPricingKey] = useState(pricingSyncKey);
  if (appliedPricingKey !== pricingSyncKey) {
    setAppliedPricingKey(pricingSyncKey);
    setPricingType(initialData?.pricingType ?? "general");
    setHotelCategories(hydrateCategories(initialData));
  }

  const handleSave = () => {
    onNext({
      pricingType,
      hotelCategories,
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-surface rounded-lg border border-line px-6 pt-6 pb-5">
        <div className="flex items-center gap-2.5 mb-2">
          <h2 className="text-lg font-semibold text-ink">Pricing</h2>
          <Icon name="Info" size={16} className="text-ink-subtle" />
        </div>
        <p className="text-sm text-ink-subtle leading-relaxed max-w-3xl">
          Each hotel category (3-star, 4-star, 5-star) has its own Low, High and Peak
          seasons, and you can add more seasons (for example Mid or Special) per category.
          A General Package prices travel date ranges per season and keeps blackout dates
          per hotel category. A Fixed Departure Package prices each season once and lists
          the scheduled departure dates under it — no blackout dates, no per-date pricing.
        </p>
      </div>

      <div className={sectionCardClass}>
        <h3 className="text-base font-semibold text-ink mb-4">Pricing type</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              {
                value: "general" as const,
                title: "General Package",
                description: "FIT / Solo / Group — customer picks travel date",
              },
              {
                value: "fixed_departure" as const,
                title: "Fixed Departure Package",
                description: "Customer picks from scheduled departure dates",
              },
            ] as const
          ).map((option) => {
            const selected = pricingType === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setPricingType(option.value)}
                className={`text-left rounded-lg border p-4 transition-colors ${
                  selected
                    ? "border-brand bg-brand-soft"
                    : "border-line bg-surface hover:border-line-strong"
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-1">
                  <span className="text-sm font-semibold text-ink">
                    {option.title}
                  </span>
                  <span
                    className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                      selected ? "border-brand" : "border-line-strong"
                    }`}
                  >
                    {selected && (
                      <span className="h-2 w-2 rounded-full bg-brand" />
                    )}
                  </span>
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  {option.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {pricingType === "fixed_departure" ? (
        <div className={sectionCardClass}>
          <h3 className="text-base font-semibold text-ink mb-1">
            Fixed departure pricing
          </h3>
          <p className="mb-5 max-w-3xl text-sm leading-relaxed text-ink-subtle">
            Hotel category → season → scheduled departure dates. Enter the price once per
            season and add the departure dates that belong to it; every date under a
            season follows the pricing of that season, so there is no per-date pricing to
            repeat. Blackout dates are not used here — a date that cannot be sold is
            simply not scheduled.
          </p>
          <SeasonPricingBoard
            categories={hotelCategories}
            onChange={setHotelCategories}
            mode="fixed_departure"
          />
        </div>
      ) : (
        <div className={sectionCardClass}>
          <h3 className="text-base font-semibold text-ink mb-4">Pricing entries</h3>
          <SeasonPricingBoard categories={hotelCategories} onChange={setHotelCategories} />
        </div>
      )}

      <div className="bg-surface rounded-lg border border-line px-6 py-4 flex items-center justify-between flex-wrap gap-3">
        <Button
          type="button"
          onClick={onPrevious}
          className={stepPreviousButtonClass}
        >
          <Icon name="ChevronLeft" size={14} />
          Previous
        </Button>

        <p className="text-xs text-ink-subtle flex-1 text-center">
          Incomplete sections stay as draft.
        </p>

        <Button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          data-package-step-save="" className={stepSaveButtonClass}
        >
          {saveButtonLabel(isSaving)}
          <Icon name="ChevronRight" size={14} />
        </Button>
      </div>
    </div>
  );
}
