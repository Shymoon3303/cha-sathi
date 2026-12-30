import { migrate, close } from './db.js';
import { port, demoMode, databaseUrl } from './config.js';
import { seedDemo } from './seed.js';
import { createApp } from './app.js';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

await migrate();
if (demoMode && (await seedDemo())) console.log('Added sample data (all of it fictional).');

const server = createApp().listen(port, () => {
  console.log(`Cha-Sathi ${version} is running at http://localhost:${port}`);
  console.log(databaseUrl ? 'Database: PostgreSQL (DATABASE_URL)' : 'Database: built-in PostgreSQL, saved in server/data');
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(async () => { await close(); process.exit(0); });
    server.closeAllConnections(); // open browser tabs would otherwise keep the server alive
  });
}
