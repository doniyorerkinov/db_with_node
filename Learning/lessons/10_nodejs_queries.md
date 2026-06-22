# Lesson 10 — Querying from Node.js

> Goal: run everything you've learned from application code instead of `psql`. This is
> the whole point of the project name — *db_with_node*. You'll use the `pg` driver,
> **parameterized** queries (never string-concatenate!), connection pooling, and
> app-side transactions.

This lesson uses the exact pool the seed scripts and `run.js` already use:
[`../../src/db/connection.js`](../../src/db/connection.js).

---

## 1. The connection pool

Opening a TCP connection to Postgres is expensive, so you keep a **pool** of reusable
connections. This project already exports one:

```js
// src/db/connection.js (already in the repo)
const { Pool } = require('pg');
const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: parseInt(process.env.DB_POOL_MAX) || 10,   // up to 10 connections
});
```

`query()` borrows a client from the pool, runs your SQL, and **always releases it back**
(even on error) via `finally`. That release is critical — a leaked client shrinks the
pool until everything hangs.

```js
async function query(sql, params) {
  const client = await pool.connect();
  try {
    return await client.query(sql, params);   // params = the $1, $2 ... values
  } finally {
    client.release();                          // give the connection back
  }
}
```

---

## 2. Parameterized queries — `$1`, `$2`, never string concat

**The rule that prevents SQL injection:** put user input in the `params` array, not in
the SQL string.

```js
const { query } = require('./src/db/connection');

// ✅ SAFE — the driver sends the value separately; it can never become SQL
const email = req.query.email;            // attacker-controlled
const res = await query(
  'SELECT id, segment_id, total_spent FROM customers WHERE email = $1',
  [email]
);
console.log(res.rows);                     // array of row objects
```

```js
// ❌ NEVER do this — string interpolation is an injection hole
const res = await query(
  `SELECT * FROM customers WHERE email = '${email}'`   // 🚨 email = "' OR '1'='1"
);
```

With the bad version, an attacker passing `x@y.com'; DROP TABLE customers; --` controls
your SQL. With `$1`, that whole string is just a value compared against `email` — it can
never execute.

> 💡 Placeholders are **positional and 1-based**: `$1` is `params[0]`. The same `$1` can
> appear multiple times in one query and reuses the same value.

### Reading results

`res` from `pg` has:

| Property | Meaning |
|---|---|
| `res.rows` | array of row objects (`[{ id: 1, email: '...' }, ...]`) |
| `res.rowCount` | number of rows returned/affected |
| `res.fields` | column metadata |

```js
const { rows } = await query(
  'SELECT name, base_price FROM products WHERE base_price > $1 ORDER BY base_price DESC LIMIT $2',
  [1000, 10]
);
for (const p of rows) console.log(p.name, p.base_price);
```

> ⚠️ `NUMERIC` columns come back as **strings** in `pg` (to avoid float precision loss).
> `p.base_price` is `'1299.00'`, not a number — `Number(p.base_price)` if you need math.

---

## 3. Passing arrays — `IN` lists and `= ANY`

You can't do `WHERE id IN ($1)` with a JS array directly. Two correct ways:

```js
// Cleanest: = ANY with a single array parameter
const ids = [1, 2, 3, 42];
const { rows } = await query(
  'SELECT id, name FROM products WHERE id = ANY($1)',
  [ids]                       // pg turns the JS array into a Postgres array
);
```

```js
// Or build the placeholder list dynamically (note: still parameterized!)
const ids = [1, 2, 3];
const ph = ids.map((_, i) => `$${i + 1}`).join(', ');   // "$1, $2, $3"
const { rows } = await query(`SELECT id FROM products WHERE id IN (${ph})`, ids);
```

Prefer `= ANY($1)` — it's one parameter and immune to the count mismatch bugs the second
form invites. (This is exactly the trick `batchInsert` in `connection.js` uses to stay
under Postgres's 65535-parameter limit.)

---

## 4. INSERT ... RETURNING from Node

`RETURNING` (lesson 01c) is how you learn the generated id without a second query:

```js
const { rows } = await query(
  `INSERT INTO product_reviews (product_id, customer_id, rating)
   VALUES ($1, $2, $3)
   RETURNING id, created_at`,
  [productId, customerId, rating]
);
const newId = rows[0].id;
```

---

## 5. Transactions from app code

A transaction must run on **one** client — you can't `BEGIN` on one pooled connection and
`COMMIT` on another. So check out a client manually instead of using the `query()` helper:

```js
const { pool } = require('./src/db/connection');

async function transferStock(fromId, toId, qty) {
  const client = await pool.connect();        // dedicated connection
  try {
    await client.query('BEGIN');

    // Lock the source row so no one else sells it concurrently (lesson 01c §5)
    const { rows } = await client.query(
      'SELECT quantity FROM inventory WHERE id = $1 FOR UPDATE',
      [fromId]
    );
    if (rows[0].quantity < qty) throw new Error('insufficient stock');

    await client.query('UPDATE inventory SET quantity = quantity - $1 WHERE id = $2', [qty, fromId]);
    await client.query('UPDATE inventory SET quantity = quantity + $1 WHERE id = $2', [qty, toId]);

    await client.query('COMMIT');             // both updates land together
  } catch (err) {
    await client.query('ROLLBACK');           // ...or neither does
    throw err;
  } finally {
    client.release();                          // ALWAYS return the client
  }
}
```

The shape to memorize: **`connect → BEGIN → work → COMMIT` / `catch → ROLLBACK` /
`finally → release`.** Forgetting `release()` in `finally` is the #1 production pool bug.

---

## 6. Run it

You already have a runner for ad-hoc SQL:

```bash
node Learning/run.js "SELECT count(*) FROM customers WHERE is_business = TRUE;"
```

For your own scripts, import the pool and **end it when the process is done** so Node can
exit (a live pool keeps the event loop open):

```js
// my_script.js
const { query, pool } = require('./src/db/connection');

(async () => {
  try {
    const { rows } = await query(
      'SELECT segment_id, count(*) AS n FROM customers GROUP BY segment_id ORDER BY n DESC',
    );
    console.table(rows);
  } finally {
    await pool.end();      // close all pooled connections; lets the script exit
  }
})();
```

```bash
node my_script.js
```

---

## 7. Pitfalls checklist

- **Injection:** every dynamic value goes in the `params` array as `$N` — no exceptions.
- **`NUMERIC` is a string** in JS — cast with `Number()` before doing math.
- **Release clients** in `finally`, always. Leaked clients exhaust the pool.
- **One client per transaction** — never split `BEGIN`/`COMMIT` across pooled clients.
- **`pool.end()`** in standalone scripts, or the process won't exit.
- **Don't `SELECT *`** the big tables from app code — name the columns and `LIMIT`.

---

## ✅ Try it yourself

1. Write a script that takes an email on the command line and prints that customer's
   `total_orders` and `total_spent`, using a `$1` parameter.
2. Fetch the top 10 products over a price you pass as `$1`, ordered by price.
3. Use `= ANY($1)` to fetch several products by an array of ids in one query.
4. Insert a `product_reviews` row with `RETURNING id` and print the new id.
5. Write a `transferStock`-style function that decrements one `inventory` row and
   increments another inside a single transaction; force an error in the middle and
   confirm the `ROLLBACK` left both rows unchanged.
6. Prove the injection point: run the **bad** concatenated query with
   `email = "' OR '1'='1"` against a throwaway transaction and watch it return everyone —
   then fix it with `$1`.

> 🎉 That's the full path: from `SELECT` to writing data to driving it all from Node.
> Loop back to the [challenges](../challenges/challenges.md) and re-solve a few from app code.
