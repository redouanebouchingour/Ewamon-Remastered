// long-session soak: walk a loop (fighting whatever starts), sampling post-GC heap, DOM nodes and GPU resources
import { writeFileSync } from 'node:fs';
const MINUTES = Number(process.env.SOAK_MIN ?? '4');
export default async ({ ev, sleep, send, key }) => {
  await send('HeapProfiler.enable');
  const sample = async (label) => {
    await send('HeapProfiler.collectGarbage');
    await sleep(300);
    return await ev(`
      const w = window.__ewaWorld; const r = w.renderer.renderer; const m = r.info.memory;
      return { label: ${JSON.stringify(label)}, t: Math.round(performance.now() / 1000), heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), dom: document.getElementsByTagName('*').length,
        geometries: m.geometries, textures: m.textures, programs: w.lastSecond?.programs ?? null, sceneObjects: (() => { let n = 0; r.backend && w.renderer.scene && w.renderer.scene.traverse(() => n++); return n; })(),
        listeners: null, fps: w.lastSecond?.fps, maxMs: w.lastSecond?.maxMs };`);
  };
  const samples = [];
  await ev(`const w = window.__ewaWorld; if (w.debug().battle?.phase === 'ended') w.battle.dismissResult(); return 1;`);
  await sleep(1500);
  const start = await ev(`return window.__ewaWorld.debug().pose;`);
  samples.push(await sample('start'));
  const pts = [[8, 0], [8, 8], [0, 8], [-8, 8], [-8, 0], [0, 0]];
  const t0 = Date.now();
  let nextSample = t0 + 30000;
  let i = 0, battles = 0, menus = 0;
  const gaps = [];
  await ev(`window.__soakGaps = []; let last = -1; const loop = (t) => { if (last >= 0 && t - last > 40) window.__soakGaps.push([Math.round(t), Math.round(t - last)]); last = t; if (!window.__soakStop) requestAnimationFrame(loop); }; requestAnimationFrame(loop); return 1;`);
  while (Date.now() - t0 < MINUTES * 60000) {
    const b = await ev(`const d = window.__ewaWorld.debug(); return d.battle ? d.battle.phase : null;`);
    if (b !== null) {
      if (b === 'ended') { await ev(`window.__ewaWorld.battle.dismissResult(); return 1;`); battles++; await sleep(1500); continue; }
      if (b === 'selecting') { await key('1'); await sleep(250); await key('1'); }
      await sleep(1200);
      continue;
    }
    if (i % 12 === 11) {
      // open and close a few screens (Party, Bag, Dex) through their hotkeys
      for (const k of ['p', 'b', 'j']) { await key(k); await sleep(900); await key('Escape', 'Escape'); await sleep(600); menus++; }
    }
    const [dx, dz] = pts[i++ % pts.length];
    await ev(`await window.__ewaWorld.walkTo(${start.x + dx}, ${start.z + dz}, true, 5000); return 1;`);
    if (Date.now() > nextSample) { samples.push(await sample(`t+${Math.round((Date.now() - t0) / 1000)}s`)); nextSample += 30000; }
  }
  samples.push(await sample('end'));
  const g = await ev(`window.__soakStop = true; return window.__soakGaps;`);
  const out = { battles, menus, walks: i, samples, gapsOver40: g.length, worstGaps: g.sort((a, b) => b[1] - a[1]).slice(0, 10) };
  writeFileSync('/private/tmp/claude-501/s/908740230349/scratchpad/prof/soak.json', JSON.stringify(out, null, 1));
  return out;
};
