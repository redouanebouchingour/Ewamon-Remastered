// Hollowmane's rig: the demon with the dead man's grin. The model is a sculpt (sculpt/hollowmane.mjs) with its own skin weights. It stands
// on the same pivots as its Rage form, so the skeleton and most clips come from rigs/hollowmane_rage.mjs. What differs is the temper: the Rage
// heaves and gapes, this one stalks. Its breath is slow, its teeth stay clenched but for a howl, a blow or the end, and between two looks it is dead still.
// Where the Rage form burns, a few embers drift; its own fidget is the silent howl it always had.
import { HEAD, J } from '../sculpt/hollowmane.mjs';
import { GAPE } from '../sculpt/hollowmane_rage.mjs';
import rage from './hollowmane_rage.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { armPoser, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const OWN = { jaw: { at: J.jaw }, eyeL: { at: J.eye.L, rot: [HEAD.pitch, -26, 0] }, eyeR: { at: J.eye.R, rot: [HEAD.pitch, 26, 0] } };
const joints = rage.joints.filter((j) => !/^(spine|hand)/.test(j.name)).map((j) => ({ ...j, ...OWN[j.name] }));

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** Arm poses of its own: the scythe carries on from the forearm, so a pose is where a blade points. */
const { arm, arms } = armPoser(J, { spread: [[0.95, 0.2, -0.3], [0.75, -0.1, -0.35]], droop: [[0.75, -0.2, -0.6], [0.8, -0.55, -0.12]], brow: [[0.7, -0.75, 0.05], [-0.35, -0.55, 0.75]] });

/** How wide the form's clips may open the jaw here, and how much of the wind and fire is left. The jaw is modelled shut. */
const LOUD = { lunge: 0.75, hurt: 0.8, faint: 0.7, celebrate: 1, enter: 0.5 };
function calm(n, u, pose) {
  const out = {}; for (const [j, q] of Object.entries(pose)) if (!/^(spine|hand)/.test(j)) out[j] = q;
  const open = Math.max(0, (out.jaw?.r[0] ?? 0) + GAPE) / GAPE;   // 0 shut, 1 as the Rage form hangs
  out.jaw = { r: [22 * (LOUD[n] ?? 0) * Math.max(0, open - 0.3), 0, 0] };
  for (const s of SIDES) { const e = out[`eye${s}`]; if (Array.isArray(e?.s) && e.s[2] < 0.35) out[`eye${s}`] = { s: HIDE }; }   // a skull has no lids: the light in its sockets goes out
  // embers: they rise a little, shrink and turn, each foot and blade on its own beat
  ['footL', 'footR', 'bladeL', 'bladeR'].forEach((k, i) => { const s = out[`fire_${k}`]?.s?.[2] ?? 1; const c = 2; out[`fire_${k}`] = { p: [0.25 * osc(u, 1, i * 0.27), 0, 0.5 * osc(u, c, i * 0.31)], r: [0, 5 * osc(u, 1, i * 0.4), 0], s: Math.max(1e-3, Math.min(1.25, s) * (0.92 + 0.12 * osc(u, c, 0.2 + i * 0.17))) }; });
  return out;
}

const clips = {
  // all but the film of the Rage form's signature move
  ...Object.fromEntries(Object.entries(rage.clips).filter(([n]) => n !== 'signature')),

  // it stands dead still but for a slow breath; the grin turns, stops, tilts a little
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 1); const look = K(u, [[0, 0], [0.16, 0], [0.23, 15], [0.46, 15], [0.54, -12], [0.78, -12], [0.88, 0]]); const tilt = win(u, 0.3, 0.44, 0.04) * 7 - win(u, 0.62, 0.76, 0.04) * 6;
      return {
        ...rage.clips.idle.pose(t, u), ...stance([0.5 * osc(u, 1, 0.1), 0, -0.6 - 0.35 * osc(u, 1, 0.25)], [0, 0.5 * osc(u, 1, 0.1), 0]), body: { r: [0.9 * br, 0, 1.0 * osc(u, 1, 0.2)] }, chest: { r: [-2.0 * osc(u, 1, 0.06), 0, 0.1 * look], s: [1 + 0.014 * br, 1 + 0.022 * br, 1] },
        head: { r: [1.4 * osc(u, 1, 0.35), tilt, look] }, eyeL: { s: 1 }, eyeR: { s: 1 },
        ...arm('L', 0, [[0, 'guard']], [0.05 * osc(u, 1, 0.2), 0, 0.05 * osc(u, 1, 0.3)]), ...arm('R', 0, [[0, 'guard']], [-0.05 * osc(u, 1, 0.45), 0, 0.05 * osc(u, 1, 0.5)]),
      };
    },
  },

  // fidget: a silent howl: the skull goes back, the jaw drops, the blades fall open, the whole mane lifts
  idle_howl: {
    seconds: 3,
    pose: (t, u) => {
      const pre = win(u, 0.02, 0.26, 0.11); const on = K(u, [[0.2, 0], [0.34, 1], [0.72, 1], [0.94, 0]]); const q = Math.sin(TAU * 21 * u) * win(u, 0.34, 0.72, 0.05); const base = rage.clips.idle.pose((t * 4) / 3, u);
      const wind = Object.fromEntries(Object.entries(base).filter(([j]) => /^(crest|mane|fire)/.test(j)));
      return merge({ ...wind, ...stance([0.08 * q, 0.6 * pre - 0.2 * on, -0.6 - 1.5 * pre - 0.3 * on]), body: { r: [5 * pre - 6 * on, 0, 0.4 * q] }, chest: { r: [8 * pre - 11 * on, 0, 0.6 * q], s: [1 + 0.04 * on, 1 + 0.04 * on, 1] }, head: { r: [8 * pre - 9 * on, 0, 1.0 * q] }, ...arms(u, [[0, 'guard'], [0.18, 'droop'], [0.36, 'spread'], [0.72, 'spread'], [0.96, 'guard']], [0, 0, 0.015 * q]) },
        { crest: { r: [-12 * on, 0, 0] }, maneL: { r: [0, -7 * on, 0] }, maneR: { r: [0, 7 * on, 0] }, mane1: { r: [-7 * on, 0, 0] }, mane2: { r: [-6 * on + q, 0, 0] }, mane3: { r: [-8 * on + 2 * q, 0, 0] } });
    },
  },
};
delete clips.idle_fury;

/** What the shared clips need on this body: its skull is upright, so it bows less; its blades reach the ground before its hands would. */
const over = {
  faint: (u) => { const d = smooth((u - 0.16) / 0.6); return { head: { r: [-10 * d, 0, 0] } }; }, enter: (u) => { const c = 1 - smooth((u - 0.22) / 0.5); return { head: { r: [-12 * c, 0, 0] } }; },
};
const instead = {
  faint: (u) => arms(u, [[0, 'guard'], [0.16, 'spread'], [0.74, 'droop']]), enter: (u) => arms(u, [[0, 'droop'], [0.3, 'droop'], [0.62, 'spread'], [1, 'guard']]),
};
/** The howl opens the jaw itself. */
const howl = (u) => ({ jaw: { r: [24 * K(u, [[0.22, 0], [0.35, 1], [0.7, 1], [0.9, 0]]), 0, 0] } });

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => ({ ...calm(n, u, merge(c.pose(t, u), over[n]?.(u))), ...instead[n]?.(u), ...(n === 'idle_howl' ? howl(u) : {}) }) }])) });
