/** The far land (zone/vista*.ts): outside the zone or under it, the same every time, and cheap. */
import { describe, expect, it } from 'vitest';
import { FAR, landAt, vistaOf, vistaSteps } from '../src/zone/vistaBuild.js';
import { VISTAS } from '../src/zone/vistaPlaces.js';
import { VISTA, stormFlash } from '../src/zone/vista.js';
import { FarGeometry } from '../src/zone/vistaShapes.js';
import { MIRROR, bakeMirror } from '../src/materials/waterMirror.js';
import { heightClamped } from '../src/terrain/field.js';
import type { BufferGeometry } from 'three/webgpu';
import type { ZoneSpec } from '../src/contracts.js';
import { realSpec } from './zone-helpers.js';

const build = (s: ZoneSpec): BufferGeometry | null => { const it = vistaSteps(s); for (;;) { const r = it.next(); if (r.done === true) return r.value; } };

describe('the far land', () => {
  for (const id of Object.keys(VISTAS)) it(`${id}: places stand outside the zone; the same land twice; a budget`, () => {
    const spec = realSpec(id as never); const half = spec.heightfield.size / 2;
    for (const p of vistaOf(id)!.places) expect(Math.max(Math.abs(p.x), Math.abs(p.z)) - (p.w ?? 0) * 0.2, `${p.kind} at ${p.x}, ${p.z}`).toBeGreaterThan(half);
    const t0 = performance.now(); const a = build(spec)!; const ms = performance.now() - t0; const b = build(spec)!;
    const tris = a.getAttribute('position').count / 3; console.log(`${id}: ${tris} triangles, ${ms.toFixed(0)} ms, ${(a.getAttribute('position').count * 48 / 1e6).toFixed(1)} MB`);
    expect(Array.from(a.getAttribute('position').array.slice(0, 900))).toEqual(Array.from(b.getAttribute('position').array.slice(0, 900)));
    expect(tris).toBeLessThan(spec.regions === undefined ? 9000 : 60000);
    expect(Array.from(a.getAttribute('position').array).every(Number.isFinite)).toBe(true);
  });

  it('the zone\'s own far copy lies under the real ground, so it never shows through it', () => {
    const spec = realSpec('ewa_utopia'); const g = build(spec)!; const p = g.getAttribute('position'); const how = g.getAttribute('ewaFar'); const n = g.getAttribute('normal'); let over = 0; let seen = 0;
    for (let i = 0; i < p.count; i++) { if (how.getZ(i) !== 1 || how.getY(i) === 1 || n.getY(i) < 0.95) continue; const x = p.getX(i); const z = p.getZ(i); if (Math.abs(((x + 384) / FAR.cellM) % 1) > 1e-3 && Math.abs(((x + 384) / FAR.cellM) % 1) < 0.999) continue; seen++; if (p.getY(i) > heightClamped(spec.heightfield, x, z) + 0.05) over++; }
    expect(seen).toBeGreaterThan(5000); expect(over / seen).toBeLessThan(0.02);
  });

  it('the compass runs round without a seam', () => {
    const L = VISTAS.ewa_utopia!.land; for (let d = 0; d < 360; d += 1) expect(Math.abs(landAt(L, d).rise - landAt(L, d + 1).rise)).toBeLessThan(6);
    expect(landAt(L, 359.99).rise).toBeCloseTo(landAt(L, 0).rise, 0);
  });

  it('is folded behind everything the zone draws, in order', () => {
    const depth = (d: number): number => VISTA.depth[0] + (VISTA.depth[1] - VISTA.depth[0]) * Math.min(1, d / VISTA.reachM);
    const near = (d: number): number => (220 / 219.5) * (1 - 0.5 / d);
    expect(near(190)).toBeLessThan(depth(190)); expect(depth(400)).toBeLessThan(depth(900)); expect(depth(9999)).toBeLessThan(1);
  });

  it('the far storm flashes now and then, briefly', () => {
    let lit = 0; for (let t = 0; t < 600; t += 0.02) { const f = stormFlash(t); expect(f).toBeGreaterThanOrEqual(0); expect(f).toBeLessThanOrEqual(1); if (f > 0.2) lit++; }
    expect(lit).toBeGreaterThan(50); expect(lit / 30000).toBeLessThan(0.05);
  });
  it('the lake\'s mirror: what stands somewhere is in its strip there, the nearer before the farther, and over the peaks it is empty', () => {
    const box = (g: FarGeometry, x: number, z: number, h: number, c: readonly [number, number, number]): void => { g.rings([[x, 0, z, 30], [x, h, z, 30]], 6, () => ({ color: c })); };
    const g = new FarGeometry(); box(g, 0, -400, 200, [1, 0, 0]); box(g, 0, -200, 40, [0, 1, 0]); box(g, 300, 0, 60, [0, 0, 1]);
    const d = bakeMirror(g.build(), 0, 0, 0); const at = (u: number, tan: number): number[] => { const o = (Math.floor((tan / MIRROR.top) * MIRROR.h) * MIRROR.w + (Math.floor(u * MIRROR.w) % MIRROR.w)) * 4; return [d[o]!, d[o + 1]!, d[o + 2]!, d[o + 3]!]; };
    // north is three quarters round, east at the seam, south at a quarter
    expect(at(0.75, 0.1)[1]).toBeGreaterThan(150); expect(at(0.75, 0.1)[0]).toBe(0); expect(at(0.75, 0.4)[0]).toBeGreaterThan(150); expect(at(0.75, 0.8)[3]).toBe(0);
    expect(at(0, 0.1)[2]).toBeGreaterThan(150); expect(at(0.999, 0.1)[2]).toBeGreaterThan(150); expect(at(0.25, 0.1)[3]).toBe(0);
  });

  it('its thin air and its glow stay there: an arena, which is no zone, has its own', async () => {
    const { ZoneSystem } = await import('../src/zone/system.js');
    let air = 0; const glow = new Map<string, number>();
    const sys = new ZoneSystem({ day: { setAirClear: (k: number) => { air = k; } }, materials: { setGlow: (id: string, g: number) => glow.set(id, g) } } as never);
    const inside = sys as unknown as { thinAir: boolean; glow: number };
    air = 0.8; inside.thinAir = true; inside.glow = 0.3;   // as `farLand` leaves them
    sys.update();
    expect(air).toBe(0); expect(glow.size).toBeGreaterThan(0); expect([...glow.values()].every((g) => g === 1)).toBe(true);
    air = 0.5; sys.update();
    expect(air).toBe(0.5);                                  // once: from then on it is somebody else's
  });
});
