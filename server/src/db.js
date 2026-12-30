import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { databaseUrl, dataDir, demoMode } from './config.js';

/**
 * With DATABASE_URL set, this talks to a normal PostgreSQL server.
 * Without it, it runs PGlite: real PostgreSQL inside the Node process, saved in server/data.
 * Both expose query(text, params) -> { rows } and tx(fn).
 */
let query, tx, close, exec;

if (databaseUrl) {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 10 });
  pool.on('error', (e) => console.error('Database connection error:', e.message));
  query = (text, params) => pool.query(text, params);
  exec = (text) => pool.query(text);
  tx = async (fn) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn((text, params) => client.query(text, params));
      await client.query('COMMIT');
      return result;
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  };
  close = () => pool.end();
} else {
  const { PGlite } = await import('@electric-sql/pglite');
  const memory = process.env.PGLITE_MEMORY === 'true';
  if (!memory) mkdirSync(dataDir, { recursive: true });
  const lite = await PGlite.create(memory ? undefined : join(dataDir, 'pg'));
  query = (text, params) => lite.query(text, params);
  exec = (text) => lite.exec(text);
  tx = (fn) => lite.transaction((t) => fn((text, params) => t.query(text, params)));
  close = () => lite.close();
}

export { query, tx, close };

const schemaVersion = 3;

export async function migrate() {
  const { rows: [old] } = await query(`SELECT to_regclass('users') IS NOT NULL AS used, to_regclass('app_meta') IS NOT NULL AS versioned`);
  const found = old.versioned ? (await query('SELECT schema_version FROM app_meta')).rows[0]?.schema_version : old.used ? 1 : null;
  if (found && found !== schemaVersion) {
    // Local sample data can be rebuilt. A real database is never wiped without being asked.
    if (databaseUrl || !demoMode) throw new Error('The database is from an older version. Use a new database, or run: npm run reset -- --yes');
    console.log('Older sample database found. Rebuilding it.');
    await dropAll();
  }
  await exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const { rows } = await query('SELECT 1 FROM app_meta');
  if (!rows.length) await query('INSERT INTO app_meta (schema_version) VALUES ($1)', [schemaVersion]);
}

export async function dropAll() {
  await exec(`DROP TABLE IF EXISTS app_meta, attachments, facilities, sync_records, audit_logs, case_updates, welfare_reports,
    complaints, wage_records, wage_rates, workers, tea_gardens, users CASCADE`);
}
