# Lesson 02 — JOINs

> Goal: combine rows from multiple tables. The whole point of a relational database is
> that data is split across tables (normalized) and stitched back together at query time.

Keep [`../DATABASE.md`](../../DATABASE.md) open — the "Key Relationships Summary" table
tells you exactly which column joins to which.

---

## 1. Why join? The normalized model

`sales_orders` doesn't store the customer's email — it stores a `customer_id` that
*points* to the `customers` table. To show the email next to the order, you join:

```sql
SELECT o.order_number, o.total_amount, c.email
FROM sales_orders o
JOIN customers c ON c.id = o.customer_id
ORDER BY o.ordered_at DESC
LIMIT 20;
```

- `o` and `c` are **table aliases** — short names so you don't retype the full name.
- `ON c.id = o.customer_id` is the **join condition**: match each order to its customer.

---

## 2. INNER JOIN — only matching rows

`JOIN` (a.k.a. `INNER JOIN`) returns rows that have a match on **both** sides.

```sql
-- Product + its brand + its category, all three tables stitched together
SELECT p.name        AS product,
       b.name        AS brand,
       pc.name       AS category,
       p.base_price
FROM products p
JOIN brands             b  ON b.id  = p.brand_id
JOIN product_categories pc ON pc.id = p.category_id
ORDER BY p.base_price DESC
LIMIT 20;
```

Chain as many joins as you need. Each `JOIN ... ON ...` adds one table.

### A 4-table join: order line → variant → product → brand

```sql
SELECT o.order_number,
       b.name  AS brand,
       p.name  AS product,
       v.sku,
       oi.qty,
       oi.unit_price
FROM sales_order_items oi
JOIN sales_orders    o ON o.id = oi.order_id
JOIN product_variants v ON v.id = oi.variant_id
JOIN products        p ON p.id = v.product_id
JOIN brands          b ON b.id = p.brand_id
WHERE o.ordered_at >= '2025-06-01'
LIMIT 20;
```

### A 5-table join: which carrier shipped this order line?

```sql
-- For each shipped order line: product, qty, carrier, tracking number
SELECT p.name AS product,
       si.qty,
       car.name AS carrier,
       s.tracking_number,
       s.status
FROM shipment_items si
JOIN shipments        s   ON s.id = si.shipment_id
JOIN carriers          car ON car.id = s.carrier_id
JOIN sales_order_items oi  ON oi.id = si.order_item_id
JOIN product_variants  v   ON v.id = oi.variant_id
JOIN products          p   ON p.id = v.product_id
WHERE s.status = 'DELIVERED'
LIMIT 20;
```

### Joining the same fact table to two different dimensions

```sql
-- Each purchase order line: what we paid the supplier vs the product's current base_price
SELECT po.po_number,
       s.name  AS supplier,
       p.name  AS product,
       poi.unit_cost,
       p.base_price,
       (p.base_price - poi.unit_cost) AS markup
FROM purchase_order_items poi
JOIN purchase_orders po ON po.id = poi.po_id
JOIN suppliers       s  ON s.id = po.supplier_id
JOIN product_variants v ON v.id = poi.variant_id
JOIN products        p  ON p.id = v.product_id
ORDER BY markup DESC
LIMIT 20;
```

---

## 3. LEFT JOIN — keep the left side even with no match

`LEFT JOIN` keeps **every** row from the left table; columns from the right table are
`NULL` when there's no match. Essential for "find the things that DON'T have X".

```sql
-- Customers and their default address — keep customers even if they have no address
SELECT c.email, ca.city_id, ca.is_default
FROM customers c
LEFT JOIN customer_addresses ca
       ON ca.customer_id = c.id AND ca.is_default = TRUE
LIMIT 20;
```

### The "anti-join" pattern: find rows with NO match

```sql
-- Products that have never been reviewed
SELECT p.id, p.name
FROM products p
LEFT JOIN product_reviews r ON r.product_id = p.id
WHERE r.id IS NULL          -- the right side didn't match → NULL
LIMIT 20;
```

```sql
-- Customers who have never placed an order
SELECT c.id, c.email, c.created_at
FROM customers c
LEFT JOIN sales_orders o ON o.customer_id = c.id
WHERE o.id IS NULL
LIMIT 20;
```

```sql
-- Sales orders that were never invoiced
SELECT o.order_number, o.status, o.total_amount
FROM sales_orders o
LEFT JOIN invoices i ON i.order_id = o.id
WHERE i.id IS NULL
LIMIT 20;
```

> 💡 The `WHERE right_table.some_column IS NULL` after a `LEFT JOIN` is the classic way
> to ask "which left rows have no partner?". You'll use it constantly.

### LEFT JOIN to bring in an optional aggregate

```sql
-- Every supplier, with their number of POs (0 if they've never been ordered from)
SELECT s.name,
       count(po.id) AS po_count          -- count(col), not count(*): NULLs don't count
FROM suppliers s
LEFT JOIN purchase_orders po ON po.supplier_id = s.id
GROUP BY s.name
ORDER BY po_count ASC
LIMIT 20;
```

---

## 4. Putting the condition in ON vs WHERE (LEFT JOIN gotcha)

With a `LEFT JOIN`, a filter on the right table behaves very differently depending on
where you put it:

```sql
-- ✅ In ON: keep all customers; only attach DEFAULT addresses
LEFT JOIN customer_addresses ca ON ca.customer_id = c.id AND ca.is_default = TRUE

-- ❌ In WHERE: silently turns the LEFT JOIN into an INNER JOIN,
--    because rows where ca.is_default IS NULL get filtered out
LEFT JOIN customer_addresses ca ON ca.customer_id = c.id
WHERE ca.is_default = TRUE
```

Rule of thumb: **conditions about the right table go in `ON`; conditions about the left
table go in `WHERE`.**

See it with your own eyes — run both and compare row counts:

```sql
-- (A) correct: every customer kept, non-default rows just show NULL
SELECT count(*) FROM customers c
LEFT JOIN customer_addresses ca ON ca.customer_id = c.id AND ca.label = 'Work';

-- (B) buggy: customers with no 'Work' address vanish entirely
SELECT count(*) FROM customers c
LEFT JOIN customer_addresses ca ON ca.customer_id = c.id
WHERE ca.label = 'Work';
```

`(A)` returns one row per customer (matches `count(*) FROM customers`); `(B)` returns
only customers who happen to have a `'Work'` address — a different, smaller number.

---

## 5. Self-join — a table joined to itself

Used for hierarchies stored with `parent_id`. (Recursion comes in lesson 6; here we do
just one level.)

```sql
-- Each child category with its parent's name
SELECT child.name  AS category,
       parent.name AS parent_category
FROM product_categories child
JOIN product_categories parent ON parent.id = child.parent_id
ORDER BY parent.name, child.name;
```

```sql
-- Each department with its parent department
SELECT d.name AS department, p.name AS reports_into
FROM departments d
LEFT JOIN departments p ON p.id = d.parent_id
ORDER BY p.name NULLS FIRST, d.name;
```

```sql
-- Chart of accounts: each account with its parent account's code + name
SELECT a.code, a.name, a.account_type,
       parent.code AS parent_code, parent.name AS parent_name
FROM accounts a
LEFT JOIN accounts parent ON parent.id = a.parent_id
ORDER BY parent.code NULLS FIRST, a.code;
```

A self-join can also compare **sibling** rows — e.g. pairs of products in the same
category that are priced close to each other:

```sql
-- Pairs of distinct products in the same category within $50 of each other
SELECT p1.name AS product_a, p2.name AS product_b, p1.base_price, p2.base_price
FROM products p1
JOIN products p2
  ON p1.category_id = p2.category_id
 AND p1.id < p2.id                       -- avoid (A,B) AND (B,A) duplicates, and (A,A)
 AND abs(p1.base_price - p2.base_price) < 50
LIMIT 20;
```

---

## 6. Joining through a junction (many-to-many)

`supplier_products` is a junction table: it connects many suppliers to many variants.

```sql
-- Which suppliers can sell a given SKU, and at what cost?
SELECT s.name AS supplier, sp.unit_cost, sp.lead_time_days, sp.is_preferred
FROM supplier_products sp
JOIN suppliers        s ON s.id = sp.supplier_id
JOIN product_variants v ON v.id = sp.variant_id
WHERE v.sku = 'SKU-10001'        -- pick a real SKU from your data
ORDER BY sp.unit_cost;
```

`product_attribute_values` is a many-to-many between variants and attributes too — it's
the EAV (entity-attribute-value) pattern from lesson 8, but the join itself is the same
junction-table shape:

```sql
-- "Spec sheet" for one variant: attribute name + whichever value column is populated
SELECT pa.name AS attribute,
       coalesce(pav.value_text, pav.value_number::text, pav.value_bool::text) AS value
FROM product_attribute_values pav
JOIN product_attributes pa ON pa.id = pav.attribute_id
WHERE pav.variant_id = 42;
```

A junction table also lets you join **two different rows of the same "many" side**
through the bridge — e.g. every other supplier that also sells a SKU your preferred
supplier sells:

```sql
-- Alternative suppliers for whatever the preferred supplier sells
SELECT DISTINCT alt.name AS alternative_supplier, v.sku
FROM supplier_products pref
JOIN suppliers         pref_s ON pref_s.id = pref.supplier_id AND pref.is_preferred = TRUE
JOIN supplier_products alt_sp ON alt_sp.variant_id = pref.variant_id
                              AND alt_sp.supplier_id <> pref.supplier_id
JOIN suppliers         alt    ON alt.id = alt_sp.supplier_id
JOIN product_variants  v      ON v.id = pref.variant_id
LIMIT 20;
```

---

## 7. Set operations — stacking result sets vertically

A `JOIN` glues tables **side by side** (more columns). A **set operation** stacks two
result sets **on top of each other** (more rows). The two queries must produce the same
number of columns with compatible types.

```sql
-- All distinct cities that appear as either a warehouse location OR a customer address
SELECT city_id FROM warehouses
UNION
SELECT city_id FROM customer_addresses;
```

| Operator | Keeps | Removes duplicates? |
|---|---|---|
| `UNION` | rows in either query | ✅ yes (slower — it de-dupes) |
| `UNION ALL` | rows in either query | ❌ no (faster — use when you know they're distinct) |
| `INTERSECT` | rows in **both** queries | ✅ yes |
| `EXCEPT` | rows in the first but **not** the second | ✅ yes |

> 💡 Prefer `UNION ALL` unless you actually need duplicate removal — `UNION` sorts the
> whole result to dedupe, which is wasted work when the halves can't overlap.

A common use is labelling rows from different sources, then combining:

```sql
-- One unified "activity feed": orders and returns, tagged by kind
SELECT 'order'  AS kind, order_number  AS ref, ordered_at AS ts
FROM sales_orders
WHERE ordered_at >= '2025-06-01'
UNION ALL
SELECT 'return' AS kind, return_number AS ref, created_at AS ts
FROM sales_returns
WHERE created_at >= '2025-06-01'
ORDER BY ts DESC          -- ORDER BY applies to the combined result
LIMIT 20;
```

`INTERSECT` and `EXCEPT` are set-based alternatives to `EXISTS` / `NOT EXISTS`:

```sql
-- Customers who placed an order but never wrote a review
SELECT customer_id FROM sales_orders
EXCEPT
SELECT customer_id FROM product_reviews;
```

```sql
-- Cities that have BOTH a warehouse AND a supplier based there
SELECT city_id FROM warehouses
INTERSECT
SELECT city_id FROM suppliers WHERE city_id IS NOT NULL;
```

Notes:

- Column **names** come from the *first* query; the others just need matching types/order.
- A single `ORDER BY` / `LIMIT` at the very end applies to the whole combined set.

---

## 8. Performance note (preview of lesson 7)

Joins are fast **when the join columns are indexed**. In this DB, every foreign-key
column has an index, so `ON c.id = o.customer_id` uses the index on
`sales_orders.customer_id`. Joining on an **un-indexed** expression (e.g. a function of a
column) forces a slow scan. We'll measure this with `EXPLAIN ANALYZE` later.

---

## ✅ Try it yourself — 30 join challenges

No answers given here on purpose — run the query, sanity-check the row count, and tweak
it until it looks right. (The curated, *answered* challenge set across the whole
database lives in [`../challenges/challenges.md`](../challenges/challenges.md) — these
are join-specific reps to build muscle memory first.)

### INNER JOIN — multi-table chains (1–8)

**1.** List 20 order lines with the **product name, brand name, and warehouse code** for
each. (Hint: `sales_order_items → sales_orders → warehouses`, and the product chain.)

**2.** Show each warehouse with the **city name and country name** it sits in.

**3.** For 10 recent shipments, show the **order number** and the **carrier name**.

**4.** Show employees with their **position title** and **department name**.

**5.** List 20 `purchase_order_items` with the **supplier name**, **product name**, and
`unit_cost`, for POs with `status = 'RECEIVED'`.

**6.** For 20 `payments`, show the **order number**, **customer email**, and **payment
method name**.

**7.** List 20 `invoice_items` with the **invoice number** and the **product name** they
bill for.

**8.** Show 20 `sales_return_items` with the **return reason** (from `sales_returns`) and
the **product name** being returned.

### LEFT JOIN & anti-joins — find the gaps (9–16)

**9.** Find suppliers that have **no** `supplier_contacts` rows (anti-join).

**10.** List `product_variants` that have **no** `inventory` row anywhere (never stocked).

**11.** Find products that have **never appeared** in any `sales_order_items` row.

**12.** Find warehouses that have **no employees** assigned (`employees.warehouse_id`).

**13.** List shipments that have **no** `shipment_tracking` events at all.

**14.** Find discounts (`discounts`) that have **never been used** on a
`sales_orders.discount_id`.

**15.** List customers who have a `customer_addresses` row but **no `is_default = TRUE`**
address among them.

**16.** Find sales returns that have **no matching `credit_notes`** row yet.

### ON vs WHERE — prove the gotcha to yourself (17–20)

**17.** Write the *correct* version: every product kept, with its **primary** image
(`product_images.is_primary = TRUE`) attached via `LEFT JOIN ... ON`. Count the rows.

**18.** Write the *buggy* version of #17 — same join, but move `is_primary = TRUE` into
`WHERE`. Compare the row count to #17 and explain the difference.

**19.** Correctly `LEFT JOIN` customers to their `'VIP'`-segment orders only (condition on
`sales_channels.channel_type = 'B2B'` in the `ON` clause) so non-B2B customers are still
listed with `NULL`s.

**20.** Show that putting `o.status = 'CANCELLED'` in `WHERE` after a `LEFT JOIN` from
`customers` to `sales_orders` drops customers with zero orders — then fix it.

### Self-joins (21–24)

**21.** For each `product_categories` row with `level = 1`, show its parent category's
name and `sort_order`.

**22.** List every pair of **employees in the same position** (`position_id`) who are not
the same person — show both names once per pair (avoid mirrored duplicates).

**23.** For the `accounts` table, show every leaf account (`is_active = TRUE`, has no
children) together with its top-level parent's `name`.

**24.** Find pairs of `product_variants` belonging to **different products** that share
the exact same `(color, storage_gb, ram_gb)` combination.

### Many-to-many / junction tables (25–28)

**25.** For SKU `'SKU-10005'` (or any real SKU), list every supplier that sells it,
sorted cheapest first.

**26.** List the **attributes and values** (`product_attribute_values` +
`product_attributes`) for 5 variants of your choice, one row per attribute.

**27.** Find variants that are sold by **more than 3 different suppliers** (join +
`GROUP BY` + `HAVING`, previewing lesson 3).

**28.** For a price list of your choice, list every `variant_id` it prices **that is not
also priced** in the default price list (`price_lists.is_default = TRUE`) — combine a
junction join with an anti-join.

### Set operations (29–30)

**29.** Use `UNION ALL` to build a combined "money out" feed: `credit_notes` and
`inventory_adjustments` with `reason = 'DAMAGE'`, tagged by `kind`, for 2025, newest
first.

**30.** Use `EXCEPT` to find `supplier_id`s that appear in `supplier_products` but have
**never** had a `purchase_orders` row (suppliers we've never actually bought from).
