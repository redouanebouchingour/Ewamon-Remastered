/**
 * Karn's forge (core rule `forge`): the furnace his father built stands open-mouthed behind him, with channels run from it under the
 * ring. The floor is the gauge: iron runs one third further along the channels with every Fire hit and glows the brighter for it, Water
 * draws it back. At full heat the furnace flares, jets stand up round the curb and the air is all embers; quenched, it goes up in steam.
 * From the turning point on the ladle over the furnace pours and never stops.
 */
import { BufferAttribute, CylinderGeometry, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry, RingGeometry, Vector3 } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { Fn, abs, atan, attribute, cos, exp, float, fract, length, max, min, mix, mx_noise_float, positionGeometry, sin, smoothstep, step, uv, varying, vec3, vec4, pow2 } from 'three/tsl';
import { Parts, beam, box, lathe, trs } from '../../../zone/geo.js';
import { PH, recipe } from '../../signatureKit.js';
import { ease, freeSet, lit, ownProgram, solidOf, uf, veil, veilMesh, type HallBeat, type HallFactory, type HallNow } from '../hallSet.js';

type V3 = Node<'vec3'>; type F = Node<'float'>;
const N3 = (x: unknown): V3 => x as V3; const N = (x: unknown): F => x as F;
/** The furnace: where it stands, turned a little to the lens. */
const AT = [-3.1, -6.5, 0.36] as const;
const HEAT = 3; const JETS = 7;

const embers = recipe('hall_embers', [PH({ motion: 'rise', anchor: 'to', count: 60, color: '#ff8a2e', color2: '#ffd98a', shape: 'pixel', size: 0.055, sizeEnd: 0.3, lifeMs: 2600, spreadMs: 1800, radius: 5, height: 0.1, speed: 0.7, gravity: -0.7, swirl: 0.3, intensity: 2.4 })], 0);
const roar = recipe('hall_roar', [
  PH({ motion: 'burst', anchor: 'to', count: 170, color: '#ffb347', color2: '#ff4a12', shape: 'pixel', size: 0.12, sizeEnd: 0.2, lifeMs: 1300, spreadMs: 220, speed: 6.5, gravity: 1.2, height: 1.4, intensity: 3 }),
], 0.9);
const steam = recipe('hall_steam', [PH({ motion: 'rise', anchor: 'to', count: 70, color: '#dfe6ea', size: 0.7, sizeEnd: 2.6, lifeMs: 1700, spreadMs: 500, radius: 3.2, height: 0.05, speed: 1.4, gravity: -0.8, drag: 1.2, intensity: 0.32 })], 0);

export const forge: HallFactory = ({ materials, host }) => {
  const root = new Group(); root.name = 'ewa:hall:forge';
  const p = new Parts(); const M = trs(AT[0], 0, AT[1], AT[2]);
  // the furnace: a stepped stack of black stone and brick, banded in iron, its mouth an arch 2.2 m wide
  box(p, 'cinder_basalt', 0, -0.2, 0, 5.2, 0.5, 2.2, 0, 0.08, M);
  for (const s of [-1, 1]) { box(p, 'forge_brick', s * 1.75, 0.3, 0, 1.3, 2.7, 1.8, 0, 0.07, M); box(p, 'cinder_basalt', s * 2.2, 0.3, 0.42, 0.5, 3.1, 1.5, 0, 0.07, M); box(p, 'rivet_iron', s * 1.75, 1.35, 0.03, 1.42, 0.16, 1.86, 0, 0.02, M); }
  box(p, 'forge_brick', 0, 2.55, -0.05, 4.7, 1.15, 1.8, 0, 0.07, M);
  box(p, 'rivet_iron', 0, 3.2, 0, 4.86, 0.18, 1.94, 0, 0.02, M);
  box(p, 'cinder_basalt', 0, 3.7, -0.1, 3.4, 0.7, 1.6, 0, 0.07, M);
  box(p, 'forge_brick', 0, 4.4, -0.2, 2.3, 1.5, 1.3, 0, 0.07, M);
  box(p, 'rivet_iron', 0, 5.75, -0.2, 2.6, 0.2, 1.6, 0, 0.03, M);
  for (let i = 0; i < 9; i++) { const a = ((i - 4) / 4) * 1.35; box(p, 'cinder_basalt', Math.sin(a) * 1.28, 1.34 + Math.cos(a) * 1.18, 0.78, 0.46, 0.42, 0.42, 0, 0.05, M); }
  // the bellows at either side, and the tools leaning there
  for (const s of [-1, 1]) {
    beam(p, 'charred_timber', [s * 3.0, 0, 0.7], [s * 3.0, 1.6, 0.7], 0.16, 0.16, 0.03, undefined, M);
    beam(p, 'charred_timber', [s * 3.0, 1.5, 0.7], [s * 2.3, 1.1, 1.4], 0.1, 0.1, 0.02, undefined, M);
    lathe(p, 'charred_timber', [[0.001, 0], [0.5, 0], [0.56, 0.1], [0.4, 0.28], [0.56, 0.46], [0.4, 0.64], [0.52, 0.8], [0.001, 0.86]], { segments: 14 }, trs(s * 3.0, 0.0, 1.35).premultiply(M));
  }
  // the ladle on its beam: it waits full over the furnace's shoulder until the turning point
  beam(p, 'rivet_iron', [-2.6, 4.3, 0.5], [2.6, 4.3, 0.5], 0.2, 0.24, 0.03, undefined, M);
  for (const s of [-1, 1]) beam(p, 'rivet_iron', [s * 2.5, 0, 0.6], [s * 2.5, 4.3, 0.5], 0.18, 0.18, 0.03, undefined, M);
  // the nozzles round the curb
  const jets: [number, number][] = [];
  for (let i = 0; i < JETS; i++) { const a = Math.PI + (i - (JETS - 1) / 2) * 0.55 + 0.35; const x = Math.sin(a) * 4.25; const z = Math.cos(a) * 4.25; jets.push([x, z]); lathe(p, 'rivet_iron', [[0.001, -0.1], [0.3, -0.1], [0.3, 0.1], [0.19, 0.16], [0.19, 0.3], [0.12, 0.3], [0.12, 0.12], [0.001, 0.12]], { segments: 12, smooth: false }, trs(x, 0, z)); }
  const body = solidOf(p, 'forge:body', materials);
  const ladleParts = new Parts();
  lathe(ladleParts, 'anvil_black', [[0.001, -0.78], [0.42, -0.74], [0.6, -0.4], [0.66, 0.1], [0.58, 0.1], [0.5, -0.36], [0.001, -0.6]], { segments: 18 });
  box(ladleParts, 'rivet_iron', -0.68, -0.1, 0, 0.1, 0.62, 0.12, 0, 0.02); box(ladleParts, 'rivet_iron', 0.68, -0.1, 0, 0.1, 0.62, 0.12, 0, 0.02);
  const ladle = solidOf(ladleParts, 'forge:ladle', materials); const pivot = new Vector3(1.15, 3.75, 0.95).applyMatrix4(M); ladle.position.copy(pivot); ladle.rotation.y = AT[2];

  const time = uf('ewaForgeTime'); const heat = uf('ewaForgeHeat'); const flare = uf('ewaForgeFlare'); const mouth = uf('ewaForgeMouth'); const pour = uf('ewaForgePour'); const wet = uf('ewaForgeWet');
  const fire = (q: V3, hot: F): V3 => {
    const n = mx_noise_float(q).mul(0.6).add(mx_noise_float(q.mul(2.3)).mul(0.35)).mul(0.5).add(0.5);
    const k = N(n.mul(hot).clamp(0, 1.4));
    return N3(mix(mix(vec3(0.03, 0.004, 0.002), vec3(1.6, 0.18, 0.01), smoothstep(0.18, 0.55, k)), vec3(3.1, 1.15, 0.16), smoothstep(0.55, 1.15, k)));
  };
  // the fire behind the mouth
  const inside = new MeshBasicNodeMaterial(); inside.fog = false;
  { const u = varying(uv()); inside.colorNode = vec4(fire(N3(vec3(u.x.mul(3.2), u.y.mul(2.6).sub(time.mul(1.5)), time.mul(0.35))), N(mouth.mul(float(1.5).sub(u.y.mul(0.75))))), 1); }
  inside.name = 'ewa:hall-furnace'; inside.userData = { ewaClass: 'emissive' }; ownProgram(inside);
  const mouthMesh = new Mesh(new PlaneGeometry(2.4, 2.4), inside); mouthMesh.position.set(0, 1.45, 0.05).applyMatrix4(M); mouthMesh.rotation.y = AT[2];

  // the channels: six that run in from the furnace's side and round; `heat` is how far the iron has come
  const chan = veil('forge-floor', false, false); chan.polygonOffset = true; chan.polygonOffsetFactor = -3; chan.polygonOffsetUnits = -3;
  { const g = N3(positionGeometry); const v = varying(g);
    chan.colorNode = Fn(() => {
      const r = length(v.xz); const a = atan(v.x, v.z.negate()).add(0.45);
      // a ring main, a small ring, spokes between them that bend a little
      const jag = mx_noise_float(vec3(v.x.mul(1.4), 0, v.z.mul(1.4))).mul(0.09);
      const lane = (x: F, w: number): F => N(smoothstep(w, w * 0.45, abs(x)));
      const main = lane(N(r.sub(3.12).add(jag.mul(0.4))), 0.115); const small = lane(N(r.sub(1.5).add(jag)), 0.1);
      const spoke = lane(N(abs(fract(a.div(Math.PI * 2).mul(6).add(jag.mul(0.6))).sub(0.5)).mul(r)), 0.1).mul(step(1.45, r)).mul(step(r, 3.15));
      const cut = max(max(main, small), spoke).clamp(0, 1);
      // it comes from the far side: along the ring main, then in through the spokes, then the small ring
      const way = mix(abs(fract(a.div(Math.PI * 2).add(0.5)).sub(0.5)).mul(2).mul(0.33), mix(float(0.36), float(0.66), smoothstep(3.1, 1.6, r)), step(r, 2.98)).add(step(r, 1.62).mul(0.05).mul(float(1).add(a.mul(0.6))));
      const come = smoothstep(0.02, -0.05, way.sub(heat.mul(1.02))); const tip = exp(pow2(way.sub(heat.mul(1.02)).mul(24)).negate()).mul(step(0.02, heat));
      const glow = fire(N3(vec3(v.x.mul(2.6), time.mul(0.55), v.z.mul(2.6))), N(float(0.8).add(flare.mul(0.3)).add(heat.mul(0.15))));
      const bed = vec3(0.012, 0.01, 0.01);
      const spill = smoothstep(0.55, 0.0, r.sub(3.12).abs()).mul(0.3).mul(come);
      const c = mix(bed, glow.add(vec3(1.4, 0.5, 0.08).mul(tip)), come); const al = max(cut.mul(0.94), spill.mul(0.5).mul(heat)).mul(smoothstep(3.42, 3.3, r));
      return vec4(mix(vec3(1.4, 0.25, 0.02), c, smoothstep(0.1, 0.5, cut)), al);
    })(); }
  const fg = new RingGeometry(0.02, 3.45, 72, 6); fg.rotateX(-Math.PI / 2); fg.translate(0, 0.075, 0);
  const floorMesh = veilMesh('forge:floor', fg, chan, 6);

  // the jets: columns of flame, all in one draw; each stands on its own nozzle
  const col = new CylinderGeometry(0.2, 0.15, 1, 14, 12, true); col.translate(0, 0.5, 0);
  const jp: number[] = []; const js: number[] = []; const ji: number[] = []; const cp = col.getAttribute('position'); const ci = col.getIndex()!;
  jets.forEach(([x, z], i) => { const o = jp.length / 3; for (let k = 0; k < cp.count; k++) { jp.push(cp.getX(k), cp.getY(k), cp.getZ(k)); js.push(x, i, z); } for (let k = 0; k < ci.count; k++) ji.push(o + ci.getX(k)); });
  col.setAttribute('position', new BufferAttribute(new Float32Array(jp), 3)); col.setAttribute('normal', new BufferAttribute(new Float32Array(jp.length), 3)); col.setAttribute('spot', new BufferAttribute(new Float32Array(js), 3)); col.setIndex(ji); col.deleteAttribute('uv');
  const flameMat = veil('forge-jets', true);
  { const q = N3(positionGeometry); const s = N3(attribute('spot', 'vec3'));
    const gust = mx_noise_float(vec3(time.mul(3.1), s.y.mul(4), 0)).mul(0.3).add(0.85); const h = flare.mul(gust).mul(2.7);
    const lick = mx_noise_float(vec3(q.x.mul(5), q.y.mul(3).sub(time.mul(6)), s.y.mul(3))).mul(q.y).mul(0.42);
    const wide = sin(q.y.mul(2.7).add(0.35)).mul(1.5).add(0.25);
    flameMat.positionNode = vec3(q.x.mul(wide).add(lick).add(s.x), q.y.mul(h).add(0.28), q.z.mul(wide).add(lick.mul(0.7)).add(s.z));
    const vq = varying(vec3(q.x, q.y, s.y)); const va = varying(atan(q.x, q.z));
    flameMat.colorNode = Fn(() => {
      const n = mx_noise_float(vec3(cos(va).mul(2), vq.y.mul(3.4).sub(time.mul(7)), sin(va).mul(2).add(vq.z))).mul(0.5).add(0.5);
      const a = smoothstep(vq.y.mul(0.95), vq.y.mul(0.95).add(0.35), n.add(0.22)).mul(smoothstep(1, 0.7, vq.y)).mul(min(flare.mul(2), 1));
      return vec4(mix(vec3(1.5, 0.2, 0.012), vec3(2.6, 1.05, 0.2), smoothstep(0.6, 0.05, vq.y)), a.mul(0.62));
    })(); }
  const jetMesh = veilMesh('forge:jets', col, flameMat, 11);

  // the pour: a thread of iron from the ladle into the channel's head
  const streamG = new CylinderGeometry(0.13, 0.19, 3.6, 12, 14, true); streamG.translate(0, -1.8, 0);
  const streamM = veil('forge-pour', false);
  { const v = varying(N3(positionGeometry)); streamM.positionNode = N3(positionGeometry).add(vec3(mx_noise_float(vec3(0, positionGeometry.y.sub(time.mul(-4)), 1)).mul(0.045), 0, 0));
    streamM.colorNode = Fn(() => { const d = v.y.div(-3.6); const n = mx_noise_float(vec3(v.x.mul(9), v.y.mul(2).add(time.mul(9)), v.z.mul(9))).mul(0.5).add(0.5); return vec4(mix(vec3(2.4, 0.5, 0.04), vec3(3.6, 1.7, 0.35), n), step(d, pour.mul(1.02)).mul(step(0.01, pour))); })(); }
  const stream = veilMesh('forge:pour', streamG, streamM, 10); stream.position.copy(pivot).add(new Vector3(-0.42, -0.1, 0.42));

  root.add(body, ladle, mouthMesh, floorMesh, jetMesh, stream);
  const light = lit({ exposure: 0.76, day: 0.68, vignette: 0.34, r: 1, g: 0.56, b: 0.26 });
  let level = 0; let burning = false; let ember = 0; let drip = 0;

  return {
    kind: 'forge', root, light,
    reset() { level = 0; burning = false; ember = 0; drip = 0; for (const u of [heat, flare, mouth, pour, wet]) u.value = 0; ladle.rotation.z = 0; },
    sync(n: HallNow) { burning = n.hot; level = n.hot ? HEAT : n.clock; },
    beat(b: HallBeat) {
      if (b.cue === 'open') { level = 0; burning = false; }
      if (b.cue === 'step') { level = b.n; if (b.n > 0) host.burst(roar, AT[0] + 0.5, 0.2, AT[1] + 1.4, 500); }
      if (b.cue === 'on') { burning = true; level = HEAT; host.burst(roar, AT[0] + 0.5, 0.4, AT[1] + 1.4, 900); host.shake(0.2, 700); host.cheer(0.7); }
      if (b.cue === 'off') { burning = false; level = 0; wet.value = 1; host.burst(steam, 0, 0, 0, 1000); host.burst(steam, AT[0], 0.4, AT[1] + 1.4, 1000); host.cheer(0.6); }
    },
    frame(dt, clock, rise, power) {
      time.value = clock % 1000; root.position.y = -6.1 * (1 - rise);
      const quench = wet.value > 0.02;
      heat.value = ease(heat.value, level / HEAT, quench ? 6 : 1.9, dt);
      wet.value = Math.max(0, wet.value - dt * 1.4);
      flare.value = ease(flare.value, burning ? 1 : 0.16 * power, burning ? 4 : 7, dt); jetMesh.visible = flare.value > 0.02;
      mouth.value = ease(mouth.value, (0.62 + 0.14 * level + (burning ? 0.5 : 0) + 0.25 * power) * (1 - 0.7 * wet.value), 4, dt);
      ladle.rotation.z = ease(ladle.rotation.z, power > 0.3 ? 0.62 : 0, 2.2, dt);
      pour.value = ease(pour.value, ladle.rotation.z > 0.45 ? 1 : 0, 3, dt); stream.visible = pour.value > 0.02;
      if (pour.value > 0.8 && (drip -= dt) <= 0) { drip = 0.75; host.burst(roar, stream.position.x, 0.1, stream.position.z, 260); }
      if ((ember -= dt) <= 0) { ember = burning ? 0.75 : 2.6 - 1.3 * power; host.burst(embers, -1, 0, -2, 1500); }
      const flick = host.calm ? 0 : 0.035 * Math.sin(clock * 17) * Math.sin(clock * 9.1);
      light.exposure = 0.78 + 0.05 * flare.value - 0.05 * power + flick; light.tint = 0.3 + 0.12 * level + 0.25 * flare.value; light.day = 0.68 - 0.12 * power; light.gain = 1.35 + 0.35 * flare.value + flick * 3;
    },
    dispose() { freeSet(root, materials); },
  };
};
