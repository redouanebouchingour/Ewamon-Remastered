// Castlemaw (Rage)'s rig: Castlemaw's, with the roaring jaw dropped lower and bigger burning eyes
// (scad/castlemaw_rage.scad), a constant tremble of fury in the idle and a seething fidget in place of the snarl.
import { K, TAU, both, rigDef, win } from './lib/anim.mjs';
import { any, ell, fromSheet, inFrame, limb, spike } from './lib/biped.mjs';
import { eyeKit } from './lib/face.mjs';
import { HEADF, assignWith, bodyJoints, clipsFor, jawAt, jawU } from './castlemaw.mjs';

// the burning eyes are bigger than the base's, the far one nearly as big as the near (scad/castlemaw_rage.scad)
const face = eyeKit({
  eyes: [{ side: 'L', at: [2.8, -3.95, 1.55], size: 0.95, yaw: 36, frame: HEADF }, { side: 'R', at: [-2.75, -4.25, 1.2], size: 0.88, yaw: 4, frame: HEADF }],
  skin: [0.17, 0.18, 0.19],
});
const joints = [...bodyJoints, ...face.joints];

// the shag on the back, its streaks and embers, the lighter locks: only the cloak has these colours (the front drape is
// near the fur's own colour, so it goes by shape)
const CLOAK = [[0.47, 0.24, 0.22], [0.63, 0.23, 0.18], [0.94, 0.55, 0.32], [0.29, 0.28, 0.28]];
const fs = (pts) => pts.map(([sx, z, y]) => fromSheet(sx, z, y));
const wisp = (pts) => any(...pts.slice(1).map((p, i) => limb(pts[i], p, 0.6)));
const WISPS = any(wisp(fs([[-9.3, 33, -13], [-10.3, 34, -12.5], [-10.6, 35.3, -12], [-10.4, 36.3, -11.5], [-10.8, 37.2, -11]])),
  wisp(fs([[-3.5, 33.2, -13], [-2.2, 34.2, -12.5], [-0.6, 35.2, -12], [0.6, 36.0, -11], [1.6, 37.2, -10]])));
// the roar's long upper fangs (head) and the red tongue on the dropped jaw, in the head's frame
const FANGS = any(...[-72, -54, -36, -18, 0, 18, 36, 54, 72].map((a) => { const q = jawU(a, 3.2, -2.3, 4.7); return spike([q[0], q[1], -1.75], [0, 0, -2.0], 0.44); }));
const TONGUE = ell([2.3, 2.8, 0.9], [0, -4.0, -5.3]);
const licks = (pts) => any(...fs(pts).map((p) => ell([1.4, 1.4, 2.2], p)));
const assign = assignWith({
  jaw: any(jawAt(2.4), TONGUE),
  cloak: CLOAK,
  extra: [['head', WISPS], ['head', inFrame(HEADF, FANGS)], ['foreR', licks([[-19.2, 14.8, -8], [-18.2, 17.6, -8], [-17.8, 13.5, -10]])], ['foreL', licks([[17.6, 11.5, -6], [16.4, 9.4, -7]])]],
});

const tremble = (u, n, amp = 1) => ({ body: { r: [0, 0, 0.6 * amp * Math.sin(TAU * n * u)] }, head: { r: [0, 0.8 * amp * Math.sin(TAU * n * u + 1), 0] } });

const { idle_snarl: _snarl, ...clips } = clipsFor({
  face,
  extra: {
    idle: (t, u) => tremble(u, 24),
    idle_look: (t, u) => tremble(u, 14),
  },
  fidgets: {
    // fidget: it seethes. Shoulders hunch, the cannons shake, the jaw grinds wide and the head jerks side to side
    idle_seethe: {
      seconds: 2.4,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.15, 1], [0.8, 1], [0.95, 0]]);
        const sh = Math.sin(TAU * 16 * u) * on;
        const jerk = K(u, [[0, 0], [0.3, 0], [0.38, 1], [0.5, -1], [0.62, 0.6], [0.75, 0]]);
        return {
          body: { p: [0, 0, 0.4 * on], r: [6 * on, 0, 1.2 * sh] },
          head: { r: [-8 * on, 1.5 * sh, 16 * jerk] },
          jaw: { r: [16 * on + 4 * Math.abs(sh), 0, 0] },
          ...both('arm', { p: [0, 0, 0.8 * on], r: [-10 * on, -8 * on + 2 * sh, 0] }),
          ...both('fore', { r: [-12 * on, 0, 0] }),
          ...face.pose('open', 0.5 * on),
        };
      },
    },
  },
});

export default rigDef({ joints, assign, extras: face.extras, clips });
