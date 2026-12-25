// Periwick's rig: a baby sea snail on duty. The model is a sculpt (sculpt/periwick.mjs) with its own skin weights; the clips are the line's (`snail`), at their
// liveliest. One of its eyes always rests on its own lamp. Its fidgets: standing extra straight and looking out to sea on both sides, and the one everybody will
// remember: the lamp goes out, it looks up, it cannot believe it, it shakes its house, and there it is again.
import { E, J } from '../sculpt/periwick.mjs';
import { snail } from './lib/snail.mjs';

export default snail({
  J, E, w: 0, idle: 4, walk: 0.8, home: [[0, 0, 0], [46, 0, -15]], hideBy: [0.3, 3.2, -1.6], hideS: 0.56,
  more: ({ K, eyes, flame, gaze, merge, mouth, neck, osc, shake, shell, sole, stalks, win }) => ({
    // on duty: a deep breath, up on its toes, a long look to the left, a long look to the right, one up at the lamp: all in order
    idle_duty: { seconds: 4, pose: (t, u) => {
      const h = K(u, [[0, 0], [0.12, 1], [0.86, 1], [1, 0]]); const a = K(u, [[0.12, 0], [0.24, 1], [0.42, 1], [0.54, -1], [0.7, -1], [0.8, 0]]); const up = win(u, 0.78, 0.96, 0.05);
      return merge(neck({ up: 0.13 * h + 0.012 * osc(u, 4), fwd: -5 * h, turn: 26 * a }), stalks({ back: -4 * h + 16 * up, out: -4 * h, turn: 10 * a }), gaze(h - up, [-46 * up, 12 * a], [0, 12 * a]), shell([1.5 * h, 0, 3 * a], [0, -3 * a]), sole(u, 0.08, 2, 3), flame(u, 1 + 0.2 * h, 9), eyes('open', Math.max(win(u, 0.475, 0.51, 0.015), win(u, 0.965, 0.995, 0.015))), mouth(0));
    } },
    // the lamp goes out
    idle_out: { seconds: 4.4, pose: (t, u) => {
      const f = K(u, [[0, 1], [0.08, 0.55], [0.12, 0.8], [0.17, 0], [0.665, 0], [0.7, 2.0], [0.8, 1], [1, 1]]);
      const see = K(u, [[0.2, 0], [0.3, 1], [0.5, 1], [0.56, 0.2], [0.66, 0.2], [0.7, 1], [0.8, 0.6], [0.92, 0]]); const wide = 1 + 0.13 * win(u, 0.24, 0.5, 0.04); const sh = win(u, 0.5, 0.67, 0.03); const q = osc(u * 4.4, 5.5) * sh; const joy = win(u, 0.71, 0.93, 0.04); const hop = Math.abs(osc((u - 0.71) / 0.22, 1)) * joy;
      return merge(neck({ up: 0.09 * see - 0.1 * sh + 0.1 * hop, fwd: -13 * see + 9 * sh, turn: 9 * q, side: 4 * q }), stalks({ back: 13 * see - 10 * sh, out: 5 * see * (1 - joy) + 12 * joy, L: [0, 5 * q], R: [0, 5 * q] }), gaze(0, [-50 * see * (1 - joy), 4 * see], [6 * see, 0]), shell([3 * sh, 13 * q, 8 * q], [6 * q, -16 * q], [0, 0, 1.0 * hop]), { root: { p: [0, 0, 1.3 * hop] } }, sole(u, 0, 1, 3 + 9 * joy), flame(u, f, 9), eyes(sh > 0.5 ? 'shut' : joy > 0.5 ? 'happy' : 'open', win(u, 0.36, 0.395, 0.015), wide), mouth(Math.max(0.45 * win(u, 0.3, 0.5, 0.03), 0.9 * joy)));
    } },
  }),
});
