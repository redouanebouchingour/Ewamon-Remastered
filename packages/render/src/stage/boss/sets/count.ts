/**
 * Warden Aurelia's count (core rule `count`): a ring of white stone stands open behind her like a halo, and before it hangs a light for every
 * creature still with either side, yours on the left, hers on the right. One that falls puts its light out. Whoever has lost more mends:
 * the dark lamps give back what they had, a thread of light from each to those who still stand. At the turning point the ring is all light
 * and everything round it is in flower.
 */
import { BufferAttribute, BufferGeometry, Group, PlaneGeometry, TorusGeometry, Vector3 } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { Fn, abs, atan, attribute, exp, float, length, mix, mx_noise_float, positionGeometry, pow, sin, smoothstep, step, uniformArray, uv, varying, vec2, vec3, vec4, pow2 } from 'three/tsl';
import { Parts, box, lathe, trs } from '../../../zone/geo.js';
import { PH, recipe, rng } from '../../signatureKit.js';
import { Growth, growMaterial, growMesh } from '../hallKit.js';
import { ease, freeSet, lit, solidOf, uf, veil, veilMesh, type HallBeat, type HallFactory, type HallNow } from '../hallSet.js';

type V3 = Node<'vec3'>; type F = Node<'float'>;
const N3 = (x: unknown): V3 => x as V3; const N = (x: unknown): F => x as F;
const AT = [-2.9, -6.15, 0.42] as const; const MID = 2.55; const RING = 2.35; const PER = 6;

const bless = recipe('hall_bless', [PH({ motion: 'rise', anchor: 'to', count: 40, color: '#ffe9c4', color2: '#ffc9dd', shape: 'star', size: 0.09, sizeEnd: 0.3, lifeMs: 1300, spreadMs: 500, radius: 0.8, height: 0.1, speed: 0.7, gravity: -0.6, intensity: 1.7 })], 0.2);
const fall = recipe('hall_blossom', [PH({ motion: 'rise', anchor: 'to', count: 44, color: '#ffe3ee', color2: '#fff6e6', shape: 'disc', size: 0.075, sizeEnd: 0.9, lifeMs: 5000, spreadMs: 2600, radius: 5.8, height: 4.8, speed: 0.1, gravity: 0.4, drag: 0.5, swirl: 0.35, intensity: 0.95 })], 0);

export const count: HallFactory = ({ materials, host }) => {
  const root = new Group(); root.name = 'ewa:hall:count'; const M = trs(AT[0], 0, AT[1], AT[2]); const p = new Parts(); const r = rng(0xc0a7);
  // the ring: twelve blocks of marble with a rib of gilt, on a stepped foot
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * Math.PI * 2; const g = new TorusGeometry(RING, 0.3, 8, 6, Math.PI / 6 - 0.035); g.rotateZ(a - Math.PI / 12 + 0.0175); p.add('sun_marble', g, trs(0, MID, 0).premultiply(M)); g.dispose(); }
  { const g = new TorusGeometry(RING - 0.29, 0.055, 8, 72); p.add('gilt_bronze', g, trs(0, MID, 0.12).premultiply(M)); g.dispose(); }
  box(p, 'sun_marble', 0, -0.2, 0, 4.6, 0.42, 1.8, 0, 0.06, M); box(p, 'sun_marble', 0, 0.2, 0, 3.2, 0.24, 1.3, 0, 0.05, M);
  // the lamps: bowls on thin arms, six a side, in two arcs that rise from the foot to the crown
  const lamps: Vector3[] = [];
  for (const s of [-1, 1]) for (let i = 0; i < PER; i++) { const a = 0.35 + (i / (PER - 1)) * 1.75; const d = RING + 0.72; const x = s * Math.sin(Math.PI - a) * d; const y = MID + Math.cos(Math.PI - a) * d * 0.95; const m = trs(x, Math.max(0.55, y), 0.45).premultiply(M); lathe(p, 'gilt_bronze', [[0.001, -0.14], [0.05, -0.13], [0.16, -0.05], [0.2, 0.03], [0.17, 0.03], [0.001, -0.06]], { segments: 14 }, m); lathe(p, 'gilt_bronze', [[0.014, -0.13], [0.014, -0.34], [0.001, -0.36]], { segments: 6 }, m); lamps.push(new Vector3(0, 0.05, 0).applyMatrix4(m)); }
  const body = solidOf(p, 'count:ring', materials);

  const time = uf('ewaCountTime'); const flow = uf('ewaCountFlow'); const halo = uf('ewaCountHalo'); const levels = new Float32Array(PER * 2).fill(1); const live = uniformArray(Array.from(levels), 'float');
  // the flames in the bowls
  const lp: number[] = []; const lc: number[] = []; const li: number[] = []; lamps.forEach((l, i) => { const o = lp.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { lp.push(l.x, l.y, l.z); lc.push(x, y, i); } li.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); });
  const lg = new BufferGeometry(); lg.setAttribute('position', new BufferAttribute(new Float32Array(lp), 3)); lg.setAttribute('corner', new BufferAttribute(new Float32Array(lc), 3)); lg.setIndex(li); const lm = veil('count-lamps', true);
  { const w = N3(positionGeometry); const c = N3(attribute('corner', 'vec3')); const on = N((live as unknown as { element(i: unknown): unknown }).element(c.z.toInt())); const side = vec3(0.74, 0, -0.67);
    lm.positionNode = w.add(side.mul(c.x.mul(0.44))).add(vec3(0, 1, 0).mul(c.y.mul(0.44).add(0.12))); const vc = varying(c); const vo = varying(on);
    lm.colorNode = Fn(() => { const f = mx_noise_float(vec3(vc.z.mul(7), time.mul(3.4), 0)).mul(0.09).add(0.96); const d = length(vc.xy); const drop = smoothstep(0.24, 0.05, length(vec2(vc.x.mul(1.5), vc.y.add(0.12).mul(mix(float(1), float(0.62), step(0, vc.y)))))); const s = drop.add(exp(d.mul(d).mul(-7)).mul(0.42)).mul(smoothstep(1, 0.7, d)).mul(vo).mul(f); const mine = step(vc.z, PER - 0.5); return vec4(mix(mix(vec3(2.4, 1.15, 1.7), vec3(2.6, 1.7, 0.75), mine), vec3(3.4, 3.1, 2.7), drop), s.clamp(0, 1)); })(); }
  const flames = veilMesh('count:lamps', lg, lm, 12);

  // the threads: from every dark lamp to where those who mend are standing, a soft ribbon with light running down it
  const S = 26; const tp: number[] = []; const ti: number[] = []; for (let k = 0; k < PER; k++) for (let i = 0; i <= S; i++) { const o = tp.length / 3; tp.push(i / S, -1, k, i / S, 1, k); if (i < S) ti.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  const tg = new BufferGeometry(); tg.setAttribute('position', new BufferAttribute(new Float32Array(tp), 3)); tg.setIndex(ti); const ends = Array.from({ length: PER }, () => new Vector3()); const on = new Array<number>(PER).fill(0); const from = uniformArray(ends, 'vec3'); const lvl = uniformArray(on, 'float'); const goal = Array.from({ length: 1 }, () => new Vector3()); const to = uniformArray(goal, 'vec3'); const tm = veil('count-threads', true);
  { const q = N3(positionGeometry); const el = (u: unknown, i: unknown): unknown => (u as { element(i: unknown): unknown }).element(i); const A = N3(el(from, q.z.toInt())); const B = N3(el(to, 0)); const u = q.x; const lift = sin(u.mul(Math.PI)); const sway = mx_noise_float(vec3(u.mul(2), time.mul(0.5), q.z.mul(3))).mul(0.4).mul(lift);
    tm.positionNode = mix(A, B, smoothstep(0, 1, u)).add(vec3(sway, lift.mul(q.z.mul(0.13).add(0.7)), sway.negate())).add(vec3(0.45, 0.55, 0.4).mul(q.y.mul(0.11))); const vu = varying(u); const vy = varying(q.y); const vk = varying(N(el(lvl, q.z.toInt()))); const vz = varying(q.z);
    tm.colorNode = Fn(() => { const run = pow(sin(vu.mul(14).sub(time.mul(6)).add(vz.mul(2))).mul(0.5).add(0.5), 3); const s = exp(vy.mul(vy).mul(-4)).mul(run.mul(0.7).add(0.45)).mul(smoothstep(0, 0.06, vu)).mul(smoothstep(1, 0.9, vu)).mul(smoothstep(flow.mul(1.4).sub(0.3), flow.mul(1.4).sub(0.55), vu)).mul(vk); return vec4(vec3(3, 1.9, 1.5), s.clamp(0, 1)); })(); }
  const threads = veilMesh('count:threads', tg, tm, 13);

  // what fills the ring at the turning point
  const hm = veil('count-halo', true); const hg = new PlaneGeometry(4.5, 4.5); { const q = varying(uv()); hm.colorNode = Fn(() => { const v = q.sub(0.5).mul(2); const d = length(v); const a = atan(v.y, v.x); const petal = abs(sin(a.mul(6).add(time.mul(0.1)))); const rays = pow2(mx_noise_float(vec3(a.mul(3.2), 2, time.mul(0.17))).mul(0.5).add(0.5)).mul(1.2); const rose = smoothstep(0.03, 0, abs(d.sub(petal.mul(0.3).add(0.48)))).add(smoothstep(0.02, 0, abs(d.sub(0.84)))).mul(0.8); const s = exp(d.mul(d).mul(-2.2)).mul(0.55).add(rays.mul(0.3)).add(rose).mul(smoothstep(0.97, 0.9, d)); return vec4(mix(vec3(1.9, 1.2, 0.95), vec3(2.8, 2.4, 1.9), exp(d.mul(d).mul(-6))), s.mul(halo).clamp(0, 1)); })(); }
  const disc = veilMesh('count:halo', hg, hm, 5); disc.position.set(0, MID, 0.05).applyMatrix4(M); disc.rotation.y = AT[2];

  // the flowers round the foot and along the ring of the curb
  const { material, time: sway } = growMaterial(); const grow = new Growth(); const up = new Vector3(0, 1, 0);
  for (let i = 0; i < 120; i++) { const near = i < 46; const a = near ? 0 : ((-60 + r() * 200) * Math.PI) / 180; const d = 4.15 + r() * 1.5; const at = near ? new Vector3((r() - 0.5) * 6.2, 0, 0.5 + r() * 1.4).applyMatrix4(M) : new Vector3(-Math.sin(a) * d, 0, -Math.cos(a) * d); const h = 0.16 + r() * 0.42; const u = r() * 0.7; const tip = at.clone().add(new Vector3((r() - 0.5) * 0.16, h, (r() - 0.5) * 0.16)); grow.tube([[at.x, -0.05, at.z], [(at.x + tip.x) / 2 + 0.03, h * 0.5, (at.z + tip.z) / 2], [tip.x, tip.y, tip.z]], 0.013, 0.007, u, u + 0.2, '#4e6a35', '#6f8a4a', { segs: 4, sides: 4, seed: i }); const out = new Vector3(r() - 0.5, 1.4, r() - 0.3).normalize(); grow.flower(tip, out, 0.1 + r() * 0.08, u + 0.22, i % 3 ? '#ffe0ec' : '#fff4df', '#fffaf4', '#f0b84a', 6, r() * 6); if (r() < 0.6) grow.leaf(at.clone().setY(h * 0.35), new Vector3(r() - 0.5, 0.6, r() - 0.5).normalize(), up, 0.07, 0.19, u + 0.1, '#4e6a35', '#86a05a', r()); }
  const flowers = growMesh('count:flowers', grow, material);


  root.add(body, disc, flames, threads, flowers);
  const light = lit({ exposure: 0.84, day: 0.78, vignette: 0.26, r: 1, g: 0.87, b: 0.84 });
  const lost: [number, number] = [0, 0]; const of: [number, number] = [PER, PER]; let mending = 0; let side: 0 | 1 = 0; let rain = 0;
  const lampOf = (s: 0 | 1, i: number): number => s * PER + i;

  return {
    kind: 'count', root, light,
    reset() { lost[0] = 0; lost[1] = 0; of[0] = PER; of[1] = PER; mending = 0; side = 0; rain = 0; flow.value = 0; halo.value = 0; (live.array as number[]).fill(1); on.fill(0); },
    sync(n: HallNow) { if (n.lost !== undefined) { lost[0] = n.lost[0]; lost[1] = n.lost[1]; } if (n.of !== undefined) { of[0] = Math.min(PER, n.of[0]); of[1] = Math.min(PER, n.of[1]); } },
    beat(b: HallBeat) {
      if (b.cue !== 'hit' || b.side === null) return;
      side = b.side; mending = 1.9; flow.value = 0; const w = host.body(side); goal[0]!.set(w.at.x, w.at.y + w.height * 0.55, w.at.z);
      for (let i = 0; i < PER; i++) { const out = i >= of[side] - Math.max(1, lost[side]) && i < of[side]; ends[i]!.copy(lamps[lampOf(side, i)]!); on[i] = out ? 1 : 0; }
      host.burst(bless, w.at.x, w.at.y, w.at.z, 900);
    },
    frame(dt, clock, rise, power) {
      time.value = clock % 1000; sway.value = time.value; const low = -5.4 * (1 - rise); body.position.y = low;
      const arr = live.array as number[]; for (const s of [0, 1] as const) for (let i = 0; i < PER; i++) { const k = lampOf(s, i); const want = i < of[s] - lost[s] ? 1 : 0; arr[k] = ease(arr[k]!, want * (rise > 0.9 ? 1 : 0), 4, dt); }
      mending = Math.max(0, mending - dt); flow.value = Math.min(1, flow.value + dt * 1.25); threads.visible = mending > 0; if (mending < 0.5) for (let i = 0; i < PER; i++) on[i] = Math.min(on[i]!, mending * 2);
      halo.value = ease(halo.value, rise * (0.12 + 0.75 * power), 1.8, dt); flowers.grow.grow = rise * (0.42 + 0.58 * power); flowers.grow.glow = 0.12 * power;
      if (power > 0.4 && (rain -= dt) <= 0) { rain = host.calm ? 4.5 : 2; host.burst(fall, -1.2, 0, -1.4, 2600); }
      light.exposure = 0.86 + 0.05 * power; light.tint = 0.3 + 0.35 * power; light.gain = 1.25 + 0.25 * power;
    },
    dispose() { freeSet(root, materials); },
  };
};
