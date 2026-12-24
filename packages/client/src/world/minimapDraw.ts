/**
 * Phase C3 — the HUD minimap's drawing, React-free. A minimap shows one VIEW: the zone's playable square, or —
 * standing inside a hall (content `interiorAt`) — that hall's footprint. Each view's BASE (walkable / water bits of
 * the content heightfield, exits, gym / shop / healer doors) is rasterised ONCE into an offscreen canvas with
 * `createImageData` + `putImageData` (never `getImageData`); the 4 Hz tick only blits the base and draws the dots
 * (the player with a heading tick, nearby players) — no allocation per tick beyond what the 2D context does.
 *
 * Coordinates: a view has a frame — the zone view is world-aligned (x → right, z → down, n = −z up, as on the world
 * map); a hall view is the hall's own frame (rotated by its placement yaw, the door wall at the bottom), so it matches
 * the camera, which turns to the hall inside (render `CameraRig.setYawBase`).
 */
import { getHeightfield, interiorAt, playableBounds, reachFromSpawn, zone as zoneDef, zonePlan } from '@ewa/content';
import type { BuildingKind, Heightfield, LinkDir, PlacedInterior, ZoneId } from '@ewa/content';
import { COLOR } from '../ui/tokens';

/** CSS px side of the minimap square. */
export const MINIMAP_CSS_PX = 168;
/** How often the dots refresh. */
export const MINIMAP_TICK_MS = 250;

export interface MinimapView {
  /** cache key: the zone, or `<zone>/<interior id>` */
  readonly key: string;
  readonly zoneId: ZoneId;
  /** the frame: local = R(yaw) · (world − (cx, cz)); identity for a zone */
  readonly cx: number;
  readonly cz: number;
  readonly yaw: number;
  /** the square's top-left corner in the LOCAL frame */
  readonly minX: number;
  readonly minZ: number;
  /** metres per side (square) */
  readonly span: number;
  /** the hall's name when the view is a hall */
  readonly hall: string | null;
}

export interface MinimapIcon {
  readonly kind: 'gym' | 'shop' | 'healer' | 'exit';
  readonly x: number;
  readonly z: number;
  readonly dir?: LinkDir;
}

/** The zone's playable square. */
export function zoneView(zoneId: ZoneId): MinimapView {
  const b = playableBounds(getHeightfield(zoneId));
  const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
  return { key: zoneId, zoneId, cx: 0, cz: 0, yaw: 0, minX: b.minX, minZ: b.minZ, span, hall: null };
}

/** A hall's footprint in the hall's own frame (door wall at the bottom), squared up and padded by 2 m. */
export function hallView(zoneId: ZoneId, p: PlacedInterior): MinimapView {
  const f = p.footprint;
  const span = 2 * Math.max(f.hw, f.hd) + 4;
  return { key: `${zoneId}/${p.def.id}`, zoneId, cx: f.x, cz: f.z, yaw: p.at.yaw, minX: -span / 2, minZ: -span / 2, span, hall: p.def.label };
}

/** The view for a player standing at (x, z): the hall they are in, else the zone. */
export function viewAt(zoneId: ZoneId, x: number, z: number): MinimapView {
  const p = interiorAt(zoneId, x, z);
  return p === null ? zoneView(zoneId) : hallView(zoneId, p);
}

const ICON_KINDS: ReadonlySet<BuildingKind> = new Set<BuildingKind>(['gym', 'shop', 'healer']);

/** Exits (one per link, where the road crosses that playable edge) + gym / shop / healer doors. */
export function minimapIcons(zoneId: ZoneId): readonly MinimapIcon[] {
  const h = getHeightfield(zoneId);
  const plan = zonePlan(zoneId);
  const out: MinimapIcon[] = [];
  const kindOf = new Map(plan.buildings.map((b) => [b.id, b.kind]));
  for (const d of plan.doors) {
    const kind = kindOf.get(d.building);
    if (kind !== undefined && ICON_KINDS.has(kind)) out.push({ kind: kind as MinimapIcon['kind'], x: d.door.x, z: d.door.z });
  }
  const b = playableBounds(h);
  const links = zoneDef(zoneId).links;
  for (const dir of Object.keys(links) as LinkDir[]) {
    const p = exitPoint(zoneId, h, b, dir);
    if (p !== null) out.push({ kind: 'exit', x: p[0], z: p[1], dir });
  }
  return out;
}

/**
 * Where a player leaves by this edge: the ground they can reach that is nearest to where the road crosses it, or to the middle of what is
 * open when no road does. The plain middle of the open cells lay inside a rock on Mire Route, so the guide had no way to Cinderhold.
 */
function exitPoint(zoneId: ZoneId, h: Heightfield, b: ReturnType<typeof playableBounds>, dir: LinkDir): readonly [number, number] | null {
  const inset = 2;
  const along = dir === 'n' || dir === 's';
  const fixed = dir === 'n' ? b.minZ + inset : dir === 's' ? b.maxZ - inset : dir === 'w' ? b.minX + inset : b.maxX - inset;
  const reach = reachFromSpawn(zoneId);
  const open: number[] = [];
  for (let t = along ? b.minX : b.minZ; t <= (along ? b.maxX : b.maxZ); t += h.step) {
    const col = Math.round(((along ? t : fixed) - h.originX) / h.step);
    const row = Math.round(((along ? fixed : t) - h.originZ) / h.step);
    if (reach[row * h.res + col] === 1) open.push(t);
  }
  if (open.length === 0) return null;
  const aim = roadCrossing(zoneId, along, fixed) ?? open.reduce((n, t) => n + t, 0) / open.length;
  const t = open.reduce((best, v) => (Math.abs(v - aim) < Math.abs(best - aim) ? v : best));
  return along ? [t, fixed] : [fixed, t];
}

/** Where a road of the zone crosses the line x = `at` (or z = `at` when `along` x), or null. */
function roadCrossing(zoneId: ZoneId, along: boolean, at: number): number | null {
  for (const r of zonePlan(zoneId).roads) {
    for (let i = 1; i < r.points.length; i++) {
      const [p, q] = [r.points[i - 1]!, r.points[i]!];
      const [a, c] = along ? [p[1], q[1]] : [p[0], q[0]];
      if ((a - at) * (c - at) > 0 || a === c) continue;
      const k = (at - a) / (c - a);
      return along ? p[0] + (q[0] - p[0]) * k : p[1] + (q[1] - p[1]) * k;
    }
  }
  return null;
}

function rgb(hex: string): readonly [number, number, number] {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** The 2D context surface the drawing needs (a real CanvasRenderingContext2D, or a test double). */
export type Ctx2D = Pick<
  CanvasRenderingContext2D,
  | 'createImageData'
  | 'putImageData'
  | 'drawImage'
  | 'clearRect'
  | 'beginPath'
  | 'arc'
  | 'fill'
  | 'stroke'
  | 'moveTo'
  | 'lineTo'
  | 'closePath'
  | 'fillRect'
  | 'strokeRect'
  | 'fillText'
  | 'save'
  | 'restore'
  | 'translate'
  | 'rotate'
> & {
  fillStyle: CanvasRenderingContext2D['fillStyle'];
  strokeStyle: CanvasRenderingContext2D['strokeStyle'];
  lineWidth: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
};

/** World → canvas px for a view drawn into a `px`-wide square. */
export function project(v: MinimapView, px: number, x: number, z: number): readonly [number, number] {
  const dx = x - v.cx;
  const dz = z - v.cz;
  const c = Math.cos(v.yaw);
  const s = Math.sin(v.yaw);
  return [((c * dx - s * dz - v.minX) / v.span) * px, ((s * dx + c * dz - v.minZ) / v.span) * px];
}

/** Rasterises the view's terrain (walkable / water / blocked) and its icons into `ctx` (`px` × `px`). */
export function drawBase(ctx: Ctx2D, v: MinimapView, px: number): void {
  const h = getHeightfield(v.zoneId);
  const img = ctx.createImageData(px, px);
  const data = img.data;
  const ground = rgb(COLOR['line-1']);
  const path = rgb(COLOR['line-2']);
  const water = rgb(COLOR.info);
  const blocked = rgb(COLOR['bg-0']);
  const scale = v.span / px;
  const cosY = Math.cos(v.yaw);
  const sinY = Math.sin(v.yaw);
  for (let py = 0; py < px; py++) {
    const lz = v.minZ + (py + 0.5) * scale;
    for (let pxi = 0; pxi < px; pxi++) {
      const lx = v.minX + (pxi + 0.5) * scale;
      // local → world (the inverse rotation)
      const x = v.cx + cosY * lx + sinY * lz;
      const z = v.cz - sinY * lx + cosY * lz;
      const row = Math.round((z - h.originZ) / h.step);
      const col = Math.round((x - h.originX) / h.step);
      const o = (py * px + pxi) * 4;
      const inside = row >= 0 && col >= 0 && row < h.res && col < h.res;
      const i = row * h.res + col;
      const isWater = inside && h.water[i] === 1;
      const walk = inside && h.walkable[i] === 1;
      const c = isWater ? water : walk ? (v.hall !== null ? path : ground) : blocked;
      data[o] = c[0];
      data[o + 1] = c[1];
      data[o + 2] = c[2];
      data[o + 3] = isWater ? 200 : walk ? 255 : 150;
    }
  }
  ctx.putImageData(img, 0, 0);
  if (v.hall !== null) return; // a hall shows its floor; the town's icons belong to the zone view
  const r = Math.max(4, px / 36);
  ctx.font = `700 ${Math.round(r * 1.5)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ic of minimapIcons(v.zoneId)) {
    const [cx, cy] = project(v, px, ic.x, ic.z);
    if (ic.kind === 'exit') {
      drawExit(ctx, cx, cy, ic.dir ?? 'e', r);
      continue;
    }
    const fill = ic.kind === 'gym' ? COLOR.warn : ic.kind === 'healer' ? COLOR.danger : COLOR.info;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLOR['bg-0'];
    ctx.fillText(ic.kind === 'gym' ? 'G' : ic.kind === 'healer' ? '+' : '$', cx, cy + 0.5);
  }
}

const EXIT_ANGLE: Readonly<Record<LinkDir, number>> = { e: 0, s: Math.PI / 2, w: Math.PI, n: -Math.PI / 2 };

function drawExit(ctx: Ctx2D, x: number, y: number, dir: LinkDir, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(EXIT_ANGLE[dir]);
  ctx.fillStyle = COLOR['text-hi'];
  ctx.beginPath();
  ctx.moveTo(r * 1.2, 0);
  ctx.lineTo(-r * 0.6, -r);
  ctx.lineTo(-r * 0.6, r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export interface MinimapDot {
  x: number;
  z: number;
  angle: number;
}

/**
 * One 4 Hz frame: blit the base, then the other players (small info dots) and the player (accent dot with a heading
 * tick; `angle` is the avatar yaw, 0 facing +z).
 */
/**
 * The Dreamrift: what a floor's map marks — an echo still standing (a paper diamond; dimmed while a crewmate fights
 * it), an untaken cache (a gold ring), the Waking Stair (a hollow square, filled once open), the Deep's boss.
 */
export interface MinimapMark {
  readonly kind: 'echo' | 'echoBusy' | 'cache' | 'stair' | 'stairOpen' | 'boss';
  readonly x: number;
  readonly z: number;
}

function drawMarks(ctx: Ctx2D, v: MinimapView, px: number, marks: readonly MinimapMark[], r: number): void {
  for (const m of marks) {
    const [x, y] = project(v, px, m.x, m.z);
    if (x < 0 || y < 0 || x > px || y > px) continue;
    ctx.lineWidth = Math.max(1, r / 2);
    ctx.strokeStyle = COLOR['bg-0'];
    if (m.kind === 'echo' || m.kind === 'echoBusy') {
      ctx.fillStyle = m.kind === 'echo' ? COLOR['text-hi'] : COLOR['text-2'];
      ctx.beginPath();
      ctx.moveTo(x, y - r * 1.6);
      ctx.lineTo(x + r * 1.2, y);
      ctx.lineTo(x, y + r * 1.6);
      ctx.lineTo(x - r * 1.2, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (m.kind === 'cache') {
      ctx.strokeStyle = COLOR['shiny-gold'];
      ctx.beginPath();
      ctx.arc(x, y, r * 1.1, 0, Math.PI * 2);
      ctx.stroke();
    } else if (m.kind === 'boss') {
      ctx.fillStyle = COLOR.danger;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const s = r * 2.4;
      ctx.strokeStyle = COLOR['text-hi'];
      if (m.kind === 'stairOpen') {
        ctx.fillStyle = COLOR['text-hi'];
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
      ctx.strokeRect(x - s / 2, y - s / 2, s, s);
    }
  }
}

/** The guide's way on the map: paper dots along the walk, and the goal of this leg (a ring in the accent, a dot in it). */
function drawWay(ctx: Ctx2D, v: MinimapView, px: number, guide: MinimapGuide, r: number): void {
  ctx.fillStyle = COLOR['text-hi'];
  for (const p of guide.way) {
    const [x, y] = project(v, px, p[0], p[1]);
    if (x < 0 || y < 0 || x > px || y > px) continue;
    ctx.fillRect(x - r * 0.35, y - r * 0.35, r * 0.7, r * 0.7);
  }
  if (guide.goal === null) return;
  const [gx, gy] = project(v, px, guide.goal.x, guide.goal.z);
  // a goal at the map's edge stays whole
  const m = r * 2.4;
  const x = Math.min(px - m, Math.max(m, gx));
  const y = Math.min(px - m, Math.max(m, gy));
  ctx.lineWidth = Math.max(1.5, r * 0.7);
  ctx.strokeStyle = COLOR.accent;
  ctx.beginPath();
  ctx.arc(x, y, r * 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLOR.accent;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
  ctx.fill();
}

export interface MinimapGuide {
  readonly way: readonly (readonly [number, number])[];
  readonly goal: { readonly x: number; readonly z: number } | null;
}

export function drawFrame(
  ctx: Ctx2D,
  base: CanvasImageSource | null,
  v: MinimapView,
  px: number,
  self: MinimapDot | null,
  others: readonly MinimapDot[],
  othersCount: number,
  marks: readonly MinimapMark[] = [],
  guide: MinimapGuide | null = null,
): void {
  ctx.clearRect(0, 0, px, px);
  if (base !== null) ctx.drawImage(base, 0, 0);
  const r = Math.max(2.5, px / 64);
  if (marks.length > 0) drawMarks(ctx, v, px, marks, r);
  if (guide !== null) drawWay(ctx, v, px, guide, r);
  ctx.fillStyle = COLOR.info;
  for (let i = 0; i < othersCount; i++) {
    const o = others[i]!;
    const [x, y] = project(v, px, o.x, o.z);
    if (x < 0 || y < 0 || x > px || y > px) continue;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (self === null) return;
  const [x, y] = project(v, px, self.x, self.z);
  ctx.save();
  ctx.translate(x, y);
  // heading 0 faces +z (down on the map); in the view's frame the heading is `angle − yaw`: rotate the "up" triangle by π − that
  ctx.rotate(Math.PI - (self.angle - v.yaw));
  ctx.fillStyle = COLOR['accent-hi'];
  ctx.beginPath();
  ctx.moveTo(0, -r * 2.6);
  ctx.lineTo(r * 1.4, r * 0.4);
  ctx.lineTo(-r * 1.4, r * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLOR.accent;
  ctx.strokeStyle = COLOR['bg-0'];
  ctx.lineWidth = Math.max(1, r / 2);
  ctx.beginPath();
  ctx.arc(x, y, r * 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
