/**
 * @ewa/client Vite config (SPEC §20.1, §20.2.2, §20.10.2).
 *
 * Dev proxies: `/api` → REST on :4000 (mounted at the root, so the prefix is stripped) and `/colyseus` → the
 * Colyseus WebSocket on :2567 (the client connects straight to VITE_WS_URL, default ws://<page host>:2567; the
 * proxy exists for same-origin setups). `publicDir` stays the default `public/` (pipeline outputs live there).
 */
import { gzipSync } from 'node:zlib';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { firstFiles } from './vite/firstFiles';
import { interfaceScale } from './vite/interfaceScale';
import { precompressed } from './vite/precompress';
import { publicAssets } from './vite/publicAssets';

const API_TARGET = process.env['EWA_API_TARGET'] ?? 'http://localhost:4000';
const WS_TARGET = process.env['EWA_WS_TARGET'] ?? 'ws://localhost:2567';
// NPC talk (src/talk): Llama.cpp's OpenAI-compatible API, by default the docker stack's `llm` service through its nginx
// (docker-compose.yml publishes only 8080); EWA_LLM_TARGET=http://localhost:1234 for a llama.cpp run on the host
const LLM_TARGET = process.env['EWA_LLM_TARGET'] ?? 'http://localhost:8080/npc/llm';
const llmProxy = {
  '/npc/llm': { target: LLM_TARGET, changeOrigin: true, rewrite: (p: string) => p.replace(/^\/npc\/llm/, '') },
};

/**
 * §20.10.2 rule 7 bundle budget, gzipped: the entry (shell) chunk ≤ 180 KB, every other chunk ≤ 900 KB. Reported
 * after every build. The shell is what everybody downloads who follows a link, so an overrun there fails the build (one import
 * of a game module once brought all of the content into it: 418 KB); for the others `EWA_BUNDLE_STRICT=1` does (D8).
 */
function bundleBudget(): Plugin {
  const SHELL = 180 * 1024;
  const CHUNK = 900 * 1024;
  return {
    name: 'ewa:bundle-budget',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const over: string[] = [];
      let shell = false;
      for (const [name, out] of Object.entries(bundle)) {
        if (out.type !== 'chunk') continue;
        const gz = gzipSync(out.code).length;
        const limit = out.isEntry ? SHELL : CHUNK;
        this.info(`${name}: ${(gz / 1024).toFixed(1)} KB gzip (budget ${(limit / 1024).toFixed(0)} KB)`);
        if (gz > limit) over.push(`${name} ${(gz / 1024).toFixed(1)} KB > ${(limit / 1024).toFixed(0)} KB`);
        if (gz > limit && out.facadeModuleId?.endsWith('/client/index.html') === true) shell = true;   // the page, not a test harness
      }
      if (over.length === 0) return;
      const msg = `bundle budget exceeded: ${over.join('; ')}`;
      if (shell || process.env['EWA_BUNDLE_STRICT'] === '1') this.error(msg);
      else this.warn(msg);
    },
  };
}

export default defineConfig({
  plugins: [react(), publicAssets(), firstFiles(), bundleBudget(), precompressed()],
  // px in the stylesheets become rem, so that one number scales the interface
  css: { postcss: { plugins: [interfaceScale()] } },
  server: {
    port: 5173,
    strictPort: true,
    // listen on every interface: the game can be opened from another machine by the host's LAN IP
    host: true,
    // EWA_NO_HMR=1 (the second isolated dev pair, scripts/dev-alt.mjs `client 2`): no file watching and no HMR, so a
    // live check is not reloaded by edits other sessions make in the same checkout (restart it to pick up changes)
    ...(process.env['EWA_NO_HMR'] === '1' ? { hmr: false, watch: null } : {}),
    // EWA_WATCH_POLL=1 (docker-compose.yml): poll the bind-mounted sources, file events may not cross the mount. Every
    // poll stats every watched file across the Docker Desktop mount (~650 sources + ~2,600 public assets): at 300 ms this
    // watcher alone held ~40 % of a core while idle. Sources once a second; public/ is not polled (its files are served
    // from disk as they are, so an edited asset needs a page reload and a new one `docker compose restart client`).
    ...(process.env['EWA_WATCH_POLL'] === '1' ? { watch: { usePolling: true, interval: 1000, ignored: ['**/public/**'] } } : {}),
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, '') },
      '/colyseus': { target: WS_TARGET, ws: true, changeOrigin: true, rewrite: (p) => p.replace(/^\/colyseus/, '') },
      ...llmProxy,
    },
  },
  preview: {
    port: 5174,
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, '') },
      ...llmProxy,
    },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 900,
    // a module three chunks share is a chunk of its own, and the game had 110 of them at a kilobyte each: under 6 KB they join another
    rollupOptions: { output: { experimentalMinChunkSize: 6000 } },
  },
});
