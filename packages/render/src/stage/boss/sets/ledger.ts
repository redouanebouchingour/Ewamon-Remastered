/**
 * Warden Veil's ledger (core rule `ledger`): the book lies open on end behind them, higher than a door, and it writes. What either side wrote
 * last runs round the ring as a band of script, the challenger's outside, the Warden's inside. Written twice, it is struck through: a
 * stroke of red goes round the band and through whoever wrote it, and loose leaves fly up. At the turning point the pages leave the book.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshStandardNodeMaterial, PlaneGeometry, RingGeometry } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { Fn, abs, atan, attribute, cos, float, floor, fract, length, mix, mx_noise_float, oneMinus, positionGeometry, sin, smoothstep, step, transformNormalToView, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { LAYERS } from '../../../descriptors.js';
import { Parts, beam, box, lathe, trs } from '../../../zone/geo.js';
import { PH, recipe, rng } from '../../signatureKit.js';
import { ease, freeSet, lit, ownProgram, solidOf, uf, veil, veilMesh, type HallBeat, type HallFactory } from '../hallSet.js';

type V3 = Node<'vec3'>; type V2 = Node<'vec2'>; type F = Node<'float'>;
const N3 = (x: unknown): V3 => x as V3; const N = (x: unknown): F => x as F; const N2 = (x: unknown): V2 => x as V2;
const AT = [-2.9, -6.1, 0.42] as const;

const leaves = recipe('hall_leaves', [PH({ motion: 'burst', anchor: 'to', count: 40, color: '#e9e2cf', color2: '#cfc4a6', shape: 'pixel', size: 0.17, sizeEnd: 0.8, lifeMs: 1700, spreadMs: 160, speed: 3.6, gravity: 0.9, drag: 1.4, swirl: 0.8, height: 0.5, intensity: 0.85 })], 0);

/** Handwriting: rows of joined strokes, `written` 0..1 of the way along; 1 where there is ink. `q`: x along the line (letters), y the row. */
const script = (q: V2, seed: number): F => {
  const row = floor(q.y); const y = fract(q.y).sub(0.5); const wave = mx_noise_float(vec3(q.x.mul(1.9), row.mul(7.3).add(seed), 0)).mul(0.27).add(mx_noise_float(vec3(q.x.mul(5.2), row.mul(3.1), seed)).mul(0.13)); const gap = smoothstep(-0.36, -0.28, mx_noise_float(vec3(q.x.mul(0.62), row.mul(11.7), seed)));
  return N(smoothstep(0.13, 0.05, abs(y.sub(wave))).mul(gap));
};

export const ledger: HallFactory = ({ materials, host }) => {
  const root = new Group(); root.name = 'ewa:hall:ledger'; const r = rng(0x1ed6); const M = trs(AT[0], 0, AT[1], AT[2]); const p = new Parts();
  // the lectern: black iron and marble, chains to the floor, candles at either side
  box(p, 'sun_marble', 0, -0.2, 0, 4.4, 0.42, 1.7, 0, 0.05, M); box(p, 'sun_marble', 0, 0.22, 0, 3.7, 0.26, 1.3, 0, 0.05, M);
  for (const s of [-1, 1]) { beam(p, 'gilt_bronze', [s * 1.62, 0.4, -0.3], [s * 1.62, 1.0, -0.3], 0.2, 0.2, 0.04, undefined, M); lathe(p, 'gilt_bronze', [[0.001, 0], [0.34, 0], [0.3, 0.08], [0.07, 0.18], [0.06, 1.5], [0.2, 1.58], [0.001, 1.6]], { segments: 14 }, trs(s * 2.75, 0, 0.35).premultiply(M)); for (let k = 0; k < 3; k++) lathe(p, 'candle_wax', [[0.001, 0], [0.055, 0], [0.05, 0.2 + k * 0.08], [0.001, 0.2 + k * 0.08]], { segments: 8 }, trs(s * 2.75 + (k - 1) * 0.11, 1.58, 0.35).premultiply(M)); }
  // the cover's boards behind the pages
  p.paint('#3a1d24'); for (const s of [-1, 1]) box(p, 'timber', s * 1.12, 0.46, -0.24 - 0.0, 2.24, 3.5, 0.1, 0, 0.04, trs(0, 0, 0).premultiply(M)); p.paint(null); for (const s of [-1, 1]) for (const y of [0.52, 3.72]) box(p, 'gilt_bronze', s * 2.1, y, -0.2, 0.3, 0.26, 0.16, 0, 0.03, M);
  const body = solidOf(p, 'ledger:desk', materials);

  const time = uf('ewaLedTime'); const ink = uf('ewaLedInk'); const out = uf('ewaLedOut');
  // two pages, bowed at the spine; the writing goes on by itself
  const U = 24; const V = 4; const pp: number[] = []; const pu: number[] = []; const pi: number[] = [];
  for (const s of [-1, 1]) { const o = pp.length / 3; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const u = i / U; pp.push(s * u * 2.12, 0.56 + (j / V) * 3.26, 0.02 + 0.3 * Math.sin(Math.min(1, u * 1.35) * Math.PI) * (1 - u * 0.6)); pu.push(s < 0 ? 1 - u : u, j / V, s); if (i < U && j < V) { const q = o + i * (V + 1) + j; if (s > 0) pi.push(q, q + V + 1, q + 1, q + 1, q + V + 1, q + V + 2); else pi.push(q, q + 1, q + V + 1, q + 1, q + V + 2, q + V + 1); } } }
  const pg = new BufferGeometry(); pg.setAttribute('position', new BufferAttribute(new Float32Array(pp), 3)); pg.setAttribute('page', new BufferAttribute(new Float32Array(pu), 3)); pg.setIndex(pi); pg.computeVertexNormals();
  const pm = new MeshStandardNodeMaterial();
  { const q = varying(N3(attribute('page', 'vec3'))); const rows = 17; const y = oneMinus(q.y).mul(rows + 2).sub(1); const line = N(y); const at = floor(line).add(q.z.max(0).mul(rows)).div(rows * 2); const now = fract(time.mul(0.013).add(0.35));
    const done = step(at, now); const edge = step(abs(at.sub(now).add(1 / (rows * 4))), 1 / (rows * 4)); const part = mix(done, step(q.x, fract(now.mul(rows * 2))), edge);
    const ink0 = script(N2(vec2(q.x.mul(17), line)), 3).mul(step(0, line)).mul(step(line, rows)).mul(smoothstep(0.05, 0.09, q.x)).mul(smoothstep(0.95, 0.91, q.x)).mul(part); const rule = smoothstep(0.02, 0.0, abs(q.x.sub(0.78))).mul(0.4);
    const old = mx_noise_float(vec3(q.x.mul(3), q.y.mul(4), q.z)).mul(0.07).add(0.95); const gutter = smoothstep(0, 0.16, mix(oneMinus(q.x), q.x, step(0, q.z))).mul(0.4).add(0.6);
    pm.colorNode = vec4(mix(vec3(0.72, 0.65, 0.5).mul(old).mul(gutter), vec3(0.025, 0.02, 0.03), ink0).sub(vec3(0.1, 0.35, 0.35).mul(rule)).max(0), 1); pm.roughnessNode = float(0.9); pm.emissiveNode = vec3(0.72, 0.62, 0.44).mul(oneMinus(ink0)).mul(0.14); pm.name = 'ewa:hall-pages'; pm.userData = { ewaClass: 'prop' }; pm.side = DoubleSide; ownProgram(pm); }
  const pages = new Mesh(pg, pm); pages.name = 'ewa:hall:ledger:pages'; pages.applyMatrix4(M); pages.receiveShadow = true;

  // the bands on the ring: `wrote` 0..1 how far round the line has got, `struck` the stroke through it
  const wrote = [uf('ewaLedWroteA'), uf('ewaLedWroteB')] as const; const struck = [uf('ewaLedStruckA'), uf('ewaLedStruckB')] as const; const seeds = [uf('ewaLedSeedA', 1), uf('ewaLedSeedB', 5)] as const;
  const band = ([0, 1] as const).map((k) => {
    const r0 = k === 0 ? 2.82 : 1.98; const g = new RingGeometry(r0, r0 + 0.5, 96, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0.078, 0); const m = veil(`script${k}`, false, false); m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3;
    const v = varying(N3(positionGeometry));
    m.colorNode = Fn(() => {
      const rr = length(v.xz); const a = atan(v.x, v.z.negate()).div(Math.PI * 2).add(0.5); const y = rr.sub(r0).div(0.5);
      const ink1 = script(N2(vec2(a.mul(r0 * 6.2 * 5.2).add(seeds[k].mul(31)), y.mul(2.9).add(0.05))), 11 + k).mul(step(a, wrote[k])); const stroke = smoothstep(0.13, 0.07, abs(y.sub(0.5).add(mx_noise_float(vec3(a.mul(40), 0, seeds[k])).mul(0.06)))).mul(step(a, struck[k])).mul(step(0.001, struck[k])); const lines = smoothstep(0.03, 0.01, abs(y.sub(0.03))).add(smoothstep(0.03, 0.01, abs(y.sub(0.97)))).mul(0.55);
      const c = mix(vec3(0.02, 0.018, 0.03), vec3(1.25, 0.06, 0.03), stroke); return vec4(c, ink1.mul(0.92).max(stroke).max(lines).mul(ink).clamp(0, 1));
    })(); return veilMesh(`ledger:band${k}`, g, m, 7);
  });

  // the stroke in the air through whoever wrote it: a brush of red, laid across the creature toward the lens
  const slash = uf('ewaLedSlash', 9); const sm = veil('slash', false); const sg = new PlaneGeometry(1, 1, 24, 1);
  { const q = varying(uv()); sm.colorNode = Fn(() => { const w = smoothstep(0, 0.1, q.x).mul(smoothstep(1, 0.55, q.x)).mul(0.3).add(mx_noise_float(vec3(q.x.mul(9), 2, 0)).mul(0.05)).max(0.001); const body1 = smoothstep(w, w.mul(0.75), abs(q.y.sub(0.5).add(sin(q.x.mul(3)).mul(0.08)))); const dry = smoothstep(0.55, 1, q.x).mul(smoothstep(-0.1, 0.2, mx_noise_float(vec3(q.x.mul(3), q.y.mul(14), 4)))); return vec4(vec3(0.95, 0.03, 0.02), body1.mul(oneMinus(dry.mul(0.85))).mul(step(q.x, slash.mul(7))).mul(smoothstep(0.75, 0.4, slash)).clamp(0, 1)); })(); }
  const brush = veilMesh('ledger:slash', sg, sm, 14); brush.visible = false;

  // the leaves: every one on its own round; `out` is how many have left the book
  const COUNT = 74; const lp: number[] = []; const lc: number[] = []; const ls: number[] = []; const li: number[] = [];
  for (let i = 0; i < COUNT; i++) { const o = lp.length / 3; const sd = [r(), r(), r(), i / COUNT]; for (let a = 0; a <= 4; a++) for (const b of [0, 1]) { lp.push((a / 4 - 0.5) * 0.4, (b - 0.5) * 0.54, 0); lc.push(a / 4, b); ls.push(...sd); if (a < 4 && b === 0) { const q = o + a * 2; li.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } } }
  const lg = new BufferGeometry(); lg.setAttribute('position', new BufferAttribute(new Float32Array(lp), 3)); lg.setAttribute('normal', new BufferAttribute(new Float32Array(lp.length), 3)); lg.setAttribute('cuv', new BufferAttribute(new Float32Array(lc), 2)); lg.setAttribute('seed', new BufferAttribute(new Float32Array(ls), 4)); lg.setIndex(li);
  const lm = new MeshStandardNodeMaterial(); lm.side = DoubleSide;
  { const q = N3(positionGeometry); const s = attribute('seed', 'vec4') as unknown as Node<'vec4'>; const k = smoothstep(s.w, s.w.add(0.18), out.mul(1.18)); const th = s.x.mul(6.283).add(time.mul(s.y.mul(0.35).add(0.42))); const rad = s.z.mul(2.6).add(4.7); const y = fract(s.y.add(time.mul(0.045).mul(s.x.add(0.6)))).mul(4.4).add(0.3); const tumble = time.mul(s.z.add(0.8)).add(s.x.mul(20)); const ct = cos(tumble); const st = sin(tumble); const curl = q.x.mul(q.x).mul(1.7).mul(sin(tumble.mul(1.3)).mul(0.6).add(0.7));
    const l = vec3(q.x, q.y.mul(ct).sub(curl.mul(st)), q.y.mul(st).add(curl.mul(ct))); const c2 = cos(th.negate()); const s2 = sin(th.negate()); const turned = vec3(l.x.mul(c2).sub(l.z.mul(s2)), l.y, l.x.mul(s2).add(l.z.mul(c2))); const orbit = vec3(sin(th).mul(rad), y, cos(th).mul(rad)); const nest = vec3(AT[0], 2.1, AT[1]);
    lm.positionNode = mix(nest, orbit, k).add(turned.mul(smoothstep(0, 0.25, k))); const n = vec3(0, st.negate(), ct); lm.normalNode = transformNormalToView(vec3(n.x.mul(c2).sub(n.z.mul(s2)), n.y, n.x.mul(s2).add(n.z.mul(c2)))); const uv2 = varying(attribute('cuv', 'vec2') as unknown as V2); const vs = varying(s.w);
    const w = script(N2(vec2(uv2.x.mul(8).add(vs.mul(90)), uv2.y.mul(11))), 21).mul(smoothstep(0.06, 0.12, uv2.x)).mul(smoothstep(0.94, 0.88, uv2.x)); lm.colorNode = vec4(mix(vec3(0.76, 0.7, 0.56), vec3(0.03, 0.025, 0.035), w), 1); lm.roughnessNode = float(0.9); lm.emissiveNode = vec3(0.76, 0.68, 0.5).mul(oneMinus(w)).mul(0.12); lm.name = 'ewa:hall-leaves'; lm.userData = { ewaClass: 'prop' }; ownProgram(lm); }
  const sheets = new Mesh(lg, lm); sheets.name = 'ewa:hall:ledger:leaves'; sheets.frustumCulled = false; sheets.castShadow = true; sheets.layers.enable(LAYERS.dynamicShadow);


  root.add(body, pages, band[0]!, band[1]!, brush, sheets);
  const light = lit({ exposure: 0.74, day: 0.6, vignette: 0.36, r: 1, g: 0.84, b: 0.62 }); const writing = [0, 0]; let n = 0;
  const write = (side: 0 | 1): void => { writing[side] = 1; wrote[side].value = 0; struck[side].value = 0; seeds[side].value = ++n; };
  const blank = (): void => { for (const k of [0, 1] as const) { writing[k] = 0; wrote[k].value = 0; struck[k].value = 0; } };

  return {
    kind: 'ledger', root, light,
    reset() { blank(); n = 0; seeds[0].value = 1; seeds[1].value = 5; slash.value = 9; brush.visible = false; out.value = 0; },
    sync(s) { /* a line already written stands (a battle rejoined) */ for (const k of [0, 1] as const) if (s.marks[k] > 0 && writing[k] === 0) write(k); },
    beat(b: HallBeat) {
      if (b.cue === 'open') blank();
      if (b.cue === 'step' && b.side !== null) write(b.side);
      if (b.cue === 'hit' && b.side !== null) { wrote[b.side].value = 1; struck[b.side].value = 0.001; writing[b.side] = 2; const w = host.body(b.side, b.slot); slash.value = 0; brush.visible = true; const k = Math.max(1.6, w.radius * 2.9); brush.position.set(w.at.x + 0.67 * (w.radius + 0.35), w.at.y + w.height * 0.55, w.at.z + 0.74 * (w.radius + 0.35)); brush.rotation.set(0, 0.735, -0.32); brush.scale.set(k, k * 0.2, 1); host.burst(leaves, w.at.x, w.at.y, w.at.z, 500); host.shake(0.1, 220); }
    },
    frame(dt, clock, rise, power) {
      time.value = clock % 1000; const low = -4.5 * (1 - rise); body.position.y = low; pages.position.y = M.elements[13]! + low; ink.value = rise;
      for (const k of [0, 1] as const) { if (writing[k] === 1) wrote[k].value = Math.min(1, wrote[k].value + dt * 0.9); if (writing[k] === 2) struck[k].value = Math.min(1, struck[k].value + dt * 2.6); }
      slash.value += dt; if (slash.value > 0.8) brush.visible = false;
      out.value = ease(out.value, power > 0.25 ? 1 : 0.13 * rise, power > 0.25 ? 0.9 : 2, dt); sheets.visible = out.value > 0.005;
      light.exposure = 0.76 - 0.08 * power; light.tint = 0.4 + 0.15 * power; light.vignette = 0.34 + 0.06 * power; light.day = 0.6 - 0.1 * power; light.gain = 1.5;
    },
    dispose() { freeSet(root, materials); },
  };
};
