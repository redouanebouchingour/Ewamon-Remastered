/**
 * The seated crowd of an arena (IMPLEMENTATION-NOTES "The crowd"): the PvP stadium's bowl (`arenaBackdrop.ts`) and the benches of a
 * gym hall while a battle is on (`battleStage.ts`).
 *
 * - Instanced: a block of seats is one draw (`CrowdMesh`, a plain mesh over an `InstancedBufferGeometry` whose per-person data are
 *   named attributes, so all blocks share one material and one program). A bowl is split into blocks round the compass and into
 *   near and far rows: what is behind the camera is culled, and only the near rows carry the full figure.
 * - Everybody is one of a few bodies made different in the vertex stage from one seed: height, width, a cap of hair, long hair or a hat,
 *   who raises both arms, one or none. Colours come per person.
 * - All motion is a function of one clock (`crowdMood`): breathing and sway, the wave that rolls round a bowl, and a cheer, each person a
 *   little after the other: up from the bench, arms up, jumping, sitting down again. A frame costs three uniform writes.
 * - No light of its own, no texture, no shadow, and a matte material (Lambert): what a crowd costs is its pixels, not its vertices.
 */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, BufferGeometry, Mesh, MeshLambertNodeMaterial, Sphere, Vector3 } from 'three/webgpu';
import type { Node, NodeBuilder, UniformNode } from 'three/webgpu';
import { Fn, abs, atan, attribute, cameraPosition, clamp, cos, distance, float, fract, length, max, mix, normalLocal, positionGeometry, normalGeometry, positionPrevious, sin, smoothstep, step, uniform, varying, vec3 } from 'three/tsl';

export const CROWD = Object.freeze({
  /** The hips on the bench (m over the feet) and the shoulders the arms turn about (out, up). */
  hipM: 0.42, shoulderX: 0.2, shoulderY: 0.9,
  /** The crown of one who sits, and the tallest a standing, jumping, waving one reaches (m over the feet; hands, a banner), biggest build. */
  seatedM: 1.5, reachM: 2.1, flagM: 2.7,
  /** Standing up lifts them this far, a jump at a full cheer this much more (m). */
  standM: 0.32, jumpM: 0.17,
  /** The wave round a bowl: angular speed (rad/s) and the share of the bowl it lifts at once. */
  waveSpeed: 0.75, waveWidth: 0.07,
  /** ... for whoever sits this near the origin (m): the stadium stands there, the halls lie in a zone's outer band. */
  waveWithinM: 24,
  /** Nobody stands up in the way: within the first of these of the lens (m, on the ground) they stay seated, past the second they do as they like. */
  lensM: [4, 6.5] as const,
  /** Of the people, those who hold up a banner. */
  flagShare: 0.07,
  /** A cheer: everybody is up within this long (s), stays from the first to the second (s, × its power), and takes the third to sit. */
  spreadS: 0.4, holdS: [0.5, 2.1] as const, sitS: 0.8,
  /** With reduced effects a cheer keeps this share of its power: arms, no jumping. */
  calm: 0.3,
});

/** The clock and the mood every crowd of the page reads. `cheer` is asked for by the battle stage; the stage's frame hook advances it. */
export class CrowdMood {
  readonly time: UniformNode<'float', number> = uniform(0).setName('ewaCrowdTime');
  readonly at: UniformNode<'float', number> = uniform(-1e3).setName('ewaCrowdCheerAt');
  readonly power: UniformNode<'float', number> = uniform(0).setName('ewaCrowdCheer');

  /** Seconds, scaled (a hit-stop freezes the crowd too); wrapped hourly so the float keeps its precision. */
  advance(dtSeconds: number): void {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return;
    this.time.value += dtSeconds;
    if (this.time.value >= 3600) { this.time.value -= 3600; this.at.value -= 3600; }
  }

  /** The crowd cheers with `power` (0..1). A smaller cheer never cuts a greater one short. */
  cheer(power: number): void {
    const p = Math.min(1, Math.max(0, power));
    if (!(p > 0) || p < this.level) return;
    this.at.value = this.time.value; this.power.value = p;
  }

  /** What is left of the last cheer (0..1). */
  get level(): number {
    const age = this.time.value - this.at.value; const p = this.power.value;
    const hold = CROWD.spreadS + CROWD.holdS[0] + (CROWD.holdS[1] - CROWD.holdS[0]) * p;
    return p * Math.min(1, Math.max(0, 1 - (age - hold) / CROWD.sitS));
  }
}
export const crowdMood = new CrowdMood();

// ---- the figure -------------------------------------------------------------------------------------------------------

/** Which part a vertex belongs to (`ewaPart.x`); `.y` = side (−1 / 1) of an arm, or what of the hair it is; `.z` = baked shade. */
const PART = { body: 0, skin: 1, legs: 2, hair: 3, arm: 4, hand: 5, flag: 6 } as const;
const HAIR = { cap: 0, skirt: 1, brim: 2 } as const;

class Figure {
  readonly pos: number[] = []; readonly nor: number[] = []; readonly part: number[] = []; readonly idx: number[] = [];

  private vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, kind: number, aux: number, shade: number): number {
    const l = Math.hypot(nx, ny, nz) || 1;
    this.pos.push(x, y, z); this.nor.push(nx / l, ny / l, nz / l); this.part.push(kind, aux, shade);
    return this.pos.length / 3 - 1;
  }

  /** An upright body of elliptic rings `[y, rx, rz, z, shade]`, smooth, `n` sides, from `a0` over `span` (rad); capped to a point at the top when `cap`. */
  rings(rows: readonly (readonly [number, number, number, number, number])[], n: number, kind: number, aux: number, x0 = 0, cap = true, a0 = 0, span = Math.PI * 2): void {
    const full = span >= Math.PI * 2 - 1e-6; const m = full ? n : n + 1;
    const first = this.pos.length / 3;
    rows.forEach(([y, rx, rz, z, sh], j) => {
      const a = rows[Math.max(0, j - 1)]!; const b = rows[Math.min(rows.length - 1, j + 1)]!;
      const slope = (a[1] - b[1]) / Math.max(1e-3, Math.abs(b[0] - a[0])) * Math.sign(b[0] - a[0] || 1);
      for (let k = 0; k < m; k++) {
        const t = a0 + (k / n) * span; const c = Math.sin(t); const s = Math.cos(t);
        this.vert(x0 + c * rx, y, z + s * rz, c, slope, s, kind, aux, sh);
      }
    });
    for (let j = 0; j + 1 < rows.length; j++) {
      const up = rows[j + 1]![0] >= rows[j]![0];
      for (let k = 0; k < n; k++) {
        const a = first + j * m + k; const b = first + j * m + ((k + 1) % m); const c = a + m; const d = b + m;
        if (up) this.idx.push(a, b, d, a, d, c); else this.idx.push(a, d, b, a, c, d);
      }
    }
    if (!cap) return;
    const [y, , , z, sh] = rows[rows.length - 1]!; const tip = this.vert(x0, y, z, 0, 1, 0, kind, aux, sh); const l = first + (rows.length - 1) * m;
    for (let k = 0; k < n; k++) this.idx.push(l + k, l + ((k + 1) % m), tip);
  }

  /** The seen sides of a box (front, top, both ends). */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, kind: number, shade: number, ends = true): void {
    const q = (p: readonly (readonly number[])[], n: readonly [number, number, number], sh: number): void => {
      const v = p.map((c) => this.vert(c[0]!, c[1]!, c[2]!, n[0], n[1], n[2], kind, 0, sh));
      this.idx.push(v[0]!, v[1]!, v[2]!, v[0]!, v[2]!, v[3]!);
    };
    q([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], shade * 0.7);
    q([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], shade);
    if (!ends) return;
    q([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], shade * 0.8);
    q([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], shade * 0.8);
  }

  /** An eye: a small dark lozenge on the face, looking +z. */
  eye(x: number, y: number, z: number): void {
    const v = [[-0.014, 0], [0, -0.02], [0.014, 0], [0, 0.02]].map(([u, w]) => this.vert(x + u!, y + w!, z, x, 0, 1, PART.skin, 0, 0.06));
    this.idx.push(v[0]!, v[1]!, v[2]!, v[0]!, v[2]!, v[3]!);
  }

  build(name: string): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('ewaPart', new BufferAttribute(new Float32Array(this.part), 3));
    g.setIndex(this.idx);
    g.name = name;
    return g;
  }
}

/**
 * One person on a bench, facing +z, feet at 0: thighs and shins, a trunk with shoulders and a neck, a head, a cap of hair with a
 * skirt that can fall to the shoulders and a brim that can come out, two arms hanging from the shoulders. `near`: the full figure;
 * else the one of the upper rows (a quarter of its vertices).
 */
export function crowdFigure(near: boolean): BufferGeometry {
  const f = new Figure();
  const { shoulderX: sx, shoulderY: sy } = CROWD;
  if (near) {
    for (const s of [-1, 1]) { f.box(s * 0.105 - 0.075, s * 0.105 + 0.075, 0.36, 0.5, 0.02, 0.42, PART.legs, 0.8, false); f.box(s * 0.105 - 0.065, s * 0.105 + 0.065, 0, 0.37, 0.3, 0.41, PART.legs, 0.55, false); }
    f.rings([[0.38, 0.175, 0.13, 0, 0.5], [0.62, 0.165, 0.115, 0, 0.8], [0.82, 0.205, 0.125, 0, 1], [0.94, 0.185, 0.1, -0.01, 1.05], [0.985, 0.07, 0.06, -0.01, 0.9]], 7, PART.body, 0, 0, false);
    // neck and head, chin to crown: large, as the people of this world have them
    f.rings([[0.965, 0.045, 0.045, -0.005, 0.6], [1.005, 0.1, 0.1, 0.012, 0.85], [1.1, 0.142, 0.142, 0.01, 1], [1.21, 0.126, 0.128, 0, 1]], 7, PART.skin, 0, 0, false);
    for (const s of [-1, 1]) f.eye(s * 0.052, 1.095, 0.147);
    // the hair: a cap over the crown, its skirt round the back and the sides, a brim (folded in unless it is a hat)
    f.rings([[1.13, 0.156, 0.156, -0.012, 0.8], [1.235, 0.136, 0.14, -0.012, 1], [1.3, 0.07, 0.072, -0.012, 1.1]], 7, PART.hair, HAIR.cap);
    f.rings([[1.14, 0.158, 0.158, -0.014, 0.85], [1.03, 0.15, 0.145, -0.02, 0.65]], 5, PART.hair, HAIR.skirt, 0, false, Math.PI * 0.4, Math.PI * 1.2);
    f.rings([[1.165, 0.15, 0.152, -0.01, 0.6], [1.166, 0.151, 0.153, -0.01, 0.9]], 7, PART.hair, HAIR.brim, 0, false);
    // the arms hang from the shoulder: sleeve, forearm, hand
    for (const s of [-1, 1]) {
      const x = s * sx * 1.06;
      f.rings([[sy - 0.46, 0.038, 0.038, 0, 0.8], [sy, 0.058, 0.058, 0, 1]], 4, PART.arm, s, x, true);
      f.rings([[sy - 0.56, 0.036, 0.04, 0, 0.9], [sy - 0.46, 0.046, 0.046, 0, 1]], 4, PART.hand, s, x, false);
    }
  } else {
    // from the upper rows: a trunk, a head, a cap, two arms; the legs are behind the row in front
    f.rings([[0.36, 0.19, 0.13, 0, 0.55], [0.84, 0.21, 0.125, 0, 1]], 5, PART.body, 0, 0, true);
    f.rings([[0.97, 0.085, 0.085, 0, 0.8], [1.1, 0.142, 0.142, 0.01, 1], [1.21, 0.12, 0.12, 0, 1]], 5, PART.skin, 0, 0, false);
    f.rings([[1.12, 0.158, 0.158, -0.016, 0.85], [1.24, 0.125, 0.128, -0.012, 1.1]], 5, PART.hair, HAIR.cap);
    for (const s of [-1, 1]) f.rings([[sy - 0.54, 0.045, 0.045, 0, 0.9], [sy, 0.062, 0.062, 0, 1]], 3, PART.arm, s, s * sx * 1.06, false);
  }
  return f.build(near ? 'ewa:crowd-near' : 'ewa:crowd-far');
}

/** A small banner on its stick, in the raised hand of one of the people (`skin.w` ≥ 1.5): the cloth from the stick outward. */
export function crowdFlag(): BufferGeometry {
  const f = new Figure();
  const x = 0.36; const y = 1.44; const z = 0.34;
  f.rings([[y - 0.3, 0.012, 0.012, z, 0.45], [y + 0.52, 0.01, 0.01, z, 0.55]], 3, PART.flag, 0, x, false);
  const first = f.pos.length / 3; const cols = 4;
  for (let j = 0; j <= cols; j++) for (const v of [0, 1]) {
    f.pos.push(x + 0.012 + (j / cols) * 0.46, y + 0.2 + v * 0.3, z); f.nor.push(0, 0, 1); f.part.push(PART.flag, 0.001 + j / cols, v === 0 ? 0.85 : 1);
  }
  for (let j = 0; j < cols; j++) { const a = first + j * 2; f.idx.push(a, a + 2, a + 3, a, a + 3, a + 1, a, a + 3, a + 2, a, a + 1, a + 3); }
  return f.build('ewa:crowd-flag');
}

// ---- people -----------------------------------------------------------------------------------------------------------

/** Shirts, trousers aside (sRGB hex with weights), hair and skins to draw from. Never green. */
export interface CrowdPalette { readonly shirts: readonly (readonly [string, number])[]; readonly flags: readonly string[] }
const HAIRS = ['#1d1612', '#2f211a', '#4a3021', '#6b4427', '#9a6a35', '#c29a5b', '#8f8b86', '#7a3322'] as const;
const HATS = ['#23242a', '#8c3b2f', '#e2ddd1', '#33445f', '#a07a3a'] as const;
const SKINS = ['#e9c4a4', '#c99a74', '#a8744f', '#7a5236', '#5a3a26', '#f0d2b8'] as const;

export function hexLinear(hex: string): readonly [number, number, number] {
  const v = Number.parseInt(hex.slice(1), 16);
  const ch = (s: number): number => { const c = ((v >> s) & 255) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return [ch(16), ch(8), ch(0)];
}

/**
 * Fills a block's people for `seats` (x, y at the feet, z, yaw per person) from `palette`; `blockOf` puts neighbours in one colour (a
 * block of fans). Returns the rows of those who hold a banner, for `writeFlags`.
 */
export function writePeople(mesh: CrowdMesh, seats: ArrayLike<number>, palette: CrowdPalette, rnd: () => number, blockOf: ((x: number, z: number) => number) | null = null): Float32Array[] {
  const g = mesh.geometry; const n = Math.min(seats.length / 4, mesh.capacity);
  const arr = (k: string): Float32Array => g.getAttribute(k).array as Float32Array;
  const seat = arr('ewaSeat'); const shirt = arr('ewaShirt'); const hair = arr('ewaHair'); const skin = arr('ewaSkin');
  const pool = palette.shirts.map(([h, w]) => [hexLinear(h), w] as const); const total = pool.reduce((s, x) => s + x[1], 0);
  const flags = palette.flags.map(hexLinear); const hairs = HAIRS.map(hexLinear); const hats = HATS.map(hexLinear); const skins = SKINS.map(hexLinear);
  const pickOf = <T>(l: readonly T[]): T => l[Math.min(l.length - 1, Math.floor(rnd() * l.length))]!;
  const holders: Float32Array[] = [];
  for (let i = 0; i < n; i++) {
    const o = i * 4; const x = seats[o]!; const z = seats[o + 2]!;
    seat.set([x, seats[o + 1]!, z, seats[o + 3]!], o);
    const seed = rnd();
    let pick = rnd() * total; let c = pool[0]![0];
    for (const [col, w] of pool) { pick -= w; if (pick <= 0) { c = col; break; } }
    const colour = blockOf === null ? pickOf(flags) : flags[blockOf(x, z) % flags.length]!;
    if (rnd() < FAN_SHARE) c = colour;
    const k = 0.8 + rnd() * 0.4;                          // no two of a colour wear the same shirt
    shirt.set([c[0] * k, c[1] * k, c[2] * k, seed], o);
    const style = rnd(); const st = style < 0.5 ? 0 : style < 0.8 ? 1 : 2;      // short hair, long hair, a hat
    const h = st === 2 ? pickOf(hats) : pickOf(hairs);
    hair.set([h[0], h[1], h[2], st], o);
    const holds = rnd() < CROWD.flagShare;
    const s = pickOf(skins);
    skin.set([s[0], s[1], s[2], rnd() * 0.99 + (holds ? 2 : 0)], o);
    if (holds) holders.push(new Float32Array([x, seats[o + 1]!, z, seats[o + 3]!, colour[0], colour[1], colour[2], seed]));
  }
  mesh.commit(n);
  return holders;
}
/** Of the people, those who wear their block's colour. */
const FAN_SHARE = 0.3;

/** The banners of the people `writePeople` picked: the same seat and seed, so each moves with its holder. */
export function writeFlags(mesh: CrowdMesh, holders: readonly Float32Array[]): void {
  const n = Math.min(holders.length, mesh.capacity); const g = mesh.geometry;
  const seat = g.getAttribute('ewaSeat').array as Float32Array; const shirt = g.getAttribute('ewaShirt').array as Float32Array;
  for (let i = 0; i < n; i++) { seat.set(holders[i]!.subarray(0, 4), i * 4); shirt.set(holders[i]!.subarray(4, 8), i * 4); }
  mesh.commit(n);
}

const CROWD_ATTRIBUTES = ['ewaSeat', 'ewaShirt', 'ewaHair', 'ewaSkin'] as const;

/** A block of people: one draw. */
export class CrowdMesh extends Mesh<InstancedBufferGeometry, MeshLambertNodeMaterial> {
  constructor(figure: BufferGeometry, material: MeshLambertNodeMaterial, readonly capacity: number) {
    const g = new InstancedBufferGeometry();
    g.name = figure.name;
    g.setIndex(figure.index);
    for (const k of Object.keys(figure.attributes)) g.setAttribute(k, figure.attributes[k]!);
    for (const k of CROWD_ATTRIBUTES) { const a = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(k, a); }
    g.instanceCount = 0;
    g.boundingSphere = new Sphere();
    super(g, material);
    this.castShadow = false; this.receiveShadow = false;
    this.matrixAutoUpdate = false;
  }

  /** People drawn. */
  get people(): number { return this.geometry.instanceCount; }

  /** The first `n` rows are written: they are drawn, uploaded, and bounded (standing and jumping, banners too). */
  commit(n: number): void {
    const g = this.geometry;
    g.instanceCount = n;
    for (const k of CROWD_ATTRIBUTES) (g.getAttribute(k) as InstancedBufferAttribute).needsUpdate = true;
    const seats = g.getAttribute('ewaSeat').array as Float32Array;
    const s = this.geometry.boundingSphere!; const c = new Vector3(); const p = new Vector3();
    let y0 = Infinity; let y1 = -Infinity;
    for (let i = 0; i < n; i++) { c.x += seats[i * 4]! / n; c.z += seats[i * 4 + 2]! / n; y0 = Math.min(y0, seats[i * 4 + 1]!); y1 = Math.max(y1, seats[i * 4 + 1]! + CROWD.flagM); }
    c.y = (y0 + y1) / 2;
    let r = 0;
    for (let i = 0; i < n; i++) for (const y of [seats[i * 4 + 1]!, seats[i * 4 + 1]! + CROWD.flagM]) r = Math.max(r, c.distanceTo(p.set(seats[i * 4]!, y, seats[i * 4 + 2]!)));
    s.center.copy(c); s.radius = n > 0 ? r + 0.6 : 0;
  }
}

/**
 * The material of a crowd. `gain`: how much lighter its colours are than on a full material: a matte one takes no light from the sky's
 * reflection, which in a venue at night is most of what the stands get.
 */
export function createCrowdMaterial(gain: number, mood: CrowdMood = crowdMood): MeshLambertNodeMaterial {
  const C = CROWD;
  const m = new MeshLambertNodeMaterial();
  const seat = attribute('ewaSeat', 'vec4') as unknown as Node<'vec4'>; const shirt = attribute('ewaShirt', 'vec4') as unknown as Node<'vec4'>;
  const hair = attribute('ewaHair', 'vec4') as unknown as Node<'vec4'>; const skin = attribute('ewaSkin', 'vec4') as unknown as Node<'vec4'>;
  const part = attribute('ewaPart', 'vec3') as unknown as Node<'vec3'>;
  const is = (k: number): Node<'float'> => step(abs(part.x.sub(k)), 0.5) as unknown as Node<'float'>;
  const T = mood.time as unknown as Node<'float'>;
  const seed = shirt.w;
  const roll = (k: number): Node<'float'> => fract(seed.mul(k)) as unknown as Node<'float'>;

  m.positionNode = Fn((_: unknown, builder: NodeBuilder) => {
    const p = vec3(positionGeometry).toVar(); const nrm = vec3(normalGeometry).toVar();
    const limb = is(PART.arm).add(is(PART.hand)).toVar(); const hairy = is(PART.hair).toVar(); const flag = is(PART.flag).toVar(); const legs = is(PART.legs).toVar();
    // the hair: long hair falls to the shoulders, a hat stands higher and has a brim
    const long = step(abs(hair.w.sub(1)), 0.5); const hat = step(1.5, hair.w);
    const skirt = hairy.mul(step(abs(part.y.sub(HAIR.skirt)), 0.5)).mul(step(p.y, 1.08)); const brim = hairy.mul(step(1.5, part.y)).mul(step(1.1655, p.y));
    const out = mix(float(1), float(1.75), brim.mul(hat));
    p.assign(vec3(p.x.mul(out).mul(mix(float(1), float(1.12), skirt.mul(long))), p.y.sub(skirt.mul(long).mul(0.17)).add(skirt.mul(float(1).sub(long)).mul(0.04)).add(hairy.mul(hat).mul(step(1.2, p.y)).mul(0.05)), p.z.mul(out)));

    // what the crowd does: the wave, the last cheer (each a little after the other), how far up this one is
    const theta = atan(seat.z, seat.x);
    const rolls = step(length(seat.xz), C.waveWithinM);
    const clear = smoothstep(float(C.lensM[0]), float(C.lensM[1]), distance(cameraPosition.xz, seat.xz)).toVar();
    const wave = smoothstep(float(1 - C.waveWidth), float(1), cos(theta.sub(T.mul(C.waveSpeed)))).mul(rolls);
    const age = T.sub(mood.at as unknown as Node<'float'>).sub(roll(11.7).mul(C.spreadS)); const power = mood.power as unknown as Node<'float'>;
    const keen = smoothstep(float(0), float(0.45), power.sub(roll(5.3).mul(0.55)));       // a small cheer only gets the keen ones up
    const hold = mix(float(C.holdS[0]), float(C.holdS[1]), power.mul(mix(float(0.6), float(1), roll(3.1))));
    const cheer = smoothstep(float(0), float(0.16), age).mul(float(1).sub(smoothstep(hold, hold.add(C.sitS), age))).mul(keen).mul(clear).toVar();
    const up = max(cheer, wave.mul(clear)).toVar();
    const jump = abs(sin(age.mul(mix(float(6.2), float(8.2), roll(9.1))))).mul(cheer).mul(power).mul(C.jumpM);

    // arms: from the lap to the sky about the shoulder; some raise both, some one, some none, and those up wave
    const side = part.y;
    const holds = step(1.5, skin.w).mul(step(0, side)).mul(limb).toVar();           // a banner's hand stays up
    const free0 = clamp(up.mul(1.7).sub(fract(seed.mul(13.3).add(side.mul(0.31))).mul(0.85)), 0, 1);
    const reach = mix(free0, float(0.8), holds).toVar();
    const a = mix(float(0.62), float(2.8), reach).add(free0.mul(float(1).sub(holds)).mul(sin(T.mul(9).add(seed.mul(40)).add(side))).mul(0.28));
    const ca = cos(a); const sa = sin(a);
    const ly = p.y.sub(C.shoulderY); const lz = p.z;
    const arm = vec3(p.x.add(side.mul(ly.negate()).mul(mix(float(0.1), float(0.34), reach))), ly.mul(ca).add(lz.mul(sa)).add(C.shoulderY), lz.mul(ca).sub(ly.mul(sa)));
    p.assign(mix(p, arm, limb));
    nrm.assign(mix(nrm, vec3(nrm.x, nrm.y.mul(ca).add(nrm.z.mul(sa)), nrm.z.mul(ca).sub(nrm.y.mul(sa))), limb));

    // a banner: its cloth runs in the air, and it swings from side to side when they cheer
    const swing = sin(T.mul(mix(float(1.1), float(1.6), roll(4.4))).add(seed.mul(20))).mul(mix(float(0.1), float(0.34), up));
    const cloth = sin(part.y.mul(5).sub(T.mul(6)).add(seed.mul(9))).mul(part.y).mul(0.07);
    p.assign(mix(p, vec3(p.x.add(p.y.sub(1.2).mul(swing)), p.y, p.z.add(cloth)), flag));
    p.assign(mix(p, vec3(p.x, p.y, p.z).mul(clear), flag));                          // none before the lens

    // standing up pulls the trunk off the bench; breath and sway from the hips
    const free = smoothstep(float(0.37), float(0.6), p.y).mul(float(1).sub(legs)); const over = max(p.y.sub(C.hipM), 0);
    const sway = sin(T.mul(mix(float(0.5), float(1.1), roll(2.7))).add(seed.mul(31))).mul(0.035).add(sin(T.mul(5.5).add(seed.mul(17))).mul(0.06).mul(cheer));
    const lean = sin(T.mul(0.37).add(seed.mul(50))).mul(0.05);
    const lift = up.mul(C.standM).add(jump).add(sin(T.mul(1.7).add(seed.mul(12))).mul(0.006));
    p.addAssign(vec3(over.mul(sway), lift.mul(free), over.mul(lean).mul(float(1).sub(up))));

    // this one's own build, then the seat
    const h = mix(float(0.9), float(1.08), roll(3.7)); const w = mix(float(0.9), float(1.16), roll(7.3));
    p.assign(p.mul(vec3(w, h, w)));
    const cy = cos(seat.w); const sy = sin(seat.w);
    nrm.assign(vec3(nrm.x.mul(cy).add(nrm.z.mul(sy)), nrm.y, nrm.z.mul(cy).sub(nrm.x.mul(sy))));
    (normalLocal as unknown as { assign(n: Node): void }).assign(nrm);
    const world = vec3(p.x.mul(cy).add(p.z.mul(sy)).add(seat.x), p.y.add(seat.y), p.z.mul(cy).sub(p.x.mul(sy)).add(seat.z)).toVar();
    // TRAA: a person moves less than its history needs to know
    if ((builder as unknown as { needsPreviousData(): boolean }).needsPreviousData()) (positionPrevious as unknown as { assign(n: Node): void }).assign(world);
    return world;
  })() as unknown as Node<'vec3'>;

  const trousers = mix(shirt.xyz.mul(0.22), vec3(0.03, 0.035, 0.05), 0.6);
  const cloth = shirt.xyz;
  const face = skin.xyz;
  const bareArm = step(0.72, fract(skin.w));                // short sleeves on some
  const col = cloth.mul(is(PART.body).add(is(PART.flag)))
    .add(face.mul(is(PART.skin).add(is(PART.hand))))
    .add(trousers.mul(is(PART.legs)))
    .add(hair.xyz.mul(is(PART.hair)))
    .add(mix(cloth, face, max(bareArm, step(positionGeometry.y, C.shoulderY - 0.5))).mul(is(PART.arm)));
  m.colorNode = varying(col.mul(part.z).mul(gain)) as unknown as Node<'vec3'>;
  m.name = 'ewa:arena-crowd';
  return m;
}
