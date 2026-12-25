/**
 * Zia's grid (core rule `coils`): three coils, taller than she is, stand in the arc behind the ring, each on its own cable to the
 * curb. One lights a turn; with the third the three speak to each other and the curb runs with it. The first hit of that turn has the
 * whole grid jump into the one who strikes. From the turning point on nothing is off any more: they never stop arcing.
 */
import { Group, Mesh, MeshStandardNodeMaterial, TorusGeometry, Vector3 } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { float, sin, uniform, vec4 } from 'three/tsl';
import { Parts, box, lathe, trs } from '../../../zone/geo.js';
import { PH, recipe } from '../../signatureKit.js';
import { Arcs, RimLight } from '../hallKit.js';
import { ease, freeSet, lit, ownProgram, solidOf, uf, type HallBeat, type HallFactory, type HallNow } from '../hallSet.js';

/** Where they stand: [angle from straight behind the foe toward the lens' far left (deg), distance, size]. */
const AT = [[6, 6.1, 0.7], [41, 6.35, 0.8], [76, 6.0, 0.7]] as const;
const RINGS = 9; const TOP_Y = 3.35;
const N = (x: unknown): Node<'float'> => x as Node<'float'>;

const zap = recipe('hall_zap', [
  PH({ motion: 'burst', anchor: 'to', count: 1, color: '#eaf6ff', size: 2.4, sizeEnd: 0.3, lifeMs: 220, spreadMs: 0, speed: 0, height: 0.5, intensity: 1.5 }),
  PH({ motion: 'burst', anchor: 'to', count: 120, color: '#ffffff', color2: '#7fd2ff', shape: 'pixel', size: 0.08, sizeEnd: 0.1, lifeMs: 600, spreadMs: 80, speed: 6.5, height: 0.4, intensity: 3 }),
], 0.9);
const spit = recipe('hall_spit', [PH({ motion: 'burst', anchor: 'to', count: 26, color: '#ffffff', color2: '#7fd2ff', shape: 'pixel', size: 0.05, sizeEnd: 0.1, lifeMs: 520, spreadMs: 60, speed: 2.8, gravity: 5, height: 0, intensity: 2.6 })], 0);

export const coils: HallFactory = ({ materials, host }) => {
  const root = new Group(); root.name = 'ewa:hall:coils';
  const solid = new Parts();
  const tops: Vector3[] = []; const feet: Vector3[] = []; const curb: Vector3[] = [];
  // the light in the windings: one material, one level per coil
  const levels = [uf('ewaCoil0'), uf('ewaCoil1'), uf('ewaCoil2')] as const; const now = uniform(0);
  const winding = new Group();
  const glowOf = (i: 0 | 1 | 2): MeshStandardNodeMaterial => {
    const m = new MeshStandardNodeMaterial(); const l = N(levels[i]);
    m.colorNode = vec4(0.5, 0.22, 0.07, 1); m.roughnessNode = float(0.32); m.metalnessNode = float(0.6);
    m.emissiveNode = vec4(0.03, 0.3, 1.5, 1).rgb.mul(l).mul(sin(now.mul(31).add(i)).mul(0.1).add(0.95));
    m.name = `ewa:hall-coil${i}`; m.userData = { ewaClass: 'emissive' }; ownProgram(m);
    return m;
  };
  AT.forEach(([deg, d, k], i) => {
    const a = (deg * Math.PI) / 180; const x = -Math.sin(a) * d; const z = -Math.cos(a) * d; const at = trs(x, 0, z, a, k);
    // a stepped footing, a brass foot, the dark core, the glass stand-off, the torus
    lathe(solid, 'storm_slate', [[0.001, 0], [0.98, 0], [0.98, 0.24], [0.8, 0.3], [0.8, 0.5], [0.001, 0.5]], { segments: 12, smooth: false }, at);
    lathe(solid, 'gilt_bronze', [[0.001, 0.5], [0.62, 0.5], [0.62, 0.62], [0.4, 0.74], [0.4, 0.86], [0.001, 0.86]], { segments: 20 }, at);
    lathe(solid, 'anvil_black', [[0.29, 0.84], [0.29, 2.72], [0.24, 2.8], [0.001, 2.8]], { segments: 18 }, at);
    lathe(solid, 'insulator_glass', [[0.12, 2.76], [0.3, 2.82], [0.14, 2.9], [0.27, 2.97], [0.12, 3.04], [0.12, 3.16]], { segments: 16 }, at);
    for (let q = 0; q < 6; q++) { const b = (q / 6) * Math.PI * 2; box(solid, 'coil_brass', Math.sin(b) * 0.72, 0.46, Math.cos(b) * 0.72, 0.13, 0.16, 0.13, b, 0.02, at); }
    const torus = new TorusGeometry(0.5, 0.17, 14, 34); torus.rotateX(Math.PI / 2);
    solid.add('gilt_bronze', torus, trs(0, TOP_Y, 0).premultiply(at)); torus.dispose();
    lathe(solid, 'gilt_bronze', [[0.001, TOP_Y - 0.09], [0.42, TOP_Y - 0.09], [0.42, TOP_Y + 0.09], [0.001, TOP_Y + 0.09]], { segments: 18 }, at);
    // the cable: out of the footing, over the floor in a lazy curve, up to the curb
    const ux = x / d; const uz = z / d; const N0 = 13;
    let px = 0; let pz = 0; let py = 0;
    for (let q = 0; q <= N0; q++) {
      const v = q / N0; const r = d - 0.85 - (d - 0.85 - 3.9) * v; const s = Math.sin(v * Math.PI * 1.5) * 0.34 * (i === 1 ? -1 : 1);
      const cx = ux * r - uz * s; const cz = uz * r + ux * s; const cy = 0.055 + (q === N0 ? 0.13 : 0) + (q === 0 ? 0.12 : 0);
      if (q > 0) { const len = Math.hypot(cx - px, cz - pz); box(solid, 'anvil_black', (cx + px) / 2, Math.min(cy, py) - 0.045, (cz + pz) / 2, 0.13, 0.1, len + 0.06, Math.atan2(cx - px, cz - pz), 0.045); }
      px = cx; pz = cz; py = cy;
    }
    box(solid, 'coil_brass', ux * 3.93, 0.1, uz * 3.93, 0.42, 0.17, 0.2, Math.atan2(ux, uz), 0.03);
    const turns = new Group(); turns.position.set(x, 0, z); turns.scale.setScalar(k);
    const mat = glowOf(i as 0 | 1 | 2); const tor = new TorusGeometry(0.335, 0.052, 8, 30); tor.rotateX(Math.PI / 2);
    for (let q = 0; q < RINGS; q++) { const m = new Mesh(tor, mat); m.position.y = 0.98 + q * 0.2; m.castShadow = false; m.name = 'ewa:hall:coil-winding'; turns.add(m); }
    winding.add(turns);
    tops.push(new Vector3(x, (TOP_Y + 0.16) * k, z)); feet.push(new Vector3(x, 0.7, z)); curb.push(new Vector3(ux * 3.9, 0.24, uz * 3.9));
  });
  const body = solidOf(solid, 'coils:body', materials);
  const arcs = new Arcs(9, 'coils'); const rim = new RimLight('coils');
  rim.color.value.set(0.5, 1.5, 3.2); rim.rough.value = 1;
  arcs.calm.value = host.calm ? 1 : 0;
  root.add(body, winding, arcs.mesh, rim.mesh);

  const light = lit({ exposure: 0.74, day: 0.62, vignette: 0.34, r: 0.55, g: 0.8, b: 1 });
  let lit3 = 1; let charged = false; let strike = 0; let spark = 1.2; const target = new Vector3(); const mid = new Vector3(); const tip = new Vector3();
  const show = (n: number, hot: boolean): void => { lit3 = n; charged = hot; };

  return {
    kind: 'coils', root, light,
    reset() { show(1, false); strike = 0; spark = 1.2; for (const l of levels) l.value = 0; rim.level.value = 0; },
    sync(s: HallNow) { show(s.hot ? 3 : Math.min(3, s.clock + 1), s.hot); },
    beat(b: HallBeat) {
      if (b.cue === 'open') show(1, false);
      if (b.cue === 'step') show(b.n + 1, false);
      if (b.cue === 'on') { show(3, true); host.burst(zap, tops[1]!.x, tops[1]!.y, tops[1]!.z, 500); host.shake(0.08, 260); host.cheer(0.45); }
      if (b.cue === 'hit' && b.touched !== null) {
        const w = host.body(b.touched, b.slot); target.copy(w.at); target.y += w.height * 0.6;
        strike = 0.62; charged = false;
        host.burst(zap, w.at.x, w.at.y + w.height * 0.4, w.at.z, 600); host.shake(0.22, 320);
      }
    },
    frame(dt, clock, rise, power) {
      now.value = clock % 1000;
      root.position.y = -3.9 * (1 - rise);
      const over = power;
      for (let i = 0; i < 3; i++) { const l = levels[i]!; l.value = ease(l.value, (i < lit3 ? 1 : 0.02 + 0.35 * over) * rise + (strike > 0 ? 1.4 : 0), strike > 0 ? 30 : 6, dt); }
      strike = Math.max(0, strike - dt);
      const hot = charged ? 1 : 0; const hit = strike > 0 ? 1 : 0;
      for (let i = 0; i < 3; i++) {
        // coil to coil while the grid is charged; now and then once it has turned
        const j = (i + 1) % 3; const wild = over > 0.3 && Math.sin(clock * (1.7 + i * 0.6) + i * 2) > 0.35 ? 0.75 * over : 0;
        const a = Math.max(hot, wild);
        if (a > 0.02 && i !== 2) arcs.set(i, tops[i]!, tops[j]!, a, 0.13); else if (i === 2 && a > 0.02) { mid.copy(tops[2]!); tip.copy(tops[2]!); tip.y += 1.5; tip.x -= 0.9; arcs.set(2, mid, tip, a * 0.8, 0.09); } else arcs.off(i);
        // down the coil to the curb
        if (hot > 0 || wild > 0) { tip.copy(feet[i]!).multiplyScalar(0.86); tip.y = 0.6; arcs.set(3 + i, tip, curb[i]!, Math.max(0.55 * hot, 0.3 * wild), 0.07); } else arcs.off(3 + i);
        if (hit > 0) arcs.set(6 + i, tops[i]!, target, Math.min(1, strike * 4), 0.2 - 0.03 * i); else arcs.off(6 + i);
      }
      arcs.commit(clock);
      rim.time.value = clock; rim.level.value = ease(rim.level.value, Math.max(hot, 0.4 * over, hit) * rise, 9, dt); rim.mesh.visible = rim.level.value > 0.01;
      if ((hot > 0 || over > 0.5) && (spark -= dt) <= 0) { spark = 0.5 + ((clock * 7.3) % 1); const s = tops[Math.floor(clock * 3.1) % 3]!; host.burst(spit, s.x, s.y, s.z, 300); }
      const flick = host.calm ? 0 : 0.05 * Math.sin(clock * 47) * (hot + over * 0.7);
      light.exposure = 0.72 - 0.16 * over + 0.05 * hot + flick + (hit > 0 && !host.calm ? 0.35 * Math.min(1, strike * 3) : 0);
      light.tint = 0.3 + 0.4 * Math.max(hot, over); light.day = 0.62 - 0.2 * over; light.gain = 1.5 + 0.5 * hot + 0.3 * over + flick * 3 + hit * 0.8;
      light.vignette = 0.3 + 0.1 * over;
    },
    dispose() { freeSet(root, materials); },
  };
};
