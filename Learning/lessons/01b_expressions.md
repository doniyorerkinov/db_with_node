# Lesson 01b — Expressions: aliases, CASE, casting, arithmetic & strings

> Goal: stop just *reading* columns and start *computing* new values in the `SELECT`
> list — rename them, do math on them, branch with `CASE`, convert types, and mangle
> text. This fills the gap between lesson 01 (filtering rows) and lesson 03 (aggregation).

Everything here happens in the `SELECT` clause (and you can reuse it in `WHERE`,
`ORDER BY`, etc.). Nothing modifies data.

---

## 1. Aliases — naming columns and tables

An **alias** renames a column or table for the duration of the query. You've already
seen them in lesson 02; here's the rule.

```sql
-- Column alias with AS (the AS is optional but read clearer)
SELECT base_price            AS price,
       base_price * 1.20     AS price_with_tax
FROM products
LIMIT 5;
```

```sql
-- Table alias: short name you reuse to qualify columns
SELECT p.name, p.base_price
FROM products AS p          -- 'p' is the alias; AS is optional here too
LIMIT 5;
```

Two gotchas:

- A column alias defined in `SELECT` **cannot** be used in the same `WHERE` (because
  `WHERE` runs *before* `SELECT` — remember the logical order from lesson 01). It *can*
  be used in `ORDER BY` and `GROUP BY`.
- If an alias contains spaces or capitals you must double-quote it: `AS "Price (USD)"`.

```sql
SELECT base_price * 1.20 AS price_with_tax
FROM products
ORDER BY price_with_tax DESC   -- ✅ alias works in ORDER BY
LIMIT 5;
-- WHERE price_with_tax > 100  -- ❌ would error: column doesn't exist yet
```

---

## 2. Arithmetic & computed columns

Standard operators: `+ - * /`, modulo `%`, power `^`. Watch **integer division**.

```sql
SELECT oi.qty,
       oi.unit_price,
       oi.qty * oi.unit_price              AS gross_line,
       oi.qty * oi.unit_price - oi.discount_amount AS net_line
FROM sales_order_items oi
LIMIT 10;
```

```sql
-- Integer division truncates! 7 / 2 = 3, not 3.5
SELECT 7 / 2        AS oops,      -- 3
       7.0 / 2      AS better,    -- 3.5000000000000000
       7 / 2.0      AS also_fine; -- 3.5
```

> 💡 If both sides are integers, the result is an integer. Multiply one side by `1.0`
> (or cast — see §4) to force decimal math. This bites people computing percentages.

`round(x, 2)` controls decimal places:

```sql
SELECT round(avg(total_amount), 2) AS avg_order_value
FROM sales_orders
WHERE ordered_at >= '2025-01-01';
```

---

## 3. CASE — branching inside a query

`CASE` is SQL's `if/else`. It returns a value, so it lives wherever a value can go:
`SELECT`, `WHERE`, `ORDER BY`, even inside aggregates (you'll do that in lesson 03).

### Searched CASE (most common)

```sql
SELECT order_number,
       total_amount,
       CASE
         WHEN total_amount >= 5000 THEN 'big'
         WHEN total_amount >= 1000 THEN 'medium'
         ELSE 'small'
       END AS order_size
FROM sales_orders
ORDER BY ordered_at DESC
LIMIT 20;
```

Rows fall through top-to-bottom; the first matching `WHEN` wins. If nothing matches and
there's no `ELSE`, the result is `NULL`.

### Simple CASE (compare one expression to values)

```sql
SELECT order_number,
       CASE status
         WHEN 'DELIVERED' THEN '✅ done'
         WHEN 'SHIPPED'   THEN '🚚 on the way'
         ELSE '⏳ in progress'
       END AS friendly_status
FROM sales_orders
LIMIT 20;
```

### CASE to sort in a custom order

```sql
-- Order statuses by their lifecycle stage, not alphabetically
SELECT order_number, status
FROM sales_orders
ORDER BY CASE status
           WHEN 'PENDING'   THEN 1
           WHEN 'CONFIRMED' THEN 2
           WHEN 'SHIPPED'   THEN 3
           WHEN 'DELIVERED' THEN 4
           ELSE 99
         END
LIMIT 20;
```

> 💡 Preview of lesson 03: `count(*) FILTER (WHERE status = 'SHIPPED')` is shorthand for
> `sum(CASE WHEN status = 'SHIPPED' THEN 1 ELSE 0 END)`. `CASE` is the older, portable
> way to do conditional aggregation.

---

## 4. Type casting — converting between types

Two equivalent syntaxes: the PostgreSQL `::` operator and the standard `CAST(x AS type)`.

```sql
SELECT '1999'::int            AS as_integer,
       19.99::numeric(10,2)   AS as_money,
       CAST('2025-06-22' AS date) AS as_date,
       42::text               AS as_text;
```

Real uses on this DB:

```sql
-- Force decimal division by casting one operand
SELECT count(*) FILTER (WHERE is_business) ::numeric
       / count(*)                                  AS business_fraction
FROM customers;
```

```sql
-- Truncate a timestamp to just the date
SELECT ordered_at::date AS order_day, total_amount
FROM sales_orders
ORDER BY ordered_at DESC
LIMIT 10;
```

> ⚠️ A failing cast throws an error (`invalid input syntax for type integer: "abc"`).
> Make sure the text really is convertible, or filter first.

---

## 5. String functions

| Need | Function |
|---|---|
| Glue strings | `a || b` or `concat(a, b, ...)` |
| Length | `length(s)` |
| Upper / lower | `upper(s)`, `lower(s)` |
| Trim whitespace | `trim(s)`, `ltrim`, `rtrim` |
| Substring by position | `substring(s, start, len)` |
| Split & pick a piece | `split_part(s, delimiter, n)` |
| Find position | `position(needle IN s)` |
| Replace | `replace(s, from, to)` |
| Pad | `lpad(s, len, fill)`, `rpad(...)` |

```sql
-- Build a display label from two columns
SELECT b.name || ' — ' || p.name AS full_name
FROM products p
JOIN brands b ON b.id = p.brand_id
LIMIT 10;
```

```sql
-- Pull the numeric part out of order numbers like 'ORD-0000000042'
SELECT order_number,
       split_part(order_number, '-', 2)::bigint AS seq
FROM sales_orders
ORDER BY ordered_at DESC
LIMIT 10;
```

```sql
-- Extract the domain from a customer email
SELECT email,
       split_part(email, '@', 2) AS domain
FROM customers
LIMIT 10;
```

> 💡 `concat(...)` ignores `NULL` arguments; the `||` operator returns `NULL` if **any**
> operand is `NULL`. Use `concat` (or `COALESCE`) when a column might be missing.

---

## 6. NULL-aware helpers

You met `COALESCE` in lesson 01. Two more you'll reach for constantly:

```sql
-- NULLIF(a, b) → NULL when a = b. Classic divide-by-zero guard:
SELECT sum(total_amount) / NULLIF(count(*), 0) AS avg_order
FROM sales_orders
WHERE ordered_at >= '2025-06-01';
```

```sql
-- IS DISTINCT FROM: like <> but treats NULL as a normal, comparable value.
-- Find rows where the shipped status actually changed, even across NULLs.
SELECT 'a'  IS DISTINCT FROM 'b'  AS differ,    -- true
       NULL IS DISTINCT FROM 'b'  AS null_vs_b, -- true  (plain <> gives NULL!)
       NULL IS DISTINCT FROM NULL AS both_null; -- false
```

`GREATEST(...)` / `LEAST(...)` pick the max/min across columns (not rows):

```sql
SELECT order_number,
       GREATEST(subtotal, total_amount) AS bigger,
       LEAST(subtotal, total_amount)    AS smaller
FROM sales_orders
LIMIT 10;
```

---

## ✅ Try it yourself

1. Show 20 products with `base_price` and a `price_band` column that reads `'premium'`
   (≥ 2000), `'mid'` (≥ 500), or `'budget'` otherwise — using `CASE`.
2. For 20 order lines, compute the gross amount (`qty * unit_price`) rounded to 2 decimals.
3. List 15 customers with their email **domain** only (everything after the `@`).
4. Build a single `label` column for products: `BRAND / Product Name` in uppercase.
5. Compute the fraction of orders that are `'DELIVERED'` — cast carefully so you don't get
   integer `0`. (Hint: `count(*) FILTER (...)::numeric / count(*)`.)
6. Sort 20 orders so that `'PENDING'` comes first and `'DELIVERED'` last, using a `CASE`
   in `ORDER BY`.

> Next: [01c — Writing data (INSERT / UPDATE / DELETE / transactions)](01c_dml_transactions.md).
