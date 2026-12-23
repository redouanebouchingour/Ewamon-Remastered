import { configDefaults, defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const pkg = (name: string): string =>
  fileURLToPath(new URL(`./packages/${name}/src/index.ts`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      // subpath first: vite matches '@ewa/render' as a prefix of '@ewa/render/surfaces' otherwise
      '@ewa/render/surfaces': fileURLToPath(new URL('./packages/render/src/surfaces/index.ts', import.meta.url)),
      '@ewa/core': pkg('core'),
      '@ewa/content': pkg('content'),
      '@ewa/protocol': pkg('protocol'),
      '@ewa/persist': pkg('persist'),
      '@ewa/render': pkg('render'),
      '@ewa/server': pkg('server'),
    },
  },
  test: {
    // Database tests open a scratch database each (@ewa/persist openScratchDb) on the Postgres of
    // EWA_TEST_DATABASE_URL (default: the docker-compose `postgres` service); this names the run and drops its leftovers.
    globalSetup: ['./vitest.setup-db.ts'],
    include: ['packages/*/test/**/*.test.ts', 'packages/*/test/**/*.test.tsx', 'tools/*/test/**/*.test.ts'],
    // tools/character-pipeline (the pixel-art characters) is superseded by 3D people (2026-10-05; the sculpted
    // ones of render §10.7.7 since 2026-12-23): its output is no longer shipped, so its budget tests leave the default run
    // The progression walk (packages/server/test/progression-*.test.ts) plays Acts I–III in real time — tens of
    // minutes per leg — so it runs in its own project: `pnpm test:progression` (vitest.progression.config.ts).
    exclude: [...configDefaults.exclude, 'tools/character-pipeline/**', 'packages/server/test/progression-*.test.ts'],
    environment: 'node',
    reporters: 'default',
    testTimeout: 60000,
    hookTimeout: 60000,
  },
});
