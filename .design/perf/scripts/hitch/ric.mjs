export default async (c) => c.ev(`
  const t0 = performance.now();
  const a = await new Promise((r) => requestIdleCallback((d) => r({ ms: performance.now() - t0, timedOut: d.didTimeout }), { timeout: 3000 }));
  const t1 = performance.now();
  const b = await new Promise((r) => setTimeout(() => r(performance.now() - t1), 100));
  return { a, b, vis: document.visibilityState, path: location.pathname };
`);
