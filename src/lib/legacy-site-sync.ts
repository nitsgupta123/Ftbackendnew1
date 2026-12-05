/**
 * Projects the Package Builder JSON modules into the legacy website tables so a
 * package saved in this admin renders on the public site without being retyped.
 *
 * Contract taken from the live site (`internal_api/v1/handlers/package_by_slug.php`,
 * `internal_api/v1/db_helpers.php`, `components/fz_rate_periods.php`):
 *
 *  - `tbl_packages`                one dedicated column per step field
 *                                  (`scripts/migrate-legacy-package-step-columns.sql`,
 *                                  written by `legacy-step-columns.ts`)
 *  - `tbl_package_hotels` / `tbl_package_room_types` / `tbl_package_faqs`
 *                                  one row per hotel, room type, FAQ
 *  - `tbl_packages.booking_range`  "01 Jan 2026, 31 Dec 2026"  (d M Y, start, end)
 *  - `tbl_packages.disable_date`   comma separated single dates (d M Y)
 *  - `tbl_packages.day_night`      "5D/4N"
 *  - `tbl_itinerary`               itinerary_title starts with "Day N"
 *  - `tbl_price.hotel_type`        3 / 4 / 5 (rendered as "3-star")
 *  - `tbl_package_rate_periods`    extra seasons, keyed by package slug
 *  - `tbl_promotions`              active promotions as `payload` JSON rows
 *                                  (`components/price_offer_helper.php`)
 *
 * Every write is best effort: failures are logged and never block a save.
 */
import type { ResultSetHeader, RowDataPacket } from "mysql2";

import { query, type QueryParam } from "./db";
import { syncStepColumns, type PackageSections } from "./legacy-step-columns";
import { hydrateSections, loadChildRows } from "./package-section-store";
import { OWNER_TYPE_PACKAGE } from "./package-section-spec";
import {
  HOTEL_TYPE,
  blackoutDates,
  buildPromotionWrite,
  htmlToLines,
  isoDate,
  legacyDate,
  listHtml,
  mealsText,
  priceValue,
  resolvePromotionSlugs,
  stripBullets,
  tierPrice,
  toNumber,
  type AdminPromotionRow,
  type LegacyPromotionWrite,
  type LegacyTierPrice,
} from "./legacy-site-format";
import type {
  ItineraryData,
  MediaFrontendData,
  PackageStatus,
  PricingData,
} from "./package-types";

const LEGACY_DB = process.env.LEGACY_DB_NAME ?? process.env.DB_NAME ?? "fayyaz_new";
const TBL_PACKAGES = `${LEGACY_DB}.tbl_packages`;
const TBL_ITINERARY = `${LEGACY_DB}.tbl_itinerary`;
const TBL_HIGHLIGHTS = `${LEGACY_DB}.tbl_tourhighlights`;
const TBL_PRICE = `${LEGACY_DB}.tbl_price`;
const TBL_RATE_PERIODS = `${LEGACY_DB}.tbl_package_rate_periods`;
const TBL_PROMOTIONS = `${LEGACY_DB}.tbl_promotions`;
const ADD_PACKAGE_TABLE = `${process.env.DB_NAME ?? "fayyaz_new"}.add_package`;
const PROMOTIONS_TABLE = "promotions";
const PROMOTION_PACKAGES_TABLE = "promotion_packages";

interface BasicsProjection {
  packageTitle?: string;
  slug?: string;
  shortIntro?: string;
  packageOverview?: string;
  days?: string;
  nights?: string;
}

async function writeTblPackage(
  legacyId: number,
  basics: BasicsProjection | null,
  media: MediaFrontendData | null,
  pricing: PricingData | null,
  itinerary: ItineraryData | null,
  inclusions: { included?: string[]; excluded?: string[]; importantInfo?: string } | null,
  status: PackageStatus | undefined
): Promise<string> {
  const fields: string[] = [];
  const values: QueryParam[] = [];

  const set = (column: string, value: string) => {
    fields.push(`${column} = ?`);
    values.push(value);
  };

  if (basics?.packageTitle) set("p_name", basics.packageTitle);
  if (basics?.slug) set("p_slug", basics.slug);

  const days = toNumber(basics?.days);
  const nights = toNumber(basics?.nights);
  if (days > 0) set("day_night", `${days}D/${nights > 0 ? nights : Math.max(days - 1, 0)}N`);

  const overview = (basics?.packageOverview ?? "").trim();
  if (overview) set("p_content", overview);

  const included = listHtml(inclusions?.included);
  const importantInfo = htmlToLines(inclusions?.importantInfo);
  const includedHtml = [included, importantInfo ? `<p>${importantInfo.replace(/\n/g, "<br>")}</p>` : ""]
    .filter(Boolean)
    .join("");
  if (includedHtml) set("inclusions", includedHtml);

  const excluded = listHtml(inclusions?.excluded);
  if (excluded) set("exclusions", excluded);

  const dayCount = itinerary?.days?.length ?? 0;
  if (dayCount && !days) set("day_night", `${dayCount}D/${Math.max(dayCount - 1, 0)}N`);

  const featureImg = (media?.packageCardImage ?? media?.desktopHeroImage ?? "").trim();
  if (featureImg) set("feature_img", featureImg);
  const destiImg = (media?.desktopHeroImage ?? media?.packageCardImage ?? "").trim();
  if (destiImg) set("desti_image", destiImg);
  const video = (media?.videoLink ?? "").trim();
  if (video) set("highlights_video", video);

  const categories = pricing?.hotelCategories ?? [];
  const starts: string[] = [];
  const ends: string[] = [];
  const blocked: string[] = [];
  for (const category of categories) {
    for (const range of category.bookingRanges ?? []) {
      const from = isoDate(range.fromDate);
      const to = isoDate(range.toDate);
      if (from) starts.push(from);
      if (to) ends.push(to);
    }
    blocked.push(...blackoutDates(category.blackouts));
    for (const range of category.bookingRanges ?? []) blocked.push(...blackoutDates(range.blackouts));
  }
  starts.sort();
  ends.sort();
  if (starts.length && ends.length) {
    set("booking_range", `${legacyDate(starts[0])}, ${legacyDate(ends[ends.length - 1])}`);
  }
  const uniqueBlocked = Array.from(new Set(blocked));
  if (uniqueBlocked.length) set("disable_date", uniqueBlocked.join(", "));

  if (status === "published") {
    set("is_publish", "1");
    set("status", "1");
  }

  if (!fields.length) return "";

  fields.push("edit_date = ?");
  values.push(new Date());
  values.push(legacyId);

  await query<ResultSetHeader>(
    `UPDATE ${TBL_PACKAGES} SET ${fields.join(", ")} WHERE id = ?`,
    values
  );

  return (basics?.slug ?? "").trim();
}

async function writeItinerary(legacyId: number, itinerary: ItineraryData | null): Promise<void> {
  const days = itinerary?.days ?? [];
  if (!days.length) return;

  await query<ResultSetHeader>(`DELETE FROM ${TBL_ITINERARY} WHERE package_id = ?`, [legacyId]);

  for (const [index, day] of days.entries()) {
    const dayNumber = Number(day.dayNumber) || index + 1;
    const title = (day.title ?? "").trim();
    await query<ResultSetHeader>(
      `INSERT INTO ${TBL_ITINERARY} (package_id, itinerary_title, itinerary_lmg, itinerary_content, itinerary_highlights, itinerary_meals)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        legacyId,
        title ? `Day ${dayNumber} - ${htmlToLines(title)}` : `Day ${dayNumber}`,
        (day.imageUrl ?? "").trim(),
        htmlToLines(day.description),
        stripBullets(day.highlights),
        mealsText(day),
      ]
    );
  }
}

async function writeHighlights(legacyId: number, media: MediaFrontendData | null): Promise<void> {
  const highlights = media?.packageHighlights ?? [];
  if (!highlights.length) return;

  await query<ResultSetHeader>(`DELETE FROM ${TBL_HIGHLIGHTS} WHERE package_id = ?`, [legacyId]);

  for (const highlight of highlights) {
    const image = (highlight.url ?? "").trim();
    if (!image) continue;
    await query<ResultSetHeader>(
      `INSERT INTO ${TBL_HIGHLIGHTS} (package_id, tour_image, tour_content) VALUES (?, ?, ?)`,
      [legacyId, image, htmlToLines(highlight.description ?? highlight.altText)]
    );
  }
}

interface LegacyColumn {
  Field: string;
  Null: string;
  Default: string | null;
  Extra: string;
}

/**
 * Insert guard: the live site only ever reads a subset of `tbl_price`, so we write
 * the columns we know about and skip the table when it has required columns we
 * cannot fill.
 */
async function canWritePrices(): Promise<boolean> {
  try {
    const columns = await query<(LegacyColumn & RowDataPacket)[]>(`SHOW COLUMNS FROM ${TBL_PRICE}`);
    const known = new Set([
      "package_id",
      "hotel_type",
      "price_t2",
      "price_t2_sale",
      "price_addon",
      "price_addon_sale",
      "price_children",
      "price_children_sale",
      "price_infants",
      "price_infants_sale",
    ]);
    return columns.every(
      (column) =>
        known.has(column.Field) ||
        column.Null === "YES" ||
        column.Default !== null ||
        column.Extra.includes("auto_increment")
    );
  } catch (error) {
    console.warn("[legacy-site-sync] tbl_price columns unavailable:", error);
    return false;
  }
}

async function writePrices(legacyId: number, pricing: PricingData | null): Promise<void> {
  const categories = pricing?.hotelCategories ?? [];
  if (!categories.length) return;
  if (!(await canWritePrices())) return;

  const rows: LegacyTierPrice[] = [];
  for (const category of categories) {
    const hotelType = HOTEL_TYPE[category.category] ?? 0;
    const base = category.bookingRanges?.[0];
    if (!hotelType || !base) continue;
    const price = tierPrice(base.pricing);
    if (price.perPerson <= 0) continue;
    rows.push({ hotelType, ...price });
  }

  // Never wipe live prices when the builder has no price rows to replace them.
  if (!rows.length) return;

  await query<ResultSetHeader>(`DELETE FROM ${TBL_PRICE} WHERE package_id = ?`, [legacyId]);

  for (const row of rows) {
    await query<ResultSetHeader>(
      `INSERT INTO ${TBL_PRICE} (
        package_id, hotel_type, price_t2, price_t2_sale, price_addon, price_addon_sale,
        price_children, price_children_sale, price_infants, price_infants_sale
      ) VALUES (?, ?, ?, '', '', '', ?, '', ?, '')`,
      [
        legacyId,
        row.hotelType,
        priceValue(row.perPerson),
        priceValue(row.child),
        priceValue(row.infant),
      ]
    );
  }
}


async function ensureRatePeriodsTable(): Promise<void> {
  await query<ResultSetHeader>(
    `CREATE TABLE IF NOT EXISTS ${TBL_RATE_PERIODS} (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      package_slug VARCHAR(190) NOT NULL,
      valid_from DATE NOT NULL,
      valid_to DATE NOT NULL,
      hotel_type TINYINT UNSIGNED NOT NULL DEFAULT 0,
      price_t2 DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      price_addon DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      price_children DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      price_infants DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      label VARCHAR(120) NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_slug_dates (package_slug, valid_from, valid_to)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
  );
}

/**
 * Seasons after the first one become supplier rate periods, which is how the live
 * site models "extra rates for a date range" (`components/fz_rate_periods.php`).
 */
async function writeRatePeriods(slug: string, pricing: PricingData | null): Promise<void> {
  if (!slug) return;
  const categories = pricing?.hotelCategories ?? [];
  const rows: (string | number)[][] = [];

  for (const category of categories) {
    const hotelType = HOTEL_TYPE[category.category] ?? 0;
    if (!hotelType) continue;
    for (const range of (category.bookingRanges ?? []).slice(1)) {
      const from = isoDate(range.fromDate);
      const to = isoDate(range.toDate);
      if (!from || !to) continue;
      const price = tierPrice(range.pricing);
      if (price.perPerson <= 0) continue;
      rows.push([
        slug,
        from,
        to,
        hotelType,
        Math.round(price.perPerson),
        Math.round(price.child),
        Math.round(price.infant),
        (range.name ?? "").trim().slice(0, 120),
      ]);
    }
  }

  await ensureRatePeriodsTable();
  if (!rows.length) return;

  // The Master admin edits this table by hand, so replace only the rows we own
  // (same slug + hotel tier + date window) instead of clearing the package.
  for (const row of rows) {
    await query<ResultSetHeader>(
      `DELETE FROM ${TBL_RATE_PERIODS} WHERE package_slug = ? AND hotel_type = ? AND valid_from = ? AND valid_to = ?`,
      [row[0], row[3], row[1], row[2]]
    );
  }

  await query<ResultSetHeader>(
    `INSERT INTO ${TBL_RATE_PERIODS} (package_slug, valid_from, valid_to, hotel_type, price_t2, price_children, price_infants, label)
     VALUES ${rows.map(() => "(?, ?, ?, ?, ?, ?, ?, ?)").join(", ")}`,
    rows.flat()
  );
}

/* ------------------------------------------------------------------ */
/* Promotions → tbl_promotions                                         */
/* ------------------------------------------------------------------ */

/** Same DDL the site creates on demand (`fz_promotions_ensure_table`). */
async function ensurePromotionsTable(): Promise<void> {
  await query<ResultSetHeader>(
    `CREATE TABLE IF NOT EXISTS ${TBL_PROMOTIONS} (
      id VARCHAR(64) NOT NULL,
      promo_type VARCHAR(32) NOT NULL DEFAULT 'package',
      title VARCHAR(255) NOT NULL DEFAULT '',
      slug VARCHAR(190) NOT NULL DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      discount_type VARCHAR(20) NOT NULL DEFAULT 'percentage',
      value DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      valid_from VARCHAR(20) NOT NULL DEFAULT '',
      valid_to VARCHAR(20) NOT NULL DEFAULT '',
      payload LONGTEXT NOT NULL,
      sort_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_status (status),
      KEY idx_slug (slug),
      KEY idx_promo_type (promo_type),
      KEY idx_sort (sort_order)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
  );
}

interface PromotionKeyRow extends RowDataPacket {
  promotion_id: number;
  package_key: string;
}

/**
 * Resolve `promotion_packages.package_key` (`wizard:<id>` / `legacy:<id>`) to the
 * public slug, because the site matches promotions by slug.
 */
async function promotionSlugMap(keys: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!keys.length) return map;

  const wizardIds = keys
    .filter((key) => key.startsWith("wizard:"))
    .map((key) => Number(key.slice("wizard:".length)))
    .filter((id) => Number.isInteger(id) && id > 0);
  const legacyIds = keys
    .filter((key) => key.startsWith("legacy:"))
    .map((key) => Number(key.slice("legacy:".length)))
    .filter((id) => Number.isInteger(id) && id > 0);

  if (wizardIds.length) {
    const rows = await query<(RowDataPacket & { id: number; basics_slug: string | null })[]>(
      `SELECT id, basics_slug FROM ${ADD_PACKAGE_TABLE} WHERE id IN (${wizardIds.map(() => "?").join(", ")})`,
      wizardIds
    );
    for (const row of rows) {
      map.set(`wizard:${row.id}`, (row.basics_slug ?? "").trim());
    }
  }

  if (legacyIds.length) {
    const rows = await query<(RowDataPacket & { id: number; p_slug: string | null })[]>(
      `SELECT id, p_slug FROM ${TBL_PACKAGES} WHERE id IN (${legacyIds.map(() => "?").join(", ")})`,
      legacyIds
    );
    for (const row of rows) map.set(`legacy:${row.id}`, (row.p_slug ?? "").trim());
  }

  return map;
}

async function resolveSlug(legacyId: number, fallback: string): Promise<string> {
  if (fallback) return fallback;
  const rows = await query<(RowDataPacket & { p_slug: string | null })[]>(
    `SELECT p_slug FROM ${TBL_PACKAGES} WHERE id = ? LIMIT 1`,
    [legacyId]
  );
  return (rows[0]?.p_slug ?? "").trim();
}

/**
 * Push this admin's promotions into the site's `tbl_promotions`.
 *
 * The site reads one `payload` JSON row per promotion (`fz_load_promotions()`), so
 * every active promotion is mirrored with a `ftadmin_promo_<id>` key. Rows that
 * belong to the Master panel (any other id) are never touched.
 */
export async function syncLegacyPromotions(): Promise<void> {
  try {
    await ensurePromotionsTable();

    const promotions = await query<(AdminPromotionRow & RowDataPacket)[]>(
      `SELECT id, title, booking_from, booking_to, travel_from, travel_to, discount_type, value, status
         FROM ${PROMOTIONS_TABLE}
        WHERE status = 'active'
        ORDER BY id ASC`
    );

    const links = promotions.length
      ? await query<PromotionKeyRow[]>(
          `SELECT promotion_id, package_key FROM ${PROMOTION_PACKAGES_TABLE}
            WHERE promotion_id IN (${promotions.map(() => "?").join(", ")})`,
          promotions.map((promotion) => promotion.id)
        )
      : [];

    const slugByKey = await promotionSlugMap(
      Array.from(new Set(links.map((link) => String(link.package_key ?? "").trim()).filter(Boolean)))
    );

    const keysByPromotion = new Map<number, string[]>();
    for (const link of links) {
      const list = keysByPromotion.get(Number(link.promotion_id)) ?? [];
      list.push(String(link.package_key ?? "").trim());
      keysByPromotion.set(Number(link.promotion_id), list);
    }

    const rows = promotions
      .map((promotion, index) =>
        buildPromotionWrite(
          promotion,
          resolvePromotionSlugs(keysByPromotion.get(Number(promotion.id)) ?? [], slugByKey),
          index
        )
      )
      .filter((row): row is LegacyPromotionWrite => row !== null);

    for (const row of rows) {
      await query<ResultSetHeader>(
        `INSERT INTO ${TBL_PROMOTIONS}
           (id, promo_type, title, slug, status, discount_type, value, valid_from, valid_to, payload, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           promo_type = VALUES(promo_type),
           title = VALUES(title),
           slug = VALUES(slug),
           status = VALUES(status),
           discount_type = VALUES(discount_type),
           value = VALUES(value),
           valid_from = VALUES(valid_from),
           valid_to = VALUES(valid_to),
           payload = VALUES(payload),
           sort_order = VALUES(sort_order)`,
        [
          row.id,
          row.promo_type,
          row.title,
          row.slug,
          row.status,
          row.discount_type,
          row.value,
          row.valid_from,
          row.valid_to,
          row.payload,
          row.sort_order,
        ]
      );
    }

    // Drop only the rows this admin owns; Master-panel promotions keep their ids.
    const owned = rows.map((row) => row.id);
    if (owned.length) {
      await query<ResultSetHeader>(
        `DELETE FROM ${TBL_PROMOTIONS}
          WHERE id LIKE 'ftadmin\\_promo\\_%'
            AND id NOT IN (${owned.map(() => "?").join(", ")})`,
        owned
      );
    } else {
      await query<ResultSetHeader>(
        `DELETE FROM ${TBL_PROMOTIONS} WHERE id LIKE 'ftadmin\\_promo\\_%'`
      );
    }
  } catch (error) {
    console.warn("[legacy-site-sync] promotions skipped:", error);
  }
}

/**
 * Mirror a Package Builder record into the legacy website tables.
 *
 * @param packageId `add_package.id` (the builder row), not `tbl_packages.id`.
 */
export async function syncLegacySite(
  packageId: number,
  status?: PackageStatus
): Promise<void> {
  try {
    const rows = await query<(RowDataPacket & { package_id: number | null; status: string | null })[]>(
      `SELECT * FROM ${ADD_PACKAGE_TABLE} WHERE id = ? LIMIT 1`,
      [packageId]
    );
    const row = rows[0];
    const legacyId = Number(row?.package_id ?? 0);
    if (!row || !legacyId) return;

    const childRows = (await loadChildRows(OWNER_TYPE_PACKAGE, [packageId])).get(packageId);
    const hydrated = hydrateSections(row as Record<string, unknown>, childRows);
    const sections = {
      supplier: hydrated.supplier_source,
      basics: hydrated.package_basics,
      media: hydrated.media_frontend,
      pricing: hydrated.pricing,
      itinerary: hydrated.itinerary,
      hotels: hydrated.hotels,
      inclusions: hydrated.inclusions,
      bookingPolicy: hydrated.booking_policy,
      consultantView: hydrated.consultant_view,
      quoteTool: hydrated.supplier_quote_tool,
      faqs: hydrated.frontend_faqs,
      salesAds: hydrated.sales_ads_assets,
      seo: hydrated.seo,
      reviewPublish: hydrated.review_publish,
    } as unknown as PackageSections;

    const basics = sections.basics as BasicsProjection | null;
    const media = sections.media ?? null;
    const pricing = sections.pricing ?? null;
    const itinerary = sections.itinerary ?? null;
    const inclusions =
      (sections.inclusions as {
        included?: string[];
        excluded?: string[];
        importantInfo?: string;
      } | null) ?? null;


    const slug = await writeTblPackage(
      legacyId,
      basics,
      media,
      pricing,
      itinerary,
      inclusions,
      status ?? (row.status as PackageStatus | null) ?? undefined
    );

    // One column per step field, plus one row per hotel / room type / FAQ.
    await syncStepColumns(legacyId, sections);

    await writeItinerary(legacyId, itinerary);
    await writeHighlights(legacyId, media);
    await writePrices(legacyId, pricing);
    await writeRatePeriods(await resolveSlug(legacyId, slug), pricing);
    await syncLegacyPromotions();
  } catch (error) {
    // Never block a builder save because the website tables are unavailable.
    console.warn("[legacy-site-sync] skipped:", error);
  }
}

