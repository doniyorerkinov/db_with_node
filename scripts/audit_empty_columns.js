/**
 * Audit: find columns that are 100% NULL and tables that are empty.
 * Read-only. Usage: node scripts/audit_empty_columns.js
 */
const { query, pool } = require('../src/db/connection');

(async () => {
  try {
    // All user columns in public schema.
    const cols = await query(`
      SELECT c.table_name, c.column_name, c.data_type, c.is_nullable,
             (c.column_default IS NOT NULL) AS has_default
      FROM information_schema.columns c
      JOIN information_schema.tables t
        ON t.table_schema = c.table_schema AND t.table_name = c.table_name
      WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
      ORDER BY c.table_name, c.ordinal_position
    `);

    // Row counts per table (one cheap-ish pass each).
    const tables = [...new Set(cols.rows.map(r => r.table_name))];
    const rowCount = {};
    for (const t of tables) {
      const r = await query(`SELECT count(*)::bigint AS n FROM "${t}"`);
      rowCount[t] = Number(r.rows[0].n);
    }

    const emptyTables = [];
    const fullyNull = [];   // {table, column, type, nullable, has_default}

    for (const c of cols.rows) {
      if (rowCount[c.table_name] === 0) continue; // handled as empty table
      // Does ANY non-null value exist? LIMIT 1 short-circuits on populated cols.
      const r = await query(
        `SELECT 1 FROM "${c.table_name}" WHERE "${c.column_name}" IS NOT NULL LIMIT 1`
      );
      if (r.rowCount === 0) {
        fullyNull.push(c);
      }
    }

    for (const t of tables) if (rowCount[t] === 0) emptyTables.push(t);

    console.log('\n========== EMPTY TABLES (0 rows) ==========');
    if (emptyTables.length === 0) console.log('  (none)');
    else emptyTables.sort().forEach(t => console.log(`  ${t}`));

    console.log('\n========== FULLY-NULL COLUMNS (table has rows, column always NULL) ==========');
    if (fullyNull.length === 0) {
      console.log('  (none)');
    } else {
      let lastTable = null;
      for (const c of fullyNull) {
        if (c.table_name !== lastTable) {
          console.log(`\n  ${c.table_name}  (${rowCount[c.table_name].toLocaleString()} rows)`);
          lastTable = c.table_name;
        }
        const flags = [];
        if (c.is_nullable === 'NO') flags.push('NOT NULL!');
        if (c.has_default) flags.push('has default');
        console.log(`    - ${c.column_name} : ${c.data_type}${flags.length ? '   [' + flags.join(', ') + ']' : ''}`);
      }
    }

    console.log(`\nSummary: ${tables.length} tables, ${emptyTables.length} empty, ${fullyNull.length} fully-null columns.`);
  } catch (err) {
    console.error('Audit error:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
