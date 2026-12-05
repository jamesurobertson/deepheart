import { appendFileSync, mkdirSync, rmSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { demoTrim } from './scripts/demo-trim.ts';
import { i18nDemo } from './scripts/i18n-demo.ts';

/** The play log on the dev server: the game posts lines to /__log and they're appended to logs/<date>.jsonl. */
const playLog = (): Plugin => ({
  name: 'play-log',
  configureServer(server) {
    server.middlewares.use('/__log', (req, res) => {
      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end();
        return;
      }
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        const d = new Date();
        const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        mkdirSync('logs', { recursive: true });
        appendFileSync(`logs/${day}.jsonl`, body.endsWith('\n') ? body : `${body}\n`);
        res.statusCode = 204;
        res.end();
      });
    });
  },
});

/** The full game's build leaves out what only the demo's ending plays (public/assets/demo). */
const dropDemoAssets = (): Plugin => {
  let outDir = 'dist';
  return {
    name: 'drop-demo-assets',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      rmSync(`${outDir}/assets/demo`, { recursive: true, force: true });
    },
  };
};

// The demo (VITE_DEMO=1) is built without the full game: no wiki, and demo-trim takes out its music and art.
const demo = process.env.VITE_DEMO === '1';

// Relative base so the build works from any folder (e.g. jamesurobertson.com/deepheart/).
export default defineConfig({
  base: './',
  define: { __DEMO__: JSON.stringify(demo) },
  // Its own dependency cache: with the game's dev server running too, a shared one goes stale under the other.
  cacheDir: demo ? 'node_modules/.vite-demo' : 'node_modules/.vite',
  plugins: [playLog(), ...(demo ? [i18nDemo(), demoTrim()] : [dropDemoAssets()])],
  build: {
    rollupOptions: { input: demo ? { main: 'index.html' } : { main: 'index.html', wiki: 'wiki/index.html' } },
  },
});
