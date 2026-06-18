# Lesson 06 — Recursive Queries & Trees

> Goal: query hierarchies of arbitrary depth — category trees, the chart of accounts, the
> org chart — using `WITH RECURSIVE`.

This DB has **three** self-referencing (tree) tables:

| Table | `parent_id` models |
|---|---|
| `product_categories` | Category tree (Laptops → Gaming Laptops) |
| `accounts` | Chart of accounts (1000 Cash → 1100 AR) |
| `departments` | Org chart (Executive → Sales → Customer Service) |

---

## 1. The shape of a recursive CTE

```sql
WITH RECURSIVE name AS (
    -- 1) ANCHOR: the starting rows (the roots)
    SELECT ...
    UNION ALL
    -- 2) RECURSIVE TERM: rows that join back to the CTE itself
    SELECT ...
    FROM real_table
    JOIN name ON ...        -- references the CTE → recursion
)
SELECT * FROM name;
```

PostgreSQL runs the anchor once, then repeatedly runs the recursive term against the rows
produced last time, until no new rows appear.

---

## 2. Walk the category tree from the roots down

```sql
WITH RECURSIVE cat_tree AS (
    -- anchor: top-level categories have no parent
    SELECT id, name, parent_id, 0 AS depth,
           name::text AS path
    FROM product_categories
    WHERE parent_id IS NULL

    UNION ALL

    -- recursive: children of whatever we found so far
    SELECT c.id, c.name, c.parent_id, ct.depth + 1,
           ct.path || ' > ' || c.name
    FROM product_categories c
    JOIN cat_tree ct ON c.parent_id = ct.id
)
SELECT depth,
       repeat('   ', depth) || name AS indented_name,
       path
FROM cat_tree
ORDER BY path;
```

Two useful tricks shown here:
- `depth` — increment it each level to know how deep you are.
- `path` — accumulate a breadcrumb string so you can sort the tree into reading order.

---

## 3. Find all descendants of one node

Start the anchor at a specific id instead of the roots:

```sql
-- Everything under category #1 (the whole subtree)
WITH RECURSIVE subtree AS (
    SELECT id, name, parent_id
    FROM product_categories
    WHERE id = 1                       -- the chosen root of our subtree

    UNION ALL

    SELECT c.id, c.name, c.parent_id
    FROM product_categories c
    JOIN subtree s ON c.parent_id = s.id
)
SELECT * FROM subtree;
```

Now you can count products in a whole category branch:

```sql
WITH RECURSIVE subtree AS (
    SELECT id FROM product_categories WHERE id = 1
    UNION ALL
    SELECT c.id FROM product_categories c JOIN subtree s ON c.parent_id = s.id
)
SELECT count(*) AS products_in_branch
FROM products
WHERE category_id IN (SELECT id FROM subtree);
```

---

## 4. Walk *up* the tree (ancestors of a node)

Flip the join to climb toward the root — useful for "what account does this roll up into?"

```sql
-- Ancestor chain of account #1200 up to the top
WITH RECURSIVE ancestors AS (
    SELECT id, code, name, parent_id, 0 AS up
    FROM accounts
    WHERE id = 1200

    UNION ALL

    SELECT a.id, a.code, a.name, a.parent_id, anc.up + 1
    FROM accounts a
    JOIN ancestors anc ON a.id = anc.parent_id   -- note: join on PARENT this time
)
SELECT * FROM ancestors ORDER BY up;
```

---

## 5. The org chart (departments + employees)

```sql
WITH RECURSIVE org AS (
    SELECT id, name, parent_id, 0 AS lvl
    FROM departments
    WHERE parent_id IS NULL
    UNION ALL
    SELECT d.id, d.name, d.parent_id, org.lvl + 1
    FROM departments d
    JOIN org ON d.parent_id = org.id
)
SELECT repeat('  ', lvl) || name AS org_chart, lvl
FROM org
ORDER BY lvl, name;
```

Then count employees per top-level department by joining through positions.

---

## 6. Guarding against infinite loops

If the data ever had a cycle (A → B → A), naive recursion would loop forever. Modern
PostgreSQL offers `CYCLE` detection:

```sql
WITH RECURSIVE cat_tree AS (
    SELECT id, name, parent_id FROM product_categories WHERE parent_id IS NULL
    UNION ALL
    SELECT c.id, c.name, c.parent_id
    FROM product_categories c JOIN cat_tree ct ON c.parent_id = ct.id
) CYCLE id SET is_cycle USING path
SELECT * FROM cat_tree;
```

Our seeded trees are clean (no cycles), but it's good defensive practice for real data.

---

## ✅ Try it yourself

1. Print the full **chart of accounts** as an indented tree with `account_type` shown.
2. For each **leaf** category (no children), show its full breadcrumb path from the root.
   (Hint: a category is a leaf if no other row has `parent_id = its id` — `NOT EXISTS`.)
3. Count products in **each top-level category branch**, summing across all descendants.
4. Given a deep department, list its ancestor chain up to the executive level.
5. Add a `depth` column to the department tree and find the **maximum depth** of the org.
6. Sum `financial_transactions.amount` for an account **and all its sub-accounts**
   (combine a recursive subtree with an aggregate).
