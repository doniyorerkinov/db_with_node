# Lesson 01c — Writing data: INSERT, UPDATE, DELETE & transactions

> Goal: change the database safely. Until now every query only *read* rows. Now you'll
> *create*, *modify*, and *remove* them — and wrap risky changes in transactions you can
> undo.

> ⚠️ You're working on a real 59M-row database. **Every example here runs inside
> `BEGIN ... ROLLBACK`** so nothing is permanent. Read §4 first if you're nervous.

---

## 1. INSERT — create rows

```sql
INSERT INTO product_reviews (product_id, customer_id, rating, is_verified, helpful_count)
VALUES (1, 1, 5, TRUE, 0);
```

- Columns you don't list take their **default** (or `NULL`, or an auto `SERIAL` id).
- Always list the columns explicitly. `INSERT INTO t VALUES (...)` without a column list
  breaks the moment someone adds a column.

Insert several rows at once — one round trip, much faster than many single inserts:

```sql
INSERT INTO product_reviews (product_id, customer_id, rating)
VALUES
  (1, 1, 5),
  (1, 2, 4),
  (2, 1, 3);
```

### RETURNING — get back what the database generated

Postgres can hand you the inserted row (including its new `id`) in the same statement:

```sql
INSERT INTO product_reviews (product_id, customer_id, rating)
VALUES (1, 1, 5)
RETURNING id, created_at;
```

> 💡 `RETURNING` works on `UPDATE` and `DELETE` too. It saves a second `SELECT` round
> trip — and in Node.js (lesson 10) it's how you learn the new primary key.

### INSERT ... SELECT — copy rows from a query

```sql
-- Snapshot every DELIVERED order number into some archive table (illustrative)
INSERT INTO order_archive (order_number, total_amount)
SELECT order_number, total_amount
FROM sales_orders
WHERE status = 'DELIVERED' AND ordered_at < '2024-02-01';
```

---

## 2. UPDATE — modify existing rows

```sql
UPDATE products
SET base_price = base_price * 1.10      -- 10% price bump
WHERE brand_id = 1;
```

> 🚨 **The single most dangerous SQL mistake:** forgetting `WHERE`.
> `UPDATE products SET base_price = 0;` rewrites **every** product. Postgres will not
> stop you. Always run the matching `SELECT count(*) FROM products WHERE ...;` first to
> see how many rows you're about to touch.

Update multiple columns, reference the old value, use `CASE`:

```sql
UPDATE sales_orders
SET status        = 'SHIPPED',
    shipping_amount = COALESCE(shipping_amount, 0) + 9.99
WHERE id = 12345
RETURNING id, status, shipping_amount;
```

### UPDATE ... FROM — update using another table

```sql
-- Refresh each customer's denormalized total_spent from their orders
UPDATE customers c
SET total_spent = agg.spent
FROM (
  SELECT customer_id, sum(total_amount) AS spent
  FROM sales_orders
  WHERE status = 'DELIVERED'
  GROUP BY customer_id
) agg
WHERE agg.customer_id = c.id;
```

---

## 3. DELETE — remove rows

```sql
DELETE FROM product_reviews
WHERE rating = 1 AND helpful_count = 0;
```

Same `WHERE` warning as `UPDATE`: no `WHERE` means **all rows gone**.

```sql
-- TRUNCATE empties a whole table fast (no per-row WHERE, can't be selective)
TRUNCATE product_reviews;     -- ⚠️ instant, not row-by-row; mind FKs
```

> 💡 **Foreign keys protect you.** Deleting a `customer` that still has `sales_orders`
> errors out (`violates foreign key constraint`) unless the FK was declared
> `ON DELETE CASCADE`. That's a feature — it stops you orphaning data.

---

## 4. Transactions — all-or-nothing, and your undo button

A **transaction** groups statements so they either *all* commit or *all* roll back.
This is your safety net for every experiment in this course.

```sql
BEGIN;                                   -- start

UPDATE products SET base_price = base_price * 2 WHERE brand_id = 1;
SELECT name, base_price FROM products WHERE brand_id = 1 LIMIT 5;  -- inspect

ROLLBACK;                                -- undo everything since BEGIN
-- (use COMMIT instead of ROLLBACK to make it permanent)
```

Inside the transaction your changes are visible **to you** but to nobody else until you
`COMMIT`. `ROLLBACK` throws them away as if they never happened.

### The ACID idea (why this matters)

- **Atomic** — all statements succeed or none do. A crash mid-transaction rolls back.
- **Consistent** — constraints (FKs, CHECKs) hold at commit time.
- **Isolated** — concurrent transactions don't see each other's half-done work.
- **Durable** — once `COMMIT` returns, it survives a power cut.

### Savepoints — partial rollback

```sql
BEGIN;
  INSERT INTO product_reviews (product_id, customer_id, rating) VALUES (1,1,5);
  SAVEPOINT after_first;
  INSERT INTO product_reviews (product_id, customer_id, rating) VALUES (1,2,9); -- oops, >5
  ROLLBACK TO after_first;      -- undo only the bad insert, keep the first
COMMIT;
```

---

## 5. Concurrency: row locks & `FOR UPDATE`

When two transactions touch the same row at once, Postgres uses **MVCC** (each sees a
consistent snapshot) plus locks. The pattern you'll actually need: **read a row, then
update it, without someone else changing it in between** — e.g. decrementing stock.

```sql
BEGIN;
  -- Lock this inventory row until we COMMIT; other txns wait here.
  SELECT quantity
  FROM inventory
  WHERE id = 5000
  FOR UPDATE;

  UPDATE inventory SET quantity = quantity - 1 WHERE id = 5000;
COMMIT;
```

Without `FOR UPDATE`, two sessions could both read `quantity = 1` and both sell the last
unit — the classic **lost update / oversell** bug.

> 💡 `FOR UPDATE SKIP LOCKED` is how job-queue tables hand a different row to each worker
> without them blocking each other. `FOR SHARE` allows concurrent reads but blocks writes.

---

## 6. A safe workflow for this course

1. `SELECT count(*) FROM t WHERE <your condition>;` — confirm the blast radius.
2. `BEGIN;`
3. Run your `UPDATE` / `DELETE` (add `RETURNING` to see exactly what changed).
4. `SELECT` to verify the result looks right.
5. `ROLLBACK;` to discard, or `COMMIT;` only when you're sure.

```sql
BEGIN;
  UPDATE sales_orders SET status = 'CANCELLED'
  WHERE id = 999999
  RETURNING id, status;
  -- looks good? COMMIT;   -- not sure? ROLLBACK;
ROLLBACK;
```

---

## ✅ Try it yourself

Wrap **every** one of these in `BEGIN; ... ROLLBACK;` so the DB stays clean.

1. Insert a new `product_reviews` row for product 1, return its generated `id`.
2. Insert three reviews in a single `INSERT` statement.
3. Bump `base_price` by 5% for every product of one brand — but first `SELECT count(*)`
   to see how many rows that hits.
4. Cancel a single order by `id` with `UPDATE ... RETURNING`, verify, then `ROLLBACK`.
5. Recompute one customer's `total_orders` from `sales_orders` using `UPDATE ... FROM`.
6. Open a transaction, `SELECT ... FOR UPDATE` one `inventory` row, decrement it, then
   `ROLLBACK`. Notice the row is unchanged afterward.

> Next: continue to [02 — JOINs](02_joins.md), or jump to
> [10 — Querying from Node.js](10_nodejs_queries.md) to run these from app code.
