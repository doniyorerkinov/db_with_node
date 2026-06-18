# Lesson 04 — Subqueries & CTEs

> Goal: use the result of one query inside another. CTEs (`WITH`) let you name and stack
> these building blocks so complex logic reads top-to-bottom.

---

## 1. Scalar subquery — a query that returns one value

Use it anywhere a single value is expected:

```sql
-- Products priced above the overall average
SELECT name, base_price
FROM products
WHERE base_price > (SELECT avg(base_price) FROM products)
ORDER BY base_price DESC
LIMIT 20;
```

The inner `(SELECT avg(...))` runs once and produces one number.

---

## 2. Subquery in FROM (a "derived table")

Aggregate first, then query the aggregate:

```sql
-- Customers whose average order value is over $2000
SELECT c.email, stats.avg_order, stats.orders
FROM (
    SELECT customer_id,
           avg(total_amount) AS avg_order,
           count(*)          AS orders
    FROM sales_orders
    GROUP BY customer_id
) AS stats
JOIN customers c ON c.id = stats.customer_id
WHERE stats.avg_order > 2000
ORDER BY stats.avg_order DESC
LIMIT 20;
```

A derived table **must** have an alias (`AS stats`).

---

## 3. IN / NOT IN with a subquery

```sql
-- Customers who placed at least one order in 2025
SELECT email
FROM customers
WHERE id IN (
    SELECT DISTINCT customer_id
    FROM sales_orders
    WHERE ordered_at >= '2025-01-01'
)
LIMIT 20;
```

⚠️ **`NOT IN` + NULL trap:** if the subquery can return a `NULL`, `NOT IN` returns no
rows at all. Prefer `NOT EXISTS` (below) for "find things that don't have...".

---

## 4. EXISTS / NOT EXISTS — correlated subqueries

A *correlated* subquery references the outer row (`o.customer_id` below). `EXISTS` stops
at the first match, which is often faster than `IN` for big tables.

```sql
-- Customers who HAVE ordered (EXISTS)
SELECT c.email
FROM customers c
WHERE EXISTS (
    SELECT 1 FROM sales_orders o WHERE o.customer_id = c.id
)
LIMIT 20;
```

```sql
-- Customers who have NEVER ordered (NOT EXISTS) — safe with NULLs
SELECT c.email, c.created_at
FROM customers c
WHERE NOT EXISTS (
    SELECT 1 FROM sales_orders o WHERE o.customer_id = c.id
)
LIMIT 20;
```

> `SELECT 1` inside `EXISTS` is idiomatic — the value doesn't matter, only whether a row
> exists.

### Correlated scalar subquery in SELECT

```sql
-- Each product with its review count (computed per row)
SELECT p.name,
       (SELECT count(*) FROM product_reviews r WHERE r.product_id = p.id) AS reviews
FROM products p
ORDER BY reviews DESC
LIMIT 15;
```

This is readable but runs the inner query once per product. A `LEFT JOIN ... GROUP BY`
(lesson 3) is usually faster at scale — compare them with `EXPLAIN ANALYZE` in lesson 7.

---

## 5. CTEs — `WITH` clauses

A **Common Table Expression** names a subquery so you can reuse it and read the query
top-down. Functionally like a derived table, but far cleaner when logic stacks.

```sql
WITH monthly AS (
    SELECT date_trunc('month', ordered_at) AS month,
           sum(total_amount)               AS revenue
    FROM sales_orders
    WHERE ordered_at >= '2025-01-01' AND ordered_at < '2026-01-01'
    GROUP BY 1
)
SELECT month, revenue
FROM monthly
WHERE revenue > 1000000
ORDER BY month;
```

### Chaining multiple CTEs

Each CTE can reference earlier ones — build a pipeline:

```sql
WITH order_totals AS (
    SELECT customer_id, count(*) AS orders, sum(total_amount) AS spent
    FROM sales_orders
    WHERE status = 'DELIVERED'
    GROUP BY customer_id
),
ranked AS (
    SELECT ot.*, cs.name AS segment
    FROM order_totals ot
    JOIN customers c        ON c.id = ot.customer_id
    JOIN customer_segments cs ON cs.id = c.segment_id
)
SELECT segment,
       count(*)            AS customers,
       round(avg(spent),2) AS avg_spent
FROM ranked
GROUP BY segment
ORDER BY avg_spent DESC;
```

You can read this as three paragraphs: "compute totals → label with segment → summarize
per segment." That clarity is the main reason to prefer CTEs.

---

## 6. Subquery vs CTE vs JOIN — which to use?

| Need | Reach for |
|---|---|
| A single constant to compare against | scalar subquery |
| "Does a related row exist / not exist?" | `EXISTS` / `NOT EXISTS` |
| Aggregate, then filter/join the aggregate | derived table or CTE |
| Multi-step logic you want to read top-down | CTE chain |
| Pull related columns onto each row | `JOIN` |

They often produce identical plans — write the clearest version first, optimize later.

---

## ✅ Try it yourself

1. Find products whose `base_price` is above the average price **of their own category**
   (correlated subquery comparing to a per-category average).
2. List suppliers that supply **no** preferred products (`NOT EXISTS` on
   `supplier_products` with `is_preferred = TRUE`).
3. With a CTE, compute revenue per warehouse for 2025, then return only warehouses above
   the **average** warehouse revenue.
4. Customers who returned at least one order (`EXISTS` on `sales_returns`).
5. Using two chained CTEs: (a) units sold per variant, (b) join to products/brands, then
   show the top brand by total units.
6. Variants that appear in `supplier_products` but have **never** appeared in
   `sales_order_items` (`NOT EXISTS`).
