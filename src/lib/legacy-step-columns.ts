/**
 * Writes every Package Builder step field into its own dedicated column on the
 * legacy `tbl_packages` table (see `scripts/migrate-legacy-package-step-columns.sql`).
 *
 * The website can then filter / sort / JOIN on individual fields instead of
 * parsing the builder JSON. Lists are stored newline or comma separated so they
 * stay searchable with `LIKE`, and repeating step data goes into one row per
 * item (`tbl_package_hotels`, `tbl_package_room_types`, `tbl_package_faqs`).
 *
 * Every write is best effort: failures are logged and never block a save.
 */
import type { ResultSetHeader } from "mysql2";

import { query, type QueryParam } from "./db";
import type {
  BookingPolicyData,
  ConsultantViewData,
  FaqItem,
  HotelEntry,
  HotelsSection,
  InclusionsData,
  ItineraryData,
  MediaFrontendData,
  PricingData,
  ReviewPublishData,
  SalesAdsAssetsData,
  SeoData,
  SupplierQuoteToolData,
} from "./package-types";
import type { PackageBasicsValues, SupplierFormValues } from "./validation";

const LEGACY_DB = process.env.LEGACY_DB_NAME ?? process.env.DB_NAME ?? "fayyaz_new";
const TBL_PACKAGES = `${LEGACY_DB}.tbl_packages`;
const TBL_PACKAGE_HOTELS = `${LEGACY_DB}.tbl_package_hotels`;
const TBL_PACKAGE_ROOM_TYPES = `${LEGACY_DB}.tbl_package_room_types`;
const TBL_PACKAGE_FAQS = `${LEGACY_DB}.tbl_package_faqs`;

export interface PackageSections {
  supplier?: SupplierFormValues | null;
  basics?: PackageBasicsValues | null;
  media?: MediaFrontendData | null;
  pricing?: PricingData | null;
  itinerary?: ItineraryData | null;
  hotels?: HotelsSection | HotelEntry[] | null;
  inclusions?: InclusionsData | null;
  bookingPolicy?: BookingPolicyData | null;
  consultantView?: ConsultantViewData | null;
  quoteTool?: SupplierQuoteToolData | null;
  faqs?: FaqItem[] | null;
  salesAds?: SalesAdsAssetsData | null;
  seo?: SeoData | null;
  reviewPublish?: ReviewPublishData | null;
}

type ColumnValue = string | number;

const text = (value: unknown): string =>
  value === null || value === undefined ? "" : String(value).trim();

/** One item per line — stays readable in the database and `LIKE`-searchable. */
const lines = (value: unknown): string => {
  if (Array.isArray(value)) return value.map(text).filter(Boolean).join("\n");
  return text(value);
};

/** Comma separated list for short values (types, themes, tags). */
const csv = (value: unknown): string => {
  if (Array.isArray(value)) return value.map(text).filter(Boolean).join(", ");
  return text(value);
};

const flag = (value: unknown): number => (value === true || value === 1 || value === "1" ? 1 : 0);

const whole = (value: unknown): number => {
  const parsed = Number.parseInt(text(value).replace(/[^0-9-]/g, ""), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};

const hotelsSection = (value: HotelsSection | HotelEntry[] | null | undefined): HotelsSection => {
  if (!value) return { entries: [] };
  if (Array.isArray(value)) return { entries: value };
  return { entries: value.entries ?? [], roomTypes: value.roomTypes, disclaimer: value.disclaimer };
};

const assetUrls = (assets: { url?: string }[] | undefined): string =>
  lines((assets ?? []).map((asset) => text(asset.url)).filter(Boolean));

/**
 * Every step field mapped to its dedicated `tbl_packages` column.
 * Empty values are skipped so a partial save never blanks a live column.
 */
export function buildStepColumns(sections: PackageSections): { column: string; value: ColumnValue }[] {
  const rows: { column: string; value: ColumnValue }[] = [];
  const push = (column: string, value: ColumnValue) => {
    if (typeof value === "number") {
      rows.push({ column, value });
      return;
    }
    const trimmed = value.trim();
    if (trimmed) rows.push({ column, value: trimmed });
  };

  // Step 1 — Supplier source
  const supplier = sections.supplier;
  if (supplier) {
    push("supplier_id", text(supplier.supplierId));
    push("supplier_name", text(supplier.supplierName));
    push("supplier_package_name", text(supplier.supplierPackageName));
    push("supplier_country", text(supplier.supplierCountry));
    push("supplier_contact_person", text(supplier.contactPerson));
    push("supplier_emails", lines(supplier.supplierEmails));
    push("supplier_whatsapp", text(supplier.supplierWhatsapp));
    push(
      "supplier_quotation_files",
      lines((supplier.quotationFiles ?? []).map((file) => text(file.url)).filter(Boolean))
    );
    push("supplier_internal_notes", text(supplier.internalSupplierNotes));
  }

  // Step 2 — Package basics (title / slug / overview stay in p_name / p_slug / p_content)
  const basics = sections.basics;
  if (basics) {
    push("basics_short_intro", text(basics.shortIntro));
    push("basics_package_mode", text(basics.packageMode));
    push("basics_tour_type", csv(basics.tourType));
    push("basics_runs", text(basics.runs));
    push("basics_runs_custom", text(basics.runsCustom));
    push("basics_countries_covered", text(basics.countriesCovered));
    push("basics_cities_regions", text(basics.citiesOrRegions));
    push("basics_starting_point", text(basics.startingPoint));
    push("basics_ending_point", text(basics.endingPoint));
    push("basics_days", whole(basics.days));
    push("basics_nights", whole(basics.nights));
    push("basics_categories", csv(basics.categories));
    push("basics_category_ids", csv(basics.categoryIds));
    push("basics_themes", csv(basics.packageThemes));
    push("basics_landing_pages", lines(basics.landingPages));
    push("basics_is_seasonal", flag(basics.isSeasonalPackage));
    push("basics_flights_included", flag(basics.domesticFlightsIncluded));
    push("basics_train_included", flag(basics.trainIncluded));
    push("basics_transfers_included", flag(basics.transfersIncluded));
    push("basics_frontend_notes", text(basics.frontendNotes));
  }

  // Step 3 — Media & frontend
  const media = sections.media;
  if (media) {
    push("media_desktop_hero", text(media.desktopHeroImage));
    push("media_mobile_hero", text(media.mobileHeroImage));
    push("media_card_image", text(media.packageCardImage));
    push("media_video_link", text(media.videoLink));
    push("media_price_display_type", text(media.priceDisplayType));
    push("media_primary_cta", text(media.primaryCta));
    push("media_secondary_cta", text(media.secondaryCta));
    push("media_whatsapp_number", text(media.whatsappNumber));
    push("media_whatsapp_link", text(media.whatsappLink));
    push("media_why_choose", text(media.whyChooseThisPackage));
    push("media_frontend_summary", text(media.frontEndSummary));
    push("media_client_facing_notes", text(media.clientFacingNotes));
    push("media_banner_urls", assetUrls(media.marketingBanners));
    push("media_promotional_urls", assetUrls(media.promotionalAssets));
    push("media_highlight_graphic_urls", assetUrls(media.highlightGraphics));
    push("media_highlight_count", media.packageHighlights?.length ?? 0);
  }

  // Step 4 — Pricing (season rows live in tbl_price / tbl_package_rate_periods)
  const pricing = sections.pricing;
  if (pricing) {
    push("pricing_type", text(pricing.pricingType));
    push("pricing_display_currency", text(pricing.displayCurrency));
    push("pricing_calculation", text(pricing.pricingCalculation));
    push("pricing_exchange_rate_type", text(pricing.exchangeRateType));
    push("pricing_exchange_rate", text(pricing.exchangeRate));
    push("pricing_rate_locked_until", text(pricing.rateLockedUntil));
    push("pricing_markup_type", text(pricing.markupType));
    push("pricing_markup_value", text(pricing.markupValue));
    push("pricing_min_margin_alert", text(pricing.minimumMarginAlert));
    push("pricing_show_slashed_rate", flag(pricing.showSlashedRate));
    push("pricing_original_label", text(pricing.originalPriceLabel));
    push("pricing_discounted_label", text(pricing.discountedPriceLabel));
    push("pricing_promotion_start", text(pricing.promotionStart));
    push("pricing_promotion_end", text(pricing.promotionEnd));
    push("pricing_promo_note", text(pricing.promoDisplayNote));
    push("pricing_hotel_category", text(pricing.hotelCategory));
    push("pricing_default_room_basis", text(pricing.defaultRoomBasis));
    push("pricing_hotel_notes", text(pricing.hotelPricingNotes));
    push("pricing_child_rules", text(pricing.childPricingRules));
  }

  // Step 5 — Itinerary (day rows live in tbl_itinerary)
  const days = sections.itinerary?.days ?? [];
  if (days.length) {
    push("itinerary_days_count", days.length);
    push(
      "itinerary_day_titles",
      lines(
        days.map((day, index) => {
          const number = Number(day.dayNumber) || index + 1;
          const title = text(day.title);
          return title ? `Day ${number} - ${title}` : `Day ${number}`;
        })
      )
    );
  }

  // Step 6 — Hotels (rows live in tbl_package_hotels / tbl_package_room_types)
  const hotels = hotelsSection(sections.hotels);
  if (hotels.entries.length) {
    push("hotel_names", csv(hotels.entries.map((entry) => text(entry.hotelName)).filter(Boolean)));
  }
  push("hotel_disclaimer", text(hotels.disclaimer));

  // Step 7 — Inclusions / exclusions / add-ons
  const inclusions = sections.inclusions;
  if (inclusions) {
    push("inclusion_included", lines(inclusions.included));
    push("inclusion_excluded", lines(inclusions.excluded));
    push("inclusion_addons", lines(inclusions.optionalAddons));
    push("inclusion_important_info", text(inclusions.importantInfo));
    push("inclusion_consultant_must_explain", flag(inclusions.consultantMustExplain));
    push("inclusion_local_fees", text(inclusions.localFees));
    push("inclusion_non_refundable", text(inclusions.nonRefundable));
    push("inclusion_flights", flag(inclusions.flightsIncluded));
    push("inclusion_train", flag(inclusions.trainIncluded));
    push("inclusion_transfers", flag(inclusions.transfersIncluded));
  }

  // Step 8 — Booking policy
  const policy = sections.bookingPolicy;
  if (policy) {
    push("policy_payment_mode", text(policy.paymentMode));
    push("policy_deposit_amount", text(policy.depositAmount));
    push("policy_balance_due", text(policy.balanceDue));
    push("policy_confirmation_rule", text(policy.confirmationRule));
    push(
      "policy_cancellation_rules",
      lines(
        (policy.cancellationRows ?? []).map((row) => {
          const window = [text(row.from), text(row.to)].filter(Boolean).join(" - ");
          const charge = text(row.clientCharge);
          return window ? `${window}: ${charge}` : charge;
        })
      )
    );
    push("policy_amendment", text(policy.amendmentPolicy));
    push("policy_exception_approval", text(policy.exceptionApproval));
    push("policy_refundable_components", text(policy.refundableComponents));
    push("policy_non_refundable_components", text(policy.nonRefundableComponents));
  }

  // Step 9 — Consultant view
  const consultant = sections.consultantView;
  if (consultant) {
    push("consultant_internal_summary", text(consultant.internalSummary));
    push("consultant_how_to_sell", text(consultant.howToSell));
    push("consultant_best_client_profile", text(consultant.bestClientProfile));
    push("consultant_common_objections", text(consultant.commonObjections));
    push("consultant_suggested_response", text(consultant.suggestedResponse));
    push("consultant_upsell_ideas", text(consultant.upsellIdeas));
    push("consultant_do_not_promise", text(consultant.doNotPromise));
    push("consultant_known_risks", text(consultant.knownRisks));
    push("consultant_visa_reminders", text(consultant.visaPassportReminders));
    push("consultant_halal_positioning", text(consultant.halalDietaryPositioning));
    push("consultant_suitability_notes", text(consultant.clientSuitabilityNotes));
    push("consultant_urgency_guidance", text(consultant.urgencyFollowUpGuidance));
  }

  // Step 10 — Supplier quote tool
  const quote = sections.quoteTool;
  if (quote) {
    push("quote_request_type", text(quote.quoteRequestType));
    push("quote_reference_code", text(quote.referenceCode));
    push("quote_supplier_to_send", text(quote.supplierToSendTo));
    push("quote_based_on_package", text(quote.basedOnPackage));
    push("quote_reply_deadline", text(quote.replyDeadline));
    push("quote_travel_dates", text(quote.clientTravelDates));
    push("quote_adults", text(quote.adults));
    push("quote_children", text(quote.children));
    push("quote_children_ages", text(quote.childrenAges));
    push("quote_hotel_preference", text(quote.hotelPreference));
    push("quote_rooming", text(quote.rooming));
    push("quote_meal_requirements", text(quote.mealRequirements));
    push("quote_requested_changes", text(quote.requestedChanges));
    push("quote_negotiation_note", text(quote.negotiationNote));
    push("quote_include_itinerary", flag(quote.includeDayByDayItinerary));
    push("quote_include_budget", flag(quote.includeClientBudget));
    push("quote_attach_package", flag(quote.attachPackage));
    push("quote_to_emails", lines(quote.toEmails));
    push("quote_additional_emails", lines(quote.additionalEmails));
    push("quote_email_subject", text(quote.emailSubject));
    push("quote_email_body", text(quote.emailBody));
    push("quote_email_signature", text(quote.emailSignature));
    push("quote_last_sent_at", text(quote.lastSentAt));
    push("quote_last_sent_by", text(quote.lastSentBy));
    push("quote_last_sent_to", lines(quote.lastSentTo));
  }

  // Step 11 — Frontend FAQs (rows live in tbl_package_faqs)
  const faqs = sections.faqs ?? [];
  if (faqs.length) push("faq_count", faqs.length);

  // Step 12 — Sales, ads & assets
  const sales = sections.salesAds;
  if (sales) {
    push("sales_google_headlines", text(sales.googleAdHeadlines));
    push("sales_social_captions", text(sales.socialAdCaptions));
    push("sales_consultant_share_message", text(sales.consultantShareMessage));
    push("sales_whatsapp_link", text(sales.whatsappLink));
    push("sales_card_title", text(sales.salesCardTitle));
    push("sales_card_price", text(sales.salesCardPrice));
    push("sales_card_cta", text(sales.salesCardCta));
    push("sales_card_image", text(sales.salesCardImage));
    push("sales_card_generated_at", text(sales.salesCardGeneratedAt));
  }

  // Step 13 — SEO (meta title / keywords / description stay in the legacy columns)
  const seo = sections.seo;
  if (seo) {
    push("seo_focus_keyword", text(seo.focusKeyword));
    push("seo_secondary_keywords", text(seo.secondaryKeywords));
    push("seo_long_tail_keywords", text(seo.longTailKeywords));
    push("seo_related_packages", text(seo.relatedPackages));
    push("seo_manual_related_packages", text(seo.manualRelatedPackages));
    push("seo_internal_links", text(seo.internalLinks));
    push("seo_index_status", text(seo.indexStatus));
    push("seo_reviewer", text(seo.seoReviewer));
    push("seo_status", text(seo.seoStatus));
  }

  // Step 14 — Review & publish
  const review = sections.reviewPublish;
  if (review) {
    push("review_product_reviewer", text(review.productReviewer));
    push("review_seo_reviewer", text(review.seoReviewer));
    push("review_ops_reviewer", text(review.opsReviewer));
    push("review_final_approver", text(review.finalApprover));
    push("review_notes", text(review.reviewNotes));
    push("review_submit_action", text(review.submitAction));
    // review_published_at is a DATETIME column, written separately below.
  }

  return rows;
}

/** `review_published_at` is a DATETIME column, so an unparsable value must be null. */
function publishedAtValue(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 19).replace("T", " ");
}

/** Step 6 — one row per hotel so the site can JOIN hotels to a package. */
async function writePackageHotels(legacyId: number, sections: PackageSections): Promise<void> {
  const entries = hotelsSection(sections.hotels).entries;
  if (!entries.length) return;

  await query<ResultSetHeader>(`DELETE FROM ${TBL_PACKAGE_HOTELS} WHERE package_id = ?`, [legacyId]);

  for (const [index, entry] of entries.entries()) {
    await query<ResultSetHeader>(
      `INSERT INTO ${TBL_PACKAGE_HOTELS} (
        package_id, sort_order, hotel_name, city, star_category, star_rating, room_type,
        room_type_id, child_policy, max_occupancy, address, google_maps_link, visibility,
        notes_visibility, internal_notes, breakfast_included, halal_breakfast,
        connecting_rooms, extra_bed
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        legacyId,
        index,
        text(entry.hotelName),
        text(entry.city),
        text(entry.starCategory),
        text(entry.starRating),
        text(entry.roomType),
        text(entry.roomTypeId),
        text(entry.childPolicy),
        text(entry.maxOccupancy),
        text(entry.address),
        text(entry.googleMapsLink),
        text(entry.visibility),
        text(entry.notesVisibility),
        text(entry.internalNotes),
        flag(entry.breakfastIncluded),
        flag(entry.halalBreakfast),
        flag(entry.connectingRooms),
        flag(entry.extraBed),
      ]
    );
  }
}

/** Step 6 — one row per package room type (occupancy shared by every hotel). */
async function writePackageRoomTypes(legacyId: number, sections: PackageSections): Promise<void> {
  const roomTypes = hotelsSection(sections.hotels).roomTypes ?? [];
  if (!roomTypes.length) return;

  await query<ResultSetHeader>(`DELETE FROM ${TBL_PACKAGE_ROOM_TYPES} WHERE package_id = ?`, [
    legacyId,
  ]);

  for (const [index, roomType] of roomTypes.entries()) {
    await query<ResultSetHeader>(
      `INSERT INTO ${TBL_PACKAGE_ROOM_TYPES} (package_id, sort_order, name, max_occupancy, description)
       VALUES (?, ?, ?, ?, ?)`,
      [
        legacyId,
        index,
        text(roomType.name),
        text(roomType.maxOccupancy),
        text(roomType.description),
      ]
    );
  }
}

/** Step 11 — one row per frontend FAQ. */
async function writePackageFaqs(legacyId: number, sections: PackageSections): Promise<void> {
  const faqs = sections.faqs ?? [];
  if (!faqs.length) return;

  await query<ResultSetHeader>(`DELETE FROM ${TBL_PACKAGE_FAQS} WHERE package_id = ?`, [legacyId]);

  for (const [index, faq] of faqs.entries()) {
    await query<ResultSetHeader>(
      `INSERT INTO ${TBL_PACKAGE_FAQS} (package_id, sort_order, question, answer, visibility)
       VALUES (?, ?, ?, ?, ?)`,
      [legacyId, index, text(faq.question), text(faq.answer), text(faq.visibility)]
    );
  }
}

/**
 * Mirror every step field into its dedicated `tbl_packages` column and the
 * repeating step data into its own table.
 */
export async function syncStepColumns(legacyId: number, sections: PackageSections): Promise<void> {
  if (!legacyId) return;

  const columns = buildStepColumns(sections);
  if (columns.length) {
    const fields = columns.map((entry) => `${entry.column} = ?`);
    const values: QueryParam[] = columns.map((entry) => entry.value);
    values.push(legacyId);
    await query<ResultSetHeader>(
      `UPDATE ${TBL_PACKAGES} SET ${fields.join(", ")} WHERE id = ?`,
      values
    );
  }

  const reviewPublishedAt = publishedAtValue(sections.reviewPublish?.publishedAt);
  if (reviewPublishedAt) {
    await query<ResultSetHeader>(`UPDATE ${TBL_PACKAGES} SET review_published_at = ? WHERE id = ?`, [
      reviewPublishedAt,
      legacyId,
    ]);
  }

  await writePackageHotels(legacyId, sections);
  await writePackageRoomTypes(legacyId, sections);
  await writePackageFaqs(legacyId, sections);
}


