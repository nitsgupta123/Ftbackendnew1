"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icons";
import { scrollCollapsibleIntoView } from "@/lib/collapsible-scroll";
import { sanitizeRichHtml } from "@/lib/sanitize-html";
import type {
  BookingPolicyData,
  ConsultantViewData,
  DepartureStatus,
  HotelEntry,
  InclusionsData,
  ItineraryDay,
  PricingData,
  PricingDetailsBlock,
  PackageRecord,
} from "@/lib/package-types";
import {
  HOTEL_CATEGORY_OPTIONS,
  inclusionImportantInfo,
  inferStarCategory,
  normalizeHotels,
} from "@/lib/package-content";
import { dayHasUserContent, presentItineraryDay } from "@/lib/itinerary-days";
import { formatTourTypes, type PackageBasicsValues } from "@/lib/validation";

const HOTEL_CATEGORY_LABELS: Record<string, string> = {
  "3star": "3 Star",
  "4star": "4 Star",
  "5star": "5 Star",
};

function hotelOptionLabel(category: string): string {
  return HOTEL_CATEGORY_OPTIONS.find((option) => option.key === category)?.label ?? category;
}

const CHILD_TYPE_LABELS: Record<string, string> = {
  child_with_bed: "Child with bed",
  child_without_bed: "Child no bed",
  infant: "Infant",
};

const DEPARTURE_STATUS_LABELS: Record<DepartureStatus, string> = {
  active: "Active",
  guaranteed: "Guaranteed",
  limited: "Limited",
  sold_out: "Sold out",
  cancelled: "Cancelled",
};

const CONSULTANT_GROUPS: { title: string; hint: string; fields: [keyof ConsultantViewData, string][] }[] = [
  {
    title: "How to pitch it",
    hint: "The story to lead with.",
    fields: [
      ["internalSummary", "Internal summary"],
      ["howToSell", "How to sell"],
      ["bestClientProfile", "Best client"],
      ["upsellIdeas", "Upsell ideas"],
    ],
  },
  {
    title: "Objections and responses",
    hint: "What clients push back on, and what to say.",
    fields: [
      ["commonObjections", "Common objections"],
      ["suggestedResponse", "Suggested responses"],
    ],
  },
  {
    title: "Do not say",
    hint: "Promises and risks that must stay off the call.",
    fields: [
      ["doNotPromise", "Do not promise"],
      ["knownRisks", "Known risks"],
    ],
  },
  {
    title: "Before you confirm",
    hint: "Checks to make before the booking is locked.",
    fields: [
      ["visaPassportReminders", "Visa and passport"],
      ["halalDietaryPositioning", "Halal and dietary"],
      ["clientSuitabilityNotes", "Who it suits"],
      ["urgencyFollowUpGuidance", "When to follow up"],
    ],
  },
];

interface BriefSection {
  id: string;
  label: string;
  title: string;
  hint?: string;
  body: ReactNode;
}

function text(value?: string | null): string {
  return value?.trim() ?? "";
}

/** Markup with no words (e.g. `<p><br></p>` from the editor) counts as an empty note. */
function plainText(value?: string | null): string {
  const raw = text(value);
  if (!raw) return "";
  return raw.replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim();
}

function hasText(value?: string | null): boolean {
  return Boolean(plainText(value));
}

function isHtml(value: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}

function formatDay(value?: string | null): string {
  const raw = text(value);
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return raw;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatMonth(value: string): string {
  const match = value.match(/^(\d{4})-(\d{2})/);
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatRange(from?: string, to?: string): string {
  const start = formatDay(from);
  const end = formatDay(to);
  if (start && end && start !== end) return `${start} – ${end}`;
  return start || end;
}

function money(amount?: string | null, currency?: string): string {
  const value = text(amount);
  if (!value) return "—";
  if (!currency) return value;
  if (value.toUpperCase().includes(currency.toUpperCase())) return value;
  return `${currency} ${value}`;
}

function durationLabel(basics?: PackageBasicsValues | null): string {
  const days = text(basics?.days);
  const nights = text(basics?.nights);
  if (days && nights) return `${days}D / ${nights}N`;
  if (days) return `${days} days`;
  if (nights) return `${nights} nights`;
  return "";
}

function routeLabel(basics?: PackageBasicsValues | null): string {
  const places = [basics?.countriesCovered, basics?.citiesOrRegions].map((part) => text(part)).filter(Boolean);
  const start = text(basics?.startingPoint);
  const end = text(basics?.endingPoint);
  const route = start && end ? `${start} → ${end}` : start || end;
  return [...places, route].filter(Boolean).join(" · ");
}

function RichCopy({ value }: { value?: string | null }) {
  const raw = text(value);
  if (!raw) return null;
  if (isHtml(raw)) {
    return (
      <div
        className="blog-editor-content blog-content-preview text-sm text-ink break-words"
        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(raw) }}
      />
    );
  }
  return <p className="text-sm text-ink whitespace-pre-wrap break-words">{raw}</p>;
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-ink-soft">
      {children}
    </span>
  );
}

function Fact({ label, value }: { label: string; value?: string | null }) {
  const raw = text(value);
  if (!raw) return null;
  return (
    <div>
      <dt className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">{label}</dt>
      <dd className="mt-1 text-sm text-ink whitespace-pre-wrap break-words">{raw}</dd>
    </div>
  );
}

function BulletColumn({ title, items }: { title: string; items?: string[] }) {
  const list = (items ?? []).map((item) => item.trim()).filter(Boolean);
  if (!list.length) return null;
  return (
    <div>
      <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">{title}</p>
      <ul className="mt-2 space-y-1.5">
        {list.map((item) => (
          <li key={item} className="text-sm text-ink leading-snug">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Note({ label, value }: { label: string; value?: string | null }) {
  if (!hasText(value)) return null;
  return (
    <div>
      <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
      <div className="mt-1">
        <RichCopy value={value} />
      </div>
    </div>
  );
}

function InternalNote({ label, value }: { label: string; value?: string | null }) {
  if (!hasText(value)) return null;
  const raw = text(value);
  return (
    <div className="rounded-lg border border-warning/30 bg-warning-soft px-3 py-2">
      <p className="text-[10.5px] font-semibold uppercase tracking-wide text-amber-800">{label}</p>
      {isHtml(raw) ? (
        // Consultant notes are authored in the rich-text editor, so render the HTML.
        <div
          className="blog-editor-content blog-content-preview mt-1 text-sm text-amber-950 break-words"
          dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(raw) }}
        />
      ) : (
        <p className="mt-1 text-sm text-amber-950 whitespace-pre-wrap break-words">{raw}</p>
      )}
    </div>
  );
}

function PriceTable({
  rows,
  currency,
}: {
  rows: { key: string; label: string; net?: string; margin?: string; retail?: string }[];
  currency?: string;
}) {
  if (!rows.length) return null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] text-sm">
        <thead>
          <tr className="text-left text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">
            <th className="py-2 pr-3 font-semibold">Who</th>
            <th className="py-2 pr-3 font-semibold">Selling</th>
            <th className="py-2 pr-3 font-semibold">Net</th>
            <th className="py-2 font-semibold">Margin</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-t border-line">
              <td className="py-2 pr-3 font-medium text-ink">{row.label}</td>
              <td className="py-2 pr-3 font-semibold text-ink">{money(row.retail, currency)}</td>
              <td className="py-2 pr-3 text-ink-soft">{money(row.net, currency)}</td>
              <td className="py-2 text-ink-soft">{text(row.margin) || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function priceRows(block?: PricingDetailsBlock | null) {
  const adults = (block?.adultTiers ?? [])
    .filter((tier) => hasText(tier.pax) || hasText(tier.retailPrice) || hasText(tier.netPrice))
    .map((tier) => ({
      key: tier.id || tier.pax,
      label: text(tier.pax) || "Adult",
      net: tier.netPrice,
      margin: tier.margin,
      retail: tier.retailPrice,
    }));
  const children = (block?.childRows ?? [])
    .filter((row) => hasText(row.retailPrice) || hasText(row.netPrice))
    .map((row) => ({
      key: row.id || row.type,
      label: CHILD_TYPE_LABELS[row.type] ?? row.type,
      net: row.netPrice,
      margin: row.margin,
      retail: row.retailPrice,
    }));
  return [...adults, ...children];
}

function PriceDetails({
  block,
  currency,
}: {
  block?: PricingDetailsBlock | null;
  currency?: string;
}) {
  const rows = priceRows(block);
  const promotions = (block?.promotions ?? []).filter(
    (promo) => hasText(promo.title) || hasText(promo.value)
  );
  if (!rows.length && !promotions.length) return null;

  return (
    <div className="space-y-3">
      <PriceTable rows={rows} currency={currency} />
      {promotions.length > 0 && (
        <div className="space-y-2">
          {promotions.map((promo) => {
            const discount = text(promo.value);
            const discountLabel =
              promo.discountType === "percentage" && discount
                ? `${discount}% off`
                : discount
                  ? `${money(discount, currency)} off`
                  : "";
            return (
              <div key={promo.id || promo.title} className="rounded-lg bg-surface-muted px-3 py-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-ink">{text(promo.title) || "Promotion"}</span>
                  {discountLabel && <Chip>{discountLabel}</Chip>}
                  <span className={`text-xs font-medium ${promo.active ? "text-success" : "text-ink-subtle"}`}>
                    {promo.active ? "Active" : "Inactive"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  {[
                    formatRange(promo.bookingFrom || promo.validFrom, promo.bookingTo || promo.validTo)
                      ? `Book ${formatRange(promo.bookingFrom || promo.validFrom, promo.bookingTo || promo.validTo)}`
                      : "",
                    formatRange(promo.travelFrom, promo.travelTo)
                      ? `Travel ${formatRange(promo.travelFrom, promo.travelTo)}`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No dates saved"}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function departureTone(status: DepartureStatus): string {
  if (status === "guaranteed") return "bg-success-soft text-success";
  if (status === "limited") return "bg-warning-soft text-warning";
  if (status === "sold_out") return "bg-danger-soft text-danger";
  if (status === "cancelled") return "bg-slate-100 text-slate-500";
  return "bg-sky-50 text-sky-700";
}

function PricingBrief({ pricing }: { pricing: PricingData }) {
  const currency = text(pricing.displayCurrency);
  const categories = pricing.hotelCategories ?? [];
  const legacyRows = (pricing.paxRows ?? [])
    .filter((row) => hasText(row.tier) || hasText(row.adultSelling) || hasText(row.adultNet))
    .map((row) => ({
      key: row.id || row.tier,
      label: text(row.tier) || "Adult",
      net: row.adultNet,
      margin: "",
      retail: row.adultSelling,
    }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {pricing.pricingType && (
          <Chip>{pricing.pricingType === "fixed_departure" ? "Fixed departure" : "Seasonal / general"}</Chip>
        )}
        {currency && <Chip>{currency}</Chip>}
        {hasText(pricing.defaultRoomBasis) && <Chip>{pricing.defaultRoomBasis}</Chip>}
        {hasText(pricing.hotelCategory) && <Chip>{pricing.hotelCategory}</Chip>}
      </div>

      {categories.map((category) => {
        const ranges = category.bookingRanges ?? [];
        const months = category.departureMonths ?? [];
        const categoryBlackouts = (category.blackouts ?? []).filter(
          (item) => hasText(item.fromDate) || hasText(item.reason)
        );
        const hasRanges = ranges.some(
          (range) => priceRows(range.pricing).length > 0 || (range.pricing?.promotions?.length ?? 0) > 0
        );
        const hasDepartures = months.some((month) => (month.dates ?? []).length > 0);
        if (!hasRanges && !hasDepartures && !categoryBlackouts.length) return null;

        return (
          <div key={category.category} className="rounded-xl border border-line overflow-hidden">
            <div className="bg-navy px-4 py-2.5">
              <p className="text-sm font-semibold text-white">
                {HOTEL_CATEGORY_LABELS[category.category] ?? category.category}
              </p>
            </div>
            <div className="space-y-4 p-4">
              {ranges.map((range, index) => {
                const hasPrices =
                  priceRows(range.pricing).length > 0 ||
                  (range.pricing?.promotions ?? []).some((promo) => hasText(promo.title) || hasText(promo.value));
                if (!hasPrices) return null;
                const periods = (range.travelPeriods ?? [])
                  .map((period) => formatRange(period.fromDate, period.toDate))
                  .filter(Boolean);
                const applicable = periods.length
                  ? periods
                  : [formatRange(range.fromDate, range.toDate)].filter(Boolean);
                const scheduled = months
                  .filter(
                    (month) =>
                      text(month.season).toLowerCase() === text(range.name).toLowerCase()
                  )
                  .reduce((total, month) => total + (month.dates ?? []).length, 0);
                return (
                  <div key={range.id || index} className="space-y-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {text(range.name) || `Season ${index + 1}`}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {applicable.length
                          ? `Applicable travel: ${applicable.join(" · ")}`
                          : scheduled
                            ? `${scheduled} scheduled departure${scheduled === 1 ? "" : "s"}`
                            : "Dates not set"}
                      </p>
                    </div>
                    {hasPrices && <PriceDetails block={range.pricing} currency={currency} />}
                  </div>
                );
              })}

              {months.map((month) => {
                const dates = month.dates ?? [];
                if (!dates.length) return null;
                return (
                  <div key={month.id || month.month} className="space-y-3">
                    <p className="text-sm font-semibold text-ink">
                      {formatMonth(month.month)}
                      {text(month.season) ? ` · ${month.season}` : ""}
                    </p>
                    {dates.map((entry) => (
                      <div key={entry.id || entry.date} className="rounded-lg border border-line p-3 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium text-ink">{formatDay(entry.date) || "Date not set"}</p>
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-medium ${departureTone(entry.status)}`}>
                            {DEPARTURE_STATUS_LABELS[entry.status] ?? entry.status}
                          </span>
                        </div>
                        <PriceDetails block={entry.pricing} currency={currency} />
                      </div>
                    ))}
                  </div>
                );
              })}

              {categoryBlackouts.length > 0 && (
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-ink">Blackout dates</p>
                  <ul className="text-xs text-ink-soft space-y-1">
                    {categoryBlackouts.map((item) => (
                      <li key={item.id}>
                        Blackout: {item.kind === "single" ? formatDay(item.fromDate) : formatRange(item.fromDate, item.toDate)}
                        {hasText(item.reason) ? ` — ${item.reason}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {legacyRows.length > 0 && (
        <div>
          <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">Adult pricing</p>
          <PriceTable
            rows={legacyRows.map((row) => ({ ...row, margin: row.margin || undefined }))}
            currency={currency}
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
        <Note label="Hotel pricing notes" value={pricing.hotelPricingNotes} />
        <Note label="Child pricing rules" value={pricing.childPricingRules} />
        <Note label="Promo note" value={pricing.promoDisplayNote} />
      </div>
    </div>
  );
}

function pricingHasContent(pricing?: PricingData | null): boolean {
  if (!pricing) return false;
  if (hasText(pricing.hotelPricingNotes) || hasText(pricing.childPricingRules) || hasText(pricing.promoDisplayNote)) {
    return true;
  }
  if ((pricing.paxRows ?? []).some((row) => hasText(row.adultSelling) || hasText(row.adultNet) || hasText(row.tier))) {
    return true;
  }
  return (pricing.hotelCategories ?? []).some((category) => {
    const ranges = category.bookingRanges ?? [];
    const months = category.departureMonths ?? [];
    return (
      (category.blackouts?.length ?? 0) > 0 ||
      ranges.some(
        (range) =>
          priceRows(range.pricing).length > 0 ||
          (range.pricing?.promotions ?? []).some((promo) => hasText(promo.title) || hasText(promo.value))
      ) ||
      months.some((month) => (month.dates ?? []).length > 0)
    );
  });
}

function DayCard({ day }: { day: ItineraryDay }) {
  const shown = presentItineraryDay(day);
  const meals = [
    shown.breakfast ? "Breakfast" : "",
    shown.lunch ? "Lunch" : "",
    shown.dinner ? "Dinner" : "",
  ].filter(Boolean);
  const heading = `Day ${shown.dayNumber}${text(shown.title) ? ` — ${text(shown.title)}` : ""}`;
  const imageUrl = text(shown.imageUrl);

  return (
    <article className="rounded-xl border border-line bg-surface-muted p-4 space-y-3">
      <h4 className="text-sm font-semibold text-ink">{heading}</h4>
      {imageUrl ? (
        // Day photos are stored URLs, including uploads that next/image cannot optimize.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={text(shown.imageAlt) || `Day ${shown.dayNumber}`}
          loading="lazy"
          className="aspect-[16/9] w-full rounded-lg object-cover bg-surface-muted"
        />
      ) : null}
      <RichCopy value={shown.description} />
      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2">
        <Note label="Highlights" value={shown.highlights} />
        <Note label="Optional" value={shown.optionalActivities} />
        <Fact label="City" value={shown.city} />
        <Fact label="Transport" value={shown.transport} />
        <Fact label="Hotel that night" value={shown.hotelThatNight} />
        <Note label="Dietary notes" value={shown.dietaryNotes} />
      </div>
      <InternalNote label="Internal consultant notes" value={shown.internalNotes} />
      {meals.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {meals.map((meal) => (
            <Chip key={meal}>{meal}</Chip>
          ))}
        </div>
      )}
    </article>
  );
}

function HotelCard({ hotel }: { hotel: HotelEntry }) {
  const name = text(hotel.hotelName) || "Hotel";
  const breakfast =
    hotel.breakfastIncluded == null
      ? ""
      : hotel.breakfastIncluded
        ? hotel.halalBreakfast
          ? "Breakfast included (halal)"
          : "Breakfast included"
        : "Breakfast not included";

  return (
    <article className="rounded-xl border border-line p-4 space-y-3">
      <div>
        <h4 className="text-sm font-semibold text-ink">{name}</h4>
        <p className="text-xs text-ink-muted">
          {[text(hotel.city), text(hotel.starRating)].filter(Boolean).join(" · ")}
        </p>
      </div>
      <dl className="grid grid-cols-1 gap-3 @xl:grid-cols-2">
        <Fact label="Room" value={hotel.roomType} />
        <Fact label="Max occupancy" value={hotel.maxOccupancy} />
        <Fact label="Child policy" value={hotel.childPolicy} />
        <Fact label="Address" value={hotel.address} />
        <Fact label="Breakfast" value={breakfast} />
        <Fact label="Connecting rooms" value={hotel.connectingRooms == null ? "" : hotel.connectingRooms ? "Yes" : "No"} />
        <Fact label="Extra bed" value={hotel.extraBed == null ? "" : hotel.extraBed ? "Yes" : "No"} />
      </dl>
      {hasText(hotel.googleMapsLink) && (
        <a
          href={hotel.googleMapsLink}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-brand hover:underline"
        >
          Open map
        </a>
      )}
      {hotel.notesVisibility === "client" ? (
        hasText(hotel.internalNotes) ? (
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">
              Hotel Internal Notes (shown to clients)
            </p>
            <div className="mt-1">
              <RichCopy value={hotel.internalNotes} />
            </div>
          </div>
        ) : null
      ) : (
        <InternalNote label="Hotel Internal Notes (internal only)" value={hotel.internalNotes} />
      )}
    </article>
  );
}

interface GalleryImage {
  url: string;
  alt: string;
  caption?: string;
}

/** Every photo stored on the package: media, highlights, banners, and day shots. */
function packageImages(pkg: PackageRecord): GalleryImage[] {
  const media = pkg.media_frontend;
  const title = text(pkg.package_title) || text(pkg.package_basics?.packageTitle) || "Package";
  const images: GalleryImage[] = [];
  const add = (url?: string | null, alt?: string, caption?: string) => {
    const src = text(url);
    if (!src || images.some((image) => image.url === src)) return;
    images.push({ url: src, alt: text(alt) || title, caption: text(caption) || undefined });
  };

  add(media?.desktopHeroImage, `${title} hero`);
  add(media?.packageCardImage, `${title} card`);
  add(media?.mobileHeroImage, `${title} mobile hero`);
  add(pkg.image_url ?? undefined, title);
  for (const highlight of media?.packageHighlights ?? []) {
    add(highlight.url, highlight.altText, highlight.description);
  }
  for (const asset of media?.highlightImages ?? []) add(asset.url, asset.altText);
  for (const asset of media?.marketingBanners ?? []) add(asset.url, asset.altText);
  for (const asset of media?.promotionalAssets ?? []) add(asset.url, asset.altText, asset.description);
  for (const asset of media?.highlightGraphics ?? []) add(asset.url, asset.altText);
  for (const day of pkg.itinerary?.days ?? []) {
    const shown = presentItineraryDay(day);
    add(shown.imageUrl, shown.imageAlt || `Day ${shown.dayNumber}`);
  }
  return images;
}

function TourHero({ pkg, images }: { pkg: PackageRecord; images: GalleryImage[] }) {
  const basics = pkg.package_basics;
  const title = text(pkg.package_title) || text(basics?.packageTitle) || "Untitled package";
  const hero = images[0];
  const chips = [durationLabel(basics), routeLabel(basics), formatTourTypes(basics?.tourType)].filter(
    (chip): chip is string => Boolean(chip)
  );

  return (
    <section className="relative overflow-hidden rounded-2xl border border-line bg-navy">
      {hero ? (
        // Package photos are uploaded URLs, including files next/image cannot optimize.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={hero.url}
          alt={hero.alt}
          className="h-56 w-full object-cover @2xl:h-72 @5xl:h-80"
        />
      ) : (
        <div className="h-40 w-full bg-gradient-to-br from-navy via-navy to-brand/70" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/5" />
      <div className="absolute inset-x-0 bottom-0 space-y-2 p-5 @2xl:p-6">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.25em] text-white/70">
          Tour package
        </p>
        <h2 className="text-xl font-bold leading-tight text-white @2xl:text-2xl @5xl:text-3xl">
          {title}
        </h2>
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {chips.map((chip) => (
              <span
                key={chip}
                className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur"
              >
                {chip}
              </span>
            ))}
          </div>
        )}
        {text(pkg.supplier_name) && (
          <p className="text-[11px] font-medium text-white/70">Supplier: {text(pkg.supplier_name)}</p>
        )}
      </div>
    </section>
  );
}

function PackageGallery({ images }: { images: GalleryImage[] }) {
  if (images.length < 2) return null;

  return (
    <section className="rounded-2xl border border-line bg-surface p-4 @2xl:p-5">
      <div className="mb-3">
        <h3 className="text-sm font-bold text-ink">Photo gallery</h3>
        <p className="text-xs text-ink-muted">
          {images.length} photos from the package media, highlights, and itinerary.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-4">
        {images.map((image, index) => (
          <a
            key={`${image.url}-${index}`}
            href={image.url}
            target="_blank"
            rel="noreferrer"
            title={image.caption || image.alt}
            className="group relative block overflow-hidden rounded-lg border border-line bg-surface-muted"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.url}
              alt={image.alt}
              loading="lazy"
              className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            {image.caption && (
              <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-2 py-1 text-[10.5px] font-medium text-white">
                {image.caption}
              </span>
            )}
          </a>
        ))}
      </div>
    </section>
  );
}

function TripHighlights({ pkg }: { pkg: PackageRecord }) {
  const highlights = (pkg.media_frontend?.packageHighlights ?? [])
    .map((item) => ({ ...item, url: text(item.url) }))
    .filter((item) => Boolean(item.url) || hasText(item.description));

  if (!highlights.length) return null;

  return (
    <section className="rounded-2xl border border-line bg-surface p-4 @2xl:p-5">
      <h3 className="text-sm font-bold text-ink">Trip highlights</h3>
      <div className="mt-3 grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-4">
        {highlights.map((item, index) => (
          <article
            key={item.id || index}
            className="overflow-hidden rounded-xl border border-line bg-surface-muted"
          >
            {item.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.url}
                alt={text(item.altText) || `Highlight ${index + 1}`}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
              />
            ) : null}
            <div className="space-y-1 p-3">
              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">
                Highlight {index + 1}
              </p>
              <RichCopy value={item.description} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export type PreviewDevice = "desktop" | "tablet" | "mobile";

const PREVIEW_TABS: { key: PreviewDevice; label: string; icon: string; width: string }[] = [
  { key: "desktop", label: "Desktop", icon: "Monitor", width: "w-full" },
  { key: "tablet", label: "Tablet", icon: "Tablet", width: "w-[768px]" },
  { key: "mobile", label: "Mobile", icon: "Smartphone", width: "w-[390px]" },
];

/**
 * Device preview tabs for the consultant tour page. The frame is a CSS container,
 * so the tour layout switches between desktop, tablet, and mobile breakpoints.
 */
export function DevicePreviewFrame({ children }: { children: ReactNode }) {
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const active = PREVIEW_TABS.find((tab) => tab.key === device) ?? PREVIEW_TABS[0];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2 print:hidden">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Preview as</p>
        <div
          role="tablist"
          aria-label="Preview device"
          className="inline-flex rounded-lg border border-line bg-surface-muted p-0.5"
        >
          {PREVIEW_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={device === tab.key}
              onClick={() => setDevice(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                device === tab.key
                  ? "bg-surface text-ink shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Icon name={tab.icon} size={13} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-center rounded-xl border border-dashed border-line bg-surface-muted/50 p-2 sm:p-3">
        <div className={`@container mx-auto ${active.width} max-w-full`}>{children}</div>
      </div>
    </div>
  );
}

function importantInfo(inclusions?: InclusionsData | null, basics?: PackageBasicsValues | null): string {
  return inclusionImportantInfo(inclusions, basics?.importantInfo);
}

function InclusionsBrief({
  inclusions,
  basics,
}: {
  inclusions: InclusionsData;
  basics?: PackageBasicsValues | null;
}) {
  const flags = [
    inclusions.flightsIncluded || basics?.domesticFlightsIncluded ? "Flights included" : "",
    inclusions.trainIncluded || basics?.trainIncluded ? "Train included" : "",
    inclusions.transfersIncluded || basics?.transfersIncluded ? "Transfers included" : "",
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      {flags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {flags.map((flag) => (
            <Chip key={flag}>{flag}</Chip>
          ))}
        </div>
      )}
      {hasText(importantInfo(inclusions, basics)) && (
        <div className="rounded-lg border border-line bg-surface-muted p-3">
          <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">Important Notes</p>
          <div className="mt-1">
            <RichCopy value={importantInfo(inclusions, basics)} />
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-3">
        <BulletColumn title="Included" items={inclusions.included} />
        <BulletColumn title="Excluded" items={inclusions.excluded} />
        <BulletColumn title="Optional add-ons" items={inclusions.optionalAddons} />
      </div>
      {inclusions.consultantMustExplain && (
        <p className="text-xs font-medium text-amber-800">Consultant must explain these conditions before booking.</p>
      )}
    </div>
  );
}

function BookingBrief({ policy }: { policy: BookingPolicyData }) {
  const rows = (policy.cancellationRows ?? []).filter(
    (row) => hasText(row.from) || hasText(row.to) || hasText(row.clientCharge)
  );

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
        <Fact label="Payment" value={policy.paymentMode} />
        <Fact label="Deposit" value={policy.depositAmount} />
        <Fact label="Balance due" value={policy.balanceDue} />
        <Fact label="Confirmation" value={policy.confirmationRule} />
      </dl>
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[360px] text-sm">
            <thead>
              <tr className="text-left text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">
                <th className="py-2 pr-3 font-semibold">From</th>
                <th className="py-2 pr-3 font-semibold">To</th>
                <th className="py-2 font-semibold">Client charge</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-line">
                  <td className="py-2 pr-3">{text(row.from) || "—"}</td>
                  <td className="py-2 pr-3">{text(row.to) || "—"}</td>
                  <td className="py-2 font-medium text-ink">{text(row.clientCharge) || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
        <Note label="Amendments" value={policy.amendmentPolicy} />
        <Note label="Exception approval" value={policy.exceptionApproval} />
        <Note label="Refundable" value={policy.refundableComponents} />
        <Note label="Non-refundable" value={policy.nonRefundableComponents} />
      </div>
    </div>
  );
}

function ConsultantBriefNotes({ notes }: { notes: ConsultantViewData }) {
  const groups = CONSULTANT_GROUPS.map((group) => ({
    ...group,
    filled: group.fields.filter(([key]) => hasText(notes[key])),
  })).filter((group) => group.filled.length > 0);

  if (!groups.length) return null;

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div key={group.title} className="rounded-xl border border-line p-4">
          <p className="text-sm font-semibold text-ink">{group.title}</p>
          <p className="mt-0.5 text-xs text-ink-muted">{group.hint}</p>
          <div className="mt-3 space-y-3">
            {group.filled.map(([key, label]) => (
              <Note key={key} label={label} value={notes[key]} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function sameCopy(left?: string | null, right?: string | null): boolean {
  const a = text(left);
  const b = text(right);
  return Boolean(a && b && a === b);
}

function buildSections(pkg: PackageRecord): BriefSection[] {
  const basics = pkg.package_basics;
  const sections: BriefSection[] = [];

  const overviewFacts = [
    basics?.packageMode,
    formatTourTypes(basics?.tourType),
    basics?.runsCustom || basics?.runs,
    basics?.isSeasonalPackage ? "Seasonal" : "",
  ].filter((item): item is string => Boolean(item && String(item).trim()));
  const themes = (basics?.packageThemes ?? []).map((item) => item.trim()).filter(Boolean);
  const categories = (basics?.categories ?? []).map((item) => item.trim()).filter(Boolean);
  const story = text(basics?.packageOverview) || text(basics?.shortIntro);
  const extraIntro = sameCopy(basics?.shortIntro, story) ? "" : text(basics?.shortIntro);
  const websiteNotes = sameCopy(basics?.frontendNotes, story) ? "" : basics?.frontendNotes;
  const hasOverviewCopy =
    Boolean(story) || Boolean(extraIntro) || hasText(websiteNotes) || hasText(pkg.media_frontend?.whyChooseThisPackage);
  if (hasOverviewCopy || overviewFacts.length || themes.length || categories.length) {
    sections.push({
      id: "tc-overview",
      label: "Glance",
      title: "At a glance",
      hint: "One story to repeat. Route and duration sit in the title.",
      body: (
        <div className="space-y-4">
          {(overviewFacts.length > 0 || themes.length > 0 || categories.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {overviewFacts.map((item) => (
                <Chip key={item}>{item}</Chip>
              ))}
              {themes.map((item) => (
                <Chip key={`theme-${item}`}>{item}</Chip>
              ))}
              {categories.map((item) => (
                <Chip key={`cat-${item}`}>{item}</Chip>
              ))}
            </div>
          )}
          {story && <RichCopy value={story} />}
          <Note label="Also say" value={extraIntro} />
          <Note label="Why choose this" value={pkg.media_frontend?.whyChooseThisPackage} />
          <Note label="Website notes" value={websiteNotes} />
        </div>
      ),
    });
  }

  const hasPricing = Boolean(pricingHasContent(pkg.pricing) && pkg.pricing);
  const policy = pkg.booking_policy;
  const nonRefundableComponents =
    policy?.nonRefundableComponents?.trim() || pkg.inclusions?.nonRefundable?.trim() || "";
  const policyForBrief: BookingPolicyData | null = policy
    ? { ...policy, nonRefundableComponents: nonRefundableComponents || undefined }
    : nonRefundableComponents
      ? { nonRefundableComponents }
      : null;
  const policyReady = Boolean(
    policyForBrief &&
      (hasText(policyForBrief.paymentMode) ||
        hasText(policyForBrief.depositAmount) ||
        hasText(policyForBrief.balanceDue) ||
        hasText(policyForBrief.confirmationRule) ||
        hasText(policyForBrief.amendmentPolicy) ||
        (policyForBrief.cancellationRows?.length ?? 0) > 0 ||
        hasText(policyForBrief.refundableComponents) ||
        hasText(policyForBrief.nonRefundableComponents))
  );
  if (hasPricing || policyReady) {
    sections.push({
      id: "tc-pricing",
      label: "Price",
      title: "Price and booking",
      hint: "Selling price is the client figure. Net, margin, and payment rules stay with it.",
      body: (
        <div className="space-y-6">
          {hasPricing && pkg.pricing && <PricingBrief pricing={pkg.pricing} />}
          {policyReady && policyForBrief && (
            <div className="space-y-3 border-t border-line pt-4">
              <p className="text-sm font-semibold text-ink">How the booking works</p>
              <BookingBrief policy={policyForBrief} />
            </div>
          )}
        </div>
      ),
    });
  }

  const days = (pkg.itinerary?.days ?? []).filter((day) => dayHasUserContent(day));
  const hotelSection = normalizeHotels(pkg.hotels);
  const hotels = hotelSection.entries.filter(
    (hotel) => hasText(hotel.hotelName) || hasText(hotel.city) || hasText(hotel.roomType)
  );
  if (days.length || hotels.length) {
    sections.push({
      id: "tc-itinerary",
      label: "Trip",
      title: "The trip",
      hint: "Days first, then the hotels. Amber notes are for the consultant only.",
      body: (
        <div className="space-y-6">
          {days.length > 0 && (
            <div className="space-y-3">
              {days.map((day) => (
                <DayCard key={`${day.dayNumber}-${day.title ?? ""}`} day={day} />
              ))}
            </div>
          )}
          {hotels.length > 0 && (
            <div className="space-y-4">
              <p className="text-sm font-semibold text-ink">Where they stay</p>
              {(["3star", "4star", "5star"] as const).map((category) => {
                const list = hotels.filter((hotel) => inferStarCategory(hotel) === category);
                if (!list.length) return null;
                return (
                  <div key={category} className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      {hotelOptionLabel(category)}
                    </p>
                    {list.map((hotel, index) => (
                      <HotelCard key={`${category}-${hotel.hotelName ?? "hotel"}-${index}`} hotel={hotel} />
                    ))}
                  </div>
                );
              })}
              {hotels
                .filter((hotel) => !inferStarCategory(hotel))
                .map((hotel, index) => (
                  <HotelCard key={`ungrouped-${hotel.hotelName ?? "hotel"}-${index}`} hotel={hotel} />
                ))}
              {hasText(hotelSection.disclaimer) && (
                <div
                  className="prose prose-sm max-w-none text-xs leading-relaxed text-ink-muted"
                  dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(hotelSection.disclaimer) }}
                />
              )}
            </div>
          )}
        </div>
      ),
    });
  }

  const inclusions = pkg.inclusions;
  const inclusionReady = Boolean(
    inclusions &&
      ((inclusions.included?.some((item) => item.trim()) ?? false) ||
        (inclusions.excluded?.some((item) => item.trim()) ?? false) ||
        (inclusions.optionalAddons?.some((item) => item.trim()) ?? false) ||
        hasText(inclusions.localFees) ||
        hasText(inclusions.nonRefundable) ||
        hasText(importantInfo(inclusions, basics)) ||
        inclusions.flightsIncluded ||
        inclusions.trainIncluded ||
        inclusions.transfersIncluded ||
        basics?.domesticFlightsIncluded ||
        basics?.trainIncluded ||
        basics?.transfersIncluded)
  );
  const faqs = (pkg.frontend_faqs ?? []).filter((item) => hasText(item.question) || hasText(item.answer));
  const hasPlaybook = Boolean(
    pkg.consultant_view && CONSULTANT_GROUPS.some((group) => group.fields.some(([key]) => hasText(pkg.consultant_view?.[key])))
  );
  const share = text(pkg.sales_ads_assets?.consultantShareMessage);
  const whatsapp = text(pkg.sales_ads_assets?.whatsappLink || pkg.media_frontend?.whatsappLink);
  if (inclusionReady || faqs.length || hasPlaybook || share || whatsapp) {
    sections.push({
      id: "tc-call",
      label: "On the call",
      title: "On the call",
      hint: "What is included, what clients ask, and what you can send. Amber playbook notes stay internal.",
      body: (
        <div className="space-y-6">
          {inclusionReady && inclusions && <InclusionsBrief inclusions={inclusions} basics={basics} />}
          {faqs.length > 0 && (
            <div className="space-y-3 border-t border-line pt-4">
              <p className="text-sm font-semibold text-ink">Questions clients ask</p>
              {faqs.map((item, index) => (
                <div key={item.id || index}>
                  <p className="text-sm font-semibold text-ink">{text(item.question) || "Question"}</p>
                  <div className="mt-1">
                    <RichCopy value={item.answer} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {hasPlaybook && pkg.consultant_view && (
            <div className="space-y-3 border-t border-line pt-4">
              <p className="text-sm font-semibold text-ink">How to sell it</p>
              <ConsultantBriefNotes notes={pkg.consultant_view} />
            </div>
          )}
          {(share || whatsapp) && (
            <div className="space-y-3 border-t border-line pt-4">
              <p className="text-sm font-semibold text-ink">Message you can send</p>
              <RichCopy value={share} />
              {whatsapp && (
                <a href={whatsapp} target="_blank" rel="noreferrer" className="text-sm font-medium text-brand hover:underline break-all">
                  {whatsapp}
                </a>
              )}
            </div>
          )}
        </div>
      ),
    });
  }

  const supplier = pkg.supplier_source;
  const emails = (supplier?.supplierEmails ?? []).map((email) => email.trim()).filter(Boolean);
  const files = supplier?.quotationFiles ?? [];
  if (supplier && (hasText(supplier.supplierName) || emails.length || files.length || hasText(supplier.internalSupplierNotes))) {
    sections.push({
      id: "tc-supplier",
      label: "Supplier",
      title: "Supplier",
      hint: "Internal. Do not forward supplier cost notes to the client.",
      body: (
        <div className="space-y-4">
          <dl className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
            <Fact label="Supplier" value={supplier.supplierName} />
            <Fact label="Their package name" value={supplier.supplierPackageName} />
            <Fact label="Country" value={supplier.supplierCountry} />
            <Fact label="Contact" value={supplier.contactPerson} />
            <Fact label="WhatsApp" value={supplier.supplierWhatsapp} />
            <Fact label="Email" value={emails.join(", ")} />
          </dl>
          {files.length > 0 && (
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">Supplier brochure</p>
              <ul className="mt-2 space-y-1">
                {files.map((file) => (
                  <li key={file.id || file.url}>
                    <a href={file.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-brand hover:underline">
                      {file.filename || "Open file"}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <InternalNote label="Internal Supplier Notes" value={supplier.internalSupplierNotes} />
        </div>
      ),
    });
  }

  return sections;
}

function briefGaps(pkg: PackageRecord, sections: BriefSection[]): string[] {
  const present = new Set(sections.map((section) => section.id));
  const gaps = [
    ["tc-overview", "At a glance"],
    ["tc-pricing", "Price and booking"],
    ["tc-itinerary", "The trip"],
  ].filter(([id]) => !present.has(id)).map(([, label]) => label);

  const inclusions = pkg.inclusions;
  const basics = pkg.package_basics;
  const hasInclusions = Boolean(
    inclusions &&
      ((inclusions.included?.some((item) => item.trim()) ?? false) ||
        (inclusions.excluded?.some((item) => item.trim()) ?? false) ||
        inclusions.flightsIncluded ||
        inclusions.trainIncluded ||
        inclusions.transfersIncluded ||
        basics?.domesticFlightsIncluded ||
        basics?.trainIncluded ||
        basics?.transfersIncluded)
  );
  const hasPlaybook = Boolean(
    pkg.consultant_view && CONSULTANT_GROUPS.some((group) => group.fields.some(([key]) => hasText(pkg.consultant_view?.[key])))
  );
  if (!hasInclusions) gaps.push("Inclusions");
  if (!hasPlaybook) gaps.push("How to sell");
  return gaps;
}

function isImageFile(filename?: string, mimetype?: string): boolean {
  if (mimetype?.startsWith("image/")) return true;
  return /\.(png|jpe?g|gif|webp)$/i.test(filename ?? "");
}

function isPdfFile(filename?: string, mimetype?: string): boolean {
  if (mimetype === "application/pdf") return true;
  return /\.pdf$/i.test(filename ?? "");
}

function CrmCard({
  title,
  hint,
  children,
  defaultOpen = true,
}: {
  title: string;
  hint: string;
  children: ReactNode;
  /** Pricing stays collapsed by default; the rest start open. */
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="consultant-crm overflow-hidden rounded-xl border border-line bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(prev => !prev)}
        className={`flex w-full items-center justify-between gap-3 bg-surface-muted px-4 py-3 text-left ${open ? "border-b border-line" : ""}`}
      >
        <span className="min-w-0">
          <span className="block text-sm font-bold text-ink">{title}</span>
          <span className="mt-0.5 block text-xs text-ink-muted">{hint}</span>
        </span>
        <Icon
          name={open ? "ChevronDown" : "ChevronRight"}
          size={16}
          className="shrink-0 text-ink-subtle"
        />
      </button>
      {open && <div className="p-4">{children}</div>}
    </section>
  );
}

function EmptyCrm({ children }: { children: ReactNode }) {
  return <p className="text-sm text-ink-muted">{children}</p>;
}

export function ConsultantCrmPanels({ pkg }: { pkg: PackageRecord | null }) {
  const supplier = pkg?.supplier_source;
  const files = supplier?.quotationFiles ?? [];
  const packageName = text(supplier?.supplierPackageName);
  const notes = text(supplier?.internalSupplierNotes);
  const pricing = pkg?.pricing;
  const hasPricing = Boolean(pricing && pricingHasContent(pricing));

  const basics = pkg?.package_basics;
  const days = (pkg?.itinerary?.days ?? []).filter((day) => dayHasUserContent(day));
  const hotelSection = normalizeHotels(pkg?.hotels);
  const hotels = hotelSection.entries.filter(
    (hotel) => hasText(hotel.hotelName) || hasText(hotel.city) || hasText(hotel.roomType)
  );
  const inclusions = pkg?.inclusions;
  const inclusionReady = Boolean(
    inclusions &&
      ((inclusions.included?.some((item) => item.trim()) ?? false) ||
        (inclusions.excluded?.some((item) => item.trim()) ?? false) ||
        (inclusions.optionalAddons?.some((item) => item.trim()) ?? false) ||
        hasText(inclusions.localFees) ||
        hasText(inclusions.nonRefundable) ||
        hasText(importantInfo(inclusions, basics)) ||
        inclusions.flightsIncluded ||
        inclusions.trainIncluded ||
        inclusions.transfersIncluded ||
        basics?.domesticFlightsIncluded ||
        basics?.trainIncluded ||
        basics?.transfersIncluded)
  );
  const policy = pkg?.booking_policy;
  const nonRefundableComponents =
    policy?.nonRefundableComponents?.trim() || inclusions?.nonRefundable?.trim() || "";
  const policyForBrief: BookingPolicyData | null = policy
    ? { ...policy, nonRefundableComponents: nonRefundableComponents || undefined }
    : nonRefundableComponents
      ? { nonRefundableComponents }
      : null;
  const policyReady = Boolean(
    policyForBrief &&
      (hasText(policyForBrief.paymentMode) ||
        hasText(policyForBrief.depositAmount) ||
        hasText(policyForBrief.balanceDue) ||
        hasText(policyForBrief.confirmationRule) ||
        hasText(policyForBrief.amendmentPolicy) ||
        (policyForBrief.cancellationRows?.length ?? 0) > 0 ||
        hasText(policyForBrief.refundableComponents) ||
        hasText(policyForBrief.nonRefundableComponents))
  );
  const packageFacts = [
    ["Package", text(basics?.packageTitle)],
    ["Duration", durationLabel(basics)],
    ["Route", routeLabel(basics)],
    ["Tour type", formatTourTypes(basics?.tourType)],
  ].filter(([, value]) => Boolean(value));
  const hasPackageDetails =
    packageFacts.length > 0 || days.length > 0 || hotels.length > 0 || inclusionReady || policyReady;
  const images = pkg ? packageImages(pkg) : [];

  return (
    <div className="space-y-4">
      {pkg && (
        <div className="consultant-crm space-y-4">
          <TourHero pkg={pkg} images={images} />
          <PackageGallery images={images} />
          <TripHighlights pkg={pkg} />
        </div>
      )}
      <CrmCard
        title="Supplier brochure"
        hint="The original package or brochure shared by the supplier. View only."
      >
        {packageName && (
          <p className="mb-3 text-sm text-ink">
            <span className="font-semibold">Original package: </span>
            {packageName}
          </p>
        )}
        {files.length > 0 ? (
          <ul className="space-y-3">
            {files.map((file) => (
              <li key={file.id || file.url} className="rounded-lg border border-line p-3">
                <a
                  href={file.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-brand hover:underline"
                >
                  {file.filename || "View original brochure"}
                </a>
                {isPdfFile(file.filename, file.mimetype) && (
                  <iframe
                    title={file.filename || "Supplier brochure"}
                    src={file.url}
                    className="mt-3 h-96 w-full rounded-lg border border-line bg-surface"
                  />
                )}
                {isImageFile(file.filename, file.mimetype) && (
                  // Supplier files are uploaded documents, not app-hosted image assets.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={file.url}
                    alt={file.filename || "Supplier brochure"}
                    loading="lazy"
                    className="mt-3 aspect-[4/3] w-full rounded-lg border border-line object-cover bg-surface-muted"
                  />
                )}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyCrm>No supplier brochure or original package file has been uploaded yet.</EmptyCrm>
        )}
      </CrmCard>

      <CrmCard
        title="Internal Supplier Notes"
        hint="Private supplier details for consultants. Not shown on the client website. View only."
      >
        {notes ? (
          <InternalNote label="Internal Supplier Notes" value={notes} />
        ) : (
          <EmptyCrm>No Internal Supplier Notes have been saved yet.</EmptyCrm>
        )}
      </CrmCard>

      <CrmCard
        title="Pricing"
        hint="Package pricing and applicable rates. View only."
      >
        {hasPricing && pricing ? (
          <PricingBrief pricing={pricing} />
        ) : (
          <EmptyCrm>No package pricing has been saved yet.</EmptyCrm>
        )}
      </CrmCard>

      <CrmCard
        title="Package details"
        hint="Itinerary, hotels, inclusions, exclusions, Important Notes, and booking policies. View only."
      >
        {hasPackageDetails ? (
          <div className="space-y-6">
            {packageFacts.length > 0 && (
              <dl className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
                {packageFacts.map(([label, value]) => (
                  <Fact key={label} label={label} value={value} />
                ))}
              </dl>
            )}
            {days.length > 0 && (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-ink">Itinerary</p>
                {days.map((day) => (
                  <DayCard key={`${day.dayNumber}-${day.title ?? ""}`} day={day} />
                ))}
              </div>
            )}
            {hotels.length > 0 && (
              <div className="space-y-4">
                <p className="text-sm font-semibold text-ink">Hotels</p>
                {(["3star", "4star", "5star"] as const).map((category) => {
                  const list = hotels.filter((hotel) => inferStarCategory(hotel) === category);
                  if (!list.length) return null;
                  return (
                    <div key={category} className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                        {hotelOptionLabel(category)}
                      </p>
                      {list.map((hotel, index) => (
                        <HotelCard key={`${category}-${hotel.hotelName ?? "hotel"}-${index}`} hotel={hotel} />
                      ))}
                    </div>
                  );
                })}
                {hotels
                  .filter((hotel) => !inferStarCategory(hotel))
                  .map((hotel, index) => (
                    <HotelCard key={`ungrouped-${hotel.hotelName ?? "hotel"}-${index}`} hotel={hotel} />
                  ))}
                {hasText(hotelSection.disclaimer) && (
                  <div
                    className="prose prose-sm max-w-none text-xs leading-relaxed text-ink-muted"
                    dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(hotelSection.disclaimer) }}
                  />
                )}
              </div>
            )}
            {inclusionReady && inclusions && (
              <div className="space-y-3 border-t border-line pt-4">
                <p className="text-sm font-semibold text-ink">Inclusions, exclusions, and Important Notes</p>
                <InclusionsBrief inclusions={inclusions} basics={basics} />
              </div>
            )}
            {policyReady && policyForBrief && (
              <div className="space-y-3 border-t border-line pt-4">
                <p className="text-sm font-semibold text-ink">Booking policies</p>
                <BookingBrief policy={policyForBrief} />
              </div>
            )}
          </div>
        ) : (
          <EmptyCrm>
            Itinerary, hotels, inclusions, exclusions, Important Notes, and booking policies will appear here once they are saved.
          </EmptyCrm>
        )}
      </CrmCard>
    </div>
  );
}

export function consultantBriefHeadline(pkg: PackageRecord): string {
  return [durationLabel(pkg.package_basics), routeLabel(pkg.package_basics)].filter(Boolean).join(" · ");
}

/** Reading order of a client-facing tour page: story, trip, call notes, price, supplier. */
const SECTION_ORDER = ["tc-overview", "tc-itinerary", "tc-call", "tc-pricing", "tc-supplier"];

export default function PackageConsultantBrief({ pkg }: { pkg: PackageRecord }) {
  const allSections = buildSections(pkg);
  const sections = [...allSections].sort(
    (a, b) => SECTION_ORDER.indexOf(a.id) - SECTION_ORDER.indexOf(b.id)
  );
  const missing = briefGaps(pkg, allSections);
  const images = packageImages(pkg);

  if (!sections.length && images.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-ink-muted">
        Nothing has been saved on this package yet.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <TourHero pkg={pkg} images={images} />
      <PackageGallery images={images} />
      <TripHighlights pkg={pkg} />

      {missing.length > 0 && (
        <p className="rounded-lg border border-amber-100 bg-warning-soft px-3 py-2 text-xs text-amber-900">
          Still missing for consultants: {missing.join(", ")}
        </p>
      )}

      {sections.length > 0 && (
        <nav className="sticky top-0 z-10 -mx-1 flex gap-2 overflow-x-auto bg-surface/95 px-1 py-2 backdrop-blur-sm">
          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => scrollCollapsibleIntoView(section.id)}
              className="shrink-0 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink hover:border-brand/50 hover:text-brand"
            >
              {section.label}
            </button>
          ))}
        </nav>
      )}

      {sections.map((section) => (
        <section
          key={section.id}
          id={section.id}
          className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-surface"
        >
          <div className="border-b border-line bg-surface-muted px-4 py-3">
            <h3 className="text-sm font-bold text-ink">{section.title}</h3>
            {section.hint && <p className="mt-0.5 text-xs text-ink-muted">{section.hint}</p>}
          </div>
          <div className="p-4 @2xl:p-5">{section.body}</div>
        </section>
      ))}
    </div>
  );
}
