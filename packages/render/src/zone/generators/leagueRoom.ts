/**
 * The League Hall above its walls (IMPLEMENTATION-NOTES "The Champion's room"): the pockets' halls are open yards with a wall of 2.4 m,
 * and the wood looks over it. Here the outer walls go on up: tall marble with hangings along the Wardens' chambers, and in the last
 * chamber a gallery of benches on three sides under a vault that is open over the ring.
 *
 * Everything hangs in the outer walls' own `Parts` (`outerWalls`), above the wall everybody else has: nothing touches the floor, the plan
 * or the heightfield, and what stands goes down with its wall when the camera is behind it (`InteriorSystem.setView`, `WallRec.h`).
 * Frame: the hall's own, floor centre at the origin, the door in the +z wall.
 */
import { Matrix4, Shape, Vector3 } from 'three/webgpu';
import type { InteriorSpec } from '../../contracts.js';
import type { SurfaceId } from '../../materials/surfaces.js';
import type { Parts} from '../geo.js';
import { beam, box, card, extrude, lathe, trs } from '../geo.js';

export const LEAGUE_ROOM = Object.freeze({
  /** Top of the tall wall, and of the vault's open edge (m over the floor). */
  wallTop: 5.6, vaultTop: 7.1,
  /** The gallery's floor, how deep it lies behind the wall's inner face, and how far the vault reaches into the room. */
  galleryY: 2.42, galleryD: 2.5, vaultIn: 3.1,
  /** A column every so many metres. */
  bay: 3.5,
  /** How far the benches' front row sits behind the wall's inner face. */
  seatBack: 0.75,
  /** The vault is the night over the city, the gallery's back wall a dark red the people stand out against. */
  night: '#1d2946', red: '#5a2329',
});

export interface RoomKit { readonly wall: SurfaceId; readonly trim: SurfaceId; readonly stone: SurfaceId; readonly cloth: SurfaceId; readonly wood: SurfaceId; readonly dark: SurfaceId }
/** Where people can sit: x, y (the bench's floor), z, and where they look (radians), hall-local. */
export type Stand = readonly [number, number, number, number];

/** The sun of Ewa: a disc, a ring of eight long rays and eight short ones; `r` to the tip of a long ray, facing +z of `m`. */
export function sunCrest(P: Parts, gilt: SurfaceId, r: number, m: Matrix4): void {
  const s = new Shape();
  const n = 32;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const rr = k % 4 === 0 ? r : k % 4 === 2 ? r * 0.8 : r * 0.55;
    if (k === 0) s.moveTo(Math.sin(a) * rr, Math.cos(a) * rr); else s.lineTo(Math.sin(a) * rr, Math.cos(a) * rr);
  }
  s.closePath();
  extrude(P, gilt, s, r * 0.09, r * 0.02, m);
  // the face stands proud of the rays
  const face = m.clone().multiply(new Matrix4().makeTranslation(0, 0, r * 0.08)).multiply(new Matrix4().makeRotationX(Math.PI / 2));
  lathe(P, gilt, [[r * 0.46, 0], [r * 0.44, r * 0.1], [r * 0.36, r * 0.1], [r * 0.34, r * 0.05], [r * 0.2, r * 0.12], [0.001, r * 0.16]], { segments: 24, smooth: false }, face);
}

/** A frame on one wall: `x` along it, `y` up, `z` into the room, its inner face at z = 0. */
interface Side { readonly m: Matrix4; readonly from: number; readonly to: number; /** the end where the galleries meet round a corner, or an end wall */ readonly lo?: 'corner' | 'end'; readonly hi?: 'corner' | 'end' }

function column(P: Parts, kit: RoomKit, x: number, y0: number, y1: number, z: number, m: Matrix4): void {
  box(P, kit.trim, x, y0, z, 0.5, 0.12, 0.5, 0, 0.02, m);
  lathe(P, kit.wall, [[0.2, 0], [0.17, 0.12], [0.155, y1 - y0 - 0.5], [0.2, y1 - y0 - 0.36]], { segments: 10, smooth: true }, m.clone().multiply(trs(x, y0 + 0.12, z)));
  box(P, kit.trim, x, y1 - 0.24, z, 0.46, 0.24, 0.46, 0, 0.03, m);
}

/** A warm lamp on a short gilt stem: the glass shines by itself and is brightest at night. */
function lamp(P: Parts, kit: RoomKit, x: number, y: number, z: number, m: Matrix4): void {
  beam(P, kit.trim, [x, y + 0.2, z], [x, y + 0.62, z], 0.04, 0.04, 0.008, undefined, m);
  lathe(P, kit.trim, [[0.001, 0.26], [0.17, 0.18], [0.18, 0.14], [0.001, 0.14]], { segments: 8, smooth: false }, m.clone().multiply(trs(x, y, z)));
  lathe(P, 'glass_warm', [[0.001, -0.2], [0.09, -0.16], [0.14, 0], [0.12, 0.14], [0.001, 0.15]], { segments: 8, smooth: true }, m.clone().multiply(trs(x, y, z)));
}

/** The tall wall of the chambers on the way: marble, half columns, a cornice, and a long crimson hanging with the sun in each bay of its own. */
function tallWall(P: Parts, kit: RoomKit, s: Side): void {
  const { wallTop: H, bay } = LEAGUE_ROOM; const L = s.to - s.from; const mid = (s.from + s.to) / 2;
  box(P, kit.wall, mid, 2.3, -0.2, L, H - 2.3, 0.36, 0, 0.03, s.m);
  box(P, kit.trim, mid, H - 0.42, 0.02, L, 0.12, 0.16, 0, 0.02, s.m);
  box(P, kit.wall, mid, H - 0.3, 0.06, L, 0.34, 0.6, 0, 0.05, s.m);
  const n = Math.max(1, Math.round(L / bay));
  for (let k = 0; k <= n; k++) box(P, kit.wall, s.from + (k * L) / n, 2.4, 0.03, 0.46, H - 2.7, 0.14, 0, 0.03, s.m);
  for (let k = 0; k < n; k++) {
    const x = s.from + ((k + 0.5) * L) / n;
    if (k % 2 === 0) { lamp(P, kit, x, 3.7, 0.34, s.m); beam(P, kit.trim, [x, 4.32, 0], [x, 4.32, 0.38], 0.05, 0.05, 0.01, undefined, s.m); continue; }
    beam(P, kit.trim, [x - 0.75, H - 0.62, 0.14], [x + 0.75, H - 0.62, 0.14], 0.06, 0.06, 0.012, undefined, s.m);
    const at = new Vector3(x, 2.75, 0.14).applyMatrix4(s.m);
    card(P, kit.cloth, at.x, at.y, at.z, 1.35, H - 3.4, Math.atan2(s.m.elements[8]!, s.m.elements[10]!), 0, undefined, 0.65, [0, 0, 1, 1], true);
    sunCrest(P, kit.trim, 0.4, s.m.clone().multiply(new Matrix4().makeTranslation(x, 4.25, 0.18)));
  }
}

/** The gallery over the wall: its floor, a parapet, benches, a wall behind, columns, and the vault that leans in over the room. */
function gallery(P: Parts, kit: RoomKit, s: Side, stands: Stand[], solid: number): void {
  const { wallTop: H, galleryY: Y, galleryD: D, vaultTop, vaultIn, bay, seatBack } = LEAGUE_ROOM;
  const L = s.to - s.from; const mid = (s.from + s.to) / 2;
  // round a corner the floor, the back wall and the ceiling go on until they meet the next side's
  const a0 = s.from - (s.lo === 'corner' ? D : 0); const a1 = s.to + (s.hi === 'corner' ? D : 0); const wide = a1 - a0; const am = (a0 + a1) / 2;
  box(P, kit.wall, am, Y - 0.16, -D / 2, wide, 0.16, D, 0, 0.02, s.m);
  P.paint(LEAGUE_ROOM.red);
  box(P, kit.wall, am, Y, -D, wide, H - Y + 0.1, 0.24, 0, 0.03, s.m);
  if (s.lo === 'end') box(P, kit.wall, s.from + 0.12, Y, -D / 2, 0.24, H - Y + 0.1, D, 0, 0.03, s.m);
  if (s.hi === 'end') box(P, kit.wall, s.to - 0.12, Y, -D / 2, 0.24, H - Y + 0.1, D, 0, 0.03, s.m);
  P.paint(null);
  box(P, kit.dark, am, H - 0.02, -D / 2, wide, 0.08, D, 0, 0.01, s.m);
  // the parapet: marble posts under a gilt rail
  box(P, kit.trim, mid, Y + 0.62, -0.1, L, 0.09, 0.2, 0, 0.02, s.m);
  box(P, kit.wall, mid, Y, -0.1, L, 0.14, 0.24, 0, 0.02, s.m);
  const posts = Math.round(L / 0.42);
  for (let k = 0; k < posts; k++) box(P, kit.wall, s.from + ((k + 0.5) * L) / posts, Y + 0.12, -0.1, 0.12, 0.52, 0.12, 0, 0.025, s.m);
  // columns, and over them the ribs of the vault
  const n = Math.max(2, Math.round(L / bay));
  const rise = vaultTop - H; const slope = Math.hypot(vaultIn, rise); const lean = Math.atan2(rise, vaultIn);
  const roof = s.m.clone().multiply(new Matrix4().makeTranslation(0, H + 0.1, -0.15)).multiply(new Matrix4().makeRotationX(-lean));
  for (let k = 0; k <= n; k++) {
    const x = s.from + (k * L) / n;
    if (Math.abs(x - mid) >= solid) column(P, kit, x, Y, H, -0.12, s.m);
    box(P, kit.trim, x, -0.16, slope / 2, 0.22, 0.2, slope, 0, 0.03, roof);
  }
  P.paint(LEAGUE_ROOM.night);
  box(P, kit.wall, mid, 0.02, slope / 2, L, 0.16, slope, 0, 0.02, roof);
  P.paint(null);
  for (let k = 0; k < n; k++) lamp(P, kit, s.from + ((k + 0.5) * L) / n, H - 0.85, 0.02, s.m);
  for (const t of [0.36, 0.7]) box(P, kit.trim, mid, -0.08, slope * t, L, 0.1, 0.14, 0, 0.02, roof);
  box(P, kit.trim, mid, vaultTop - 0.12, vaultIn - 0.15, L, 0.36, 0.3, 0, 0.04, s.m);
  box(P, kit.trim, mid, H - 0.2, 0.04, L, 0.3, 0.36, 0, 0.04, s.m);
  // benches in threes (`HallCrowd` seats people on a stand of 4.4 m), none before a stretch of `solid` metres either side of the middle
  const p = new Vector3(); const yaw = Math.atan2(s.m.elements[8]!, s.m.elements[10]!);
  const spans = solid > 0 ? [[s.from, mid - solid], [mid + solid, s.to]] as const : [[s.from, s.to]] as const;
  for (const [a, b] of spans) {
    const seats = Math.max(1, Math.floor((b - a) / 4.6));
    for (let k = 0; k < seats; k++) {
      const x = a + ((k + 0.5) * (b - a)) / seats;
      for (let r = 0; r < 3; r++) {
        if (r > 0) box(P, kit.stone, x, Y, -seatBack - 0.55 * r, 4.4, 0.42 * r, 0.56, 0, 0.02, s.m);
        box(P, kit.wood, x, Y + 0.38 + 0.42 * r, -seatBack - 0.55 * r + 0.05, 4.3, 0.06, 0.36, 0, 0.012, s.m);
      }
      p.set(x, Y, -seatBack).applyMatrix4(s.m);
      stands.push([p.x, p.y, p.z, yaw]);
    }
  }
}

/**
 * Adds the upper storey to the back, left and right walls of a league hall; returns how high they stand now and where people can sit.
 * The front wall stays as it is: the camera comes in over it.
 */
export function leagueRoom(out: Readonly<Record<'back' | 'left' | 'right', Parts>>, spec: InteriorSpec, kit: RoomKit): { readonly h: number; readonly stands: readonly Stand[] } {
  const hw = spec.w / 2; const hd = spec.d / 2; const last = spec.rooms[spec.rooms.length - 1]!;
  const from = last.bounds.lz + last.bounds.hd;   // where the last chamber begins, coming from the door
  const stands: Stand[] = [];
  // left: x along the wall runs toward the back (−z); right: toward the door
  const left = new Matrix4().makeTranslation(-hw, 0, 0).multiply(new Matrix4().makeRotationY(Math.PI / 2));
  const right = new Matrix4().makeTranslation(hw, 0, 0).multiply(new Matrix4().makeRotationY(-Math.PI / 2));
  const back = new Matrix4().makeTranslation(0, 0, -hd);
  tallWall(out.left, kit, { m: left, from: -hd, to: -from });
  tallWall(out.right, kit, { m: right, from, to: hd });
  gallery(out.left, kit, { m: left, from: -from, to: hd, lo: 'end', hi: 'corner' }, stands, 0);
  gallery(out.right, kit, { m: right, from: -hd, to: from, lo: 'corner', hi: 'end' }, stands, 0);
  gallery(out.back, kit, { m: back, from: -hw, to: hw, lo: 'corner', hi: 'corner' }, stands, 1.9);
  // over the throne: no bench but the sun itself, on the night
  const { galleryY: Y, wallTop: H } = LEAGUE_ROOM;
  box(out.back, kit.wall, 0, Y, -0.3, 3.5, H - Y, 0.5, 0, 0.04, back);
  out.back.paint(LEAGUE_ROOM.night);
  box(out.back, kit.wall, 0, Y + 0.2, -0.02, 2.9, H - Y - 0.45, 0.04, 0, 0.01, back);
  out.back.paint(null);
  sunCrest(out.back, kit.trim, 1.18, back.clone().multiply(new Matrix4().makeTranslation(0, (Y + H) / 2, 0.02)));
  return { h: LEAGUE_ROOM.vaultTop, stands };
}
