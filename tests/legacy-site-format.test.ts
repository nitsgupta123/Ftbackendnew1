/**
 * Unit tests for `src/lib/legacy-site-format.ts` — the conversions that project
 * builder data into the legacy website tables (including `tbl_promotions`).
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  LEGACY_PROMO_PREFIX,
  blackoutDates,
  buildPromotionWrite,
  htmlToLines,
  isoDate,
  legacyDate,
  legacyPromotionId,
  listHtml,
  mapPromotionDiscountType,
  mealsText,
  priceValue,
  resolvePromotionSlugs,
  stripBullets,
  tierPrice,
  toNumber,
  type AdminPromotionRow,
} from "../src/lib/legacy-site-format.ts";

function promotion(overrides: Partial<AdminPromotionRow> = {}): AdminPromotionRow {
  return {
    id: 7,
    title: "Monsoon 10% off",
    booking_from: "2026-01-01",
    booking_to: "2026-02-28",
    travel_from: "2026-03-01",
    travel_to: "2026-04-30",
    discount_type: "percentage",
    value: 10,
    status: "active",
    ...overrides,
  };
}

test("legacyDate formats ISO dates the way the site prints them", () => {
  assert.equal(legacyDate("2026-01-31"), "31 Jan 2026");
  assert.equal(legacyDate("2026-12-05T10:00:00Z"), "05 Dec 2026");
  assert.equal(legacyDate(""), "");
  assert.equal(legacyDate(null), "");
  assert.equal(legacyDate("not-a-date"), "");
});

test("isoDate normalises to YYYY-MM-DD", () => {
  assert.equal(isoDate("2026-03-09T18:00:00Z"), "2026-03-09");
  assert.equal(isoDate("2026-03-09"), "2026-03-09");
  assert.equal(isoDate(""), "");
  assert.equal(isoDate("nope"), "");
});

test("date helpers accept the Date objects mysql2 returns", () => {
  // mysql2 hands DATE columns back as a Date in the pool time zone (+08:00).
  const bookingFrom = new Date("2026-01-01T00:00:00+08:00");
  assert.equal(isoDate(bookingFrom), "2026-01-01");
  assert.equal(legacyDate(bookingFrom), "01 Jan 2026");
  assert.equal(isoDate(new Date("invalid")), "");
  assert.equal(legacyDate(new Date("invalid")), "");
});

test("toNumber strips currency noise", () => {
  assert.equal(toNumber("1,250.50"), 1250.5);
  assert.equal(toNumber("SGD 900"), 900);
  assert.equal(toNumber(""), 0);
  assert.equal(toNumber(undefined), 0);
});

test("priceValue rounds and hides zero", () => {
  assert.equal(priceValue(1250.4), "1250");
  assert.equal(priceValue(0), "");
  assert.equal(priceValue(-10), "");
});

test("htmlToLines flattens rich text into plain lines", () => {
  assert.equal(htmlToLines("<p>Day one</p><p>Day two</p>"), "Day one\nDay two");
  assert.equal(htmlToLines("a<br>b"), "a\nb");
  assert.equal(htmlToLines("<p>Fish &amp; chips&nbsp;here</p>"), "Fish & chips here");
  assert.equal(htmlToLines("   "), "");
  assert.equal(htmlToLines(null), "");
});

test("stripBullets removes list markers", () => {
  assert.equal(stripBullets("<ul><li>• Beach</li><li>- Temples</li></ul>"), "Beach\nTemples");
  assert.equal(stripBullets(""), "");
});

test("listHtml rebuilds a plain <ul>", () => {
  assert.equal(
    listHtml(["Breakfast", "<b>Dinner</b>"]),
    "<ul><li>Breakfast</li><li>Dinner</li></ul>"
  );
  assert.equal(listHtml([]), "");
  assert.equal(listHtml(["", "   "]), "");
});

test("mealsText joins the meal flags", () => {
  assert.equal(mealsText({ breakfast: true, dinner: true }), "Breakfast, Dinner");
  assert.equal(mealsText({}), "");
});

test("blackoutDates expands ranges into single legacy dates", () => {
  assert.deepEqual(blackoutDates([{ fromDate: "2026-01-01", toDate: "2026-01-03" }]), [
    "01 Jan 2026",
    "02 Jan 2026",
    "03 Jan 2026",
  ]);
  assert.deepEqual(blackoutDates([{ fromDate: "2026-05-05" }]), ["05 May 2026"]);
  assert.deepEqual(
    blackoutDates([
      { fromDate: "2026-05-05", toDate: "2026-05-05" },
      { fromDate: "2026-05-05", toDate: "2026-05-06" },
    ]),
    ["05 May 2026", "06 May 2026"]
  );
  assert.deepEqual(blackoutDates(undefined), []);
});


test("tierPrice picks the 2 pax tier and the child/infant rows", () => {
  const price = tierPrice({
    adultTiers: [
      { pax: "1", retailPrice: "100", netPrice: "80" },
      { pax: "2", retailPrice: "1,200", netPrice: "900" },
    ],
    childRows: [
      { type: "child_without_bed", retailPrice: "700" },
      { type: "child_with_bed", retailPrice: "800" },
      { type: "infant", retailPrice: "100" },
    ],
  } as never);

  assert.deepEqual(price, { perPerson: 1200, child: 800, infant: 100 });
});

test("tierPrice falls back to the first tier and the net price", () => {
  const price = tierPrice({
    adultTiers: [{ pax: "4", retailPrice: "", netPrice: "950" }],
    childRows: [],
  } as never);
  assert.deepEqual(price, { perPerson: 950, child: 0, infant: 0 });
  assert.deepEqual(tierPrice(undefined), { perPerson: 0, child: 0, infant: 0 });
});

test("promotion ids are namespaced and site-safe", () => {
  assert.equal(legacyPromotionId(12), `${LEGACY_PROMO_PREFIX}12`);
  assert.match(legacyPromotionId(12), /^[A-Za-z0-9_-]{1,64}$/);
});

test("discount types map to the site vocabulary", () => {
  assert.equal(mapPromotionDiscountType("fixed_amount"), "fixed");
  assert.equal(mapPromotionDiscountType("percentage"), "percentage");
  assert.equal(mapPromotionDiscountType("FIXED_AMOUNT"), "fixed");
  assert.equal(mapPromotionDiscountType(null), "percentage");
});

test("buildPromotionWrite produces the payload the site reads", () => {
  const row = buildPromotionWrite(promotion(), ["bali-honeymoon"], 3);
  assert.ok(row);
  assert.equal(row.id, "ftadmin_promo_7");
  assert.equal(row.slug, "bali-honeymoon");
  assert.equal(row.discount_type, "percentage");
  assert.equal(row.valid_from, "2026-01-01");
  assert.equal(row.valid_to, "2026-02-28");
  assert.equal(row.sort_order, 3);

  const payload = JSON.parse(row.payload);
  assert.equal(payload.id, "ftadmin_promo_7");
  assert.equal(payload.promo_type, "package");
  assert.equal(payload.title, "Monsoon 10% off");
  assert.equal(payload.travel_from, "2026-03-01");
  assert.deepEqual(payload.selected_packages, ["bali-honeymoon"]);
  assert.equal(payload.source, "ftadmin");
});

test("buildPromotionWrite blanks slug when several packages are selected", () => {
  const row = buildPromotionWrite(promotion(), ["a", "b"]);
  assert.ok(row);
  assert.equal(row.slug, "");
  assert.deepEqual(JSON.parse(row.payload).selected_packages, ["a", "b"]);
});

test("buildPromotionWrite maps fixed amounts", () => {
  const row = buildPromotionWrite(promotion({ discount_type: "fixed_amount", value: "150" }), []);
  assert.ok(row);
  assert.equal(row.discount_type, "fixed");
  assert.equal(row.value, 150);
  assert.equal(row.slug, "");
});

test("buildPromotionWrite skips rows the site would ignore", () => {
  assert.equal(buildPromotionWrite(promotion({ title: "  " }), []), null);
  assert.equal(buildPromotionWrite(promotion({ value: 0 }), []), null);
  assert.equal(buildPromotionWrite(promotion({ value: "-5" }), []), null);
  assert.equal(buildPromotionWrite(promotion({ value: 100 }), []), null);
  assert.ok(buildPromotionWrite(promotion({ value: 100, discount_type: "fixed_amount" }), []));
});

test("resolvePromotionSlugs resolves keys and de-duplicates", () => {
  const map = new Map([
    ["wizard:3", "bali"],
    ["legacy:9", "dubai"],
    ["wizard:4", " "],
  ]);
  assert.deepEqual(resolvePromotionSlugs(["wizard:3", "legacy:9", "wizard:4"], map), [
    "bali",
    "dubai",
  ]);
  assert.deepEqual(resolvePromotionSlugs(["wizard:3", "wizard:3"], map), ["bali"]);
  assert.deepEqual(resolvePromotionSlugs(["wizard:99"], map), []);
  assert.deepEqual(resolvePromotionSlugs([], map), []);
});
