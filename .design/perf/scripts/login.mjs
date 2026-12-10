// log in as perfbot and enter the world with ?dev=1
export default async ({ ev, sleep, nav }) => {
  await nav('http://localhost:5174/');
  await sleep(1500);
  const r = await ev(`
    const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'perfbot', password: 'perfbot-pass-1' }) });
    const j = await res.json();
    if (j.refresh) localStorage.setItem('ewa.refresh.v1', j.refresh); localStorage.setItem('ewa.disclaimer.v1', new Date().toISOString());
    return { status: res.status, keys: Object.keys(j) };
  `);
  await nav('http://localhost:5174/play?dev=1');
  const t0 = Date.now();
  let d = null;
  while (Date.now() - t0 < 180000) {
    await sleep(1000);
    d = await ev(`const w = window.__ewaWorld; if (!w) return null; const d = w.debug(); return { ff: d.firstFrame, zone: d.zone, pose: d.pose, ls: w.lastSecond };`);
    if (d && d.ff) break;
  }
  return { login: r, firstFrameAfterS: (Date.now() - t0) / 1000, d };
};
