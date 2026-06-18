-- ============================================================
-- DOMAIN 4: SUPPLIERS & PURCHASING
-- ============================================================

CREATE TABLE IF NOT EXISTS suppliers (
  id             SERIAL PRIMARY KEY,
  code           VARCHAR(20)  NOT NULL UNIQUE,
  name           VARCHAR(200) NOT NULL,
  country_id     INT          REFERENCES countries(id),
  city_id        INT          REFERENCES cities(id),
  address        VARCHAR(300),
  phone          VARCHAR(30),
  email          VARCHAR(150),
  website        VARCHAR(255),
  payment_terms  SMALLINT     NOT NULL DEFAULT 30, -- days
  currency_id    INT          REFERENCES currencies(id),
  tax_number     VARCHAR(50),
  rating         SMALLINT     CHECK (rating BETWEEN 1 AND 5),
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_suppliers_country ON suppliers(country_id);

CREATE TABLE IF NOT EXISTS supplier_contacts (
  id           SERIAL PRIMARY KEY,
  supplier_id  INT          NOT NULL REFERENCES suppliers(id),
  name         VARCHAR(100) NOT NULL,
  position     VARCHAR(100),
  phone        VARCHAR(30),
  email        VARCHAR(150),
  is_primary   BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_supplier_contacts_supplier ON supplier_contacts(supplier_id);

CREATE TABLE IF NOT EXISTS supplier_products (
  id              SERIAL PRIMARY KEY,
  supplier_id     INT          NOT NULL REFERENCES suppliers(id),
  variant_id      INT          NOT NULL REFERENCES product_variants(id),
  supplier_sku    VARCHAR(100),
  unit_cost       NUMERIC(12,2) NOT NULL,
  min_order_qty   INT          NOT NULL DEFAULT 1,
  lead_time_days  SMALLINT     NOT NULL DEFAULT 14,
  is_preferred    BOOLEAN      NOT NULL DEFAULT FALSE,
  is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (supplier_id, variant_id)
);
CREATE INDEX idx_supplier_products_supplier ON supplier_products(supplier_id);
CREATE INDEX idx_supplier_products_variant  ON supplier_products(variant_id);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id              SERIAL PRIMARY KEY,
  po_number       VARCHAR(30)  NOT NULL UNIQUE,
  supplier_id     INT          NOT NULL REFERENCES suppliers(id),
  warehouse_id    INT          NOT NULL REFERENCES warehouses(id),
  currency_id     INT          NOT NULL REFERENCES currencies(id),
  status          VARCHAR(20)  NOT NULL DEFAULT 'DRAFT', -- 'DRAFT','SENT','CONFIRMED','PARTIAL','RECEIVED','CANCELLED'
  total_amount    NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_amount      NUMERIC(14,2) NOT NULL DEFAULT 0,
  notes           TEXT,
  expected_date   DATE,
  ordered_by      INT,
  ordered_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_po_supplier   ON purchase_orders(supplier_id);
CREATE INDEX idx_po_warehouse  ON purchase_orders(warehouse_id);
CREATE INDEX idx_po_status     ON purchase_orders(status);
CREATE INDEX idx_po_created    ON purchase_orders(created_at);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id              BIGSERIAL    PRIMARY KEY,
  po_id           INT          NOT NULL REFERENCES purchase_orders(id),
  variant_id      INT          NOT NULL REFERENCES product_variants(id),
  qty_ordered     INT          NOT NULL CHECK (qty_ordered > 0),
  qty_received    INT          NOT NULL DEFAULT 0,
  unit_cost       NUMERIC(12,2) NOT NULL,
  total_cost      NUMERIC(14,2) GENERATED ALWAYS AS (qty_ordered * unit_cost) STORED,
  notes           VARCHAR(300)
);
CREATE INDEX idx_po_items_po      ON purchase_order_items(po_id);
CREATE INDEX idx_po_items_variant ON purchase_order_items(variant_id);

CREATE TABLE IF NOT EXISTS purchase_receipts (
  id              SERIAL PRIMARY KEY,
  receipt_number  VARCHAR(30)  NOT NULL UNIQUE,
  po_id           INT          NOT NULL REFERENCES purchase_orders(id),
  warehouse_id    INT          NOT NULL REFERENCES warehouses(id),
  status          VARCHAR(20)  NOT NULL DEFAULT 'COMPLETE', -- 'COMPLETE','PARTIAL','REJECTED'
  notes           TEXT,
  received_by     INT,
  received_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_receipts_po        ON purchase_receipts(po_id);
CREATE INDEX idx_receipts_warehouse ON purchase_receipts(warehouse_id);
CREATE INDEX idx_receipts_date      ON purchase_receipts(received_at);

CREATE TABLE IF NOT EXISTS purchase_receipt_items (
  id              BIGSERIAL    PRIMARY KEY,
  receipt_id      INT          NOT NULL REFERENCES purchase_receipts(id),
  po_item_id      BIGINT       NOT NULL REFERENCES purchase_order_items(id),
  variant_id      INT          NOT NULL REFERENCES product_variants(id),
  location_id     INT          REFERENCES warehouse_locations(id),
  qty_received    INT          NOT NULL CHECK (qty_received > 0),
  qty_rejected    INT          NOT NULL DEFAULT 0,
  rejection_reason VARCHAR(200)
);
CREATE INDEX idx_receipt_items_receipt ON purchase_receipt_items(receipt_id);
CREATE INDEX idx_receipt_items_variant ON purchase_receipt_items(variant_id);
