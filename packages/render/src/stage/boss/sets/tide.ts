/**
 * Maren's harbour (core rule `tide`): his gym floods. Bollards and a tide staff stand round the ring, a dinghy lies on its side by the
 * wall. As the tide comes in a bore runs through the hall from behind him, the whole floor goes under, the ring and the people's boots
 * with it, and the dinghy floats up on its line; two turns later it runs out again. The turning point is the big one he promised: a
 * breaker stands up behind him, wall to wall, and holds there.
 */
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardNodeMaterial, PlaneGeometry, Vector3 } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { DoubleSide } from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, cos, dFdx, dFdy, cross, dot, exp, float, length, max, mix, mx_noise_float, normalize, oneMinus, positionGeometry, positionView, positionWorld, pow, sin, smoothstep, varying, vec2, vec3, vec4 } from 'three/tsl';
import { overlayMrt } from '../../../sprites/overlayMrt.js';
import { Parts, beam, box, lathe, trs } from '../../../zone/geo.js';
import { PH, recipe } from '../../signatureKit.js';
import { ease, freeSet, lit, ownProgram, solidOf, uf, uv3, veilMesh, type HallBeat, type HallFactory, type HallNow } from '../hallSet.js';

type V3 = Node<'vec3'>; type F = Node<'float'>;
const N3 = (x: unknown): V3 => x as V3; const N = (x: unknown): F => x as F;
/** Low and high water over the ring's floor (m). */
const LOW = -0.62; const HIGH = 0.3;

const spray = recipe('hall_spray', [
  PH({ motion: 'burst', anchor: 'to', count: 46, color: '#e8f6fa', color2: '#9fd4e2', shape: 'disc', size: 0.055, sizeEnd: 0.6, lifeMs: 1100, spreadMs: 260, speed: 4.6, gravity: 7, drag: 0.6, height: 0.2, intensity: 0.95 }),
], 0);
const drizzle = recipe('hall_drizzle', [PH({ motion: 'rise', anchor: 'to', count: 60, color: '#e8f6fa', color2: '#bfe4ee', shape: 'disc', size: 0.06, sizeEnd: 0.7, lifeMs: 1500, spreadMs: 900, radius: 5.5, height: 3.1, speed: 0.6, gravity: 3.4, drag: 0.2, intensity: 0.9 })], 0);

export const tide: HallFactory = ({ materials, host }) => {
  const root = new Group(); root.name = 'ewa:hall:tide';
  const p = new Parts();
  // three dolphins: posts lashed together, tarred to the high-water line
  for (const [x, z, h] of [[-2.1, -6.0, 2.5], [-5.6, -4.7, 2.9], [3.6, -5.9, 2.2]] as const) {
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; p.paint('#3a3128'); beam(p, 'driftwood', [x + Math.sin(a) * 0.52, -0.4, z + Math.cos(a) * 0.52], [x + Math.sin(a) * 0.13, h - k * 0.16, z + Math.cos(a) * 0.13], 0.24, 0.24, 0.06); p.paint(null); }
    for (const y of [h * 0.66, h * 0.72]) lathe(p, 'rope', [[0.27, y], [0.34, y + 0.05], [0.27, y + 0.1]], { segments: 14 }, trs(x, 0, z));
  }
  // the tide staff: white with red bands, a hand's breadth each, and the high-water mark
  for (let k = 0; k < 9; k++) { p.paint(k % 2 ? '#b23a2e' : '#ece7da'); box(p, 'driftwood', -4.3, k * 0.24, -3.5, 0.26, 0.245, 0.1, 0.75, 0.01); }
  p.paint(null);
  // a stack of pots and a coil of rope
  for (let k = 0; k < 4; k++) lathe(p, 'driftwood', [[0.001, 0], [0.3, 0], [0.34, 0.16], [0.3, 0.32], [0.001, 0.34]], { segments: 10, smooth: false }, trs(-7.0 + (k % 2) * 0.62, k > 1 ? 0.34 : 0, -6.3 + (k > 1 ? 0.2 : 0), k));
  for (let k = 0; k < 4; k++) lathe(p, 'rope', [[0.24 - k * 0.02, k * 0.08], [0.42 - k * 0.02, k * 0.08], [0.42 - k * 0.02, k * 0.08 + 0.09], [0.24 - k * 0.02, k * 0.08 + 0.09]], { segments: 18 }, trs(1.9, 0, -5.2));
  const body = solidOf(p, 'tide:posts', materials);

  // the dinghy: ribs of planks round a sheer line
  const d = new Parts(); const rows = 7; const cols = 13; const L = 3.0; const at = (i: number, j: number): readonly [number, number, number] => {
    const t = (i / (cols - 1)) * 2 - 1; const w = 0.66 * Math.pow(1 - Math.pow(Math.abs(t * (t < 0 ? 0.82 : 1)), 2.6), 0.6); const s = (j / (rows - 1)) * 2 - 1; const deep = 0.52 + 0.16 * t * t;
    return [Math.sin(s * 1.35) / Math.sin(1.35) * w, (1 - Math.cos(s * 1.35)) / (1 - Math.cos(1.35)) * deep + 0.1 * t * t, t * L / 2];
  };
  for (let i = 0; i + 1 < cols; i++) for (let j = 0; j + 1 < rows; j++) {
    d.paint(j === 0 || j === rows - 2 ? '#b8452f' : j % 2 ? '#e9e2d2' : '#dcd3bf');
    const [a, b, c, e] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
    for (const q of [[a, b, c], [b, e, c], [a, c, b], [b, c, e]] as const) {
      const n = new Vector3(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]).cross(new Vector3(q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2])).normalize();
      d.tri('driftwood', [...q[0], ...q[1], ...q[2]], [n.x, n.y, n.z], [q[0][2], q[0][1], q[1][2], q[1][1], q[2][2], q[2][1]]);
    }
  }
  d.paint('#8a6a45'); for (const z of [-0.6, 0.35]) box(d, 'driftwood', 0, 0.36, z, 1.06, 0.06, 0.26, 0, 0.015);
  beam(d, 'driftwood', [-0.36, 0.5, -1.3], [-0.3, 0.52, 1.35], 0.06, 0.06, 0.02); beam(d, 'driftwood', [-0.38, 0.5, 1.2], [-0.4, 0.53, 1.7], 0.18, 0.035, 0.01);
  const boat = solidOf(d, 'tide:boat', materials);
  // a buoy with its cage
  const by = new Parts(); by.paint('#b8452f'); lathe(by, 'sailcloth', [[0.001, -0.34], [0.34, -0.26], [0.42, 0], [0.34, 0.22], [0.12, 0.32], [0.001, 0.32]], { segments: 16 }); by.paint('#ece7da'); lathe(by, 'sailcloth', [[0.425, -0.05], [0.44, 0.03], [0.425, 0.11]], { segments: 16 }); by.paint(null);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; beam(by, 'rail_iron', [Math.sin(a) * 0.2, 0.28, Math.cos(a) * 0.2], [Math.sin(a) * 0.09, 0.86, Math.cos(a) * 0.09], 0.035, 0.035, 0.01); } box(by, 'glass_warm', 0, 0.8, 0, 0.17, 0.2, 0.17, 0, 0.03);
  const buoy = solidOf(by, 'tide:buoy', materials);

  // the water: one sheet over the chamber's floor, waves and the bore's front in the vertex stage, foam where it breaks and round whoever stands in it
  const time = uf('ewaTideTime'); const level = uf('ewaTideLevel', LOW); const front = uf('ewaTideFront', -12); const churn = uf('ewaTideChurn');
  const a0 = uv3('ewaTideA', 0, -50, 0); const b0 = uv3('ewaTideB', 0, -50, 0);
  const g = new PlaneGeometry(19, 14.7, 96, 76); g.rotateX(-Math.PI / 2);
  const w = new MeshStandardNodeMaterial(); w.transparent = true; w.depthWrite = true;
  const waves = (q: V3): F => N(sin(q.x.mul(1.1).add(time.mul(1.5))).mul(0.026).add(sin(q.z.mul(1.7).sub(time.mul(1.9)).add(q.x.mul(0.6))).mul(0.022)).add(mx_noise_float(vec3(q.x.mul(0.9), time.mul(0.5), q.z.mul(0.9))).mul(0.05)));
  const bore = (q: V3): F => { const s = q.z.add(sin(q.x.mul(0.9)).mul(0.35)).sub(front); return N(exp(s.mul(s).mul(-2.6)).mul(0.5).mul(churn)); };
  // before the front the floor is still dry: the sheet is held under it
  const q0 = N3(positionGeometry); const behind = smoothstep(0.5, -0.6, q0.z.add(sin(q0.x.mul(0.9)).mul(0.35)).sub(front));
  w.positionNode = vec3(q0.x, mix(float(LOW), level, behind).add(waves(q0).mul(behind)).add(bore(q0)), q0.z);
  const vq = varying(q0); const vb = varying(bore(q0)); const vk = varying(behind);
  const wash = (c: V3, r: F): F => { const dd = length(vq.xz.sub(vec2(c.x, c.z))); return N(smoothstep(0.24, 0, abs(dd.sub(r.add(sin(time.mul(2.4)).mul(0.05))))).mul(0.75).add(smoothstep(0.5, 0.1, abs(dd.sub(r.add(0.35)))).mul(0.18))); };
  const seam = Fn(() => {
    const n = mx_noise_float(vec3(vq.x.mul(2.2), time.mul(0.35), vq.z.mul(2.2))); const lace = smoothstep(0.09, 0.0, abs(n)).mul(smoothstep(-0.25, 0.5, mx_noise_float(vec3(vq.x.mul(0.6), 3, vq.z.mul(0.6).add(time.mul(0.12))))));
    const crest = smoothstep(0.3, 0.52, vb.add(n.mul(0.16)));
    const curb = smoothstep(0.3, 0, abs(length(vq.xz).sub(3.75))).mul(smoothstep(-0.2, 0.25, n)).mul(0.5);
    return lace.mul(0.55).add(crest).add(curb).add(wash(N3(a0), N(a0.y))).add(wash(N3(b0), N(b0.y))).clamp(0, 1);
  });
  const foam = N(seam()).toVar();
  const look = normalize(cameraPosition.sub(positionWorld)); const flat = normalize(cross(dFdx(positionView), dFdy(positionView)));
  const rip = vec3(mx_noise_float(vec3(vq.x.mul(3.4), time.mul(0.8), vq.z.mul(3.4))), mx_noise_float(vec3(vq.z.mul(3.4), time.mul(0.8).add(9), vq.x.mul(3.4))), 0).mul(0.16);
  w.normalNode = normalize(flat.add(rip));
  w.colorNode = Fn(() => { const f = foam; const deep = mix(vec3(0.028, 0.19, 0.23), vec3(0.01, 0.085, 0.13), smoothstep(-0.2, 0.3, vq.z.mul(-0.05))); return vec4(mix(deep.add(vec3(0.05, 0.2, 0.2).mul(vb)), vec3(0.86, 0.93, 0.94), f), mix(float(0.74), float(0.94), f).mul(smoothstep(0.02, 0.4, vk))); })();
  w.roughnessNode = mix(float(0.09), float(0.7), foam); w.metalnessNode = float(0);
  w.emissiveNode = vec3(0.05, 0.13, 0.15).mul(pow(oneMinus(max(dot(vec3(0, 1, 0), look), 0)), 4)).mul(0.5);
  w.mrtNode = overlayMrt(false); w.name = 'ewa:hall-tide'; w.userData = { ewaClass: 'prop' }; ownProgram(w);
  const water = new Mesh(g, w); water.name = 'ewa:hall:tide:water'; water.frustumCulled = false; water.receiveShadow = true; water.renderOrder = 5;

  // the breaker: a wall of water from bench to bench, its lip curling over the leader
  const U = 72; const V = 20; const pos: number[] = []; const uvs: number[] = []; const idx: number[] = [];
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { pos.push((i / U) * 17.4 - 8.7, j / V, 0); uvs.push(i / U, j / V); if (i < U && j < V) { const o = i * (V + 1) + j; idx.push(o, o + V + 1, o + 1, o + 1, o + V + 1, o + V + 2); } }
  const bg = new BufferGeometry(); bg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); bg.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length), 3)); bg.setAttribute('duv', new BufferAttribute(new Float32Array(uvs), 2)); bg.setIndex(idx);
  const wall = uf('ewaTideWall'); const m = new MeshStandardNodeMaterial(); m.transparent = true; m.side = DoubleSide;
  { const q = N3(positionGeometry); const t = q.y; const swell = mx_noise_float(vec3(q.x.mul(0.45), time.mul(0.35), 2)).mul(0.22).add(sin(q.x.mul(0.5).add(time.mul(0.6))).mul(0.07)).add(1);
    const H = wall.mul(swell).mul(3.5).mul(smoothstep(8.9, 6.2, abs(q.x)).mul(0.45).add(0.55));
    // up the hollow face, over at the top: the lip hangs forward
    const an = t.mul(2.45); const y = H.mul(sin(an.mul(0.72)).mul(1.02)); const z = cos(an).mul(-0.9).add(0.9).mul(H).mul(0.36).sub(t.mul(0.35)).sub(6.3);
    m.positionNode = vec3(q.x, y.add(mx_noise_float(vec3(q.x.mul(2.2), t.mul(4).sub(time.mul(2)), 5)).mul(0.07).mul(wall)).sub(0.15), z);
    const vt = varying(attribute('duv', 'vec2') as unknown as Node<'vec2'>); const vx = varying(q.x);
    const run = mx_noise_float(vec3(vx.mul(1.5), vt.y.mul(3.2).sub(time.mul(1.4)), 7)); const streak = smoothstep(0.16, 0.42, run.mul(0.6).add(mx_noise_float(vec3(vx.mul(5), vt.y.mul(2).sub(time.mul(1.7)), 1)).mul(0.4)));
    const lip = smoothstep(0.7, 0.98, vt.y.add(run.mul(0.12))); const f2 = max(streak.mul(0.5), lip).clamp(0, 1);
    const n2 = normalize(cross(dFdx(positionView), dFdy(positionView)));
    m.normalNode = n2;
    m.colorNode = vec4(mix(mix(vec3(0.012, 0.11, 0.15), vec3(0.06, 0.38, 0.4), smoothstep(0.15, 0.85, vt.y)), vec3(0.88, 0.95, 0.96), f2), mix(float(0.88), float(0.97), f2).mul(smoothstep(0.02, 0.15, wall)));
    m.roughnessNode = mix(float(0.12), float(0.75), f2); m.metalnessNode = float(0);
    m.emissiveNode = vec3(0.03, 0.2, 0.2).mul(smoothstep(0.35, 0.9, vt.y)).mul(oneMinus(f2)).mul(0.6);
    m.mrtNode = overlayMrt(false); m.name = 'ewa:hall-breaker'; m.userData = { ewaClass: 'prop' }; ownProgram(m); }
  const breaker = veilMesh('tide:breaker', bg, m, 4); breaker.layers.set(0);

  root.add(body, boat, buoy, water, breaker);
  const light = lit({ exposure: 0.84, day: 0.88, vignette: 0.26, r: 0.7, g: 0.9, b: 1 });
  let high = false; let at0 = LOW; let sprayIn = 0; let mistIn = 0;
  const comeIn = (): void => { high = true; front.value = -9; churn.value = 1; sprayIn = 0; };

  return {
    kind: 'tide', root, light,
    reset() { high = false; at0 = LOW; level.value = LOW; front.value = -12; churn.value = 0; wall.value = 0; sprayIn = 0; mistIn = 0; },
    sync(n: HallNow) { if (n.hot !== high) { if (n.hot) { high = true; front.value = 9; at0 = HIGH; level.value = HIGH; } else high = false; } },
    beat(b: HallBeat) {
      if (b.cue === 'open') { high = false; }
      if (b.cue === 'on') { comeIn(); host.shake(0.14, 900); host.cheer(0.6); }
      if (b.cue === 'off') high = false;
    },
    frame(dt, clock, rise, power) {
      time.value = clock % 1000;
      body.position.y = boat.userData['y0'] = -3.2 * (1 - rise);
      // in: the front runs the length of the hall in a second and a half and the water stands behind it; out: it sinks away
      if (high && front.value < 9) { front.value += dt * 11.5; churn.value = Math.max(0, 1 - Math.max(0, front.value - 2) / 7); if ((sprayIn -= dt) <= 0) { sprayIn = 0.07; if (front.value < 3.4) host.burst(spray, Math.sin(clock * 31) * 5 - 1, 0.4, front.value, 200); } }
      at0 = ease(at0, high ? HIGH : LOW, high ? 6 : 0.85, dt); level.value = at0 * rise + LOW * (1 - rise);
      if (!high && at0 < LOW + 0.03) front.value = -12;
      water.visible = level.value > LOW + 0.03;
      const a = host.body(0); const b = host.body(1);
      a0.value.set(a.at.x, a.shown ? a.radius * 0.86 : -50, a.at.z); b0.value.set(b.at.x, b.shown ? b.radius * 0.86 : -50, b.at.z);
      // the dinghy and the buoy ride it; at low water they lie where it left them
      const aflo = Math.max(0, Math.min(1, (at0 - 0.02) / 0.2)) * (front.value > -5 ? 1 : 0); const bob = Math.sin(clock * 1.5) * 0.035;
      boat.position.set(-6.15, (0.18 + (at0 - 0.12) * aflo + bob * aflo) * 1 - 3 * (1 - rise), -2.4 + 0.1 * Math.sin(clock * 0.7) * aflo);
      boat.rotation.set(0.05 * Math.sin(clock * 1.2) * aflo, 0.5 + 0.1 * Math.sin(clock * 0.5) * aflo, 0.46 * (1 - aflo) + 0.07 * Math.sin(clock * 1.6) * aflo);
      buoy.position.set(4.9, 0.28 + (at0 + 0.05) * aflo + bob * 1.4 * aflo - 3 * (1 - rise), -3.7); buoy.rotation.set(0.9 * (1 - aflo) + 0.1 * Math.sin(clock * 1.9) * aflo, 0, 0.14 * Math.sin(clock * 1.35) * aflo);
      wall.value = ease(wall.value, power > 0.3 ? rise : 0, power > 0.3 ? 1.5 : 3, dt); breaker.visible = wall.value > 0.02;
      if (wall.value > 0.5 && (mistIn -= dt) <= 0) { mistIn = 0.8; host.burst(drizzle, 0, 0, -4.6, 900); }
      light.exposure = 0.86 - 0.08 * aflo - 0.08 * power; light.tint = 0.22 + 0.2 * aflo + 0.2 * power; light.day = 0.88 - 0.13 * power; light.gain = 1 + 0.3 * power;
    },
    dispose() { freeSet(root, materials); },
  };
};
