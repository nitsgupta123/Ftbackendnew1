/**
 * Declarative column map for every Package Builder step.
 *
 * Each step field is stored in its own column — no JSON blobs anywhere. Scalar
 * fields live on the owner row (`add_package` / `package_templates`); repeating
 * data (hotels, itinerary days, pricing tiers, FAQs, …) gets one row per item in
 * a `package_section_*` table keyed by `owner_type` + `owner_id`.
 *
 * The migration (`scripts/migrate-package-section-columns.ts`) builds its DDL
 * from this file, so columns and code can never drift apart.
 */
import type { PackageSectionKey } from "./package-types";

export type FieldType =
  | "string"
  | "text"
  | "longtext"
  | "int"
  | "intText"
  | "bool"
  | "datetime"
  | "lines"
  | "csv"
  | "intCsv";

export type ColumnValue = string | number | null;

export interface FieldSpec {
  column: string;
  key: string;
  type: FieldType;
}

export interface CollectionSpec {
  table: string;
  /** Keys from the parent object to the array. Empty = the parent value is the array. */
  path: string[];
  /** Column holding this row's position inside its parent. */
  indexColumn: string;
  /** Column values written on every row (e.g. which media group a row belongs to). */
  constants?: Record<string, string>;
  fields: FieldSpec[];
  collections?: CollectionSpec[];
}

export interface SectionSpec {
  section: PackageSectionKey;
  scalars: FieldSpec[];
  collections?: CollectionSpec[];
}

export const OWNER_TYPE_PACKAGE = "package";
export const OWNER_TYPE_TEMPLATE = "template";
export type OwnerType = typeof OWNER_TYPE_PACKAGE | typeof OWNER_TYPE_TEMPLATE;

const f = (column: string, key: string, type: FieldType = "string"): FieldSpec => ({
  column,
  key,
  type,
});

export function sqlType(type: FieldType): string {
  switch (type) {
    case "string":
      // 191 keeps the row under MySQL's 65,535-byte limit with ~150 columns.
      return "VARCHAR(191) NULL";
    case "text":
      return "TEXT NULL";
    case "longtext":
      return "LONGTEXT NULL";
    case "int":
      return "INT NULL";
    case "intText":
      return "SMALLINT NULL";
    case "bool":
      return "TINYINT(1) NOT NULL DEFAULT 0";
    case "datetime":
      return "DATETIME NULL";
    default:
      return "TEXT NULL";
  }
}

const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?/;

/** MySQL DATETIME text, or null when the value cannot be parsed. */
export function toDateTime(value: unknown): string | null {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return null;
  if (DATE_TIME.test(raw)) return raw.replace("T", " ").slice(0, 19);
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 19).replace("T", " ");
}

function toDateTimeIso(value: unknown): string | undefined {
  if (value instanceof Date) return value.toISOString();
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return undefined;
  const normalized = raw.includes("T") ? raw : raw.replace(" ", "T");
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toISOString();
}

function stringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => (item == null ? "" : String(item))).filter((item) => item !== "");
  }
  if (typeof value === "string" && value.trim()) {
    return value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return [];
}

function numberList(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => Number(item))
    .filter((item) => Number.isFinite(item));
}

/** Encode a form value into a column value. Empty values become NULL. */
export function encodeField(type: FieldType, value: unknown): ColumnValue {
  switch (type) {
    case "bool":
      return value ? 1 : 0;
    case "int": {
      if (value === "" || value == null) return null;
      const num = Number(value);
      return Number.isFinite(num) ? Math.trunc(num) : null;
    }
    case "intText": {
      if (value === "" || value == null) return null;
      const num = Number(value);
      return Number.isFinite(num) ? Math.trunc(num) : null;
    }
    case "datetime":
      return toDateTime(value);
    case "lines": {
      const list = stringList(value);
      return list.length ? list.join("\n") : null;
    }
    case "csv": {
      const list = Array.isArray(value)
        ? value.map((item) => (item == null ? "" : String(item).trim())).filter(Boolean)
        : stringList(value);
      return list.length ? list.join(", ") : null;
    }
    case "intCsv": {
      const list = numberList(value);
      return list.length ? list.join(",") : null;
    }
    default: {
      if (value == null) return null;
      const text = typeof value === "string" ? value : String(value);
      return text.trim() === "" ? null : text;
    }
  }
}

/** Decode a column value back into the shape the forms expect. */
export function decodeField(type: FieldType, raw: unknown): unknown {
  const empty = raw === null || raw === undefined || raw === "";
  switch (type) {
    case "bool":
      return Number(raw) === 1;
    case "int":
      return empty ? undefined : Number(raw);
    case "intText":
      return empty ? "" : String(Number(raw));
    case "datetime":
      return empty ? undefined : toDateTimeIso(raw);
    case "lines":
      return empty ? [] : String(raw).split(/\r?\n/).filter(Boolean);
    case "csv":
      return empty
        ? []
        : String(raw)
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean);
    case "intCsv":
      return empty
        ? []
        : String(raw)
            .split(",")
            .map((item) => Number(item))
            .filter((item) => Number.isFinite(item));
    default:
      return empty ? "" : String(raw);
  }
}

const QUOTATION_FILES: CollectionSpec = {
  table: "package_section_quotation_files",
  path: ["quotationFiles"],
  indexColumn: "file_index",
  fields: [
    f("file_id", "id"),
    f("url", "url", "text"),
    f("filename", "filename", "text"),
    f("mimetype", "mimetype"),
    f("size_bytes", "size", "int"),
  ],
};

const MEDIA_ASSETS = (group: string, path: string): CollectionSpec => ({
  table: "package_section_media_assets",
  path: [path],
  indexColumn: "asset_index",
  constants: { asset_group: group },
  fields: [
    f("asset_id", "id"),
    f("url", "url", "text"),
    f("alt_text", "altText", "text"),
    f("description", "description", "text"),
    f("source_url", "sourceUrl", "text"),
    f("filename", "filename"),
  ],
});

const PRICING_TIERS: CollectionSpec = {
  table: "package_section_pricing_adult_tiers",
  path: ["pricing", "adultTiers"],
  indexColumn: "tier_index",
  fields: [
    f("tier_id", "id"),
    f("pax", "pax"),
    f("net_price", "netPrice"),
    f("margin", "margin"),
    f("retail_price", "retailPrice"),
  ],
};

const PRICING_CHILDREN: CollectionSpec = {
  table: "package_section_pricing_child_rows",
  path: ["pricing", "childRows"],
  indexColumn: "child_index",
  fields: [
    f("child_id", "id"),
    f("child_type", "type"),
    f("net_price", "netPrice"),
    f("margin", "margin"),
    f("retail_price", "retailPrice"),
  ],
};

const PRICING_PROMOTIONS: CollectionSpec = {
  table: "package_section_pricing_promotions",
  path: ["pricing", "promotions"],
  indexColumn: "promo_index",
  fields: [
    f("promotion_id", "id"),
    f("title", "title"),
    f("booking_from", "bookingFrom"),
    f("booking_to", "bookingTo"),
    f("travel_from", "travelFrom"),
    f("travel_to", "travelTo"),
    f("discount_type", "discountType"),
    f("value", "value"),
    f("active", "active", "bool"),
    f("valid_from", "validFrom"),
    f("valid_to", "validTo"),
  ],
};

const PRICING_BLACKOUTS: CollectionSpec = {
  table: "package_section_pricing_blackouts",
  path: ["blackouts"],
  indexColumn: "blackout_index",
  fields: [
    f("blackout_id", "id"),
    f("kind", "kind"),
    f("from_date", "fromDate"),
    f("to_date", "toDate"),
    f("reason", "reason", "text"),
  ],
};


const PRICING_CATEGORIES: CollectionSpec = {
  table: "package_section_pricing_categories",
  path: ["hotelCategories"],
  indexColumn: "category_index",
  fields: [f("category", "category")],
  collections: [
    {
      table: "package_section_pricing_booking_ranges",
      path: ["bookingRanges"],
      indexColumn: "range_index",
      fields: [
        f("range_id", "id"),
        f("name", "name"),
        f("from_date", "fromDate"),
        f("to_date", "toDate"),
      ],
      collections: [
        {
          table: "package_section_pricing_travel_periods",
          path: ["travelPeriods"],
          indexColumn: "period_index",
          fields: [f("period_id", "id"), f("from_date", "fromDate"), f("to_date", "toDate")],
        },
        PRICING_BLACKOUTS,
        PRICING_TIERS,
        PRICING_CHILDREN,
        PRICING_PROMOTIONS,
      ],
    },
    PRICING_BLACKOUTS,
    {
      table: "package_section_pricing_departure_months",
      path: ["departureMonths"],
      indexColumn: "month_index",
      fields: [
        f("month_id", "id"),
        f("month", "month"),
        f("season", "season"),
      ],
      collections: [
        {
          table: "package_section_pricing_departure_dates",
          path: ["dates"],
          indexColumn: "date_index",
          fields: [f("date_id", "id"), f("date", "date"), f("status", "status")],
          collections: [PRICING_TIERS, PRICING_CHILDREN, PRICING_PROMOTIONS],
        },
      ],
    },
  ],
};

const PRICING_PAX_ROWS: CollectionSpec = {
  table: "package_section_pricing_pax_rows",
  path: ["paxRows"],
  indexColumn: "row_index",
  fields: [
    f("row_id", "id"),
    f("tier", "tier"),
    f("adult_net", "adultNet"),
    f("adult_selling", "adultSelling"),
    f("child_with_bed_net", "childWithBedNet"),
  ],
};

const PRICING_BLACKOUT_ROWS: CollectionSpec = {
  table: "package_section_pricing_blackout_rows",
  path: ["blackoutDates"],
  indexColumn: "row_index",
  fields: [
    f("row_id", "id"),
    f("start_date", "startDate"),
    f("end_date", "endDate"),
    f("applies_to", "appliesTo"),
  ],
};

const ITINERARY_DAYS: CollectionSpec = {
  table: "package_section_itinerary_days",
  path: ["days"],
  indexColumn: "day_index",
  fields: [
    f("day_number", "dayNumber", "int"),
    f("title", "title"),
    f("description", "description", "longtext"),
    f("activities_included", "activitiesIncluded", "text"),
    f("highlights", "highlights", "text"),
    f("internal_notes", "internalNotes", "text"),
    f("mobility_warning", "mobilityWarning", "text"),
    f("supplier_notes", "supplierNotes", "text"),
    f("dietary_notes", "dietaryNotes", "text"),
    f("breakfast", "breakfast", "bool"),
    f("lunch", "lunch", "bool"),
    f("dinner", "dinner", "bool"),
    f("city", "city"),
    f("optional_activities", "optionalActivities", "text"),
    f("transport", "transport"),
    f("hotel_that_night", "hotelThatNight"),
    f("halal_food_note", "halalFoodNote", "text"),
    f("guide_included", "guideIncluded", "bool"),
    f("image_url", "imageUrl", "text"),
    f("image_alt", "imageAlt"),
  ],
};

const HOTEL_ENTRIES: CollectionSpec = {
  table: "package_section_hotels",
  path: ["entries"],
  indexColumn: "hotel_index",
  fields: [
    f("hotel_name", "hotelName"),
    f("city", "city"),
    f("star_category", "starCategory"),
    f("star_rating", "starRating"),
    f("room_type", "roomType"),
    f("room_type_id", "roomTypeId"),
    f("nights", "nights"),
    f("child_policy", "childPolicy", "text"),
    f("max_occupancy", "maxOccupancy"),
    f("address", "address", "text"),
    f("google_maps_link", "googleMapsLink", "text"),
    f("visibility", "visibility"),
    f("notes_visibility", "notesVisibility"),
    f("internal_notes", "internalNotes", "text"),
    f("breakfast_included", "breakfastIncluded", "bool"),
    f("halal_breakfast", "halalBreakfast", "bool"),
    f("connecting_rooms", "connectingRooms", "bool"),
    f("extra_bed", "extraBed", "bool"),
  ],
};

const HOTEL_ROOM_TYPES: CollectionSpec = {
  table: "package_section_room_types",
  path: ["roomTypes"],
  indexColumn: "room_index",
  fields: [
    f("room_type_id", "id"),
    f("name", "name"),
    f("max_occupancy", "maxOccupancy"),
    f("description", "description", "text"),
  ],
};

const CANCELLATION_ROWS: CollectionSpec = {
  table: "package_section_cancellation_rows",
  path: ["cancellationRows"],
  indexColumn: "row_index",
  fields: [
    f("row_id", "id"),
    f("from_day", "from"),
    f("to_day", "to"),
    f("client_charge", "clientCharge"),
  ],
};

const FAQ_ITEMS: CollectionSpec = {
  table: "package_section_faqs",
  path: [],
  indexColumn: "faq_index",
  fields: [
    f("faq_id", "id"),
    f("question", "question", "text"),
    f("answer", "answer", "longtext"),
    f("visibility", "visibility"),
  ],
};

const SUPPLIER_SOURCE_SPEC: SectionSpec = {
  section: "supplier_source",
  scalars: [
    f("supplier_id", "supplierId"),
    f("supplier_name", "supplierName"),
    f("supplier_package_name", "supplierPackageName"),
    f("supplier_country", "supplierCountry"),
    f("supplier_contact_person", "contactPerson"),
    f("supplier_emails", "supplierEmails", "lines"),
    f("supplier_whatsapp", "supplierWhatsapp"),
    f("supplier_internal_notes", "internalSupplierNotes", "text"),
  ],
  collections: [QUOTATION_FILES],
};

const PACKAGE_BASICS_SPEC: SectionSpec = {
  section: "package_basics",
  scalars: [
    f("basics_package_title", "packageTitle"),
    f("basics_slug", "slug"),
    f("basics_short_intro", "shortIntro", "text"),
    f("basics_overview", "packageOverview", "longtext"),
    f("basics_package_mode", "packageMode"),
    f("basics_tour_type", "tourType", "csv"),
    f("basics_runs", "runs"),
    f("basics_runs_custom", "runsCustom"),
    f("basics_countries_covered", "countriesCovered"),
    f("basics_cities_regions", "citiesOrRegions"),
    f("basics_starting_point", "startingPoint"),
    f("basics_ending_point", "endingPoint"),
    f("basics_days", "days", "intText"),
    f("basics_nights", "nights", "intText"),
    f("basics_categories", "categories", "csv"),
    f("basics_category_ids", "categoryIds", "intCsv"),
    f("basics_themes", "packageThemes", "csv"),
    f("basics_landing_pages", "landingPages", "csv"),
    f("basics_flights_included", "domesticFlightsIncluded", "bool"),
    f("basics_train_included", "trainIncluded", "bool"),
    f("basics_transfers_included", "transfersIncluded", "bool"),
    f("basics_is_seasonal", "isSeasonalPackage", "bool"),
    f("basics_important_info", "importantInfo", "longtext"),
    f("basics_frontend_notes", "frontendNotes", "longtext"),
  ],
};

const MEDIA_FRONTEND_SPEC: SectionSpec = {
  section: "media_frontend",
  scalars: [
    f("media_desktop_hero", "desktopHeroImage", "text"),
    f("media_mobile_hero", "mobileHeroImage", "text"),
    f("media_card_image", "packageCardImage", "text"),
    f("media_video_link", "videoLink", "text"),
    f("media_price_display_type", "priceDisplayType"),
    f("media_primary_cta", "primaryCta"),
    f("media_secondary_cta", "secondaryCta"),
    f("media_whatsapp_number", "whatsappNumber"),
    f("media_whatsapp_link", "whatsappLink", "text"),
    f("media_why_choose", "whyChooseThisPackage", "longtext"),
    f("media_frontend_summary", "frontEndSummary", "text"),
    f("media_client_facing_notes", "clientFacingNotes", "text"),
  ],
  collections: [
    MEDIA_ASSETS("highlight", "packageHighlights"),
    MEDIA_ASSETS("highlight_image", "highlightImages"),
    MEDIA_ASSETS("banner", "marketingBanners"),
    MEDIA_ASSETS("promo", "promotionalAssets"),
    MEDIA_ASSETS("highlight_graphic", "highlightGraphics"),
  ],
};

const PRICING_SPEC: SectionSpec = {
  section: "pricing",
  scalars: [
    f("pricing_type", "pricingType"),
    f("pricing_supplier_currency", "supplierCurrency"),
    f("pricing_display_currency", "displayCurrency"),
    f("pricing_calculation", "pricingCalculation"),
    f("pricing_exchange_rate_type", "exchangeRateType"),
    f("pricing_exchange_rate", "exchangeRate"),
    f("pricing_rate_locked_until", "rateLockedUntil"),
    f("pricing_markup_type", "markupType"),
    f("pricing_markup_value", "markupValue"),
    f("pricing_min_margin_alert", "minimumMarginAlert"),
    f("pricing_show_slashed_rate", "showSlashedRate", "bool"),
    f("pricing_original_label", "originalPriceLabel"),
    f("pricing_discounted_label", "discountedPriceLabel"),
    f("pricing_promotion_start", "promotionStart"),
    f("pricing_promotion_end", "promotionEnd"),
    f("pricing_promo_note", "promoDisplayNote", "text"),
    f("pricing_hotel_category", "hotelCategory"),
    f("pricing_default_room_basis", "defaultRoomBasis"),
    f("pricing_hotel_notes", "hotelPricingNotes", "text"),
    f("pricing_child_rules", "childPricingRules", "text"),
  ],
  collections: [PRICING_CATEGORIES, PRICING_PAX_ROWS, PRICING_BLACKOUT_ROWS],
};

const ITINERARY_SPEC: SectionSpec = {
  section: "itinerary",
  scalars: [],
  collections: [ITINERARY_DAYS],
};

const HOTELS_SPEC: SectionSpec = {
  section: "hotels",
  scalars: [f("hotel_disclaimer", "disclaimer", "text")],
  collections: [HOTEL_ENTRIES, HOTEL_ROOM_TYPES],
};

const INCLUSIONS_SPEC: SectionSpec = {
  section: "inclusions",
  scalars: [
    f("inclusion_included", "included", "lines"),
    f("inclusion_excluded", "excluded", "lines"),
    f("inclusion_addons", "optionalAddons", "lines"),
    f("inclusion_local_fees", "localFees", "text"),
    f("inclusion_non_refundable", "nonRefundable", "text"),
    f("inclusion_important_info", "importantInfo", "longtext"),
    f("inclusion_consultant_must_explain", "consultantMustExplain", "bool"),
    f("inclusion_flights", "flightsIncluded", "bool"),
    f("inclusion_train", "trainIncluded", "bool"),
    f("inclusion_transfers", "transfersIncluded", "bool"),
  ],
};

const BOOKING_POLICY_SPEC: SectionSpec = {
  section: "booking_policy",
  scalars: [
    f("policy_payment_mode", "paymentMode"),
    f("policy_deposit_amount", "depositAmount"),
    f("policy_balance_due", "balanceDue"),
    f("policy_confirmation_rule", "confirmationRule", "text"),
    f("policy_amendment", "amendmentPolicy", "text"),
    f("policy_exception_approval", "exceptionApproval", "text"),
    f("policy_refundable_components", "refundableComponents", "text"),
    f("policy_non_refundable_components", "nonRefundableComponents", "text"),
  ],
  collections: [CANCELLATION_ROWS],
};

const CONSULTANT_VIEW_SPEC: SectionSpec = {
  section: "consultant_view",
  scalars: [
    f("consultant_internal_summary", "internalSummary", "text"),
    f("consultant_how_to_sell", "howToSell", "text"),
    f("consultant_best_client_profile", "bestClientProfile", "text"),
    f("consultant_common_objections", "commonObjections", "text"),
    f("consultant_suggested_response", "suggestedResponse", "text"),
    f("consultant_upsell_ideas", "upsellIdeas", "text"),
    f("consultant_do_not_promise", "doNotPromise", "text"),
    f("consultant_known_risks", "knownRisks", "text"),
    f("consultant_visa_reminders", "visaPassportReminders", "text"),
    f("consultant_halal_positioning", "halalDietaryPositioning", "text"),
    f("consultant_suitability_notes", "clientSuitabilityNotes", "text"),
    f("consultant_urgency_guidance", "urgencyFollowUpGuidance", "text"),
  ],
};

const SUPPLIER_QUOTE_TOOL_SPEC: SectionSpec = {
  section: "supplier_quote_tool",
  scalars: [
    f("quote_request_type", "quoteRequestType"),
    f("quote_reference_code", "referenceCode"),
    f("quote_supplier_to_send", "supplierToSendTo"),
    f("quote_based_on_package", "basedOnPackage"),
    f("quote_reply_deadline", "replyDeadline"),
    f("quote_travel_dates", "clientTravelDates"),
    f("quote_adults", "adults", "intText"),
    f("quote_children", "children", "intText"),
    f("quote_children_ages", "childrenAges"),
    f("quote_hotel_preference", "hotelPreference"),
    f("quote_rooming", "rooming"),
    f("quote_meal_requirements", "mealRequirements", "text"),
    f("quote_requested_changes", "requestedChanges", "text"),
    f("quote_negotiation_note", "negotiationNote", "text"),
    f("quote_include_itinerary", "includeDayByDayItinerary", "bool"),
    f("quote_include_budget", "includeClientBudget", "bool"),
    f("quote_attach_package", "attachPackage", "bool"),
    f("quote_to_emails", "toEmails", "lines"),
    f("quote_additional_emails", "additionalEmails", "lines"),
    f("quote_email_subject", "emailSubject"),
    f("quote_email_body", "emailBody", "longtext"),
    f("quote_email_signature", "emailSignature", "text"),
    f("quote_last_sent_at", "lastSentAt", "datetime"),
    f("quote_last_sent_by", "lastSentBy"),
    f("quote_last_sent_to", "lastSentTo", "lines"),
  ],
};

const FRONTEND_FAQS_SPEC: SectionSpec = {
  section: "frontend_faqs",
  scalars: [],
  collections: [FAQ_ITEMS],
};

const SALES_ADS_ASSETS_SPEC: SectionSpec = {
  section: "sales_ads_assets",
  scalars: [
    f("sales_google_headlines", "googleAdHeadlines", "lines"),
    f("sales_social_captions", "socialAdCaptions", "lines"),
    f("sales_share_message", "consultantShareMessage", "text"),
    f("sales_whatsapp_link", "whatsappLink", "text"),
    f("sales_card_title", "salesCardTitle"),
    f("sales_card_price", "salesCardPrice"),
    f("sales_card_cta", "salesCardCta"),
    f("sales_card_image", "salesCardImage", "text"),
    f("sales_card_generated_at", "salesCardGeneratedAt", "datetime"),
  ],
};

const SEO_SPEC: SectionSpec = {
  section: "seo",
  scalars: [
    f("seo_meta_title", "metaTitle"),
    f("seo_meta_description", "metaDescription", "text"),
    f("seo_focus_keyword", "focusKeyword"),
    f("seo_secondary_keywords", "secondaryKeywords", "text"),
    f("seo_long_tail_keywords", "longTailKeywords", "text"),
    f("seo_related_packages", "relatedPackages", "text"),
    f("seo_manual_related_packages", "manualRelatedPackages", "text"),
    f("seo_internal_links", "internalLinks", "text"),
    f("seo_index_status", "indexStatus"),
    f("seo_reviewer", "seoReviewer"),
    f("seo_status", "seoStatus"),
  ],
};

const REVIEW_PUBLISH_SPEC: SectionSpec = {
  section: "review_publish",
  scalars: [
    f("review_product_reviewer", "productReviewer"),
    f("review_seo_reviewer", "seoReviewer"),
    f("review_ops_reviewer", "opsReviewer"),
    f("review_final_approver", "finalApprover"),
    f("review_notes", "reviewNotes", "text"),
    f("review_published_at", "publishedAt", "datetime"),
    f("review_submit_action", "submitAction"),
  ],
};

export const PACKAGE_SECTION_SPECS: Record<PackageSectionKey, SectionSpec> = {
  supplier_source: SUPPLIER_SOURCE_SPEC,
  package_basics: PACKAGE_BASICS_SPEC,
  media_frontend: MEDIA_FRONTEND_SPEC,
  pricing: PRICING_SPEC,
  itinerary: ITINERARY_SPEC,
  hotels: HOTELS_SPEC,
  inclusions: INCLUSIONS_SPEC,
  booking_policy: BOOKING_POLICY_SPEC,
  consultant_view: CONSULTANT_VIEW_SPEC,
  supplier_quote_tool: SUPPLIER_QUOTE_TOOL_SPEC,
  frontend_faqs: FRONTEND_FAQS_SPEC,
  sales_ads_assets: SALES_ADS_ASSETS_SPEC,
  seo: SEO_SPEC,
  review_publish: REVIEW_PUBLISH_SPEC,
};

export const PACKAGE_SECTION_SPEC_LIST: SectionSpec[] = Object.values(PACKAGE_SECTION_SPECS);

/** `package_templates.included_steps` — one row per step number. */
export const TEMPLATE_INCLUDED_STEPS: CollectionSpec = {
  table: "package_section_included_steps",
  path: [],
  indexColumn: "step_index",
  fields: [f("step", "step", "int")],
};

/** Tables holding builder rows; owner_type separates packages from templates. */
export const OWNER_TABLES = ["add_package", "package_templates"] as const;
export type OwnerTable = (typeof OWNER_TABLES)[number];

export interface TableSpec {
  table: string;
  /** Index columns in ancestor order, used to rebuild the nesting on read. */
  indexColumns: string[];
  /** Non-index, non-owner columns. */
  columns: FieldSpec[];
  constants: Record<string, string>;
}

function collectTables(): TableSpec[] {
  const byTable = new Map<string, TableSpec>();

  const walk = (spec: CollectionSpec, ancestors: string[]): void => {
    let entry = byTable.get(spec.table);
    if (!entry) {
      entry = { table: spec.table, indexColumns: [], columns: [], constants: {} };
      byTable.set(spec.table, entry);
    }
    for (const column of ancestors) {
      if (!entry.indexColumns.includes(column)) entry.indexColumns.push(column);
    }
    if (!entry.indexColumns.includes(spec.indexColumn)) {
      entry.indexColumns.push(spec.indexColumn);
    }
    for (const field of spec.fields) {
      if (!entry.columns.some((existing) => existing.column === field.column)) {
        entry.columns.push(field);
      }
    }
    Object.assign(entry.constants, spec.constants ?? {});

    for (const child of spec.collections ?? []) {
      walk(child, [...ancestors, spec.indexColumn]);
    }
  };

  for (const section of PACKAGE_SECTION_SPEC_LIST) {
    for (const collection of section.collections ?? []) {
      walk(collection, []);
    }
  }
  walk(TEMPLATE_INCLUDED_STEPS, []);

  return Array.from(byTable.values());
}

export const SECTION_TABLES: TableSpec[] = collectTables();

export const CHILD_TABLES: string[] = SECTION_TABLES.map((table) => table.table);

/** Scalar columns of a step, in declaration order. */
export function scalarColumns(section: PackageSectionKey): string[] {
  return PACKAGE_SECTION_SPECS[section].scalars.map((field) => field.column);
}

/** Every scalar column across all steps — the columns stored on the owner row. */
export const ALL_SCALAR_COLUMNS: string[] = PACKAGE_SECTION_SPEC_LIST.flatMap((section) =>
  section.scalars.map((field) => field.column)
);

export const ALL_SCALAR_FIELDS: FieldSpec[] = PACKAGE_SECTION_SPEC_LIST.flatMap(
  (section) => section.scalars
);






