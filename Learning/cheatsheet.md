# 📋 SQL Cheat Sheet — Computer Store WMS

One-page reference. Pairs with the lessons and [`../DATABASE.md`](../DATABASE.md).

---

## Query skeleton (logical run order)

```sql
SELECT   cols / aggregates          -- 5. project
FROM     table  JOIN other ON ...   -- 1. sources
WHERE    row_filter                 -- 2. filter rows
GROUP BY cols                       -- 3. bucket
HAVING   group_filter               -- 4. filter groups
ORDER BY cols                       -- 6. sort
LIMIT n OFFSET m;                   -- 7. page
```

---

## Operators & predicates

| Need | Syntax |
|---|---|
| Range | `x BETWEEN a AND b` (inclusive) — prefer `>= a AND < b` for timestamps |
| Set membership | `x IN (1,2,3)` / `x = ANY(array)` |
| Pattern | `LIKE 'A%'`, `ILIKE '%a%'` (`%`=many, `_`=one) |
| Null test | `x IS NULL`, `x IS NOT NULL` |
| Null-safe ≠ | `a IS DISTINCT FROM b` |
| Fallback value | `COALESCE(x, fallback)` |
| Divide-by-zero guard | `x / NULLIF(y, 0)` |
| Conditional value | `CASE WHEN c THEN a ELSE b END` |

---

## Joins

```sql
JOIN  t ON t.id = u.t_id      -- INNER: matches on both sides
LEFT JOIN t ON ...            -- keep all left rows; right = NULL if no match
-- anti-join (rows with NO match):
LEFT JOIN t ON ...  WHERE t.id IS NULL
-- self-join (hierarchy, one level):
FROM cat c JOIN cat p ON p.id = c.parent_id
```
Rule: right-table conditions → `ON`; left-table conditions → `WHERE`.

---

## Aggregates

```sql
count(*), count(col), count(DISTINCT col)
sum(x), avg(x), min(x), max(x), round(x, 2)
sum(x) FILTER (WHERE cond)            -- conditional aggregate
string_agg(col, ', ' ORDER BY col)    -- join into one string
array_agg(col)                        -- build an array
```

## Dates

```sql
date_trunc('month', ts)    -- snap to month start
EXTRACT(hour FROM ts)      -- pull a part out
ts >= '2025-06-01' AND ts < '2025-07-01'   -- the safe month filter
now(), current_date
```

---

## Window functions

```sql
fn(...) OVER (PARTITION BY g ORDER BY o [frame])
row_number() | rank() | dense_rank()       -- ranking
lag(x[, n[, dflt]]) | lead(...)            -- prev / next row
sum(x) OVER (ORDER BY d)                    -- running total
avg(x) OVER (ORDER BY d ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)  -- moving avg
ntile(4) OVER (ORDER BY x)                  -- quartiles
first_value/last_value/nth_value(...)
```
Top-N per group → compute `row_number()` in a CTE, then `WHERE rn <= N`.

---

## Subqueries / CTEs

```sql
WHERE x > (SELECT avg(x) FROM t)            -- scalar
WHERE EXISTS (SELECT 1 FROM t WHERE ...)    -- correlated; NOT EXISTS for "none"
WITH a AS (...), b AS (... a ...)           -- chained CTEs
SELECT * FROM b;
```

## Recursive (trees)

```sql
WITH RECURSIVE r AS (
  SELECT ... WHERE parent_id IS NULL        -- anchor (roots)
  UNION ALL
  SELECT ... FROM tbl JOIN r ON tbl.parent_id = r.id   -- descend
)
SELECT * FROM r;
```

## DISTINCT ON (latest per group)

```sql
SELECT DISTINCT ON (grp) grp, status, ts
FROM t ORDER BY grp, ts DESC;
```

---

## JSONB & arrays (`audit_logs`)

```sql
new_data ->> 'status'           -- value as TEXT
new_data -> 'k'                 -- value as JSON
new_data #>> '{a,b}'            -- nested path → text
new_data @> '{"status":"X"}'    -- containment (GIN-indexable)
new_data ? 'key'                -- has key (?| any, ?& all)

'status' = ANY(changed_fields)              -- array membership
changed_fields @> ARRAY['a','b']            -- contains all
changed_fields && ARRAY['a','b']            -- overlaps
... , LATERAL unnest(changed_fields) AS f   -- array → rows
```

---

## EXPLAIN / performance

```sql
EXPLAIN ANALYZE SELECT ...;       -- runs it; shows estimate + actual
-- Look for: Index Scan (good) vs Seq Scan on big tables (suspect)
```
Index killers: function on the column (`date_trunc(col)=`), leading `%` in LIKE,
`<>`/`NOT`, type mismatch. FK columns are already indexed here.

---

## Safe experimentation

```sql
BEGIN;
  -- UPDATE / DELETE / CREATE INDEX ...
ROLLBACK;   -- undo   (COMMIT to keep)
```

```sql
INSERT INTO t (...) VALUES (...)
ON CONFLICT (cols) DO UPDATE SET col = EXCLUDED.col;   -- upsert
```

---

## This DB's biggest tables (mind the LIMIT)

| Table | Rows | Watch for |
|---|---|---|
| inventory_movements | 11.7M | append-only log; sum to get stock |
| audit_logs | 8.4M | JSONB + array columns |
| shipment_tracking | 7.7M | latest-per-shipment (`DISTINCT ON`) |
| financial_transactions | 7.2M | double-entry; D/C must balance |
| sales_order_items | 6.3M | line_total is GENERATED |
| sales_orders | 1.79M | central table; `(ordered_at, status)` index |

## Self-referencing trees
`product_categories.parent_id`, `accounts.parent_id`, `departments.parent_id`

## Generated columns (read-only)
`inventory.qty_available`, `sales_order_items.line_total`,
`purchase_order_items.total_cost`, `inventory_count_items.qty_variance`,
`inventory_adjustments.qty_delta`, `employee_shifts.hours_worked`

---

## psql quick keys
`\dt` tables · `\d name` describe · `\di` indexes · `\timing on` · `\x` expanded · `\q` quit
