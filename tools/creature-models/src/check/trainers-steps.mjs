// The sculpted trainers (glb/trainers/) standing in a zone of the game's renderer, with Ewamons beside them (CDP steps for scripts/cdp.mjs, the
// sandbox of SCULPTING.md on PORT). Nothing in packages/render knows them: the models come in through Vite's /@fs/. The zone is loaded once per
// Chrome (about 30 s) and kept: later runs only put a new cast in it (a few seconds). FRESH=1 loads it again.
//   CAST='[{"id":"witness","x":0,"z":0,"yaw":0.3,"h":1.62,"clip":"idle","t":0.1}, {"ewamon":"bramblecub","x":1.2,"z":0.4,"yaw":0.2,"h":0.7}]'
//   x is to the camera's right, z towards it, yaw 0 faces the camera (radians, + turns to the camera's right).
//   SHOTS='[{"name":"close","at":[0,1,0],"dist":5,"pose":[[0,"walk",0.2]]}, {"name":"game","at":[0,0,0],"zoom":1}]'
//   [ZONE=mirevale] [AT=x,z in the zone] [T=10 hours] [PORT=5191] [W=1440 H=900] [SETTLE=500 ms]
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url)).replace(/\\/g, '/');
const fs = (p) => `/@fs/${encodeURI(ROOT + p)}`;

export default async ({ ev, sleep, nav, send, shot }) => {
  const e = process.env; const [ax, az] = (e.AT ?? '0,6').split(',').map(Number); const zone = e.ZONE ?? 'mirevale';
  await send('Emulation.setDeviceMetricsOverride', { width: Number(e.W ?? 1440), height: Number(e.H ?? 900), deviceScaleFactor: 1, mobile: false });
  const up = async () => await ev(`const s = window.__ewaSandbox; return typeof s?.renderer === 'function' && !!s.zone?.() && new URLSearchParams(location.search).get('zone') === ${JSON.stringify(zone)}`) === true;
  if (e.FRESH === '1' || !(await up())) {
    await nav(`http://localhost:${e.PORT ?? 5191}/?zone=${zone}&t=${e.T ?? 10}&x=${ax}&z=${az}&neighbours=0&v=${Date.now()}`);
    for (let i = 0; ; i++) { await sleep(500); if (await up()) break; if (i > 140) return `no zone after 70 s: ${JSON.stringify(await ev('return [location.href, document.body.innerText.slice(0, 400)]'))}`; }
  }
  const made = await ev(`
    const m = window.__trainerMod ??= await import(${JSON.stringify(fs('packages/render/src/index.ts'))});
    const s = window.__ewaSandbox; const r = s.renderer(); const p = m.part3Of(r); const z0 = s.zone(); s.setTime(${Number(e.T ?? 10)});
    const g = (x, z) => z0.collider.sampleClamped(x, z);
    if (window.__cast) for (const q of [window.__cast.A, window.__cast.B]) { r.scene.remove(q.root); q.clear?.(); }
    const cast = ${e.CAST ?? '[]'}; const mk = (base) => new m.NpcModelStage({ baseUrl: base, warn: (w) => console.warn(w) });
    const A = mk(${JSON.stringify(fs('tools/creature-models/glb/trainers/'))}); const B = mk('/creature-models/');
    const V = r.scene.position.constructor; const F = p.rig.dioramaForward(new V()); const fl = Math.hypot(F.x, F.z); const fx = F.x / fl; const fz = F.z / fl;
    const world = (a, b) => [${ax} - fz * a - fx * b, ${az} + fx * a - fz * b];
    const spec = (c, i) => ({ id: String(i), model: c.id ?? c.ewamon, x: world(c.x, c.z)[0], z: world(c.x, c.z)[1], yaw: Math.atan2(-fx, -fz) + (c.yaw ?? 0), heightM: c.h ?? 1.62, glow: true });
    A.setGround(g); B.setGround(g); r.scene.add(A.root, B.root);
    A.set(cast.map(spec).filter((_, i) => cast[i].id)); B.set(cast.map(spec).filter((_, i) => cast[i].ewamon));
    const all = () => [...A.placed, ...B.placed];
    for (let i = 0; i < 200 && all().some((q) => !q.player); i++) await new Promise((q) => setTimeout(q, 50));
    const scrub = (i, clip, t) => all().find((q) => q.spec.id === String(i))?.player?.scrub(clip, t);
    cast.forEach((c, i) => scrub(i, c.clip ?? 'idle', c.t ?? 0.1));
    window.__cast = { A, B, cast, all, p, g, V, world, scrub };
    document.querySelectorAll('body *').forEach((x) => { if (x.tagName !== 'CANVAS' && !x.querySelector('canvas')) x.style.visibility = 'hidden'; });
    return all().map((q) => [q.spec.model, !!q.player, q.player?.clipNames?.length]);`);
  if (made?.error) return made;
  const files = [];
  for (const s of JSON.parse(e.SHOTS ?? '[{"name":"game","zoom":1}]')) {
    const at = s.at ?? [0, 0.9, 0];
    const did = await ev(`const { p, g, scrub, V, world } = window.__cast; const [x, z] = world(${at[0]}, ${at[2]});
      p.hud?.set?.({ nameplates: [], chat: [], prompt: null, zoneName: null, questHint: null, party: [] });
      for (const [i, c, t] of ${JSON.stringify(s.pose ?? [])}) scrub(i, c, t);
      p.rig.setFocus(x, g(x, z) + 0.6, z); ${s.zoom === undefined ? `p.rig.inspect(new V(x, g(x, z) + ${at[1]}, z), 0, ${s.dist ?? 5});` : `p.rig.release?.(0); p.rig.setZoomStop(${s.zoom});`} return 1`);
    if (did?.error) return did;
    await sleep(s.wait ?? Number(e.SETTLE ?? 500)); files.push(await shot(s.name));
  }
  return { made, files };
};
