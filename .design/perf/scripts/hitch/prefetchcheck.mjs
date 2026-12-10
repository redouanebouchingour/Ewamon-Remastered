import { login } from './lib.mjs';
export default async (c) => {
  await login(c);
  await c.sleep(14000);
  return await c.ev(`return { now: Math.round(performance.now()), screens: performance.getEntriesByType('resource').filter((e) => /Screen-|actions-/.test(e.name)).map((e) => [e.name.split('/').pop(), Math.round(e.startTime), Math.round(e.duration)]) };`);
};
