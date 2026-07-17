# Achievement Log

Progress tracker based on lessons completed and challenges solved.

---

## Lessons Completed

| Lesson | Topic | Status |
| --- | --- | --- |
| 01 | Basics — SELECT, Filter, Expressions, DML | Done |
| 02 | JOINs | Done |
| 03 | Aggregation & Grouping | Done |
| 04 | Subqueries & CTEs | Done |
| 05 | Window Functions | In progress |
| 06 | Recursive Trees | Pending |
| 07 | Indexing & EXPLAIN | Pending |
| 08 | JSONB & Arrays | Pending |
| 09 | Advanced Patterns | Pending |
| 10 | Node.js Queries | Pending |

---

## Challenges Completed

### Lesson 02 — JOINs (30 challenges)

| # | Topic | Result |
| --- | --- | --- |
| 1 | 5-table INNER JOIN — order lines with product, brand, warehouse | Correct (missing LIMIT) |
| 2 | Warehouse with city and country | Correct |
| 3 | 10 recent shipments with carrier | Correct (missing ORDER BY + LIMIT) |
| 4 | Employees with position title and department | Correct |
| 5 | Purchase order items for RECEIVED POs | Bug — wrong join condition (`poi.variant_id = po.id`) |
| 6 | Payments with order number, customer email, payment method | Correct (missing LIMIT) |
| 7 | Invoice items with invoice number and product name | Correct |
| 8 | Sales return items with reason and product name | Correct |
| 9 | Suppliers with no contacts (anti-join) | Correct |
| 10 | Variants with no inventory row | Bug — joined wrong table (`inventory_count_items` instead of `inventory`) |
| 11 | Products never ordered | Bug — variant-level instead of product-level |
| 12 | Warehouses with no employees | Bug — anti-join direction reversed |
| 13 | Shipments with no tracking events | Correct (extra unrelated query left in) |
| 14 | Discounts never used | Correct |
| 15 | Customers with no default address | Bug — WHERE per-row filter instead of GROUP BY/HAVING |
| 16 | Sales returns with no credit note | Correct (minor: filter on non-key column) |
| 17 | Correct LEFT JOIN with ON condition + count | Correct |
| 18 | Buggy LEFT JOIN with WHERE condition + count | Correct |
| 19 | LEFT JOIN customers to B2B orders only | Bug — two independent joins don't restrict orders |
| 20 | Prove WHERE drops zero-order customers, then fix | Incomplete — only wrote buggy version |
| 21 | Self-join product_categories — parent name and sort_order | Bug — selected child columns instead of parent |
| 22 | Pairs of employees in same position | Correct (missing e2 name in SELECT) |
| 23 | Leaf accounts with top-level parent | Skipped — requires recursive CTE (lesson 06) |
| 24 | Pairs of variants sharing same color/storage/ram | Bug — missing `product_id <>` condition, only one product name shown |
| 25 | Suppliers for a given SKU, cheapest first | Correct |
| 26 | Attributes and values for 5 variants | Correct |
| 27 | Variants sold by more than 3 suppliers | Correct (unnecessary join to suppliers) |
| 28 | Variants in chosen price list but not in default | Needed help — concept of joining same table twice for anti-join |
| 29 | UNION ALL — credit notes and damage adjustments for 2025 | Bug — applied DAMAGE filter to credit_notes; missing kind tag |
| 30 | EXCEPT — suppliers in supplier_products never in purchase_orders | Bug — wrong tables on both sides |

---

### Lesson 03 — Aggregation & Grouping

| # | Topic | Result |
| --- | --- | --- |
| 1 | Monthly revenue trend 2025 | Correct |
| 2 | Products per category, highest first | Correct |
| 3 | Total qty_on_hand per warehouse | Bug — `w.city_id` instead of `w.id` in join |
| 4 | Average rating per product with ≥ 50 reviews | Bug — HAVING `>= 0` instead of `>= 50` |
| 5 | Monthly new customers in 2024 | Correct |
| 6 | Inventory movements per movement_type for June 2025 | Correct |
| 7 | Suppliers selling > 100 distinct variants | Correct (minor: count on PK instead of variant_id) |

---

### Lesson 04 — Subqueries & CTEs

| # | Topic | Result |
| --- | --- | --- |
| 1 | Warehouse CTE — months above yearly average | Correct |
| 2 | Products above average price of their own category | Bug — non-correlated subquery (global avg instead of per-category) |
| 3 | Suppliers with no preferred products (NOT EXISTS) | Bug — missing `is_preferred = TRUE` condition |
| 4 | Two chained CTEs — top brand by units sold | Correct (minor: count vs sum qty) |
| 5 | Variants in supplier_products never ordered (NOT EXISTS) | Correct |
| I7 | Products never ordered (NOT EXISTS via variants) | Correct |
| I10 | Monthly revenue CTE, return months above average | Correct after guidance |

---

### Integrated Challenges (I1–I9)

| # | Topic | Result |
| --- | --- | --- |
| I1 | Revenue and order count per sales channel 2025 | Bug — missing ORDER BY; WHERE after LEFT JOIN; grouped by type not channel |
| I2 | Top 10 products by units sold | Bug — variant-level instead of product-level |
| I3 | Customers spent > $100k on DELIVERED orders | Bug — threshold 50000 instead of 100000; WHERE after LEFT JOIN |
| I4 | Total qty_on_hand per warehouse | Correct — self-fixed the join bug from lesson 03 |
| I5 | Average rating per product with ≥ 100 reviews | Correct — self-fixed the HAVING bug from lesson 03 |
| I6 | New customers per month 2024 | Done in lesson 03 try-it section |
| I8 | Customers per segment with average spend | Correct (approximation — total_spent was 0 in seed data) |
| I9 | Top 10 suppliers by distinct variants | Correct |

---

## Recurring Patterns to Watch

| Pattern | How many times hit |
| --- | --- |
| Wrong join column / wrong table (not verifying FK) | 3× (Q5, Q10, lesson 03 Q3) |
| Anti-join direction reversed | 1× (Q12) |
| WHERE after LEFT JOIN silently becomes INNER JOIN | 3× (Q15, I1, I3) |
| Selected wrong table's columns in self-join | 2× (Q21, Q24) |
| Missing condition from question wording | 4× (Q24, Q29, subquery Q2, subquery Q3) |
| Variant-level vs product-level granularity | 3× (Q11, I2, lesson 04 Q2) |
| Incomplete multi-part answer | 2× (Q20, Q29) |
| Missing LIMIT / ORDER BY | Multiple |

---

## Strengths

- Multi-table INNER JOIN chains — solid from early on
- Simple anti-join pattern (LEFT JOIN + WHERE IS NULL) — correct on first attempt most of the time
- GROUP BY / HAVING structure — learned quickly
- CTE syntax and chaining — picked up fast
- NOT EXISTS correlated subquery — got it right on first clean attempt
- Self-correcting — fixed known bugs (I4 join, I5 HAVING) without prompting

---

## Next

- Lesson 05 — Window Functions
- Lesson 06 — Recursive Trees (revisit challenge 23)
