// The game's own mix, rendered to WAV files without a sound card, faster than real time, and measured. Nobody has to listen to know
// that nothing clips, that a hit stands over the wind and that a loop has no seam.
//   node scripts/sound-render.mjs [scene ...] [--out <dir>] [--list] [--debug]
// The scenes (`scripts/sound/scenes.ts`) drive the real director, soundscape, steps and cries (packages/client/src/audio) into an
// OfflineAudioContext in a headless Chrome that draws nothing (no GPU, no queue). Per scene: <out>/<scene>.wav, and in <out>/report.json the voices at
// the busiest moment, the loudest sources, the events. `python tools/audio-pipeline/cc0-tools/mixcheck.py <out>` measures the WAVs.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const out = resolve(opt('--out', join(tmpdir(), 'ewa-sound')));
const list = args.includes('--list');
const only = args.filter((a) => !a.startsWith('--'));
const root = resolve(import.meta.dirname, '..');
const audio = join(root, 'packages/client/public/audio');

// esbuild comes with vite
const require = createRequire(join(root, 'packages/client/package.json'));
const esbuild = createRequire(require.resolve('vite'))('esbuild');
const pkgs = readdirSync(join(root, 'packages'));
const bundle = await esbuild.build({
  entryPoints: [join(root, 'scripts/sound/scenes.ts')], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', logLevel: 'error',
  alias: Object.fromEntries(pkgs.map((p) => [`@ewa/${p}`, join(root, 'packages', p, 'src/index.ts')])),
  define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true', 'import.meta.env.BASE_URL': '"/"', 'import.meta.env': '{}' }, loader: { '.css': 'empty', '.module.css': 'empty' },
});

const done = [];
let finish;
const finished = new Promise((r) => { finish = r; });
const TYPE = { '.webm': 'audio/webm', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/') return res.setHeader('content-type', 'text/html').end('<!doctype html><title>sound</title><script src="/scenes.js"></script>');
  if (url.pathname === '/scenes.js') return res.setHeader('content-type', 'text/javascript').end(bundle.outputFiles[0].contents);
  if (req.method === 'POST') {
    const parts = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', () => {
      const body = Buffer.concat(parts);
      if (url.pathname === '/wav') writeFileSync(join(out, `${url.searchParams.get('scene')}.wav`), body);
      else if (url.pathname === '/report') { const r = JSON.parse(body); done.push(r); console.log(`${r.scene.padEnd(16)} ${r.seconds.toFixed(1)} s  peak voices ${r.peakVoices}  played ${r.played}  dropped ${r.dropped}  loops ${r.loops}`); }
      else if (url.pathname === '/log') console.log(body.toString());
      else if (url.pathname === '/done') finish(body.toString());
      res.end('ok');
    });
    return;
  }
  const f = join(audio, decodeURIComponent(url.pathname.replace(/^\/audio\//, '')));
  if (!url.pathname.startsWith('/audio/') || !f.startsWith(audio) || !existsSync(f) || !statSync(f).isFile()) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', TYPE[extname(f)] ?? 'application/octet-stream');
  createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
if (!list) mkdirSync(out, { recursive: true });

const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => existsSync(p)) ?? 'chrome';
const profile = mkdtempSync(join(tmpdir(), 'ewa-sound-'));
const p = spawn(chrome, ['--headless=new', '--disable-gpu', '--mute-audio', '--no-first-run', '--disable-extensions', `--user-data-dir=${profile}`, `http://127.0.0.1:${port}/#${encodeURIComponent(JSON.stringify({ only, list, debug: args.includes('--debug') }))}`], { stdio: 'ignore' });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => finish('stopped'));
const timer = setTimeout(() => finish('timeout'), Number(process.env.SOUND_TIMEOUT_MS ?? 150_000));
const how = await finished;
clearTimeout(timer);
// all of it: on Windows a killed browser leaves its helpers behind, and they fill the memory of a machine that many share
if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore' });
else p.kill();
server.close();
await new Promise((r) => setTimeout(r, 400));
try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome lets go of it in its own time */ }
if (!list && done.length > 0) {
  const f = join(out, 'report.json');
  const old = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
  for (const r of done) old[r.scene] = r;
  writeFileSync(f, JSON.stringify(old, null, 1));
}
if (how !== 'ok') { console.error(`sound-render: ${how}`); process.exit(1); }
process.exit(0);
