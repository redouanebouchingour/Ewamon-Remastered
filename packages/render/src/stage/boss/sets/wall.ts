/**
 * Petra's pit (core rule `wall`): columns of the mine's own rock stand up behind her, ore in their joints. In front of either creature
 * four slabs come out of the floor, one for each course of its wall; every hit that lands breaks one (a super effective one two) into the
 * pieces it was made of. At the turning point the rest of the face comes up: the last stone standing is a cliff.
 */
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardNodeMaterial, Sphere, Vector3, Vector4 } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { attribute, cos, cross, dot, float, max, mix, mx_noise_float, normalLocal, positionGeometry, sin, smoothstep, step, transformNormalToView, uniform, varying, vec3, vec4 } from 'three/tsl';
import { LAYERS } from '../../../descriptors.js';
import { Parts, box, chamferBox, lathe, trs, trsEuler } from '../../../zone/geo.js';
import { PH, recipe, rng } from '../../signatureKit.js';
import { ease, freeSet, lit, ownProgram, solidOf, uf, type HallBeat, type HallFactory, type HallNow } from '../hallSet.js';

type V3 = Node<'vec3'>; type F = Node<'float'>;
const N3 = (x: unknown): V3 => x as V3; const N = (x: unknown): F => x as F;
const SLABS = 4;
/** The slabs' bearings from the creature's front (rad): two either side, the view between them free. */
const BEAR = [-0.72, 0.72, -1.4, 1.4] as const;

const dust = recipe('hall_dust', [PH({ motion: 'burst', anchor: 'to', count: 46, color: '#c9b48e', color2: '#8f7a58', size: 0.34, sizeEnd: 2.2, lifeMs: 1000, spreadMs: 90, speed: 1.9, gravity: 0.3, height: 0.12, intensity: 0.42 })], 0);
const quake = recipe('hall_quake', [PH({ motion: 'rise', anchor: 'to', count: 120, color: '#c9b48e', color2: '#8f7a58', size: 0.55, sizeEnd: 2.6, lifeMs: 1900, spreadMs: 500, radius: 4.2, height: 0.05, speed: 1.1, gravity: -0.25, intensity: 0.36 })], 0);

/** One side's four slabs, in chunks: `state` holds per slab how long ago it broke (s; < 0 = whole) and `up` how far it is out of the floor. */
function slabs(seed: number): { mesh: Mesh; broke: { value: Vector4 }; up: { value: Vector4 }; time: { value: number } } {
  const r = rng(seed); const pos: number[] = []; const nor: number[] = []; const cen: number[] = []; const meta: number[] = []; const col: number[] = []; const idx: number[] = [];
  for (let s = 0; s < SLABS; s++) {
    const w = 0.62 + r() * 0.1; const h = 0.98 - (s > 1 ? 0.12 : 0) + r() * 0.12; const tint = 0.9 + r() * 0.2; const m = trs(Math.sin(BEAR[s]!) , 0, -Math.cos(BEAR[s]!), -BEAR[s]!); const lean = trsEuler(0, 0, 0, 0.1, 0, (r() - 0.5) * 0.14);
    // rows of blocks that fit each other: the joints are where it comes apart
    let y = -0.25; for (let row = 0; row < 4; row++) {
      const hh = (h + 0.25) / 4 * (0.86 + r() * 0.28); const n = row === 3 ? 2 : 3; let x = -w / 2;
      for (let k = 0; k < n; k++) {
        const ww = (w / n) * (0.82 + r() * 0.36); const g = chamferBox(Math.max(0.08, ww - 0.012), hh - 0.012, 0.23 + r() * 0.05, 0.035).clone(); g.applyMatrix4(trsEuler(x + ww / 2, y, (r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.08, 0)); g.applyMatrix4(lean); g.applyMatrix4(m);
        const P = g.getAttribute('position'); const Q = g.getAttribute('normal'); const ix = g.getIndex(); g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new Vector3()); const o = pos.length / 3; const q = r(); const sh = tint * (0.86 + r() * 0.28);
        for (let v = 0; v < P.count; v++) { pos.push(P.getX(v), P.getY(v), P.getZ(v)); nor.push(Q.getX(v), Q.getY(v), Q.getZ(v)); cen.push(c.x, c.y, c.z); meta.push(s, q, Math.sin(BEAR[s]!)); col.push(0.2 * sh, 0.125 * sh, 0.075 * sh); }
        if (ix) for (let v = 0; v < ix.count; v++) idx.push(o + ix.getX(v)); else for (let v = 0; v < P.count; v++) idx.push(o + v);
        x += ww;
      }
      y += hh;
    }
  }

  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('cen', new BufferAttribute(new Float32Array(cen), 3)); g.setAttribute('slab', new BufferAttribute(new Float32Array(meta), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); g.boundingSphere = new Sphere(new Vector3(0, 0.5, 0), 6);
  const broke = uniform(new Vector4(-1, -1, -1, -1)).setName(`ewaWallBroke${seed}`); const up = uniform(new Vector4(0, 0, 0, 0)).setName(`ewaWallUp${seed}`); const time = uf(`ewaWallTime${seed}`);
  const m = new MeshStandardNodeMaterial(); const p = N3(positionGeometry); const c = N3(attribute('cen', 'vec3')); const k = N3(attribute('slab', 'vec3'));
  const pick = (u: Node<'vec4'>): F => N(mix(mix(u.x, u.y, step(0.5, k.x)), mix(u.z, u.w, step(2.5, k.x)), step(1.5, k.x)));
  const t = max(pick(broke as unknown as Node<'vec4'>), 0); const rise = pick(up as unknown as Node<'vec4'>);
  // broken: each block flies its own way out, turns, falls, lies, and goes into the floor
  const out = vec3(k.z.mul(1.1).add(k.y.sub(0.5).mul(1.6)), k.y.mul(1.8).add(1.1), float(-1.4).sub(k.y.mul(1.5)));
  const y = max(c.y.add(out.y.mul(t)).sub(t.mul(t).mul(4.9)), float(0.05)); const slide = t.min(0.75);
  const ang = slide.mul(k.y.mul(9).add(3)); const ax = vec3(k.y.sub(0.4), 0.35, k.z.add(0.2)).normalize(); const d = p.sub(c);
  const turn = (v: V3): V3 => N3(v.mul(cos(ang)).add(cross(ax, v).mul(sin(ang))).add(ax.mul(dot(ax, v)).mul(float(1).sub(cos(ang)))));
  const gone = smoothstep(1.7, 2.5, t);
  m.positionNode = mix(vec3(p.x, p.y.sub(rise.oneMinus().mul(1.4)), p.z), vec3(c.x.add(out.x.mul(slide)), y.sub(gone.mul(0.4)), c.z.add(out.z.mul(slide))).add(turn(N3(d)).mul(float(1).sub(gone.mul(0.6)))), step(1e-4, t));
  m.normalNode = transformNormalToView(mix(normalLocal, turn(N3(normalLocal)), step(1e-4, t)));
  const v = varying(p); const grain = mx_noise_float(v.mul(7)).mul(0.5).add(0.5); const band = mx_noise_float(vec3(v.x.mul(1.2), v.y.mul(9), v.z.mul(1.2)));
  m.colorNode = vec4(N3(attribute('color', 'vec3')).mul(grain.mul(0.5).add(0.72)).mul(band.mul(0.16).add(1)), 1); m.roughnessNode = float(0.92);
  m.name = 'ewa:hall-slab'; m.userData = { ewaClass: 'prop' }; ownProgram(m);
  const mesh = new Mesh(g, m); mesh.name = 'ewa:hall:wall:slabs'; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.layers.enable(LAYERS.dynamicShadow);
  return { mesh, broke: broke as unknown as { value: Vector4 }, up: up as unknown as { value: Vector4 }, time };
}

export const wall: HallFactory = ({ materials, host }) => {
  const root = new Group(); root.name = 'ewa:hall:wall';
  const r = rng(0x3a11);
  // the face: hexagonal columns shoulder to shoulder, in three waves; the first is up from the start, the others wait
  const waves = [new Parts(), new Parts(), new Parts()] as const;
  const column = (p: Parts, x: number, z: number, h: number, w: number): void => {
    const a = r() * Math.PI; const tip = 0.16 + r() * 0.22;
    p.paint(['#5c3a2a', '#6b4531', '#4d3026', '#7a5238'][Math.floor(r() * 4)]!);
    lathe(p, 'marrow_sandstone', [[w * 1.05, -0.4], [w, 0.1], [w * 0.97, h * 0.5], [w * 0.93, h - tip], [w * 0.62, h], [0.001, h + 0.02]], { segments: 6, smooth: false, phase: a, axis: (yy) => [yy * 0.02 * Math.sin(a * 3), yy * 0.03] }, trs(x, 0, z));
    p.paint(null);
    if (r() < 0.5) { const g = (r() - 0.5) * 1.6 + 0.7; const y = 0.5 + r() * (h - 0.7); p.paint(r() < 0.6 ? '#6fd3cf' : '#b79be0'); for (let k = 0; k < 5; k++) { const l = 0.34 + r() * 0.46; lathe(p, 'gypsum_crystal', [[0.001, -0.05], [0.105, 0], [0.09, l * 0.7], [0.001, l]], { segments: 6, smooth: false }, trsEuler(x + Math.sin(g) * w * 0.9, y + k * 0.09, z + Math.cos(g) * w * 0.9, 0.9 * Math.cos(g) + (r() - 0.5) * 0.9, 0, -0.9 * Math.sin(g) + (r() - 0.5) * 0.9)); } p.paint(null); }
    if (r() < 0.45) { let y = 0.15 + r() * 0.5; let q = 0.7 + (r() - 0.5); while (y < h - 0.5) { const l = 0.28 + r() * 0.34; box(p, 'ore_vein', x + Math.sin(q) * w * 0.86, y, z + Math.cos(q) * w * 0.86, 0.1, l, 0.1, q, 0.03); y += l * 0.92; q += (r() - 0.5) * 0.35; } }
  };
  for (let i = 0; i < 34; i++) {
    const a = ((-46 + i * 3.35) * Math.PI) / 180; const d = 6.15 + (i % 2) * 0.62 + r() * 0.3; const x = Math.max(-7.4, -Math.sin(a) * d * 1.06); const z = Math.max(-7.1, -Math.cos(a) * d); const mid = 1 - Math.min(1, Math.abs(i - 19) / 19);
    const k = i % 3; column(waves[k === 0 ? 0 : k]!, x, z, k === 0 ? 1.0 + mid * 1.0 + r() * 0.5 : 2.0 + mid * 1.9 + r() * 0.7, 0.4 + r() * 0.12);
  }
  // spoil at its foot
  for (let i = 0; i < 26; i++) { const a = ((-46 + r() * 118) * Math.PI) / 180; const d = 5.2 + r() * 0.5; const s = 0.1 + r() * 0.2; waves[0].paint(r() < 0.5 ? '#98754c' : '#8b6b46'); box(waves[0], 'marrow_sandstone', Math.max(-7.4, -Math.sin(a) * d), -0.05, -Math.cos(a) * d, s * 1.5, s, s * 1.2, r() * 3, s * 0.25); }
  waves[0].paint(null);
  const faces = waves.map((p, i) => solidOf(p, `wall:face${i}`, materials));
  const sides = [slabs(11), slabs(23)] as const;
  root.add(...faces, sides[0].mesh, sides[1].mesh);
  // the player's wall faces the foe (-z), the leader's the player
  sides[1].mesh.rotation.y = Math.PI;

  const light = lit({ exposure: 0.86, day: 0.85, vignette: 0.28, r: 1, g: 0.84, b: 0.6 });
  const left: [number, number] = [SLABS, SLABS]; const order = [2, 3, 0, 1] as const; const put = [0, 0, 0, 0]; const v4 = (v: Vector4, i: number, x: number): void => { v.setComponent(i, x); };
  let shaken = false;
  // the outer slabs go first, the two before the creature last
  const breakTo = (side: 0 | 1, n: number, quiet: boolean): void => {
    const s = sides[side]; const b = host.body(side);
    for (let i = SLABS - left[side]; i < SLABS - n; i++) { const k = order[i]!; if (s.broke.value.getComponent(k) < 0) { v4(s.broke.value, k, quiet ? 9 : 0.001); if (!quiet) host.burst(dust, b.at.x + (side === 0 ? 1 : -1) * Math.sin(BEAR[k]!) * (b.radius + 0.4), 0.2, b.at.z + (side === 0 ? -1 : 1) * Math.cos(BEAR[k]!) * (b.radius + 0.4), 500); } }
    if (n > left[side]) for (let k = 0; k < SLABS; k++) v4(s.broke.value, k, -1);
    left[side] = n;
  };

  return {
    kind: 'wall', root, light,
    reset() { for (const s of [0, 1] as const) { left[s] = SLABS; sides[s].broke.value.setScalar(-1); sides[s].up.value.setScalar(0); } put.fill(0); shaken = false; },
    sync(n: HallNow) { for (const s of [0, 1] as const) if (n.marks[s] !== left[s]) breakTo(s, n.marks[s], true); },
    beat(b: HallBeat) {
      if (b.cue === 'open') { breakTo(0, SLABS, true); breakTo(1, SLABS, true); }
      if (b.cue === 'hit' && b.side !== null) { breakTo(b.side, b.n, false); host.shake(b.n === 0 ? 0.24 : 0.09, b.n === 0 ? 420 : 200); if (b.n === 0) host.cheer(0.7); }
    },
    frame(dt, _clock, rise, power) {
      faces[0]!.position.y = -3.4 * (1 - rise);
      for (const k of [1, 2] as const) { const to = Math.max(0, Math.min(1, power * 1.7 - (k - 1) * 0.55)) * rise; put[k] = ease(put[k]!, to, 5, dt); faces[k]!.position.y = -5 * (1 - put[k]!); faces[k]!.visible = put[k]! > 0.01; }
      if (power > 0.12 && !shaken) { shaken = true; host.shake(0.2, 1200); host.burst(quake, -2.6, 0, -5.2, 1400); host.burst(quake, -5.4, 0, -2.6, 1400); }
      if (power < 0.05) shaken = false;
      for (const s of [0, 1] as const) {
        const w = sides[s]; const b = host.body(s); const m = w.mesh; const k = Math.max(0.8, Math.min(1.45, b.radius + 0.36));
        m.visible = rise > 0.02; if (b.shown) m.position.set(b.at.x, 0, b.at.z);
        m.scale.set(k, Math.max(0.5, Math.min(0.85, b.height * 0.55)), k);
        for (let i = 0; i < SLABS; i++) { const t = w.broke.value.getComponent(i); if (t >= 0) v4(w.broke.value, i, t + dt); v4(w.up.value, i, ease(w.up.value.getComponent(i), rise > 0.55 + i * 0.1 && b.shown ? 1 : 0, 7, dt)); }
      }
      light.exposure = 0.88 - 0.06 * power; light.day = 0.85 - 0.15 * power; light.tint = 0.3 + 0.2 * power; light.gain = 1.15 + 0.3 * power;

    },
    dispose() { freeSet(root, materials); },
  };
};
