/**
 * Tiny query runner for the Learning course.
 *
 * Usage:
 *   node Learning/run.js "SELECT count(*) FROM sales_orders;"
 *   node Learning/run.js "SELECT id, name FROM brands LIMIT 5;"
 *
 * Reuses the connection pool from src/db/connection.js (reads .env).
 * Pretty-prints results with console.table and reports row count + timing.
 */
const path = require('path');
const { pool, query } = require(path.join(__dirname, '..', 'src', 'db', 'connection'));

async function main() {
  const sql = process.argv.slice(2).join(' ').trim();
  if (!sql) {
    console.error('Provide a SQL string, e.g.:\n  node Learning/run.js "SELECT now();"');
    process.exit(1);
  }

  const started = Date.now();
  try {
    const res = await query(sql);
    const ms = Date.now() - started;
    if (res.rows && res.rows.length) {
      // Cap console.table at 50 rows so a huge result set doesn't flood the terminal.
      console.table(res.rows.slice(0, 50));
      if (res.rows.length > 50) {
        console.log(`... (${res.rows.length - 50} more rows not shown)`);
      }
    } else {
      console.log('OK —', res.rowCount, 'row(s) affected.');
    }
    console.log(`\n${res.rowCount ?? res.rows.length} row(s) in ${ms} ms`);
  } catch (err) {
    console.error('SQL error:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
