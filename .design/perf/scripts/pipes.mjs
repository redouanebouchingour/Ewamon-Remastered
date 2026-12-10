// pipeline / program creations during a long walk, with frame gaps; PROF_WALK = JSON [[x,z],...] absolute, else a loop
export default async ({ ev, sleep }) => {
  const route = process.env.PROF_WALK ? JSON.parse(process.env.PROF_WALK) : null;
  await ev(`
    const w = window.__ewaWorld;
    const r = w.renderer.renderer;
    const be = r.backend;
    const log = window.__pipes = { ev: [], gaps: [] };
    if (!be.__origCRP) { be.__origCRP = be.createRenderPipeline.bind(be); be.__origCP = be.createProgram.bind(be); }
    be.createRenderPipeline = (ro, promises) => { const t = performance.now(); const res = be.__origCRP(ro, promises); log.ev.push(['pipe', Math.round(t), +(performance.now() - t).toFixed(1), (ro.object.name || ro.object.type) + ' | ' + (ro.material.name || ro.material.type), promises ? 'async' : 'sync']); return res; };
    be.createProgram = (p) => { const t = performance.now(); const res = be.__origCP(p); log.ev.push(['prog', Math.round(t), +(performance.now() - t).toFixed(1), p.stage + ' ' + (p.name || '')]); return res; };
    let last = -1;
    const loop = (t) => { if (last >= 0 && t - last > 25) log.gaps.push([Math.round(last), Math.round(t - last)]); last = t; if (!log.stop) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    return 1;
  `);
  const start = await ev(`return window.__ewaWorld.debug().pose;`);
  const pts = route ?? [[start.x + 30, start.z], [start.x + 30, start.z + 30], [start.x, start.z + 30], [start.x - 30, start.z + 30], [start.x - 30, start.z - 30], [start.x, start.z]];
  const t0 = Date.now();
  for (const [x, z] of pts) {
    if (Date.now() - t0 > 60000) break;
    await ev(`await window.__ewaWorld.walkTo(${x}, ${z}, true, 12000); return 1;`);
  }
  await sleep(500);
  return await ev(`const l = window.__pipes; l.stop = true; const d = window.__ewaWorld.debug(); return { pose: d.pose, zone: d.zone, programs: window.__ewaWorld.lastSecond.programs, gaps: l.gaps, ev: l.ev };`);
};
