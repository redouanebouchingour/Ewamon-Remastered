import { login } from './lib.mjs';
export default async (c) => { await login(c); await c.sleep(1500); const early = await c.ev(`const t = performance.now(); await import('/assets/DaycareScreen-DOwRfBEi.js'); return +(performance.now() - t).toFixed(2);`); return early; };
