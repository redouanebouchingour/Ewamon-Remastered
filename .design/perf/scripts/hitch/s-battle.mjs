// scenario 1: wild battle in siege_route's west grass (-82, 30): start, turns, end, back to the world
import { writeFileSync } from 'node:fs';
import { login, install, syncMark, mark, collect, stroll, toSiege, OUT } from './lib.mjs';
import { watch, unwatch } from './watch.mjs';
const TAG = process.env.TAG ?? 'battle';
const BATTLES = Number(process.env.BATTLES ?? 3);

async function fight(c, n) {
  const { ev, sleep, key, shot } = c;
  await mark(c, `grass-${n}`);
  const pts = [[-88, 30], [-77, 31], [-86, 27], [-79, 33], [-84, 32], [-80, 27]];
  let i = 0; const t0 = Date.now(); let inB = false;
  while (Date.now() - t0 < 90000) {
    const [x, z] = pts[i++ % pts.length];
    const r = await stroll(c, x, z, 6000, false);
    inB = await ev(`return window.__ewaWorld.debug().battle !== null;`);
    if (inB || r === 'battle') { inB = true; break; }
  }
  if (!inB) return { error: 'no battle' };
  await sleep(6000);
  await shot(`${TAG}-battle-${n}`);
  let turns = 0; let res = null;
  for (let k = 0; k < 40; k++) {
    const d = await ev(`return window.__ewaWorld.debug().battle;`);
    if (d === null) break;
    if (d.result) res = d.result;
    if (d.phase === 'selecting') { if (turns < 2) { await key('1'); } else { await key('Escape'); await sleep(150); await key('5'); await sleep(250); await key('5'); } turns++; }
    if (d.phase === 'replacement') { await key('1'); }
    if (d.phase === 'ended') break;
    await sleep(1000);
  }
  await shot(`${TAG}-after-${n}`);
  for (let k = 0; k < 30; k++) {
    const d = await ev(`return window.__ewaWorld.debug().battle;`);
    if (d === null) break;
    await ev(`const b = [...document.querySelectorAll('button')].find((x) => /continue|close|done|leave|back to/i.test(x.textContent || '')); if (b) b.click(); return b ? b.textContent : null;`);
    await sleep(1000);
  }
  await sleep(4000);
  return { turns, res };
}

export default async (c) => {
  const { ev, sleep, send } = c;
  const li = process.env.NOLOGIN ? null : await login(c);
  const z0 = await toSiege(c);
  if (z0 !== 'siege_route') return { error: 'not in siege_route', z0 };
  await sleep(3000);
  await install(c);
  const dc = await watch(c);
  await send('Profiler.enable');
  await send('Profiler.setSamplingInterval', { interval: Number(process.env.PROF_US ?? 1000) });
  await send('Profiler.start');
  await syncMark(c);
  await mark(c, 'walk-to-grass');
  const w = await stroll(c, -80, 28, 40000);
  const fights = [];
  for (let n = 0; n < BATTLES; n++) fights.push(await fight(c, n));
  await mark(c, 'end');
  const prof = await send('Profiler.stop');
  writeFileSync(`${OUT}/${TAG}.cpuprofile`, JSON.stringify(prof.result.profile));
  await unwatch(c);
  const sum = await collect(c, TAG);
  return { li: li?.firstFrameAfterS, walk: w, debugCost: dc, fights, sum };
};
