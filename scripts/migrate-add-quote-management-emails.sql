-- Add management CC/BCC fields for supplier quote emails
USE fayyaz_new;

-- MySQL 8 has no "ADD COLUMN IF NOT EXISTS", so add each column conditionally.
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'admin_settings'
      AND COLUMN_NAME = 'quote_cc_emails') = 0,
  'ALTER TABLE admin_settings ADD COLUMN quote_cc_emails VARCHAR(1000) NOT NULL DEFAULT '''' AFTER maintenance_mode',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'admin_settings'
      AND COLUMN_NAME = 'quote_bcc_emails') = 0,
  'ALTER TABLE admin_settings ADD COLUMN quote_bcc_emails VARCHAR(1000) NOT NULL DEFAULT '''' AFTER quote_cc_emails',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
