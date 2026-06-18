# Lesson 07 — Indexing & EXPLAIN ANALYZE

> Goal: understand *why* a query is fast or slow, read a query plan, and know when an
> index helps. This is the payoff of having 59M rows — you can actually feel it.

---

## 1. What an index is (the 30-second version)

A table is a pile of rows on disk. Without an index, finding `customer_id = 12345`
means reading **every** row (a "sequential scan"). An index is a sorted, B-tree side
structure that lets PostgreSQL jump straight to matching rows — like the index at the
back of a book instead of reading every page.

Trade-off: indexes speed up reads but slow down writes (every INSERT/UPDATE must also
update the index) and use disk. So you index columns you **filter, join, or sort on
often** — not every column.

In this DB, **every foreign-key column already has an index**, plus some extras (see the
"Indexes" table in [`../DATABASE.md`](../../DATABASE.md)).

---

## 2. EXPLAIN vs EXPLAIN ANALYZE

```sql
EXPLAIN  SELECT ...;          -- show the PLAN only (doesn't run the query)
EXPLAIN ANALYZE SELECT ...;   -- actually RUNS it, shows estimated AND real timings
```

> ⚠️ `EXPLAIN ANALYZE` **executes** the statement. Safe for `SELECT`; for
> `UPDATE/DELETE` wrap it in `BEGIN; ... ROLLBACK;` so it doesn't persist.

Add options for more detail:

```sql
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT * FROM sales_orders WHERE customer_id = 12345;
```

---

## 3. Reading a plan — Seq Scan vs Index Scan

Run this and look at the top node:

```sql
EXPLAIN ANALYZE
SELECT * FROM sales_orders WHERE customer_id = 12345;
```

You want to see something like:

```
Index Scan using idx_sales_orders_customer_id on sales_orders
  (cost=0.43..8.45 rows=3 width=...) (actual time=0.03..0.05 rows=3 loops=1)
  Index Cond: (customer_id = 12345)
```

- **Index Scan** — good, it used the FK index.
- `cost=...` — planner's estimate (arbitrary units). `actual time=...` — real ms.
- `rows=3` estimate vs `rows=3` actual — close estimates = healthy statistics.

Now force a comparison. Filter on a column with **no** index:

```sql
EXPLAIN ANALYZE
SELECT * FROM sales_orders WHERE shipping_amount = 9.99;
```

You'll likely see **`Seq Scan on sales_orders`** reading ~1.79M rows — much slower. That
contrast (Index Scan vs Seq Scan) is the single most important thing to recognize.

---

## 4. Watch an index get used — build one, measure before/after

Pick a column without a dedicated index, e.g. `sales_orders.order_number` is UNIQUE
(indexed), but `shipments.tracking_number` has a *partial* index. Let's demo on a fresh
column. **Run inside a transaction so you can undo it:**

```sql
-- BEFORE
EXPLAIN ANALYZE SELECT * FROM customers WHERE total_spent > 100000;
-- (likely Seq Scan over ~208k rows)

BEGIN;
CREATE INDEX tmp_cust_spent ON customers (total_spent);
EXPLAIN ANALYZE SELECT * FROM customers WHERE total_spent > 100000;
-- (now an Index Scan / Bitmap Index Scan — compare actual time)
ROLLBACK;   -- drops the temp index, leaving the DB unchanged
```

> 💡 After creating an index in real life you'd run `ANALYZE customers;` to refresh
> statistics so the planner knows about it.

---

## 5. Composite indexes & column order

This DB has `sales_orders (ordered_at, status)`. A composite index helps queries that
filter on a **left-to-right prefix** of its columns:

| Query filter | Uses `(ordered_at, status)`? |
|---|---|
| `WHERE ordered_at >= ...` | ✅ yes (leading column) |
| `WHERE ordered_at >= ... AND status = ...` | ✅ best case |
| `WHERE status = ...` alone | ❌ no (status isn't the leading column) |

Test it:

```sql
EXPLAIN ANALYZE
SELECT * FROM sales_orders
WHERE ordered_at >= '2025-06-01' AND ordered_at < '2025-07-01'
  AND status = 'DELIVERED';
```

---

## 6. Partial indexes

This DB uses several (e.g. `notifications (is_read) WHERE is_read = FALSE`). A partial
index only covers rows matching its predicate — smaller and faster for that specific
query:

```sql
EXPLAIN ANALYZE
SELECT * FROM notifications WHERE is_read = FALSE LIMIT 50;
```

The planner can only use it when your `WHERE` matches the index's predicate.

---

## 7. Things that secretly disable an index

Even with an index present, these patterns force a scan:

```sql
-- ❌ Function on the indexed column → index on the raw column can't be used
WHERE date_trunc('day', ordered_at) = '2025-06-01'
-- ✅ Rewrite as a range so the index on ordered_at works
WHERE ordered_at >= '2025-06-01' AND ordered_at < '2025-06-02'

-- ❌ Leading wildcard can't use a normal B-tree
WHERE email LIKE '%gmail.com'
-- ✅ Trailing wildcard can
WHERE email LIKE 'john%'

-- ❌ Implicit type mismatch / NOT / <> often skip indexes
WHERE status <> 'DELIVERED'
```

---

## 8. A practical optimization workflow

1. Write the correct query first. Correct-but-slow beats fast-but-wrong.
2. `EXPLAIN ANALYZE` it. Find the slowest node (highest `actual time`, biggest `rows`).
3. Is it a `Seq Scan` on a big table where you filter/join? → candidate for an index.
4. Add the index **in a transaction**, re-measure, decide if the win is worth it.
5. Check estimate vs actual `rows` — wildly off? Run `ANALYZE table;` to refresh stats.
6. Remember writes pay for every index — don't index speculatively.

---

## ✅ Try it yourself

1. `EXPLAIN ANALYZE` a lookup by `order_number` (UNIQUE → indexed) vs by `tracking_number`
   on `shipments`. Compare the scan types.
2. Find a query over `inventory_movements` (11.7M rows) that does a `Seq Scan`, then make
   it an Index Scan by filtering on `performed_at` (which is indexed).
3. Compare the two "review count per product" approaches from lesson 4 (correlated
   subquery vs `LEFT JOIN ... GROUP BY`) with `EXPLAIN ANALYZE`.
4. Create a temp composite index on `audit_logs (table_name, record_id)` *(already exists
   — verify with `\d audit_logs`)* and confirm a 2-column lookup uses it.
5. Show that `WHERE date_trunc('month', ordered_at) = '2025-06-01'` is slower than the
   equivalent range query, and explain why from the plan.
