-- Add WhatsApp number under supplier point of contact
-- Idempotent: safe to run multiple times

USE fayyaz_new;

SET @has_whatsapp_number := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = 'fayyaz_new'
    AND TABLE_NAME = 'suppliers'
    AND COLUMN_NAME = 'whatsapp_number'
);

SET @sql_whatsapp_number := IF(
  @has_whatsapp_number = 0,
  'ALTER TABLE suppliers ADD COLUMN whatsapp_number VARCHAR(100) NULL COMMENT ''WhatsApp number for the point of contact'' AFTER contact_person',
  'SELECT ''whatsapp_number already exists'' AS message'
);
PREPARE stmt FROM @sql_whatsapp_number;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
