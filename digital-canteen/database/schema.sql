-- ============================================================================
-- Digital Canteen Management System — MySQL 8.0+ Database Schema
-- ============================================================================

CREATE DATABASE IF NOT EXISTS digital_canteen
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE digital_canteen;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS order_status_history;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS daily_token_counters;
DROP TABLE IF EXISTS menu_items;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. Users (Students, Kitchen Staff, Admins)
-- ----------------------------------------------------------------------------
CREATE TABLE users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('STUDENT', 'KITCHEN', 'ADMIN') NOT NULL DEFAULT 'STUDENT',
  phone         VARCHAR(20) NULL,
  roll_no       VARCHAR(30) NULL,
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_roll_no (roll_no),
  KEY idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Menu Categories
-- ----------------------------------------------------------------------------
CREATE TABLE categories (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(60) NOT NULL,
  slug       VARCHAR(60) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active  TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_categories_name (name),
  UNIQUE KEY uq_categories_slug (slug),
  KEY idx_categories_sort (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Menu Items (with Stock & Low-Stock Threshold)
-- ----------------------------------------------------------------------------
CREATE TABLE menu_items (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id         INT UNSIGNED NOT NULL,
  name                VARCHAR(120) NOT NULL,
  description         VARCHAR(500) NULL,
  price               DECIMAL(10, 2) NOT NULL,
  stock_qty           INT NOT NULL DEFAULT 0,
  low_stock_threshold INT NOT NULL DEFAULT 5,
  is_available        TINYINT(1) NOT NULL DEFAULT 1,
  is_veg              TINYINT(1) NOT NULL DEFAULT 1,
  image_url           VARCHAR(500) NULL,
  prep_time_mins      TINYINT UNSIGNED NOT NULL DEFAULT 10,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_menu_category_name (category_id, name),
  KEY idx_menu_category (category_id),
  KEY idx_menu_available_stock (is_available, stock_qty),
  CONSTRAINT chk_menu_price_positive CHECK (price > 0),
  CONSTRAINT chk_menu_stock_nonneg CHECK (stock_qty >= 0),
  CONSTRAINT chk_menu_low_threshold_nonneg CHECK (low_stock_threshold >= 0),
  CONSTRAINT fk_menu_category
    FOREIGN KEY (category_id) REFERENCES categories(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Daily Token Counters (atomic per-day sequential tokens: T-001, T-002...)
-- ----------------------------------------------------------------------------
CREATE TABLE daily_token_counters (
  token_date DATE PRIMARY KEY,
  last_seq   INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Orders
-- ----------------------------------------------------------------------------
CREATE TABLE orders (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      INT UNSIGNED NOT NULL,
  token_number VARCHAR(20) NOT NULL,
  order_date   DATE NOT NULL,
  status       ENUM('PLACED', 'PREPARING', 'READY', 'COLLECTED') NOT NULL DEFAULT 'PLACED',
  subtotal     DECIMAL(10, 2) NOT NULL,
  tax_amount   DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(10, 2) NOT NULL,
  notes        VARCHAR(300) NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_order_date_token (order_date, token_number),
  KEY idx_orders_user_created (user_id, created_at),
  KEY idx_orders_status_created (status, created_at),
  KEY idx_orders_date (order_date),
  CONSTRAINT chk_order_amounts_nonneg CHECK (subtotal >= 0 AND tax_amount >= 0 AND total_amount >= 0),
  CONSTRAINT fk_orders_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Order Items (stores name & price snapshots for accurate history/reports)
-- ----------------------------------------------------------------------------
CREATE TABLE order_items (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id            INT UNSIGNED NOT NULL,
  menu_item_id        INT UNSIGNED NOT NULL,
  item_name_snapshot  VARCHAR(120) NOT NULL,
  unit_price_snapshot DECIMAL(10, 2) NOT NULL,
  quantity            INT UNSIGNED NOT NULL,
  line_total          DECIMAL(10, 2) NOT NULL,
  KEY idx_order_items_order (order_id),
  KEY idx_order_items_menu (menu_item_id),
  CONSTRAINT chk_order_item_qty_positive CHECK (quantity > 0),
  CONSTRAINT chk_order_item_price_nonneg CHECK (unit_price_snapshot >= 0 AND line_total >= 0),
  CONSTRAINT fk_order_items_order
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_order_items_menu
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Simulated Payments (one payment record per order; no raw card data)
-- ----------------------------------------------------------------------------
CREATE TABLE payments (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id       INT UNSIGNED NOT NULL,
  method         ENUM('UPI', 'CARD', 'CASH') NOT NULL,
  amount         DECIMAL(10, 2) NOT NULL,
  status         ENUM('PAID', 'PENDING') NOT NULL,
  reference_code VARCHAR(64) NOT NULL,
  payer_hint     VARCHAR(80) NULL,
  paid_at        TIMESTAMP NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_payments_order (order_id),
  UNIQUE KEY uq_payments_reference (reference_code),
  CONSTRAINT chk_payment_amount_nonneg CHECK (amount >= 0),
  CONSTRAINT fk_payments_order
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. Order Status Audit History
-- ----------------------------------------------------------------------------
CREATE TABLE order_status_history (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id   INT UNSIGNED NOT NULL,
  status     ENUM('PLACED', 'PREPARING', 'READY', 'COLLECTED') NOT NULL,
  changed_by INT UNSIGNED NOT NULL,
  changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_status_hist_order (order_id, changed_at),
  CONSTRAINT fk_status_hist_order
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_status_hist_user
    FOREIGN KEY (changed_by) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
