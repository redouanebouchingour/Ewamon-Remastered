// Films the title screen's loop (render sandbox `titleFilm.ts`) frame by frame, whatever the machine's speed: the page gets
// a clock of its own that moves 1/FPS s per frame. Needs the sandbox and a headless Chrome (HANDOFF "Dev tips"):
//   node scripts/cdp.mjs scripts/film-title.mjs --port 9447 --shots <dir>     env SANDBOX (default :5180), ONLY (title_1,...)
// then scripts/film-title.sh <dir> joins them (crossfades, and the end into the start) into public/film/title.{webm,mp4}.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const FPS = 30;
const SHOTS = [['title_1', 'mire_route'], ['title_2', 'celestial_spire'], ['title_3', 'the_rift']];
const CLOCK = `(() => {
  const raf = window.requestAnimationFrame.bind(window); const real = performance.now.bind(performance);
  let held = null; let queue = [];
  performance.now = () => held ?? real();
  window.requestAnimationFrame = (f) => { if (held === null) return raf((t) => (held === null ? f(t) : queue.push(f))); queue.push(f); return 0; };
  window.__film = { hold: () => { held = real(); }, step: (ms) => { held += ms; const q = queue; queue = []; for (const f of q) f(held); } };
})()`;

export default async ({ ev, sleep, nav, send }) => {
  const at = process.env.SANDBOX ?? 'http://localhost:5180';
  const dir = resolve(process.argv[process.argv.indexOf('--shots') + 1]);
  const only = process.env.ONLY?.split(',') ?? null;
  await send('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK });
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const out = [];
  for (const [id, zone] of SHOTS) {
    if (only !== null && !only.includes(id)) continue;
    mkdirSync(`${dir}/${id}`, { recursive: true });
    await nav(`${at}/?zone=${zone}&demo=scene&id=${id}&quality=medium`);
    for (let i = 0; i < 120; i++) { await sleep(700); if (await ev('return !!(window.__ewaSandbox?.scene?.info?.() && __ewaSandbox.scene.ready())') === true) break; }
    await sleep(2500);
    const { ms } = await ev('return __ewaSandbox.scene.info()');
    await ev(`const c = document.querySelector('canvas'); document.querySelectorAll('body *').forEach((e) => { if (e !== c && !e.contains(c)) e.style.visibility = 'hidden'; }); __ewaSandbox.scene.seek(0); __film.hold();`);
    const n = Math.floor((ms / 1000) * FPS);
    const every = Number(process.env.EVERY ?? 1);
    for (let i = 0; i < n; i++) {
      await ev(`__ewaSandbox.scene.seek(${(i * 1000) / FPS}); __film.step(${1000 / FPS});`);
      if (i % every !== 0) continue;
      await sleep(30);
      const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
      writeFileSync(`${dir}/${id}/${String(i / every).padStart(4, '0')}.jpg`, Buffer.from(r.result.data, 'base64'));
    }
    out.push([id, n]);
  }
  return out;
};
