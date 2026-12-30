import { dropAll, migrate, close } from './db.js';
import { databaseUrl, demoMode } from './config.js';
import { seedDemo } from './seed.js';

if (databaseUrl && !process.argv.includes('--yes')) {
  console.error('This erases every table in DATABASE_URL. To go ahead: npm run reset -- --yes');
  process.exit(1);
}
await dropAll();
await migrate();
if (demoMode) await seedDemo();
await close();
console.log('Database reset.');
