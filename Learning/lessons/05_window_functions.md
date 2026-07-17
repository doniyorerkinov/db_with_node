# Lesson 05 — Window Functions

> Goal: compute across a set of rows **related to the current row** — rankings, running
> totals, previous/next values, moving averages — **without** collapsing rows the way
> `GROUP BY` does.

This is the lesson that separates intermediate from advanced SQL. It's also the single
most common topic in real analytics and reporting work. Take it slowly — read every
example, run it, then tweak it.

Keep [`../../DATABASE.md`](../../DATABASE.md) open for the schema and
[`../cheatsheet.md`](../cheatsheet.md) for the syntax summary.

---

## 1. The core idea: a "window" beside each row

`GROUP BY` turns 1000 rows into a few summary rows — you **lose** the individual rows.
A **window function** keeps all 1000 rows and adds a new column computed over a "window"
of related rows.

Compare the two side by side:

```sql
-- GROUP BY: collapses to ONE row — you lose every individual order
SELECT avg(total_amount) AS overall_avg
FROM sales_orders
WHERE ordered_at >= '2025-06-01' AND ordered_at < '2025-06-02';

-- WINDOW: keeps EVERY order, adds the average next to each one
SELECT order_number,
       total_amount,
       avg(total_amount) OVER () AS overall_avg
FROM sales_orders
WHERE ordered_at >= '2025-06-01' AND ordered_at < '2025-06-02'
LIMIT 20;
```

`OVER ()` = "the window is the whole result set." Every row gets the global average
**next to** its own amount. No collapsing.

### Why this matters (business framing)

> "Show me each order, and how far above or below the daily average it was."

You can't answer that with `GROUP BY` alone — grouping throws away the individual orders.
Window functions let you keep the detail **and** show the summary in the same query:

```sql
SELECT order_number,
       total_amount,
       round(avg(total_amount) OVER (), 2)               AS day_avg,
       round(total_amount - avg(total_amount) OVER (), 2) AS diff_from_avg
FROM sales_orders
WHERE ordered_at >= '2025-06-01' AND ordered_at < '2025-06-02'
ORDER BY diff_from_avg DESC
LIMIT 20;
```

### The mental model

Every window function has the same three-part shape:

```text
   fn(...)   OVER (  PARTITION BY ...   ORDER BY ...   [frame]  )
   ^^^^^^          ^^^^^^^^^^^^^^^^^^   ^^^^^^^^^^^^   ^^^^^^^
   what to         which group          in what        how many
   compute         (reset per group)    order          rows around me
```

- **`fn(...)`** — what to compute: `sum`, `avg`, `count`, `rank()`, `lag()`, etc.
- **`OVER`** — "do this as a window function; do NOT collapse rows."
- **`PARTITION BY`** — optional: reset the calculation for each group (like `GROUP BY`, but rows survive).
- **`ORDER BY`** — optional: the order rows are processed in (required for ranking, running totals, lag/lead).
- **frame** — optional: exactly which rows around the current one to include.

> **New to SQL?** For now just remember: `fn() OVER (...)` = "calculate something across
> many rows, but keep every row." Everything else is refining *which* rows.
>
> **Experienced?** The window is evaluated *after* `WHERE`, `GROUP BY`, and `HAVING`, but
> *before* the final `SELECT`-list projection, `DISTINCT`, and `ORDER BY`. That timing
> explains almost every "why can't I reference this / filter on this" gotcha in the lesson.

---

## 2. PARTITION BY — one window per group

`PARTITION BY` restarts the window for each group. Think of it as a `GROUP BY` that
doesn't merge the rows — each row still comes out, but the calculation resets per group.

```sql
-- Each order line, plus that order's line count and the order's biggest line
SELECT oi.order_id,
       oi.variant_id,
       oi.line_total,
       count(*)           OVER (PARTITION BY oi.order_id) AS lines_in_order,
       max(oi.line_total) OVER (PARTITION BY oi.order_id) AS biggest_line
FROM sales_order_items oi
WHERE oi.order_id IN (
    SELECT id FROM sales_orders
    WHERE ordered_at >= '2025-06-01' AND ordered_at < '2025-06-02'
    LIMIT 50
)
ORDER BY oi.order_id;
```

### See the difference: with vs without PARTITION BY

Imagine three orders with 2, 4, and 3 lines.

```text
-- count(*) OVER ()                    -- count(*) OVER (PARTITION BY order_id)
order_id | count                       order_id | count
100      | 9   ← total of ALL rows     100      | 2   ← only order 100's lines
100      | 9                           100      | 2
200      | 9                           200      | 4   ← only order 200's lines
...      | 9                           ...      | ...
```

Without `PARTITION BY`, the window is the whole table. With it, the window resets per
order.

### Business framing

> "On each invoice line, also show how many line items are on that invoice and what share
> of the invoice total this line represents."

```sql
SELECT ii.invoice_id,
       ii.description,
       ii.line_total,
       count(*)          OVER (PARTITION BY ii.invoice_id) AS items_on_invoice,
       round(100.0 * ii.line_total
             / sum(ii.line_total) OVER (PARTITION BY ii.invoice_id), 1) AS pct_of_invoice
FROM invoice_items ii
WHERE ii.invoice_id IN (SELECT id FROM invoices LIMIT 20)
ORDER BY ii.invoice_id, pct_of_invoice DESC;
```

That `pct_of_invoice` — a row's value divided by its group's total — is one of the most
useful window patterns you'll ever write. It's impossible with plain `GROUP BY` because
you'd lose the individual line.

> **Tip:** You can `PARTITION BY` multiple columns:
> `PARTITION BY warehouse_id, channel_id` resets per (warehouse, channel) combination.

---

## 3. Ranking: ROW_NUMBER, RANK, DENSE_RANK

These need `ORDER BY` inside `OVER(...)` — it defines the ranking order. All three number
the rows; they differ only in how they treat **ties**.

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

Given four salaries `5000, 4000, 4000, 3000`:

| Function | Result | Behavior on ties |
|---|---|---|
| `row_number()` | 1, 2, 3, 4 | always unique — ties broken arbitrarily |
| `rank()` | 1, 2, 2, 4 | ties share a rank, then **skips** (no 3) |
| `dense_rank()` | 1, 2, 2, 3 | ties share a rank, **no skip** |

**When to use which (business framing):**

- `row_number()` — "give me exactly one winner per group," pagination, dedup.
- `rank()` — "Olympic medals": two silvers means no bronze.
- `dense_rank()` — "top 3 *price levels*," where gaps make no sense.

> **Common beginner trap:** `PARTITION BY id ORDER BY ...` where `id` is the primary key
> gives every row a rank of `1` — because each partition has exactly one row. Partition by
> a column that actually **groups multiple rows** (`brand_id`, `category_id`, `warehouse_id`).

### "Top N per group" — the killer pattern

You **cannot** put a window function in `WHERE` (windows are computed *after* `WHERE`).
So compute the rank in a CTE, then filter in an outer query:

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

This "rank in a CTE, filter outside" is worth memorizing — you will reach for it
constantly (best-selling products per category, most recent order per customer, top
earner per department, etc.).

> **`row_number` vs `rank` for Top-N:** use `row_number()` when you want *exactly* N rows.
> Use `rank()`/`dense_rank()` when ties should all be included (e.g. "if two products tie
> for 3rd, show both").

---

## 4. Running totals & moving windows (frames)

Add a **frame** to accumulate values. With `ORDER BY` and no explicit frame, the default
frame is "all rows from the start of the partition up to the current row" — i.e. a
running total.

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

Notice the two levels: the inner query aggregates to one row per day (`GROUP BY`), then
the window function accumulates **across** those daily rows. Aggregation and windowing
often work together like this.

### Moving average (last 7 days)

```sql
SELECT day,
       daily_revenue,
       round(avg(daily_revenue) OVER (
           ORDER BY day
           ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
       ), 2) AS rolling_7day_avg
FROM (
    SELECT date_trunc('day', ordered_at) AS day,
           sum(total_amount)             AS daily_revenue
    FROM sales_orders
    WHERE ordered_at >= '2025-06-01' AND ordered_at < '2025-07-01'
    GROUP BY 1
) d
ORDER BY day;
```

### Frame syntax reference

| Frame | Meaning |
|---|---|
| `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` | start of partition → current row (the running-total default) |
| `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` | current row + 6 before it (7-row moving window) |
| `ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING` | previous, current, next (3-row window) |
| `ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING` | current row → end of partition |

> **`ROWS` vs `RANGE`:** `ROWS` counts physical rows; `RANGE` groups rows with the same
> `ORDER BY` value together. For most day-by-day work `ROWS` is what you want. Reach for
> `RANGE` only when tied ordering values must be treated as one unit.

### Business framing — smoothed trends

> "Show me a 7-day smoothed sales trend so daily spikes don't distract the executives."

Moving averages exist precisely to smooth noisy daily data into a readable trend line —
this is the query behind almost every dashboard trend chart.

---

## 5. LAG & LEAD — peek at the previous/next row

`lag()` looks **backward**, `lead()` looks **forward**. This is how you compute
"change from last period" without a self-join.

```sql
-- Month-over-month revenue change
WITH monthly AS (
    SELECT date_trunc('month', ordered_at) AS month,
           sum(total_amount)               AS revenue
    FROM sales_orders
    WHERE ordered_at >= '2025-01-01' AND ordered_at < '2026-01-01'
    GROUP BY 1
)
SELECT month,
       revenue,
       lag(revenue) OVER (ORDER BY month)               AS prev_month,
       revenue - lag(revenue) OVER (ORDER BY month)     AS change,
       round(100.0 * (revenue - lag(revenue) OVER (ORDER BY month))
             / lag(revenue) OVER (ORDER BY month), 1)   AS pct_change
FROM monthly
ORDER BY month;
```

`lag(col, n, default)`:

- `n` — how many rows back (default 1)
- `default` — value to use when there's no previous row (default `NULL`)

```sql
lag(revenue, 1, 0) OVER (ORDER BY month)   -- previous month, or 0 for the first month
lead(revenue)      OVER (ORDER BY month)   -- next month's revenue
```

### Business framing — period-over-period

> "For each month, show growth % versus the previous month."
> "For each shipment status event, how long until the next status change?"

Anything phrased as "compared to the previous / next ___" is a `lag`/`lead` problem.

```sql
-- Time between consecutive tracking events for a shipment
SELECT shipment_id,
       status,
       recorded_at,
       lead(recorded_at) OVER (PARTITION BY shipment_id ORDER BY recorded_at)
         - recorded_at AS time_to_next_event
FROM shipment_tracking
WHERE shipment_id IN (SELECT id FROM shipments LIMIT 5)
ORDER BY shipment_id, recorded_at;
```

---

## 6. FIRST_VALUE / LAST_VALUE / NTH_VALUE

Grab a specific row's value from within the window.

```sql
-- For each shipment, its FIRST and LATEST tracking status side by side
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

- A named `WINDOW w AS (...)` clause lets multiple functions **share one window
  definition** — cleaner than repeating the `OVER (...)` three times.
- **`last_value` gotcha:** the default frame stops at the *current* row, so `last_value`
  would just return the current row. You must give it the **full** frame
  (`ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`) to see the true last value.

> For "just the latest row per group," `DISTINCT ON` (lesson 9) is usually simpler than
> `last_value`. Use `first_value`/`last_value` when you need that value **alongside every
> row**, not just the one row.

---

## 7. NTILE — buckets / percentiles

`ntile(n)` splits rows into `n` roughly equal buckets.

```sql
-- Split customers into 4 spending quartiles (1 = top spenders)
SELECT customer_id,
       total_spent,
       ntile(4) OVER (ORDER BY total_spent DESC) AS quartile
FROM customers
WHERE total_spent > 0
LIMIT 40;
```

### Business framing — customer tiers

> "Divide customers into 4 tiers by spend so marketing can target the top 25%."
> "Bucket products into deciles by units sold."

```sql
-- Which spending quartile is the cutoff — show the min spend per quartile
WITH bucketed AS (
    SELECT customer_id, total_spent,
           ntile(4) OVER (ORDER BY total_spent DESC) AS quartile
    FROM customers
    WHERE total_spent > 0
)
SELECT quartile,
       count(*)        AS customers,
       min(total_spent) AS floor_spend,
       max(total_spent) AS ceil_spend
FROM bucketed
GROUP BY quartile
ORDER BY quartile;
```

---

## 8. PERCENT_RANK & CUME_DIST (relative standing)

For "what percentile is this row in?" questions.

```sql
-- Where does each product's price stand within its category? (0.0 = cheapest, 1.0 = priciest)
SELECT p.name,
       p.base_price,
       pc.name AS category,
       round(percent_rank() OVER (PARTITION BY p.category_id
                                  ORDER BY p.base_price)::numeric, 3) AS price_percentile
FROM products p
JOIN product_categories pc ON pc.id = p.category_id
ORDER BY p.category_id, price_percentile DESC
LIMIT 40;
```

- `percent_rank()` — relative rank from 0 to 1.
- `cume_dist()` — cumulative distribution: fraction of rows at or below this one.

---

## 9. Common gotchas (read before the challenges)

1. **Can't filter on a window in `WHERE`.** Compute it in a CTE/subquery, filter outside.
   (Windows run *after* `WHERE`.)
2. **`PARTITION BY` a unique key → every rank is 1.** Partition by a real group.
3. **`last_value` returns the current row** unless you set the full
   `UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` frame.
4. **Window vs GROUP BY:** if you find yourself wanting both the detail rows *and* a
   summary, that's a window function. If you only want the summary, use `GROUP BY`.
5. **`ORDER BY` inside `OVER` ≠ `ORDER BY` at the end.** The one inside controls the
   window's logic; the one at the end controls how results are displayed. You often need
   both.
6. **Windows are allowed only in `SELECT` and `ORDER BY`**, never in `WHERE`, `GROUP BY`,
   or `HAVING`.

---

## ✅ Try it yourself — 18 challenges

No answers here — run each, sanity-check the row counts and numbers, and adjust until it
looks right. They escalate from basic to genuinely tricky.

### Warm-up: OVER() and PARTITION BY (1–4)

**1.** For 20 orders on any single day, show each `order_number`, its `total_amount`, and
the average `total_amount` across those orders using `OVER ()`. Add a column for the
difference from the average.

**2.** For each `sales_order_items` row in 30 orders, show the line's `line_total` and
what **percentage** it is of its order's total (`sum(...) OVER (PARTITION BY order_id)`).

**3.** For each `product_variants` row, show its `price_modifier` alongside the
**average** `price_modifier` of all variants of the same product
(`PARTITION BY product_id`).

**4.** For each employee, show their `salary` and the average salary of their `position_id`
(partition by position), plus how far above/below that average they are.

### Ranking (5–9)

**5.** Rank all warehouses by their total 2025 revenue using `rank()`. Show the rank,
warehouse name, and revenue.

**6.** Within each `brand`, rank products by `base_price` descending with `dense_rank()`.
Show only the results for 3 brands of your choice.

**7.** Top 5 best-selling variants **per warehouse** (by `sum(qty)` from
`sales_order_items` joined through `sales_orders`), using `row_number()` in a CTE.

**8.** For each `customer_segment`, rank customers by `total_spent` with `dense_rank()`,
and return only the top 3 per segment.

**9.** Find the single most recent order **per customer** (use `row_number()` partitioned
by `customer_id`, ordered by `ordered_at DESC`, filtered to `rn = 1`), for 50 customers.

### Running totals & moving windows (10–13)

**10.** Running cumulative revenue by day for July 2025 (inner `GROUP BY` day, outer
`sum() OVER (ORDER BY day)`).

**11.** For one variant of your choice, a running total of `qty` in `inventory_movements`
ordered by `performed_at`.

**12.** A 7-day moving average of **daily order counts** for the first quarter of 2025.

**13.** Running cumulative units sold **per warehouse** for 2025 (partition by warehouse,
order by day) — so each warehouse has its own independent running total.

### LAG / LEAD (14–16)

**14.** Month-over-month **order count** change for 2025, with an absolute change column
and a percentage change column.

**15.** For monthly new-customer counts in 2024, add a `lead()` column showing next
month's count, and a column for the growth from this month to next.

**16.** For the tracking events of 5 shipments, compute the time gap between each event
and the **next** one using `lead(recorded_at)`.

### Buckets & percentiles (17–18)

**17.** Split all products into 10 deciles by `base_price` using `ntile(10)`; then show,
per decile, how many products and the min/max price.

**18.** Using `percent_rank()`, find products that are in the **top 5%** most expensive
within their category (hint: compute the percentile in a CTE, then filter
`>= 0.95` outside).

---

## Where this shows up next

- **Lesson 09 (Advanced Patterns)** — `DISTINCT ON` for "latest per group," gaps-and-islands.
- **Lesson 07 (Indexing)** — how `ORDER BY` inside windows interacts with indexes.
- Nearly every real dashboard/report query combines a `GROUP BY` inner query with a window
  function on top — exactly the two-level shape in sections 4 and 5.
