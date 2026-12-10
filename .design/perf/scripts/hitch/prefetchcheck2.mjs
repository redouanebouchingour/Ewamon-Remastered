export default async (c) => {
  return await c.ev(`return { now: Math.round(performance.now()), ric: typeof requestIdleCallback, all: performance.getEntriesByType('resource').filter((e) => /assets\\/.*\\.js/.test(e.name)).map((e) => [e.name.split('/').pop(), Math.round(e.startTime)]) };`);
};
