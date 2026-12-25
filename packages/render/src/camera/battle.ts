/**
 * SPEC §10.7.4 — `BattleCamera` and arena framing (Pillar 7), plus the §10.7.5 inspector close-up.
 *
 * Every number lives in the constants region below (`camera-constants.test.ts` greps the rest of this file for
 * numeric literals). Pure math: the rig and the stage call these; node tests assert them.
 *
 * Interpretation (IMPLEMENTATION-NOTES "Part 3" P5): §10.7.4 says the battlers stand "on the line through the
 * BattleSummary (x, z) perpendicular to the diorama heading" but also that the player's battler is "the nearer
 * one" and that the +12° yaw keeps the two "staggered, not eclipsed" — both only hold when the line runs along
 * the camera's horizontal forward. The line here runs along the heading's view direction (near = player side 0).
 */
import type { Vector3 } from 'three/webgpu';

// #region constants — §10.7.4 arena framing (verbatim) + the inspector pose (§10.7.5 "4 m close-up")
/**
 * The battle shot (2026-12-24, IMPLEMENTATION-NOTES "The over-the-shoulder battle"; deviates from the SPEC's 12 m / -28° / +12°):
 * low behind the player's side and well to its right. These three are the pose before the stage reports who stands there
 * (`sideShot` then solves distance, pitch and yaw for their sizes); the client's arena placement reads them too.
 */
export const BATTLE_DISTANCE = 7;
/** Battle pose pitch (degrees from horizontal, negative = looking down). */
export const BATTLE_PITCH = -13;
/** Battle yaw = diorama yaw + this: the player's side stands left in front, the foe right behind. */
export const BATTLE_YAW_OFFSET = 42;
/** The two battlers stand 5.5 m apart until the stage knows their sizes (`battleSeparation`), and in doubles. */
export const BATTLER_SEPARATION = 5.5;
/** `SceneDirector.enterBattle` / `exitBattle` durations (20-client.md PUSH_IN / RELEASE). */
export const PUSH_IN_MS = 600;
export const RELEASE_MS = 600;
/** Pillar 7: the battle camera stays within 40 units of the pre-battle player position. */
export const PILLAR7_RADIUS = 40;
/** Doubles/raids: lateral spacing between battlers of one side (m; implementation value). */
export const SLOT_SPACING = 1.8;
/** The arena ring (7 m, §10.7.5). */
export const RING_DIAMETER = 7;
/** Inspector close-up: 4 m from the creature (§10.7.5), a shallow look-down, the card 1.2 m in front of the feet. */
export const INSPECT_DISTANCE = 4;
export const INSPECT_PITCH = -18;
export const INSPECT_OFFSET = 1.2;
/** The inspector frames the creature's chest: this fraction of its height above the feet. */
export const INSPECT_AIM = 0.45;
// #endregion

// #region constants: §10.7.4 CameraWork registry (values of 2026-12-24, "The over-the-shoulder battle")
/**
 * A cue on top of the battle pose. `push` / `orbit` lean the held shot; the rows with a `cut` go to a staged close shot
 * of one battler instead (`closeShot`), and fall back to their push / orbit where a cut has no room (doubles, giants).
 */
export interface CameraWork {
  /** Dolly toward the cue target: a share of the shot's distance (negative = pull back). */
  readonly push: { readonly share: number; readonly ms: number } | null;
  readonly orbit: { readonly deg: number; readonly ms: number } | null;       // yaw around the arena centre
  readonly shake: { readonly amp: number; readonly ms: number } | null;       // forwarded to rig.shake (effects.shake gates)
  readonly slowmo: { readonly scale: number; readonly ms: number } | null;    // forwarded to setTimeScale (effects.slowmo gates)
  readonly hold: number;                                                       // ms before returning to the arena pose
  readonly cut: CloseShotSpec | null;
}
/** A close shot of one battler: where the camera stands round it and how it fills the band above the panel. */
export interface CloseShotSpec {
  /** Degrees round the battler from where it faces, toward the battle camera's side of the axis. */
  readonly aroundDeg: number;
  readonly fov: number;
  /** The share of the frame's height the battler fills. */
  readonly share: number;
  /** Camera height: a share of the battler's height plus metres. */
  readonly up: number; readonly upM: number;
  /** The frame leans this share of the camera's distance toward where the battler faces (room to look into). */
  readonly lead: number;
  /** Over the shot's length the camera closes in by this share and drifts this many degrees round. */
  readonly creep: number; readonly driftDeg: number;
  /** Eases (ms) in from the battle pose and back to it; 0 = a hard cut, which never swings the lens through somebody by the ring. */
  readonly inMs: number; readonly outMs: number;
}
export type CueKind = 'attacker' | 'defender' | 'impact' | 'wide' | 'ko' | 'throw' | 'close' | 'target';
export const CAMERA_WORK: Readonly<Record<CueKind, CameraWork>> = {
  attacker: { push: { share: 0.1, ms: 240 }, orbit: { deg: -3, ms: 240 }, shake: null, slowmo: null, hold: 300, cut: null },
  defender: { push: { share: 0.12, ms: 240 }, orbit: { deg: 4, ms: 240 }, shake: null, slowmo: null, hold: 300, cut: null },
  impact:   { push: { share: 0.16, ms: 80 }, orbit: null, shake: { amp: 0.14, ms: 180 }, slowmo: null, hold: 240, cut: null },
  wide:     { push: { share: -0.08, ms: 400 }, orbit: { deg: 6, ms: 400 }, shake: null, slowmo: null, hold: 500, cut: null },
  ko:       { push: { share: 0.2, ms: 300 }, orbit: { deg: 10, ms: 900 }, shake: null, slowmo: { scale: 0.35, ms: 400 }, hold: 900,
    cut: { aroundDeg: 34, fov: 38, share: 0.4, up: 0.12, upM: 0.22, lead: 0.06, creep: 0.1, driftDeg: 9, inMs: 0, outMs: 0 } },
  throw:    { push: { share: 0.14, ms: 600 }, orbit: { deg: 6, ms: 600 }, shake: null, slowmo: null, hold: 700, cut: null },   // follows the orb to the wild battler; the orb shakes play in this pose
  /** A big move's wind-up: a cut to the attacker, seen from in front of it. */
  close:    { push: { share: 0.18, ms: 200 }, orbit: { deg: -5, ms: 240 }, shake: null, slowmo: null, hold: 300,
    cut: { aroundDeg: 40, fov: 34, share: 0.46, up: 0.4, upM: 0.12, lead: 0.14, creep: 0.14, driftDeg: -4, inMs: 0, outMs: 0 } },
  /** ... and the cut to the one it hits, just before it lands. */
  target:   { push: { share: 0.2, ms: 90 }, orbit: { deg: 5, ms: 200 }, shake: null, slowmo: null, hold: 300,
    cut: { aroundDeg: 52, fov: 36, share: 0.38, up: 0.55, upM: 0.3, lead: 0.12, creep: 0.06, driftDeg: 5, inMs: 0, outMs: 0 } },
};
export const CUE_KINDS: readonly CueKind[] = ['attacker', 'defender', 'impact', 'wide', 'ko', 'throw', 'close', 'target'];
/** How far a push swings the orbit centre to its target (1 = all the way): both battlers stay in the picture. */
export const CUE_AIM = 0.4;
/** A close shot never comes nearer than this (m) to the battler's body, and never lower than this over the ring. */
export const CLOSE_CLEAR_M = 1.1;
export const CLOSE_FLOOR_M = 0.28;
/**
 * It stays this near (m) to the arena's centre: inside the ropes for a body, on the open, cleared side for a card. A big
 * creature is held by a wider lens instead (up to so many degrees); past that it fills the frame.
 */
export const CLOSE_FIELD_M = 4;
export const CLOSE_FIELD_CARD_M = 7;
export const CLOSE_FOV_MAX = 58;
/** A body lying long or wide counts for this share of its extent beside its height. */
export const CLOSE_WIDTH_SHARE = 0.72;
/** Flat cards show the camera the one side they have: their close shots come from the battle camera's own bearing (degrees). */
export const CLOSE_CARD_DEG = 40;
// #endregion

// #region constants — battle framing above the DOM battle panel (implementation values, IMPLEMENTATION-NOTES Part 5, T2)
/** Default share of the viewport height the DOM battle panel covers (§20.5.6: the bottom 28 % plus its 24 px margin at 900 px). */
export const PANEL_DEFAULT_FRACTION = 0.307;
/** Gap kept between the near battler's feet and the panel's top edge (share of the viewport height). */
export const FRAME_BOTTOM_GAP = 0.015;
/** Head-room the framing keeps at both band edges for a cue's camera shake (share of the viewport height). */
export const FRAME_SHAKE_MARGIN = 0.02;
/** Nominal battler height (m) until the stage reports the real ones. */
export const NOMINAL_BATTLER_HEIGHT_M = 1.6;
/** Where the battlers rest between the lowest tilt the feet allow (0) and the highest the heads allow (1): low, for the sky. */
export const BAND_REST = 0.1;
export const FRAMING_STEP_M = 0.25;
/** A framing change during a battle (panel resize, a taller creature switched in) eases over this (ms). */
export const FRAMING_EASE_MS = 300;
// #endregion

// #region constants: the over-the-shoulder battle (implementation values, IMPLEMENTATION-NOTES "The over-the-shoulder battle")
/** The battle lens (vertical degrees), near the adventure view's 44 so a battle start is a step in, not another world. */
export const BATTLE_FOV_V = 40;
/** The orbit distance (m) the solver may use. */
export const BATTLE_DISTANCE_MIN = 3;
export const BATTLE_DISTANCE_MAX = 19;
/** The yaw offsets (degrees) it may use: the smallest that puts the foe's whole box beside the near one's, so the two stand toward the middle. */
export const BATTLE_YAW_MIN = 32;
export const BATTLE_YAW_MAX = 72;
export const BATTLE_YAW_STEP = 2;
/** The pitches it may use: lower for a foe that towers over the shot, at this cost (m of distance per degree off the first). */
export const BATTLE_PITCHES = [-9, -7, -5] as const;
export const BATTLE_PITCH_COST_M = 0.12;
/** Clear air (degrees) between the two sides' boxes as the camera sees them. */
export const BATTLE_GAP_DEG = 2.4;
/** A near battler fills at most this share of the frame's height (a big one a little more), and the pair this share of its width. */
export const BATTLE_NEAR_SHARE = 0.45;
export const BATTLE_NEAR_SHARE_BIG = 0.5;
export const BATTLE_BIG_M = 2.4;
export const BATTLE_WIDTH_SHARE = 0.9;
/** The aspect the solver assumes until the canvas reports its own. */
export const NOMINAL_ASPECT = 16 / 10;
/**
 * How far apart a pair stands (m): room between the bodies (more for a longer one, up to so much) plus half of each one's length, within
 * the ring. Two small ones stand close: with the room of the big ones they stood at the picture's two edges.
 */
export const SEPARATION_ROOM_M = [1.35, 2.6] as const;
export const SEPARATION_ROOM_PER_M = 0.8;
export const SEPARATION_MIN = 2;
export const SEPARATION_MAX = 6.6;
/** Creatures under this height (m) are drawn larger in a battle: h → SMALL · sqrt(h / SMALL), so 0.2 m stands 0.4 m. */
export const BATTLE_SMALL_M = 0.8;
/**
 * Doubles (2026-12-25): the two of a side stand on a diagonal that lies across the picture, not across the battle's axis. Across the
 * axis they stood one behind the other as the camera sees it, and the front one hid its partner. A body wider or longer than this (m)
 * stands smaller; the spacing follows the widths, the sides' distance too.
 */
export const DOUBLES_DIAG_DEG = 50;
export const DOUBLES_MAX_WIDTH_M = 2.1;
export const DOUBLES_MAX_LENGTH_M = 2.9;
export const DOUBLES_SPACING_MIN = 1.7;
export const DOUBLES_SPACING_MAX = 2.3;
export const DOUBLES_SPACING_GAP = 0.2;
export const DOUBLES_SEPARATION = [4.2, 5.5] as const;
export const DOUBLES_SEPARATION_BASE_M = 2.8;
export const DOUBLES_SEPARATION_PER_M = 1.2;
/** ... and the camera looks down on them a little more, so heads and plates stand at four heights. */
export const DOUBLES_PITCHES = [-14, -11, -8] as const;
/** A box's corners on the ground, and the least depth (m) an angle is taken at. */
const CORNERS = 4;
const DEPTH_MIN_M = 1e-3;
// #endregion

// #region constants — the trainers' slots (implementation values; M3 independent review R-all-1)
/**
 * A trainer stands this far from the arena centre (m): just outside the 3.5 m ring top and its curb (content
 * `ARENA_SLOT_M`, client `TRAINER_BACK_M`, the hall fit's trainer disc).
 */
export const TRAINER_SLOT_M = 4.45;
/**
 * ... and this far (degrees) round from the battle axis, each from behind their own creature. The over-the-shoulder camera looks in from the
 * player's right: the player's trainer stands at the ring's left side, past their creature and never before it; the other
 * one to the left behind the foe, so they show in the gap between the two creatures.
 */
export const TRAINER_SIDE_DEG = 70;
export const TRAINER_FAR_DEG = 35;
// #endregion

// #region constants: the PvP arena framing (implementation values, IMPLEMENTATION-NOTES "Arena battle framing")
/**
 * Vertical FOV (degrees) of a battle shot in the arena stadium: wider than the diorama's 28° so the bowl rises behind
 * the far battler.
 */
export const ARENA_FOV_V = 50;
/**
 * The stadium leaves the camera the flat floor out to `ARENA_FLOOR_M` (on the ground, from the centre). Further out it climbs over
 * the seats, whose crowd reaches `ARENA_SEAT_SLOPE` · r - `ARENA_SEAT_DROP_M` (stage/arenaBackdrop.ts: a 28° cone less 2 m, the
 * wave's lift and some air): `arenaPitch`.
 */
export const ARENA_FLOOR_M = 6.2;
export const ARENA_SEAT_SLOPE = 0.532;
export const ARENA_SEAT_DROP_M = 0.75;
// #endregion

// #region constants: giant raids (implementation values, IMPLEMENTATION-NOTES "Giant raid stage")
/**
 * A giant raid's battle shot: a low camera behind the near row looking up at the giant (wider lens, shallow pitch), the
 * up to four trainers' creatures in one row on the near half, the giant alone far beyond the ring.
 */
export const GIANT_FOV_V = 56;
export const GIANT_PITCH = -12;
/** The raid camera stands this far (degrees) off the axis. */
export const GIANT_YAW_OFFSET = 12;
/** The near row stands this far (m) from the arena centre toward the camera; the giant this far beyond it. */
export const GIANT_NEAR_ALONG_M = 5;
export const GIANT_BOSS_ALONG_M = 9;
/** Lateral spacing (m) of the near row (four creatures, the player's centre-left). */
export const GIANT_SLOT_SPACING = 2.6;
/** The near row's positions by slot: slot 0 (the player's own) stands centre-left, the others fill out from it. */
export const GIANT_SEAT_ORDER: readonly number[] = [1, 0, 2, 3];
/** The giant shot's distance range (m). */
export const GIANT_DISTANCE_MIN = 10;
export const GIANT_DISTANCE_MAX = 30;
/** The raid boss stands its own height × this, clamped to [MIN, MAX] m. */
export const GIANT_BOSS_SCALE = 5;
export const GIANT_BOSS_MIN_M = 9;
export const GIANT_BOSS_MAX_M = 12;
/** Nobody of the near row stands taller than this (m): the giant is the giant, and the camera stays near. */
export const GIANT_NEAR_MAX_M = 2;
/** Gigantify: a trainer's creature grows this much (× its size) over this long (ms). */
export const GIANT_GROW = 2.2;
export const GIANT_GROW_MS = 900;
// #endregion

const DEG = Math.PI / 180;

/**
 * A battle framing: the orbit (distance, yaw off the diorama's, pitch; rad), the extra downward tilt of the view and its
 * turn to the right (`pan`), both rad (T2).
 */
export interface Framing { distance: number; tilt: number; fits: boolean; yaw: number; pitch: number; pan: number }
export function newFraming(): Framing { return { distance: BATTLE_DISTANCE, tilt: 0, fits: true, yaw: BATTLE_YAW_OFFSET * DEG, pitch: BATTLE_PITCH * DEG, pan: 0 }; }

/**
 * Someone the shot frames: feet at (`along`, `lateral`) from the arena centre (along = camera → scene on the battle axis,
 * lateral = to its right), its height, width (across the axis) and length (along it) in m; a `card` turns to the camera.
 */
export interface ShotSubject { readonly side: 0 | 1; along: number; lateral: number; h: number; w: number; l: number; card: boolean; /** its feet above the ring's centre (m; the ground of a wild battle); 0 without one */ y?: number }

/** A body's drawn height in a battle (m): the small ones a little larger, everyone else as they are. */
export function battleHeight(heightM: number): number {
  const h = heightM > 0 ? heightM : NOMINAL_BATTLER_HEIGHT_M;
  return h >= BATTLE_SMALL_M ? h : BATTLE_SMALL_M * Math.sqrt(h / BATTLE_SMALL_M);
}

/** How far apart two battlers stand (m) for their lengths along the axis. */
export function battleSeparation(nearL: number, farL: number): number {
  const room = Math.min(SEPARATION_ROOM_M[1], SEPARATION_ROOM_M[0] + SEPARATION_ROOM_PER_M * Math.max(nearL, farL));
  return Math.min(SEPARATION_MAX, Math.max(SEPARATION_MIN, room + (nearL + farL) / 2));
}

/** Doubles: the lateral spacing (m) of a side whose bodies are `w0` and `w1` wide. */
export function doublesSpacing(w0: number, w1: number): number {
  return Math.min(DOUBLES_SPACING_MAX, Math.max(DOUBLES_SPACING_MIN, (w0 + w1) / 2 + DOUBLES_SPACING_GAP));
}

/** Doubles: how far apart (m) the two sides' middles stand, for the mean size (width, or length where that is more) of the bigger side. */
export function doublesSeparation(w: number): number {
  return Math.min(DOUBLES_SEPARATION[1], Math.max(DOUBLES_SEPARATION[0], DOUBLES_SEPARATION_BASE_M + DOUBLES_SEPARATION_PER_M * w));
}

/** Doubles: where field position `slot` of `side` stands, (along, lateral) from the ring's centre: point-symmetric, position 0 of the near side outermost left. */
export function doublesPlace(side: 0 | 1, slot: number, separation: number, spacing: number, out: [number, number]): [number, number] {
  const s = side === 0 ? 1 : -1; const o = ((slot === 0 ? -1 : 1) * spacing * s) / 2; const a = DOUBLES_DIAG_DEG * DEG;
  out[0] = (-s * separation) / 2 + o * Math.sin(a); out[1] = o * Math.cos(a);
  return out;
}

const _span: [number, number] = [0, 0];
/**
 * The horizontal angles (rad, right positive, 0 = toward the arena centre) `s` spans for a camera `r` m out (on the
 * ground) at yaw offset `th`: the corners of its box, or a card's two edges. A vertical plane through the camera that
 * separates two spans separates the two bodies on screen, whatever their heights.
 */
export function subjectSpan(s: Pick<ShotSubject, 'along' | 'lateral' | 'w' | 'l' | 'card'>, r: number, th: number, out: [number, number]): [number, number] {
  const c = Math.cos(th); const n = Math.sin(th);
  let lo = Number.POSITIVE_INFINITY; let hi = Number.NEGATIVE_INFINITY;
  for (let k = 0; k < CORNERS; k++) {
    const i = k < 2 ? -1 : 1; const j = k % 2 === 0 ? -1 : 1;
    const a = s.card ? s.along : s.along + (i * s.l) / 2;
    const b = s.card ? s.lateral : s.lateral + (j * s.w) / 2;
    const x = a * n + b * c + (s.card ? (j * s.w) / 2 : 0);      // across the view
    const z = Math.max(DEPTH_MIN_M, r + a * c - b * n);                  // into it
    const v = Math.atan2(x, z);
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  out[0] = lo; out[1] = hi;
  return out;
}

/** The air (rad) between every foe and every near battler for that camera; negative = one stands before the other. */
export function sidesGap(subjects: readonly ShotSubject[], r: number, th: number): number {
  let nearR = Number.NEGATIVE_INFINITY; let farL = Number.POSITIVE_INFINITY;
  for (const s of subjects) {
    subjectSpan(s, r, th, _span);
    if (s.side === 0) nearR = Math.max(nearR, _span[1]); else farL = Math.min(farL, _span[0]);
  }
  return farL - nearR;
}

/** The least the camera must look down (rad, negative) in the stadium at orbit distance `d` (m), at pitch `p` (rad) or steeper. */
export function arenaPitch(d: number, p: number): number {
  const r = d * Math.cos(p);
  return r <= ARENA_FLOOR_M ? p : Math.min(p, -Math.atan(ARENA_SEAT_SLOPE - ARENA_SEAT_DROP_M / r));
}

/** `climb`: the pitch (rad) the venue asks of the camera at a distance, given the one wanted (`arenaPitch`). */
export interface SideShotLens {
  readonly fovDeg: number; readonly aspect: number; readonly topFrac: number; readonly bottomFrac: number; readonly pitches: readonly number[];
  readonly climb?: (d: number, p: number) => number;
  /** The least yaw offset (degrees) it may use; `BATTLE_YAW_MIN` without one. */
  readonly yawMin?: number;
}

/**
 * The battle shot (IMPLEMENTATION-NOTES "The over-the-shoulder battle"): the closest orbit round the arena centre, low
 * behind side 0 and to its right, in which no foe stands behind one of the near side (`sidesGap`), every foot is above the
 * DOM panel and every head under the top band (`topFrac … 1 - bottomFrac` of the frame's height), the near side is not too
 * large and all of them are inside its width. The view is turned (`pan`) to centre them and tilted into the band.
 * With nothing up to `BATTLE_DISTANCE_MAX` the farthest pose is used and the near feet win. Pure.
 */
export function sideShot(subjects: readonly ShotSubject[], o: SideShotLens, out: Framing): Framing {
  const t = Math.tan((o.fovDeg * DEG) / 2);
  const top = Math.min(1, Math.max(0, o.topFrac) + FRAME_SHAKE_MARGIN);
  const bot = Math.max(top + FRAME_BOTTOM_GAP, 1 - Math.max(0, o.bottomFrac) - FRAME_BOTTOM_GAP - FRAME_SHAKE_MARGIN);
  const phiTop = Math.atan((1 - 2 * top) * t);           // NDC y = 1 − 2·(y px / H)
  const phiBot = Math.atan((1 - 2 * bot) * t);
  const halfW = Math.atan(t * (o.aspect > 0 ? o.aspect : NOMINAL_ASPECT) * BATTLE_WIDTH_SHARE);
  const gap = BATTLE_GAP_DEG * DEG;
  let best = Number.POSITIVE_INFINITY;
  out.fits = false;
  for (const pitchDeg of o.pitches) {
    const p0 = pitchDeg * DEG; const cost = Math.abs(pitchDeg - o.pitches[0]!) * BATTLE_PITCH_COST_M;
    for (let d = BATTLE_DISTANCE_MIN; d <= BATTLE_DISTANCE_MAX; d += FRAMING_STEP_M) {
      if (out.fits && d + cost >= best) break;
      const last = d + FRAMING_STEP_M > BATTLE_DISTANCE_MAX;
      const p = o.climb === undefined ? p0 : o.climb(d, p0);
      const r = d * Math.cos(p); const y = -d * Math.sin(p);
      let th = (o.yawMin ?? BATTLE_YAW_MIN) * DEG; let air = sidesGap(subjects, r, th); let thBest = th; let airBest = air;
      while (air < gap && th < BATTLE_YAW_MAX * DEG) {
        th += BATTLE_YAW_STEP * DEG;
        air = sidesGap(subjects, r, th);
        if (air > airBest) { airBest = air; thBest = th; }
      }
      const clear = air >= gap;
      if (!clear) th = thBest;
      if (!clear && !last) continue;
      // the turn that centres everyone, then the heights they stand at along that view
      let lo = Number.POSITIVE_INFINITY; let hi = Number.NEGATIVE_INFINITY;
      for (const s of subjects) { subjectSpan(s, r, th, _span); lo = Math.min(lo, _span[0]); hi = Math.max(hi, _span[1]); }
      const pan = (lo + hi) / 2;
      const c = Math.cos(th - pan); const n = Math.sin(th - pan);
      const camA = -r * Math.cos(th); const camB = r * Math.sin(th);
      let low = Number.POSITIVE_INFINITY; let high = Number.NEGATIVE_INFINITY; let small = true;
      for (const s of subjects) {
        const z = Math.max(FRAMING_STEP_M, (s.along - camA) * c - (s.lateral - camB) * n);
        const g = s.y ?? 0; low = Math.min(low, Math.atan2(g - y, z)); high = Math.max(high, Math.atan2(g + s.h - y, z));
        if (s.side === 0 && s.h / z > (s.h > BATTLE_BIG_M ? BATTLE_NEAR_SHARE_BIG : BATTLE_NEAR_SHARE) * 2 * t) small = false;
      }
      const down = phiBot - low; const upTo = phiTop - high;       // the whole downward tilt: at least `down`, at most `upTo`
      const ok = clear && small && (hi - lo) / 2 <= halfW && down <= upTo;
      if (!ok && (!last || out.fits || d + cost >= best)) continue;
      best = d + cost;
      out.distance = d; out.yaw = th; out.pitch = p; out.pan = pan; out.fits = ok;
      out.tilt = (ok ? down + (upTo - down) * BAND_REST : down) + p;
      break;
    }
  }
  return out;
}

/**
 * A giant raid's battle framing (IMPLEMENTATION-NOTES "Giant raid stage"): the near row's feet above the DOM panel and
 * the giant's crown under the band's top, at `GIANT_PITCH` from `GIANT_DISTANCE_MIN` out to `GIANT_DISTANCE_MAX`. When
 * the giant cannot fit even there, the near feet win and the frame cuts the giant (the "it does not fit" shot). Meant for
 * `GIANT_FOV_V`. Pure, allocation-free.
 */
export function giantFraming(fovDeg: number, topFrac: number, bottomFrac: number, nearH: number, bossH: number, out: Framing): Framing {
  const t = Math.tan((fovDeg * DEG) / 2);
  const top = Math.min(1, Math.max(0, topFrac) + FRAME_SHAKE_MARGIN);
  const bot = Math.max(top + FRAME_BOTTOM_GAP, 1 - Math.max(0, bottomFrac) - FRAME_BOTTOM_GAP - FRAME_SHAKE_MARGIN);
  const phiTop = Math.atan((1 - 2 * top) * t); const phiBot = Math.atan((1 - 2 * bot) * t);
  const th = GIANT_YAW_OFFSET * DEG; const p = GIANT_PITCH * DEG;
  const hn = nearH > 0 ? nearH : NOMINAL_BATTLER_HEIGHT_M; const hf = bossH > 0 ? bossH : NOMINAL_BATTLER_HEIGHT_M;
  out.yaw = th; out.pitch = p; out.pan = 0;
  for (let d = GIANT_DISTANCE_MIN; ; d += FRAMING_STEP_M) {
    const r = d * Math.cos(p); const y = -d * Math.sin(p);
    const zn = r - GIANT_NEAR_ALONG_M * Math.cos(th); const zf = r + GIANT_BOSS_ALONG_M * Math.cos(th);
    const down = phiBot - Math.min(Math.atan2(-y, zn), Math.atan2(-y, zf));
    const upTo = phiTop - Math.max(Math.atan2(hn - y, zn), Math.atan2(hf - y, zf));
    const ok = down <= upTo;
    if (!ok && d + FRAMING_STEP_M <= GIANT_DISTANCE_MAX) continue;
    out.distance = d; out.fits = ok;
    out.tilt = (ok ? (down + upTo) / 2 : down) + p;
    return out;
  }
}

/** The raid boss's standing height (m) for its creature height: `clamp(h × GIANT_BOSS_SCALE, MIN, MAX)`. */
export function giantBossHeight(heightM: number): number {
  const h = heightM > 0 ? heightM : NOMINAL_BATTLER_HEIGHT_M;
  return Math.min(GIANT_BOSS_MAX_M, Math.max(GIANT_BOSS_MIN_M, h * GIANT_BOSS_SCALE));
}

/** Who a close shot is of: its feet (world), its size (m), where it faces (unit, on the ground), whether it is a flat card. */
export interface CloseSubject { readonly feet: Vector3; h: number; w: number; l: number; fx: number; fz: number; card: boolean }

/**
 * A close shot of one battler (`CloseShotSpec`) into `pos` / `look`, at `u` (0..1) of its length. `rightX`, `rightZ`: the battle axis's
 * right hand: every close shot stands on that side of it, where the battle camera stands (the line is never crossed).
 * `viewX`, `viewZ`: unit, from the arena toward the battle camera (a card is only ever seen from there). `mid`: where the
 * battler's middle sits in the frame (NDC y, the middle of the band above the panel); `cx`, `cz`: the arena's centre, which the
 * camera stays near. Returns the lens (vertical degrees). Pure, allocation-free.
 */
export function closeShot(s: CloseSubject, c: CloseShotSpec, u: number, rightX: number, rightZ: number, viewX: number, viewZ: number, mid: number, cx: number, cz: number, pos: Vector3, look: Vector3): number {
  const size = Math.max(s.h, CLOSE_WIDTH_SHARE * Math.max(s.w, s.l));
  const k = Math.min(1, Math.max(0, u));
  const a = (c.aroundDeg + c.driftDeg * k) * DEG;
  let dx: number; let dz: number;
  if (s.card) { dx = viewX; dz = viewZ; } else { dx = s.fx * Math.cos(a) + rightX * Math.sin(a); dz = s.fz * Math.cos(a) + rightZ * Math.sin(a); }
  // as far as the lens asks, no further than the field goes that way, never into the body
  const ox = s.feet.x - cx; const oz = s.feet.z - cz;
  const field = s.card ? CLOSE_FIELD_CARD_M : CLOSE_FIELD_M;
  const along = ox * dx + oz * dz;
  const room = -along + Math.sqrt(Math.max(0, along * along - (ox * ox + oz * oz) + field * field));
  const near = Math.max(s.w, s.l) / 2 + CLOSE_CLEAR_M;
  const want = size / (2 * Math.tan((c.fov * DEG) / 2) * c.share);
  const dist = Math.max(near, Math.min(want, room)) * (1 - c.creep * k);
  const fov = dist < want * (1 - c.creep * k) ? Math.min(CLOSE_FOV_MAX, (2 * Math.atan((Math.tan((c.fov * DEG) / 2) * want * (1 - c.creep * k)) / dist)) / DEG) : c.fov;
  const t = Math.tan((fov * DEG) / 2);
  const lead = s.card ? 0 : c.lead * dist;
  const midY = s.feet.y + s.h / 2;
  pos.set(s.feet.x + dx * dist, s.feet.y + Math.max(CLOSE_FLOOR_M, s.h * c.up + c.upM), s.feet.z + dz * dist);
  look.set(s.feet.x + s.fx * lead, midY - mid * t * dist, s.feet.z + s.fz * lead);
  return fov;
}

/** An orbit pose: the camera sits at `center + distance · (cos p · sin yaw, −sin p, cos p · cos yaw)`. */
export interface OrbitPose { readonly center: Vector3; yaw: number; pitch: number; distance: number }

/** Writes the camera position of `pose` into `out` (§10.7.1 formula; pitch negative = looking down). */
export function orbitPosition(pose: OrbitPose, out: Vector3): Vector3 {
  const c = Math.cos(pose.pitch);
  return out.set(
    pose.center.x + pose.distance * c * Math.sin(pose.yaw),
    pose.center.y + pose.distance * Math.sin(-pose.pitch),
    pose.center.z + pose.distance * c * Math.cos(pose.yaw),
  );
}

/** Horizontal forward (camera → scene) for a yaw, as (x, z) written into `out.x` / `out.z` (`out.y = 0`). */
export function forwardOfYaw(yaw: number, out: Vector3): Vector3 {
  return out.set(-Math.sin(yaw), 0, -Math.cos(yaw));
}

/** The default battle pose around `center` for a diorama yaw (radians). */
export function battlePose(center: Vector3, dioramaYaw: number, out: OrbitPose): OrbitPose {
  out.center.copy(center);
  out.yaw = dioramaYaw + BATTLE_YAW_OFFSET * DEG;
  out.pitch = BATTLE_PITCH * DEG;
  out.distance = BATTLE_DISTANCE;
  return out;
}

/**
 * Feet position of battler (`side`, `slot`) of a side holding `count` battlers: side 0 (the player's) on the near
 * half of the arena axis, side 1 on the far half, `separation` apart; slots spread laterally by `spacing`.
 * Phase D6 doubles: `slot` is the field position and `count` is two; each side's first position stands on its own
 * left (the layout is point-symmetric about the centre), a single battler stands on the axis.
 */
export function battlerSlot(center: Vector3, dioramaYaw: number, side: 0 | 1, slot: number, count: number, out: Vector3, separation: number = BATTLER_SEPARATION, spacing: number = SLOT_SPACING): Vector3 {
  const fx = -Math.sin(dioramaYaw); const fz = -Math.cos(dioramaYaw);   // forward
  const rx = Math.cos(dioramaYaw); const rz = -Math.sin(dioramaYaw);    // right
  const along = (side === 0 ? -1 : 1) * separation / 2;
  const n = Math.max(1, count);
  const lateral = (Math.min(Math.max(0, slot), n - 1) - (n - 1) / 2) * spacing * (side === 0 ? 1 : -1);
  return out.set(center.x + fx * along + rx * lateral, center.y, center.z + fz * along + rz * lateral);
}

/**
 * A giant raid's feet positions (IMPLEMENTATION-NOTES "Giant raid stage"): side 0 is the near row of up to four
 * (`GIANT_SLOT_SPACING` apart, `GIANT_NEAR_ALONG_M` toward the camera, slot 0 centre-left by `GIANT_SEAT_ORDER`), side 1
 * the giant `GIANT_BOSS_ALONG_M` beyond the centre on the axis. Pure, allocation-free.
 */
export function giantSlot(center: Vector3, dioramaYaw: number, side: 0 | 1, slot: number, count: number, out: Vector3): Vector3 {
  const fx = -Math.sin(dioramaYaw); const fz = -Math.cos(dioramaYaw);
  const rx = Math.cos(dioramaYaw); const rz = -Math.sin(dioramaYaw);
  if (side === 1) return out.set(center.x + fx * GIANT_BOSS_ALONG_M, center.y, center.z + fz * GIANT_BOSS_ALONG_M);
  const n = Math.min(GIANT_SEAT_ORDER.length, Math.max(1, count));
  const s = Math.min(Math.max(0, slot), n - 1);
  // the seat order compacted to the n positions present (slot 0 stays nearest the middle)
  let pos = 0;
  for (let i = 0; i < n; i++) if (GIANT_SEAT_ORDER[i]! < GIANT_SEAT_ORDER[s]!) pos++;
  const lateral = (pos - (n - 1) / 2) * GIANT_SLOT_SPACING;
  return out.set(center.x - fx * GIANT_NEAR_ALONG_M + rx * lateral, center.y, center.z - fz * GIANT_NEAR_ALONG_M + rz * lateral);
}

/**
 * Where trainer `side` stands for an arena centred at (`cx`, `cz`) on the battle axis `forward` (camera → scene,
 * horizontal): `TRAINER_SLOT_M` from the centre, side 0 on the near half and side 1 on the far half, both to the left of the axis as the
 * camera sees it (`TRAINER_SIDE_DEG`, `TRAINER_FAR_DEG`), which leaves its right, where the camera stands, clear.
 * World x / z into `out[0]` / `out[1]`. Pure, allocation-free; the stage, the hall fit and the client all use it.
 */
export function trainerSlot(cx: number, cz: number, fx: number, fz: number, side: 0 | 1, out: [number, number]): [number, number] {
  const a = (side === 0 ? TRAINER_SIDE_DEG : TRAINER_FAR_DEG) * DEG;
  const along = Math.cos(a) * TRAINER_SLOT_M * (side === 0 ? -1 : 1);
  const lateral = -Math.sin(a) * TRAINER_SLOT_M;           // right = (−fz, fx)
  out[0] = cx + fx * along - fz * lateral;
  out[1] = cz + fz * along + fx * lateral;
  return out;
}

/** Inspector pose: the camera 4 m from the creature's aim point, a shallow look-down, the current diorama yaw. */
export function inspectPose(aim: Vector3, dioramaYaw: number, out: OrbitPose): OrbitPose {
  out.center.copy(aim);
  out.yaw = dioramaYaw;
  out.pitch = INSPECT_PITCH * DEG;
  out.distance = INSPECT_DISTANCE;
  return out;
}

/** Duration of a cue's ease-in (the longer of push / orbit). */
export function cueInMs(w: CameraWork): number {
  return Math.max(w.push?.ms ?? 0, w.orbit?.ms ?? 0);
}

/**
 * Cue envelope 0..1 at `t` ms: smoothstep in over the push/orbit ms, hold, smoothstep out over the same ms.
 * `holdMs` is the row's `hold` unless the timeline passes its own shot length (then `max(0, ms − in)`).
 */
export function cueEnvelope(tMs: number, inMs: number, holdMs: number, component: number): number {
  const i = Math.max(component, 0);
  const outStart = inMs + holdMs;
  if (tMs <= 0) return 0;
  if (i > 0 && tMs < i) { const x = tMs / i; return x * x * (3 - 2 * x); }
  if (tMs < outStart) return 1;
  const o = Math.max(inMs, 1);
  const x = Math.min(1, (tMs - outStart) / o);
  return 1 - x * x * (3 - 2 * x);
}

/** Total length of a cue (in + hold + out). */
export function cueTotalMs(inMs: number, holdMs: number): number {
  return inMs + holdMs + inMs;
}
