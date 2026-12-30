import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
export const dataDir = process.env.DATA_DIR || join(serverRoot, 'data');
export const clientDist = join(serverRoot, '..', 'client', 'dist');

export const port = Number(process.env.PORT) || 4000;
export const databaseUrl = process.env.DATABASE_URL || '';
export const demoMode = process.env.DEMO_MODE !== 'false';
export const production = process.env.NODE_ENV === 'production';
// Hosts throw away local files on restart, and the built-in database is a local file.
if (production && !databaseUrl) throw new Error('Set DATABASE_URL before running in production, or data is lost on every restart.');

function loadSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (production) throw new Error('Set JWT_SECRET before running in production.');
  // Local development: make one secret and keep it, so restarts do not sign everyone out.
  const file = join(dataDir, 'dev-secret');
  if (!existsSync(file)) {
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(file, randomBytes(48).toString('hex'), { mode: 0o600 });
  }
  return readFileSync(file, 'utf8');
}
export const jwtSecret = loadSecret();
