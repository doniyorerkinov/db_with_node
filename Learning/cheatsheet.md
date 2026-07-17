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

### WHERE vs ON with LEFT JOIN

```sql
-- condition in ON: keeps all left rows, only attaches matching right rows
FROM customers c
LEFT JOIN sales_orders so ON so.customer_id = c.id AND so.status = 'DELIVERED'
-- result: all customers kept; non-delivered orders show NULL

-- condition in WHERE: silently turns LEFT JOIN into INNER JOIN
FROM customers c
LEFT JOIN sales_orders so ON so.customer_id = c.id
WHERE so.status = 'DELIVERED'
-- result: customers with no delivered orders are dropped entirely
```

### JOIN type by business requirement

| Business says | JOIN type | Condition placement |
| --- | --- | --- |
| "only customers who have an order" | INNER JOIN | WHERE |
| "all customers, attach order if exists" | LEFT JOIN | ON |
| "customers who have NEVER ordered" | LEFT JOIN | WHERE IS NULL (anti-join) |
| "all products including unsold ones" | LEFT JOIN | ON |
| "only products that were actually sold" | INNER JOIN | WHERE |
| "attach only B2B orders, keep all customers" | LEFT JOIN + subquery | ON |

### Key question before writing the query

"Does the business care about rows with no match?"

- Yes → LEFT JOIN
- No → INNER JOIN

```sql
-- Set operations (stack rows; same columns/types). ORDER BY/LIMIT at the very end.
SELECT ... UNION     SELECT ...   -- either side, de-duped
SELECT ... UNION ALL SELECT ...   -- either side, keep dups (faster)
SELECT ... INTERSECT SELECT ...   -- in both
SELECT ... EXCEPT    SELECT ...   -- in first, not second
```

| Business says | Use |
| --- | --- |
| "combine two feeds into one list" | `UNION ALL` (add `'kind'` tag column to each side) |
| "combine and remove duplicates" | `UNION` |
| "things in **both** lists" | `INTERSECT` |
| "in list A but **not** in list B" | `EXCEPT` (A on top, B below) |

`EXCEPT`/`INTERSECT` are set-based alternatives to `NOT EXISTS`/`EXISTS`. Column names
come from the first query; a single `ORDER BY`/`LIMIT` at the end applies to the whole.

---

## Expressions (SELECT-list)

```sql
col AS alias            t AS u          -- rename (alias usable in ORDER BY, not WHERE)
qty * price - disc      7.0 / 2         -- arithmetic (int/int truncates!)
CASE WHEN c THEN a WHEN d THEN b ELSE z END   -- branching value
'1999'::int   CAST(x AS date)   ts::date      -- type casts
a || b   concat(a,b)   split_part(email,'@',2)   upper/lower/trim/length/substring/replace
COALESCE(x,fb)   NULLIF(a,b)   a IS DISTINCT FROM b   GREATEST/LEAST(...)
```

---

## Aggregates

```sql
count(*), count(col), count(DISTINCT col)
sum(x), avg(x), min(x), max(x), round(x, 2)
sum(x) FILTER (WHERE cond)            -- conditional aggregate
string_agg(col, ', ' ORDER BY col)    -- join into one string
array_agg(col)                        -- build an array
```

### Aggregate by business requirement

| Business says | Use |
| --- | --- |
| "how many rows total" | `count(*)` |
| "how many have a value (skip NULLs)" | `count(col)` |
| "how many *different* X" | `count(DISTINCT col)` |
| "total / average / biggest / smallest" | `sum` / `avg` / `max` / `min` |
| "revenue **per** channel / month / warehouse" | `GROUP BY` that column + aggregate |
| "count only the ones that match X, per group" | `count(*) FILTER (WHERE X)` |
| "keep only groups where the total > N" | `GROUP BY ... HAVING sum(x) > N` |
| "list all names in each group as one string" | `string_agg(name, ', ')` |

- `WHERE` filters rows **before** grouping; `HAVING` filters groups **after**.
- `count(col)` skips NULLs; `count(*)` counts every row — matters on LEFT JOINs.
- Want detail rows **kept** alongside the summary? That's a window function, not GROUP BY.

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
percent_rank() | cume_dist()               -- relative standing (0..1)
first_value/last_value/nth_value(...)
```
Top-N per group → compute `row_number()` in a CTE, then `WHERE rn <= N`.

The three-part shape: `fn()` = what to compute · `PARTITION BY` = which group to
reset for · `ORDER BY` = order for ranking/running/lag.

### Window function by business requirement

| Business says | Function |
| --- | --- |
| "each row + a summary next to it (avg, total, count)" | `avg/sum/count(...) OVER (...)` |
| "share of the group each row represents (%)" | `x / sum(x) OVER (PARTITION BY g)` |
| "give me exactly one winner per group" | `row_number()` |
| "Olympic ranking — ties share, then skip" | `rank()` |
| "top N price/score *levels*, no gaps" | `dense_rank()` |
| "top N rows **per** group" | `row_number()` in CTE → `WHERE rn <= N` |
| "running / cumulative total" | `sum(x) OVER (ORDER BY d)` |
| "smoothed N-day trend" | `avg(x) OVER (ORDER BY d ROWS BETWEEN n PRECEDING AND CURRENT ROW)` |
| "change vs previous / next period" | `lag(x)` / `lead(x)` |
| "split into N tiers / quartiles / deciles" | `ntile(N)` |
| "what percentile is this row in" | `percent_rank()` / `cume_dist()` |
| "first / last value across the group" | `first_value` / `last_value` (needs full frame) |

### PARTITION BY — which key?

Take the noun after **"per" / "for each" / "within each" / "their own"** → that's the
partition key. No such word → probably bare `OVER ()` or just `OVER (ORDER BY ...)`.
Never partition by a unique key (every group would have one row).

### Gotchas

- Windows run **after** `WHERE` — can't filter on them in the same level → compute in a
  CTE, filter outside.
- SELECT aliases (`biggest_line`) aren't usable by other columns in the same SELECT →
  wrap in a CTE to reuse them.
- `last_value` needs `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`, else it
  returns the current row.
- Window vs GROUP BY: want detail rows **and** a summary → window. Want only the summary
  → `GROUP BY`.

---

## Subqueries / CTEs

```sql
WHERE x > (SELECT avg(x) FROM t)            -- scalar
WHERE EXISTS (SELECT 1 FROM t WHERE ...)    -- correlated; NOT EXISTS for "none"
WITH a AS (...), b AS (... a ...)           -- chained CTEs
SELECT * FROM b;
```

### Subquery / CTE by business requirement

| Business says | Use |
| --- | --- |
| "compare each row to a single overall number (avg, max)" | scalar subquery `> (SELECT avg(x) ...)` |
| "compare each row to its **own group's** number" | correlated subquery (`WHERE t2.grp = t.grp`) |
| "X that **has at least one** related Y" | `WHERE EXISTS (...)` |
| "X that has **no** related Y" | `WHERE NOT EXISTS (...)` or LEFT JOIN + `IS NULL` |
| "build it in readable steps / reuse a result" | `WITH` CTE(s) |
| "filter on a computed/aggregated value" | compute in a CTE, filter in the outer query |
| "compare each group to the average **across groups**" | CTE, then `WHERE x > (SELECT avg(x) FROM cte)` |

- **Correlated** = the subquery references the outer row (runs per row; can be slow but
  expressive). **Non-correlated** = runs once, same value for all rows.
- `EXISTS` vs `IN`: `EXISTS` is usually safer with NULLs and often faster on big tables.
- Reach for a CTE the moment you need a value in `WHERE`, in a later calc, or twice.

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

Business: "the **latest / first** row per group" (latest tracking status per shipment,
newest order per customer). The `ORDER BY` must start with the same `grp`, then the
tie-breaker (`ts DESC` = latest). Simpler than `row_number() = 1` for this one job.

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

## Writing data (DML)

```sql
INSERT INTO t (a,b) VALUES (1,2), (3,4) RETURNING id;   -- multi-row + get new id
UPDATE t SET a = a + 1 WHERE id = 5 RETURNING *;        -- ⚠️ no WHERE = ALL rows
UPDATE t SET x = s.x FROM (SELECT ...) s WHERE s.id = t.id;  -- update from a query
DELETE FROM t WHERE cond;                               -- ⚠️ no WHERE = ALL rows
```

```sql
BEGIN;
  SELECT qty FROM inventory WHERE id = 5 FOR UPDATE;    -- lock row vs oversell
  UPDATE inventory SET qty = qty - 1 WHERE id = 5;
COMMIT;        -- or ROLLBACK;  (SAVEPOINT name / ROLLBACK TO name for partial)
```

Workflow: `SELECT count(*)` first → `BEGIN` → change w/ `RETURNING` → verify → `ROLLBACK`/`COMMIT`.

---

## Node.js (`pg`)  — see lesson 10

```js
const { query, pool } = require('./src/db/connection');
const { rows } = await query('SELECT * FROM t WHERE id = $1', [id]);  // $1 = params[0]
await query('SELECT * FROM products WHERE id = ANY($1)', [[1,2,3]]);  // array param
// txn: one client → BEGIN → work → COMMIT / catch ROLLBACK / finally client.release()
await pool.end();   // in standalone scripts so the process can exit
```

- **Never** string-concat user input into SQL — always `$1` params (injection).
- `NUMERIC` columns come back as **strings**; `Number(x)` for math.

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
