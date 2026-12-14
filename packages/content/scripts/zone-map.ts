/**
 * Top-down debug maps of the zone sculpts (`src/sculpt.ts`, `src/data/sculpts.ts`): hillshade by height, water (blue),
 * bridge decks (brown), unwalkable samples (red tint), walkable but unreachable from the spawn (magenta), roads, door
 * paths and bridge centrelines, tall-grass patches (green), buildings, the set-piece (yellow), authored points (red),
 * the spawn (white), obstacles (cyan). Two pixels per sample.
 *
 * A Dreamrift floor id (`dream_<yyyymmdd>_<floor>`, e.g. `dream_20261210_0`) draws the generated floor: echoes
 * (orange), caches (cyan), the lore tablet (blue), the Waking Stair (violet ring), the Deep's boss point (black);
 * `<dream id>@<attempt>` draws that attempt of the generator unvalidated (diagnostics).
 * A Giant Den chamber id (`den_<8 hex>_<0..3>`, e.g. `den_0badc0de_0`) draws that chamber's generated floor.
 *
 *   npx tsx packages/content/scripts/zone-map.ts <out dir> [zone id ...]
 */
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { ZONES } from '../src/data/zones';
import { buildZoneSurface, getZoneSurface, walkableComponent } from '../src/heightfield';
import type { ZoneSurface } from '../src/heightfield';
import { setPieceFor } from '../src/plan';
import { DREAM_BOSS_POINT, isDreamZoneId } from '../src/dreamrift';
import { dreamFloorBuild, dreamFloorProblems, draftDreamFloor } from '../src/dreamFloor';
import { isDenZoneId } from '../src/giantDen';
import { denFloorBuild } from '../src/denFloor';
import type { ZoneDef, ZoneId } from '../src/types';

const out = process.argv[2]!;
const ids = process.argv.slice(3);
const crcTable = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b: Buffer): number => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function png(w: number, h: number, rgb: Uint8Array): Buffer {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  const chunk = (t: string, d: Buffer): Buffer => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
// `dream_<yyyymmdd>_<n>@<attempt>` draws that one attempt of the generator, unvalidated (diagnostics)
const attemptOf = new Map<string, number>();
const dreamIds = ids.filter((id) => isDreamZoneId(id.split('@')[0]!)).map((id) => {
  const [base, at] = id.split('@');
  if (at !== undefined) attemptOf.set(base!, Number(at));
  return base as ZoneId;
});
const drafts = new Map<string, { zone: ZoneDef; surface: ZoneSurface; label: string }>();
for (const id of dreamIds) {
  const at = attemptOf.get(id);
  if (at === undefined) { const b = dreamFloorBuild(id); drafts.set(id, { zone: b.zone, surface: b.surface, label: ` attempt ${b.attempt}${b.fallback ? ' FALLBACK' : ''} [${b.landforms.join(', ')}]${b.rejected.length > 0 ? ` rejected: ${b.rejected.join('; ')}` : ''}` }); continue; }
  const dr = draftDreamFloor(id, at);
  const surface = buildZoneSurface(dr.zone, { sculpt: dr.sculpt, setPiece: setPieceFor(id) });
  drafts.set(id, { zone: dr.zone, surface, label: ` draft @${at} [${dr.landforms.join(', ')}] problems: ${dreamFloorProblems(dr.zone, surface).join('; ') || 'none'}` });
}
// a Giant Den chamber (`den_<8 hex>_<0..3>`) draws its generated floor
const denIds = ids.filter((id) => isDenZoneId(id));
for (const id of denIds) {
  const b = denFloorBuild(id as never);
  drafts.set(id, { zone: b.zone, surface: b.surface, label: ` attempt ${b.attempt}${b.fallback ? ' FALLBACK' : ''}${b.problems.length > 0 ? ` problems: ${b.problems.join('; ')}` : ''}` });
}
const zones: ZoneDef[] = [...ZONES.filter((z) => ids.length === 0 || ids.includes(z.id)), ...dreamIds.map((id) => drafts.get(id)!.zone), ...denIds.map((id) => drafts.get(id)!.zone)];
for (const z of zones) {
  const surf = drafts.get(z.id)?.surface ?? getZoneSurface(z.id);
  const h = surf.heightfield; const plan = surf.plan;
  const n = h.res; const px = 2; const W = n * px;
  const img = new Uint8Array(W * W * 3);
  let lo = Infinity; let hi = -Infinity;
  for (const v of h.heights) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const reach = walkableComponent(h, z.spawn.x, z.spawn.z);
  const set = (x: number, y: number, r: number, g: number, b: number): void => { if (x < 0 || y < 0 || x >= W || y >= W) return; const i = (y * W + x) * 3; img[i] = r; img[i + 1] = g; img[i + 2] = b; };
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) {
    const i = row * n + col;
    const e = (h.heights[i]! - lo) / Math.max(1e-6, hi - lo);
    const hx = col > 0 && col < n - 1 ? h.heights[i + 1]! - h.heights[i - 1]! : 0;
    const hz = row > 0 && row < n - 1 ? h.heights[i + n]! - h.heights[i - n]! : 0;
    const shade = Math.max(0.35, Math.min(1.3, 1 - (hx + hz) * 0.9));
    let r = (90 + 120 * e) * shade; let g = (110 + 100 * e) * shade; let b = (70 + 60 * e) * shade;
    if (h.water[i] === 1) { r = 40; g = 90 + 40 * e; b = 170; if (h.walkable[i] === 1) { r = 150; g = 100; b = 50; } }
    else if (h.walkable[i] === 0) { r = r * 0.6 + 60; g *= 0.55; b *= 0.55; }
    else if (reach[i] === 0) { r = 200; g = 60; b = 200; }
    for (let a = 0; a < px; a++) for (let c = 0; c < px; c++) set(col * px + c, row * px + a, r, g, b);
  }
  const toPx = (x: number, zz: number): [number, number] => [Math.round(((x - h.originX) / h.step) * px), Math.round(((zz - h.originZ) / h.step) * px)];
  const dot = (x: number, zz: number, r: number, c: [number, number, number]): void => { const [cx, cy] = toPx(x, zz); for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) set(cx + dx, cy + dy, ...c); };
  for (const rd of [...plan.roads, ...plan.doorPaths]) for (let k = 0; k + 1 < rd.points.length; k++) {
    const a = rd.points[k]!; const b = rd.points[k + 1]!; const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 0; t <= L; t += 0.5) { const x = a[0] + ((b[0] - a[0]) * t) / L; const zz = a[1] + ((b[1] - a[1]) * t) / L; const [cx, cy] = toPx(x, zz); set(cx, cy, 235, 225, 190); }
  }
  for (const e of plan.grassPatches) for (let a = 0; a < 360; a += 3) { const r = (a * Math.PI) / 180; const c = Math.cos(e.yaw); const s = Math.sin(e.yaw); const lx = Math.cos(r) * e.rx; const lz = Math.sin(r) * e.rz; dot(e.x + c * lx + s * lz, e.z - s * lx + c * lz, 1, [40, 220, 60]); }
  for (const b of plan.bridges) for (const [x, zz] of b.points) dot(x, zz, 2, [255, 140, 0]);
  for (const s of plan.solids) if (s.source === 'building') dot(s.shape.x, s.shape.z, 4, [60, 60, 60]);
  dot(plan.setPiece.x, plan.setPiece.z, 5, [255, 255, 0]);
  for (const [x, zz] of plan.points) dot(x, zz, 3, [255, 30, 30]);
  dot(z.spawn.x, z.spawn.z, 4, [255, 255, 255]);
  for (const o of z.obstacles ?? []) dot(o.x, o.z, 3, [0, 200, 255]);
  let extra = '';
  if (isDreamZoneId(z.id)) {
    const ring = (x: number, zz: number, r: number, c: [number, number, number]): void => { const [cx, cy] = toPx(x, zz); for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const d2 = dx * dx + dy * dy; if (d2 <= r * r && d2 >= (r - 2) * (r - 2)) set(cx + dx, cy + dy, ...c); } };
    for (const t of z.trainers) dot(t.x, t.z, 5, [255, 140, 20]);
    for (const i of z.items) dot(i.x, i.z, 5, [0, 230, 255]);
    for (const l of z.lore) dot(l.x, l.z, 4, [60, 90, 255]);
    for (const w of z.warps) ring(w.x, w.z, 9, [190, 60, 255]);
    if (z.warps.length === 0) dot(DREAM_BOSS_POINT.x, DREAM_BOSS_POINT.z, 6, [0, 0, 0]);
    extra = ` ${z.biome} grass ${plan.grassPatches.length}${drafts.get(z.id)!.label}`;
  }
  const at = attemptOf.get(z.id);
  writeFileSync(`${out}/${z.id}${at === undefined ? '' : `@${at}`}.png`, png(W, W, img));
  let walk = 0; for (const v of h.walkable) walk += v;
  console.log(`${z.id}: h ${lo.toFixed(1)}..${hi.toFixed(1)} walk ${(walk / h.walkable.length).toFixed(2)} bridges ${plan.bridges.length} water ${plan.water.length}${extra}`);
}
