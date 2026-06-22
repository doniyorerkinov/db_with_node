# Lesson 09 — Advanced Patterns

> Goal: a grab-bag of professional patterns this schema was *designed* to teach —
> `DISTINCT ON`, generated columns, append-log vs snapshot, double-entry sanity checks,
> and `GROUPING SETS`.

---

## 1. DISTINCT ON — the latest row per group

`shipment_tracking` is an append-only event log. To get the **current** status of each
shipment you want the most recent event per `shipment_id`. PostgreSQL's `DISTINCT ON` is
the cleanest tool:

```sql
SELECT DISTINCT ON (shipment_id)
       shipment_id, status, location, recorded_at
FROM shipment_tracking
ORDER BY shipment_id, recorded_at DESC;   -- ORDER BY must lead with the DISTINCT ON cols
```

`DISTINCT ON (x)` keeps the **first** row per `x` according to `ORDER BY`. Put the group
key first, then the tiebreaker that decides which row wins (`recorded_at DESC` = newest).

Equivalent with a window function (lesson 5) — same result, more verbose:

```sql
SELECT shipment_id, status, location, recorded_at
FROM (
    SELECT *, row_number() OVER (PARTITION BY shipment_id ORDER BY recorded_at DESC) AS rn
    FROM shipment_tracking
) t
WHERE rn = 1;
```

Use `DISTINCT ON` for "latest per group"; use `row_number()` when you need top-N (N>1) or
the rank value itself.

---

## 2. Generated columns — computed, stored, never inserted

Several tables have `GENERATED ALWAYS AS (...) STORED` columns. You query them like normal
columns but can't write to them:

| Table | Column | Formula |
|---|---|---|
| `inventory` | `qty_available` | `qty_on_hand - qty_reserved` |
| `sales_order_items` | `line_total` | `qty * unit_price - discount + tax` |
| `purchase_order_items` | `total_cost` | `qty_ordered * unit_cost` |
| `inventory_count_items` | `qty_variance` | `qty_counted - qty_system` |

```sql
-- Locations that are oversold (reserved more than on hand → negative availability)
SELECT variant_id, location_id, qty_on_hand, qty_reserved, qty_available
FROM inventory
WHERE qty_available < 0
LIMIT 20;
```

```sql
-- Stock count discrepancies (system vs physical)
SELECT variant_id, location_id, qty_system, qty_counted, qty_variance
FROM inventory_count_items
WHERE qty_variance <> 0
ORDER BY abs(qty_variance) DESC
LIMIT 20;
```

Trying `INSERT INTO inventory (qty_available) ...` is an error — that's the point.

---

## 3. Append-only log vs pre-computed snapshot

This is the central performance lesson of the whole DB. Two ways to know current stock:

**(a) Replay the log** — sum every movement (correct, but reads 11.7M rows):

```sql
SELECT variant_id,
       sum(CASE WHEN movement_type IN ('RECEIVE','RETURN') THEN qty
                WHEN movement_type IN ('SHIP','PICK')       THEN -qty
                ELSE 0 END) AS net_qty
FROM inventory_movements
WHERE variant_id = 100
GROUP BY variant_id;
```

**(b) Read the snapshot** — the `inventory` table is the pre-summed result (instant):

```sql
SELECT variant_id, sum(qty_on_hand) AS on_hand
FROM inventory
WHERE variant_id = 100
GROUP BY variant_id;
```

> 🔑 The lesson: snapshots/summary tables (`inventory`, `daily_sales_summaries`,
> `monthly_inventory_snapshots`, `customer_lifetime_value_log`) trade storage + write
> effort for read speed. `EXPLAIN ANALYZE` both approaches to see the orders-of-magnitude
> difference.

### Validate the snapshot against the live calculation

```sql
-- Does daily_sales_summaries match a live recompute for one day/warehouse/channel?
WITH live AS (
    SELECT warehouse_id, channel_id,
           count(*)          AS orders,
           sum(total_amount) AS revenue
    FROM sales_orders
    WHERE ordered_at >= '2025-06-01' AND ordered_at < '2025-06-02'
    GROUP BY warehouse_id, channel_id
)
SELECT s.warehouse_id, s.channel_id,
       s.order_count, live.orders,
       s.gross_revenue, live.revenue
FROM daily_sales_summaries s
JOIN live ON live.warehouse_id = s.warehouse_id
         AND live.channel_id   = s.channel_id
WHERE s.summary_date = '2025-06-01';
```

---

## 4. Double-entry accounting sanity check

`financial_transactions` is a double-entry ledger: every event posts equal Debits (`D`)
and Credits (`C`). A correct ledger always balances to zero:

```sql
SELECT
  sum(amount) FILTER (WHERE entry_type = 'D') AS total_debits,
  sum(amount) FILTER (WHERE entry_type = 'C') AS total_credits,
  sum(CASE WHEN entry_type = 'D' THEN amount ELSE -amount END) AS should_be_zero
FROM financial_transactions;
```

Per source document, debits and credits should also match:

```sql
SELECT reference_type, reference_id,
       sum(CASE WHEN entry_type='D' THEN amount ELSE -amount END) AS imbalance
FROM financial_transactions
GROUP BY reference_type, reference_id
HAVING sum(CASE WHEN entry_type='D' THEN amount ELSE -amount END) <> 0
LIMIT 20;     -- ideally returns nothing
```

---

## 5. GROUPING SETS / ROLLUP / CUBE — subtotals in one query

Get per-group rows **and** grand totals together:

```sql
-- Revenue per channel, per status, plus subtotals and a grand total
SELECT ch.name AS channel,
       o.status,
       sum(o.total_amount) AS revenue
FROM sales_orders o
JOIN sales_channels ch ON ch.id = o.channel_id
WHERE o.ordered_at >= '2025-06-01' AND o.ordered_at < '2025-07-01'
GROUP BY ROLLUP (ch.name, o.status)
ORDER BY ch.name NULLS LAST, o.status NULLS LAST;
```

Rows where a column is `NULL` are the subtotal/total lines. `CUBE(a,b)` gives every
combination; `GROUPING SETS ((a),(b),())` lets you specify exactly which subtotals.

---

## 6. UPSERT — INSERT ... ON CONFLICT

How the seed scripts keep `inventory` unique per `(variant_id, location_id)`:

```sql
INSERT INTO inventory (variant_id, location_id, qty_on_hand, qty_reserved)
VALUES (100, 5, 50, 0)
ON CONFLICT (variant_id, location_id)
DO UPDATE SET qty_on_hand = inventory.qty_on_hand + EXCLUDED.qty_on_hand;
```

`EXCLUDED` is the row you *tried* to insert. Run this inside `BEGIN; ... ROLLBACK;` if you
just want to see it work without changing data.

---

## ✅ Try it yourself

1. Current status of every shipment with `DISTINCT ON`, then count shipments per current
   status.
2. Find `sales_order_items` where `line_total` (generated) doesn't equal your manual
   recompute — should be empty (proves the generated column).
3. Compare live monthly revenue vs `daily_sales_summaries` aggregated to month, for all of
   2025 — flag any month that disagrees.
4. Verify the whole `financial_transactions` ledger balances to zero.
5. Build a `ROLLUP` report: units sold per brand per month with brand subtotals.
6. For one variant, prove the `inventory` snapshot equals the net of its
   `inventory_movements`.

> Next: [10 — Querying from Node.js](10_nodejs_queries.md) — run all of this from app code.
