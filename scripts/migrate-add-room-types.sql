-- Central room type management (Settings -> Room Types).
-- Run once against the admin database, e.g.
--   npm run db:migrate:room-types

CREATE DATABASE IF NOT EXISTS fayyaz_new
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE fayyaz_new;

CREATE TABLE IF NOT EXISTS tbl_room_types (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  max_adults TINYINT UNSIGNED NOT NULL DEFAULT 2,
  max_children TINYINT UNSIGNED NOT NULL DEFAULT 0,
  max_occupancy TINYINT UNSIGNED NOT NULL DEFAULT 2,
  room_size VARCHAR(60) NULL,
  bed_configuration VARCHAR(160) NULL,
  connecting_rooms ENUM('yes','no','on_request') NOT NULL DEFAULT 'on_request',
  child_sharing_bed ENUM('yes','no','on_request') NOT NULL DEFAULT 'yes',
  single_supplement ENUM('yes','no','on_request') NOT NULL DEFAULT 'no',
  description TEXT NULL,
  display_order INT NOT NULL DEFAULT 0,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_by VARCHAR(160) NULL,
  updated_by VARCHAR(160) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_room_type_name (name),
  KEY idx_room_type_status_order (status, display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO tbl_room_types
  (name, max_adults, max_children, max_occupancy, room_size, bed_configuration,
   connecting_rooms, child_sharing_bed, single_supplement, description, display_order, status, created_by)
VALUES
  ('Single Room', 1, 0, 1, NULL, '1 single bed', 'no', 'no', 'yes',
   'Solo travellers. Single room supplement applies unless the package waives it.', 1, 'active', 'migration'),
  ('Double or Twin Room', 2, 1, 3, NULL, '1 double bed or 2 twin beds', 'yes', 'yes', 'no',
   'Two adults sharing. One child may share with a bed on request.', 2, 'active', 'migration'),
  ('Triple Room', 3, 1, 4, NULL, '1 double bed + 1 single bed', 'yes', 'yes', 'no',
   'Three adults, or two adults with one child.', 3, 'active', 'migration'),
  ('Quad or Family Room', 4, 2, 6, NULL, '2 double beds or 1 double + 2 singles', 'on_request', 'yes', 'no',
   'Families. Availability is always on request.', 4, 'active', 'migration')
ON DUPLICATE KEY UPDATE name = VALUES(name);
