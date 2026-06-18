# Lesson 08 — JSONB & Arrays

> Goal: query semi-structured data. The `audit_logs` table stores `old_data`/`new_data`
> as **JSONB** and `changed_fields` as a **text array** — perfect for practicing both.

Recall `audit_logs`:

| Column | Type | Notes |
|---|---|---|
| `table_name` | VARCHAR | which table changed |
| `record_id` | BIGINT | PK of changed row |
| `action` | CHAR(1) | `I` / `U` / `D` |
| `old_data` / `new_data` | JSONB | before / after state |
| `changed_fields` | TEXT[] | array of column names |

---

## Part A — JSONB

### 1. Extract a field: `->` vs `->>`

- `->` returns JSON (keeps it as JSON, for further chaining).
- `->>` returns **text** (the actual scalar value).

```sql
SELECT id,
       table_name,
       new_data ->> 'status'   AS new_status,   -- text
       new_data -> 'price'      AS price_json     -- still json
FROM audit_logs
WHERE new_data ? 'status'        -- only rows whose JSON has a "status" key
LIMIT 20;
```

Nested / array paths use `#>>` with a path array:

```sql
SELECT new_data #>> '{address, city}'  AS city
FROM audit_logs
LIMIT 10;
```

### 2. Filter by a JSON value

```sql
-- Audit rows where the new status became 'CANCELLED'
SELECT id, table_name, record_id, performed_at
FROM audit_logs
WHERE new_data ->> 'status' = 'CANCELLED'
LIMIT 20;
```

Cast when you need a number:

```sql
WHERE (new_data ->> 'total_amount')::numeric > 1000
```

### 3. Containment: the `@>` operator

`@>` asks "does the left JSON contain this JSON?" — and it can use a **GIN index**, making
it the fast way to search JSONB.

```sql
-- Rows whose new_data contains {"status": "DELIVERED"}
SELECT id, table_name, performed_at
FROM audit_logs
WHERE new_data @> '{"status": "DELIVERED"}'
LIMIT 20;
```

Key-existence operators: `?` (has key), `?|` (has any key in array), `?&` (has all keys).

### 4. What changed? old vs new side by side

```sql
SELECT id,
       table_name,
       old_data ->> 'status' AS was,
       new_data ->> 'status' AS now
FROM audit_logs
WHERE action = 'U'
  AND old_data ->> 'status' IS DISTINCT FROM new_data ->> 'status'
LIMIT 20;
```

`IS DISTINCT FROM` is NULL-safe inequality — treats NULLs as comparable, unlike `<>`.

### 5. Expand JSON keys into rows

`jsonb_each` turns an object into key/value rows:

```sql
SELECT id, kv.key, kv.value
FROM audit_logs a,
     LATERAL jsonb_each_text(a.new_data) AS kv
WHERE a.id = (SELECT id FROM audit_logs WHERE action = 'U' LIMIT 1);
```

---

## Part B — Arrays (`changed_fields TEXT[]`)

### 6. Membership: `= ANY(...)`

```sql
-- Audit rows where the 'status' column was among those changed
SELECT id, table_name, changed_fields
FROM audit_logs
WHERE 'status' = ANY(changed_fields)
LIMIT 20;
```

### 7. Array containment & overlap operators

```sql
-- changed_fields contains BOTH 'status' and 'total_amount'
WHERE changed_fields @> ARRAY['status', 'total_amount']

-- changed_fields overlaps (shares any element) with this set
WHERE changed_fields && ARRAY['price', 'cost_price']
```

`@>` (contains), `<@` (is contained by), `&&` (overlap), `array_length(arr, 1)` (size).

### 8. Unnest: array → rows, then aggregate

The most common reporting question: "which columns get edited most?"

```sql
SELECT field, count(*) AS times_changed
FROM audit_logs,
     LATERAL unnest(changed_fields) AS field
WHERE table_name = 'sales_orders'
GROUP BY field
ORDER BY times_changed DESC
LIMIT 15;
```

`unnest` produces one row per array element; `LATERAL` lets it reference the outer row.

---

## 9. Indexing JSONB & arrays (GIN)

Normal B-tree indexes don't help `@>` / `?` / `&&`. Use **GIN**:

```sql
-- (demo in a transaction; check existing indexes first with \d audit_logs)
BEGIN;
CREATE INDEX tmp_audit_newdata_gin ON audit_logs USING GIN (new_data);
CREATE INDEX tmp_audit_fields_gin  ON audit_logs USING GIN (changed_fields);
EXPLAIN ANALYZE
  SELECT * FROM audit_logs WHERE new_data @> '{"status":"DELIVERED"}' LIMIT 50;
ROLLBACK;
```

For querying **one specific key** a lot, a `jsonb_path_ops` GIN or an expression index on
`(new_data ->> 'status')` can be even tighter.

---

## ✅ Try it yourself

1. Count audit rows per `action` (`I`/`U`/`D`).
2. For `table_name = 'inventory'`, find updates where `qty_on_hand` changed
   (`'qty_on_hand' = ANY(changed_fields)`).
3. Top 10 most-frequently-changed columns across **all** tables (`unnest` + group).
4. Find audit rows where `new_data` contains both a `status` and a `customer_id` key
   (`?&`).
5. Rows where the price increased: `(new_data->>'base_price')::numeric >
   (old_data->>'base_price')::numeric`.
6. Average `array_length(changed_fields, 1)` per `table_name` — which table sees the
   widest edits?
