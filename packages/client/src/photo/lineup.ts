/**
 * A team set up for a picture (`.design/companions.md` "The picture"): where everybody stands round their trainer when the lens looks at them from
 * `yaw`, and what the poses and looks on the panel mean on a body. Pure: `scene/PhotoTeam.ts` lays it on the bodies.
 */
export const TEAM_POSES = ['stand', 'sit', 'happy', 'asleep', 'show'] as const;
export type TeamPose = (typeof TEAM_POSES)[number];
export const TEAM_LOOKS = ['lens', 'trainer', 'friend', 'ahead'] as const;
export type TeamLook = (typeof TEAM_LOOKS)[number];

/** One of the team as the panel sets it; `side` and `deep` (m) move it from its place, `turn` (degrees) turns its body from the lens. */
export interface TeamSetup { readonly on: boolean; readonly pose: TeamPose; readonly look: TeamLook; readonly side: number; readonly deep: number; readonly turn: number }
export const TEAM_DEFAULT: TeamSetup = Object.freeze({ on: true, pose: 'stand', look: 'lens', side: 0, deep: 0, turn: 0 });

export const LINEUP = Object.freeze({
  /** between two neighbours, and between the trainer and the first (m) */
  gapM: 0.16, trainerM: 0.34,
  /** taller than this (m) stands in the back row, this far behind the front one's edge (m) */
  tallM: 1.25, backM: 0.35,
  /** the ends of the row come forward this much per metre (m) */
  curve: 0.12,
  /** the panel's sliders */
  sideM: 3, deepM: 3,
});

export interface LineOne { /** half its width (m) */ readonly r: number; /** its height (m) */ readonly h: number }
export interface Spot { readonly x: number; readonly z: number }

/**
 * Places for a team round the trainer at (tx, tz), for a lens that stands at `yaw` from them (diorama convention: the camera is at +yaw). The small ones
 * in front beside the trainer, the smallest next to them, the big ones behind; nobody where `free` says no.
 */
export function lineUp(team: readonly LineOne[], tx: number, tz: number, yaw: number, free: (x: number, z: number) => boolean): Spot[] {
  const L = LINEUP;
  // toward the lens, and to the right in the picture
  const fx = Math.sin(yaw); const fz = Math.cos(yaw); const rx = Math.cos(yaw); const rz = -Math.sin(yaw);
  const at = (side: number, deep: number): Spot => ({ x: tx + rx * side - fx * deep, z: tz + rz * side - fz * deep });
  const out: Spot[] = new Array<Spot>(team.length);
  const front = team.map((o, i) => ({ o, i })).filter((t) => t.o.h <= L.tallM).sort((a, b) => a.o.h - b.o.h || a.i - b.i);
  const back = team.map((o, i) => ({ o, i })).filter((t) => t.o.h > L.tallM).sort((a, b) => b.o.h - a.o.h || a.i - b.i);
  const used: { x: number; z: number; r: number }[] = [{ x: tx, z: tz, r: L.trainerM - 0.06 }];
  const put = (i: number, r: number, side: number, deep: number): void => {
    // its place, or the nearest free ground a step further out or back; a wall there: the other side of the trainer
    const to = Math.sign(side || 1); const tries: [number, number][] = [[0, 0], [0.3, 0], [0, 0.4], [0.6, 0], [0, -0.4], [0.6, 0.6], [1.1, 0], [0, 1], [1.1, 0.8], [1.8, 0]].map(([s, d]) => [side + to * s!, deep + d!]);
    for (let k = 0; k < 10; k++) tries.push([-to * (Math.abs(side) + k * 0.4), deep]);
    for (const [s, d] of tries) {
      const p = at(s, d);
      if (!free(p.x, p.z) || used.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < u.r + r - 0.02)) continue;
      used.push({ ...p, r }); out[i] = p;
      return;
    }
    const p = at(side, deep); used.push({ ...p, r }); out[i] = p;
  };
  const edge = [L.trainerM, L.trainerM] as [number, number];
  for (const [k, { o, i }] of front.entries()) {
    // left and right in turn, on the shorter side
    const s = edge[0] === edge[1] ? (k % 2 === 0 ? 1 : 0) : edge[0] < edge[1] ? 0 : 1;
    const side = edge[s] + o.r; edge[s] = side + o.r + L.gapM;
    put(i, o.r, s === 0 ? -side : side, -side * L.curve);
  }
  // behind the gaps between them: the biggest in the middle
  let w = 0; const total = back.reduce((n, b) => n + b.o.r * 2 + L.gapM, 0) - (back.length > 0 ? L.gapM : 0);
  const order = back.length < 3 ? back : [...back.filter((_b, k) => k % 2 === 1).reverse(), ...back.filter((_b, k) => k % 2 === 0)];
  const deep = Math.max(0, ...back.map((b) => b.o.r)) + L.trainerM + L.backM;
  for (const { o, i } of order) { const side = w + o.r - total / 2; w += o.r * 2 + L.gapM; put(i, o.r, side, deep); }
  return out;
}

export interface TeamBody {
  /** let down on its legs (share of its height), head down (rad), nose up (rad), head on one side (rad) */
  readonly crouch: number; readonly nod: number; readonly nose: number; readonly tilt: number;
  readonly shut: number; readonly smile: boolean; readonly ears: number; readonly wag: number; readonly wagHz: number;
  /** it looks where it was told; asleep it does not */
  readonly looks: boolean;
}
const REST: TeamBody = { crouch: 0, nod: 0, nose: 0, tilt: 0, shut: 0, smile: false, ears: 0, wag: 0, wagHz: 1.6, looks: true };
/** What a pose is on a body; `show` plays the creature's own trick over it. */
export const POSE_BODY: Readonly<Record<TeamPose, TeamBody>> = Object.freeze({
  stand: REST,
  sit: { ...REST, crouch: 0.13 },
  happy: { ...REST, shut: 1, smile: true, nose: 0.12, tilt: 0.14, wag: 0.9, wagHz: 2.6 },
  asleep: { ...REST, crouch: 0.25, nod: 0.06, nose: -0.35, shut: 1, ears: 0.4, looks: false },
  show: { ...REST, nose: 0.1 },
});
/** The clips a creature shows itself off with, the first its rig has. */
export const SHOW_CLIPS: readonly string[] = ['idle_roar', 'idle_flex', 'idle_display', 'idle_spin', 'idle_twirl', 'idle_stretch', 'celebrate'];
