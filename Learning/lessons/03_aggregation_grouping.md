# Lesson 03 — Aggregation & GROUP BY

> Goal: collapse many rows into summary numbers — counts, sums, averages — grouped by a
> dimension (per brand, per month, per warehouse). This is the heart of reporting.

---

## 1. Aggregate functions over the whole table

```sql
SELECT
  count(*)            AS num_orders,
  sum(total_amount)   AS total_revenue,
  avg(total_amount)   AS avg_order_value,
  min(total_amount)   AS smallest,
  max(total_amount)   AS largest
FROM sales_orders
WHERE status = 'DELIVERED';
```

- `count(*)` counts rows. `count(column)` counts **non-NULL** values in that column.
- `count(DISTINCT col)` counts unique values: `count(DISTINCT customer_id)`.

```sql
-- How many distinct customers placed an order in 2025?
SELECT count(DISTINCT customer_id) AS active_customers
FROM sales_orders
WHERE ordered_at >= '2025-01-01' AND ordered_at < '2026-01-01';
```

---

## 2. GROUP BY — one summary row per group

`GROUP BY` splits rows into buckets; each aggregate is computed **per bucket**.

```sql
-- Revenue per order status
SELECT status,
       count(*)          AS orders,
       sum(total_amount) AS revenue
FROM sales_orders
GROUP BY status
ORDER BY revenue DESC;
```

**The golden rule:** every column in `SELECT` must either be (a) inside an aggregate, or
(b) listed in `GROUP BY`. Otherwise PostgreSQL doesn't know which value to show.

```sql
-- Orders & revenue per channel (joins a dimension table for readable names)
SELECT ch.name              AS channel,
       count(*)             AS orders,
       round(sum(o.total_amount), 2) AS revenue
FROM sales_orders o
JOIN sales_channels ch ON ch.id = o.channel_id
GROUP BY ch.name
ORDER BY revenue DESC;
```

---

## 3. Grouping by a derived value (e.g. by month)

You can group by an expression. `date_trunc('month', ts)` snaps a timestamp to the first
of its month — perfect for monthly trends.

```sql
-- Monthly revenue trend for 2025
SELECT date_trunc('month', ordered_at) AS month,
       count(*)                        AS orders,
       round(sum(total_amount), 2)     AS revenue
FROM sales_orders
WHERE ordered_at >= '2025-01-01' AND ordered_at < '2026-01-01'
GROUP BY 1            -- "1" = the first SELECT expression
ORDER BY 1;
```

> 💡 `GROUP BY 1` / `ORDER BY 1` refer to the **position** of a select item. Handy for
> long expressions, but use real names when it aids readability.

---

## 4. HAVING — filter the groups

`WHERE` filters rows *before* grouping. `HAVING` filters the *groups* (i.e. it can use
aggregates).

```sql
-- Brands with more than 200 products
SELECT b.name, count(*) AS product_count
FROM products p
JOIN brands b ON b.id = p.brand_id
GROUP BY b.name
HAVING count(*) > 200
ORDER BY product_count DESC;
```

Pipeline to memorize: **`WHERE` → `GROUP BY` → `HAVING` → `ORDER BY`**.

```sql
-- High-value customers: more than $50k spent across DELIVERED orders
SELECT customer_id,
       count(*)          AS delivered_orders,
       sum(total_amount) AS spent
FROM sales_orders
WHERE status = 'DELIVERED'          -- per-row filter first
GROUP BY customer_id
HAVING sum(total_amount) > 50000    -- per-group filter after
ORDER BY spent DESC
LIMIT 25;
```

---

## 5. FILTER — conditional aggregates in one pass

Instead of running several queries, compute multiple conditional counts/sums at once:

```sql
-- Per month: total orders, plus how many were delivered vs cancelled
SELECT date_trunc('month', ordered_at) AS month,
       count(*)                                          AS total,
       count(*) FILTER (WHERE status = 'DELIVERED')      AS delivered,
       count(*) FILTER (WHERE status = 'CANCELLED')      AS cancelled,
       round(sum(total_amount) FILTER (WHERE status = 'DELIVERED'), 2) AS delivered_rev
FROM sales_orders
WHERE ordered_at >= '2025-01-01' AND ordered_at < '2026-01-01'
GROUP BY 1
ORDER BY 1;
```

`FILTER (WHERE ...)` is cleaner than the old `SUM(CASE WHEN ... THEN 1 ELSE 0 END)` trick
(though that still works and you'll see it in older code).

---

## 6. Aggregating after a join (careful with double counting)

When you join one-to-many and then aggregate, parent values can be **duplicated** across
child rows. Count what you actually mean:

```sql
-- Top 10 products by units sold
SELECT p.name,
       sum(oi.qty)          AS units_sold,
       count(DISTINCT oi.order_id) AS in_how_many_orders
FROM sales_order_items oi
JOIN product_variants v ON v.id = oi.variant_id
JOIN products        p ON p.id = v.product_id
GROUP BY p.id, p.name
ORDER BY units_sold DESC
LIMIT 10;
```

Note `GROUP BY p.id, p.name` — grouping by the **id** keeps two products with the same
name separate; including `name` lets us display it.

---

## 7. String & array aggregates

```sql
-- All SKUs of a product, comma-joined into one cell
SELECT p.name, string_agg(v.sku, ', ' ORDER BY v.sku) AS skus
FROM products p
JOIN product_variants v ON v.product_id = p.id
WHERE p.id = 1
GROUP BY p.id, p.name;
```

`array_agg(...)` builds a real array instead of a string.

---

## ✅ Try it yourself

1. Count products **per category** (join `product_categories`), highest first.
2. Total `qty_on_hand` of all `inventory` **per warehouse**
   (`inventory → warehouse_locations → warehouse_zones → warehouses`).
3. Average `rating` of `product_reviews` **per product**, but only products with **≥ 50
   reviews** (`HAVING`).
4. Monthly count of new customers in 2024 (`date_trunc` on `customers.created_at`).
5. Per `movement_type`, the total `qty` moved in `inventory_movements` for June 2025.
6. Per supplier, count how many distinct variants they sell (`supplier_products`),
   showing only suppliers selling **> 100** variants.
