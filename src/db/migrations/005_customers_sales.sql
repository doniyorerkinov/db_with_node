-- ============================================================
-- DOMAIN 5: CUSTOMERS & SALES
-- ============================================================

CREATE TABLE IF NOT EXISTS customer_segments (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  discount_pct NUMERIC(5,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS customers (
  id              SERIAL PRIMARY KEY,
  segment_id      INT          REFERENCES customer_segments(id),
  first_name      VARCHAR(100) NOT NULL,
  last_name       VARCHAR(100) NOT NULL,
  email           VARCHAR(200) NOT NULL UNIQUE,
  phone           VARCHAR(30),
  company_name    VARCHAR(200),
  tax_number      VARCHAR(50),
  birth_date      DATE,
  gender          CHAR(1)      CHECK (gender IN ('M','F','O')),
  is_business     BOOLEAN      NOT NULL DEFAULT FALSE,
  is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
  email_verified  BOOLEAN      NOT NULL DEFAULT FALSE,
  total_orders    INT          NOT NULL DEFAULT 0,
  total_spent     NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_customers_email   ON customers(email);
CREATE INDEX idx_customers_segment ON customers(segment_id);
CREATE INDEX idx_customers_created ON customers(created_at);
CREATE INDEX idx_customers_active  ON customers(is_active) WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS customer_addresses (
  id           SERIAL PRIMARY KEY,
  customer_id  INT          NOT NULL REFERENCES customers(id),
  label        VARCHAR(50)  NOT NULL DEFAULT 'Home', -- 'Home','Work','Other'
  full_name    VARCHAR(200),
  phone        VARCHAR(30),
  address_line1 VARCHAR(200) NOT NULL,
  address_line2 VARCHAR(200),
  city_id      INT          REFERENCES cities(id),
  postal_code  VARCHAR(20),
  country_id   INT          REFERENCES countries(id),
  is_default   BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_addresses_customer ON customer_addresses(customer_id);

CREATE TABLE IF NOT EXISTS sales_channels (
  id          SERIAL PRIMARY KEY,
  code        VARCHAR(20)  NOT NULL UNIQUE,
  name        VARCHAR(100) NOT NULL,
  channel_type VARCHAR(30) NOT NULL -- 'ONLINE','STORE','B2B','MARKETPLACE','PHONE'
);

CREATE TABLE IF NOT EXISTS price_lists (
  id           SERIAL PRIMARY KEY,
  name         VARCHAR(100) NOT NULL UNIQUE,
  currency_id  INT          NOT NULL REFERENCES currencies(id),
  is_default   BOOLEAN      NOT NULL DEFAULT FALSE,
  valid_from   DATE,
  valid_to     DATE,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS price_list_items (
  id            BIGSERIAL    PRIMARY KEY,
  price_list_id INT          NOT NULL REFERENCES price_lists(id),
  variant_id    INT          NOT NULL REFERENCES product_variants(id),
  price         NUMERIC(12,2) NOT NULL,
  min_qty       INT          NOT NULL DEFAULT 1,
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (price_list_id, variant_id, min_qty)
);
CREATE INDEX idx_price_items_list    ON price_list_items(price_list_id);
CREATE INDEX idx_price_items_variant ON price_list_items(variant_id);

CREATE TABLE IF NOT EXISTS discounts (
  id              SERIAL PRIMARY KEY,
  code            VARCHAR(50)  UNIQUE,
  name            VARCHAR(200) NOT NULL,
  discount_type   VARCHAR(20)  NOT NULL, -- 'PERCENT','FIXED','FREE_SHIPPING'
  value           NUMERIC(10,2) NOT NULL,
  min_order_amount NUMERIC(12,2),
  max_uses        INT,
  uses_count      INT          NOT NULL DEFAULT 0,
  is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
  starts_at       TIMESTAMPTZ,
  ends_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_discounts_code   ON discounts(code) WHERE code IS NOT NULL;
CREATE INDEX idx_discounts_active ON discounts(is_active, ends_at);

CREATE TABLE IF NOT EXISTS sales_orders (
  id               BIGSERIAL    PRIMARY KEY,
  order_number     VARCHAR(30)  NOT NULL UNIQUE,
  customer_id      INT          NOT NULL REFERENCES customers(id),
  channel_id       INT          NOT NULL REFERENCES sales_channels(id),
  price_list_id    INT          REFERENCES price_lists(id),
  discount_id      INT          REFERENCES discounts(id),
  billing_address_id  INT       REFERENCES customer_addresses(id),
  shipping_address_id INT       REFERENCES customer_addresses(id),
  warehouse_id     INT          REFERENCES warehouses(id),
  currency_id      INT          NOT NULL REFERENCES currencies(id),
  status           VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
  -- PENDING, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, CANCELLED, RETURNED
  subtotal         NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount_amount  NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_amount       NUMERIC(14,2) NOT NULL DEFAULT 0,
  shipping_amount  NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_amount     NUMERIC(14,2) NOT NULL DEFAULT 0,
  notes            TEXT,
  ordered_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  confirmed_at     TIMESTAMPTZ,
  shipped_at       TIMESTAMPTZ,
  delivered_at     TIMESTAMPTZ,
  cancelled_at     TIMESTAMPTZ,
  updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_orders_customer  ON sales_orders(customer_id);
CREATE INDEX idx_orders_status    ON sales_orders(status);
CREATE INDEX idx_orders_channel   ON sales_orders(channel_id);
CREATE INDEX idx_orders_date      ON sales_orders(ordered_at);
CREATE INDEX idx_orders_warehouse ON sales_orders(warehouse_id);
CREATE INDEX idx_orders_date_status ON sales_orders(ordered_at, status);

CREATE TABLE IF NOT EXISTS sales_order_items (
  id              BIGSERIAL    PRIMARY KEY,
  order_id        BIGINT       NOT NULL REFERENCES sales_orders(id),
  variant_id      INT          NOT NULL REFERENCES product_variants(id),
  qty             INT          NOT NULL CHECK (qty > 0),
  unit_price      NUMERIC(12,2) NOT NULL,
  discount_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  tax_amount      NUMERIC(10,2) NOT NULL DEFAULT 0,
  line_total      NUMERIC(14,2) GENERATED ALWAYS AS (qty * unit_price - discount_amount + tax_amount) STORED,
  notes           VARCHAR(300)
);
CREATE INDEX idx_order_items_order   ON sales_order_items(order_id);
CREATE INDEX idx_order_items_variant ON sales_order_items(variant_id);

CREATE TABLE IF NOT EXISTS sales_returns (
  id              SERIAL PRIMARY KEY,
  return_number   VARCHAR(30)  NOT NULL UNIQUE,
  order_id        BIGINT       NOT NULL REFERENCES sales_orders(id),
  customer_id     INT          NOT NULL REFERENCES customers(id),
  status          VARCHAR(20)  NOT NULL DEFAULT 'REQUESTED', -- 'REQUESTED','APPROVED','RECEIVED','REFUNDED','REJECTED'
  reason          VARCHAR(100) NOT NULL,
  total_refund    NUMERIC(14,2) NOT NULL DEFAULT 0,
  notes           TEXT,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  resolved_at     TIMESTAMPTZ
);
CREATE INDEX idx_returns_order    ON sales_returns(order_id);
CREATE INDEX idx_returns_customer ON sales_returns(customer_id);
CREATE INDEX idx_returns_status   ON sales_returns(status);

CREATE TABLE IF NOT EXISTS sales_return_items (
  id              SERIAL PRIMARY KEY,
  return_id       INT          NOT NULL REFERENCES sales_returns(id),
  order_item_id   BIGINT       NOT NULL REFERENCES sales_order_items(id),
  variant_id      INT          NOT NULL REFERENCES product_variants(id),
  qty_returned    INT          NOT NULL CHECK (qty_returned > 0),
  condition       VARCHAR(30)  NOT NULL DEFAULT 'GOOD', -- 'GOOD','DAMAGED','UNSELLABLE'
  refund_amount   NUMERIC(12,2) NOT NULL
);
CREATE INDEX idx_return_items_return ON sales_return_items(return_id);

-- Back-fill FK on product_reviews now that customers table exists
ALTER TABLE product_reviews
  ADD CONSTRAINT fk_reviews_customer
  FOREIGN KEY (customer_id) REFERENCES customers(id);
CREATE INDEX idx_reviews_customer ON product_reviews(customer_id);
