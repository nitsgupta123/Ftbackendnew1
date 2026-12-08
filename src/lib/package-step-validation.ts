import type {
  BookingPolicyData,
  FaqItem,
  HotelsSection,
  InclusionsData,
  ItineraryData,
  MediaFrontendData,
  PackageSectionKey,
  PricingData,
  ReviewPublishData,
  SalesAdsAssetsData,
  SeoData,
  SupplierQuoteToolData,
} from "./package-types";

/**
 * Client-side data validation for the package builder steps.
 *
 * Steps 1 and 2 are already validated with zod (`supplierFormSchema`,
 * `packageBasicsSchema`) inside their forms, so this module covers steps 3-14
 * and is called from `persistPackage` before a step is saved.
 *
 * Every check is defensive: payloads come from JSON columns, so values may be
 * missing, `null`, or of the wrong type. Validation never throws and returns an
 * empty list for unknown or absent data.
 */

type Json = Record<string, unknown>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;
const ASSET_RE = /^(https?:\/\/|\/)/i;
const PHONE_RE = /^\+?[0-9][0-9\s-]{6,19}$/;

function asRecord(value: unknown): Json | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Json;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function hasValue(value: unknown): boolean {
  return text(value).length > 0;
}

function toNumber(value: unknown): number | null {
  const raw = text(value).replace(/,/g, "");
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function isIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function checkAmount(
  issues: string[],
  value: unknown,
  label: string,
  options: { required?: boolean; min?: number; max?: number; allowPercent?: boolean } = {}
): void {
  const raw = text(value);
  if (!raw) {
    if (options.required) issues.push(`${label} is required.`);
    return;
  }

  const percentMatch = raw.endsWith("%");
  if (percentMatch && !options.allowPercent) {
    issues.push(`${label} must be a number, not a percentage.`);
    return;
  }

  const numeric = toNumber(percentMatch ? raw.slice(0, -1) : raw);
  if (numeric === null) {
    issues.push(`${label} must be a number.`);
    return;
  }
  if (numeric < 0) issues.push(`${label} cannot be negative.`);
  if (options.min !== undefined && numeric < options.min) {
    issues.push(`${label} must be at least ${options.min}.`);
  }
  if (options.max !== undefined && numeric > options.max) {
    issues.push(`${label} must be at most ${options.max}.`);
  }
}

function checkDateRange(
  issues: string[],
  from: unknown,
  to: unknown,
  label: string,
  options: { required?: boolean } = {}
): void {
  const start = text(from);
  const end = text(to);

  if (!start && !end) {
    if (options.required) issues.push(`${label}: both dates are required.`);
    return;
  }
  if (!start || !end) {
    issues.push(`${label}: both a start and an end date are required.`);
    return;
  }
  if (!isIsoDate(start)) issues.push(`${label}: start date must use YYYY-MM-DD.`);
  if (!isIsoDate(end)) issues.push(`${label}: end date must use YYYY-MM-DD.`);
  if (isIsoDate(start) && isIsoDate(end) && end < start) {
    issues.push(`${label}: the end date must be on or after the start date.`);
  }
}

function checkTiers(issues: string[], pricing: unknown, label: string): void {
  const block = asRecord(pricing);
  if (!block) return;

  asArray(block.adultTiers).forEach((tier, index) => {
    const row = asRecord(tier);
    if (!row) return;
    const prefix = `${label} adult tier ${index + 1}`;
    const pax = toNumber(row.pax);
    if (pax !== null && pax <= 0) issues.push(`${prefix}: pax must be greater than 0.`);
    checkAmount(issues, row.netPrice, `${prefix} net price`);
    checkAmount(issues, row.retailPrice, `${prefix} retail price`);
    checkAmount(issues, row.margin, `${prefix} margin`, { max: 100, allowPercent: true });
  });

  asArray(block.childRows).forEach((child, index) => {
    const row = asRecord(child);
    if (!row) return;
    const prefix = `${label} child price ${index + 1}`;
    checkAmount(issues, row.netPrice, `${prefix} net price`);
    checkAmount(issues, row.retailPrice, `${prefix} retail price`);
  });

  asArray(block.promotions).forEach((promotion, index) => {
    const row = asRecord(promotion);
    if (!row) return;
    const prefix = `${label} promotion ${index + 1}`;
    if (!hasValue(row.title)) issues.push(`${prefix}: title is required.`);
    checkDateRange(issues, row.bookingFrom, row.bookingTo, `${prefix} booking window`, {
      required: true,
    });
    checkDateRange(issues, row.travelFrom, row.travelTo, `${prefix} travel window`);
    const isPercentage = text(row.discountType) === "percentage";
    checkAmount(issues, row.value, `${prefix} value`, {
      required: true,
      min: 0.01,
      max: isPercentage ? 100 : undefined,
    });
  });
}

function checkBlackouts(issues: string[], rows: unknown, label: string): void {
  asArray(rows).forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) return;
    checkDateRange(issues, row.fromDate, row.toDate, `${label} blackout ${index + 1}`, {
      required: true,
    });
  });
}

function validateMedia(data: MediaFrontendData): string[] {
  const issues: string[] = [];
  const record = asRecord(data);
  if (!record) return issues;

  (["desktopHeroImage", "mobileHeroImage", "packageCardImage"] as const).forEach((key) => {
    const value = text(record[key]);
    if (value && !ASSET_RE.test(value)) {
      issues.push(`${key} must be an uploaded image or a full URL.`);
    }
  });

  const videoLink = text(record.videoLink);
  if (videoLink && !/^https?:\/\//i.test(videoLink)) {
    issues.push("Video link must start with http:// or https://.");
  }

  const whatsappLink = text(record.whatsappLink);
  if (whatsappLink && !/^https?:\/\//i.test(whatsappLink)) {
    issues.push("WhatsApp link must start with http:// or https://.");
  }

  const whatsappNumber = text(record.whatsappNumber);
  if (whatsappNumber && !PHONE_RE.test(whatsappNumber)) {
    issues.push("WhatsApp number must contain 7-20 digits, spaces, or dashes.");
  }

  const highlights = asArray(record.packageHighlights);
  if (highlights.length > 4) {
    issues.push("Only four package highlights are allowed.");
  }
  highlights.forEach((highlight, index) => {
    const row = asRecord(highlight);
    if (!row) return;
    if (hasValue(row.url) && !hasValue(row.altText)) {
      issues.push(`Highlight ${index + 1}: alt text is required when an image is set.`);
    }
  });

  return issues;
}

function validatePricing(data: PricingData): string[] {
  const issues: string[] = [];
  const record = asRecord(data);
  if (!record) return issues;

  const markupType = text(record.markupType).toLowerCase();
  if (markupType.includes("percent")) {
    checkAmount(issues, record.markupValue, "Markup percentage", { max: 100 });
  } else if (hasValue(record.markupValue)) {
    checkAmount(issues, record.markupValue, "Markup value");
  }

  if (hasValue(record.exchangeRate)) {
    checkAmount(issues, record.exchangeRate, "Exchange rate", { min: 0 });
  }

  const categories = asArray(record.hotelCategories);
  if (categories.length === 0) {
    issues.push("Pricing needs at least one hotel category.");
    return issues;
  }

  const fixedDeparture = text(record.pricingType) === "fixed_departure";
  let completedSchedules = 0;

  categories.forEach((category, categoryIndex) => {
    const row = asRecord(category);
    if (!row) return;
    const categoryLabel = `Hotel category ${text(row.category) || categoryIndex + 1}`;

    if (!fixedDeparture) {
      asArray(row.bookingRanges).forEach((range, rangeIndex) => {
        const bookingRange = asRecord(range);
        if (!bookingRange) return;
        const rangeLabel = `${categoryLabel} season ${text(bookingRange.name) || rangeIndex + 1}`;
        const from = text(bookingRange.fromDate);
        const to = text(bookingRange.toDate);

        if (from && to) {
          completedSchedules += 1;
          checkDateRange(issues, from, to, rangeLabel);
        } else if (from || to) {
          issues.push(`${rangeLabel}: both a start and an end date are required.`);
        }

        asArray(bookingRange.travelPeriods).forEach((period, periodIndex) => {
          const travelPeriod = asRecord(period);
          if (!travelPeriod) return;
          if (!hasValue(travelPeriod.fromDate) && !hasValue(travelPeriod.toDate)) return;
          checkDateRange(
            issues,
            travelPeriod.fromDate,
            travelPeriod.toDate,
            `${rangeLabel} travel window ${periodIndex + 1}`,
            { required: true }
          );
        });

        checkBlackouts(issues, bookingRange.blackouts, rangeLabel);
        checkTiers(issues, bookingRange.pricing, rangeLabel);
      });
    } else {
      const seasonsWithDepartures = new Set<string>();
      asArray(row.departureMonths).forEach((month, monthIndex) => {
        const departureMonth = asRecord(month);
        if (!departureMonth) return;
        const monthValue = text(departureMonth.month);
        const seasonName = text(departureMonth.season);
        const monthLabel = seasonName
          ? `${seasonName} departure month ${monthValue || monthIndex + 1}`
          : `Departure month ${monthValue || monthIndex + 1}`;
        if (monthValue && !MONTH_RE.test(monthValue)) {
          issues.push(`${monthLabel} must use YYYY-MM.`);
        }

        asArray(departureMonth.dates).forEach((departure, dateIndex) => {
          const entry = asRecord(departure);
          if (!entry) return;
          const dateValue = text(entry.date);
          if (!dateValue) return;
          completedSchedules += 1;
          if (seasonName) seasonsWithDepartures.add(seasonName.toLowerCase());
          if (!isIsoDate(dateValue)) {
            issues.push(`${monthLabel} departure ${dateIndex + 1}: departure date must use YYYY-MM-DD.`);
          }
          // Older drafts stored a price block per departure date.
          if (!seasonName) {
            checkTiers(issues, entry.pricing, `${monthLabel} departure ${dateIndex + 1}`);
          }
        });
      });

      // Fixed departures are priced once per season, so every season that has dates
      // must carry the adult/child tiers those dates will be sold at.
      asArray(row.bookingRanges).forEach((range, rangeIndex) => {
        const bookingRange = asRecord(range);
        if (!bookingRange) return;
        const seasonName = text(bookingRange.name) || `Season ${rangeIndex + 1}`;
        if (!seasonsWithDepartures.has(seasonName.toLowerCase())) return;
        checkTiers(issues, bookingRange.pricing, `${categoryLabel} ${seasonName}`);
      });
    }

    if (!fixedDeparture) {
      checkBlackouts(issues, row.blackouts, categoryLabel);
    }
  });

  if (completedSchedules === 0) {
    issues.push(
      fixedDeparture
        ? "Add at least one departure date before continuing."
        : "Pricing needs at least one booking range with a start and end date."
    );
  }

  return issues;
}

function validateItinerary(data: ItineraryData, packageDays?: number | null): string[] {
  const issues: string[] = [];
  const record = asRecord(data);
  if (!record) return issues;

  const days = asArray(record.days);
  const expectedDays =
    typeof packageDays === "number" && Number.isFinite(packageDays)
      ? Math.trunc(packageDays)
      : 0;

  if (days.length === 0) {
    issues.push("Itinerary needs at least one day.");
    return issues;
  }

  // Completion is measured against the package duration entered in Package Basics:
  // a 6-day package is only complete once all 6 days exist.
  if (expectedDays > 0 && days.length < expectedDays) {
    issues.push(
      `Itinerary is incomplete: ${days.length} of ${expectedDays} days added (Package Basics says ${expectedDays} days).`
    );
  } else if (expectedDays > 0 && days.length > expectedDays) {
    issues.push(
      `Itinerary has ${days.length} days but Package Basics says ${expectedDays} days. Remove the extra days or update the duration.`
    );
  }

  days.forEach((day, index) => {
    const row = asRecord(day);
    if (!row) return;
    const label = `Day ${toNumber(row.dayNumber) ?? index + 1}`;
    const dayNumber = toNumber(row.dayNumber);

    if (dayNumber !== null && dayNumber !== index + 1) {
      issues.push(`${label}: day numbers must run in order starting at 1.`);
    }
    if (!hasValue(row.title)) {
      issues.push(`${label}: day title is required.`);
    }
    if (hasValue(row.imageUrl) && !hasValue(row.imageAlt)) {
      issues.push(`${label}: alt text is required when a day image is set.`);
    }
  });

  const hasDayContent = days.some((day) => {
    const row = asRecord(day);
    return Boolean(row && (hasValue(row.title) || hasValue(row.description)));
  });
  if (!hasDayContent) issues.push("Add a title or description to at least one day.");

  return issues;
}

function validateHotels(data: HotelsSection): string[] {
  const issues: string[] = [];
  const record = asRecord(data);
  if (!record) return issues;

  const entries = asArray(record.entries);
  if (entries.length === 0) {
    issues.push("Add at least one hotel.");
    return issues;
  }

  const missingNameIssues: string[] = [];
  entries.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) return;
    const label = `Hotel ${index + 1}`;

    if (!hasValue(row.hotelName)) {
      const hasOtherData = ["city", "starRating", "roomType", "address"].some((key) =>
        hasValue(row[key])
      );
      if (hasOtherData) missingNameIssues.push(`${label}: hotel name is required.`);
      return;
    }

    if (hasValue(row.googleMapsLink) && !/^https?:\/\//i.test(text(row.googleMapsLink))) {
      issues.push(`${label}: Google Maps link must start with http:// or https://.`);
    }
  });

  const namedHotels = entries.filter((entry) => {
    const row = asRecord(entry);
    return Boolean(row && hasValue(row.hotelName));
  }).length;
  if (namedHotels === 0) {
    issues.push("Add at least one hotel name.");
  } else {
    issues.push(...missingNameIssues);
  }

  asArray(record.roomTypes).forEach((roomType, index) => {
    const row = asRecord(roomType);
    if (!row) return;
    const label = `Room type ${text(row.name) || index + 1}`;
    if (!hasValue(row.name)) issues.push(`${label}: room type name is required.`);
    const occupancy = toNumber(row.maxOccupancy);
    if (hasValue(row.maxOccupancy) && (occupancy === null || occupancy < 1)) {
      issues.push(`${label}: max occupancy must be 1 or more.`);
    }
  });

  return issues;
}

function validateInclusions(data: InclusionsData): string[] {
  const issues: string[] = [];
  const record = asRecord(data);
  if (!record) return issues;

  const included = asArray(record.included).filter((item) => hasValue(item));
  if (included.length === 0) issues.push("Add at least one included item.");

  return issues;
}

function validateBookingPolicy(data: BookingPolicyData): string[] {
  const issues: string[] = [];
  const record = asRecord(data);
  if (!record) return issues;

  if (!hasValue(record.paymentMode)) issues.push("Payment mode is required.");

  checkAmount(issues, record.depositAmount, "Deposit amount", {
    max: 100,
    allowPercent: true,
  });

  asArray(record.cancellationRows).forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) return;
    const label = `Cancellation row ${index + 1}`;
    if (!hasValue(row.from) && !hasValue(row.to) && !hasValue(row.clientCharge)) return;
    if (!hasValue(row.from)) issues.push(`${label}: "from" days is required.`);
    if (!hasValue(row.to)) issues.push(`${label}: "to" days is required.`);
    const from = toNumber(row.from);
    const to = toNumber(row.to);
    if (from !== null && to !== null && to < from) {
      issues.push(`${label}: "to" days must be greater than or equal to "from" days.`);
    }
    checkAmount(issues, row.clientCharge, `${label} client charge`, { allowPercent: true });
  });

  return issues;
}

function validateSupplierQuoteTool(data: SupplierQuoteToolData): string[] {
  const issues: string[] = [];
  const record = asRecord(data);
  if (!record) return issues;

  const emails = [...asArray(record.toEmails), ...asArray(record.additionalEmails)];
  emails.forEach((email) => {
    const value = text(email);
    if (value && !EMAIL_RE.test(value)) {
      issues.push(`"${value}" is not a valid email address.`);
    }
  });

  const deadline = text(record.replyDeadline);
  if (deadline && !isIsoDate(deadline.slice(0, 10))) {
    issues.push("Reply deadline must use YYYY-MM-DD.");
  }

  (["adults", "children"] as const).forEach((key) => {
    const value = toNumber(record[key]);
    if (hasValue(record[key]) && (value === null || value < 0 || !Number.isInteger(value))) {
      issues.push(`${key === "adults" ? "Adults" : "Children"} must be a whole number.`);
    }
  });

  return issues;
}

function validateFaqs(data: FaqItem[]): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  let completeFaqs = 0;

  asArray(data).forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) return;
    const question = text(row.question);
    const answer = text(row.answer);
    if (!question && !answer) return;

    const label = `FAQ ${index + 1}`;
    if (!question) issues.push(`${label}: question is required.`);
    if (!answer) issues.push(`${label}: answer is required.`);

    if (question) {
      const key = question.toLowerCase();
      if (seen.has(key)) issues.push(`${label}: the question is duplicated.`);
      seen.add(key);
    }
    if (question && answer) completeFaqs += 1;
  });

  if (completeFaqs === 0 && issues.length === 0) {
    issues.push("Add at least one question and answer.");
  }

  return issues;
}

function validateSalesAssets(data: SalesAdsAssetsData): string[] {
  const issues: string[] = [];
  const record = asRecord(data);
  if (!record) return issues;

  const whatsappLink = text(record.whatsappLink);
  if (whatsappLink && !/^https?:\/\//i.test(whatsappLink)) {
    issues.push("WhatsApp link must start with http:// or https://.");
  }

  return issues;
}

function validateSeo(data: SeoData): string[] {
  const issues: string[] = [];
  const record = asRecord(data);
  if (!record) return issues;

  const metaTitle = text(record.metaTitle);
  const metaDescription = text(record.metaDescription);

  if (!metaTitle) issues.push("Meta title is required.");
  else if (metaTitle.length > 70) issues.push("Meta title must be 70 characters or fewer.");

  if (!metaDescription) issues.push("Meta description is required.");
  else if (metaDescription.length > 160) {
    issues.push("Meta description must be 160 characters or fewer.");
  }

  if (!hasValue(record.focusKeyword)) issues.push("Focus keyword is required.");

  return issues;
}

function validateReviewPublish(data: ReviewPublishData): string[] {
  const issues: string[] = [];
  const record = asRecord(data);
  if (!record) return issues;
  if (text(record.submitAction) !== "publish") return issues;

  if (!hasValue(record.productReviewer)) issues.push("Product reviewer is required to publish.");
  if (!hasValue(record.finalApprover)) issues.push("Final approver is required to publish.");

  return issues;
}

/**
 * Validate one package builder step payload.
 *
 * @param step Step number (1-14) from the package wizard.
 * @param data The section payload being saved, for example `payload.pricing`.
 * @param context Optional package-wide facts used by cross-step checks, such as
 *   the duration entered in Package Basics.
 * @returns Human-readable problems. Empty when the step is valid.
 */
export function validatePackageStep(
  step: number,
  data: unknown,
  context?: { packageDays?: number | null }
): string[] {
  if (data === null || data === undefined) return [];

  switch (step) {
    case 3:
      return validateMedia(data as MediaFrontendData);
    case 4:
      return validatePricing(data as PricingData);
    case 5:
      return validateItinerary(data as ItineraryData, context?.packageDays);

    case 6:
      return validateHotels(data as HotelsSection);
    case 7:
      return validateInclusions(data as InclusionsData);
    case 8:
      return validateBookingPolicy(data as BookingPolicyData);
    case 10:
      return validateSupplierQuoteTool(data as SupplierQuoteToolData);
    case 11:
      return validateFaqs(data as FaqItem[]);
    case 12:
      return validateSalesAssets(data as SalesAdsAssetsData);
    case 13:
      return validateSeo(data as SeoData);
    case 14:
      return validateReviewPublish(data as ReviewPublishData);
    default:
      return [];
  }
}

/** Wizard steps that must have content before a package can go live. */
const PUBLISH_REQUIRED_STEPS: { step: number; label: string }[] = [
  { step: 1, label: "Supplier Source" },
  { step: 2, label: "Package Details" },
  { step: 3, label: "Media & Front-End" },
  { step: 4, label: "Pricing" },
  { step: 5, label: "Itinerary" },
  { step: 6, label: "Hotels" },
  { step: 7, label: "Inclusions & Exclusions" },
  { step: 8, label: "Booking Policy" },
  { step: 11, label: "Frontend FAQs" },
  { step: 13, label: "SEO" },
];

const PUBLISH_STEP_FIELDS: Partial<Record<number, PackageSectionKey>> = {
  1: "supplier_source",
  2: "package_basics",
  3: "media_frontend",
  4: "pricing",
  5: "itinerary",
  6: "hotels",
  7: "inclusions",
  8: "booking_policy",
  11: "frontend_faqs",
  13: "seo",
};

/**
 * Problems that stop a package from being published. Unlike per-step gating,
 * missing or empty sections count as blockers here, so an unfinished package
 * stays a draft instead of going live.
 * @param sections Package sections keyed by field name, e.g. `pricing` or `hotels`.
 * @returns Human-readable problems. Empty when the package can be published.
 */
export function collectPublishIssues(sections: Record<string, unknown>): string[] {
  const issues: string[] = [];
  // Itinerary completeness is measured against the duration in Package Basics.
  const basics = asRecord(sections.package_basics);
  const packageDays = basics ? toNumber(basics.days) : null;
  for (const { step, label } of PUBLISH_REQUIRED_STEPS) {
    const field = PUBLISH_STEP_FIELDS[step];
    const data = field ? sections[field] : undefined;
    const isEmptyArray = Array.isArray(data) && data.length === 0;
    if (data === null || data === undefined || isEmptyArray) {
      issues.push(`${label} has no content yet`);
      continue;
    }
    for (const issue of validatePackageStep(step, data, { packageDays })) {
      issues.push(`${label}: ${issue}`);
    }
  }
  return issues;
}
