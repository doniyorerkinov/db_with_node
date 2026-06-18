require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool, query } = require('../src/db/connection');

const MIGRATIONS_DIR = path.join(__dirname, '../src/db/migrations');

async function migrate() {
  console.log('Starting migrations...\n');

  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const filePath = path.join(MIGRATIONS_DIR, file);
    const sql = fs.readFileSync(filePath, 'utf8');
    console.log(`Running: ${file}`);
    try {
      await query(sql);
      console.log(`  OK\n`);
    } catch (err) {
      console.error(`  FAILED: ${err.message}\n`);
      await pool.end();
      process.exit(1);
    }
  }

  console.log('All migrations completed successfully.');
  await pool.end();
}

migrate();
