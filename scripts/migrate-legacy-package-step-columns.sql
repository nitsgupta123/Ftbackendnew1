-- Dedicated per-step columns on the legacy website table `tbl_packages`.
--
-- Every Package Builder step field gets its own column (lists are newline /
-- comma separated TEXT, booleans TINYINT(1), numbers numeric) so the website can
-- filter, sort and JOIN on individual fields instead of parsing a JSON blob.
--
-- Idempotent: a column is only added when it is missing, so the file can be
-- re-run after new step fields are added.
--
-- Run with: npm run db:migrate:legacy-package-columns

DROP TEMPORARY TABLE IF EXISTS tmp_step_columns;
CREATE TEMPORARY TABLE tmp_step_columns (
  name VARCHAR(64) NOT NULL PRIMARY KEY,
  definition TEXT NOT NULL
);

-- Step 1 - Supplier source
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('supplier_id', 'VARCHAR(64) NULL'),
  ('supplier_name', 'VARCHAR(255) NULL'),
  ('supplier_package_name', 'VARCHAR(255) NULL'),
  ('supplier_country', 'VARCHAR(120) NULL'),
  ('supplier_contact_person', 'VARCHAR(160) NULL'),
  ('supplier_emails', 'TEXT NULL'),
  ('supplier_whatsapp', 'VARCHAR(64) NULL'),
  ('supplier_quotation_files', 'TEXT NULL'),
  ('supplier_internal_notes', 'TEXT NULL');

-- Step 2 - Package basics (title / slug / overview stay in p_name / p_slug / p_content)
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('basics_short_intro', 'TEXT NULL'),
  ('basics_package_mode', 'VARCHAR(60) NULL'),
  ('basics_tour_type', 'VARCHAR(255) NULL'),
  ('basics_runs', 'VARCHAR(60) NULL'),
  ('basics_runs_custom', 'VARCHAR(160) NULL'),
  ('basics_countries_covered', 'VARCHAR(255) NULL'),
  ('basics_cities_regions', 'VARCHAR(255) NULL'),
  ('basics_starting_point', 'VARCHAR(160) NULL'),
  ('basics_ending_point', 'VARCHAR(160) NULL'),
  ('basics_days', 'SMALLINT UNSIGNED NOT NULL DEFAULT 0'),
  ('basics_nights', 'SMALLINT UNSIGNED NOT NULL DEFAULT 0'),
  ('basics_categories', 'TEXT NULL'),
  ('basics_category_ids', 'VARCHAR(255) NULL'),
  ('basics_themes', 'TEXT NULL'),
  ('basics_landing_pages', 'TEXT NULL'),
  ('basics_is_seasonal', 'TINYINT(1) NOT NULL DEFAULT 0'),
  ('basics_flights_included', 'TINYINT(1) NOT NULL DEFAULT 0'),
  ('basics_train_included', 'TINYINT(1) NOT NULL DEFAULT 0'),
  ('basics_transfers_included', 'TINYINT(1) NOT NULL DEFAULT 0'),
  ('basics_frontend_notes', 'TEXT NULL');

-- Step 3 - Media & frontend
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('media_desktop_hero', 'VARCHAR(500) NULL'),
  ('media_mobile_hero', 'VARCHAR(500) NULL'),
  ('media_card_image', 'VARCHAR(500) NULL'),
  ('media_video_link', 'VARCHAR(555) NULL'),
  ('media_price_display_type', 'VARCHAR(60) NULL'),
  ('media_primary_cta', 'VARCHAR(60) NULL'),
  ('media_secondary_cta', 'VARCHAR(60) NULL'),
  ('media_whatsapp_number', 'VARCHAR(64) NULL'),
  ('media_whatsapp_link', 'VARCHAR(500) NULL'),
  ('media_why_choose', 'TEXT NULL'),
  ('media_frontend_summary', 'TEXT NULL'),
  ('media_client_facing_notes', 'TEXT NULL'),
  ('media_banner_urls', 'TEXT NULL'),
  ('media_promotional_urls', 'TEXT NULL'),
  ('media_highlight_graphic_urls', 'TEXT NULL'),
  ('media_highlight_count', 'SMALLINT UNSIGNED NOT NULL DEFAULT 0');

-- Step 4 - Pricing (season rows live in tbl_price / tbl_package_rate_periods)
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('pricing_type', 'VARCHAR(40) NULL'),
  ('pricing_display_currency', 'VARCHAR(10) NULL'),
  ('pricing_calculation', 'VARCHAR(60) NULL'),
  ('pricing_exchange_rate_type', 'VARCHAR(40) NULL'),
  ('pricing_exchange_rate', 'VARCHAR(40) NULL'),
  ('pricing_rate_locked_until', 'VARCHAR(40) NULL'),
  ('pricing_markup_type', 'VARCHAR(40) NULL'),
  ('pricing_markup_value', 'VARCHAR(40) NULL'),
  ('pricing_min_margin_alert', 'VARCHAR(40) NULL'),
  ('pricing_show_slashed_rate', 'TINYINT(1) NOT NULL DEFAULT 0'),
  ('pricing_original_label', 'VARCHAR(120) NULL'),
  ('pricing_discounted_label', 'VARCHAR(120) NULL'),
  ('pricing_promotion_start', 'VARCHAR(40) NULL'),
  ('pricing_promotion_end', 'VARCHAR(40) NULL'),
  ('pricing_promo_note', 'TEXT NULL'),
  ('pricing_hotel_category', 'VARCHAR(60) NULL'),
  ('pricing_default_room_basis', 'VARCHAR(60) NULL'),
  ('pricing_hotel_notes', 'TEXT NULL'),
  ('pricing_child_rules', 'TEXT NULL');

-- Step 5 - Itinerary (day rows live in tbl_itinerary)
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('itinerary_days_count', 'SMALLINT UNSIGNED NOT NULL DEFAULT 0'),
  ('itinerary_day_titles', 'TEXT NULL');

-- Step 6 - Hotels (rows live in tbl_package_hotels / tbl_package_room_types)
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('hotel_names', 'TEXT NULL'),
  ('hotel_disclaimer', 'TEXT NULL');

-- Step 7 - Inclusions / exclusions / add-ons
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('inclusion_included', 'TEXT NULL'),
  ('inclusion_excluded', 'TEXT NULL'),
  ('inclusion_addons', 'TEXT NULL'),
  ('inclusion_important_info', 'LONGTEXT NULL'),
  ('inclusion_consultant_must_explain', 'TINYINT(1) NOT NULL DEFAULT 1'),
  ('inclusion_local_fees', 'TEXT NULL'),
  ('inclusion_non_refundable', 'TEXT NULL'),
  ('inclusion_flights', 'TINYINT(1) NOT NULL DEFAULT 0'),
  ('inclusion_train', 'TINYINT(1) NOT NULL DEFAULT 0'),
  ('inclusion_transfers', 'TINYINT(1) NOT NULL DEFAULT 0');

-- Step 8 - Booking policy
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('policy_payment_mode', 'VARCHAR(60) NULL'),
  ('policy_deposit_amount', 'VARCHAR(60) NULL'),
  ('policy_balance_due', 'VARCHAR(120) NULL'),
  ('policy_confirmation_rule', 'TEXT NULL'),
  ('policy_cancellation_rules', 'TEXT NULL'),
  ('policy_amendment', 'TEXT NULL'),
  ('policy_exception_approval', 'TEXT NULL'),
  ('policy_refundable_components', 'TEXT NULL'),
  ('policy_non_refundable_components', 'TEXT NULL');

-- Step 9 - Consultant view
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('consultant_internal_summary', 'TEXT NULL'),
  ('consultant_how_to_sell', 'TEXT NULL'),
  ('consultant_best_client_profile', 'TEXT NULL'),
  ('consultant_common_objections', 'TEXT NULL'),
  ('consultant_suggested_response', 'TEXT NULL'),
  ('consultant_upsell_ideas', 'TEXT NULL'),
  ('consultant_do_not_promise', 'TEXT NULL'),
  ('consultant_known_risks', 'TEXT NULL'),
  ('consultant_visa_reminders', 'TEXT NULL'),
  ('consultant_halal_positioning', 'TEXT NULL'),
  ('consultant_suitability_notes', 'TEXT NULL'),
  ('consultant_urgency_guidance', 'TEXT NULL');

-- Step 10 - Supplier quote tool
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('quote_request_type', 'VARCHAR(60) NULL'),
  ('quote_reference_code', 'VARCHAR(60) NULL'),
  ('quote_supplier_to_send', 'VARCHAR(255) NULL'),
  ('quote_based_on_package', 'VARCHAR(255) NULL'),
  ('quote_reply_deadline', 'VARCHAR(40) NULL'),
  ('quote_travel_dates', 'VARCHAR(160) NULL'),
  ('quote_adults', 'VARCHAR(20) NULL'),
  ('quote_children', 'VARCHAR(20) NULL'),
  ('quote_children_ages', 'VARCHAR(120) NULL'),
  ('quote_hotel_preference', 'VARCHAR(160) NULL'),
  ('quote_rooming', 'VARCHAR(160) NULL'),
  ('quote_meal_requirements', 'TEXT NULL'),
  ('quote_requested_changes', 'TEXT NULL'),
  ('quote_negotiation_note', 'TEXT NULL'),
  ('quote_include_itinerary', 'TINYINT(1) NOT NULL DEFAULT 0'),
  ('quote_include_budget', 'TINYINT(1) NOT NULL DEFAULT 0'),
  ('quote_attach_package', 'TINYINT(1) NOT NULL DEFAULT 0'),
  ('quote_to_emails', 'TEXT NULL'),
  ('quote_additional_emails', 'TEXT NULL'),
  ('quote_email_subject', 'VARCHAR(255) NULL'),
  ('quote_email_body', 'LONGTEXT NULL'),
  ('quote_email_signature', 'TEXT NULL'),
  ('quote_last_sent_at', 'VARCHAR(40) NULL'),
  ('quote_last_sent_by', 'VARCHAR(160) NULL'),
  ('quote_last_sent_to', 'TEXT NULL');

-- Step 11 - Frontend FAQs (rows live in tbl_package_faqs)
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('faq_count', 'SMALLINT UNSIGNED NOT NULL DEFAULT 0');

-- Step 12 - Sales, ads & assets
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('sales_google_headlines', 'TEXT NULL'),
  ('sales_social_captions', 'TEXT NULL'),
  ('sales_consultant_share_message', 'TEXT NULL'),
  ('sales_whatsapp_link', 'VARCHAR(500) NULL'),
  ('sales_card_title', 'VARCHAR(255) NULL'),
  ('sales_card_price', 'VARCHAR(60) NULL'),
  ('sales_card_cta', 'VARCHAR(60) NULL'),
  ('sales_card_image', 'VARCHAR(500) NULL'),
  ('sales_card_generated_at', 'VARCHAR(40) NULL');

-- Step 13 - SEO (meta title / keywords / description stay in the legacy columns)
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('seo_focus_keyword', 'VARCHAR(255) NULL'),
  ('seo_secondary_keywords', 'TEXT NULL'),
  ('seo_long_tail_keywords', 'TEXT NULL'),
  ('seo_related_packages', 'TEXT NULL'),
  ('seo_manual_related_packages', 'TEXT NULL'),
  ('seo_internal_links', 'TEXT NULL'),
  ('seo_index_status', 'VARCHAR(40) NULL'),
  ('seo_reviewer', 'VARCHAR(160) NULL'),
  ('seo_status', 'VARCHAR(40) NULL');

-- Step 14 - Review & publish
INSERT INTO tmp_step_columns (name, definition) VALUES
  ('review_product_reviewer', 'VARCHAR(160) NULL'),
  ('review_seo_reviewer', 'VARCHAR(160) NULL'),
  ('review_ops_reviewer', 'VARCHAR(160) NULL'),
  ('review_final_approver', 'VARCHAR(160) NULL'),
  ('review_notes', 'TEXT NULL'),
  ('review_published_at', 'DATETIME NULL'),
  ('review_submit_action', 'VARCHAR(40) NULL');

-- ---------------------------------------------------------------------- --
-- Add every missing column to tbl_packages                               --
-- ---------------------------------------------------------------------- --
DROP PROCEDURE IF EXISTS ft_add_package_step_columns;

CREATE PROCEDURE ft_add_package_step_columns()
BEGIN
  DECLARE done INT DEFAULT 0;
  DECLARE col_name VARCHAR(64);
  DECLARE col_definition TEXT;
  DECLARE cur CURSOR FOR SELECT name, definition FROM tmp_step_columns ORDER BY name;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;
  -- Column already present: the ALTER is skipped by resuming the loop.
  DECLARE CONTINUE HANDLER FOR 1060 BEGIN END;

  OPEN cur;
  add_loop: LOOP
    FETCH cur INTO col_name, col_definition;
    IF done = 1 THEN
      LEAVE add_loop;
    END IF;
    SET @ddl = CONCAT('ALTER TABLE tbl_packages ADD COLUMN `', col_name, '` ', col_definition);
    PREPARE stmt FROM @ddl;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END LOOP;
  CLOSE cur;
END;

CALL ft_add_package_step_columns();
DROP PROCEDURE ft_add_package_step_columns;
DROP TEMPORARY TABLE IF EXISTS tmp_step_columns;

-- ---------------------------------------------------------------------- --
-- Repeating step data: one row per item so it can be JOINed              --
-- ---------------------------------------------------------------------- --

-- Step 6 - one row per hotel
CREATE TABLE IF NOT EXISTS tbl_package_hotels (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  package_id INT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  hotel_name VARCHAR(255) NOT NULL DEFAULT '',
  city VARCHAR(160) NOT NULL DEFAULT '',
  star_category VARCHAR(20) NOT NULL DEFAULT '',
  star_rating VARCHAR(20) NOT NULL DEFAULT '',
  room_type VARCHAR(160) NOT NULL DEFAULT '',
  room_type_id VARCHAR(64) NOT NULL DEFAULT '',
  child_policy TEXT NULL,
  max_occupancy VARCHAR(60) NOT NULL DEFAULT '',
  address TEXT NULL,
  google_maps_link VARCHAR(500) NOT NULL DEFAULT '',
  visibility VARCHAR(60) NOT NULL DEFAULT '',
  notes_visibility VARCHAR(20) NOT NULL DEFAULT '',
  internal_notes TEXT NULL,
  breakfast_included TINYINT(1) NOT NULL DEFAULT 0,
  halal_breakfast TINYINT(1) NOT NULL DEFAULT 0,
  connecting_rooms TINYINT(1) NOT NULL DEFAULT 0,
  extra_bed TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_package (package_id, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Step 6 - one row per package room type
CREATE TABLE IF NOT EXISTS tbl_package_room_types (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  package_id INT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  name VARCHAR(120) NOT NULL DEFAULT '',
  max_occupancy VARCHAR(60) NOT NULL DEFAULT '',
  description TEXT NULL,
  PRIMARY KEY (id),
  KEY idx_package (package_id, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Step 11 - one row per frontend FAQ
CREATE TABLE IF NOT EXISTS tbl_package_faqs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  package_id INT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  question VARCHAR(555) NOT NULL DEFAULT '',
  answer LONGTEXT NULL,
  visibility VARCHAR(40) NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  KEY idx_package (package_id, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
