-- Swiss Knife: legacy tables the Master panel tools read/write.
-- Every statement is additive (CREATE TABLE IF NOT EXISTS) and mirrors the
-- schemas used by fz1/admin-hero-ads.php, components/master_package_tagger.php,
-- components/careers_helper.php and migrations/migrate_master.php.
--
-- Run once against the shared legacy database:
--   mysql -h 127.0.0.1 -P 3304 -u root fayyaz_new < scripts/migrate-swiss-knife-tables.sql

CREATE TABLE IF NOT EXISTS `tbl_blog_comments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `post_id` INT NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(100) NOT NULL,
  `comment` TEXT NOT NULL,
  `status` VARCHAR(20) DEFAULT 'pending',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_post_id` (`post_id`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_tour_comments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `package_slug` VARCHAR(200) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(100) NOT NULL DEFAULT '',
  `comment` TEXT NOT NULL,
  `status` VARCHAR(20) DEFAULT 'pending',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_package_slug` (`package_slug`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_package_tags` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `slug` VARCHAR(120) NOT NULL,
  `label` VARCHAR(160) NOT NULL,
  `category` VARCHAR(40) NOT NULL DEFAULT 'theme',
  `icon` VARCHAR(120) NOT NULL DEFAULT '',
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_slug` (`slug`),
  KEY `idx_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_package_inclusions` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `slug` VARCHAR(120) NOT NULL,
  `label` VARCHAR(160) NOT NULL,
  `icon` VARCHAR(120) NOT NULL DEFAULT '',
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_package_tag_map` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `package_id` INT NOT NULL,
  `tag_id` INT UNSIGNED NOT NULL,
  UNIQUE KEY `uq_package_tag` (`package_id`, `tag_id`),
  KEY `idx_tag_id` (`tag_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_package_inclusion_map` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `package_id` INT NOT NULL,
  `inclusion_id` INT UNSIGNED NOT NULL,
  UNIQUE KEY `uq_package_inclusion` (`package_id`, `inclusion_id`),
  KEY `idx_inclusion_id` (`inclusion_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_consultants` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(160) NOT NULL,
  `email` VARCHAR(190) NOT NULL DEFAULT '',
  `code` VARCHAR(60) NOT NULL,
  `discount_sgd` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `discount_type` VARCHAR(20) NOT NULL DEFAULT 'fixed',
  `applicable_packages` TEXT,
  `valid_from` DATE DEFAULT NULL,
  `valid_to` DATE DEFAULT NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_job_postings` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `slug` VARCHAR(190) NOT NULL,
  `title` VARCHAR(255) NOT NULL DEFAULT '',
  `department` VARCHAR(128) NOT NULL DEFAULT '',
  `location` VARCHAR(128) NOT NULL DEFAULT 'Singapore',
  `job_type` VARCHAR(64) NOT NULL DEFAULT 'Full-time',
  `salary` VARCHAR(64) NOT NULL DEFAULT '',
  `salary_currency` VARCHAR(8) NOT NULL DEFAULT 'SGD',
  `experience` VARCHAR(128) NOT NULL DEFAULT '',
  `education` VARCHAR(128) NOT NULL DEFAULT '',
  `description` TEXT,
  `responsibilities` TEXT,
  `requirements` TEXT,
  `application_ends` DATE DEFAULT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'open',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_slug` (`slug`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_job_applications` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `job_id` INT UNSIGNED DEFAULT NULL,
  `job_title` VARCHAR(255) NOT NULL DEFAULT '',
  `parsed_role` VARCHAR(160) NOT NULL DEFAULT '',
  `name` VARCHAR(255) NOT NULL DEFAULT '',
  `email` VARCHAR(255) NOT NULL DEFAULT '',
  `phone` VARCHAR(64) NOT NULL DEFAULT '',
  `cv_path` VARCHAR(512) NOT NULL DEFAULT '',
  `cover_letter` TEXT,
  `status` VARCHAR(32) NOT NULL DEFAULT 'new',
  `ip_address` VARCHAR(64) NOT NULL DEFAULT '',
  `user_agent` VARCHAR(512) NOT NULL DEFAULT '',
  `submitted_at` DATETIME NOT NULL,
  KEY `idx_job_id` (`job_id`),
  KEY `idx_status` (`status`),
  KEY `idx_submitted` (`submitted_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Homepage hero + card CTA + promotions (read by the public site)
-- ---------------------------------------------------------------------------

-- fz_card_cta_helper.php — package card CTA mode (whatsapp | email).
CREATE TABLE IF NOT EXISTS `tbl_site_ui_settings` (
  `setting_key` VARCHAR(64) NOT NULL,
  `setting_value` TEXT DEFAULT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- homepage_promo_banner_helper.php — classic slider vs full-bleed banners.
CREATE TABLE IF NOT EXISTS `tbl_homepage_hero_settings` (
  `id` TINYINT NOT NULL DEFAULT 1,
  `mode` VARCHAR(32) NOT NULL DEFAULT 'packages',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_homepage_promo_banners` (
  `id` VARCHAR(64) NOT NULL,
  `title` VARCHAR(255) NOT NULL DEFAULT '',
  `subtitle` TEXT DEFAULT NULL,
  `image_url` VARCHAR(500) NOT NULL DEFAULT '',
  `link_url` VARCHAR(500) NOT NULL DEFAULT '/',
  `cta_text` VARCHAR(100) NOT NULL DEFAULT 'Explore',
  `status` VARCHAR(20) NOT NULL DEFAULT 'active',
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_status_sort` (`status`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_homepage_featured_ads` (
  `id` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `selected_slugs` MEDIUMTEXT NOT NULL,
  `selected_packages` MEDIUMTEXT NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- price_offer_helper.php — the site reads promotions from `payload` JSON only.
-- Rows written by this admin use the id prefix `ftadmin_promo_<id>`.
CREATE TABLE IF NOT EXISTS `tbl_promotions` (
  `id` VARCHAR(64) NOT NULL,
  `promo_type` VARCHAR(32) NOT NULL DEFAULT 'package',
  `title` VARCHAR(255) NOT NULL DEFAULT '',
  `slug` VARCHAR(190) NOT NULL DEFAULT '',
  `status` VARCHAR(20) NOT NULL DEFAULT 'active',
  `discount_type` VARCHAR(20) NOT NULL DEFAULT 'percentage',
  `value` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `valid_from` VARCHAR(20) NOT NULL DEFAULT '',
  `valid_to` VARCHAR(20) NOT NULL DEFAULT '',
  `payload` LONGTEXT NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_status` (`status`),
  KEY `idx_slug` (`slug`),
  KEY `idx_promo_type` (`promo_type`),
  KEY `idx_sort` (`sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `tbl_homepage_hero_settings` (`id`, `mode`) VALUES (1, 'packages');

