/**
 * What the Champion holds (core rule `hold`): the last rule of the last room. Eight pillars come up in the half circle, one for every hall
 * on the way here, each with its own fire in the colour of its badge, and between them it goes quiet: one light on the ring, gold dust
 * standing in it. Whoever should have fallen and holds on has that light close round it like a bell, and the eight fires lean in.
 */
import { BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, Vector3 } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { Fn, abs, attribute, dot, min, mix, mx_noise_float, normalView, oneMinus, positionGeometry, positionViewDirection, pow, sin, smoothstep, step, varying, vec3, vec4 } from 'three/tsl';
import { Parts, box, lathe, trs } from '../../../zone/geo.js';
import { PH, recipe } from '../../signatureKit.js';
import { RimLight, Shafts } from '../hallKit.js';
import { ease, freeSet, lit, solidOf, uf, veil, veilMesh, type HallBeat, type HallFactory } from '../hallSet.js';

type V3 = Node<'vec3'>;
const N3 = (x: unknown): V3 => x as V3;
/** The eight badges in the order they are won: grass, fire, water, electric, rock, ghost, steel, dragon (linear). */
const FIRES = [[0.62, 1.5, 0.28], [2.4, 0.7, 0.1], [0.18, 0.95, 2.3], [2.4, 1.8, 0.2], [1.7, 1.1, 0.5], [1.15, 0.5, 2.1], [1.25, 1.55, 1.8], [0.75, 0.45, 2.4]] as const;

const gold = recipe('hall_gold', [PH({ motion: 'rise', anchor: 'to', count: 44, color: '#ffd98a', color2: '#fff4d6', shape: 'disc', size: 0.045, sizeEnd: 0.9, lifeMs: 4200, spreadMs: 2200, radius: 2.7, height: 0.3, speed: 0.12, gravity: -0.12, drag: 0.6, swirl: 0.25, intensity: 1.7 })], 0);
const stand = recipe('hall_stand', [PH({ motion: 'burst', anchor: 'to', count: 150, color: '#ffe3a0', color2: '#ffffff', shape: 'star', size: 0.13, sizeEnd: 0.1, lifeMs: 1100, spreadMs: 60, speed: 5.4, drag: 2, height: 0.5, intensity: 2.8 })], 1);

export const hold: HallFactory = ({ materials, host }) => {
  const root = new Group(); root.name = 'ewa:hall:hold'; const p = new Parts(); const bowls: Vector3[] = [];
  for (let i = 0; i < 8; i++) {
    const a = ((-34 + i * 20.2) * Math.PI) / 180; const d = 6.15; const x = Math.max(-7.2, -Math.sin(a) * d); const z = -Math.cos(a) * d; const h = 2.35 + 0.65 * Math.sin((i / 7) * Math.PI); const m = trs(x, 0, z, a);
    box(p, 'sun_marble', 0, -0.2, 0, 1.0, 0.42, 1.0, 0, 0.06, m); lathe(p, 'sun_marble', [[0.38, 0.2], [0.3, 0.32], [0.27, 0.5], [0.24, h - 0.25], [0.3, h - 0.1], [0.36, h], [0.001, h]], { segments: 14, radial: (g, _j, y) => (y > 0.45 && y < h - 0.2 ? 1 - 0.05 * Math.pow(Math.abs(Math.sin(g * 7)), 3) : 1) }, m); lathe(p, 'gilt_bronze', [[0.3, 0.3], [0.33, 0.36], [0.3, 0.42]], { segments: 18 }, m); lathe(p, 'gilt_bronze', [[0.001, h], [0.16, h + 0.02], [0.42, h + 0.22], [0.46, h + 0.32], [0.4, h + 0.32], [0.001, h + 0.12]], { segments: 18 }, m); bowls.push(new Vector3(x, h + 0.2, z));
  }
  const body = solidOf(p, 'hold:pillars', materials);

  const time = uf('ewaHoldTime'); const lights = uf('ewaHoldLit'); const lean = uf('ewaHoldLean'); const bell = uf('ewaHoldBell');
  const U = 10; const V = 10; const fp: number[] = []; const fs: number[] = []; const fc: number[] = []; const fi: number[] = [];
  bowls.forEach((b, i) => { for (let q = 0; q < 2; q++) { const o = fp.length / 3; for (let u = 0; u <= U; u++) for (let v = 0; v <= V; v++) { fp.push((u / U) * 2 - 1, v / V, q); fs.push(b.x, b.y, b.z, i); fc.push(...FIRES[i]!); if (u < U && v < V) { const k = o + u * (V + 1) + v; fi.push(k, k + V + 1, k + 1, k + 1, k + V + 1, k + V + 2); } } } });
  const fg = new BufferGeometry(); fg.setAttribute('position', new BufferAttribute(new Float32Array(fp), 3)); fg.setAttribute('spot', new BufferAttribute(new Float32Array(fs), 4)); fg.setAttribute('color', new BufferAttribute(new Float32Array(fc), 3)); fg.setIndex(fi); const fm = veil('hold-fires', true);
  { const q = N3(positionGeometry); const s = attribute('spot', 'vec4') as unknown as Node<'vec4'>; const on = smoothstep(s.w, s.w.add(1), lights); const lick = mx_noise_float(vec3(q.x.mul(1.4), q.y.mul(2.6).sub(time.mul(3.2)), s.w.mul(7).add(q.z.mul(3)))).mul(q.y).mul(0.5); const w = sin(min(q.y.mul(1.12).add(0.22), 1).mul(Math.PI)).mul(0.36).add(0.05); const ax = mix(vec3(0.74, 0, -0.67), vec3(0.67, 0, 0.74), q.z); const inward = s.xyz.normalize().mul(lean.mul(q.y).mul(-1.1));
    fm.positionNode = s.xyz.add(ax.mul(q.x.mul(w).add(lick.mul(0.35)))).add(vec3(0, 1, 0).mul(q.y.mul(on).mul(lean.mul(0.5).add(1.12)))).add(vec3(inward.x, 0, inward.z)); const vq = varying(q); const vc = varying(N3(attribute('color', 'vec3'))); const vo = varying(on); const vw = varying(s.w);
    fm.colorNode = Fn(() => { const n = mx_noise_float(vec3(vq.x.mul(1.7), vq.y.mul(3).sub(time.mul(3.4)), vw.mul(5).add(vq.z))).mul(0.5).add(0.5); const a = smoothstep(1, 0.25, abs(vq.x)).mul(smoothstep(vq.y.mul(0.9), vq.y.mul(0.9).add(0.4), n.add(0.3))).mul(smoothstep(0, 0.08, vq.y)).mul(vo); return vec4(mix(vc, vc.mul(0.6).add(1.5), smoothstep(0.55, 0.05, vq.y).mul(smoothstep(0.8, 0.1, abs(vq.x)))), a.mul(0.7).clamp(0, 1)); })(); }
  const fires = veilMesh('hold:fires', fg, fm, 12);

  // the bell of light round the one who holds
  const bg = new IcosahedronGeometry(1, 5); const bm = veil('hold-bell', true);
  { const v = varying(N3(positionGeometry)); bm.colorNode = Fn(() => { const f = pow(oneMinus(abs(dot(normalView, positionViewDirection)).clamp(0, 1)), 2.2); const run = smoothstep(0.06, 0, abs(v.y.sub(bell.mul(-2.4).add(1.5)))); const lace = smoothstep(0.05, 0, abs(mx_noise_float(v.mul(4).add(vec3(0, time.mul(0.6), 0))))).mul(0.35); return vec4(vec3(2.6, 1.75, 0.6), f.mul(0.85).add(lace.mul(f.add(0.25))).add(run.mul(0.8)).mul(smoothstep(0, 0.12, bell)).mul(smoothstep(1, 0.6, bell)).mul(step(-0.86, v.y)).clamp(0, 1)); })(); }
  const dome = veilMesh('hold:bell', bg, bm, 13); dome.visible = false;
  const shaft = new Shafts('hold', [[0, 0, 3.3, 0.6]], 11); shaft.color.value.set(1.7, 1.32, 0.75); const rim = new RimLight('hold'); rim.color.value.set(1.6, 1.05, 0.35);

  root.add(body, fires, dome, shaft.mesh, rim.mesh);
  const light = lit({ exposure: 0.56, day: 0.42, vignette: 0.48, r: 1, g: 0.82, b: 0.52 }); let motes = 0; let who: 0 | 1 = 0; let t = 9;

  return {
    kind: 'hold', root, light,
    reset() { lights.value = 0; lean.value = 0; bell.value = 0; dome.visible = false; t = 9; who = 0; motes = 0; },
    sync() { /* nothing to keep: the bell is a moment */ },
    beat(b: HallBeat) {
      if (b.cue === 'open') { lights.value = 0; host.cheer(0.4); }
      if (b.cue === 'hit' && b.touched !== null) { who = b.touched; t = 0; dome.visible = true; const w = host.body(who, b.slot); host.burst(stand, w.at.x, w.at.y, w.at.z, 700); host.shake(0.24, 500); host.cheer(1); }
    },
    frame(dt, clock, rise, power) {
      time.value = clock % 1000; body.position.y = -3.6 * (1 - rise); if (rise > 0.85) lights.value = Math.min(9, lights.value + dt * 4.2); fires.visible = lights.value > 0.01;
      t += dt; bell.value = Math.min(1, t / 1.7); if (t > 1.7) dome.visible = false; else { const w = host.body(who); dome.position.set(w.at.x, w.at.y + w.height * 0.42, w.at.z); dome.scale.set(w.radius * 1.5, Math.max(w.height * 0.85, 0.6), w.radius * 1.5); }
      lean.value = ease(lean.value, t < 1.3 ? 1 : 0, 6, dt); shaft.time.value = clock; shaft.level.value = rise * (0.42 + 0.3 * power + 0.5 * lean.value); shaft.mesh.visible = shaft.level.value > 0.01;
      rim.time.value = clock; rim.level.value = rise * (0.35 + 0.65 * lean.value); if ((motes -= dt) <= 0) { motes = 2; host.burst(gold, 0, 0, 0, 2200); }
      light.exposure = 0.58 + 0.04 * power + (host.calm ? 0 : 0.18 * lean.value); light.tint = 0.62; light.gain = 2.1 + 0.6 * lean.value;
    },
    dispose() { freeSet(root, materials); },
  };
};
