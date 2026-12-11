// trace a cold dex open (and the boot stall before it)
import { login, install, mark, collect, go, startTrace, stopTrace, OUT } from './lib.mjs';
export default async (c) => {
  const { ev, sleep, key } = c;
  if (process.env.COLD) { await c.send('Network.enable'); await c.send('Network.clearBrowserCache'); }
  await login(c);
  await install(c);
  await startTrace(c);
  await mark(c, 'boot-tail');
  await sleep(7000);
  await mark(c, 'open dex');
  await go(c, '/play/dex');
  await sleep(2500);
  await mark(c, 'close');
  await key('Escape');
  await sleep(1000);
  await mark(c, 'end');
  const bytes = await stopTrace(c, `${OUT}/dex.trace.json`);
  const sum = await collect(c, 'dextrace');
  return { bytes, sum };
};
