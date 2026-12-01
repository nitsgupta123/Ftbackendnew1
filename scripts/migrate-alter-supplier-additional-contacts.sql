-- Add additional points of contact (JSON array) for suppliers
-- Each entry: { "name": "...", "email": "...", "contact_number": "..." }
-- Idempotent: safe to run multiple times

USE fayyaz_new;

SET @has_additional_contacts := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = 'fayyaz_new'
    AND TABLE_NAME = 'suppliers'
    AND COLUMN_NAME = 'additional_contacts'
);

SET @sql_additional_contacts := IF(
  @has_additional_contacts = 0,
  'ALTER TABLE suppliers ADD COLUMN additional_contacts JSON NULL COMMENT ''Additional points of contact: [{name, email, contact_number}]'' AFTER contact_number',
  'SELECT ''additional_contacts already exists'' AS message'
);
PREPARE stmt FROM @sql_additional_contacts;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
