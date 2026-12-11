import { login } from './lib.mjs';
export default async (c) => {
  await login(c);
  await c.sleep(1000);
  const early = await c.ev(`const t = performance.now(); await import('/assets/ProfileScreen-Z17uCEen.js'); return +(performance.now() - t).toFixed(2);`);
  await c.sleep(15000);
  const late = await c.ev(`const t = performance.now(); await import('/assets/RankingsScreen-e9torxqG.js'); return +(performance.now() - t).toFixed(2);`);
  return { early, late };
};
