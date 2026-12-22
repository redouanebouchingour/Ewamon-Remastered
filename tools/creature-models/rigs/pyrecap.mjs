// Pyrecap's rig: the bow-legged fire salamander under its two-tiered cap. The model is a sculpt (sculpt/pyrecap.mjs) with its own skin weights;
// this file has the skeleton (its pivots) and the clips. The battle clips are the shared brawler's (rigs/lib/kit.mjs fighter()) on short legs; what
// makes it Pyrecap is laid over them: the two tiers of the cap lag one behind the other, the smoke from its shoulders rolls and puffs with
// every effort, the flame on its tail always burns upwards. Its fidgets: a huff that blows both vents, and a tip of the hat.
import { EYES, J, TAIL_JOINTS } from '../sculpt/pyrecap.mjs';
import { HIDE, K, merge, osc, rigDef, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, eyeSlits as eyes, fighter, planted } from './lib/kit.mjs';
import { euler, matR, mm, tr } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }]), { name: 'cap', parent: 'head', at: J.cap }, { name: 'cap2', parent: 'cap', at: J.cap2 },
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
    { name: `smoke${s}1`, parent: 'chest', at: J.smoke[s][0] }, { name: `smoke${s}2`, parent: `smoke${s}1`, at: J.smoke[s][1] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })), { name: 'flame', parent: tails[TAIL_JOINTS - 1], at: J.flame }, { name: 'flame2', parent: 'flame', at: [J.flame[0], J.flame[1], J.flame[2] + 4] },
];

const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** The same, but a foot that tips onto its toes or heel is raised by as much as they swing down, so nothing sinks into the ground. */
function stance(p, r, feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 7.2 : -3.0) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}
/** [upper arm, forearm] directions for the left arm; the right mirrors x. The cap is wide: hands stay below its brim or well outside it. */
const { arm, arms } = armPoser(J, {
  high: [[0.98, 0.1, 0.05], [0.75, -0.5, 0.6]], rake: [[0.15, -0.98, -0.12], [-0.4, -0.92, -0.1]], low: [[0.85, -0.5, -0.25], [0.35, -0.9, 0.15]], block: [[0.55, -0.82, -0.05], [-0.5, -0.68, 0.5]],
  wide: [[0.98, -0.1, 0.05], [0.7, -0.45, 0.55]], flung: [[0.95, 0.05, 0.0], [0.8, -0.45, 0.3]], salute: [[0.6, -0.72, -0.4], [-0.8, -0.6, 0.12]], open: [[0.75, -0.5, -0.4], [0.2, -0.95, 0.05]],
  brim: [[0.9, -0.45, 0.1], [0.12, -0.35, 1]],
});

/** Tail, both tiers of the cap: `g` how lively, `back` how far everything streams behind. Whole cycles per loop. */
const loose = (u, { g = 1, back = 0, cycles = 2, tail = 4, tailCycles = 1 } = {}) => ({
  cap: { r: [-back * 0.2 + 0.9 * g * osc(u, cycles, 0.1), 0.8 * g * osc(u, cycles, 0.35), 0] }, cap2: { r: [-back * 0.35 + 1.6 * g * osc(u, cycles, -0.05), 1.5 * g * osc(u, cycles, 0.2), 0] },
  ...wave(tails, u, { cycles: tailCycles, lag: 0.12, amp: [0.3 * tail, 0, tail], grow: 0.2 }),
});
const tailUp = (k) => ({ tail1: { r: [k, 0, 0] }, tail2: { r: [k * 0.5, 0, 0] } });
/** The fires: `n` flickers a clip, `k` how high the tail flame burns, `lean` how far flame and smoke stream back, `puff` a gout from the vents. */
function burn(u, { n = 3, k = 1, lean = 0, puff = 0 } = {}) {
  const f = (p, a) => a * (0.6 * osc(u, n, p) + 0.4 * osc(u, n * 2, p * 1.7 + 0.3)); const S = (x) => Math.max(1e-3, x); const c = Math.max(1, Math.round(n / 3)); const out = {
    flame: { s: [S(0.4 + 0.6 * k + f(0.1, 0.05)), S(0.4 + 0.6 * k + f(0.45, 0.05)), S(k * (1 + f(0, 0.11)))], r: [-lean * 0.5 + 3 * osc(u, n, 0.2), 4 * osc(u, n, 0.55), 0] },
    flame2: { s: [1, 1, S(1 + f(0.35, 0.12))], r: [-lean * 0.8 + 4 * osc(u, n, -0.1), 8 * osc(u, n, 0.3), 0] },
  };
  SIDES.forEach((s, i) => {
    const o = i ? -1 : 1; const p = 0.4 * i;
    out[`smoke${s}1`] = { s: 1 + 0.035 * osc(u, c, p) + 0.12 * puff, r: [-lean * 0.8, o * (2.5 * osc(u, c, 0.2 + p) - 3 * puff), 0] };
    out[`smoke${s}2`] = { s: [1 + 0.06 * osc(u, c, 0.3 + p) + 0.3 * puff, 1 + 0.06 * osc(u, c, 0.55 + p) + 0.3 * puff, 1 + 0.06 * osc(u, c, 0.8 + p) + 0.3 * puff], p: [o * (0.3 * osc(u, c, 0.1 + p) + 0.9 * puff), 0, 0.4 * osc(u, c, 0.45 + p) + 1.3 * puff], r: [-lean, 0, o * 7 * osc(u, c, 0.6 + p)] };
  });
  return out;
}

const base = fighter({ J, stance, arm, arms, grip: () => ({}), loose, h: 0.72, tailUp });
delete base.idle_swish; delete base.idle_roar;

const FIRE = {
  idle: () => ({ n: 6 }), walk: () => ({ n: 1, lean: 14 }), idle_look: () => ({ n: 4 }), idle_huff: (u) => ({ n: 4, k: 1 + 0.3 * win(u, 0.46, 0.8, 0.08), puff: 1.25 * win(u, 0.44, 0.92, 0.12) - 0.5 * win(u, 0.08, 0.44, 0.12) }), idle_tip: () => ({ n: 4 }),
  windup: (u) => ({ n: 1, k: 1 - 0.25 * smooth(u), lean: -6 * smooth(u), puff: -0.4 * smooth(u) }), lunge: (u) => ({ n: 1, k: 0.75 + 0.6 * win(u, 0.1, 1.2, 0.3), lean: 20 * win(u, 0.1, 0.95, 0.25), puff: win(u, 0.2, 1.05, 0.2) }),
  hurt: (u) => ({ n: 1, k: 1 - 0.35 * win(u, 0, 1.4, 0.2), lean: -14 * win(u, 0, 1.4, 0.2), puff: 0.5 * win(u, 0, 1.4, 0.2) }), recoil: (u) => ({ n: 1, k: 1 - 0.2 * win(u, 0, 1, 0.3), lean: -6 * win(u, 0, 1, 0.3) }),
  faint: (u) => { const d = smooth((u - 0.12) / 0.7); return { n: 2, k: 1 - 0.55 * d, puff: -0.9 * d }; }, celebrate: (u) => ({ n: 2, k: 1 + 0.4 * win(u, 0.2, 0.98, 0.15), puff: 1.2 * win(u, 0.22, 0.98, 0.16) - 0.4 * win(u, 0, 0.26, 0.12) }),
  enter: (u) => ({ n: 1, k: K(u, [[0, 0.5], [0.55, 1.3], [1, 1]]), puff: win(u, 0.05, 0.9, 0.2) }), exit: () => ({ n: 1 }),
};
// the cap is wide: where the brawler bows its head this one only dips, or the brim would hide its face from above
const lift = { faint: (u) => ({ head: { r: [-31 * smooth((u - 0.16) / 0.6), 0, 0] } }), enter: (u) => ({ head: { r: [-16 * (1 - smooth((u - 0.22) / 0.5)), 0, 0] } }), exit: (u) => ({ head: { r: [-14 * win(u, 0, 1.2, 0.38), 0, 0] } }), recoil: (u) => ({ head: { r: [-10 * win(u, 0, 1, 0.35), 0, 0] } }) };

const clips = {
  ...base,

  // fidget: it takes a long breath in through its nose, holds it, and blows both vents, the cap jumping
  idle_huff: {
    seconds: 2.8,
    pose: (t, u) => {
      const inh = win(u, 0.08, 0.48, 0.16); const blast = win(u, 0.46, 0.68, 0.05); const sag = win(u, 0.6, 0.96, 0.12);
      return {
        ...stance([0, 0.3 * inh - 0.3 * blast, -0.4 + 0.35 * inh - 0.9 * blast - 0.4 * sag]), body: { r: [-3 * inh + 4 * blast, 0, 0] }, chest: { r: [-5 * inh + 5 * blast, 0, 0], s: [1 + 0.05 * inh, 1 + 0.07 * inh, 1 + 0.02 * inh] }, head: { r: [-4 * inh + 1 * blast, 0, 0] },
        jaw: { r: [20 * blast + 5 * sag, 0, 0] }, ...eyes(0.75 * inh + 0.3 * blast), ...arms(u, [[0, 'guard'], [0.3, 'low'], [0.44, 'low'], [0.52, 'wide'], [0.68, 'wide'], [0.92, 'guard']]),
        ...merge(loose(u), { cap: { p: [0, 0, 0.8 * blast], r: [-3 * blast, 0, 0] }, cap2: { p: [0, 0, 1.1 * win(u, 0.49, 0.72, 0.06)] } }),
      };
    },
  },

  // fidget: two claws to the brim: it tips its cap to you with a grin
  idle_tip: {
    seconds: 2.6,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.2, 1], [0.66, 1], [0.88, 0]]); const tip = win(u, 0.28, 0.58, 0.09); const settle = osc(u, 5) * win(u, 0.6, 0.94, 0.1);
      return {
        ...stance([0.3 * up, 0, -0.4 - 0.3 * tip]), body: { r: [1 * tip, 0, 3 * up] }, chest: { r: [2 * tip, 0, 4 * up] }, head: { r: [2 * tip, -5 * tip, 6 * up] }, jaw: { r: [1 + 7 * tip, 0, 0] }, ...eyes(Math.max(0.55 * tip, blinks(u, [[0.8, 0.84]]))),
        ...arm('L', up, [[0, 'guard'], [1, 'brim']], [0, -0.1 * tip, 0.06 * tip]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.04 * up]), ...merge(loose(u), { cap: { r: [8 * tip + 2 * settle, -5 * tip, 0], p: [0, 0, 0.5 * tip] }, cap2: { r: [4 * tip + 3.5 * settle, -3 * tip, 0] } }),
      };
    },
  },
};

// the flame takes back every turn above it, so it keeps burning upwards
const over = Object.fromEntries(joints.map((j) => [j.name, j.parent]));
function upright(pose, n) {
  let M = null; for (let j = over[n]; j; j = over[j]) { const r = pose[j]?.r; if (r) M = M ? mm(matR(r), M) : matR(r); }
  if (M) { const q = (pose[n] ??= {}); q.r = euler(q.r ? mm(tr(M), matR(q.r)) : tr(M)); }
  return pose;
}

/** An eye squeezed almost to nothing gives way to its lash line on the bare lid. */
const lash = (pose) => { for (const s of SIDES) { const shut = (pose[`eye${s}`]?.s?.[2] ?? 1) < 0.35; if (shut) pose[`eye${s}`] = { s: HIDE }; pose[`shut${s}`] = { s: shut ? 1 : HIDE }; } return pose; };
/** The brawler's roar is written for a long muzzle; this broad mouth opens less. */
const gape = (pose) => { if (pose.jaw?.r) pose.jaw.r = [pose.jaw.r[0] * 0.8, 0, 0]; return pose; };

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => lash(gape(upright(merge(c.pose(t, u), burn(u, FIRE[n](u)), lift[n]?.(u)), 'flame'))) }])) });
