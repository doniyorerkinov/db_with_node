# 📚 PostgreSQL Learning Path — Computer Store WMS

Welcome! This is a hands-on SQL course built on **your own** `computer_store` database —
a 61-table Warehouse Management System with **~59 million rows** of realistic data
(Jan 2024 – Dec 2025). You learn by writing real queries against real volume, then
measuring them with `EXPLAIN ANALYZE`.

> Full schema reference lives in [`../DATABASE.md`](../DATABASE.md). Keep it open in a tab.

---

## How to run the examples

You have two ways to execute the SQL in these lessons.

### Option A — `psql` (recommended for learning)

```bash
# Connect (password is 1111, from .env)
psql -h localhost -U postgres -d computer_store
```

Useful `psql` meta-commands once connected:

| Command | What it does |
|---|---|
| `\dt` | List all tables |
| `\d sales_orders` | Describe one table (columns, indexes, FKs) |
| `\di` | List all indexes |
| `\timing on` | Show how long each query took |
| `\x` | Toggle expanded (vertical) row output — great for wide tables |
| `\q` | Quit |

### Option B — Node.js runner

A tiny reusable runner is provided at [`run.js`](run.js). Drop any query into it:

```bash
node Learning/run.js "SELECT count(*) FROM sales_orders;"
```

It uses the same `src/db/connection.js` pool the seed scripts use.

---

## ⚠️ Safety first — you are working with 59M rows

1. **Always** put a `LIMIT` on exploratory `SELECT *` queries. A bare
   `SELECT * FROM inventory_movements;` will try to return 11.7 million rows.
2. Use `count(*)` and `LIMIT 20` to sanity-check before running heavy aggregates.
3. Wrap experiments that modify data in a transaction you can roll back:
   ```sql
   BEGIN;
   -- ... your UPDATE/DELETE ...
   ROLLBACK;   -- undoes everything. Use COMMIT only when sure.
   ```
4. The big tables (use these to feel real performance):
   | Table | Rows |
   |---|---|
   | `inventory_movements` | 11.7M |
   | `audit_logs` | 8.4M |
   | `shipment_tracking` | 7.7M |
   | `financial_transactions` | 7.2M |
   | `sales_order_items` | 6.3M |

---

## Curriculum

Work through the lessons in order. Each lesson is self-contained: **concept → worked
examples on this DB → "try it yourself" prompts**. Then test yourself with the challenges.

| # | Lesson | You'll learn |
|---|---|---|
| 01 | [Basics: SELECT, WHERE, ORDER, LIMIT](lessons/01_basics_select_filter.md) | Reading & filtering rows, `NULL`, pattern matching, dates |
| 01b | [Expressions](lessons/01b_expressions.md) | Aliases, `CASE`, casting (`::`), arithmetic, string functions |
| 01c | [Writing data](lessons/01c_dml_transactions.md) | `INSERT`/`UPDATE`/`DELETE`, `RETURNING`, transactions, `FOR UPDATE` |
| 02 | [JOINs & set operations](lessons/02_joins.md) | INNER / LEFT / self joins, `UNION`/`INTERSECT`/`EXCEPT` |
| 03 | [Aggregation & GROUP BY](lessons/03_aggregation_grouping.md) | `count/sum/avg`, `HAVING`, `FILTER`, grouping sets |
| 04 | [Subqueries & CTEs](lessons/04_subqueries_ctes.md) | Scalar/correlated subqueries, `WITH`, `EXISTS` |
| 05 | [Window functions](lessons/05_window_functions.md) | `ROW_NUMBER`, `RANK`, running totals, `LAG/LEAD` |
| 06 | [Recursive queries & trees](lessons/06_recursive_trees.md) | Category / account / org-chart hierarchies |
| 07 | [Indexing & EXPLAIN ANALYZE](lessons/07_indexing_explain.md) | Reading query plans, when indexes help |
| 08 | [JSONB & arrays](lessons/08_jsonb_arrays.md) | Querying `audit_logs.old_data`, `changed_fields[]` |
| 09 | [Advanced patterns](lessons/09_advanced_patterns.md) | `DISTINCT ON`, generated columns, snapshot vs live |
| 10 | [Querying from Node.js](lessons/10_nodejs_queries.md) | `pg` pool, parameterized queries, app-side transactions |

### Then prove it

- 🧩 [Challenges](challenges/challenges.md) — 30 graded problems (⭐ easy → ⭐⭐⭐⭐ expert)
- ✅ [Solutions](challenges/solutions.md) — full answers + the reasoning behind each

### Reference

- 📋 [Cheat sheet](cheatsheet.md) — one-page SQL syntax + this DB's key tables/columns

---

## Suggested study rhythm

1. Read a lesson top to bottom.
2. Run every worked example yourself — don't just read it.
3. Do the "Try it yourself" prompts at the end of the lesson.
4. After lessons 1–4, start mixing in ⭐ and ⭐⭐ challenges.
5. After lesson 7, re-run an earlier query with `EXPLAIN ANALYZE` and try to make it faster.

Learning SQL is like learning an instrument: reading about it does almost nothing,
playing it does almost everything. Type the queries. Break them. Fix them. 🎸
