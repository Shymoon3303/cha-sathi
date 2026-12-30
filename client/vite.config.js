import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Lists every built file in the service worker, so the whole app opens without internet.
 * The large computer pictures are left out to save data; sw.js keeps each one after it is first seen. */
const offlineFiles = () => ({
  name: 'offline-files', apply: 'build',
  closeBundle() {
    const dist = join(import.meta.dirname, 'dist');
    const files = ['/', '/icon.svg', '/manifest.webmanifest', ...readdirSync(join(dist, 'img')).filter((f) => !f.endsWith('-wide.webp')).map((f) => `/img/${f}`), ...readdirSync(join(dist, 'assets')).filter((f) => !f.endsWith('.mp3')).map((f) => `/assets/${f}`)];
    const version = createHash('sha256').update(files.join() + readFileSync(join(dist, 'index.html'))).digest('hex').slice(0, 10);
    const sw = readFileSync(join(dist, 'sw.js'), 'utf8')
      .replace('self.__FILES__', JSON.stringify(files)).replace('__VERSION__', version);
    writeFileSync(join(dist, 'sw.js'), sw);
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), offlineFiles()],
  server: { proxy: { '/api': 'http://localhost:4000' } },
});
