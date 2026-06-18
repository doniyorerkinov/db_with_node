require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: parseInt(process.env.DB_POOL_MAX) || 10,
});

pool.on('error', (err) => {
  console.error('Unexpected pool error:', err.message);
});

async function query(sql, params) {
  const client = await pool.connect();
  try {
    return await client.query(sql, params);
  } finally {
    client.release();
  }
}

async function batchInsert(tableName, columns, rows, batchSize = 5000) {
  if (rows.length === 0) return;
  // PostgreSQL hard limit is 65535 parameters per query
  const maxRowsPerBatch = Math.floor(60000 / columns.length);
  const effectiveBatch = Math.min(batchSize, maxRowsPerBatch);
  let inserted = 0;
  for (let i = 0; i < rows.length; i += effectiveBatch) {
    const batch = rows.slice(i, i + effectiveBatch);
    const placeholders = batch.map((_, rowIdx) =>
      `(${columns.map((_, colIdx) => `$${rowIdx * columns.length + colIdx + 1}`).join(', ')})`
    ).join(', ');
    const values = batch.flatMap(row => columns.map(col => row[col]));
    await query(`INSERT INTO ${tableName} (${columns.join(', ')}) VALUES ${placeholders}`, values);
    inserted += batch.length;
  }
  return inserted;
}

module.exports = { pool, query, batchInsert };
