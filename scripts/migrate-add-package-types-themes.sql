-- Package Type and Package Themes catalogs (Packages → Settings)
-- Idempotent: safe to run multiple times

USE fayyaz_new;

CREATE TABLE IF NOT EXISTS package_types (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL,
  description TEXT NULL,
  display_order INT NOT NULL DEFAULT 0,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_by VARCHAR(255) NULL,
  updated_by VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_package_types_name (name),
  UNIQUE KEY uq_package_types_slug (slug),
  KEY idx_package_types_status (status),
  KEY idx_package_types_display_order (display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS package_themes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL,
  description TEXT NULL,
  display_order INT NOT NULL DEFAULT 0,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_by VARCHAR(255) NULL,
  updated_by VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_package_themes_name (name),
  UNIQUE KEY uq_package_themes_slug (slug),
  KEY idx_package_themes_status (status),
  KEY idx_package_themes_display_order (display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tour types shown on fayyaztravels.com package cards and /tour-type/ pages.
INSERT IGNORE INTO package_types (name, slug, description, display_order, status, created_by, updated_by)
VALUES
  ('Private Tour', 'private-tour', 'Private touring for one booking party.', 1, 'active', 'System', 'System'),
  ('Shared Tour (SIC)', 'shared-tour-sic', 'Seat-in-coach touring shared with other travellers.', 2, 'active', 'System', 'System'),
  ('Group Tour', 'group-tour', 'Group departure shown on the website.', 3, 'active', 'System', 'System'),
  ('Small Group Tour', 'small-group-tour', 'Small group departure shown on the website.', 4, 'active', 'System', 'System'),
  ('Fixed Departure', 'fixed-departure', 'Travel on set departure dates.', 5, 'active', 'System', 'System'),
  ('Guaranteed Departure', 'guaranteed-departure', 'Departure that runs once a minimum group is met.', 6, 'active', 'System', 'System'),
  ('Guided Tour', 'guided-tour', 'Tour led by a guide.', 7, 'active', 'System', 'System'),
  ('Escorted Tour', 'escorted-tour', 'Escorted group touring.', 8, 'active', 'System', 'System'),
  ('Tailor-Made Tour', 'tailor-made-tour', 'Itinerary built around the traveller.', 9, 'active', 'System', 'System'),
  ('Self-Drive Tour', 'self-drive-tour', 'Travellers drive the route themselves.', 10, 'active', 'System', 'System'),
  ('Day Tour', 'day-tour', 'A tour completed in one day.', 11, 'active', 'System', 'System'),
  ('Multi-Day Tour', 'multi-day-tour', 'A tour that runs across multiple days.', 12, 'active', 'System', 'System');

-- Themes shown on the homepage and /tour-theme/ pages, including Solo Tours.
INSERT IGNORE INTO package_themes (name, slug, description, display_order, status, created_by, updated_by)
VALUES
  ('Halal-Friendly', 'halal-friendly', 'Halal-friendly travel.', 1, 'active', 'System', 'System'),
  ('Honeymoon', 'honeymoon', 'Honeymoon and romantic travel.', 2, 'active', 'System', 'System'),
  ('Couples', 'couples', 'Trips planned for couples.', 3, 'active', 'System', 'System'),
  ('Family Friendly', 'family-friendly', 'Trips suited to families.', 4, 'active', 'System', 'System'),
  ('Solo Tours', 'solo-tours', 'Shown on the Solo Tours page.', 5, 'active', 'System', 'System'),
  ('Luxury', 'luxury', 'Premium and high-end travel.', 6, 'active', 'System', 'System'),
  ('Adventure', 'adventure', 'Active and outdoor trips.', 7, 'active', 'System', 'System'),
  ('Nature & Scenic', 'nature-and-scenic', 'Scenery and nature-led trips.', 8, 'active', 'System', 'System'),
  ('Wildlife', 'wildlife', 'Wildlife encounters.', 9, 'active', 'System', 'System'),
  ('Walking & Hiking', 'walking-and-hiking', 'Walking and hiking trips.', 10, 'active', 'System', 'System'),
  ('Beach & Island', 'beach-and-island', 'Beach and island holidays.', 11, 'active', 'System', 'System'),
  ('Cruise', 'cruise', 'Cruise departures.', 12, 'active', 'System', 'System'),
  ('Cultural & Heritage', 'cultural-and-heritage', 'Culture and heritage travel.', 13, 'active', 'System', 'System'),
  ('Cuisine & Food', 'cuisine-and-food', 'Food-led trips.', 14, 'active', 'System', 'System'),
  ('Shopping', 'shopping', 'Shopping-led trips.', 15, 'active', 'System', 'System'),
  ('Photography', 'photography', 'Photography-led trips.', 16, 'active', 'System', 'System'),
  ('Wellness & Spa', 'wellness-and-spa', 'Spa and wellness travel.', 17, 'active', 'System', 'System'),
  ('Religious & Pilgrimage', 'religious-and-pilgrimage', 'Religious and pilgrimage travel.', 18, 'active', 'System', 'System'),
  ('Multi-Country Tours', 'multi-country-tours', 'Itineraries that cross more than one country.', 19, 'active', 'System', 'System'),
  ('Safari', 'safari', 'Safari itineraries.', 20, 'active', 'System', 'System'),
  ('Rail Journeys', 'rail-journeys', 'Rail-based itineraries.', 21, 'active', 'System', 'System'),
  ('Road Trips', 'road-trips', 'Road-trip itineraries.', 22, 'active', 'System', 'System'),
  ('Cherry Blossom', 'cherry-blossom', 'Cherry blossom season travel.', 23, 'active', 'System', 'System'),
  ('Northern Lights', 'northern-lights', 'Northern lights travel.', 24, 'active', 'System', 'System'),
  ('Winter & Snow', 'winter-and-snow', 'Winter and snow travel.', 25, 'active', 'System', 'System');

-- Earlier placeholder lists are not the labels used on the website.
UPDATE package_types
SET status = 'inactive', updated_by = 'System'
WHERE slug IN ('leisure', 'adventure', 'safari', 'honeymoon', 'family', 'cruise', 'mice');

UPDATE package_themes
SET status = 'inactive', updated_by = 'System'
WHERE slug IN ('family-holidays', 'beach', 'cultural', 'wellness', 'city-break', 'festival');

UPDATE package_themes
SET display_order = CASE slug
  WHEN 'halal-friendly' THEN 1
  WHEN 'honeymoon' THEN 2
  WHEN 'couples' THEN 3
  WHEN 'family-friendly' THEN 4
  WHEN 'solo-tours' THEN 5
  WHEN 'luxury' THEN 6
  WHEN 'adventure' THEN 7
  WHEN 'nature-and-scenic' THEN 8
  WHEN 'wildlife' THEN 9
  WHEN 'walking-and-hiking' THEN 10
  WHEN 'beach-and-island' THEN 11
  WHEN 'cruise' THEN 12
  WHEN 'cultural-and-heritage' THEN 13
  WHEN 'cuisine-and-food' THEN 14
  WHEN 'shopping' THEN 15
  WHEN 'photography' THEN 16
  WHEN 'wellness-and-spa' THEN 17
  WHEN 'religious-and-pilgrimage' THEN 18
  WHEN 'multi-country-tours' THEN 19
  WHEN 'safari' THEN 20
  WHEN 'rail-journeys' THEN 21
  WHEN 'road-trips' THEN 22
  WHEN 'cherry-blossom' THEN 23
  WHEN 'northern-lights' THEN 24
  WHEN 'winter-and-snow' THEN 25
  ELSE display_order
END
WHERE slug IN (
  'halal-friendly', 'honeymoon', 'couples', 'family-friendly', 'solo-tours', 'luxury',
  'adventure', 'nature-and-scenic', 'wildlife', 'walking-and-hiking', 'beach-and-island',
  'cruise', 'cultural-and-heritage', 'cuisine-and-food', 'shopping', 'photography',
  'wellness-and-spa', 'religious-and-pilgrimage', 'multi-country-tours', 'safari',
  'rail-journeys', 'road-trips', 'cherry-blossom', 'northern-lights', 'winter-and-snow'
);
