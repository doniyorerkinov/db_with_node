require('dotenv').config();
const { pool, query } = require('../src/db/connection');

async function reset() {
  console.log('Dropping all tables (CASCADE)...');
  await query(`
    DO $$ DECLARE
      r RECORD;
    BEGIN
      FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE 'DROP TABLE IF EXISTS ' || quote_ident(r.tablename) || ' CASCADE';
      END LOOP;
    END $$;
  `);
  console.log('All tables dropped. Run npm run migrate && npm run seed to rebuild.');
  await pool.end();
}

reset();
