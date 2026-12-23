// The rig every sculpted trainer shares (sculpt/trainers/_human.mjs has the body and its joints). A trainer's file is short:
//
//   export default people(P, {
//     extra: [{ name: 'scarfA1', parent: 'chest', at: [...], sway: [rx, ry, rz], lag: 0.1, wind: [rx, ry, rz] }],   what hangs or streams
//     arms: { L: [upper arm, forearm], R: […] },   where the arms point while standing (directions, that side's own; x > 0 is outwards)
//     stand: { shift, turn, lean, head: [rx, ry, rz], feet },   the weight on one leg, the tilt of the head: who they are at rest
//   });
//
// A thing held in the hand hangs on a joint of its own named `prop…` (parent handL / handR): the game shrinks it away while a pose of the
// game's own (riding, surfing, a dance, a battle act) needs the hands.
//
// Clips: idle (4 s), idle_look, walk, run, wave, cheer, throw (an orb, right-handed), flinch (startled), use (the cool one: hand on the hip, a two-finger salute). Signs as in lib/anim.mjs.
import { breathe, merge, osc, rigDef, smooth, win } from '../lib/anim.mjs';
import { unit } from '../lib/limbs.mjs';
import { armPoser, planted } from '../lib/pose.mjs';
import { jointsOf } from '../../sculpt/trainers/_human.mjs';

const SIDES = ['L', 'R'];
const HANG = [[0.3, 0.05, -1], [0.18, -0.22, -1]];

export function people(P, { extra = [], arms = {}, stand = {}, hands = {}, gait = {}, wave = 'L', throwArm = 'R', clips = {}, sinkEyes = false } = {}) {
  const { J } = P;
  const joints = [...jointsOf(P), ...extra.map(({ name, parent, at, node, leaf }) => ({ name, parent, at, ...(node ? { node } : {}), ...(leaf ? { leaf } : {}) }))];
  const LEG = Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }]));
  const stance = planted(LEG);
  const HOLD = { restL: arms.L ?? HANG, restR: arms.R ?? HANG, hang: HANG };
  const POSES = {
    ...HOLD,
    swingF: [[0.28, -0.42, -1], [0.05, -1, -0.55]], swingB: [[0.34, 0.55, -1], [0.25, 0.1, -1]],
    runF: [[0.35, -0.5, -0.9], [-0.35, -1, 0.35]], runB: [[0.5, 0.95, -0.8], [0.15, -0.65, -0.75]],
    up: [[0.75, -0.25, 0.75], [0.12, -0.25, 1]], hi: [[0.95, -0.3, 0.12], [0.3, -0.3, 1]],
    cock: [[0.75, 0.75, 0.35], [0.2, 0.3, 1]], cast: [[0.25, -1, 0.12], [-0.05, -1, 0.05]], down: [[-0.1, -0.7, -0.75], [-0.35, -0.8, -0.6]], guide: [[0.4, -0.9, -0.1], [0.05, -1, 0.15]],
    fist: [[0.55, -0.35, -0.75], [-0.25, -0.75, 0.75]], guard2: [[0.55, -0.55, -0.35], [-0.12, -0.35, 1]], hip: [[0.85, 0.3, -0.75], [-0.75, -0.45, -0.55]], salute: [[0.85, -0.45, -0.1], [-0.5, -0.12, 0.95]],
    ...clips.poses,
  };
  // armPoser mirrors the right arm: a pose is always written as if for the left one
  const { arm } = armPoser(J, POSES);
  const rest = (s) => `rest${s}`;
  // `stride`: the share of a gait loop, so that the swing closes with it
  const hang = (t, { k = 1, wind = 0, speed = 1, stride = null } = {}) => Object.fromEntries(extra.map((e) => {
    const q = stride === null ? osc(t * speed / 4, e.beat ?? 2, -(e.lag ?? 0)) : osc(stride, 1, -(e.lag ?? 0)); const q2 = stride === null ? osc(t * speed / 4, 1, 0.3 - (e.lag ?? 0)) : osc(stride, 2, 0.3 - (e.lag ?? 0));
    const a = e.sway ?? [0, 0, 0]; const w = e.wind ?? [0, 0, 0];
    return [e.name, { r: a.map((v, i) => k * (v * q * 0.7 + v * q2 * 0.5) + wind * w[i] * (1 + 0.14 * q)) }];
  }));
  const lids = (v) => { const s = 1 - 0.93 * v; const p = [0, sinkEyes ? 0.9 * smooth((v - 0.72) / 0.2) : 0, 0]; return { eyeL: { s: [1, 1, s], p }, eyeR: { s: [1, 1, s], p } }; };
  const blink = (u, at) => lids(Math.max(...at.map((a) => win(u, a - 0.018, a + 0.018, 0.016))));
  const { shift = 0.55, turn = 5, lean = 0, tilt = 2.2, head = [0, 0, 0], feet = {} } = stand;
  const FEET = { L: { p: [0.35, -0.5, 0], r: [0, 0, 6], ...feet.L }, R: { p: [-0.1, 0.35, 0], r: [0, 0, -5], ...feet.R } };
  /** Standing: the weight over their right leg, hips tipped, shoulders the other way, the head level again. */
  const base = (t) => {
    const b = breathe(t, 1, 4); const s = osc(t / 4, 1, 0.1);
    return merge(stance([-shift + 0.08 * s, 0.1, -0.35 - 0.1 * (1 - b)], [lean, -tilt * 0.45, turn], FEET), {
      chest: { r: [-1.2 + 1.7 * b, tilt + 0.3 * s, -turn * 0.7] }, neck: { r: [0.6 - 0.8 * b, -tilt * 0.4, -turn * 0.2] },
      head: { r: [head[0] - 0.5 * b, head[1] - tilt * 0.3 + 0.7 * s, head[2] + 0.9 * osc(t / 4, 1, 0.35)] },
    }, ...SIDES.map((q) => arm(q, 0, [[0, rest(q)]], [0, 0.02 * s, 0.03 * b])), ...SIDES.map((q) => ({ [`hand${q}`]: { r: hands[q] ?? [0, 0, 0] } })));
  };
  const step = (u, { reach, lift, heel, air = 0.5 }) => {
    // u 0..1: on the ground while it slides back, then swung forward
    const on = 1 - air; if (u < on) { const k = u / on; const off = smooth((k - 0.62) / 0.38); return { p: [0, reach * (2 * k - 1), 0.55 * heel * off * 0.05], r: [(-13 * smooth(1 - k / 0.22)) + heel * off * 0.8, 0, 0] }; }
    const k = (u - on) / air; const y = reach * (1 - 2 * smooth(k)); return { p: [0, y, lift * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.12)) + 0.02], r: [heel * (1 - smooth(k / 0.55)) - 16 * smooth((k - 0.55) / 0.45), 0, 0] };
  };
  const go = (t, u, { reach, lift, heel, drop, bob, lean: ln, poseF, poseB, air, twist, wind }) => {
    const f = { L: step(u % 1, { reach, lift, heel, air }), R: step((u + 0.5) % 1, { reach, lift, heel, air }) };
    const q = Math.cos(u * Math.PI * 2);   // 1: the left foot in front
    const w = Math.sin(u * Math.PI * 2); const swing = (s) => { const k = (s === 'L' ? -q : q) * 0.5 + 0.5; return arm(s, k, [[0, poseB], [1, poseF]]); };
    for (const s of SIDES) f[s].p[0] = (s === 'L' ? -1 : 1) * (gait.narrow ?? 0.55);
    return merge(stance([0.22 * w, 0, -drop + bob * Math.cos(u * Math.PI * 4 + Math.PI)], [ln, 0, -twist * q], f), {
      chest: { r: [ln * 0.35, 1.2 * w, twist * 1.9 * q] }, neck: { r: [-ln * 0.5, 0, -twist * 0.5 * q] }, head: { r: [-ln * 0.7 + 0.8 * Math.cos(u * Math.PI * 4), 0, -twist * 0.4 * q] },
    }, swing('L'), swing('R'), hang(t, { k: 1.2, wind, stride: u }));
  };
  const keep = (s) => arm(s, 0, [[0, rest(s)]]);
  const without = (pose, names) => Object.fromEntries(Object.entries(pose).filter(([k]) => !names.includes(k)));
  const armsOf = (s) => [`arm${s}`, `fore${s}`, `hand${s}`];
  return rigDef({
    joints,
    clips: {
      idle: { seconds: 4, pose: (t, u) => merge(base(t), hang(t), blink(u, [0.3, 0.82])) },
      idle_look: { seconds: 4, pose: (t, u) => { const a = win(u, 0.06, 0.46, 0.09); const b = win(u, 0.5, 0.94, 0.1); return merge(base(t), hang(t), blink(u, [0.07, 0.49, 0.93]), { head: { r: [-3 * b, 0, 24 * a - 26 * b] }, neck: { r: [0, 0, 7 * a - 8 * b] }, chest: { r: [0, 0, 5 * a - 6 * b] } }); } },
      walk: { seconds: 1, pose: (t, u) => go(t, u, { reach: 3.1, lift: 1.7, heel: 34, drop: 0.75, bob: 0.22, lean: 2.5, poseF: 'swingF', poseB: 'swingB', air: 0.5, twist: 4.5, wind: 0.45, ...gait.walk }) },
      run: { seconds: 0.64, pose: (t, u) => go(t, u, { reach: 6.4, lift: 4.4, heel: 62, drop: 1.7, bob: 0.6, lean: 10, poseF: 'runF', poseB: 'runB', air: 0.68, twist: 8, wind: 1, ...gait.run }) },
      wave: { seconds: 2, pose: (t, u) => { const k = win(u, 0.02, 0.98, 0.16); const w = Math.sin(t * Math.PI * 4) * k; const q = arm(wave, k, [[0, rest(wave)], [1, 'hi']]); const o = wave === 'L' ? 1 : -1;
        return merge(without(base(t), armsOf(wave)), q, { [`fore${wave}`]: { r: [0, 16 * w, 0] }, [`hand${wave}`]: { r: [0, 12 * w, 0] }, head: { r: [-2 * k, -4 * o * k, 4 * o * k] }, chest: { r: [0, -2.5 * o * k, 0] }, mouth: { s: [1 + 0.15 * k, 1, 1 + 0.5 * k] }, browL: { p: [0, 0, 0.16 * k] }, browR: { p: [0, 0, 0.16 * k] } }, hang(t, { k: 1.4 }), blink(u, [0.5])); } },
      cheer: { seconds: 1.4, pose: (t, u) => { const dip = win(u, 0.0, 0.24, 0.1) + 0.8 * win(u, 0.6, 0.82, 0.09); const hop = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.22) / 0.4)))); const k = win(u, 0.08, 0.98, 0.2);
        const f = { L: { p: [0.3, 0, hop * 3.4], r: [22 * hop, 0, 0] }, R: { p: [-0.3, 0, hop * 3.4], r: [30 * hop, 0, 0] } };
        return merge(stance([0, 0, -0.35 - 1.7 * Math.min(1, dip) + hop * 3.6], [4 * dip, 0, 0], f), { chest: { r: [6 * dip - 7 * k, 0, 0] }, head: { r: [-5 * k, 0, 0] }, mouth: { s: [1 + 0.25 * k, 1, 1 + 0.9 * k] }, browL: { p: [0, 0, 0.22 * k] }, browR: { p: [0, 0, 0.22 * k] } }, arm('L', k, [[0, rest('L')], [1, 'up']]), arm('R', k, [[0, rest('R')], [1, 'fist']]), hang(t, { k: 2, wind: 0.25 * hop, speed: 2 }), lids(0.0)); } },
      throw: { seconds: 0.9, pose: (t, u) => { const s = throwArm; const o = s === 'R' ? 1 : -1; const c = win(u, 0.02, 0.42, 0.16); const go2 = smooth((u - 0.36) / 0.12); const end = smooth((u - 0.78) / 0.2); const k = go2 * (1 - end); const other = s === 'R' ? 'L' : 'R';
        const f = { [other]: { p: [0, -2.9 * Math.max(c, k), 0.9 * win(u, 0.14, 0.38, 0.1)] }, [s]: { p: [0, 1.4 * Math.max(c, k), 0.6 * k], r: [20 * k, 0, 0] } };
        return merge(stance([0, 0.9 * c - 1.5 * k, -0.5 - 0.9 * Math.max(c, k)], [-3 * c + 8 * k, 0, o * (-16 * c + 14 * k)], f), { chest: { r: [-5 * c + 12 * k, 0, o * (-20 * c + 20 * k)] }, neck: { r: [0, 0, o * (14 * c - 14 * k)] }, head: { r: [2 * c - 12 * k, 0, o * (18 * c - 16 * k)] } },
          arm(s, u, [[0, rest(s)], [0.22, 'cock'], [0.36, 'cock'], [0.47, 'cast'], [0.64, 'down'], [0.8, 'down'], [1, rest(s)]]), arm(other, u, [[0, rest(other)], [0.24, 'guide'], [0.36, 'guide'], [0.52, 'swingB'], [0.8, 'swingB'], [1, rest(other)]]), hang(t, { k: 2, wind: 0.6 * k, speed: 2 })); } },
      flinch: { seconds: 0.8, pose: (t, u) => { const k = win(u, 0.0, 0.92, 0.1); const j = Math.exp(-u * 5) * Math.sin(u * 40) * k; const hop = Math.max(0, Math.sin(Math.PI * Math.min(1, u / 0.3)));
        const f = { L: { p: [0.6 * k, 0.9 * k, 1.6 * hop], r: [0, 0, 8 * k] }, R: { p: [-0.6 * k, 0.9 * k, 1.6 * hop], r: [0, 0, -8 * k] } };
        return merge(stance([0, 1.2 * k, -0.8 * k + 1.4 * hop], [-5 * k, 0, 0], f), { chest: { r: [-7 * k, 0, 3 * j] }, neck: { r: [4 * k, 0, 0] }, head: { r: [2 * k, 0, 5 * j] }, browL: { p: [0, 0, 0.35 * k] }, browR: { p: [0, 0, 0.35 * k] }, mouth: { s: [1 - 0.3 * k, 1, 1 + 0.9 * k] } },
          arm('L', k, [[0, rest('L')], [1, 'guard2']]), arm('R', k, [[0, rest('R')], [1, 'guard2']]), hang(t, { k: 2.4, speed: 2 })); } },
      use: { seconds: 1.6, pose: (t, u) => { const k = smooth(u / 0.16); const flick = win(u, 0.3, 0.52, 0.09); const s = throwArm; const other = s === 'R' ? 'L' : 'R'; const o = s === 'R' ? 1 : -1;
        return merge(stance([-0.75 * o * k, 0, -0.4], [0, -2.2 * o * k, 9 * o * k], FEET), { chest: { r: [-3 * k, 4 * o * k, -8 * o * k] }, neck: { r: [0, -2 * o * k, 0] }, head: { r: [-5 * k, -7 * o * k, 6 * o * k] }, [`brow${s}`]: { p: [0, 0, 0.3 * k] } },
          arm(s, k, [[0, rest(s)], [1, 'salute']], [0, -0.35 * flick, 0]), arm(other, k, [[0, rest(other)], [1, 'hip']]), hang(t, { k: 1.4, speed: 1.5 }), blink(u, [0.42])); } },
      ...Object.fromEntries(Object.entries(clips).filter(([k]) => k !== 'poses').map(([k, f]) => [k, typeof f === 'function' ? f({ base, arm, hang, merge, stance, keep, blink, lids, without, armsOf, win, osc, smooth }) : f])),
    },
  });
}
export { unit };
