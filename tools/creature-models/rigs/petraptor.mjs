// Petraptor's rig: a pterosaur that stands up. The model is a sculpt (sculpt/petraptor.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips. The steelBird of rigs/alloylark.mjs carries it (feet planted by IK, chest, neck and head apart, wings in two joints), with wings that hang and so rise
// further, a tail in two links and claws that come along. Fidgets: `idle_screech` (head back, wings half up, trembling), `idle_stretch` (one wing out, then the
// other). `fly` is Ewa Utopia's free flight: the wings swing out level and beat, the legs trail.
import { EYES, J } from '../sculpt/petraptor.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { withFly } from './lib/fly.mjs';
import { steelBird } from './alloylark.mjs';

/** Wings raised by `a` more than the shared clips do, the hand opened by `h`; the right one mirrored. */
const raise = (a, h = 0.5 * a, back = 0) => ({ wingL: { r: [0, -a, back] }, wingR: { r: [0, a, -back] }, wing2L: { r: [0, -h, 0] }, wing2R: { r: [0, h, 0] } });
const whip = (u, g = 1, n = 1, lift = 0) => ({ tail: { r: [lift, 0, 3 * g * osc(u, n)] }, tail2: { r: [0.6 * lift, 0, 6 * g * osc(u, n, -0.16)] } });
const rig = steelBird({
  J, eyes: EYES, toe: 5.6, heel: 3.4, jaw: [0, 27], heavy: 0.7, fold: 14, walk: { A: 2.7, lift: 2.2, seconds: 0.72 },
  add: {
    idle: (t, u) => merge(whip(u), raise(1.5 * osc(u, 2, 0.1))), walk: (t, u) => merge(whip(u, 1.2, 1, 3), raise(6 + 3 * osc(u, 2, 0.3))), idle_look: (t, u) => whip(u, 1.2, 2), windup: (t, u) => merge(whip(u, 0, 1, 6 * smooth(u)), raise(20 * smooth(u / 0.8), 26 * smooth(u / 0.8))),
    lunge: (t, u) => raise(20 * K(u, [[0, 1], [0.3, 0.9], [0.42, 1.35], [0.7, 1.35], [1, 0]]), 26 * K(u, [[0, 1], [0.24, 0.8], [0.42, -0.2], [1, 0]])), hurt: (t, u) => merge(raise(16 * win(u, 0, 1.3, 0.15)), whip(u, 2, 2, 4)), recoil: (t, u) => raise(10 * win(u, 0, 1, 0.3), 0),
    faint: (t, u) => merge(raise(10 * win(u, 0, 0.3, 0.1) + 16 * smooth((u - 0.3) / 0.5), 14 * smooth((u - 0.3) / 0.5)), whip(u, 1 - u, 1, 6 * smooth((u - 0.2) / 0.5))), celebrate: (t, u) => merge(raise(26 * win(u, 0, 1, 0.16), 30 * win(u, 0, 1, 0.16)), whip(u, 2, 2, 5)), enter: (t, u) => merge(raise(20 * (1 - smooth((u - 0.2) / 0.4)) + 22 * win(u, 0.3, 1, 0.2), 26 * win(u, 0.3, 1, 0.2)), whip(u, 1, 1, 4)), exit: (t, u) => merge(raise(24 * win(u, 0, 1.2, 0.38), 0), whip(u, 1, 1, 3)),
  },
  clips: {
    // fidget: head back, beak wide, wings half up and trembling
    idle_screech: { seconds: 2.4, pose: (t, u, { stance, trunk, face, wings, ring }) => { const up = K(u, [[0, 0], [0.18, 1], [0.68, 1], [0.86, 0]]); const tr = Math.sin(TAU * 13 * u) * win(u, 0.2, 0.68, 0.05); return merge({ ...stance([0, 0.4 * up, -0.2 - 0.3 * up]), ...trunk([-4 * up, 0, 0], [-6 * up, 0, 0], [-8 * up, 0, 0], [-10 * up + 1.4 * tr, 4 * osc(u, 2) * up, 0], up), ...face(up > 0.6 ? 'shut' : 'open', 0, up * (0.9 + 0.1 * tr)), ...wings(u, { up: 20 * up + 2.4 * tr, back: 8 * up }), ...ring(u, { amp: 0.6 }) }, raise(8 * up, 18 * up), whip(u, 1, 2, 7 * up)); } },
    // fidget: one wing out as far as it goes, then the other, the crest tipping the other way
    idle_stretch: { seconds: 3, pose: (t, u, { stance, trunk, face, wings, ring }) => { const l = win(u, 0.05, 0.46, 0.13); const r = win(u, 0.52, 0.93, 0.13); return merge({ ...stance([0.7 * r - 0.7 * l, 0, -0.2], [0, 1.5 * (r - l), 0]), ...trunk([0, 0, 0], [0, 4 * (r - l), 0], [0, 0, 6 * (l - r)], [2 * (l + r), 8 * (l - r), 12 * (l - r)]), ...face('open', Math.max(0.35 * (l + r), blinks(u, [[0.47, 0.52]])), 0.12 * (l + r)), ...wings(u, { r: { L: 46 * l, R: 46 * r }, beat: 1 }), ...ring(u) }, { wing2L: { r: [0, -34 * l, 0] }, wing2R: { r: [0, 34 * r, 0] } }, whip(u, 1.4)); } },
  },
});
delete rig.clips.idle_preen;
/** The crest never points up at the camera: when the trunk bows, the head stays up and the crest folds back on it. In the strike the beak may go down; there only the crest gives. */
const swept = (pose, name) => { const bow = ['root', 'body', 'chest', 'neck', 'head'].reduce((m, j) => m + (pose[j]?.r?.[0] ?? 0), 0); if (bow <= 0) return pose; const keep = name === 'lunge' || name === 'fly' ? 0 : 1.6; return merge(pose, { head: { r: [-keep * bow, 0, 0] }, crest: { r: [-0.5 * bow, 0, 0] } }); };
const def = rigDef({ joints: [...rig.joints, { name: 'tail2', parent: 'tail', at: J.tail2 }], clips: Object.fromEntries(Object.entries(rig.clips).map(([n, c]) => [n, { ...c, pose: (t, u) => swept(merge(c.pose(t, u)), n) }])) });
const flying = withFly(def, { wingRest: [20, -44, -6], up: 32, down: 34, beats: 2, seconds: 1.4, pitch: 30, tuck: 42, tail: [] }); const air = flying.clips.fly.pose;
export default { ...flying, clips: { ...flying.clips, fly: { ...flying.clips.fly, pose: (t, u) => swept(merge(air(t, u), { wing2L: { r: [0, -40, 0] }, wing2R: { r: [0, 40, 0] }, neck: { r: [8, 0, 0] }, shinL: { r: [40, 0, 0] }, shinR: { r: [40, 0, 0] }, footL: { r: [34, 0, 0] }, footR: { r: [34, 0, 0] }, jaw: { r: [0, 0, 0] } }, whip(u, 1, 1, -12)), 'fly') } } };
