export default async ({ ev, key, sleep, nav }) => {
  for (let k = 0; k < 20; k++) {
    const d = await ev(`return window.__ewaWorld?.debug().battle ?? null;`);
    if (d === null) break;
    if (d.phase === 'selecting' || d.phase === 'replacement') { await key('Escape'); await sleep(200); await key('5'); await sleep(300); await key('5'); }
    await sleep(1500);
  }
  const r = await ev(`return window.__ewaWorld?.debug().battle ?? null;`);
  await nav('about:blank');
  return r;
};
