# Lesson 05 — Window Functions

> Goal: compute across a set of rows **related to the current row** — rankings, running
> totals, previous/next values — **without** collapsing rows the way `GROUP BY` does.

This is the lesson that separates intermediate from advanced SQL. Take it slowly.

---

## 1. The core idea: a "window" over the rows

`GROUP BY` turns 1000 rows into a few summary rows. A **window function** keeps all 1000
rows but adds a column computed over a "window" of related rows.

```sql
SELECT order_number,
       total_amount,
       avg(total_amount) OVER ()  AS overall_avg   -- same value on every row
FROM sales_orders
WHERE ordered_at >= '2025-06-01' AND ordered_at < '2025-06-02'
LIMIT 20;
```

`OVER ()` = "the window is the whole result set." Every row gets the global average
**next to** its own amount. No collapsing.

---

## 2. PARTITION BY — windows per group

`PARTITION BY` restarts the window for each group, like a `GROUP BY` that doesn't merge
rows.

```sql
-- Each order line, plus that order's line count and the order's biggest line
SELECT oi.order_id,
       oi.variant_id,
       oi.line_total,
       count(*)        OVER (PARTITION BY oi.order_id) AS lines_in_order,
       max(oi.line_total) OVER (PARTITION BY oi.order_id) AS biggest_line
FROM sales_order_items oi
WHERE oi.order_id IN (
    SELECT id FROM sales_orders
    WHERE ordered_at >= '2025-06-01' AND ordered_at < '2025-06-02'
    LIMIT 50
)
ORDER BY oi.order_id;
```

---

## 3. Ranking: ROW_NUMBER, RANK, DENSE_RANK

These need `ORDER BY` inside `OVER(...)` — it defines the ranking order.

```sql
-- Rank products within each brand by price
SELECT b.name AS brand,
       p.name AS product,
       p.base_price,
       row_number() OVER (PARTITION BY b.id ORDER BY p.base_price DESC) AS rn,
       rank()       OVER (PARTITION BY b.id ORDER BY p.base_price DESC) AS rnk,
       dense_rank() OVER (PARTITION BY b.id ORDER BY p.base_price DESC) AS dense
FROM products p
JOIN brands b ON b.id = p.brand_id
ORDER BY b.name, rn
LIMIT 40;
```

| Function | Behavior on ties |
|---|---|
| `row_number()` | always unique: 1,2,3,4 (ties broken arbitrarily) |
| `rank()` | ties share a rank, then skip: 1,1,3,4 |
| `dense_rank()` | ties share a rank, no skip: 1,1,2,3 |

### "Top N per group" — the killer pattern

Wrap a `row_number()` in a subquery/CTE and filter:

```sql
-- Top 3 most expensive products per brand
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

You **cannot** put a window function in `WHERE` directly (it's computed after `WHERE`) —
that's why we compute it in a CTE, then filter.

---

## 4. Running totals & moving windows

Add a **frame** to accumulate. With `ORDER BY` and no explicit frame, the default frame
is "all rows from the start up to the current row" — i.e. a running total.

```sql
-- Running cumulative revenue by day (June 2025)
SELECT day,
       daily_revenue,
       sum(daily_revenue) OVER (ORDER BY day) AS cumulative_revenue
FROM (
    SELECT date_trunc('day', ordered_at) AS day,
           sum(total_amount)             AS daily_revenue
    FROM sales_orders
    WHERE ordered_at >= '2025-06-01' AND ordered_at < '2025-07-01'
    GROUP BY 1
) d
ORDER BY day;
```

### Moving average (last 7 days)

```sql
... avg(daily_revenue) OVER (
       ORDER BY day
       ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
    ) AS rolling_7day_avg
```

Frame clauses: `ROWS BETWEEN n PRECEDING AND CURRENT ROW`, `... AND n FOLLOWING`,
`UNBOUNDED PRECEDING/FOLLOWING`.

---

## 5. LAG & LEAD — peek at the previous/next row

```sql
-- Month-over-month revenue change
WITH monthly AS (
    SELECT date_trunc('month', ordered_at) AS month,
           sum(total_amount)               AS revenue
    FROM sales_orders
    GROUP BY 1
)
SELECT month,
       revenue,
       lag(revenue)  OVER (ORDER BY month)                      AS prev_month,
       revenue - lag(revenue) OVER (ORDER BY month)             AS change,
       round( 100.0 * (revenue - lag(revenue) OVER (ORDER BY month))
              / lag(revenue) OVER (ORDER BY month), 1)          AS pct_change
FROM monthly
ORDER BY month;
```

`lag(col, n, default)` looks `n` rows back; `lead(...)` looks forward.

---

## 6. FIRST_VALUE / LAST_VALUE / NTH_VALUE

```sql
-- For each shipment, the FIRST and LATEST tracking status
SELECT shipment_id,
       status,
       recorded_at,
       first_value(status) OVER w AS first_status,
       last_value(status)  OVER w AS latest_status
FROM shipment_tracking
WHERE shipment_id IN (SELECT id FROM shipments LIMIT 5)
WINDOW w AS (
    PARTITION BY shipment_id
    ORDER BY recorded_at
    ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
)
ORDER BY shipment_id, recorded_at;
```

Two things to notice:
- A named `WINDOW w AS (...)` clause lets multiple functions share one definition.
- `last_value` needs the **full** frame (`UNBOUNDED ... FOLLOWING`), otherwise the default
  frame stops at the current row and "last" is just the current row — a classic gotcha.

> For "the latest row per group," `DISTINCT ON` (lesson 9) is often simpler than
> `last_value`.

---

## 7. NTILE — buckets / percentiles

```sql
-- Split customers into 4 spending quartiles
SELECT customer_id, total_spent,
       ntile(4) OVER (ORDER BY total_spent DESC) AS quartile
FROM customers
WHERE total_spent > 0
LIMIT 40;
```

---

## ✅ Try it yourself

1. Rank warehouses by total 2025 revenue using `rank()`.
2. Top 5 best-selling variants **per warehouse** (units sold), using `row_number()` in a CTE.
3. Running total of `qty` in `inventory_movements` for one variant, ordered by `performed_at`.
4. For monthly new-customer counts, add a `lead()` column showing next month's count.
5. Within each `customer_segment`, rank customers by `total_spent` with `dense_rank()`.
6. Compute a 30-day moving average of daily order counts for 2025.
