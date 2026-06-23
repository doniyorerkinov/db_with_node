# ✅ Solutions — Computer Store WMS Challenges

Full answers to [`challenges.md`](challenges.md). Each has the query plus a short **Why**.
Column/table names follow [`../../DATABASE.md`](../../DATABASE.md). If your data has
slightly different ids/SKUs, adjust the literals — the *shape* is what matters.

---

## ⭐ Easy

### E1 — 20 most expensive non-discontinued products + brand
```sql
SELECT p.name, b.name AS brand, p.base_price
FROM products p
JOIN brands b ON b.id = p.brand_id
WHERE p.is_discontinued = FALSE
ORDER BY p.base_price DESC
LIMIT 20;
```
**Why:** filter rows (`WHERE`) before sorting; join brings the human-readable brand name.

### E2 — count of business customers
```sql
SELECT count(*) AS business_customers
FROM customers
WHERE is_business = TRUE;
```

### E3 — picking zones with warehouse code
```sql
SELECT w.code AS warehouse, z.code AS zone
FROM warehouse_zones z
JOIN warehouses w ON w.id = z.warehouse_id
WHERE z.zone_type = 'PICKING'
ORDER BY w.code;
```

### E4 — high-spec variants
```sql
SELECT sku, color, ram_gb, storage_gb
FROM product_variants
WHERE ram_gb >= 32 AND storage_gb >= 1000
LIMIT 20;
```

### E5 — Christmas orders
```sql
SELECT order_number, customer_id, total_amount
FROM sales_orders
WHERE ordered_at >= '2025-12-25' AND ordered_at < '2025-12-26'
ORDER BY total_amount DESC;
```
**Why:** half-open range, not `BETWEEN`, so late-night orders on the 25th aren't dropped.

### E6 — USA brands
```sql
SELECT b.name
FROM brands b
JOIN countries c ON c.id = b.country_id
WHERE c.code = 'US'
LIMIT 15;
```

### E7 — in-transit shipments before June 2025
```sql
SELECT shipment_number, status, created_at
FROM shipments
WHERE status = 'IN_TRANSIT'
  AND created_at < '2025-06-01'
LIMIT 50;
```
*(If `shipments` uses a different timestamp column name, swap `created_at` — check `\d shipments`.)*

### E8 — discount types
```sql
SELECT discount_type, count(*) AS n
FROM discounts
GROUP BY discount_type
ORDER BY n DESC;
```

### E9 — 15 cheapest non-discontinued products + brand
```sql
SELECT p.name, b.name AS brand, p.base_price
FROM products p
JOIN brands b ON b.id = p.brand_id
WHERE p.is_discontinued = FALSE
ORDER BY p.base_price ASC
LIMIT 15;
```
**Why:** same shape as E1 but ascending — "cheapest first" just flips `DESC` to `ASC`.

### E10 — customers created in Jan 2024
```sql
SELECT count(*) AS new_in_jan_2024
FROM customers
WHERE created_at >= '2024-01-01' AND created_at < '2024-02-01';
```
**Why:** half-open month range beats `BETWEEN '...01' AND '...31'`, which drops late-night rows.

### E11 — black, 16GB+ variants
```sql
SELECT sku, color, ram_gb, storage_gb
FROM product_variants
WHERE color = 'Black' AND ram_gb >= 16
LIMIT 20;
```

### E12 — recent delivered shipments
```sql
SELECT shipment_number, status, created_at
FROM shipments
WHERE status = 'DELIVERED'
ORDER BY created_at DESC
LIMIT 20;
```

### E13 — distinct adjustment reasons
```sql
SELECT DISTINCT reason
FROM inventory_adjustments
ORDER BY reason;
```

### E14 — 10 recent big orders
```sql
SELECT order_number, ordered_at, total_amount
FROM sales_orders
WHERE total_amount > 5000
ORDER BY ordered_at DESC
LIMIT 10;
```

### E15 — brand name search
```sql
SELECT name
FROM brands
WHERE name ILIKE '%sam%';
```
**Why:** `ILIKE` is case-insensitive; `%` matches any run of characters on either side.

### E16 — recently released products
```sql
SELECT name, released_at, base_price
FROM products
WHERE released_at >= '2024-01-01'
ORDER BY released_at DESC
LIMIT 20;
```

### E17 — employees hired in 2024
```sql
SELECT count(*) AS hired_2024
FROM employees
WHERE hire_date >= '2024-01-01' AND hire_date < '2025-01-01';
```

### E18 — top-rated suppliers + country
```sql
SELECT s.name AS supplier, c.name AS country
FROM suppliers s
JOIN countries c ON c.id = s.country_id
WHERE s.rating = 5
ORDER BY s.name;
```
**Why:** "name from a related table" → a join. `s.country_id → countries.id`.

### E19 — carriers with contact info
```sql
SELECT name, website, phone
FROM carriers
ORDER BY name;
```

### E20 — cancelled orders with timestamp
```sql
SELECT order_number, cancelled_at
FROM sales_orders
WHERE status = 'CANCELLED'
ORDER BY cancelled_at DESC
LIMIT 20;
```
**Why:** `cancelled_at` is only set on cancelled orders — `status = 'CANCELLED'` rows have it.

### E21 — verified 5-star reviews
```sql
SELECT count(*) AS verified_5star
FROM product_reviews
WHERE rating = 5 AND is_verified = TRUE;
```

### E22 — distinct payment statuses
```sql
SELECT DISTINCT status
FROM payments
ORDER BY status;
```

### E23 — customers with a tax number
```sql
SELECT count(*) AS with_tax_number
FROM customers
WHERE tax_number IS NOT NULL;
```
**Why:** never test `NULL` with `=`; use `IS NOT NULL`. (Only business customers have one.)

### E24 — US cities with state
```sql
SELECT ci.name AS city, ci.state
FROM cities ci
JOIN countries c ON c.id = ci.country_id
WHERE c.code = 'US'
ORDER BY ci.name;
```

### E25 — warehouses with city
```sql
SELECT w.code, w.name, ci.name AS city
FROM warehouses w
JOIN cities ci ON ci.id = w.city_id
LIMIT 20;
```

### E26 — out-of-stock inventory rows
```sql
SELECT count(*) AS out_of_stock
FROM inventory
WHERE qty_available = 0;
```
**Why:** `qty_available` is a *generated* column (`qty_on_hand - qty_reserved`); you read it like any other.

### E27 — order items with notes
```sql
SELECT order_id, variant_id, qty, notes
FROM sales_order_items
WHERE notes IS NOT NULL
LIMIT 20;
```

### E28 — highest-paid employees
```sql
SELECT first_name, last_name, salary
FROM employees
ORDER BY salary DESC
LIMIT 10;
```

---

## ⭐⭐ Intermediate

### I1 — revenue per channel, 2025
```sql
SELECT ch.name AS channel,
       count(*)                       AS orders,
       round(sum(o.total_amount), 2)  AS revenue
FROM sales_orders o
JOIN sales_channels ch ON ch.id = o.channel_id
WHERE o.ordered_at >= '2025-01-01' AND o.ordered_at < '2026-01-01'
GROUP BY ch.name
ORDER BY revenue DESC;
```

### I2 — top 10 products by units sold
```sql
SELECT p.name, sum(oi.qty) AS units_sold
FROM sales_order_items oi
JOIN product_variants v ON v.id = oi.variant_id
JOIN products        p ON p.id = v.product_id
GROUP BY p.id, p.name
ORDER BY units_sold DESC
LIMIT 10;
```
**Why:** group by `p.id` (not just name) so two products sharing a name stay separate.

### I3 — customers over $100k delivered
```sql
SELECT c.email, sum(o.total_amount) AS spent
FROM sales_orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.status = 'DELIVERED'
GROUP BY c.id, c.email
HAVING sum(o.total_amount) > 100000
ORDER BY spent DESC;
```
**Why:** `WHERE` filters rows first, `HAVING` filters the grouped totals.

### I4 — qty on hand per warehouse
```sql
SELECT w.code AS warehouse, sum(i.qty_on_hand) AS on_hand
FROM inventory i
JOIN warehouse_locations l ON l.id = i.location_id
JOIN warehouse_zones     z ON z.id = l.zone_id
JOIN warehouses          w ON w.id = z.warehouse_id
GROUP BY w.code
ORDER BY on_hand DESC;
```
**Why:** stock lives at the *location* level; climb location → zone → warehouse to roll up.

### I5 — avg rating, products with ≥100 reviews
```sql
SELECT p.name,
       round(avg(r.rating), 2) AS avg_rating,
       count(*)                AS reviews
FROM product_reviews r
JOIN products p ON p.id = r.product_id
GROUP BY p.id, p.name
HAVING count(*) >= 100
ORDER BY avg_rating DESC
LIMIT 25;
```

### I6 — new customers per month, 2024
```sql
SELECT date_trunc('month', created_at) AS month, count(*) AS new_customers
FROM customers
WHERE created_at >= '2024-01-01' AND created_at < '2025-01-01'
GROUP BY 1
ORDER BY 1;
```

### I7 — products never ordered
```sql
SELECT p.id, p.name
FROM products p
WHERE NOT EXISTS (
    SELECT 1
    FROM sales_order_items oi
    JOIN product_variants v ON v.id = oi.variant_id
    WHERE v.product_id = p.id
)
LIMIT 50;
```
**Why:** `NOT EXISTS` is NULL-safe and stops at the first match — better than `NOT IN` here.

### I8 — per segment customer stats
```sql
SELECT cs.name AS segment,
       count(*)                  AS customers,
       round(avg(c.total_spent), 2) AS avg_spent
FROM customers c
JOIN customer_segments cs ON cs.id = c.segment_id
GROUP BY cs.name
ORDER BY avg_spent DESC;
```

### I9 — suppliers offering most variants
```sql
SELECT s.name, count(DISTINCT sp.variant_id) AS variants
FROM supplier_products sp
JOIN suppliers s ON s.id = sp.supplier_id
GROUP BY s.id, s.name
ORDER BY variants DESC
LIMIT 10;
```

### I10 — months above the yearly average
```sql
WITH monthly AS (
    SELECT date_trunc('month', ordered_at) AS month,
           sum(total_amount)               AS revenue
    FROM sales_orders
    WHERE ordered_at >= '2025-01-01' AND ordered_at < '2026-01-01'
    GROUP BY 1
)
SELECT month, round(revenue, 2) AS revenue
FROM monthly
WHERE revenue > (SELECT avg(revenue) FROM monthly)
ORDER BY month;
```
**Why:** the CTE is referenced twice — once to list rows, once for the average. Clean.

---

## ⭐⭐⭐ Advanced

### A1 — top 3 products per brand by price
```sql
WITH ranked AS (
    SELECT b.name AS brand, p.name AS product, p.base_price,
           row_number() OVER (PARTITION BY b.id ORDER BY p.base_price DESC) AS rn
    FROM products p
    JOIN brands b ON b.id = p.brand_id
)
SELECT brand, product, base_price
FROM ranked
WHERE rn <= 3
ORDER BY brand, base_price DESC;
```
**Why:** window functions can't go in `WHERE`, so rank in a CTE then filter `rn <= 3`.

### A2 — MoM revenue change & pct, 2025
```sql
WITH monthly AS (
    SELECT date_trunc('month', ordered_at) AS month, sum(total_amount) AS revenue
    FROM sales_orders
    WHERE ordered_at >= '2025-01-01' AND ordered_at < '2026-01-01'
    GROUP BY 1
)
SELECT month,
       round(revenue, 2) AS revenue,
       round(lag(revenue) OVER (ORDER BY month), 2) AS prev,
       round(revenue - lag(revenue) OVER (ORDER BY month), 2) AS change,
       round(100.0 * (revenue - lag(revenue) OVER (ORDER BY month))
             / nullif(lag(revenue) OVER (ORDER BY month), 0), 1) AS pct
FROM monthly
ORDER BY month;
```
**Why:** `nullif(prev, 0)` guards against divide-by-zero in the percent calc.

### A3 — cumulative daily revenue, Dec 2025
```sql
SELECT day, daily, sum(daily) OVER (ORDER BY day) AS cumulative
FROM (
    SELECT date_trunc('day', ordered_at) AS day, sum(total_amount) AS daily
    FROM sales_orders
    WHERE ordered_at >= '2025-12-01' AND ordered_at < '2026-01-01'
    GROUP BY 1
) d
ORDER BY day;
```
**Why:** default frame with `ORDER BY` = "start → current row" = running total.

### A4 — top 3 spenders per segment
```sql
WITH ranked AS (
    SELECT cs.name AS segment, c.email, c.total_spent,
           dense_rank() OVER (PARTITION BY cs.id ORDER BY c.total_spent DESC) AS rnk
    FROM customers c
    JOIN customer_segments cs ON cs.id = c.segment_id
)
SELECT segment, email, total_spent, rnk
FROM ranked
WHERE rnk <= 3
ORDER BY segment, rnk;
```

### A5 — category tree, indented
```sql
WITH RECURSIVE cat_tree AS (
    SELECT id, name, parent_id, 0 AS depth, name::text AS path
    FROM product_categories WHERE parent_id IS NULL
    UNION ALL
    SELECT c.id, c.name, c.parent_id, ct.depth + 1, ct.path || ' > ' || c.name
    FROM product_categories c
    JOIN cat_tree ct ON c.parent_id = ct.id
)
SELECT depth, repeat('   ', depth) || name AS category, path
FROM cat_tree
ORDER BY path;
```
**Why:** `path` accumulates a breadcrumb so `ORDER BY path` prints the tree in reading order.

### A6 — account 1000 subtree total
```sql
WITH RECURSIVE subtree AS (
    SELECT id FROM accounts WHERE id = 1000
    UNION ALL
    SELECT a.id FROM accounts a JOIN subtree s ON a.parent_id = s.id
)
SELECT sum(ft.amount) AS total_amount
FROM financial_transactions ft
WHERE ft.account_id IN (SELECT id FROM subtree);
```

### A7 — most-changed columns for sales_orders
```sql
SELECT field, count(*) AS times_changed
FROM audit_logs,
     LATERAL unnest(changed_fields) AS field
WHERE table_name = 'sales_orders'
GROUP BY field
ORDER BY times_changed DESC
LIMIT 10;
```

### A8 — orders cancelled (audit)
```sql
SELECT id, record_id AS order_id, performed_at,
       old_data ->> 'status' AS was,
       new_data ->> 'status' AS now
FROM audit_logs
WHERE table_name = 'sales_orders'
  AND action = 'U'
  AND new_data ->> 'status' = 'CANCELLED'
  AND old_data ->> 'status' IS DISTINCT FROM 'CANCELLED'
ORDER BY performed_at DESC
LIMIT 50;
```
**Why:** `IS DISTINCT FROM` ensures we catch the *transition*, not rows already cancelled.

### A9 — 7-day moving avg of daily orders, Q4 2025
```sql
SELECT day, orders,
       round(avg(orders) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 1)
         AS moving_7day
FROM (
    SELECT date_trunc('day', ordered_at) AS day, count(*) AS orders
    FROM sales_orders
    WHERE ordered_at >= '2025-10-01' AND ordered_at < '2026-01-01'
    GROUP BY 1
) d
ORDER BY day;
```

### A10 — current shipment status + counts
```sql
WITH current_status AS (
    SELECT DISTINCT ON (shipment_id) shipment_id, status
    FROM shipment_tracking
    ORDER BY shipment_id, recorded_at DESC
)
SELECT status, count(*) AS shipments
FROM current_status
GROUP BY status
ORDER BY shipments DESC;
```
**Why:** `DISTINCT ON (shipment_id)` + `ORDER BY shipment_id, recorded_at DESC` = newest
event per shipment, then aggregate.

---

## ⭐⭐⭐⭐ Expert

### X1 — stock two ways + EXPLAIN
```sql
-- (a) replay the movement log
EXPLAIN ANALYZE
SELECT sum(CASE WHEN movement_type IN ('RECEIVE','RETURN') THEN qty
                WHEN movement_type IN ('SHIP','PICK')       THEN -qty
                ELSE 0 END) AS net_qty
FROM inventory_movements
WHERE variant_id = 100;

-- (b) read the snapshot
EXPLAIN ANALYZE
SELECT sum(qty_on_hand) FROM inventory WHERE variant_id = 100;
```
**Why:** (a) scans many movement rows and computes; (b) reads a tiny pre-aggregated slice.
The snapshot is the trade-off: extra write/storage cost to make reads near-instant. The
plans show the difference in rows touched and `actual time`.

### X2 — ledger balance
```sql
-- Grand total must be zero
SELECT sum(CASE WHEN entry_type='D' THEN amount ELSE -amount END) AS imbalance
FROM financial_transactions;

-- Any per-document imbalance (ideally returns no rows)
SELECT reference_type, reference_id,
       sum(CASE WHEN entry_type='D' THEN amount ELSE -amount END) AS imbalance
FROM financial_transactions
GROUP BY reference_type, reference_id
HAVING sum(CASE WHEN entry_type='D' THEN amount ELSE -amount END) <> 0
ORDER BY abs(sum(CASE WHEN entry_type='D' THEN amount ELSE -amount END)) DESC
LIMIT 50;
```

### X3 — Jan-2025 cohort retention
```sql
WITH cohort AS (   -- customers whose FIRST order was in Jan 2025
    SELECT customer_id, min(ordered_at) AS first_order
    FROM sales_orders
    GROUP BY customer_id
    HAVING min(ordered_at) >= '2025-01-01' AND min(ordered_at) < '2025-02-01'
)
SELECT date_trunc('month', o.ordered_at) AS month,
       count(DISTINCT o.customer_id)      AS active_customers
FROM sales_orders o
JOIN cohort c ON c.customer_id = o.customer_id
WHERE o.ordered_at >= '2025-01-01' AND o.ordered_at < '2026-01-01'
GROUP BY 1
ORDER BY 1;
```
**Why:** define the cohort by *first* purchase (`min(ordered_at)`), then count distinct
returning members month by month.

### X4 — at-risk customers
```sql
WITH last_order AS (
    SELECT customer_id,
           max(ordered_at)   AS last_ordered,
           sum(total_amount) AS lifetime_spend
    FROM sales_orders
    GROUP BY customer_id
)
SELECT c.email, lo.last_ordered, round(lo.lifetime_spend, 2) AS spent
FROM last_order lo
JOIN customers c ON c.id = lo.customer_id
WHERE lo.last_ordered < '2025-06-30'      -- >6 months before 2025-12-31
  AND lo.lifetime_spend > 5000
ORDER BY lo.lifetime_spend DESC
LIMIT 100;
```

### X5 — reconcile daily_sales_summaries vs live, 2025
```sql
WITH live AS (
    SELECT date_trunc('month', ordered_at) AS month,
           sum(total_amount)               AS revenue
    FROM sales_orders
    WHERE ordered_at >= '2025-01-01' AND ordered_at < '2026-01-01'
    GROUP BY 1
),
snap AS (
    SELECT date_trunc('month', summary_date) AS month,
           sum(gross_revenue)                AS revenue
    FROM daily_sales_summaries
    WHERE summary_date >= '2025-01-01' AND summary_date < '2026-01-01'
    GROUP BY 1
)
SELECT live.month,
       round(live.revenue, 2) AS live_rev,
       round(snap.revenue, 2) AS snapshot_rev,
       round(live.revenue - snap.revenue, 2) AS diff
FROM live
JOIN snap ON snap.month = live.month
WHERE abs(live.revenue - snap.revenue) > 1
ORDER BY live.month;
```
**Why:** aggregate both sides to month, join, flag disagreements. (Snapshot semantics may
include/exclude returns differently — investigating any diff is the real lesson.)

### X6 — top 5 sellers per warehouse
```sql
WITH sales AS (
    SELECT o.warehouse_id, oi.variant_id, sum(oi.qty) AS units
    FROM sales_order_items oi
    JOIN sales_orders o ON o.id = oi.order_id
    GROUP BY o.warehouse_id, oi.variant_id
),
ranked AS (
    SELECT s.*,
           row_number() OVER (PARTITION BY warehouse_id ORDER BY units DESC) AS rn
    FROM sales s
)
SELECT w.code AS warehouse, b.name AS brand, p.name AS product,
       v.sku, r.units
FROM ranked r
JOIN warehouses       w ON w.id = r.warehouse_id
JOIN product_variants v ON v.id = r.variant_id
JOIN products         p ON p.id = v.product_id
JOIN brands           b ON b.id = p.brand_id
WHERE r.rn <= 5
ORDER BY w.code, r.units DESC;
```
**Why:** aggregate first (smaller set), rank per warehouse, then join names onto only the
survivors — cheaper than joining everything up front.

### X7 — Seq Scan → Index Scan on inventory_movements
```sql
-- Likely Seq Scan: no index on qty
EXPLAIN ANALYZE
SELECT count(*) FROM inventory_movements WHERE qty > 9000;

-- Index Scan: performed_at IS indexed
EXPLAIN ANALYZE
SELECT count(*) FROM inventory_movements
WHERE performed_at >= '2025-06-01' AND performed_at < '2025-06-02';
```
**Why:** the planner picks the index on `performed_at` for a selective range; a filter on
the un-indexed `qty` must read every row. Confirm by reading the top node of each plan.

### X8 — inventory accuracy report
```sql
SELECT w.code AS warehouse,
       count(*) FILTER (WHERE ci.qty_variance <> 0) AS discrepancies,
       sum(abs(ci.qty_variance))                    AS total_abs_variance
FROM inventory_count_items ci
JOIN inventory_counts     c ON c.id = ci.count_id
JOIN warehouses           w ON w.id = c.warehouse_id
GROUP BY w.code
ORDER BY total_abs_variance DESC NULLS LAST;
```
**Why:** `qty_variance` is a generated column (`qty_counted - qty_system`); `FILTER`
counts only the mismatches in the same pass as the sum.

---

## Where to go next

- Re-run any ⭐⭐+ solution with `EXPLAIN ANALYZE` and try to beat its time (lesson 7).
- Take an ⭐⭐⭐⭐ query and turn it into a `VIEW` or a materialized view.
- Invent your own business question ("which carrier delivers fastest?") and answer it.
  The schema is rich enough to support hundreds more. 🚀
