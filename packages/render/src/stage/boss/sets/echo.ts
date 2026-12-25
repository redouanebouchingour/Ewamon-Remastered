/**
 * Warden Kirei's hearing (core rule `echo`): twelve Attestors stand in a half circle behind the ring, black glass in gilt, all of them listening.
 * A hit goes out over the floor as a ring in the colour of its type, and each of the twelve takes that colour as the ring reaches it: that is
 * what the room will ring to next. Said twice, all twelve answer at once and the ring comes back in. At the turning point the thirteenth
 * opens behind her: an eye as wide as the wall, and it reads you.
 */
import { BufferAttribute, BufferGeometry, Group, PlaneGeometry, RingGeometry, Vector3 } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { Fn, abs, atan, attribute, exp, float, floor, fract, length, max, mix, mx_noise_float, oneMinus, positionGeometry, sin, smoothstep, step, uv, varying, vec2, vec3, vec4, pow2 } from 'three/tsl';
import { Color } from 'three/webgpu';
import { hexToLinearInto } from '../../../sprites/typeColors.js';
import { Parts, box, lathe, trs } from '../../../zone/geo.js';
import { ease, freeSet, lit, solidOf, uf, uv3, veil, veilMesh, type HallBeat, type HallFactory, type HallNow } from '../hallSet.js';

type V3 = Node<'vec3'>; type F = Node<'float'>;
const N3 = (x: unknown): V3 => x as V3; const N = (x: unknown): F => x as F;
const COUNT = 12; const _c = new Color();

/** The glasses' colour while no type has rung. */
const NONE = [0.5, 0.45, 0.8] as const;

export const echo: HallFactory = ({ materials, host }) => {
  const root = new Group(); root.name = 'ewa:hall:echo'; const p = new Parts(); const spots: { x: number; z: number; a: number; h: number }[] = [];
  for (let i = 0; i < COUNT; i++) {
    const a = ((-38 + i * 14.2) * Math.PI) / 180; const d = 6.25 + (i % 2) * 0.35; const x = Math.max(-7.35, -Math.sin(a) * d); const z = Math.max(-6.95, -Math.cos(a) * d); const h = 2.15 + 0.75 * Math.sin((i / (COUNT - 1)) * Math.PI) + (i % 2) * 0.18; const face = Math.atan2(-x, -z); const m = trs(x, 0, z, face); spots.push({ x, z, a: face, h });
    box(p, 'sun_marble', 0, -0.2, 0, 1.08, 0.4, 0.66, 0, 0.05, m); box(p, 'eclipse_stone', 0, 0.2, 0, 0.72, h, 0.17, 0, 0.03, m);
    for (const s of [-1, 1]) box(p, 'gilt_bronze', s * 0.41, 0.16, 0, 0.1, h + 0.1, 0.26, 0, 0.02, m); box(p, 'gilt_bronze', 0, h + 0.18, 0, 0.94, 0.13, 0.3, 0, 0.03, m); lathe(p, 'gilt_bronze', [[0.001, 0], [0.13, 0.03], [0.05, 0.12], [0.09, 0.2], [0.001, 0.36]], { segments: 10 }, trs(0, h + 0.3, 0).premultiply(m));
  }
  const body = solidOf(p, 'echo:attestors', materials);

  const time = uf('ewaEchoTime'); const color = uv3('ewaEchoCol', ...NONE); const before = uv3('ewaEchoWas', ...NONE); const at = uv3('ewaEchoAt'); const wave = uf('ewaEchoWave', 99); const loud = uf('ewaEchoLoud'); const open = uf('ewaEchoOpen');
  // the voice in each glass: a trace that runs up and down it, flat when it is quiet
  const vp: number[] = []; const vc: number[] = []; const vi: number[] = [];
  spots.forEach((s, i) => { const o = vp.length / 3; const n = new Vector3(Math.sin(s.a), 0, Math.cos(s.a)); const t = new Vector3(n.z, 0, -n.x); for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]] as const) { vp.push(s.x + t.x * x * 0.33 + n.x * 0.1, 0.27 + y * (s.h - 0.14), s.z + t.z * x * 0.33 + n.z * 0.1); vc.push(x, y, i); } vi.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); });
  const vg = new BufferGeometry(); vg.setAttribute('position', new BufferAttribute(new Float32Array(vp), 3)); vg.setAttribute('corner', new BufferAttribute(new Float32Array(vc), 3)); vg.setIndex(vi); const vm = veil('voices', true);
  { const w = varying(N3(positionGeometry)); const c = varying(N3(attribute('corner', 'vec3'))); vm.colorNode = Fn(() => {
      const d = length(w.xz.sub(vec2(at.x, at.z))); const got = smoothstep(0.7, -0.2, d.sub(wave)); const hit = exp(pow2(d.sub(wave).mul(1.1)).negate()); const amp = hit.mul(0.75).add(loud.mul(0.6)).add(0.1);
      const y = c.y; const trace = mx_noise_float(vec3(y.mul(15), floor(time.mul(14)).mul(0.37), c.z.mul(5))).add(sin(y.mul(60).add(time.mul(21))).mul(0.4)).mul(amp); const line = exp(pow2(c.x.sub(trace.mul(sin(y.mul(Math.PI)))).mul(17)).negate()); const wash = oneMinus(abs(c.x)).mul(0.1).add(hit.mul(0.3)).add(loud.mul(0.18)).add(smoothstep(0.86, 1, abs(c.x)).mul(0.35)); const bars = smoothstep(0.3, 0.0, abs(fract(y.mul(12)).sub(0.5))).mul(0.06);
      return vec4(mix(N3(before), N3(color), got).mul(0.8).add(line.mul(0.6)), line.add(wash).add(bars).mul(smoothstep(0, 0.04, y)).mul(smoothstep(1, 0.96, y)).clamp(0, 1)); })(); }
  const voices = veilMesh('echo:voices', vg, vm, 9);

  // the ring that goes out over the floor (and comes back when it is said twice), over the ring and the hall alike
  const wg = new RingGeometry(0.05, 9.4, 96, 1); wg.rotateX(-Math.PI / 2); wg.translate(0, 0.19, 0); const wm = veil('echo-wave', true, false); const back = uf('ewaEchoBack', 99);
  { const v = varying(N3(positionGeometry)); wm.colorNode = Fn(() => { const d = length(v.xz.sub(vec2(at.x, at.z))); const crest = (r0: unknown, w: number): F => { const s = d.sub(r0 as F); return N(exp(pow2(s.mul(w)).negate()).add(smoothstep(1.3, 0, s.negate()).mul(step(s, 0)).mul(0.24))); }; const s = max(max(crest(wave, 4.5), crest(wave.sub(1.1), 6).mul(0.55)), crest(back, 4.5).mul(1.1)); return vec4(N3(color).mul(1.4), s.mul(smoothstep(9.2, 6, d)).mul(smoothstep(0.1, 0.5, d)).mul(0.8).clamp(0, 1)); })(); }
  const ripple = veilMesh('echo:wave', wg, wm, 8);

  // the eye
  const eg = new PlaneGeometry(8.2, 5); const em = veil('echo-eye', false); { const q = varying(uv()); em.colorNode = Fn(() => {
      const v = q.sub(0.5).mul(2); const x = v.x; const y = v.y.mul(0.61); const lid = oneMinus(x.mul(x)).mul(0.52).mul(open).max(0.0001); const inside = smoothstep(0, 0.03, lid.sub(abs(y))); const d = length(vec2(x, y)); const a = atan(y, x);
      const iris = smoothstep(0.43, 0.41, d); const pupil = smoothstep(mix(float(0.09), float(0.17), sin(time.mul(0.7)).mul(0.5).add(0.5)), 0.05, d); const fibre = mx_noise_float(vec3(a.mul(9), d.mul(3).sub(time.mul(0.22)), 1)).mul(0.5).add(0.5); const ring = smoothstep(0.016, 0, abs(d.sub(0.415))).add(smoothstep(0.01, 0, abs(d.sub(0.3))).mul(0.6)); const tick = smoothstep(0.09, 0.02, abs(fract(a.div(Math.PI * 2).mul(12)).sub(0.5))).mul(step(0.34, d)).mul(step(d, 0.4));
      const cell = vec2(x.mul(22), y.mul(22)); const id = floor(cell); const rnd = fract(sin(id.x.mul(127.1).add(id.y.mul(311.7))).mul(43758.5)); const star = smoothstep(0.2, 0, length(fract(cell).sub(0.5))).mul(step(0.86, rnd)).mul(sin(time.mul(2).add(rnd.mul(50))).mul(0.4).add(0.6));
      const white = vec3(0.012, 0.01, 0.035).add(vec3(1.4, 1.3, 1.9).mul(star)); const col = mix(white, N3(color).mul(fibre.mul(1.1).add(0.25)).mul(smoothstep(0.05, 0.4, d).mul(0.8).add(0.35)), iris); const rim = smoothstep(0.05, 0, abs(lid.sub(abs(y)))).mul(inside.mul(0.4).add(0.6)); const gold = vec3(2.1, 1.35, 0.5);
      return vec4(mix(col, vec3(0.002, 0.002, 0.006), pupil).add(gold.mul(ring.add(tick.mul(0.8)))).add(gold.mul(rim)), max(inside.mul(0.97), rim.mul(0.8)).mul(smoothstep(0.02, 0.2, open))); })(); }
  const eye = veilMesh('echo:eye', eg, em, 3); eye.position.set(-2.7, 2.75, -6.95); eye.rotation.y = 0.42;

  root.add(body, voices, ripple, eye);
  const light = lit({ exposure: 0.7, day: 0.5, vignette: 0.38, r: 0.8, g: 0.74, b: 1 });
  const paint = (hex: string | null | undefined): void => { if (hex == null) return; hexToLinearInto(hex, _c); const l = Math.max(_c.r, _c.g, _c.b, 0.05); before.value.copy(color.value); color.value.set(_c.r, _c.g, _c.b).multiplyScalar(1.15 / l); };
  const quiet = (): void => { color.value.set(...NONE); before.value.set(...NONE); wave.value = 99; back.value = 99; };
  const go = (b: HallBeat): void => { if (b.touched !== null) { const w = host.body(b.touched === 0 ? 1 : 0, b.slot); at.value.copy(w.at); } wave.value = 0; };

  return {
    kind: 'echo', root, light,
    reset() { quiet(); at.value.set(0, 0, 0); loud.value = 0; open.value = 0; },
    sync(n: HallNow) { if (n.color != null && wave.value > 20) { paint(n.color); before.value.copy(color.value); } },
    beat(b: HallBeat) {
      if (b.cue === 'open') quiet();
      if (b.cue === 'step') { paint(b.color); go(b); }
      if (b.cue === 'hit') { paint(b.color); go(b); loud.value = 1; back.value = 8.6; host.shake(0.12, 300); host.cheer(0.5); }
    },
    frame(dt, clock, rise, power) {
      time.value = clock % 1000; const low = -4 * (1 - rise); body.position.y = voices.position.y = low; voices.visible = rise > 0.05;
      wave.value = Math.min(99, wave.value + dt * 11); back.value = back.value > 90 ? 99 : back.value <= 0 ? 99 : back.value - dt * 14; ripple.visible = wave.value < 10 || back.value < 10;
      loud.value = ease(loud.value, 0.16 * power, 2, dt); open.value = ease(open.value, power > 0.25 ? rise : 0, 1.7, dt); eye.visible = open.value > 0.02;
      const c = color.value; light.r = 0.45 + 0.5 * c.x; light.g = 0.45 + 0.5 * c.y; light.b = 0.45 + 0.5 * c.z; light.tint = 0.34 + 0.35 * loud.value; light.day = 0.5 - 0.1 * power; light.gain = 1.7 + 0.5 * loud.value; light.exposure = 0.72 - 0.08 * power;
    },
    dispose() { freeSet(root, materials); },
  };
};
