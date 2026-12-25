/**
 * A ring somebody made at the anvil of Cinderhold (SPEC §3.31; content `ringCode`: `s303031` = the metal, a mark on each of five places, the temper), as the geometry
 * that goes round an orb's gem, hangs on the rail and lies on the anvil. The five places go from the crown to the foot, the three between them left and right
 * alike, so whatever somebody strikes comes out as a design. A mark reads by its outline first (horns stand off the rim, wraps thicken it, studs dot it, notches
 * bite into it) and by the temper's colour second.
 */
import { BoxGeometry, Color, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three/webgpu';
import type { BufferGeometry } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TYPE_COLORS, isTypeName } from '../sprites/typeColors.js';
import { RING_R, TUBE_R, U, part, rimCone } from './orbParts.js';

/** What a ring looks like; a null mark = nothing struck there yet. Mirrors content `RingLook`. */
export interface OrbRingLook { readonly metal: string; readonly marks: readonly (number | null)[]; readonly temper: string }

/** Each metal: the ring, its shade (cuts, seams) and its shine (the rim's edge). */
export const RING_METAL: Readonly<Record<string, readonly [string, string, string]>> = Object.freeze({
  c: ['#b5693f', '#6a371f', '#d98f62'],
  i: ['#3f414b', '#191a20', '#6d7180'],
  s: ['#a4acb9', '#545c69', '#dfe4ec'],
  b: ['#cfa246', '#7c5a1c', '#f0d08a'],
});

/** Where the five places lie on the rim (rad from +x, counter-clockwise from the front): one or two each. */
const PLACES: readonly (readonly number[])[] = [[90], [38, 142], [-2, 182], [-42, 222], [-90]].map((p) => p.map((d) => (d * Math.PI) / 180));

const _t = new Color();
const _m = new Color();
/** The temper's colour on this metal: the type's own, with a third of the metal in it. */
export function temperHex(metal: string, temper: string): string {
  _t.set(isTypeName(temper) ? TYPE_COLORS[temper] : '#ffffff'); _m.set(RING_METAL[metal]?.[2] ?? '#ffffff');
  return `#${_t.lerp(_m, 0.28).getHexString()}`;
}

/** Something on the rim at angle `a`: built upright at the origin (+y = out), moved out by `out` from the tube's middle. */
function onRim(g: BufferGeometry, a: number, out: number, z = 0): BufferGeometry {
  return g.translate(0, out, z).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * RING_R, Math.sin(a) * RING_R, 0);
}

function markParts(mark: number, a: number, metal: readonly [string, string, string], tint: string): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  switch (mark) {
    case 0:
      // notches: three cuts right round the tube
      for (const o of [-0.17, 0, 0.17]) out.push(part(onRim(new BoxGeometry(U * 0.05, TUBE_R * 2.12, TUBE_R * 2.12), a + o, 0), metal[1]));
      break;
    case 1:
      // studs: a big one on the rim, two on each face
      out.push(part(onRim(new SphereGeometry(U * 0.115, 8, 6), a, TUBE_R * 0.98), tint, 0.08));
      for (const z of [1, -1]) for (const o of [-0.17, 0.17]) out.push(part(onRim(new SphereGeometry(U * 0.082, 7, 5), a + o, 0, z * TUBE_R * 0.9), tint, 0.08));
      break;
    case 2:
      // wraps: three turns of another wire
      for (const [o, hex] of [[-0.15, metal[2]], [0, tint], [0.15, metal[2]]] as const) {
        const g = new TorusGeometry(TUBE_R * 1.1, U * 0.058, 5, 14).rotateY(Math.PI / 2 + 0.22);
        out.push(part(onRim(g, a + o, 0), hex, hex === tint ? 0.08 : 0));
      }
      break;
    default: {
      // a horn that sweeps up: its base in the metal, its point tempered
      const up = Math.cos(a) * 0.55; const h = U * (Math.abs(Math.cos(a)) < 0.1 ? 0.5 : 0.42);
      out.push(part(onRim(new CylinderGeometry(U * 0.1, U * 0.135, U * 0.09, 8), a, TUBE_R * 0.95), metal[2]));
      out.push(rimCone(a, U * 0.1, h, Math.sin(a) < -0.5 && Math.abs(Math.cos(a)) > 0.1 ? 0 : up, tint, 0.12));
    }
  }
  return out;
}

/** The ring as one geometry. */
export function orbRingGeometry(look: OrbRingLook): BufferGeometry {
  const metal = RING_METAL[look.metal] ?? RING_METAL.c!; const tint = temperHex(look.metal, look.temper);
  const parts: BufferGeometry[] = [
    part(new TorusGeometry(RING_R, TUBE_R, 10, 40), metal[0]),
    ...[1, -1].map((s) => part(new TorusGeometry(RING_R - TUBE_R * 0.95, U * 0.055, 6, 32).translate(0, 0, s * TUBE_R * 0.35), '#211e29')),
    part(new TorusGeometry(RING_R + TUBE_R, U * 0.022, 4, 40), metal[2]),
  ];
  look.marks.forEach((m, i) => { if (m !== null) for (const a of PLACES[i] ?? []) parts.push(...markParts(m, a, metal, tint)); });
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  if (g === null) throw new Error('@ewa/render: a ring did not merge');
  return g;
}

/** A place's angle(s) on the rim, for whoever strikes it (rad). */
export function ringPlaceAngles(place: number): readonly number[] { return PLACES[place] ?? []; }

const TEMPERS = 'Normal Fire Water Grass Electric Ice Fighting Poison Ground Flying Psychic Bug Rock Ghost Dragon Dark Steel Fairy Cosmic'.split(' ');
/** Reads a ring's code (content `ringLook` is the rule; the client's tests hold the two together). Null = the shop's ring. */
export function readRingCode(code: string): OrbRingLook | null {
  const m = /^([cisb])([0-3]{5})([0-9a-i])$/.exec(code);
  return m === null ? null : { metal: m[1]!, marks: [...m[2]!].map(Number), temper: TEMPERS[parseInt(m[3]!, 36)]! };
}
