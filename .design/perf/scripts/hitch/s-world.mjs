// scenarios 3-5: talk to an NPC, emotes, the emote wheel, a zone handover west into Forgewall (a town: new NPCs and
// buildings enter view), a walk through it, a talk there, the handover back east
import { writeFileSync } from 'node:fs';
import { login, install, syncMark, mark, collect, stroll, toSiege, OUT } from './lib.mjs';
const TAG = process.env.TAG ?? 'world';

async function talk(c, label) {
  const { ev, sleep, key } = c;
  const tgt = await ev(`return window.__ewaWorld.debug().target;`);
  await mark(c, `talk ${label}`);
  await key('e');
  let n = 0;
  for (let k = 0; k < 25; k++) {
    await sleep(700);
    const d = await ev(`return window.__ewaWorld.debug().dialogue;`);
    if (d === null && k > 1) break;
    if (d !== null) { n++; await key('e'); }
  }
  return { tgt, lines: n };
}

export default async (c) => {
  const { ev, sleep, send, key, shot } = c;
  if (process.env.COLD) { await send('Network.enable'); await send('Network.clearBrowserCache'); }
  const li = await login(c);
  const z0 = await toSiege(c);
  if (z0 !== 'siege_route') return { error: 'not in siege_route', z0 };
  await stroll(c, -64, 4, 20000);
  await sleep(6000);
  await install(c);
  await send('Profiler.enable');
  await send('Profiler.setSamplingInterval', { interval: Number(process.env.PROF_US ?? 1000) });
  await send('Profiler.start');
  await syncMark(c);
  const out = {};
  await mark(c, 'idle');
  await sleep(1500);
  // 3. talk to Sable (-60, 8), right by the spawn
  await mark(c, 'walk to sable');
  await stroll(c, -61.2, 6.6, 8000, false);
  out.sable = await talk(c, 'sable');
  await mark(c, 'after talk');
  await sleep(1000);
  // emotes 1..6, then the wheel
  for (const k of ['1', '2', '3', '4', '5', '6']) { await mark(c, `emote ${k}`); await key(k); await sleep(1300); }
  await mark(c, 'wheel open'); await key('g'); await sleep(900);
  await mark(c, 'wheel close'); await key('Escape'); await sleep(900);
  // 4. handover west: the road to (-120, 0) and on
  await mark(c, 'walk west');
  await stroll(c, -92, 0, 20000);
  await mark(c, 'cross west');
  const t0 = Date.now();
  while (Date.now() - t0 < 25000) {
    const z = await ev(`return window.__ewaWorld.debug().zone;`);
    if (z === 'forgewall') break;
    await ev(`return await window.__ewaWorld.walkTo(-130, 0, true, 1500);`);
  }
  out.zone1 = await ev(`const d = window.__ewaWorld.debug(); return { zone: d.zone, pose: d.pose };`);
  await mark(c, 'in forgewall');
  await sleep(3000);
  await shot(`${TAG}-forgewall`);
  // 5. walk through the town (new NPCs / houses / props enter view)
  const p = out.zone1.pose;
  await mark(c, 'walk town');
  await stroll(c, 14, 0, 20000);
  await stroll(c, -12, 12, 15000);
  await stroll(c, -18, 17.5, 15000);
  out.qm = await talk(c, 'quartermaster');
  await mark(c, 'walk back');
  await stroll(c, -12, 12, 15000);
  await stroll(c, 14, 0, 20000);
  await stroll(c, 44, 0, 20000);
  out.prepare = await ev(`const s = window.__ewaWorld.renderer.prepareStats; return s && { slices: s.slices, steps: s.steps, workMs: Math.round(s.workMs), maxSliceMs: +s.maxSliceMs.toFixed(1), maxStepMs: +s.maxStepMs.toFixed(1), maxStepLabel: s.maxStepLabel };`);
  await mark(c, 'cross east');
  const t1 = Date.now();
  while (Date.now() - t1 < 25000) {
    const z = await ev(`return window.__ewaWorld.debug().zone;`);
    if (z === 'siege_route') break;
    await ev(`return await window.__ewaWorld.walkTo(140, 0, true, 1500);`);
  }
  out.zone2 = await ev(`const d = window.__ewaWorld.debug(); return { zone: d.zone, pose: d.pose };`);
  await mark(c, 'in siege_route');
  await sleep(5000);
  out.prepare2 = await ev(`const s = window.__ewaWorld.renderer.prepareStats; return s && { slices: s.slices, steps: s.steps, workMs: Math.round(s.workMs), maxSliceMs: +s.maxSliceMs.toFixed(1), maxStepMs: +s.maxStepMs.toFixed(1), maxStepLabel: s.maxStepLabel };`);
  await mark(c, 'end');
  const prof = await send('Profiler.stop');
  writeFileSync(`${OUT}/${TAG}.cpuprofile`, JSON.stringify(prof.result.profile));
  const sum = await collect(c, TAG);
  return { li: li.firstFrameAfterS, out, sum };
};
