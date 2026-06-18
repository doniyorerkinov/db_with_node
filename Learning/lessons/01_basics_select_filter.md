# Lesson 01 — Basics: SELECT, WHERE, ORDER BY, LIMIT

> Goal: read rows from a table, pick the columns you want, filter them, sort them,
> and limit the result. This is 80% of day-to-day SQL.

---

## 1. The anatomy of a SELECT

```sql
SELECT  column_a, column_b        -- WHICH columns
FROM    some_table                -- FROM where
WHERE   some_condition            -- keep only matching rows
ORDER BY column_a DESC            -- sort
LIMIT   20;                       -- stop after N rows
```

PostgreSQL runs these clauses in a different order than you write them:
`FROM → WHERE → SELECT → ORDER BY → LIMIT`. That detail matters later (lesson 3 & 5),
but for now just remember: **always end exploratory queries with `LIMIT`** — we have
millions of rows.

### Example: peek at brands

```sql
SELECT id, name, slug, website
FROM brands
ORDER BY name
LIMIT 10;
```

`SELECT *` means "all columns" — fine for tiny tables, dangerous for big ones:

```sql
SELECT * FROM countries;          -- ok, ~200 rows
SELECT * FROM sales_order_items;  -- ❌ 6.3M rows, don't
```

---

## 2. Filtering with WHERE

Comparison operators: `= <> < <= > >=`, plus `BETWEEN`, `IN`, `LIKE`, `IS NULL`.

```sql
-- Products that cost more than $1000
SELECT id, name, base_price
FROM products
WHERE base_price > 1000
ORDER BY base_price DESC
LIMIT 15;
```

```sql
-- Products in a price band
SELECT name, base_price
FROM products
WHERE base_price BETWEEN 500 AND 800
LIMIT 20;
```

```sql
-- Orders in a specific set of statuses
SELECT order_number, status, total_amount
FROM sales_orders
WHERE status IN ('SHIPPED', 'DELIVERED')
LIMIT 20;
```

### Combining conditions: AND / OR / NOT

```sql
-- Expensive, non-discontinued products
SELECT name, base_price, is_discontinued
FROM products
WHERE base_price > 2000
  AND is_discontinued = FALSE
LIMIT 20;
```

Use parentheses when mixing `AND`/`OR` — `AND` binds tighter than `OR`:

```sql
WHERE (status = 'SHIPPED' OR status = 'DELIVERED')
  AND total_amount > 500
```

---

## 3. NULL — the "unknown" value

`NULL` is not zero and not empty string. It means *unknown / missing*. You cannot
compare it with `=`; you must use `IS NULL` / `IS NOT NULL`.

```sql
-- Shipments that haven't been delivered yet (actual_delivery is still unknown)
SELECT shipment_number, status, actual_delivery
FROM shipments
WHERE actual_delivery IS NULL
LIMIT 20;
```

```sql
-- Root product categories (top of the tree have no parent)
SELECT id, name, level
FROM product_categories
WHERE parent_id IS NULL;
```

⚠️ Common trap: `WHERE actual_delivery <> '...'` will silently drop NULL rows, because
`NULL <> anything` is `NULL` (not true). Use `IS [NOT] NULL` for missing data.

`COALESCE(x, fallback)` substitutes a value when something is NULL:

```sql
SELECT order_number, COALESCE(status, 'UNKNOWN') AS status
FROM sales_orders
LIMIT 10;
```

---

## 4. Pattern matching: LIKE / ILIKE

`%` matches any sequence, `_` matches one character. `ILIKE` is case-insensitive.

```sql
-- SKUs that start with a prefix
SELECT sku, color
FROM product_variants
WHERE sku LIKE 'SKU-1%'
LIMIT 20;
```

```sql
-- Case-insensitive brand search
SELECT name FROM brands
WHERE name ILIKE '%sam%';
```

---

## 5. Working with dates & timestamps

Our transactional data spans Jan 2024 – Dec 2025. Timestamps are `TIMESTAMPTZ`.

```sql
-- Orders placed in March 2025
SELECT order_number, ordered_at, total_amount
FROM sales_orders
WHERE ordered_at >= '2025-03-01'
  AND ordered_at <  '2025-04-01'
ORDER BY ordered_at
LIMIT 20;
```

> 💡 **Half-open ranges** (`>= start AND < next_start`) are safer than `BETWEEN` for
> timestamps — `BETWEEN '2025-03-01' AND '2025-03-31'` misses everything after midnight
> on the 31st.

Extract parts of a date with `EXTRACT` or truncate with `date_trunc`:

```sql
-- What hour of day do orders cluster in? (just a peek)
SELECT EXTRACT(hour FROM ordered_at) AS hour, count(*)
FROM sales_orders
WHERE ordered_at >= '2025-06-01' AND ordered_at < '2025-06-08'
GROUP BY 1
ORDER BY 1;
```

---

## 6. Sorting & limiting

```sql
-- 10 most expensive products
SELECT name, base_price
FROM products
ORDER BY base_price DESC
LIMIT 10;
```

```sql
-- Pagination: rows 21–30 ("page 3" at 10/page)
SELECT name, base_price
FROM products
ORDER BY base_price DESC
LIMIT 10 OFFSET 20;
```

`NULLS LAST` controls where NULLs sort:

```sql
SELECT shipment_number, actual_delivery
FROM shipments
ORDER BY actual_delivery DESC NULLS LAST
LIMIT 20;
```

---

## 7. DISTINCT — unique values

```sql
-- What order statuses actually exist in the data?
SELECT DISTINCT status FROM sales_orders;

-- What movement types occur?
SELECT DISTINCT movement_type FROM inventory_movements;
```

---

## ✅ Try it yourself

1. List the 15 cheapest **non-discontinued** products, cheapest first.
2. Find all customers created in **January 2024** (`customers.created_at`). Just count them.
3. Show 20 `product_variants` whose `color` is `'Black'` and `ram_gb >= 16`.
4. Find shipments whose `status` is `'IN_TRANSIT'` (not yet delivered) — show 20.
5. List the distinct `reason` values in `inventory_adjustments`.
6. Show the 10 most recent orders (by `ordered_at`) with a `total_amount` over $5000.

> Stuck on syntax? Peek at the [cheat sheet](../cheatsheet.md). Answers to these
> "try it yourself" prompts aren't given — the point is to experiment. The graded
> [challenges](../challenges/challenges.md) *do* have full solutions.
