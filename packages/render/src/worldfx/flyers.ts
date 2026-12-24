/**
 * World effects: what flies (IMPLEMENTATION-NOTES "Towns that live"): birds that cross the sky, gulls that hang over the coast, bats round the
 * lanterns of the vesper country after dark, butterflies over the flowers by day, and small birds that burst out of the grass before somebody
 * who runs. None of them is an Ewamon: they are far, small and silent. One draw, one program: a body and two wings of
 * two joints, posed in the vertex stage from eight numbers per flyer that the CPU writes each frame. Seeded, allocation-free per frame.
 */
import { BufferAttribute, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import type { Node, UniformNode , Vector3 } from 'three/webgpu';
import { abs, attribute, cos, float, max, mix, sign, sin, smoothstep, varying, vec3, vec4 } from 'three/tsl';
import type { Biome } from '../contracts.js';
import type { WeatherKind } from '../descriptors.js';
import { LAYERS } from '../descriptors.js';
import { overlayMrt } from '../sprites/overlayMrt.js';
import { hexToLinearInto } from '../sprites/typeColors.js';
import { mulberry32 } from '../stage/vfx.js';
import { Color } from 'three/webgpu';

export const FLYERS = Object.freeze({
  flock: 9, startled: 6, butterflies: 8,
  /** a flock crosses this far ahead of the lens (m), at this elevation over it (rad), and as often as this (s between) */
  crossM: [34, 66] as const, elevation: [0.05, 0.13] as const, crossEveryS: [16, 44] as const, crossMps: 8.5,
  /** gulls and bats: how far from the focus they circle (m) */
  hangM: 26,
  /** a startled flock: the pace that starts it (m/s), how far ahead (m), the rest after it (s) */
  startMps: 5.4, startAheadM: [6, 11] as const, startRestS: [14, 34] as const, startLifeS: 4.2,
  butterflyM: 15,
});
const N = FLYERS.flock + FLYERS.startled + FLYERS.butterflies;

/** Who has the sky: `cross` in flocks from side to side, `hang` round one place. */
export interface SkyLook { readonly kind: 'cross' | 'hang'; readonly count: number; readonly span: number; readonly color: string; readonly flapHz: number; /** share of the time the wings lie still */ readonly glide: number; readonly night: boolean }
const DAY: Readonly<Partial<Record<Biome, SkyLook>>> = Object.freeze({
  grove: { kind: 'cross', count: 7, span: 0.62, color: '#3a3a40', flapHz: 3.6, glide: 0.3, night: false },
  cinder: { kind: 'cross', count: 5, span: 0.85, color: '#1d1a1c', flapHz: 2.6, glide: 0.35, night: false },
  salt: { kind: 'hang', count: 6, span: 1.05, color: '#f2f4f5', flapHz: 1.9, glide: 0.72, night: false },
  storm: { kind: 'cross', count: 8, span: 0.5, color: '#2c3038', flapHz: 5.2, glide: 0.4, night: false },
  marrow: { kind: 'hang', count: 3, span: 1.5, color: '#3b2f28', flapHz: 1.1, glide: 0.88, night: false },
  vesper: { kind: 'cross', count: 6, span: 0.8, color: '#23202a', flapHz: 2.5, glide: 0.3, night: false },
  forge: { kind: 'cross', count: 6, span: 0.6, color: '#3b3d44', flapHz: 4, glide: 0.25, night: false },
  sky: { kind: 'hang', count: 3, span: 1.8, color: '#6a5a48', flapHz: 0.9, glide: 0.9, night: false },
  capital: { kind: 'cross', count: 9, span: 0.6, color: '#e9e6df', flapHz: 4.2, glide: 0.28, night: false },
});
const BATS: SkyLook = { kind: 'hang', count: 6, span: 0.42, color: '#1a161f', flapHz: 7.5, glide: 0.05, night: true };

/** The sky's flyers for a biome at a daylight 0..1: birds by day, bats over vesper country at night, nothing in the wet or elsewhere. Pure. */
export function skyLook(b: Biome | null, daylight: number, w: WeatherKind): SkyLook | null {
  if (b === null || w === 'hail' || w === 'sand') return null;
  if (daylight < 0.3) return b === 'vesper' && w !== 'rain' ? BATS : null;
  return w === 'rain' && b !== 'salt' ? null : DAY[b] ?? null;
}
const WINGS: Readonly<Partial<Record<Biome, readonly string[]>>> = Object.freeze({
  grove: ['#f4c542', '#f2efe4', '#e07a3a'], capital: ['#f2efe4', '#f4c542', '#8fb7e8'], salt: ['#f2efe4', '#9cc7dd'], sky: ['#9cb8f0', '#f2efe4'], marrow: ['#e0a040', '#c8663a'], vesper: ['#c4a6e0', '#efe6f4'],
});

interface Flyer { on: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; pitch: number; bank: number; flap: number; hz: number; t: number; size: number; a: number; r: number; home: number }
export interface FlyerGround { onWater(x: number, z: number): boolean; surfaceY(x: number, z: number): number }

const TAU = Math.PI * 2;
const wrap = (a: number): number => { let x = a % TAU; if (x > Math.PI) x -= TAU; else if (x <= -Math.PI) x += TAU; return x; };

export class Flyers {
  readonly mesh: Mesh;
  readonly material: MeshBasicNodeMaterial;
  /** a flock went up out of the grass at (x, y, z) (the client's sound) */
  onStartle: ((x: number, y: number, z: number) => void) | null = null;
  private readonly geometry: InstancedBufferGeometry;
  private readonly place: InstancedBufferAttribute;    // x, y, z, size (span, m)
  private readonly turn: InstancedBufferAttribute;     // yaw, pitch, bank, flap angle
  private readonly paint: InstancedBufferAttribute;    // rgb, 1 = butterfly
  private readonly f: Flyer[] = [];
  private readonly rnd = mulberry32(0xb12d5);
  private ground: FlyerGround | null = null;
  private biome: Biome | null = null;
  private flowers: readonly (readonly [number, number])[] = [];
  private look: SkyLook | null = null;
  private crossIn = 4;
  private startIn = 3;
  private hangX = 0; private hangY = 0; private hangZ = 0; private hanging = false;
  private lastX = Number.NaN; private lastZ = 0; private paceX = 0; private paceZ = 0;
  private near = 0;
  private t = 0;

  constructor(private readonly light: UniformNode<'vec3', Vector3>) {
    const g = new InstancedBufferGeometry();
    g.name = 'ewa:flyers';
    // x: out along the wing (−1 … 1 of half a span), y: 0, z: along the body (+ forward); normal.x: 1 on a wing, 0 on the body; normal.y the bent outer half
    const pos: number[] = []; const part: number[] = []; const idx: number[] = [];
    const v = (x: number, y: number, z: number, wing: number, tip: number): number => { pos.push(x, y, z); part.push(wing, tip, 0); return pos.length / 3 - 1; };
    const nose = v(0, 0.02, 0.36, 0, 0); const l = v(0.075, 0, 0.02, 0, 0); const r = v(-0.075, 0, 0.02, 0, 0); const tail = v(0, 0, -0.42, 0, 0); const back = v(0, 0.07, 0.04, 0, 0);
    const tl = v(0.1, 0, -0.48, 0, 0); const tr = v(-0.1, 0, -0.48, 0, 0);
    idx.push(nose, l, back, nose, back, r, back, l, tail, back, tail, r, tail, tl, tr);
    for (const s of [1, -1]) {
      const a = v(s * 0.05, 0, 0.17, 1, 0); const b = v(s * 0.05, 0, -0.16, 1, 0); const c = v(s * 0.52, 0, 0.2, 1, 0); const d = v(s * 0.5, 0, -0.17, 1, 0); const e = v(s, 0, -0.04, 1, 1);
      idx.push(a, c, b, b, c, d, c, e, d);
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('aPart', new BufferAttribute(new Float32Array(part), 3));
    g.setIndex(idx);
    const dyn = (): InstancedBufferAttribute => { const a = new InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(DynamicDrawUsage); return a; };
    this.place = dyn(); this.turn = dyn(); this.paint = new InstancedBufferAttribute(new Float32Array(N * 4), 4);
    g.setAttribute('aPlace', this.place); g.setAttribute('aTurn', this.turn); g.setAttribute('aPaint', this.paint);
    g.instanceCount = N;
    this.geometry = g;
    for (let i = 0; i < N; i++) this.f.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, bank: 0, flap: 0, hz: 3, t: this.rnd() * 10, size: 0, a: 0, r: 1, home: 0 });
    this.material = this.build();
    const m = new Mesh(g, this.material);
    m.name = 'ewa:flyers';
    m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = false;
    m.layers.set(LAYERS.fx);
    m.renderOrder = 5;
    m.visible = false;
    this.mesh = m;
  }

  /** The loaded zone: its ground, its biome and where flowers stand (butterflies keep to them). */
  onZone(ground: FlyerGround | null, biome: Biome | null, flowers: readonly (readonly [number, number])[]): void {
    this.ground = ground; this.biome = biome; this.flowers = flowers; this.look = null; this.hanging = false; this.lastX = Number.NaN; this.paceX = this.paceZ = 0;
    this.crossIn = 5 + this.rnd() * 8; this.startIn = 4;
    for (const f of this.f) f.on = false;
    const wings = (biome !== null ? WINGS[biome] : undefined) ?? [];
    for (let i = FLYERS.flock + FLYERS.startled, k = 0; i < N; i++, k++) this.colour(i, wings[k % Math.max(1, wings.length)] ?? '#ffffff', 1);
    this.mesh.visible = false;
  }

  /** How many are in the air (tests). */
  get flying(): number { let n = 0; for (const f of this.f) if (f.on) n++; return n; }

  /**
   * Per frame. (fx, fz) = the camera's flat forward, `eyeY` its height; `k` = the preset's share, 0 = none of this at all (indoors, reduced
   * effects). Zero allocation.
   */
  update(dtS: number, focus: Vector3, eye: Vector3, fx: number, fz: number, daylight: number, w: WeatherKind, k: number): void {
    const g = this.ground;
    if (g === null || k <= 0) { if (this.mesh.visible) { for (const f of this.f) f.on = false; this.mesh.visible = false; this.hanging = false; } return; }
    const dt = Math.min(0.1, Math.max(0, dtS));
    this.t += dt;
    const look = skyLook(this.biome, daylight, w);
    if (look !== this.look) this.retune(look);
    // how fast the player goes
    if (Number.isFinite(this.lastX) && dt > 0) {
      const q = 1 - Math.exp(-dt * 6); const vx = (focus.x - this.lastX) / dt; const vz = (focus.z - this.lastZ) / dt;
      if (Math.hypot(vx, vz) < 30) { this.paceX += (vx - this.paceX) * q; this.paceZ += (vz - this.paceZ) * q; }
    }
    this.lastX = focus.x; this.lastZ = focus.z;
    if (look !== null) { if (look.kind === 'cross') this.cross(dt, look, eye, fx, fz, k); else this.hang(dt, look, g, focus, fx, fz, k); }
    this.startle(dt, g, focus, daylight, w, k);
    this.flutter(dt, g, focus, daylight, w, k);
    this.write();
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }

  // ---- the sky ----

  private retune(look: SkyLook | null): void {
    this.look = look; this.hanging = false;
    for (let i = 0; i < FLYERS.flock; i++) {
      const f = this.f[i]!; f.on = false;
      if (look !== null) { this.colour(i, look.color, 0); f.hz = look.flapHz * (0.88 + this.rnd() * 0.24); }
    }
  }

  private cross(dt: number, l: SkyLook, eye: Vector3, fx: number, fz: number, k: number): void {
    const n = Math.max(3, Math.round(Math.min(FLYERS.flock, l.count) * Math.min(1, k)));
    if (!this.f[0]!.on) {
      this.crossIn -= dt;
      if (this.crossIn > 0) return;
      this.crossIn = this.between(FLYERS.crossEveryS);
      const far = this.between(FLYERS.crossM); const side = this.rnd() < 0.5 ? 1 : -1;
      const y = eye.y + far * Math.tan(this.between(FLYERS.elevation));
      // in from one edge of the picture, out over the other, a little nearer or farther on the way
      const rx = -fz * side; const rz = fx * side; const slant = (this.rnd() - 0.5) * 0.6;
      const v = FLYERS.crossMps * (0.85 + this.rnd() * 0.3); const vx = (-rx + fx * slant) * v; const vz = (-rz + fz * slant) * v;
      for (let i = 0; i < n; i++) {
        const f = this.f[i]!; const row = Math.ceil(i / 2); const wing = i % 2 === 0 ? 1 : -1;
        // a loose wedge, never drawn with a ruler
        const b = row * 1.5 + this.rnd() * 0.9; const s = wing * (row * 1.25 + this.rnd() * 0.7); const u = 1 / Math.hypot(vx, vz);
        f.x = eye.x + fx * far + rx * far * 0.95 - vx * u * b - vz * u * s; f.z = eye.z + fz * far + rz * far * 0.95 - vz * u * b + vx * u * s;
        f.y = y + (this.rnd() - 0.5) * 1.2; f.vx = vx; f.vz = vz; f.home = f.y; f.size = l.span * (0.9 + this.rnd() * 0.2); f.yaw = Math.atan2(vx, vz); f.pitch = 0; f.bank = 0; f.t = this.rnd() * 9; f.r = far * 2.3; f.a = 0; f.on = true;
      }
      return;
    }
    for (let i = 0; i < FLYERS.flock; i++) {
      const f = this.f[i]!; if (!f.on) continue;
      f.t += dt; f.x += f.vx * dt; f.z += f.vz * dt; f.a += Math.hypot(f.vx, f.vz) * dt;
      f.y = f.home + Math.sin(this.t * 0.7 + i) * 0.35;
      this.wings(f, l.glide, i);
      if (f.a > f.r) f.on = false;
    }
    // the last of the flock keeps the first slot's rest: the whole wedge goes within a second
  }

  private hang(dt: number, l: SkyLook, g: FlyerGround, focus: Vector3, fx: number, fz: number, k: number): void {
    const n = Math.max(2, Math.round(Math.min(FLYERS.flock, l.count) * Math.min(1, k)));
    // their place: over water if there is any ahead, else over the ground ahead
    if (!this.hanging || Math.hypot(this.hangX - focus.x, this.hangZ - focus.z) > FLYERS.hangM * 1.7) {
      let bx = focus.x + fx * FLYERS.hangM * (l.night ? 0.35 : 0.8); let bz = focus.z + fz * FLYERS.hangM * (l.night ? 0.35 : 0.8);
      if (!l.night) for (let q = 0; q < 14; q++) {
        const a = this.rnd() * TAU; const d = FLYERS.hangM * (0.4 + this.rnd() * 0.75); const x = focus.x + Math.cos(a) * d; const z = focus.z + Math.sin(a) * d;
        if (g.onWater(x, z)) { bx = x; bz = z; break; }
      }
      const y = g.surfaceY(bx, bz);
      const fresh = !this.hanging;
      this.hangX = bx; this.hangZ = bz; this.hangY = (Number.isFinite(y) ? Math.max(y, focus.y) : focus.y) + (l.night ? 2.6 : 7);
      this.hanging = true;
      for (let i = 0; i < n && fresh; i++) {
        const f = this.f[i]!;
        f.a = this.rnd() * TAU; f.r = (l.night ? 3 : 7) + this.rnd() * (l.night ? 4 : 8); f.home = (this.rnd() - 0.3) * (l.night ? 1.6 : 4); f.size = l.span * (0.9 + this.rnd() * 0.2); f.vy = this.rnd() < 0.5 ? 1 : -1; f.vx = l.night ? 5 : 3.4 + this.rnd(); f.t = this.rnd() * 9; f.on = true;
        f.x = bx + Math.cos(f.a) * f.r; f.z = bz + Math.sin(f.a) * f.r; f.y = this.hangY + f.home;
      }
    }
    for (let i = 0; i < FLYERS.flock; i++) {
      const f = this.f[i]!; if (!f.on) continue;
      f.t += dt; f.a += (f.vy * f.vx * dt) / f.r;
      const jit = l.night ? Math.sin(this.t * 3.1 + i * 2.3) * 0.9 + Math.sin(this.t * 5.7 + i) * 0.5 : Math.sin(this.t * 0.23 + i * 1.7) * 2.2;
      const tx = this.hangX + Math.cos(f.a) * (f.r + jit); const tz = this.hangZ + Math.sin(f.a) * (f.r + jit);
      const ty = this.hangY + f.home + Math.sin(this.t * (l.night ? 2.3 : 0.4) + i * 1.3) * (l.night ? 0.6 : 0.9);
      const q = 1 - Math.exp(-dt * (l.night ? 5 : 1.6)); const x = f.x; const z = f.z;
      f.x += (tx - f.x) * q; f.z += (tz - f.z) * q; f.y += (ty - f.y) * q;
      const mx = f.x - x; const mz = f.z - z;
      if (mx * mx + mz * mz > 1e-8) { const yaw = Math.atan2(mx, mz); const d = wrap(yaw - f.yaw); f.yaw = wrap(f.yaw + d * Math.min(1, dt * 6)); f.bank += (Math.max(-0.6, Math.min(0.6, -f.vy * 0.35)) - f.bank) * Math.min(1, dt * 3); }
      this.wings(f, l.glide, i);
    }
  }

  /** Beats, then lies on the air for a while: `glide` is the share of the time it does. */
  private wings(f: Flyer, glide: number, i: number): void {
    const s = Math.sin(this.t * 0.55 + i * 2.1) * 0.5 + 0.5;
    const beat = Math.min(1, Math.max(0, (s - glide) / 0.12));
    f.flap = 0.12 + Math.sin(f.t * TAU * f.hz) * 0.75 * beat;
  }

  // ---- out of the grass ----

  private startle(dt: number, g: FlyerGround, focus: Vector3, daylight: number, w: WeatherKind, k: number): void {
    const from = FLYERS.flock; const to = from + FLYERS.startled;
    this.startIn -= dt;
    const pace = Math.hypot(this.paceX, this.paceZ);
    if (this.startIn <= 0 && pace > FLYERS.startMps && daylight > 0.3 && w !== 'hail') {
      const ux = this.paceX / pace; const uz = this.paceZ / pace; const ahead = this.between(FLYERS.startAheadM); const side = (this.rnd() - 0.5) * 6;
      const x = focus.x + ux * ahead - uz * side; const z = focus.z + uz * ahead + ux * side; const y = g.surfaceY(x, z);
      if (Number.isFinite(y) && Math.abs(y - focus.y) < 2.5 && !g.onWater(x, z)) {
        this.startIn = this.between(FLYERS.startRestS);
        const n = Math.max(3, Math.round(FLYERS.startled * Math.min(1, k)));
        for (let i = from; i < from + n; i++) {
          const f = this.f[i]!; const a = Math.atan2(ux, uz) + (side > 0 ? -1 : 1) * 0.5 + (this.rnd() - 0.5) * 1.5; const v = 5 + this.rnd() * 2.5;
          f.x = x + (this.rnd() - 0.5) * 2.4; f.z = z + (this.rnd() - 0.5) * 2.4; f.y = y + 0.08; f.vx = Math.sin(a) * v; f.vz = Math.cos(a) * v; f.vy = 2.6 + this.rnd() * 1.6;
          f.yaw = a; f.pitch = 0.5; f.bank = 0; f.size = 0.34 + this.rnd() * 0.08; f.hz = 9 + this.rnd() * 3; f.t = -this.rnd() * 0.35; f.r = FLYERS.startLifeS; f.on = true;
          this.colour(i, this.biome === 'sky' || this.biome === 'salt' ? '#d9d5cb' : '#6b5540', 0);
        }
        this.onStartle?.(x, y, z);
      } else this.startIn = 1;
    }
    for (let i = from; i < to; i++) {
      const f = this.f[i]!; if (!f.on) continue;
      f.t += dt;
      if (f.t < 0) continue;                                         // each goes up a moment after the last
      const u = Math.min(1, f.t / 0.35);
      f.x += f.vx * u * dt; f.z += f.vz * u * dt; f.y += f.vy * u * dt; f.vy += (1.1 - f.vy) * Math.min(1, dt * 0.8); f.pitch = 0.45 * (f.vy / 4);
      f.flap = Math.sin(f.t * TAU * f.hz) * 0.95;
      if (f.t > f.r) f.on = false;
    }
  }

  // ---- over the flowers ----

  private flutter(dt: number, g: FlyerGround, focus: Vector3, daylight: number, w: WeatherKind, k: number): void {
    const from = FLYERS.flock + FLYERS.startled; const n = Math.round(FLYERS.butterflies * Math.min(1, k));
    const fair = daylight > 0.42 && (w === 'none' || w === 'sun') && this.biome !== null && WINGS[this.biome] !== undefined && this.flowers.length > 0;
    this.near = (this.near + 1) % 24;
    for (let i = from; i < from + n; i++) {
      const f = this.f[i]!;
      if (!f.on) {
        if (!fair || (i - from) * 3 !== this.near) continue;          // one try every few frames
        const at = this.flowers[Math.floor(this.rnd() * this.flowers.length)]!;
        if (Math.hypot(at[0] - focus.x, at[1] - focus.z) > FLYERS.butterflyM) continue;
        f.vx = at[0]; f.vz = at[1]; f.x = at[0] + (this.rnd() - 0.5) * 2; f.z = at[1] + (this.rnd() - 0.5) * 2;
        const y = g.surfaceY(f.x, f.z); if (!Number.isFinite(y)) continue;
        f.home = y; f.y = y + 0.5; f.a = this.rnd() * TAU; f.hz = 5.5 + this.rnd() * 2; f.t = this.rnd() * 20; f.size = 0; f.r = 0.13 + this.rnd() * 0.05; f.pitch = 0.25; f.on = true;
        continue;
      }
      f.t += dt;
      const gone = !fair || Math.hypot(f.x - focus.x, f.z - focus.z) > FLYERS.butterflyM * 1.35;
      f.size += ((gone ? 0 : f.r) - f.size) * Math.min(1, dt * 2.5);
      if (gone && f.size < 0.01) { f.on = false; continue; }
      // a few seconds sitting with slow wings, then on to the next bloom in short, crooked dashes
      const sits = (f.t * 0.11 + i * 0.37) % 1 < 0.3;
      f.a += (Math.sin(f.t * 1.9 + i) * 2.6 + Math.sin(f.t * 0.7)) * dt;
      const tx = f.vx + Math.cos(f.t * 0.45 + i) * 1.5; const tz = f.vz + Math.sin(f.t * 0.37 + i * 2) * 1.5;
      f.a += wrap(Math.atan2(tx - f.x, tz - f.z) - f.a) * Math.min(1, dt * 1.6);
      const v = sits ? 0 : 0.85; f.x += Math.sin(f.a) * v * dt; f.z += Math.cos(f.a) * v * dt;
      const up = sits ? 0.32 : 0.75 + Math.sin(f.t * 1.3 + i) * 0.3 + Math.abs(Math.sin(f.t * TAU * f.hz * 0.5)) * 0.07;
      f.y += (f.home + up - f.y) * Math.min(1, dt * 3);
      f.yaw = f.a; f.bank = Math.sin(f.t * 3) * 0.2;
      f.flap = sits ? 0.95 + Math.sin(f.t * 2.2) * 0.35 : 0.35 + Math.sin(f.t * TAU * f.hz) * 0.95;
    }
    for (let i = from + n; i < N; i++) this.f[i]!.on = false;
  }

  // ---- parts ----

  private write(): void {
    const p = this.place.array as Float32Array; const t = this.turn.array as Float32Array; let any = false;
    for (let i = 0; i < N; i++) {
      const f = this.f[i]!; const o = i * 4;
      if (!f.on) { p[o + 3] = 0; continue; }
      any = true;
      // a startled bird is not there before it goes up, and thins out into the distance
      const s = i >= FLYERS.flock && i < FLYERS.flock + FLYERS.startled ? (f.t < 0 ? 0 : f.size * Math.min(1, f.t * 8) * Math.min(1, (f.r - f.t) * 1.6)) : f.size;
      p[o] = f.x; p[o + 1] = f.y; p[o + 2] = f.z; p[o + 3] = Math.max(0, s);
      t[o] = f.yaw; t[o + 1] = f.pitch; t[o + 2] = f.bank; t[o + 3] = f.flap;
    }
    this.mesh.visible = any;
    if (any) { this.place.needsUpdate = true; this.turn.needsUpdate = true; }
  }

  private colour(i: number, hex: string, butterfly: number): void {
    hexToLinearInto(hex, _c);
    const a = this.paint.array as Float32Array; a[i * 4] = _c.r; a[i * 4 + 1] = _c.g; a[i * 4 + 2] = _c.b; a[i * 4 + 3] = butterfly;
    this.paint.needsUpdate = true;
  }
  private between(r: readonly [number, number]): number { return r[0] + this.rnd() * (r[1] - r[0]); }

  private build(): MeshBasicNodeMaterial {
    type F = Node<'float'>; type V3 = Node<'vec3'>; type V4 = Node<'vec4'>;
    const m = new MeshBasicNodeMaterial();
    const at = attribute('aPlace', 'vec4') as unknown as V4; const tn = attribute('aTurn', 'vec4') as unknown as V4; const col = attribute('aPaint', 'vec4') as unknown as V4;
    const q = attribute('position', 'vec3') as unknown as V3; const part = attribute('aPart', 'vec3') as unknown as V3;
    // a butterfly's wings are as deep as they are long, its body a thread
    const z0 = mix(q.z, q.z.mul(mix(float(0.55), float(3.1), part.x)), col.w) as unknown as F;
    const bx = mix(q.x, q.x.mul(mix(float(0.5), float(1), part.x)), col.w) as unknown as F;
    // the wing turns about the shoulder, its outer half lags behind and folds a little on the way up
    const out = abs(bx) as unknown as F; const sd = sign(bx) as unknown as F;
    const inner = out.min(0.5); const outer = out.sub(0.5).max(0);
    const a1 = tn.w.mul(part.x) as unknown as F; const a2 = tn.w.mul(mix(float(0.45), float(1), col.w)).mul(part.x) as unknown as F;
    const x1 = sd.mul(inner.mul(cos(a1)).add(outer.mul(cos(a2)))) as unknown as F;
    const y1 = q.y.add(inner.mul(sin(a1)).add(outer.mul(sin(a2)))) as unknown as F;
    // bank about the body, pitch, then the heading
    const cb = cos(tn.z); const sb = sin(tn.z); const x2 = x1.mul(cb).sub(y1.mul(sb)); const y2 = x1.mul(sb).add(y1.mul(cb));
    const cp = cos(tn.y); const sp = sin(tn.y); const y3 = y2.mul(cp).add(z0.mul(sp)); const z3 = z0.mul(cp).sub(y2.mul(sp));
    const cy = cos(tn.x); const sy = sin(tn.x);
    const wx = x2.mul(cy).add(z3.mul(sy)); const wz = z3.mul(cy).sub(x2.mul(sy));
    m.positionNode = at.xyz.add(vec3(wx, y3, wz).mul(at.w.mul(0.5))) as unknown as V3;
    // the tips darker, the lifted wing lighter
    const shade = float(0.82).add(sin(a1).mul(0.2)).sub(part.y.mul(0.22)) as unknown as F;
    const vc = varying(col.xyz.mul(shade).mul(mix(float(1), mix(float(0.12), float(1), part.x), col.w))) as unknown as V3;
    // a butterfly's wing is dark along its edge
    const vEdge = varying(vec3(out, q.z.abs().mul(4.6), col.w)) as unknown as V3;
    const edge = smoothstep(0.62, 0.86, max(vEdge.x, vEdge.y)).mul(vEdge.z).mul(0.86);
    m.colorNode = vec4(vc.mul(float(1).sub(edge)).mul(this.light as unknown as V3), 1) as unknown as V4;
    m.side = DoubleSide;
    m.fog = true;
    m.mrtNode = overlayMrt(true);
    m.name = 'ewa:flyers';
    m.userData = { ewaClass: 'fx' };
    return m;
  }
}
const _c = new Color();
