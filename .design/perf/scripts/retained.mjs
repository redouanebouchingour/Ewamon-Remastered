// live (retained) heap by allocation site: sample from page load to 15 s after the first frame, GC, stop
import { writeFileSync } from 'node:fs';
export default async ({ ev, sleep, send, nav }) => {
  await send('HeapProfiler.enable');
  await nav('about:blank');
  await sleep(500);
  await send('HeapProfiler.startSampling', { samplingInterval: 16384 });
  await nav('http://localhost:5174/play?dev=1');
  const t0 = Date.now();
  while (Date.now() - t0 < 90000) {
    await sleep(1000);
    const ok = await ev(`const w = window.__ewaWorld; return !!(w && w.debug().firstFrame);`).catch(() => false);
    if (ok) break;
  }
  await sleep(15000);
  await send('HeapProfiler.collectGarbage');
  await sleep(500);
  const heap = await ev(`return +(performance.memory.usedJSHeapSize / 1048576).toFixed(1);`);
  const p = await send('HeapProfiler.stopSampling');
  writeFileSync('/private/tmp/claude-501/s/908740230349/scratchpad/prof/retained.heapprofile', JSON.stringify(p.result.profile));
  return { heap };
};
