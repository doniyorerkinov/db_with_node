-- ============================================================
-- DOMAIN 7: LOGISTICS & SHIPPING
-- ============================================================

CREATE TABLE IF NOT EXISTS carriers (
  id           SERIAL PRIMARY KEY,
  code         VARCHAR(20)  NOT NULL UNIQUE,
  name         VARCHAR(100) NOT NULL,
  website      VARCHAR(255),
  phone        VARCHAR(30),
  is_active    BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS shipping_methods (
  id              SERIAL PRIMARY KEY,
  carrier_id      INT          NOT NULL REFERENCES carriers(id),
  code            VARCHAR(30)  NOT NULL UNIQUE,
  name            VARCHAR(100) NOT NULL,
  delivery_days_min SMALLINT   NOT NULL DEFAULT 1,
  delivery_days_max SMALLINT   NOT NULL DEFAULT 7,
  base_cost       NUMERIC(10,2) NOT NULL DEFAULT 0,
  cost_per_kg     NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_active       BOOLEAN      NOT NULL DEFAULT TRUE
);
CREATE INDEX idx_shipping_methods_carrier ON shipping_methods(carrier_id);

CREATE TABLE IF NOT EXISTS shipments (
  id                 BIGSERIAL    PRIMARY KEY,
  shipment_number    VARCHAR(30)  NOT NULL UNIQUE,
  order_id           BIGINT       NOT NULL REFERENCES sales_orders(id),
  warehouse_id       INT          NOT NULL REFERENCES warehouses(id),
  carrier_id         INT          NOT NULL REFERENCES carriers(id),
  shipping_method_id INT          NOT NULL REFERENCES shipping_methods(id),
  tracking_number    VARCHAR(100),
  status             VARCHAR(20)  NOT NULL DEFAULT 'PREPARING',
  -- 'PREPARING','PICKED','PACKED','DISPATCHED','IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERED','FAILED','RETURNED'
  weight_kg          NUMERIC(8,3),
  shipping_cost      NUMERIC(10,2),
  estimated_delivery DATE,
  actual_delivery    TIMESTAMPTZ,
  created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_shipments_order    ON shipments(order_id);
CREATE INDEX idx_shipments_status   ON shipments(status);
CREATE INDEX idx_shipments_carrier  ON shipments(carrier_id);
CREATE INDEX idx_shipments_tracking ON shipments(tracking_number) WHERE tracking_number IS NOT NULL;
CREATE INDEX idx_shipments_date     ON shipments(created_at);

CREATE TABLE IF NOT EXISTS shipment_items (
  id           BIGSERIAL    PRIMARY KEY,
  shipment_id  BIGINT       NOT NULL REFERENCES shipments(id),
  order_item_id BIGINT      NOT NULL REFERENCES sales_order_items(id),
  variant_id   INT          NOT NULL REFERENCES product_variants(id),
  qty          INT          NOT NULL CHECK (qty > 0)
);
CREATE INDEX idx_shipment_items_shipment ON shipment_items(shipment_id);
CREATE INDEX idx_shipment_items_variant  ON shipment_items(variant_id);

CREATE TABLE IF NOT EXISTS shipment_tracking (
  id              BIGSERIAL    PRIMARY KEY,
  shipment_id     BIGINT       NOT NULL REFERENCES shipments(id),
  status          VARCHAR(30)  NOT NULL,
  location        VARCHAR(200),
  description     VARCHAR(500),
  recorded_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_tracking_shipment ON shipment_tracking(shipment_id);
CREATE INDEX idx_tracking_date     ON shipment_tracking(recorded_at);
