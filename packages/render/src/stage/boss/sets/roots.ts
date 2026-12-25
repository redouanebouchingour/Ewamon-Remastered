/**
 * Mira's grove (core rule `roots`): two old roots stand up out of the ground behind her and lean toward each other, others run over
 * the curb and lie on the ring. Whoever stays has a coil of them rise round its feet, in flower while it mends; Fire chars it away.
 * At the turning point the two roots meet over her head, the whole arch comes into blossom, light falls through it and petals come down.
 */
import { Group, Vector3 } from 'three/webgpu';
import { PH, recipe, rng } from '../../signatureKit.js';
import { Growth, Shafts, growMaterial, growMesh } from '../hallKit.js';
import { ease, freeSet, lit, type HallBeat, type HallFactory, type HallNow } from '../hallSet.js';

const BARK = '#5d432c'; const TOP = '#a3875a'; const MOSS = '#8a9a45';
const PETAL = '#f6dfe2'; const TIP = '#fffaf2'; const HEART = '#f2b63c';
const LEAF = '#5f7d2c'; const LEAF_TIP = '#a4b84e';
/** Turns a side must stand: the coil comes up in this many parts. */
const HOLD = 2;

const petals = recipe('hall_petals', [PH({ motion: 'rise', anchor: 'to', count: 46, color: PETAL, color2: TIP, shape: 'disc', size: 0.075, sizeEnd: 0.9, lifeMs: 5200, spreadMs: 2600, radius: 6, height: 5.2, speed: 0.12, gravity: 0.42, drag: 0.5, swirl: 0.3, intensity: 0.85 })], 0);
const mend = recipe('hall_mend', [PH({ motion: 'rise', anchor: 'to', count: 26, color: HEART, color2: PETAL, shape: 'star', size: 0.07, sizeEnd: 0.3, lifeMs: 1100, spreadMs: 500, radius: 0.7, height: 0.05, speed: 0.6, gravity: -0.5, intensity: 1.5 })], 0);
const ash = recipe('hall_ash', [PH({ motion: 'burst', anchor: 'to', count: 60, color: '#ff7a2a', color2: '#2a1a12', shape: 'pixel', size: 0.09, sizeEnd: 0.4, lifeMs: 900, spreadMs: 120, speed: 2.4, gravity: -0.6, height: 0.1, intensity: 1.8 })], 0.3);
const surge = recipe('hall_surge', [PH({ motion: 'burst', anchor: 'to', count: 130, color: PETAL, color2: HEART, shape: 'disc', size: 0.1, sizeEnd: 0.6, lifeMs: 2200, spreadMs: 200, speed: 4.4, gravity: 0.8, drag: 1.1, height: 0.2, intensity: 1.1 })], 0.4);

export const roots: HallFactory = ({ host }) => {
  const root = new Group(); root.name = 'ewa:hall:roots';
  const { material, time } = growMaterial();
  const r = rng(0x6e01);

  // the arch: each leg a braid of three, thick where it leaves the ground, thin where they meet
  const arch = new Growth();
  const legs: { curve: ReturnType<Growth['tube']>; u0: number; u1: number }[] = [];
  for (const s of [-1, 1] as const) {
    for (let k = 0; k < 3; k++) {
      const j = (n: number): number => (r() - 0.5) * n;
      const curve = arch.tube([
        [s * (7.1 + j(0.9)), -0.5, -5.4 + j(1.4)], [s * (6.6 + j(0.4)), 0.7, -6.2 + j(0.5)], [s * (5.4 + j(0.6)), 1.9 + j(0.3), -6.5 + j(0.3)], [s * (3.5 + j(0.6)), 2.75 + j(0.3), -6.4 + j(0.3)],
        [s * (1.6 + j(0.4)), 3.15 + j(0.25), -6.2 + j(0.3)], [s * -0.5, 3.3 + j(0.3), -6.1 + j(0.3)],
      ], [0.46, 0.3, 0.2][k]!, 0.07, 0.02 * k, 0.97, BARK, k === 0 ? MOSS : TOP, { sides: 9, seed: k * 5 + s, lump: 0.22 });
      legs.push({ curve, u0: 0.02 * k, u1: 0.97 });
    }
    // knees where they enter the ground, and a side root or two
    arch.tube([[s * 7.2, -0.3, -5.6], [s * 6.2, 0.5, -4.7], [s * 5.6, 0.25, -3.7], [s * 5.3, -0.25, -3.0]], 0.24, 0.08, 0.02, 0.4, BARK, MOSS, { seed: 31 + s });
    arch.tube([[s * 6.8, -0.3, -6.4], [s * 5.1, 0.62, -5.9], [s * 3.7, 0.2, -5.5], [s * 2.9, -0.2, -5.1]], 0.2, 0.06, 0.04, 0.45, BARK, TOP, { seed: 41 + s });
  }
  // leaves all along, blossoms that only the last of the growth reaches
  const p = new Vector3(); const t = new Vector3(); const up = new Vector3(0, 1, 0);
  for (const l of legs) for (let i = 0; i < 72; i++) {
    const k = 0.14 + 0.84 * r(); l.curve.getPointAt(k, p); l.curve.getTangentAt(k, t);
    const out = new Vector3(r() - 0.5, r() * 0.9 - 0.15, r() - 0.35).addScaledVector(t, 0.3).normalize();
    p.addScaledVector(out, 0.1 + 0.1 * (1 - k));
    const u = l.u0 + (l.u1 - l.u0) * k;
    if (i % 3 === 0) arch.flower(p.clone().addScaledVector(out, 0.05), out, 0.18 + 0.13 * r(), 0.72 + 0.26 * r(), PETAL, TIP, HEART, 5, r() * 6);
    else arch.leaf(p, out, up, 0.12 + 0.06 * r(), 0.2 + 0.14 * r(), Math.min(0.96, u + 0.03), r() < 0.5 ? LEAF : MOSS, LEAF_TIP, r());
  }
  const archMesh = growMesh('roots:arch', arch, material);

  // over the curb and on to the ring's rim: low, never where a creature stands
  const crawl = new Growth();
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i - 4) * 0.5 + (r() - 0.5) * 0.16; const s = Math.sin(a); const c = Math.cos(a); const q = r() < 0.5 ? 1 : -1;
    const at = (d: number, side: number, y: number): readonly [number, number, number] => [s * d + c * side * q, y, c * d - s * side * q];
    crawl.tube([at(6.3 + r(), 0.5, -0.25), at(5.3, 0.3, 0.16), at(4.35, 0.05, 0.22), at(3.75, -0.1, 0.27), at(3.25, -0.34, 0.07), at(2.85, -0.85, 0.045), at(2.7, -1.35, -0.02)], 0.13 + 0.05 * r(), 0.03, 0, 1, BARK, i % 2 ? MOSS : TOP, { seed: 60 + i, sides: 6, flat: 0.8 });
    for (let k = 0; k < 5; k++) { const d = 3.3 + r() * 2; const v = new Vector3(...at(d, (r() - 0.5) * 0.5, 0.18)); crawl.leaf(v, new Vector3(r() - 0.5, 0.7, r() - 0.5).normalize(), up, 0.1, 0.2, 0.3 + r() * 0.5, LEAF, LEAF_TIP, r()); }
  }
  const crawlMesh = growMesh('roots:crawl', crawl, material);

  // one coil a side, for a body of radius 1 (scaled to who stands in it): three strands winding up off the floor
  const coils = ([0, 1] as const).map((side) => {
    const g = new Growth(); const q = rng(0x77 + side);
    for (let k = 0; k < 4; k++) {
      const a0 = (k / 4) * Math.PI * 2 + q() * 0.5; const turn = (k % 2 ? 1 : -1) * (1.9 + q() * 0.7); const top = 0.3 + 0.34 * q();
      const pts = Array.from({ length: 9 }, (_, i): readonly [number, number, number] => { const v = i / 8; const a = a0 + turn * v; const d = 1.55 - 0.6 * Math.min(1, v * 1.8) + 0.05 * Math.sin(v * 9); return [Math.sin(a) * d, -0.08 + top * Math.pow(v, 1.3) + 0.05 * Math.sin(v * 12 + k), Math.cos(a) * d]; });
      const curve = g.tube(pts, 0.105, 0.022, 0.03 * k, 0.9, BARK, k % 2 ? MOSS : TOP, { seed: 90 + k + side * 7, sides: 7 });
      for (let i = 0; i < 9; i++) {
        const v = 0.2 + 0.78 * q(); curve.getPointAt(v, p); const out = new Vector3(p.x, 0.5, p.z).normalize();
        if (i % 3 === 0) g.flower(p.clone().addScaledVector(out, 0.06), out, 0.1 + 0.05 * q(), 0.62 + 0.3 * q(), PETAL, TIP, HEART, 5, q() * 6);
        else g.leaf(p, out, up, 0.09, 0.17, 0.12 + v * 0.75, LEAF, LEAF_TIP, q());
      }
    }
    const m = growMesh(`roots:coil${side}`, g, material); m.visible = false;
    return { m, to: 0, char: 0, burning: false };
  });

  const shafts = new Shafts('roots', [[-3.4, -4.4, 1.5, 1.4], [0.6, -5, 1.2, 0.9], [-5.6, -1.6, 1.1, 1.6], [2.9, -3.4, 0.9, 1.1]]);
  shafts.color.value.set(1.5, 1.2, 0.78);
  root.add(archMesh, crawlMesh, coils[0]!.m, coils[1]!.m, shafts.mesh);

  const light = lit({ day: 0.95, r: 1, g: 0.86, b: 0.6 });
  let rain = 0; let full = false;
  const hold = (side: 0 | 1, marks: number): void => { const c = coils[side]!; if (!c.burning) c.to = Math.min(1, marks / HOLD); };

  return {
    kind: 'roots', root, light,
    reset() { for (const c of coils) { c.to = 0; c.burning = false; c.m.visible = false; const g = c.m.grow; g.grow = 0; g.char = 0; g.glow = 0; } rain = 0; full = false; },
    sync(now: HallNow) { for (const s of [0, 1] as const) hold(s, now.marks[s]); },
    beat(b: HallBeat) {
      if (b.side === null) return;
      const c = coils[b.side]!; const at = host.body(b.side, b.slot).at;
      if (b.cue === 'on') { c.to = 1; host.burst(mend, at.x, at.y, at.z, 900); }
      if (b.cue === 'off') { c.burning = true; c.to = 0; host.burst(ash, at.x, at.y + 0.2, at.z, 700); }
    },
    frame(dt, clock, rise, power) {
      time.value = clock % 1000;
      // up to the shoulder as the fight begins, whole and in flower once it turns
      archMesh.grow.grow = rise * (0.7 + 0.3 * power); archMesh.grow.glow = 0.1 * power;
      crawlMesh.grow.grow = rise * (0.55 + 0.45 * power);
      for (const s of [0, 1] as const) {
        const c = coils[s]!; const g = c.m.grow; const body = host.body(s);
        g.char = ease(g.char, c.burning ? 1 : 0, c.burning ? 7 : 20, dt);
        if (!c.burning || g.char > 0.8) g.grow = ease(g.grow, c.to * rise, c.burning ? 5 : 2.6, dt);
        if (c.burning && g.grow < 0.02) { c.burning = false; g.grow = 0; }
        g.glow = 0.16 * Math.max(0, g.grow - 0.7);
        c.m.visible = g.grow > 0.01 && body.shown;
        c.m.position.copy(body.at);
        const k = Math.max(0.42, body.radius * 1.02); c.m.scale.set(k, Math.max(0.55, Math.min(1.5, body.height * 0.85)), k);
      }
      shafts.time.value = clock; shafts.level.value = rise * (0.12 + 0.88 * power); shafts.mesh.visible = shafts.level.value > 0.01;
      if (power > 0.5 && !full) { full = true; for (const x of [-3.4, 0, 3.2]) host.burst(surge, x, 3, -5.9, 1200); }
      if (power < 0.1) full = false;
      if (power > 0.4 && (rain -= dt) <= 0) { rain = host.calm ? 4.5 : 1.9; host.burst(petals, -1.2, 0, -1.4, 2600); }
      light.exposure = 0.95 + 0.05 * power; light.tint = 0.25 + 0.45 * power; light.gain = 1 + 0.25 * power;
    },
    dispose() { freeSet(root, { describe: () => null } as never); },
  };
};
