// sampling heap profile: idle 8 s then walking 10 s; writes <OUT>-idle.heapprofile / <OUT>-walk.heapprofile
import { writeFileSync } from 'node:fs';
const OUT = process.env.PROF_OUT ?? '/private/tmp/claude-501/s/908740230349/scratchpad/prof/heap';
export default async ({ ev, sleep, send }) => {
  await send('HeapProfiler.enable');
  const start = await ev(`return window.__ewaWorld.debug().pose;`);
  const heap0 = await ev(`return performance.memory.usedJSHeapSize`);
  await send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  await sleep(8000);
  const idle = await send('HeapProfiler.stopSampling');
  writeFileSync(`${OUT}-idle.heapprofile`, JSON.stringify(idle.result.profile));
  await send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  const pts = [[8, 0], [8, 8], [0, 8], [-8, 8], [-8, 0], [0, 0]];
  const t0 = Date.now();
  let i = 0;
  while (Date.now() - t0 < 10000) {
    const [dx, dz] = pts[i++ % pts.length];
    await ev(`await window.__ewaWorld.walkTo(${start.x + dx}, ${start.z + dz}, true, 4000); return 1;`);
  }
  const walk = await send('HeapProfiler.stopSampling');
  writeFileSync(`${OUT}-walk.heapprofile`, JSON.stringify(walk.result.profile));
  return { heap0 };
};
