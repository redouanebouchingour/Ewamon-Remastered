// scenario 2: open / close every main screen twice (first = cold chunk, second = warm) while in the world
import { writeFileSync } from 'node:fs';
import { login, install, syncMark, mark, collect, go, OUT } from './lib.mjs';
const TAG = process.env.TAG ?? 'menus';
const SCREENS = (process.env.SCREENS ?? '/play/party,/play/bag,/play/dex,/play/map,/play/quests,/play/settings,/play/journal,/play/box,/play/shop,/play/pvp,/play/dreamrift,/play/professor,/play/rumours,/play/factions,/play/social,/play/guild,/play/market,/play/pass').split(',');

export default async (c) => {
  const { ev, sleep, send, key, shot } = c;
  if (process.env.COLD) { await c.send('Network.enable'); await c.send('Network.clearBrowserCache'); }
  const li = process.env.NOLOGIN ? null : await login(c);
  await sleep(4000);
  await install(c);
  await send('Profiler.enable');
  await send('Profiler.setSamplingInterval', { interval: Number(process.env.PROF_US ?? 1000) });
  await send('Profiler.start');
  await syncMark(c);
  await mark(c, 'idle');
  await sleep(1500);
  const res = [];
  for (const round of [1, 2]) {
    for (const p of SCREENS) {
      await mark(c, `open ${p} #${round}`);
      const r = await go(c, p);
      await sleep(1800);
      if (round === 1 && process.env.SHOTS) await shot(`${TAG}-${p.split('/').pop()}`);
      const path = await ev(`return location.pathname;`);
      await mark(c, `close ${p} #${round}`);
      await key('Escape');
      await sleep(900);
      let back = await ev(`return location.pathname;`);
      if (back !== '/play') { await ev(`const b = document.querySelector('[aria-label="Close"], button[title="Close"]'); if (b) b.click(); return 1;`); await sleep(600); back = await ev(`return location.pathname;`); }
      if (back !== '/play') { await ev(`history.back(); return 1;`); await sleep(800); back = await ev(`return location.pathname;`); }
      res.push([p, round, r, path, back]);
    }
  }
  await mark(c, 'end');
  const prof = await send('Profiler.stop');
  writeFileSync(`${OUT}/${TAG}.cpuprofile`, JSON.stringify(prof.result.profile));
  const sum = await collect(c, TAG);
  return { li: li?.firstFrameAfterS, res: res.filter((r) => r[2] !== 'ok' || r[3] !== r[0] || r[4] !== '/play'), sum };
};
