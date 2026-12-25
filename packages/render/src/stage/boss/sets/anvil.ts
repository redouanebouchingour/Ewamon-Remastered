/**
 * Rell's plate room (core rule `anvil`): an anvil the size of a cart behind him, and over it the drop hammer of the old mill. Every blow
 * somebody stands through brings the hammer down: a plate ring closes round the feet of whoever took it, white hot, and cools to steel;
 * two is all the plate there is. At the turning point the hammer does not stop: it keeps time, and the shutters come up behind it.
 */
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { attribute, cos, float, mix, mx_noise_float, positionGeometry, sin, smoothstep, varying, vec3, vec4, pow2 } from 'three/tsl';
import { LAYERS } from '../../../descriptors.js';
import { Parts, beam, box, chamferBox, lathe, trs, trsEuler } from '../../../zone/geo.js';
import { PH, recipe } from '../../signatureKit.js';
import { ease, freeSet, lit, ownProgram, solidOf, uf, veil, veilMesh, type HallBeat, type HallFactory } from '../hallSet.js';
import { PlaneGeometry } from 'three/webgpu';
import { Fn, exp, length, uv } from 'three/tsl';

type V3 = Node<'vec3'>;
const N3 = (x: unknown): V3 => x as V3;
const AT = [-2.9, -6.0, 0.42] as const; const FACE_Y = 1.32; const UP_Y = 4.25;

const sparks = recipe('hall_sparks', [PH({ motion: 'burst', anchor: 'to', count: 190, color: '#ffe2a0', color2: '#ff8a2e', shape: 'streak', size: 0.09, sizeEnd: 0.1, lifeMs: 850, spreadMs: 40, speed: 7.5, gravity: 7, drag: 0.7, height: 0, intensity: 3.2 })], 0.8);
const ring = recipe('hall_clang', [PH({ motion: 'burst', anchor: 'to', count: 70, color: '#ffe2a0', color2: '#ff8a2e', shape: 'pixel', size: 0.06, sizeEnd: 0.2, lifeMs: 700, spreadMs: 60, speed: 3.4, gravity: 6, height: 0.05, intensity: 2.8 })], 0.4);

/** The plate round one battler: two rings of eight plates, unit radius; `heat` and `set` per ring. */
function plates(seed: number): { mesh: Mesh; set: [{ value: number }, { value: number }]; heat: [{ value: number }, { value: number }] } {
  const pos: number[] = []; const nor: number[] = []; const dat: number[] = []; const idx: number[] = [];
  for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) {
    const a = ((i + k * 0.5) / 8) * Math.PI * 2; const w = k === 0 ? 0.74 : 0.7; const h = k === 0 ? 0.2 : 0.27; const g = chamferBox(w, h, 0.07, 0.025).clone(); g.applyMatrix4(trsEuler(0, 0, 0, k === 0 ? 0.85 : 0.5, 0, 0));
    const lip = chamferBox(w * 0.96, 0.07, 0.11, 0.02).clone(); lip.applyMatrix4(trs(0, 0.015, 0)); g.applyMatrix4(trs(Math.sin(a) * (k === 0 ? 1.12 : 0.98), 0, Math.cos(a) * (k === 0 ? 1.12 : 0.98), a)); lip.applyMatrix4(trs(Math.sin(a) * (k === 0 ? 1.12 : 0.98), 0, Math.cos(a) * (k === 0 ? 1.12 : 0.98), a));
    for (const x of [g, lip]) { const P = x.getAttribute('position'); const Q = x.getAttribute('normal'); const ix = x.getIndex(); const o = pos.length / 3; for (let v = 0; v < P.count; v++) { pos.push(P.getX(v), P.getY(v), P.getZ(v)); nor.push(Q.getX(v), Q.getY(v), Q.getZ(v)); dat.push(k, i / 8, a); } for (let v = 0; v < (ix?.count ?? P.count); v++) idx.push(o + (ix ? ix.getX(v) : v)); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('dat', new BufferAttribute(new Float32Array(dat), 3)); g.setIndex(idx);
  const set = [uf(`ewaPlateSetA${seed}`), uf(`ewaPlateSetB${seed}`)] as [ReturnType<typeof uf>, ReturnType<typeof uf>]; const heat = [uf(`ewaPlateHotA${seed}`), uf(`ewaPlateHotB${seed}`)] as [ReturnType<typeof uf>, ReturnType<typeof uf>];
  const m = new MeshStandardNodeMaterial(); const d = N3(attribute('dat', 'vec3')); const s = mix(set[0], set[1], d.x); const ht = mix(heat[0], heat[1], d.x); const p = N3(positionGeometry);
  // a plate comes up out of the floor from outside and slams in, one after the other
  const k = smoothstep(d.y.mul(0.45), d.y.mul(0.45).add(0.55), s); const away = float(1).sub(k);
  m.positionNode = p.add(vec3(sin(d.z), 0, cos(d.z)).mul(away.mul(1.3))).add(vec3(0, away.mul(-0.75).add(d.x.mul(0.13)).add(0.04), 0));
  const v = varying(p); const n = mx_noise_float(v.mul(vec3(14, 40, 14))).mul(0.5).add(0.5);
  m.colorNode = vec4(mix(vec3(0.045, 0.05, 0.058), vec3(0.12, 0.13, 0.15), n), 1); m.metalnessNode = float(0.55); m.roughnessNode = mix(float(0.3), float(0.5), n);
  m.emissiveNode = mix(vec3(0.9, 0.09, 0.004), vec3(3.2, 1.15, 0.16), smoothstep(0.35, 1, ht)).mul(ht.mul(ht));
  m.name = 'ewa:hall-plate'; m.userData = { ewaClass: 'prop' }; ownProgram(m);
  const mesh = new Mesh(g, m); mesh.name = 'ewa:hall:anvil:plates'; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.layers.enable(LAYERS.dynamicShadow);
  return { mesh, set, heat };
}

export const anvil: HallFactory = ({ materials, host }) => {
  const root = new Group(); root.name = 'ewa:hall:anvil';
  const p = new Parts(); const M = trs(AT[0], 0, AT[1], AT[2]);
  // the anvil on its block
  box(p, 'charred_timber', 0, -0.2, 0, 1.9, 0.72, 1.4, 0, 0.06, M); for (const y of [0.06, 0.36]) box(p, 'rivet_iron', 0, y, 0, 1.98, 0.09, 1.48, 0, 0.02, M);
  box(p, 'anvil_black', 0, 0.52, 0, 1.5, 0.2, 0.86, 0, 0.05, M); box(p, 'anvil_black', 0, 0.7, 0, 0.86, 0.3, 0.52, 0, 0.09, M); box(p, 'anvil_black', 0.06, 0.96, 0, 2.0, 0.36, 0.72, 0, 0.04, M);
  { const horn = new Parts(); lathe(horn, 'anvil_black', [[0.3, 0], [0.27, 0.25], [0.17, 0.62], [0.05, 0.98], [0.001, 1.02]], { segments: 16 }); p.addParts(horn, trsEuler(-0.94, 1.1, 0, 0, 0, Math.PI / 2 - 0.08).premultiply(M)); }
  // the hammer's frame: two standards, a crosshead, the guides
  for (const s of [-1, 1]) { beam(p, 'forge_steel_plate', [s * 1.55, -0.2, -0.05], [s * 1.55, 5.1, -0.05], 0.42, 0.52, 0.05, undefined, M); beam(p, 'rivet_iron', [s * 2.5, -0.2, 0.1], [s * 1.6, 2.7, 0], 0.2, 0.2, 0.03, undefined, M); box(p, 'rivet_iron', s * 1.55, -0.1, -0.05, 0.8, 0.26, 0.9, 0, 0.04, M); beam(p, 'rail_iron', [s * 0.8, 1.5, -0.05], [s * 0.8, 5.0, -0.05], 0.09, 0.14, 0.01, undefined, M); for (let k = 0; k < 6; k++) box(p, 'rivet_iron', s * 1.55, 0.5 + k * 0.75, 0.23, 0.14, 0.1, 0.06, 0, 0.02, M); }
  box(p, 'forge_steel_plate', 0, 4.95, -0.05, 3.9, 0.52, 0.72, 0, 0.06, M); box(p, 'rivet_iron', 0, 5.4, -0.05, 1.3, 0.5, 0.86, 0, 0.05, M);
  const body = solidOf(p, 'anvil:frame', materials);
  const hp = new Parts(); box(hp, 'forge_steel_plate', 0, 0, 0, 1.42, 1.02, 0.94, 0, 0.07); box(hp, 'anvil_black', 0, -0.2, 0, 1.12, 0.24, 0.74, 0, 0.03); box(hp, 'rivet_iron', 0, 0.3, 0, 1.5, 0.13, 1.02, 0, 0.02); lathe(hp, 'rail_iron', [[0.14, 1.0], [0.14, 3.2], [0.001, 3.2]], { segments: 14 }); for (const s of [-1, 1]) box(hp, 'rivet_iron', s * 0.77, 0.3, 0, 0.2, 0.44, 0.34, 0, 0.03);
  const hammer = solidOf(hp, 'anvil:hammer', materials); hammer.position.set(AT[0], UP_Y, AT[1]); hammer.rotation.y = AT[2];
  // the shutters of the turning point: plate leaning on plate from bench to wall, with the light behind them
  const sp = new Parts(); for (let i = 0; i < 6; i++) { const a = ((-38 + i * 19) * Math.PI) / 180; const d = 6.9; const x = Math.max(-7.35, -Math.sin(a) * d); const z = Math.max(-7.0, -Math.cos(a) * d); const m = trs(x, 0, z, a); box(sp, 'forge_steel_plate', 0, -0.3, 0, 2.2, 3.3, 0.16, 0, 0.05, m); box(sp, 'rivet_iron', 0, 2.72, 0.07, 2.28, 0.16, 0.18, 0, 0.02, m); box(sp, 'rivet_iron', 0, 0.36, 0.07, 2.28, 0.16, 0.18, 0, 0.02, m); for (const s of [-0.8, 0.8]) box(sp, 'rivet_iron', s, 0.2, 0.09, 0.13, 2.7, 0.1, 0, 0.02, m); }
  const shutters = solidOf(sp, 'anvil:shutters', materials);

  // the heat on the anvil's face
  const time = uf('ewaAnvilTime'); const hot = uf('ewaAnvilHot'); const gm = veil('anvil-heat', true, false); gm.polygonOffset = true; gm.polygonOffsetFactor = -3;
  gm.colorNode = Fn(() => { const q = uv().sub(0.5).mul(2); const n = mx_noise_float(vec3(q.x.mul(3), q.y.mul(3), time.mul(0.6))).mul(0.25).add(0.9); const s = exp(pow2(length(q).mul(1.7)).negate()).mul(n); return vec4(mix(vec3(1.6, 0.2, 0.02), vec3(4, 2.4, 0.8), s), s.mul(hot).clamp(0, 1)); })();
  const pg = new PlaneGeometry(1.7, 0.68); pg.rotateX(-Math.PI / 2); const glow = veilMesh('anvil:heat', pg, gm, 8); glow.position.set(AT[0], FACE_Y + 0.012, AT[1]); glow.rotation.y = AT[2];

  const sides = [plates(0), plates(1)] as const;
  root.add(body, hammer, shutters, glow, sides[0].mesh, sides[1].mesh);
  const light = lit({ exposure: 0.78, day: 0.68, vignette: 0.32, r: 1, g: 0.76, b: 0.5 });
  const rank: [number, number] = [0, 0]; let y = UP_Y; let v = 0; let drop = false; let wait = 0; let due = 0; const at = new Vector3();
  const strike = (): void => { drop = true; v = 0; };
  let hitSide: 0 | 1 | null = null;

  return {
    kind: 'anvil', root, light,
    reset() { rank[0] = 0; rank[1] = 0; hitSide = null; y = UP_Y; v = 0; drop = false; wait = 0; due = 0; hot.value = 0; for (const s of sides) for (const u of [...s.set, ...s.heat]) u.value = 0; },
    sync() { /* the plate a creature wears is its own Defense: the beats bring it, a change of creature takes it (below) */ },
    beat(b: HallBeat) {
      if (b.cue === 'open') { rank[0] = 0; rank[1] = 0; strike(); }
      if (b.cue === 'hit' && b.side !== null) { rank[b.side] = Math.min(2, b.n); hitSide = b.side; strike(); }
    },
    frame(dt, clock, rise, power) {
      time.value = clock % 1000; const low = -5.6 * (1 - rise); body.position.y = low; glow.position.y = FACE_Y + 0.012 + low;
      // the drop, the blow, the slow way back up
      if (drop) { v += 46 * dt; y -= v * dt; if (y <= FACE_Y + 0.21) { y = FACE_Y + 0.21; drop = false; wait = 0.16; hot.value = 1.3; host.burst(sparks, AT[0], FACE_Y + 0.05 + low, AT[1] + 0.35, 260); host.shake(0.2, 280); if (hitSide !== null) { const w = host.body(hitSide); at.copy(w.at); host.burst(ring, at.x, at.y + 0.1, at.z, 300); sides[hitSide].heat[Math.max(0, rank[hitSide] - 1) as 0 | 1].value = 1; hitSide = null; } } }
      else if ((wait -= dt) <= 0) y = Math.min(UP_Y, y + dt * 2.9);
      hammer.position.y = y + low; hot.value = Math.max(0.22 + 0.3 * power, hot.value - dt * 0.55);
      if (power > 0.5) { due -= dt; if (due <= 0) { due = 2.6; if (!drop && y > UP_Y - 0.1) strike(); } }
      const sh = Math.max(0, Math.min(1, power * 1.4 - 0.2)); shutters.position.y = -3.7 * (1 - sh * sh * (3 - 2 * sh)) + low; shutters.visible = sh > 0.01;
      for (const s of [0, 1] as const) {
        const w = sides[s]; const b = host.body(s); const k = Math.max(0.55, Math.min(1.25, b.radius * 0.98)); if (!b.shown) rank[s] = 0;
        if (b.shown) w.mesh.position.set(b.at.x, b.at.y, b.at.z); w.mesh.scale.set(k, Math.max(0.6, Math.min(1, b.height * 0.7)), k);
        for (const q of [0, 1] as const) { w.set[q].value = ease(w.set[q].value, rank[s] > q ? rise : 0, rank[s] > q ? 9 : 4, dt); w.heat[q].value = Math.max(0, w.heat[q].value - dt * 0.42); }
        w.mesh.visible = w.set[0].value > 0.01;
      }
      light.exposure = 0.8 - 0.07 * power + (host.calm ? 0 : 0.12 * Math.max(0, hot.value - 0.9)); light.tint = 0.3 + 0.25 * power; light.day = 0.68 - 0.1 * power; light.gain = 1.4 + 0.5 * Math.max(0, hot.value - 0.7);
    },
    dispose() { freeSet(root, materials); },
  };
};
