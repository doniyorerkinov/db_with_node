-- ============================================================
-- DOMAIN 3: WAREHOUSE & INVENTORY
-- ============================================================

CREATE TABLE IF NOT EXISTS warehouses (
  id           SERIAL PRIMARY KEY,
  code         VARCHAR(20)  NOT NULL UNIQUE,
  name         VARCHAR(150) NOT NULL,
  city_id      INT          REFERENCES cities(id),
  address      VARCHAR(300),
  phone        VARCHAR(30),
  email        VARCHAR(150),
  manager_name VARCHAR(100),
  is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS warehouse_zones (
  id           SERIAL PRIMARY KEY,
  warehouse_id INT          NOT NULL REFERENCES warehouses(id),
  code         VARCHAR(20)  NOT NULL,
  name         VARCHAR(100) NOT NULL,
  zone_type    VARCHAR(30)  NOT NULL, -- 'RECEIVING','STORAGE','PICKING','SHIPPING','RETURNS'
  is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
  UNIQUE (warehouse_id, code)
);
CREATE INDEX idx_zones_warehouse ON warehouse_zones(warehouse_id);

CREATE TABLE IF NOT EXISTS warehouse_locations (
  id           SERIAL PRIMARY KEY,
  zone_id      INT          NOT NULL REFERENCES warehouse_zones(id),
  code         VARCHAR(30)  NOT NULL,  -- e.g. A-01-02-03 (aisle-row-col-level)
  aisle        VARCHAR(10),
  row_num      SMALLINT,
  col_num      SMALLINT,
  level_num    SMALLINT,
  max_weight   NUMERIC(8,2),
  is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
  UNIQUE (zone_id, code)
);
CREATE INDEX idx_locations_zone ON warehouse_locations(zone_id);

CREATE TABLE IF NOT EXISTS inventory (
  id              SERIAL PRIMARY KEY,
  variant_id      INT          NOT NULL REFERENCES product_variants(id),
  location_id     INT          NOT NULL REFERENCES warehouse_locations(id),
  qty_on_hand     INT          NOT NULL DEFAULT 0 CHECK (qty_on_hand >= 0),
  qty_reserved    INT          NOT NULL DEFAULT 0 CHECK (qty_reserved >= 0),
  qty_available   INT GENERATED ALWAYS AS (qty_on_hand - qty_reserved) STORED,
  last_counted_at TIMESTAMPTZ,
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (variant_id, location_id)
);
CREATE INDEX idx_inventory_variant  ON inventory(variant_id);
CREATE INDEX idx_inventory_location ON inventory(location_id);
CREATE INDEX idx_inventory_qty      ON inventory(qty_available);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id              BIGSERIAL    PRIMARY KEY,
  variant_id      INT          NOT NULL REFERENCES product_variants(id),
  from_location_id INT         REFERENCES warehouse_locations(id),
  to_location_id  INT          REFERENCES warehouse_locations(id),
  movement_type   VARCHAR(30)  NOT NULL, -- 'RECEIVE','PICK','SHIP','TRANSFER','ADJUST','RETURN','COUNT'
  qty             INT          NOT NULL,
  reference_type  VARCHAR(50),           -- 'purchase_order','sales_order','adjustment'
  reference_id    BIGINT,
  notes           VARCHAR(500),
  performed_by    INT,                   -- employee_id FK added later
  performed_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_movements_variant  ON inventory_movements(variant_id);
CREATE INDEX idx_movements_type     ON inventory_movements(movement_type);
CREATE INDEX idx_movements_date     ON inventory_movements(performed_at);
CREATE INDEX idx_movements_ref      ON inventory_movements(reference_type, reference_id);

CREATE TABLE IF NOT EXISTS inventory_adjustments (
  id           SERIAL PRIMARY KEY,
  variant_id   INT          NOT NULL REFERENCES product_variants(id),
  location_id  INT          NOT NULL REFERENCES warehouse_locations(id),
  reason       VARCHAR(100) NOT NULL, -- 'DAMAGE','THEFT','COUNT_CORRECTION','EXPIRY'
  qty_before   INT          NOT NULL,
  qty_after    INT          NOT NULL,
  qty_delta    INT GENERATED ALWAYS AS (qty_after - qty_before) STORED,
  approved_by  INT,
  notes        TEXT,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_adjustments_variant ON inventory_adjustments(variant_id);
CREATE INDEX idx_adjustments_date    ON inventory_adjustments(created_at);

CREATE TABLE IF NOT EXISTS inventory_counts (
  id              SERIAL PRIMARY KEY,
  warehouse_id    INT          NOT NULL REFERENCES warehouses(id),
  count_type      VARCHAR(20)  NOT NULL DEFAULT 'CYCLE', -- 'CYCLE','FULL','SPOT'
  status          VARCHAR(20)  NOT NULL DEFAULT 'PLANNED', -- 'PLANNED','IN_PROGRESS','COMPLETED'
  started_at      TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,
  created_by      INT,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_counts_warehouse ON inventory_counts(warehouse_id);
CREATE INDEX idx_counts_status    ON inventory_counts(status);

CREATE TABLE IF NOT EXISTS inventory_count_items (
  id            BIGSERIAL    PRIMARY KEY,
  count_id      INT          NOT NULL REFERENCES inventory_counts(id),
  variant_id    INT          NOT NULL REFERENCES product_variants(id),
  location_id   INT          NOT NULL REFERENCES warehouse_locations(id),
  qty_system    INT          NOT NULL DEFAULT 0,
  qty_counted   INT,
  qty_variance  INT GENERATED ALWAYS AS (COALESCE(qty_counted, 0) - qty_system) STORED,
  counted_by    INT,
  counted_at    TIMESTAMPTZ
);
CREATE INDEX idx_count_items_count   ON inventory_count_items(count_id);
CREATE INDEX idx_count_items_variant ON inventory_count_items(variant_id);
