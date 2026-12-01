/**
 * Pure formatters shared by `legacy-site-sync.ts`.
 *
 * The website reads plain text / plain dates out of the legacy tables, so the
 * conversions live here and are unit tested (`tests/legacy-site-format.test.ts`)
 * without a database connection.
 */
import type { PricingBlackout, PricingDetailsBlock } from "./package-types";

export const LEGACY_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export const HOTEL_TYPE: Record<string, number> = { "3star": 3, "4star": 4, "5star": 5 };

/** mysql2 returns `DATE` columns as `Date`, JSON builder data as strings. */
export type Dateish = string | Date | null | undefined;

/**
 * `DATE` columns come back as a `Date` in the pool time zone (`+08:00`), so the
 * calendar day is read after the same shift `promotion-repository.ts` applies.
 */
function isoFromDate(value: Date): string {
  if (Number.isNaN(value.getTime())) return "";
  const shifted = new Date(value.getTime() + 8 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

/** "2026-01-31" (or any Date-ish string) -> "31 Jan 2026". Empty when unparseable. */
export function legacyDate(value: Dateish): string {
  if (value instanceof Date) return legacyDate(isoFromDate(value));
  const raw = (value ?? "").trim();
  if (!raw) return "";
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const month = LEGACY_MONTHS[Number(iso[2]) - 1] ?? "";
    return `${iso[3]} ${month} ${iso[1]}`;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "";
  return `${String(parsed.getDate()).padStart(2, "0")} ${LEGACY_MONTHS[parsed.getMonth()]} ${parsed.getFullYear()}`;
}

export function isoDate(value: Dateish): string {
  if (value instanceof Date) return isoFromDate(value);
  const raw = (value ?? "").trim();
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return iso[0];
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "";
  return isoFromDate(parsed);
}

export function toNumber(value: string | undefined | null): number {
  const cleaned = (value ?? "").replace(/[^0-9.]/g, "");
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function priceValue(value: number): string {
  return value > 0 ? String(Math.round(value)) : "";
}

export function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/g, "'");
}

/** Rich text -> plain lines, because the website renders these fields as text. */
export function htmlToLines(html: string | undefined | null): string {
  const raw = (html ?? "").trim();
  if (!raw) return "";
  return decodeEntities(
    raw
      .replace(/<\s*br\s*\/?>/gi, "\n")
      .replace(/<\/\s*(p|div|li|h[1-6]|tr)\s*>/gi, "\n")
      .replace(/<[^>]+>/g, "")
  )
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

export function stripBullets(text: string | undefined | null): string {
  return htmlToLines(text)
    .split("\n")
    .map((line) => line.replace(/^\s*[•\-*·▪▸►◦]\s*/, "").trim())
    .filter(Boolean)
    .join("\n");
}

export function listHtml(items: string[] | undefined): string {
  const clean = (items ?? []).map((item) => htmlToLines(item)).filter(Boolean);
  if (!clean.length) return "";
  return `<ul>${clean.map((item) => `<li>${item}</li>`).join("")}</ul>`;
}

export function mealsText(day: { breakfast?: boolean; lunch?: boolean; dinner?: boolean }): string {
  const meals: string[] = [];
  if (day.breakfast) meals.push("Breakfast");
  if (day.lunch) meals.push("Lunch");
  if (day.dinner) meals.push("Dinner");
  return meals.join(", ");
}

/** Individual blocked dates, because the site blocks single days only. */
export function blackoutDates(blackouts: PricingBlackout[] | undefined): string[] {
  const out: string[] = [];
  for (const blackout of blackouts ?? []) {
    const from = isoDate(blackout.fromDate);
    if (!from) continue;
    const to = isoDate(blackout.toDate) || from;
    const cursor = new Date(`${from}T00:00:00Z`);
    const end = new Date(`${to}T00:00:00Z`);
    if (Number.isNaN(cursor.getTime()) || Number.isNaN(end.getTime())) continue;
    for (let i = 0; i < 400 && cursor.getTime() <= end.getTime(); i += 1) {
      const date = legacyDate(cursor.toISOString().slice(0, 10));
      if (date) out.push(date);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }
  return Array.from(new Set(out));
}

export interface LegacyTierPrice {
  hotelType: number;
  perPerson: number;
  child: number;
  infant: number;
}

/** The "2 pax" adult tier plus the first child row, which is what `tbl_price` holds. */
export function tierPrice(
  pricing: PricingDetailsBlock | undefined
): Omit<LegacyTierPrice, "hotelType"> {
  const tiers = pricing?.adultTiers ?? [];
  const tier = tiers.find((row) => (row.pax ?? "").trim().startsWith("2")) ?? tiers[0];
  const childRows = pricing?.childRows ?? [];
  const child =
    childRows.find((row) => row.type === "child_with_bed") ??
    childRows.find((row) => row.type !== "infant");
  const infant = childRows.find((row) => row.type === "infant");
  return {
    perPerson: toNumber(tier?.retailPrice || tier?.netPrice),
    child: toNumber(child?.retailPrice || child?.netPrice),
    infant: toNumber(infant?.retailPrice || infant?.netPrice),
  };
}


/* ------------------------------------------------------------------ */
/* Promotions → tbl_promotions                                         */
/* ------------------------------------------------------------------ */

/** Prefix that marks the rows this admin owns inside the site's table. */
export const LEGACY_PROMO_PREFIX = "ftadmin_promo_";

export interface AdminPromotionRow {
  id: number;
  title: string | null;
  booking_from: Dateish;
  booking_to: Dateish;
  travel_from: Dateish;
  travel_to: Dateish;
  discount_type: string | null;
  value: number | string | null;
  status: string | null;
}

export interface LegacyPromotionWrite {
  /** Primary key in `tbl_promotions` (also stored inside the payload). */
  id: string;
  promo_type: "package";
  title: string;
  slug: string;
  status: "active" | "inactive";
  /** The site only understands `percentage` and `fixed`. */
  discount_type: "percentage" | "fixed";
  value: number;
  valid_from: string;
  valid_to: string;
  payload: string;
  sort_order: number;
}

export function legacyPromotionId(adminId: number): string {
  return `${LEGACY_PROMO_PREFIX}${adminId}`;
}

/** `fixed_amount` (this admin) -> `fixed` (site). Unknown types become `percentage`. */
export function mapPromotionDiscountType(value: string | null | undefined): "percentage" | "fixed" {
  return String(value ?? "").trim().toLowerCase() === "fixed_amount" ? "fixed" : "percentage";
}

/**
 * Build the `tbl_promotions` row for one admin promotion.
 *
 * `packageSlugs` is the full list of slugs the promotion is limited to; an empty
 * list means "every package", which is what the site expects.
 * Returns `null` for promotions the site would ignore anyway.
 */
export function buildPromotionWrite(
  promotion: AdminPromotionRow,
  packageSlugs: string[],
  sortOrder = 0
): LegacyPromotionWrite | null {
  const title = (promotion.title ?? "").trim();
  if (!title) return null;

  const status =
    String(promotion.status ?? "active").trim().toLowerCase() === "inactive"
      ? "inactive"
      : "active";
  const discountType = mapPromotionDiscountType(promotion.discount_type);
  const value = Number(promotion.value ?? 0);
  if (!Number.isFinite(value) || value <= 0) return null;
  // The site refuses 100%+ percentage discounts, so do not write dead rows.
  if (discountType === "percentage" && value >= 100) return null;

  const slugs = Array.from(
    new Set((packageSlugs ?? []).map((slug) => slug.trim()).filter(Boolean))
  );
  const validFrom = isoDate(promotion.booking_from);
  const validTo = isoDate(promotion.booking_to);
  const travelFrom = isoDate(promotion.travel_from);
  const travelTo = isoDate(promotion.travel_to);

  const id = legacyPromotionId(promotion.id);
  const slug = slugs.length === 1 ? slugs[0] : "";

  const payload = {
    id,
    promo_type: "package" as const,
    title,
    slug,
    status,
    discount_type: discountType,
    value,
    valid_from: validFrom,
    valid_to: validTo,
    travel_from: travelFrom,
    travel_to: travelTo,
    selected_packages: slugs,
    sort_order: sortOrder,
    source: "ftadmin",
  };

  return {
    id,
    promo_type: "package",
    title,
    slug,
    status,
    discount_type: discountType,
    value,
    valid_from: validFrom,
    valid_to: validTo,
    payload: JSON.stringify(payload),
    sort_order: sortOrder,
  };
}

/** Slugs a promotion is limited to, resolved from `promotion_packages` keys. */
export function resolvePromotionSlugs(
  packageKeys: string[],
  slugByKey: Map<string, string>
): string[] {
  const slugs: string[] = [];
  for (const key of packageKeys ?? []) {
    const slug = (slugByKey.get(key) ?? "").trim();
    if (slug) slugs.push(slug);
  }
  return Array.from(new Set(slugs));
}
