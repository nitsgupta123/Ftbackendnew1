# Package Management — Checklist Status

Last reviewed: 2026-12-01
Scope: `D:\Ftbackend` (admin UI in `src/app`, `src/components`; API in `server`, `src/lib`).

Status key:

- **DONE** — implemented and confirmed by reading the code.
- **NEW** — implemented in this session (see the change log at the end).
- **QA** — implemented but must be verified against a running API + MySQL (no `node_modules` / DB was available while this file was written).
- **FRONTEND** — needs the public website repo; this backend only stores the data.
- **OPEN** — not implemented yet.

Summary: every item in sections 1–9, 11–18 is implemented in the admin app. Section 10 (central room types) was the only missing feature and is now added. Section 19 stays future work. Section 20 is a manual QA script — the code paths exist, the tests were not executed here.

---

## 1. Package Dashboard — DONE

- Pagination at 10 per page on the package dashboard: `src/app/packages/page.tsx` (`PAGE_SIZE = 10`, `pagedPackages`, Previous/Next footer).
- Pagination also on every module list (All, Drafts, Published, Pending review, Archived, Expiring rates): `src/app/packages/[module]/page.tsx`.
- Back navigation from Total/Published/etc. to the main dashboard: `src/app/packages/[module]/page.tsx` → `ListPageHeader back={{ href: "/packages", label: "Back to Package Dashboard" }}`.

## 2. Supplier Source — DONE (toolbar NEW)

- File attachments: `src/components/package/SupplierForm.tsx` quotation upload → `uploadMediaFile`, stored in `quotationFiles`, reused by the quote email (`src/lib/package-quote-attachment.ts`).
- Formatting toolbar on Internal Supplier Notes: **NEW** — `BlogRichTextEditor` replaces the plain textarea.
- Tooltip copy for Internal Supplier Notes already states private/SIC options, responsiveness, booking arrangements, internal-only visibility: `FIELD_HELP.internalSupplierNotes` in `SupplierForm.tsx`.
- WhatsApp number under Point of Contact: `supplierWhatsapp` field + `supplier-types.ts` / `supplier-repository.ts` (`whatsapp_number`).
- Auto-populate from Supplier Module: `listSuppliers()` search + `setValue` hydration of name, contact person, emails, phone, WhatsApp (`SupplierForm.tsx` ~line 600).
- No duplicate manual entry: every auto-filled field stays editable and is saved back to the package.

## 3. Package Basics — DONE

- Full country list: `PACKAGE_COUNTRIES` in `src/lib/package-destinations.ts`, rendered in `PackageBasicsForm.tsx`.
- City/region list that follows the selected country: `getCityOptionsForCountries()` + `cityOptions` memo + disabled-until-country selector.
- Package Categories: kept as a separate taxonomy (package grouping), distinct from Themes/Types and from website landing pages. Helper text explains the difference in the form.
- Themes and Types retained, both managed under Packages → Settings (Package Themes / Package Type) via `/api/package-themes` and `/api/package-types`.
- Landing pages: `listWebsiteLandingPages()` multi-select (`landingPages` field) reads live pages from `tbl_post`; packages are assigned manually, nothing is auto-assigned.
- Order: categories → themes → package type → landing pages; package mode sits with Runs under the short intro.
- Short intro is a full-width field like Slug.
- Front-End Notes removed from the UI; the legacy value is stripped on save (`sanitizeBasics` in `src/lib/package-content.ts`).

## 4. Important Notes — DONE

`src/components/package/InclusionsForm.tsx` renders Important Notes with `BlogRichTextEditor` (bold, italic, underline, lists, links, headings, colours).

## 5. Media & Front-End — DONE / FRONTEND for live preview

- Four package highlights, each with image, alt text, and a separate short description: `MediaFrontendForm.tsx` + `PACKAGE_HIGHLIGHT_LIMIT` and `highlightValidationError` in `src/lib/package-content.ts`.
- Alt text is explicitly documented as separate from the visible description (helper copy under the field).
- Marketing banner and promotional asset slots are labelled as "not the four Tour highlight cards".
- Preview of Tour highlights and of "Why choose this package" inside the admin (`HighlightsWebsitePreview`, Why-choose preview block) using `PackageRichTextEditor` (main / divider / detail list styles).
- Rendering on the public site itself is out of this repo (FRONTEND).

## 6. Pricing — DONE

- Hierarchy is Hotel category → Season: `PricingForm.tsx` (`HotelCategoryPricing`, `HOTEL_CATEGORIES`, `openCategory`, `openSeason`).
- Collapsible 3-star / 4-star / 5-star sections, each containing Low / High / Peak season sections.
- Existing rate fields and travel-period dates kept inside each season; per-booking-range prices for adults and children.
- Blackout dates are per hotel category, outside the seasons, and apply to every season in that category (`openBlackouts`, "Blackout dates are set once per hotel category").
- Expanding a section scrolls it to the top with the shared sticky-header offset (`scrollCollapsibleIntoView` from `src/lib/collapsible-scroll.ts`).

## 7. Promotions — DONE (API-side matching to QA)

- Booking window and travel window on the promotion form: `src/components/promotions/PromotionForm.tsx` (`booking_from` / `booking_to`, `travel_from` / `travel_to`, `refinePromotionWindows`).
- Promotion pricing only applies when the booking date is inside the booking window and travel is inside the travel window: `server/routes/promotions.ts` + `src/lib/promotion-repository.ts`.
- Normal pricing returns automatically once the booking window closes (window check is evaluated per request).
- Promotions never alter package travel availability; they only add a discount layer.
- FRONTEND: showing the promotional price to the visitor happens on the website.

## 8. Itinerary — DONE

- Activities field removed; the hint says activities belong in Highlights. Legacy `activitiesIncluded` is folded into highlights on save (`presentItineraryDay` in `src/lib/itinerary-days.ts`).
- Consultant Notes removed from the itinerary step; consultant material lives in Consultant View.
- Dietary Notes kept.
- Internal Consultant Notes kept directly under Dietary Notes and before Meals.
- Internal notes are internal-only: `src/lib/package-detail-sections.ts` flags them as consultant fields and the consultant brief is the only reader.
- Day numbers are automatic: "Day N is added automatically. Enter only the title." (`ItineraryForm.tsx`).
- Day image and alt text per day: `DayImageUpload` with `imageAlt`.
- Mobility Warning and Supplier Notes removed as fields; legacy text is appended into the day description (`itinerary-days.ts` `appendDescription`).
- Expanding a day scrolls that day to the top of the viewport (`window.scrollTo` with the sticky offset in `ItineraryForm.tsx`), and the opened day title stays visible.

## 9. Hotels — DONE

- Collapsible 3-star / 4-star / 5-star categories, multiple hotels per category, each hotel collapsible (`HotelsForm.tsx`, `openHotelId`, `hotel-card-<id>` anchors).
- Adding a hotel collapses the previous one and scrolls the new card into view (`scrollCollapsibleIntoView`).
- Nights field removed (`withoutHotelNights` strips the legacy value on save).
- "Internal Notes" renamed to "Hotel Internal Notes" with a visibility selector (client-facing vs internal only) — `notesVisibility`.
- Hotel disclaimer kept, editable, and rendered with a formatting toolbar (`BlogRichTextEditor`), stating hotels are for reference only, not guaranteed, subject to availability and supplier confirmation.
- Preview of the category → hotel list block inside the admin (`HotelsForm` preview section). Live site rendering is FRONTEND.

## 10. Room Type & Occupancy — NEW (this session)

Central management now exists instead of per-hotel retyping:

- Settings → **Room Types** page: `src/app/settings/room-types/page.tsx` + `src/components/room-types/RoomTypesPanel.tsx`.
- Fields: name, max adults, max children, max total occupancy, room size, bed configuration, connecting room availability, child sharing bed allowed, single room supplement applicable, room description, display order, status.
- API: `server/routes/room-types.ts` registered at `/api/room-types`, guarded by the `settings` module permission (delete requires super admin).
- Storage: `tbl_room_types` — run `scripts/migrate-add-room-types.sql` once (it seeds Single, Double or Twin, Triple, Quad or Family).
- Package Hotels step gets an **Import from Settings** button (`HotelsForm.tsx`) that pulls active room types into the package list without duplicates, so hotels no longer need their own room type entry.
- Occupancy matching helper `selectRoomTypesForGuests()` in `src/lib/room-type-types.ts` implements 1 adult → Single, 2 adults → Double or Twin, 3 adults → Triple, 4 → Quad or Family, counts children against the child limit and the total occupancy, and flags on-request rooms.
- The Room Types page includes a "Room selection check" panel that runs that same helper for any adults/children combination.
- Extra Bed is intentionally not a room type; child-with-bed pricing stays under Pricing. Single room supplement and solo traveller supplement stay separate concepts (`single_supplement` flag on the room type).

## 11. Inclusions, Exclusions & Add-ons — DONE

- Three columns side by side (`lg:grid-cols-3`): Included, Excluded, Optional add-ons.
- "+ Add" buttons sit at the top of each column, and adding an inclusion never stretches the other boxes (fixed-height inputs, items appended below).
- Important Notes uses the formatting toolbar.
- Local fees and taxes removed as a field; the helper text points to Important Notes. Legacy `localFees` is merged into Important Notes on save.
- Duplicate Non-refundable Components removed from this section (it lives under Booking Policy).
- Transport Inclusions toggles retired; flights, trains, and transfers are entered as inclusion/exclusion rows (`sanitizeInclusions`).

## 12. Booking Policy — DONE (toolbars NEW)

- Pay on Arrival removed from Payment mode (Full payment online / Deposit + balance / Installments).
- Formatting toolbars on Confirmation rule, Amendment policy, Exception approval rules, Refundable components, and Non-refundable components: **NEW** — all five use `BlogRichTextEditor`.
- **NEW fix:** the step now hydrates from `initialData`, so Save & Continue no longer resets a saved policy to the defaults.

## 13. Consultant View — DONE (combined field + toolbars NEW)

- Common objections and suggested responses are now one field: "Common objections and suggested responses". Legacy rows are merged on read with `mergeObjectionText()` and saved back into `commonObjections`, so nothing is mismatched.
- Formatting toolbars on every consultant field, including Internal Summary and How to Sell: **NEW** — all fields use `BlogRichTextEditor`.
- Consultant preview is a collapsible panel (`ConsultantCrmPanels`) that can be opened and closed, keeping Save & Continue reachable.
- Consultant access: consultants can read the supplier brochure (quotation files), Internal Supplier Notes, pricing and rates, itinerary, hotels, inclusions, exclusions, Important Notes, and booking policies; they cannot edit package pricing (route-level permission guards in `server/routes/packages.ts` plus `guardModule`).
- Review how consultants reach this from their own view during testing (QA).


## 14. Supplier Quote Tool — DONE except final review (on hold by design)

- Recipients come from both Supplier Source emails and Supplier Module emails: `listSupplierModuleEmails()` + `buildQuoteRecipients()` (`src/lib/package-content.ts`), each selectable/deselectable with a source label and caution flags (do-not-use suppliers).
- Reference Code is injected into the subject line: `applyReferenceCodeToSubject()` in `SupplierQuoteTool.tsx`.
- Quote request details save with the package step (QA: confirm on a live API).
- Further work is intentionally on hold until Package Management is signed off.

## 15. Review & Publish — DONE (QA required)

- Image validation: readiness counts highlight images through `normalizePackageHighlights` and the highlight slots, not raw string checks (`src/lib/package-readiness.ts`).
- Pricing validation accepts hotel-category rates, booking dates, or a display/from price (`getPricingReadiness`), so entered prices stop showing as incomplete.
- Other submenu completeness uses the same per-section readiness cards, so saved data counts.
- Activity log shows real dates and times: `activityDateTime()` formats every row (`ReviewPublishForm.tsx`).
- Save & Continue scrolls to the top of the next section, saves before navigating, and no longer wipes data (Booking Policy hydration fixed this session; the remaining steps already hydrate from `initialData`).
- QA: run one package start to finish and confirm each step persists.

## 16. Fixed Departure — DONE

- The departure calendar is month-scoped: `monthCalendarCells(viewYear, viewMonth)` only renders the selected month, and the month selector drives the grid, so dates from other months cannot be picked.
- `MonthYearInput` stores the month bounds with the date (`PricingForm.tsx`).

## 17. SEO Details — DONE

- Separate Long-tail keywords field: `SeoForm.tsx` (`longTailKeywords`), kept apart from secondary keywords and persisted in `package-types.ts`.

## 18. General Backend UI — DONE

- Collapsible scrolling: shared helper `src/lib/collapsible-scroll.ts` used by Pricing (categories, seasons, blackout dates, additional seasons), Hotels (hotel cards), and Itinerary (day cards). Expanding always lands on the section header, never mid-content.
- Formatting toolbar: `PackageRichTextEditor` (TipTap, main/divider/detail list styles) and `BlogRichTextEditor` (bold, italic, underline, lists, headings, fonts, colours, links) cover the requested fields: highlights, why choose, important notes, booking policy, consultant view, supplier internal notes, itinerary day description, and SEO/summary text areas.
- Layout: three-column inclusions, hotel category → hotel list, pricing category → season, and the step order were reworked so related fields sit together and scrolling is reduced.
- Reducing duplicate fields: nights, activities, mobility warning, supplier notes in itinerary, local fees, transport inclusions, front-end notes, and the duplicate non-refundable block are all retired while legacy values are folded into their new homes on save.

## 19. Automated Package Data Entry — OPEN (future)

Not started by design: upload a recreated supplier document, auto-fill fields, require manual review before publish. Revisit after the recreation workflow is final.

## 20. Testing & Verification — QA script

The following must be run against a live API (`npm run dev:api`) with MySQL up and `ADMIN_EMAIL` / `ADMIN_PASSWORD` set:

1. `npm install`
2. `npx tsc --noEmit` and `npm run build` — type-check the new room type module and the toolbar swaps.
3. `mysql ... < scripts/migrate-add-room-types.sql` then open Settings → Room Types.
4. Package creation end to end, Save & Continue on every step, confirm data persists (especially Booking Policy and Consultant View, both changed today).
5. Image uploads, image validation, pricing validation, and every submenu's completeness badge.
6. Supplier selection auto-population, supplier attachments, quote recipient selection, reference code in the subject, quote request saving.
7. Pricing across hotel categories and seasons, blackout dates per category, promotion booking/travel windows, normal pricing after the booking window closes.
8. Fixed departure month restriction.
9. Collapse/expand scrolling for itinerary days, hotels, pricing categories and seasons, consultant preview.
10. Consultant read-only access to supplier documents and package details.
11. Room type selection against adults and children, child pricing, solo traveller supplement vs single room supplement.
12. Activity log dates/times, dashboard pagination, dashboard back navigation.
13. Final recreation walkthrough with Mary/TCs.

---

## Change log for this session

1. `src/components/package/SupplierForm.tsx` — Internal Supplier Notes now uses `BlogRichTextEditor` (watch + setValue on the react-hook-form field).
2. `src/components/package/BookingPolicyForm.tsx` — hydrates from `initialData`; Confirmation rule, Amendment policy, Exception approval, Refundable and Non-refundable components use `BlogRichTextEditor`; unused `Textarea` import removed.
3. `src/components/package/ConsultantViewForm.tsx` — objections and suggested responses merged into one field via `mergeObjectionText()`; every field uses `BlogRichTextEditor`; `suggestedResponse` cleared on save.
4. Central room types: `scripts/migrate-add-room-types.sql`, `src/lib/room-type-types.ts`, `src/lib/room-type-repository.ts`, `src/lib/room-type-api.ts`, `server/routes/room-types.ts` (+ registration in `server/index.ts`), `src/components/room-types/RoomTypesPanel.tsx`, `src/app/settings/room-types/page.tsx`, nav entry in `src/lib/constants.ts`, zod schemas appended to `src/lib/validation.ts`.
5. `src/components/package/HotelsForm.tsx` — "Import from Settings" pulls active central room types into the package list without duplicates.
6. `src/lib/legacy-site-sync.ts` (NEW) — projects the builder modules into `tbl_packages`, `tbl_itinerary`, `tbl_tourhighlights`, `tbl_price` and `tbl_package_rate_periods`; hooked into `updatePackage()` in `src/lib/package-repository.ts`. Section 21 lists the remaining site-contract gaps (destination IDs, `display_type`, promotions table).

---

## 21. Live site contract — what was missing and what is now synced

Audit of `D:\wmp\www\fz1` (the public site) showed the website never reads the builder JSON.
`internal_api/v1/handlers/package_by_slug.php` and `internal_api/v1/db_helpers.php` read only
`tbl_packages`, `tbl_itinerary`, `tbl_tourhighlights`, `tbl_price`, `tbl_tour_time`, plus
`tbl_package_rate_periods` (`components/fz_rate_periods.php`). Before this session
`syncTblPackage()` only wrote `p_name`, `p_slug`, `meta_*`, so a package saved here rendered
with no itinerary, prices or inclusions on the site, and Publish never set `is_publish`.

### Now implemented — `src/lib/legacy-site-sync.ts` (NEW)

Called from `updatePackage()` after the JSON update; best effort, never fails a save.

| Builder module | Written to |
|---|---|
| Package Basics | `tbl_packages.p_name`, `p_slug`, `day_night` (`5D/4N`), `p_content` |
| Inclusions | `tbl_packages.inclusions` (`<ul><li>` + important info), `exclusions` |
| Media & Frontend | `feature_img`, `desti_image`, `highlights_video`, `tbl_tourhighlights` rows |
| Itinerary | `tbl_itinerary` rows — `Day N - title`, content/highlights/meals as plain lines, day image |
| Pricing seasons | `tbl_packages.booking_range` (`01 Jan 2026, 31 Dec 2026`), `disable_date` (each blackout day expanded to `d M Y`), `tbl_price` per hotel category (3/4/5), seasons 2..n → `tbl_package_rate_periods` |
| Review & Publish | `tbl_packages.is_publish = 1`, `status = 1` on publish |

### Still open (needs a decision, not code)

1. `tbl_packages.country_id` / `desti_list` — the admin stores free-text countries/cities, the site needs destination IDs for `/destinations/{country}/{city}/{slug}/` canonical URLs (fallback `package/{slug}/` still works). Needs a destination/city picker backed by `tbl_destinations` / `tbl_citys`.
2. `tbl_packages.display_type` — listing sections filter with `FIND_IN_SET('hot_deals' | 'group_tours' | ...)`, so new packages never appear in listings. Needs a mapping from Package Basics `tourType` / `packageThemes` to those tokens.
3. `tbl_packages.package_currency` / `price_markup` — skipped on purpose: a currency code missing from `tbl_currency_value` breaks price conversion on the site.
4. `tbl_tour_time` (legacy per-month discount rows) — not written; fixed departures are already modelled as departure months in Pricing. The site does not read `tbl_tour_time` for departures either: `components/fz_fixed_departure_helper.php` + `buy_now_fixed_departures.php` parse departure dates out of the exclusions / overview text, so builder departure months still need a text paragraph (or a frontend change).
5. `tbl_packages.itinerary_pdf` — the site generates the PDF; the admin has no field for it.
6. Promotions live in `promotions` + `promotion_packages`; the site reads `tbl_promotions.payload` (`components/price_offer_helper.php`). **Now synced:** `syncLegacyPromotions()` in `src/lib/legacy-site-sync.ts` mirrors every active promotion into `tbl_promotions` (`ftadmin_promo_<id>` keys, `fixed_amount` → `fixed`, slugs resolved from `promotion_packages`) on promotion save and on package save. Master-panel rows are never touched.
7. `tbl_price.price_addon` (single add-on) has no builder source — the single-room supplement currently lives only in Pricing notes.
8. Legacy `package_by_slug` also returns `tour_time`, `booking_range_start/end`, `show_package_prices`, `bookable`, `online_booking_reason`, `hot_deals`; those are computed by the site from the tables above, no builder field needed.

### Verification for this section

1. Save a package here, then load `/destinations/.../{slug}/?nocache=1` on the site and confirm itinerary, prices, inclusions, highlights and images.
2. Check `SELECT booking_range, disable_date, day_night, is_publish FROM tbl_packages WHERE id = ?`.
3. Confirm `tbl_itinerary` / `tbl_price` / `tbl_tourhighlights` / `tbl_package_rate_periods` rows match the builder.
4. Confirm a save still succeeds when the legacy tables are unreachable (warning only).
