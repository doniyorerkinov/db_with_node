-- ============================================================
-- DOMAIN 9: TIME-SERIES SNAPSHOTS (pre-aggregated for reporting)
-- ============================================================

CREATE TABLE IF NOT EXISTS daily_sales_summaries (
  id              SERIAL PRIMARY KEY,
  summary_date    DATE         NOT NULL,
  warehouse_id    INT          NOT NULL REFERENCES warehouses(id),
  channel_id      INT          NOT NULL REFERENCES sales_channels(id),
  order_count     INT          NOT NULL DEFAULT 0,
  item_count      INT          NOT NULL DEFAULT 0,
  gross_revenue   NUMERIC(16,2) NOT NULL DEFAULT 0,
  discount_total  NUMERIC(16,2) NOT NULL DEFAULT 0,
  tax_total       NUMERIC(16,2) NOT NULL DEFAULT 0,
  net_revenue     NUMERIC(16,2) NOT NULL DEFAULT 0,
  return_count    INT          NOT NULL DEFAULT 0,
  return_amount   NUMERIC(16,2) NOT NULL DEFAULT 0,
  new_customers   INT          NOT NULL DEFAULT 0,
  UNIQUE (summary_date, warehouse_id, channel_id)
);
CREATE INDEX idx_daily_sales_date      ON daily_sales_summaries(summary_date);
CREATE INDEX idx_daily_sales_warehouse ON daily_sales_summaries(warehouse_id);

CREATE TABLE IF NOT EXISTS monthly_inventory_snapshots (
  id              SERIAL PRIMARY KEY,
  snapshot_month  DATE         NOT NULL, -- first day of the month
  variant_id      INT          NOT NULL REFERENCES product_variants(id),
  warehouse_id    INT          NOT NULL REFERENCES warehouses(id),
  qty_on_hand     INT          NOT NULL DEFAULT 0,
  qty_reserved    INT          NOT NULL DEFAULT 0,
  total_cost_value NUMERIC(16,2) NOT NULL DEFAULT 0,
  UNIQUE (snapshot_month, variant_id, warehouse_id)
);
CREATE INDEX idx_inv_snap_month    ON monthly_inventory_snapshots(snapshot_month);
CREATE INDEX idx_inv_snap_variant  ON monthly_inventory_snapshots(variant_id);
CREATE INDEX idx_inv_snap_warehouse ON monthly_inventory_snapshots(warehouse_id);

CREATE TABLE IF NOT EXISTS customer_lifetime_value_log (
  id               BIGSERIAL    PRIMARY KEY,
  customer_id      INT          NOT NULL REFERENCES customers(id),
  calc_month       DATE         NOT NULL, -- first day of the month
  total_orders     INT          NOT NULL DEFAULT 0,
  total_revenue    NUMERIC(14,2) NOT NULL DEFAULT 0,
  avg_order_value  NUMERIC(12,2) NOT NULL DEFAULT 0,
  return_rate      NUMERIC(6,4)  NOT NULL DEFAULT 0,
  ltv_score        NUMERIC(12,2) NOT NULL DEFAULT 0,
  segment_id       INT          REFERENCES customer_segments(id),
  UNIQUE (customer_id, calc_month)
);
CREATE INDEX idx_ltv_customer ON customer_lifetime_value_log(customer_id);
CREATE INDEX idx_ltv_month    ON customer_lifetime_value_log(calc_month);
CREATE INDEX idx_ltv_score    ON customer_lifetime_value_log(ltv_score);
