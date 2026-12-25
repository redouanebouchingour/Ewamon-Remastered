/**
 * What an orb is put together from (`thrownOrb.ts`, `orbRing.ts`): the ring's tube, the cut gem and the small parts on them, each a non-indexed geometry with a
 * colour and a glow per vertex, so everything on an orb is one draw of one material.
 */
import {
  Color, ConeGeometry, DodecahedronGeometry, Float32BufferAttribute, Quaternion, TorusGeometry, Vector3,
} from 'three/webgpu';
import type { BufferGeometry } from 'three/webgpu';

/** The orb's outer radius (m): big enough to read from the diorama camera. */
export const ORB_RADIUS_M = 0.26;

/** The ring's tube centre radius and tube radius, the gem's radius (the whole orb fits in `ORB_RADIUS_M`). */
export const U = ORB_RADIUS_M / 1.14;
export const RING_R = U * 0.9;
export const TUBE_R = U * 0.24;
export const GEM_R = U * 0.8;
/** how far (m) the gem lifts out at `open` = 1, and how much it grows */
export const GEM_LIFT = U * 0.95;
export const GEM_GROW = 0.22;

const _c = new Color();
const _hsl = { h: 0, s: 0, l: 0 };
const _n = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _q0 = new Quaternion();
const LIGHT = new Vector3(-0.45, 0.75, 0.5).normalize();

/** A non-indexed part with only position, normal, color and ewaGlow (merge needs the same attributes). */
export function part(g: BufferGeometry, hex: string, glow = 0): BufferGeometry {
  const p = g.index !== null ? g.toNonIndexed() : g;
  if (g !== p) g.dispose();
  for (const k of Object.keys(p.attributes)) if (k !== 'position' && k !== 'normal') p.deleteAttribute(k);
  if (p.getAttribute('normal') === undefined) p.computeVertexNormals();
  const n = p.getAttribute('position').count;
  const col = new Float32Array(n * 3); const gl = new Float32Array(n);
  _c.set(hex);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; gl[i] = glow; }
  p.setAttribute('color', new Float32BufferAttribute(col, 3));
  p.setAttribute('ewaGlow', new Float32BufferAttribute(gl, 1));
  return p;
}

/** Shades each triangle of a flat-normal part by how it faces the icon's top-left light (the gems' facets). */
function facet(p: BufferGeometry, hueJitter = 0): BufferGeometry {
  const nor = p.getAttribute('normal'); const col = p.getAttribute('color');
  for (let t = 0; t < nor.count; t += 3) {
    _n.set(nor.getX(t), nor.getY(t), nor.getZ(t));
    const table = Math.abs(_n.z) > 0.97 ? 0.12 : 0;      // the front and back tables catch the most light
    const k = 0.6 + 0.62 * Math.max(0, _n.dot(LIGHT)) + table;
    _c.setRGB(col.getX(t), col.getY(t), col.getZ(t));
    if (hueJitter > 0) {
      _c.getHSL(_hsl);
      _c.setHSL((_hsl.h + Math.sin(t * 1.7) * hueJitter + 1) % 1, Math.min(1, _hsl.s * 1.1), _hsl.l);
    }
    for (let v = 0; v < 3; v++) col.setXYZ(t + v, Math.min(1, _c.r * k), Math.min(1, _c.g * k), Math.min(1, _c.b * k));
  }
  return p;
}

/** The pentagon-cut gem: a dodecahedron turned so a pentagon faces the front, pressed flatter front to back. */
export function gemGeometry(hex: string, glow: number, opal: boolean): BufferGeometry {
  const g = new DodecahedronGeometry(GEM_R, 0);
  const nor = g.getAttribute('normal');
  let best = 0; let bz = -2;
  for (let t = 0; t < nor.count; t += 3) if (nor.getZ(t) > bz) { bz = nor.getZ(t); best = t; }
  _n.set(nor.getX(best), nor.getY(best), nor.getZ(best)).normalize();
  _q0.setFromUnitVectors(_n, _a.set(0, 0, 1));
  g.applyQuaternion(_q0);
  g.scale(1, 1, 0.72);
  g.computeVertexNormals();
  const p = part(g, hex, glow);
  return facet(p, opal ? 0.09 : 0);
}

/** A point on the ring's front (z > 0) or back face at angle `a` (rad, from +x, counter-clockwise from the front). */
function onFace(a: number, along: number, front: boolean, out: Vector3): Vector3 {
  return out.set(Math.cos(a) * (RING_R + along), Math.sin(a) * (RING_R + along), (front ? 1 : -1) * TUBE_R * 0.92);
}

/** `n` copies of a small part around both faces of the ring (`make(i)` builds one; it is turned to face out). */
export function studs(n: number, along: number, make: (i: number) => BufferGeometry, from = 0, span = Math.PI * 2, faces: readonly boolean[] = [true, false]): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (const front of faces) {
    for (let i = 0; i < n; i++) {
      const a = from + (span * (i + (span < Math.PI * 2 ? 0 : 0.5))) / (span < Math.PI * 2 ? Math.max(1, n - 1) : n);
      const g = make(i);
      g.rotateZ(a - Math.PI / 2);   // a part built along +y points away from the centre
      onFace(a, along, front, _b);
      g.translate(_b.x, _b.y, _b.z);
      out.push(g);
    }
  }
  return out;
}

/** The ring itself: a thick torus in the orb's metal, the dark bezel round the gem on both faces. */
export function ringParts(hex: string, glow = 0): BufferGeometry[] {
  const ring = part(new TorusGeometry(RING_R, TUBE_R, 10, 36), hex, glow);
  const bezel = [1, -1].map((s) => part(new TorusGeometry(RING_R - TUBE_R * 0.95, U * 0.055, 6, 32).translate(0, 0, s * TUBE_R * 0.35), '#211e29'));
  return [ring, ...bezel];
}

/** A curved horn or flame: a cone leaning out by `lean` (rad) at angle `a` on the rim. */
export function rimCone(a: number, radius: number, height: number, lean: number, hex: string, glow = 0): BufferGeometry {
  const g = new ConeGeometry(radius, height, 7).translate(0, height / 2, 0);
  g.rotateZ(lean);
  g.rotateZ(a - Math.PI / 2);
  g.translate(Math.cos(a) * (RING_R + TUBE_R * 0.7), Math.sin(a) * (RING_R + TUBE_R * 0.7), 0);
  return part(g, hex, glow);
}

/** An arc of tube floating off the rim (wisps, the crescent). */
export function arc(cx: number, cy: number, radius: number, tube: number, span: number, rot: number, hex: string, glow = 0): BufferGeometry {
  const g = new TorusGeometry(radius, tube, 5, 14, span).rotateZ(rot).translate(cx, cy, 0);
  return part(g, hex, glow);
}
