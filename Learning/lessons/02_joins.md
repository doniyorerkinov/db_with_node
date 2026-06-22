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

> 💡 The `WHERE right_table.some_column IS NULL` after a `LEFT JOIN` is the classic way
> to ask "which left rows have no partner?". You'll use it constantly.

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

## ✅ Try it yourself

1. List 20 order lines with the **product name, brand name, and warehouse code** for each.
   (Hint: `sales_order_items → sales_orders → warehouses`, and the product chain.)
2. Find suppliers that have **no** `supplier_contacts` rows (anti-join).
3. Show each warehouse with the **city name and country name** it sits in.
4. For 10 recent shipments, show the **order number** and the **carrier name**.
5. List `product_variants` that have **no** `inventory` row anywhere (never stocked).
6. Show employees with their **position title** and **department name**.
7. Use `EXCEPT` to list `customer_id`s that appear in `sales_orders` but never in
   `product_reviews` (customers who bought but never reviewed).
8. Build a combined feed with `UNION ALL`: tag rows `'order'` vs `'return'` from
   `sales_orders` and `sales_returns` for June 2025, sorted newest first.
