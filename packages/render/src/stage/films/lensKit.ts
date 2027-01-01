/**
 * What the films of devour, rift, convergence and thermal share: a sphere of sky round the arena whose pattern any other piece can look up,
 * the dish of ground that darkens or paints the floor out to it, and a card laid exactly over the lens.
 */
import { BackSide, FrontSide, Matrix4, PlaneGeometry, Quaternion, SphereGeometry, Vector3 } from 'three/webgpu';
import type { BufferGeometry, Mesh, MeshBasicNodeMaterial, Node, PerspectiveCamera } from 'three/webgpu';
import { cameraPosition, dot, float, floor, fract, length, max, mrt, mx_noise_float, normalize, positionLocal, positionWorld, pow, sin, smoothstep, sqrt, step, varying, vec2, vec3, vec4 } from 'three/tsl';
import { N, N3, overlay, piece } from '../cinemaKit.js';
import type { UV3 } from '../cinemaKit.js';
import { FILM, UP } from './film.js';

export type F = Node<'float'>;
export type V2 = Node<'vec2'>;
export type V3 = Node<'vec3'>;
export type V4 = Node<'vec4'>;
export const TAU = Math.PI * 2;
export const rgb = (r: number, g: number, b: number): V3 => vec3(r, g, b) as unknown as V3;

/** 0..1 out of a cell's number. */
export const hash1 = (x: F): F => N(fract(sin(x.mul(12.9898)).mul(43758.5453)));
export const hash2 = (p: V2): F => N(fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453)));
export const hash3 = (p: V3): F => N(fract(sin(dot(p, vec3(127.1, 311.7, 74.7))).mul(43758.5453)));
/** Two octaves of noise, about -1..1. */
export const fbm = (p: V3): F => N(mx_noise_float(p).mul(0.65).add(mx_noise_float(p.mul(2.7).add(3.1)).mul(0.35)));

/** A layer of stars on the unit sphere: `k` cells to the radius, `share` of them lit, `size` in cells. x: light, y: the star's own number. */
export function starLayer(d: V3, k: number, share: number, size: number): V2 {
  const id = floor(d.mul(k)); const h = hash3(N3(id)); const at = id.add(0.5).add(vec3(h, fract(h.mul(17.3)), fract(h.mul(41.7))).sub(0.5).mul(0.55));
  const off = length(at.sub(d.mul(dot(at, d)))); const own = fract(h.mul(91.7));
  return vec2(smoothstep(size, 0, off.div(own.mul(0.9).add(0.35))).mul(step(float(1).sub(share), fract(h.mul(7.31)))), own) as unknown as V2;
}

/** The direction from the sky's middle to where the ray `rd` from `from` (sky radii, from the middle) meets it. */
export function skyWhere(from: V3, rd: V3): V3 {
  const b = dot(from, rd); const c = dot(from, from).sub(1);
  return N3(normalize(from.add(rd.mul(sqrt(max(b.mul(b).sub(c), 0)).sub(b)))));
}
/** The unit ray from the lens through the fragment. */
export const lensRay = (): V3 => N3(normalize(positionWorld.sub(cameraPosition)));

/** Keeps what `m` draws out of the lens' blur: a field of stars or a picture that is moved whole must stay crisp. */
export function crisp(m: MeshBasicNodeMaterial): MeshBasicNodeMaterial { m.mrtNode = mrt({ normal: vec4(0, 0, 1, 1), mask: vec2(1, 1) }); return m; }

/** A sphere seen from inside; its shader reads the unit direction of a fragment from `skyDir`. A plain fade shows it until the last step against daylight, then snaps: `skyAlpha`. */
export function skyMesh(fx: string): { mesh: Mesh; mat: MeshBasicNodeMaterial; dir: V3 } {
  const mat = crisp(overlay(`${fx}-sky`, false)); mat.side = BackSide;
  const dir = N3(normalize(varying(positionLocal)));
  return { mesh: piece(`${fx}-sky`, new SphereGeometry(1, 48, 28), mat, -5), mat, dir };
}
export const skyAlpha = (level: F): F => N(float(1).sub(pow(float(1).sub(level.clamp(0, 1)), 5)));
export function placeSky(m: Mesh, centre: Vector3): void { m.position.copy(centre); m.scale.setScalar(FILM.skyM); }

/** The floor out to the sky: flat in the ring, its rim turned up over the grass. Unit half-size; `dishHalf` metres. */
export const dishHalf = 8.3;
export function dishGeometry(): BufferGeometry {
  const g = new PlaneGeometry(2, 2, 40, 40); g.rotateX(-Math.PI / 2);
  const at = g.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const r = Math.hypot(at.getX(i), at.getZ(i)); at.setY(i, Math.max(0, r - 0.82) * 0.32); }
  return g;
}
/** The dish's mesh; `p`: metres from the arena's middle in the world's own x and z (the dish is never turned). */
export function dishMesh(fx: string): { mesh: Mesh; mat: MeshBasicNodeMaterial; p: V2; edge: F } {
  const mat = overlay(`${fx}-ground`, false, false);
  mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.polygonOffsetUnits = -4; mat.side = FrontSide;
  const v = varying(positionLocal);
  return { mesh: piece(`${fx}-ground`, dishGeometry(), mat, -4), mat, p: vec2(v.x, v.z).mul(dishHalf) as unknown as V2, edge: N(smoothstep(1, 0.94, length(vec2(v.x, v.z)))) };
}
export function placeDish(m: Mesh, centre: Vector3, y: number): void { m.position.set(centre.x, y + 0.03, centre.z); m.scale.set(dishHalf, dishHalf * 0.99, dishHalf); }

const _m = new Matrix4(); const _q = new Quaternion(); const _r = new Quaternion(); const _a = new Vector3(); const _z = new Vector3(0, 0, 1);
/** Lays the unit card `m` over the whole picture of the shot `c` (a little more: a shake turns the lens after this). Its size in m is (tall x aspect, tall). */
export function overLens(m: Mesh, c: { pos: Vector3; look: Vector3; fov: number; roll: number }, cam: PerspectiveCamera, z = 1): number {
  _m.lookAt(c.pos, c.look, UP as Vector3); _q.setFromRotationMatrix(_m); if (c.roll !== 0) _q.multiply(_r.setFromAxisAngle(_z, c.roll));
  const tall = 2 * z * Math.tan((c.fov * Math.PI) / 360) * 1.08;
  m.quaternion.copy(_q); m.position.copy(c.pos).addScaledVector(_a.set(0, 0, -1).applyQuaternion(_q), z); m.scale.set(tall * cam.aspect, tall, 1);
  return tall;
}
/** Where `at` stands in the picture of the card laid by the last `overLens`, in picture heights from its middle (x to the right, y up). */
export function onLens(at: Vector3, c: { pos: Vector3; fov: number }, out: { x: number; y: number }): void {
  _a.subVectors(at, c.pos).applyQuaternion(_r.copy(_q).invert());
  const f = 1 / (Math.max(0.05, -_a.z) * 2 * Math.tan((c.fov * Math.PI) / 360) * 1.08);
  out.x = _a.x * f; out.y = _a.y * f;
}

const _o = new Vector3(); const _d = new Vector3();
/** Writes into `out` the direction (from the sky's middle) at which the lens at `from` sees the point `through` against the sky. */
export function seenAgainst(from: Vector3, through: Vector3, centre: Vector3, out: UV3): void {
  _d.subVectors(through, from).normalize(); _o.subVectors(from, centre).divideScalar(FILM.skyM);
  const b = _o.dot(_d); const c = _o.lengthSq() - 1;
  out.value.copy(_o).addScaledVector(_d, -b + Math.sqrt(Math.max(0, b * b - c))).normalize();
}

/** The lens of a wide shot: how far it must open at `away` metres to hold everything from the ground to `top`, clear of the letterbox. Look at `top * 0.47`. */
export const holding = (top: number, away: number): number => Math.min(74, Math.max(38, (360 / Math.PI) * Math.atan((top * 0.5) / 0.74 / away)));
