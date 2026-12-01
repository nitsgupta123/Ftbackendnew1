USE fayyaz_new;

ALTER TABLE admin_users
  MODIFY COLUMN role VARCHAR(60) NOT NULL DEFAULT 'admin';
