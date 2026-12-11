// walk straight under a given frame cap (PROF_CAP: -1 unlimited / 0 display / 60) and compare per-frame speed of the
// drawn avatar (renderX/Z) against the raw simulation pose (pose.x/z): coefficient of variation of speed per frame
export default async ({ ev, sleep, nav }) => {
  const cap = Number(process.env.PROF_CAP ?? '-1');
  await ev(`
    const raw = localStorage.getItem('ewa.settings');
    const j = raw ? JSON.parse(raw) : { state: {}, version: 2 };
    j.state = j.state || {};
    j.state.graphics = { ...(j.state.graphics || {}), frameCap: ${cap} };
    localStorage.setItem('ewa.settings', JSON.stringify(j));
    return 1;`);
  await nav('http://localhost:5174/play?dev=1');
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    await sleep(1000);
    const ok = await ev(`const w = window.__ewaWorld; return !!(w && w.debug().firstFrame);`);
    if (ok) break;
  }
  await sleep(3000);
  return await ev(`
    const w = window.__ewaWorld;
    const rec = [];
    if (!w.__origTick) w.__origTick = w.tick.bind(w);
    w.tick = (now) => { w.__origTick(now); rec.push([now, w.input.renderX, w.input.renderZ, w.input.pose.x, w.input.pose.z]); };
    const p = w.debug().pose;
    await w.walkTo(p.x + 14, p.z, false, 8000);
    w.tick = w.__origTick;
    const sp = (ix, iz) => { const v = []; for (let i = 1; i < rec.length; i++) { const dt = rec[i][0] - rec[i-1][0]; if (dt <= 0) continue; v.push(Math.hypot(rec[i][ix] - rec[i-1][ix], rec[i][iz] - rec[i-1][iz]) / dt * 1000); } return v; };
    const stats = (v) => { const mid = v.slice(Math.floor(v.length * 0.25), Math.floor(v.length * 0.75)); const m = mid.reduce((a, b) => a + b, 0) / mid.length; const sd = Math.sqrt(mid.reduce((a, b) => a + (b - m) ** 2, 0) / mid.length); return { n: mid.length, meanSpeed: +m.toFixed(3), cv: +(sd / m).toFixed(3), zeroFrames: mid.filter((x) => x < 0.05).length }; };
    const dts = []; for (let i = 1; i < rec.length; i++) dts.push(rec[i][0] - rec[i-1][0]);
    dts.sort((a, b) => a - b);
    window.__judder = rec;
    return { cap: ${cap}, rec: rec.slice(0, 400).map((r) => r.map((v) => +v.toFixed(4))), frames: rec.length, dtP50: +dts[Math.floor(dts.length / 2)].toFixed(2), dtP05: +dts[Math.floor(dts.length * 0.05)].toFixed(2), dtP95: +dts[Math.floor(dts.length * 0.95)].toFixed(2), drawn: stats(sp(1, 2)), simPose: stats(sp(3, 4)) };
  `);
};
