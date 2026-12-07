-- Fixed Departure: each departure month belongs to a season (Low / High / Peak / additional)
-- Idempotent: safe to run multiple times

USE fayyaz_new;

SET @has_season := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = 'fayyaz_new'
    AND TABLE_NAME = 'package_section_pricing_departure_months'
    AND COLUMN_NAME = 'season'
);

SET @sql_season := IF(
  @has_season = 0,
  'ALTER TABLE package_section_pricing_departure_months ADD COLUMN season VARCHAR(80) NULL COMMENT ''Season this month of departure dates is sold under'' AFTER month',
  'SELECT ''season already exists'' AS message'
);
PREPARE stmt FROM @sql_season;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
