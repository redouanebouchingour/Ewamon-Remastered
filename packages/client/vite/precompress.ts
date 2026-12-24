/**
 * A `.br` beside every file of the build that gets smaller by it, for a web server that sends such a file as it is (infra/server/
 * Caddyfile `precompressed`): brotli at its best takes a tenth less than what the server makes on the fly, and costs the server,
 * which also runs the game, nothing per visitor. `.glb` counts too: their meshopt buffers are made for a compressor to come after.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants } from 'node:zlib';
import type { Plugin } from 'vite';

/** Quality by kind: scripts are few and in every visit, models are 60 MB in all, where the last levels cost minutes. */
const QUALITY: Readonly<Record<string, number>> = { js: 11, css: 11, json: 11, wasm: 11, glb: 9 };
const MIN_BYTES = 1024;
const shrink = promisify(brotliCompress);

export async function precompress(dir: string): Promise<{ files: number; from: number; to: number }> {
  const todo = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => resolve(e.parentPath, e.name));
  const sum = { files: 0, from: 0, to: 0 };
  const worker = async (): Promise<void> => {
    for (let f = todo.pop(); f !== undefined; f = todo.pop()) {
      const quality = QUALITY[f.slice(f.lastIndexOf('.') + 1)];
      if (quality === undefined) continue;
      const data = readFileSync(f);
      if (data.length < MIN_BYTES) continue;
      const small = await shrink(data, { params: { [constants.BROTLI_PARAM_QUALITY]: quality, [constants.BROTLI_PARAM_SIZE_HINT]: data.length, [constants.BROTLI_PARAM_LGWIN]: 22 } });
      if (small.length > data.length * 0.95) continue;
      writeFileSync(`${f}.br`, small);
      sum.files++;
      sum.from += data.length;
      sum.to += small.length;
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return sum;
}

export function precompressed(): Plugin {
  let out: string | null = null;
  return {
    name: 'ewa:precompressed',
    apply: 'build',
    // a test build is served beside `public/` as it is: nothing to do
    configResolved(c) { if (c.build.copyPublicDir) out = resolve(c.root, c.build.outDir); },
    // after `writeBundle` moved the public files
    closeBundle: {
      order: 'post',
      sequential: true,
      async handler() {
        if (out === null) return;
        const s = await precompress(out);
        this.info(`${s.files} files precompressed: ${(s.from / 1e6).toFixed(1)} to ${(s.to / 1e6).toFixed(1)} MB`);
      },
    },
  };
}
