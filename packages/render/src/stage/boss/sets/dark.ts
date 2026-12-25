/**
 * Nyx's field (core rule `dark`): the ring stands in a circle of candles among leaning stones. When the two turns of light are over they
 * go out one after the other, the mist comes up off the graves, and what is left to see by are the wisps, and the eyes on the benches. A
 * hit that makes light starts at whoever struck it and runs from candle to candle. At the turning point the last voice in the field
 * stands up behind Nyx: a shroud half as high again as the wall, with somebody looking out of it.
 */
import { BufferAttribute, BufferGeometry, Group, PlaneGeometry, Vector3 } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { DoubleSide } from 'three/webgpu';
import { Fn, abs, attribute, cos, cross, exp, float, fract, length, max, min, mix, mx_noise_float, normalize, oneMinus, positionGeometry, pow, sin, smoothstep, step, varying, vec2, vec3, vec4, pow2 } from 'three/tsl';
import { Parts, beam, box, lathe, trs, trsEuler } from '../../../zone/geo.js';
import { PH, recipe, rng } from '../../signatureKit.js';
import { ease, freeSet, lit, solidOf, uf, uv3, veil, veilMesh, type HallBeat, type HallFactory, type HallNow } from '../hallSet.js';

type V3 = Node<'vec3'>; type F = Node<'float'>;
const N3 = (x: unknown): V3 => x as V3; const N = (x: unknown): F => x as F;

const snuff = recipe('hall_snuff', [PH({ motion: 'rise', anchor: 'to', count: 60, color: '#8f8aa3', color2: '#5b566b', size: 0.2, sizeEnd: 2.4, lifeMs: 1700, spreadMs: 500, radius: 4.6, height: 0.9, speed: 0.5, gravity: -0.35, intensity: 0.4 })], 0);
const kindle = recipe('hall_kindle', [PH({ motion: 'burst', anchor: 'to', count: 90, color: '#ffd98a', color2: '#ff9a3d', shape: 'star', size: 0.1, sizeEnd: 0.2, lifeMs: 900, spreadMs: 90, speed: 5, gravity: -0.4, height: 0.4, intensity: 2.6 })], 0.8);

export const dark: HallFactory = ({ materials, host }) => {
  const root = new Group(); root.name = 'ewa:hall:dark';
  const r = rng(0x9b0e); const p = new Parts(); const wicks: Vector3[] = [];
  const candle = (x: number, y: number, z: number, h: number, w: number): void => { lathe(p, 'candle_wax', [[0.001, 0], [w * 1.15, 0], [w, 0.03], [w * 0.94, h * 0.9], [w * 0.8, h], [0.001, h - 0.012]], { segments: 9 }, trs(x, y, z, r() * 6)); box(p, 'anvil_black', x, y + h - 0.01, z, 0.012, 0.035, 0.012, 0, 0.002); wicks.push(new Vector3(x, y + h + 0.03, z)); };
  // stands of wrought iron round the ring, three lights each, but for the lens' side
  for (let i = 0; i < 9; i++) {
    const a = ((-46 + i * 25 + (r() - 0.5) * 7) * Math.PI) / 180; const d = 5.05 + r() * 0.35; const x = -Math.sin(a) * d; const z = -Math.cos(a) * d; const h = 0.95 + r() * 0.65;
    lathe(p, 'wrought_iron', [[0.001, 0], [0.25, 0], [0.22, 0.05], [0.05, 0.12], [0.03, 0.3], [0.045, h * 0.5], [0.028, h * 0.56], [0.03, h], [0.07, h + 0.03], [0.001, h + 0.05]], { segments: 10 }, trs(x, 0, z));
    beam(p, 'wrought_iron', [x - Math.cos(a) * 0.3, h - 0.12, z + Math.sin(a) * 0.3], [x + Math.cos(a) * 0.3, h - 0.12, z - Math.sin(a) * 0.3], 0.03, 0.03, 0.006);
    candle(x, h + 0.04, z, 0.2 + r() * 0.12, 0.045); for (const s of [-1, 1]) { lathe(p, 'wrought_iron', [[0.001, 0], [0.07, 0.02], [0.06, 0.04], [0.001, 0.04]], { segments: 9 }, trs(x + s * Math.cos(a) * 0.3, h - 0.1, z - s * Math.sin(a) * 0.3)); candle(x + s * Math.cos(a) * 0.3, h - 0.07, z - s * Math.sin(a) * 0.3, 0.13 + r() * 0.13, 0.04); }
  }
  // stubs of wax on the curb's back
  for (let i = 0; i < 15; i++) { const a = ((-58 + i * 14.5 + r() * 5) * Math.PI) / 180; const d = 4.05 + r() * 0.2; candle(-Math.sin(a) * d, 0.02, -Math.cos(a) * d, 0.07 + r() * 0.13, 0.05 + r() * 0.02); }
  // leaning stones, a broken arch over the way out
  for (let i = 0; i < 11; i++) {
    const a = ((-20 + i * 11.4 + r() * 5) * Math.PI) / 180; const d = 6.3 + r() * 0.8; const x = Math.max(-7.3, -Math.sin(a) * d); const z = Math.max(-6.9, -Math.cos(a) * d); const h = 0.8 + r() * 0.75; const w = 0.5 + r() * 0.24; const m = trsEuler(x, -0.12, z, (r() - 0.5) * 0.24, a + (r() - 0.5) * 0.5, (r() - 0.5) * 0.3);
    p.paint(['#6e6a76', '#5f5c69', '#7b7680'][i % 3]!); box(p, 'lichen_stone', 0, 0, 0, w, h, 0.17, 0, 0.03, m); if (i % 2) lathe(p, 'lichen_stone', [[0.001, -0.085], [w / 2, -0.085], [w / 2, 0.085], [0.001, 0.085]], { segments: 18, smooth: false }, trsEuler(0, h, 0, Math.PI / 2, 0, 0).premultiply(m)); else { box(p, 'lichen_stone', 0, h - 0.02, 0, 0.13, 0.42, 0.12, 0, 0.02, m); box(p, 'lichen_stone', 0, h + 0.18, 0, 0.36, 0.11, 0.11, 0, 0.02, m); } p.paint(null);
  }
  const body = solidOf(p, 'dark:field', materials);

  const time = uf('ewaDarkTime'); const origin = uv3('ewaDarkFrom'); const wave = uf('ewaDarkWave', 99); const lights = uf('ewaDarkLit', 1); const gloom = uf('ewaDarkGloom'); const shroud = uf('ewaDarkShroud');
  // the flames: a card a wick, turned to the lens; `wave` is how far the light has run (out, or back out of the hall)
  const fp: number[] = []; const fc: number[] = []; const fi: number[] = [];
  wicks.forEach((w, i) => { const o = fp.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]] as const) { fp.push(w.x, w.y, w.z); fc.push(x, y, i * 0.37 + r()); } fi.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); });
  const fg = new BufferGeometry(); fg.setAttribute('position', new BufferAttribute(new Float32Array(fp), 3)); fg.setAttribute('corner', new BufferAttribute(new Float32Array(fc), 3)); fg.setIndex(fi);
  const fm = veil('candles', true);
  { const w = N3(positionGeometry); const c = N3(attribute('corner', 'vec3')); const far = length(w.xz.sub(vec2(origin.x, origin.z)));
    const reached = smoothstep(wave, wave.sub(1.1), far.add(sin(c.z.mul(57)).mul(0.35))); const on = mix(oneMinus(reached), reached, lights);
    // (in the hall's own frame: the lens' bearing is near enough for a flame)
    const side = normalize(cross(vec3(0, 1, 0), normalize(vec3(0.67, 0, 0.74)))); const lean = mx_noise_float(vec3(c.z.mul(9), time.mul(1.7), 0)).mul(0.05);
    fm.positionNode = w.add(side.mul(c.x.mul(0.105).add(lean.mul(c.y)))).add(vec3(0, 1, 0).mul(c.y.mul(0.3).sub(0.055))).add(vec3(0, -40, 0).mul(step(on, 0.02)));
    const vc = varying(c); const vo = varying(on);
    fm.colorNode = Fn(() => { const y = vc.y; const x = vc.x; const f = mx_noise_float(vec3(vc.z.mul(13), time.mul(6), 0)).mul(0.1).add(0.95); const w2 = sin(min(y.mul(1.18), 1).mul(Math.PI)).mul(0.36).mul(oneMinus(y.mul(0.45))).add(0.02); const flame = smoothstep(w2, w2.mul(0.35), abs(x)).mul(smoothstep(0.03, 0.12, y)).mul(smoothstep(0.98, 0.7, y)); const halo = exp(x.mul(x).mul(5).add(pow2(y.sub(0.42).mul(2.4))).negate()).mul(0.16); return vec4(mix(vec3(3, 1.05, 0.2), vec3(4, 3, 1.5), flame), flame.add(halo).mul(vo).mul(f).clamp(0, 1)); })(); }
  const flames = veilMesh('dark:flames', fg, fm, 12);

  // the mist over the floor
  const mg = new PlaneGeometry(18.5, 14.2, 1, 1); mg.rotateX(-Math.PI / 2); const mm = veil('mist', false, false); mm.polygonOffset = true; mm.polygonOffsetFactor = -4;
  { const v = varying(N3(positionGeometry)); mm.colorNode = Fn(() => { const q = vec3(v.x.mul(0.42).add(time.mul(0.12)), time.mul(0.09), v.z.mul(0.42)); const n = mx_noise_float(q).mul(0.6).add(mx_noise_float(q.mul(2.6).add(vec3(0, time.mul(0.1), 0))).mul(0.4)).mul(0.5).add(0.5); const ring = smoothstep(1.0, 4.4, length(v.xz)).mul(0.75).add(0.25); return vec4(mix(vec3(0.09, 0.075, 0.15), vec3(0.34, 0.32, 0.5), n), smoothstep(0.3, 0.8, n).mul(ring).mul(gloom).mul(0.62)); })(); }
  const mist = [0.1, 0.34, 0.62].map((y, i) => { const m = veilMesh(`dark:mist${i}`, i === 0 ? mg : mg.clone(), mm, 7 + i); m.position.y = y; m.rotation.y = i * 0.7; return m; });

  // wisps that drift round, and pairs of eyes on the benches
  const wp: number[] = []; const wc: number[] = []; const ws: number[] = []; const wi: number[] = [];
  const card = (x: number, y: number, z: number, kind: number, seed: number): void => { const o = wp.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { wp.push(x, y, z); wc.push(a, b, kind); ws.push(seed); } wi.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); };
  for (let i = 0; i < 13; i++) { const a = r() * Math.PI * 2; const d = 4.6 + r() * 2.1; card(Math.sin(a) * d, 0.8 + r() * 1.5, Math.cos(a) * d, 0, r() * 9); }
  for (let i = 0; i < 22; i++) { const s = r() < 0.78 ? -1 : 1; const row = Math.floor(r() * 3); card(s * (8.55 + row * 0.55), 1.12 + row * 0.42, -1.9 + r() * 3.8, 1, r() * 9); }
  const wg = new BufferGeometry(); wg.setAttribute('position', new BufferAttribute(new Float32Array(wp), 3)); wg.setAttribute('corner', new BufferAttribute(new Float32Array(wc), 3)); wg.setAttribute('seed', new BufferAttribute(new Float32Array(ws), 1)); wg.setIndex(wi);
  const wm = veil('wisps', true);
  { const w = N3(positionGeometry); const c = N3(attribute('corner', 'vec3')); const s = N(attribute('seed', 'float')); const eye = c.z; const t = time.mul(0.33).add(s);
    const drift = vec3(sin(t.mul(1.3)).mul(0.8), sin(t.mul(2.1).add(s)).mul(0.32), cos(t).mul(0.8)).mul(oneMinus(eye)); const side = normalize(vec3(0.74, 0, -0.67)); const size = mix(float(0.36), float(0.13), eye);
    wm.positionNode = w.add(drift).add(side.mul(c.x.mul(size))).add(vec3(0, 1, 0).mul(c.y.mul(size)));
    const vc = varying(c); const vs = varying(s);
    wm.colorNode = Fn(() => {
      const d = length(vc.xy); const breath = sin(time.mul(1.9).add(vs.mul(5))).mul(0.25).add(0.75); const tail = exp(pow2(vc.x.mul(3.2)).add(pow2(vc.y.add(0.1).mul(1.5))).negate()).mul(0.4);
      const wisp = exp(d.mul(d).mul(-19)).add(tail).add(smoothstep(1, 0.1, d).mul(0.13)).mul(breath);
      const lid = smoothstep(0.02, 0.1, abs(fract(time.mul(0.21).add(vs)).sub(0.5))); const e = vec2(abs(vc.x).sub(0.42).mul(3.4), vc.y.mul(5).add(abs(vc.x).sub(0.42).mul(1.2))); const eyes = smoothstep(0.62, 0.3, length(vec2(e.x, e.y.div(lid.add(0.05))))).mul(lid);
      return vec4(mix(vec3(0.75, 0.85, 2.6), vec3(1.9, 1.25, 0.35), vc.z), mix(wisp, eyes, vc.z).mul(gloom).clamp(0, 1)); })(); }
  const wisps = veilMesh('dark:wisps', wg, wm, 13);

  // the shroud: cloth hung on nothing, 3.5 m high, the face a hollow with two lights in it
  const U = 60; const V = 40; const sp: number[] = []; const si: number[] = [];
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { sp.push((i / U) * 2 - 1, j / V, 0); if (i < U && j < V) { const o = i * (V + 1) + j; si.push(o, o + V + 1, o + 1, o + 1, o + V + 1, o + V + 2); } }
  const sg = new BufferGeometry(); sg.setAttribute('position', new BufferAttribute(new Float32Array(sp), 3)); sg.setIndex(si);
  const sm = veil('shroud', false); sm.side = DoubleSide;
  { const q = N3(positionGeometry); const u = q.x; const v = q.y;
    // rags, a narrow waist, shoulders at two thirds, a hood over them; the sleeves held out to either side, hanging
    const hood = smoothstep(0.69, 0.76, v); const crown = pow(max(oneMinus(pow2(v.sub(0.87).div(0.13))), 0), 0.5); const robe = mix(float(1.2), float(0.72), smoothstep(0, 0.42, v)).add(exp(pow2(v.sub(0.64).mul(9)).negate()).mul(0.3)); const wide = mix(robe, mix(float(0.4), crown.mul(0.42), step(0.87, v)), hood);
    const arm = smoothstep(0.62, 1, abs(u)).mul(smoothstep(0.4, 0.62, v)).mul(oneMinus(hood)); const fold = sin(u.mul(15).add(sin(v.mul(5).add(time.mul(0.8))).mul(1.2))).mul(0.075).mul(oneMinus(v.mul(0.7)));
    const flow = mx_noise_float(vec3(u.mul(1.6), v.mul(1.7).sub(time.mul(0.28)), time.mul(0.18)));
    const x = u.mul(wide).add(arm.mul(u.sign()).mul(0.95)).add(flow.mul(0.1).mul(oneMinus(hood))); const y = v.mul(3.35).sub(arm.mul(sin(time.mul(0.9).add(u)).mul(0.1).add(0.22))).mul(shroud.mul(0.35).add(0.65)).add(0.2);
    const z = oneMinus(u.mul(u)).mul(wide).mul(0.62).add(fold).add(flow.mul(0.14).mul(oneMinus(hood)));
    sm.positionNode = vec3(x, y, z); const vu = varying(u); const vv = varying(v); const vf = varying(fold.mul(1.5).add(flow.mul(0.1))); const va = varying(arm);
    sm.colorNode = Fn(() => {
      const rag = smoothstep(0.02, 0.2, vv.sub(mx_noise_float(vec3(vu.mul(8), 3, time.mul(0.12))).mul(0.1).add(0.04))); const edge = smoothstep(1, 0.9, abs(vu));
      const face = smoothstep(0.62, 0.48, length(vec2(vu, vv.sub(0.855).mul(7.5)))); const cloth = mix(vec3(0.035, 0.03, 0.075), vec3(0.34, 0.36, 0.62), smoothstep(-0.13, 0.17, vf)).mul(mix(float(0.5), float(1.2), vv));
      const eye = exp(pow2(abs(vu).sub(0.24).mul(9)).add(pow2(vv.sub(0.862).mul(62))).negate()); const rim = smoothstep(0.72, 1, abs(vu)).mul(0.8);
      const c = mix(cloth.add(vec3(0.3, 0.34, 0.85).mul(rim)), vec3(0.002, 0.002, 0.006), face).add(vec3(3, 3.2, 5).mul(eye));
      return vec4(c, max(mix(float(0.84), float(0.98), face), eye).mul(rag).mul(edge).mul(oneMinus(va.mul(0.3))).mul(smoothstep(0.02, 0.5, shroud)));
    })(); }
  const ghost = veilMesh('dark:shroud', sg, sm, 4); ghost.position.set(-2.9, 0, -6.2); ghost.rotation.y = 0.5;


  root.add(body, flames, ...mist, wisps, ghost);
  const light = lit({ exposure: 0.7, day: 0.62, vignette: 0.36, r: 1, g: 0.72, b: 0.42 });
  let isDark = false; let night = 0;
  const go = (on: boolean, x: number, z: number): void => { origin.value.set(x, 0, z); wave.value = -0.5; lights.value = on ? 1 : 0; isDark = !on; };

  return {
    kind: 'dark', root, light,
    reset() { origin.value.set(0, 0, 0); wave.value = 99; lights.value = 1; gloom.value = 0; shroud.value = 0; isDark = false; night = 0; },
    sync(n: HallNow) { if (n.hot !== isDark) { go(!n.hot, 0, 0); wave.value = 99; } },
    beat(b: HallBeat) {
      if (b.cue === 'open') { go(true, -3, -6); }
      if (b.cue === 'on') { go(false, 2.5, 4); host.burst(snuff, 0, 0, 0, 900); host.cheer(0.2); }
      if (b.cue === 'off') { const w = b.touched === null ? null : host.body(b.touched, b.slot); go(true, w?.at.x ?? -3, w?.at.z ?? -6); if (w !== null) { host.burst(kindle, w.at.x, w.at.y + w.height * 0.5, w.at.z, 500); host.cheer(0.6); } }
    },
    frame(dt, clock, rise, power) {
      time.value = clock % 1000; body.position.y = -2.4 * (1 - rise); flames.visible = rise > 0.9 && !(isDark && wave.value > 14); if (rise > 0.9) wave.value = Math.min(99, wave.value + dt * (isDark ? 9 : 15));
      night = ease(night, isDark ? 1 : 0, isDark ? 2.2 : 5, dt); gloom.value = Math.max(night, 0.3 * power) * rise; for (const m of mist) m.visible = gloom.value > 0.01; wisps.visible = gloom.value > 0.01;
      shroud.value = ease(shroud.value, power > 0.25 ? rise : 0, 1.4, dt); ghost.visible = shroud.value > 0.02; ghost.position.y = -0.5 + 0.5 * shroud.value + 0.09 * Math.sin(clock * 0.8);
      const breath = host.calm ? 0 : 0.012 * Math.sin(clock * 9.3) * (1 - night);
      light.exposure = 0.72 - 0.34 * night - 0.06 * power + breath; light.vignette = 0.34 + 0.2 * night; light.tint = 0.62; light.r = 1 - 0.55 * night; light.g = 0.72 - 0.17 * night; light.b = 0.42 + 0.58 * night; light.day = 0.62 - 0.4 * night; light.gain = 1.5 + 0.9 * night;
    },
    dispose() { freeSet(root, materials); },
  };
};
