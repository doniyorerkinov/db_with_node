# 🧩 Challenges — Computer Store WMS

30 graded problems against the real database. Difficulty:

- ⭐ Easy — lessons 1–2
- ⭐⭐ Intermediate — lessons 3–4
- ⭐⭐⭐ Advanced — lessons 5–6, 8
- ⭐⭐⭐⭐ Expert — lessons 7, 9 + combining everything

**Rules of engagement:** write the query, run it, check it returns sensible numbers.
Then compare with [`solutions.md`](solutions.md) — but try first! The struggle is the
learning. Many problems have several valid answers.

> Reminder: cap exploratory queries with `LIMIT`, and verify with `count(*)` before
> running heavy aggregates over the multi-million-row tables.

---

## ⭐ Easy (SELECT / WHERE / JOIN)

**E1.** List the 20 most expensive **non-discontinued** products with their brand name.

**E2.** How many customers are flagged `is_business = TRUE`?

**E3.** Show all `warehouse_zones` of type `'PICKING'` along with their warehouse code.

**E4.** Find product variants with `ram_gb >= 32` **and** `storage_gb >= 1000`. Show 20.

**E5.** List orders placed on **2025-12-25** (Christmas) — order number, customer_id, total.

**E6.** Show the 15 brands whose country of origin is the USA (`countries.code = 'US'`).

**E7.** Find shipments that are still `'IN_TRANSIT'` and were created before 2025-06-01.

**E8.** List the distinct `discount_type` values and how many discounts use each.

### More easy practice (E9–E28)

**E9.** List the **15 cheapest** non-discontinued products (cheapest first) with brand name.

**E10.** How many customers were created in **January 2024** (`customers.created_at`)?

**E11.** Show 20 `product_variants` whose `color` is `'Black'` **and** `ram_gb >= 16`.

**E12.** Show 20 shipments whose `status` is `'DELIVERED'`, most recently created first.

**E13.** List the **distinct** `reason` values in `inventory_adjustments`.

**E14.** The 10 most recent orders (by `ordered_at`) with `total_amount` over **$5,000**.

**E15.** Find brands whose `name` contains `'sam'` (case-insensitive) — use `ILIKE`.

**E16.** Show 20 products `released_at` **on or after 2024-01-01**, newest first.

**E17.** How many employees were **hired in 2024** (`employees.hire_date`)?

**E18.** List suppliers with `rating = 5`, showing supplier name **and** their country name.

**E19.** List all carriers with their `website` and `phone`.

**E20.** Show 20 `CANCELLED` orders with their `order_number` and `cancelled_at` timestamp.

**E21.** How many `product_reviews` have `rating = 5` **and** `is_verified = TRUE`?

**E22.** List the **distinct** `status` values that appear in `payments`.

**E23.** How many customers have a `tax_number` (i.e. it `IS NOT NULL`)?

**E24.** Show the cities in the **USA** (`countries.code = 'US'`) with their `name` and `state`.

**E25.** List 20 warehouses with the **city name** they sit in (`warehouses → cities`).

**E26.** How many `inventory` rows are **out of stock** (`qty_available = 0`)?

**E27.** Show 20 `sales_order_items` that have a non-empty `notes` value.

**E28.** List the 10 highest-paid employees — `first_name`, `last_name`, `salary`.

---

## ⭐⭐ Intermediate (GROUP BY / HAVING / subqueries / CTEs)

**I1.** Revenue and order count **per sales channel** for the year 2025, highest revenue
first.

**I2.** Top 10 products by **total units sold** (sum of `sales_order_items.qty`).

**I3.** Customers who have spent **more than $100,000** across `DELIVERED` orders. Show
email + total.

**I4.** For each warehouse, the total `qty_on_hand` currently in `inventory`.

**I5.** Average product `rating` per product, only for products with **≥ 100** reviews.

**I6.** Count of new customers **per month** in 2024 (use `date_trunc`).

**I7.** Products that have **never been ordered** (`NOT EXISTS` against
`sales_order_items` via variants).

**I8.** Per `customer_segment`, the number of customers and their average `total_spent`.

**I9.** Which 10 suppliers offer the **most** distinct variants (`supplier_products`)?

**I10.** Using a CTE: monthly revenue for 2025, then return only the months above the
yearly monthly **average**.

---

## ⭐⭐⭐ Advanced (windows / recursion / JSONB)

**A1.** Top 3 most expensive products **per brand** (`row_number()` in a CTE).

**A2.** Month-over-month revenue change and **percent change** for 2025 (`lag()`).

**A3.** Running cumulative revenue **by day** for December 2025.

**A4.** Rank customers **within their segment** by `total_spent` using `dense_rank()`;
show the top 3 per segment.

**A5.** Print the **product category tree** as an indented hierarchy with depth
(`WITH RECURSIVE`).

**A6.** For account `1000`, sum `financial_transactions.amount` across the account **and
all its descendants** (recursive subtree + aggregate).

**A7.** From `audit_logs`, the **10 most frequently changed columns** for table
`sales_orders` (`unnest(changed_fields)`).

**A8.** Audit rows where an order's `status` changed **to** `'CANCELLED'`
(JSONB `old_data`/`new_data`).

**A9.** A 7-day **moving average** of daily order counts for Q4 2025.

**A10.** For each shipment, its **current** (latest) tracking status using `DISTINCT ON`,
then count shipments per current status.

---

## ⭐⭐⭐⭐ Expert (performance + multi-domain)

**X1.** Find the current stock of variant `100` two ways — by summing
`inventory_movements`, and by reading the `inventory` snapshot — and `EXPLAIN ANALYZE`
both. Explain the difference.

**X2.** Verify the entire `financial_transactions` ledger balances (total debits = total
credits), and list any `reference_type/reference_id` group that doesn't balance.

**X3.** Build a monthly **cohort retention** sketch: for customers who first ordered in
Jan 2025, how many ordered again in each subsequent month of 2025?

**X4.** "Customers at risk": customers whose **most recent** order is more than 6 months
before 2025-12-31, who previously spent over $5,000. (windows or `DISTINCT ON` + filter)

**X5.** Reconcile `daily_sales_summaries` against a **live** recompute from `sales_orders`
for all of 2025 month-by-month; flag any month where revenue differs by more than $1.

**X6.** Top 5 best-selling variant **per warehouse** (units), with product + brand names —
combine a window function, a 4-table join, and a per-group filter.

**X7.** Find the single slowest query you can construct over `inventory_movements` that
does a `Seq Scan`, then rewrite it to use an Index Scan on `performed_at`. Show both
plans.

**X8.** "Inventory accuracy report": per warehouse, the number of
`inventory_count_items` with a non-zero `qty_variance` and the total absolute variance,
ranked worst-first.

---

When you're done, open [`solutions.md`](solutions.md). Each solution includes the query
**and** a short note on *why* it's written that way.
