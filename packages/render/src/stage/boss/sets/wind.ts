/**
 * Sylvane's sky (core rule `wind`): masts with long prayer flags all round the ring. The flags are the gauge: they stream away from the side
 * the wind stands behind, and the air over the ring runs with them; when it swings they go round together, one mast after the other. At the
 * turning point the cloud comes in over the walls, the ring is an island in it, and the light comes from below the edge of the world.
 */
import { BufferAttribute, BufferGeometry, Group, PlaneGeometry } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { DoubleSide, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, abs, attribute, cos, float, fract, length, mix, mx_noise_float, oneMinus, positionGeometry, sin, smoothstep, transformNormalToView, varying, vec3, vec4 } from 'three/tsl';
import { LAYERS } from '../../../descriptors.js';
import { Parts, beam, lathe, trs } from '../../../zone/geo.js';
import { PH, recipe, rng } from '../../signatureKit.js';
import { Shafts } from '../hallKit.js';
import { ease, freeSet, lit, ownProgram, solidOf, uf, veil, veilMesh, type HallBeat, type HallFactory, type HallNow } from '../hallSet.js';

type V3 = Node<'vec3'>;
const N3 = (x: unknown): V3 => x as V3;
const FLAGS = ['#c8472f', '#e8dfc8', '#e0a02c', '#2f6f9e', '#e8dfc8'] as const;

const gust = (z: number): ReturnType<typeof recipe> => recipe(`hall_gust${z > 0 ? 0 : 1}`, [PH({ motion: 'rise', anchor: 'to', count: 90, color: '#ffffff', color2: '#e0a02c', shape: 'disc', size: 0.06, sizeEnd: 0.7, lifeMs: 1600, spreadMs: 700, radius: 4.8, height: 1.2, speed: 0.5, gravity: 0.1, swirl: 0.9, intensity: 1.1 })], 0);

export const wind: HallFactory = ({ materials, host }) => {
  const root = new Group(); root.name = 'ewa:hall:wind'; const r = rng(0x51f7); const p = new Parts();
  const masts: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) { const a = ((-52 + i * 26.5) * Math.PI) / 180; const d = i % 2 ? 6.15 : 5.35; const x = Math.max(-7.3, -Math.sin(a) * d); const z = -Math.cos(a) * d; const h = 2.75 + (i % 2) * 0.5 + r() * 0.25; masts.push([x, z, h]); }
  for (const [x, z, h] of masts) {
    lathe(p, 'cloud_stone', [[0.001, -0.1], [0.42, -0.1], [0.42, 0.14], [0.3, 0.2], [0.3, 0.34], [0.001, 0.34]], { segments: 8, smooth: false }, trs(x, 0, z, r()));
    beam(p, 'gold_leaf', [x, 0.3, z], [x, 0.62, z], 0.16, 0.16, 0.03); p.paint('#8c2f22'); beam(p, 'timber', [x, 0.5, z], [x, h, z], 0.1, 0.1, 0.02); p.paint(null);
    lathe(p, 'gold_leaf', [[0.001, h - 0.04], [0.1, h - 0.02], [0.05, h + 0.06], [0.11, h + 0.16], [0.03, h + 0.32], [0.001, h + 0.42]], { segments: 12 }, trs(x, 0, z));
  }
  const body = solidOf(p, 'wind:masts', materials);

  const time = uf('ewaWindTime'); const blow = uf('ewaWindDir', 1); const force = uf('ewaWindForce', 1); const cloud = uf('ewaWindCloud');
  // the flags: tall banners hung from the mast by one edge, all in one draw; `blow` is +1 toward the leader … -1 toward the player
  const pos: number[] = []; const mast: number[] = []; const col: number[] = []; const idx: number[] = []; const U = 14; const V = 9; const hex = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); const f = (c: number): number => Math.pow(c / 255, 2.2); return [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)]; };
  const banner = (x: number, y: number, z: number, long: number, tall: number, c: string, seed: number): void => { const o = pos.length / 3; const k = hex(c); for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { pos.push((i / U) * long, y - (j / V) * tall, i / U); mast.push(x, seed, z, tall); const band = j === 0 || j === V || (i === U && j % 2 === 0) ? 0.72 : 1; col.push(k[0] * band, k[1] * band, k[2] * band); if (i < U && j < V) { const q = o + i * (V + 1) + j; idx.push(q, q + V + 1, q + 1, q + 1, q + V + 1, q + V + 2); } } };
  masts.forEach(([x, z, h], i) => { banner(x, h - 0.16, z, 1.75 + r() * 0.35, 0.62, FLAGS[i % 5]!, i); banner(x, h - 0.98, z, 1.35 + r() * 0.3, 0.46, FLAGS[(i + 2) % 5]!, i + 0.4); });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length), 3)); g.setAttribute('mast', new BufferAttribute(new Float32Array(mast), 4)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx);
  const m = new MeshStandardNodeMaterial(); m.side = DoubleSide;
  { const q = N3(positionGeometry); const w = attribute('mast', 'vec4') as unknown as Node<'vec4'>; const s = w.y; const u = q.z;
    // each mast answers a little later than the one before it; in the slack between two winds the cloth hangs
    const mine = smoothstep(-1, 1, blow.add(sin(s.mul(2.4)).mul(0.28).mul(oneMinus(abs(blow))))).mul(2).sub(1); const pull = abs(mine); const ang = mine.mul(Math.PI / 2).add(mx_noise_float(vec3(time.mul(0.7), s.mul(3), 0)).mul(0.3));
    const ride = sin(u.mul(8).sub(time.mul(7.5).mul(force)).add(s.mul(2))).mul(0.13).add(sin(u.mul(15).sub(time.mul(11)).add(s)).mul(0.045)).mul(u.mul(0.9).add(0.1)); const droop = oneMinus(pull).mul(u).mul(0.85);
    const ax = vec3(cos(ang).mul(0.75), 0, sin(ang).negate()); const side = vec3(sin(ang), 0, cos(ang).mul(0.75)); const len = q.x.mul(oneMinus(droop.mul(0.7)));
    m.positionNode = vec3(w.x, q.y.sub(droop.mul(q.x).mul(0.75)).sub(u.mul(u).mul(0.1)), w.z).add(ax.mul(len.add(0.05))).add(side.mul(ride));
    const slope = cos(u.mul(8).sub(time.mul(7.5).mul(force)).add(s.mul(2))).mul(0.62).mul(u); m.normalNode = side.add(ax.mul(slope.negate())).normalize(); m.normalNode = transformNormalToView(m.normalNode as never); const vu = varying(u);
    m.colorNode = vec4(N3(attribute('color', 'vec3')).mul(varying(slope).mul(0.24).add(0.95)).mul(smoothstep(1.03, 0.8, vu).mul(0.12).add(0.9)), 1); m.roughnessNode = float(0.85); m.emissiveNode = N3(attribute('color', 'vec3')).mul(0.16); }
  m.name = 'ewa:hall-flags'; m.userData = { ewaClass: 'prop' }; ownProgram(m);
  const flags = new Mesh(g, m); flags.name = 'ewa:hall:wind:flags'; flags.castShadow = true; flags.receiveShadow = true; flags.frustumCulled = false; flags.layers.enable(LAYERS.dynamicShadow);

  // the air itself: long thin streaks over the ring, running the way it blows
  const ap: number[] = []; const as: number[] = []; const ai: number[] = [];
  for (let i = 0; i < 46; i++) { const o = ap.length / 3; const x = (r() - 0.5) * 11.5; const y = 0.25 + Math.pow(r(), 1.4) * 3.1; const l = 1.5 + r() * 2.3; for (let k = 0; k <= 8; k++) for (const e of [-1, 1]) { ap.push(x, y, k / 8); as.push(e, r() * 0 + i * 0.6180339 % 1, l); if (k < 8 && e < 0) { const q = o + k * 2; ai.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } } }
  const ag = new BufferGeometry(); ag.setAttribute('position', new BufferAttribute(new Float32Array(ap), 3)); ag.setAttribute('dat', new BufferAttribute(new Float32Array(as), 3)); ag.setIndex(ai);
  const am = veil('air', true);
  { const q = N3(positionGeometry); const d = N3(attribute('dat', 'vec3')); const run = fract(d.y.add(time.mul(d.y.mul(0.35).add(0.62)).mul(force))); const z = run.mul(17).sub(8.5).add(q.z.sub(0.5).mul(d.z)); const bend = sin(z.mul(0.55).add(d.y.mul(40))).mul(0.24);
    am.positionNode = vec3(q.x.add(bend), q.y.add(sin(z.mul(0.8).add(d.y.mul(17))).mul(0.12)).add(d.x.mul(0.013)), z.mul(blow.sign().negate())); const vz = varying(q.z); const ve = varying(d.x); const vr = varying(run);
    am.colorNode = vec4(1.1, 1.06, 0.96, sin(vz.mul(Math.PI)).mul(oneMinus(abs(ve))).mul(smoothstep(0, 0.12, vr)).mul(smoothstep(1, 0.88, vr)).mul(abs(blow)).mul(force).mul(0.42).clamp(0, 1)); }
  const air = veilMesh('wind:air', ag, am, 12);

  // the cloud that comes in: sheets round the ring that never cross it, thick at the walls
  const cm = veil('cloud', false, false); const cg = new PlaneGeometry(24, 20, 1, 1); cg.rotateX(-Math.PI / 2);
  { const v = varying(N3(positionGeometry)); cm.colorNode = Fn(() => { const q = vec3(v.x.mul(0.3), time.mul(0.08), v.z.mul(0.3).sub(time.mul(0.16).mul(blow))); const n = mx_noise_float(q).mul(0.6).add(mx_noise_float(q.mul(2.7)).mul(0.32)).mul(0.5).add(0.5); const d = length(v.xz); const ring = smoothstep(3.95, 6.2, d.add(n.mul(1.3).sub(0.6))); return vec4(mix(vec3(0.72, 0.62, 0.62), vec3(1.05, 1, 0.94), smoothstep(0.3, 0.75, n)), smoothstep(0.22, 0.62, n.add(ring.mul(0.25))).mul(ring).mul(cloud).mul(0.92)); })(); }
  const clouds = [0.12, 0.34, 0.6, 0.92].map((y, i) => { const c = veilMesh(`wind:cloud${i}`, i === 0 ? cg : cg.clone(), cm, 6 + i); c.position.y = y; return c; });
  const shafts = new Shafts('wind', [[-3.2, -5.2, 1.6, 2.4], [0.4, -5.6, 1.2, 2.2], [-6, -2.2, 1.3, 2.3], [3.6, -4.4, 1.1, 2.3]], 9.5); shafts.color.value.set(1.6, 1.28, 0.82);

  root.add(body, flags, air, ...clouds, shafts.mesh);
  const light = lit({ exposure: 0.92, day: 0.95, vignette: 0.2, r: 1, g: 0.93, b: 0.78 });
  let to = 1; let motes = 0; const g0 = gust(1); const g1 = gust(-1);

  return {
    kind: 'wind', root, light,
    reset() { to = 1; motes = 0; blow.value = 1; force.value = 1; cloud.value = 0; },
    // marks[0]: the side it stands behind. Behind the player it blows toward the leader
    sync(n: HallNow) { to = n.marks[0] === 0 ? 1 : -1; },
    beat(b: HallBeat) {
      if (b.cue === 'open') to = 1;
      if (b.cue === 'on') { to = b.side === 0 ? 1 : -1; host.burst(to > 0 ? g0 : g1, 0, 0, 0, 900); host.cheer(0.45); }
    },
    frame(dt, clock, rise, power) {
      time.value = (time.value + dt * (0.85 + 0.35 * power)) % 1000; body.position.y = flags.position.y = -5.2 * (1 - rise);
      blow.value = ease(blow.value, to, 2.1, dt); force.value = 1 + 0.35 * power; air.visible = rise > 0.5 && !host.calm;
      cloud.value = ease(cloud.value, power * rise, 1.6, dt); for (const c of clouds) c.visible = cloud.value > 0.01;
      shafts.time.value = clock; shafts.level.value = rise * (0.1 + 0.8 * power); shafts.mesh.visible = shafts.level.value > 0.01;
      if ((motes -= dt) <= 0) { motes = 2.2; host.burst(to > 0 ? g0 : g1, -1, 0, -1, 1400); }
      light.exposure = 0.92 + 0.04 * power; light.tint = 0.25 + 0.45 * power; light.gain = 1 + 0.2 * power;
    },
    dispose() { freeSet(root, materials); },
  };
};
