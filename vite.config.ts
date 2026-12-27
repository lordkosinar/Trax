import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Emits sw.js with the list of every built file, so the whole app works offline. */
function serviceWorker(): Plugin {
  return {
    name: 'trax-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const publicFiles = readdirSync('public');
      const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...publicFiles];
      const hash = createHash('sha256').update(files.join());
      for (const f of publicFiles) hash.update(readFileSync(`public/${f}`));
      const html = bundle['index.html'];
      hash.update(html?.type === 'asset' ? String(html.source) : readFileSync('index.html'));
      const source = readFileSync('src/sw.js', 'utf8')
        .replace('__VERSION__', JSON.stringify(hash.digest('hex').slice(0, 12)))
        .replace('__FILES__', JSON.stringify(files));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
});
