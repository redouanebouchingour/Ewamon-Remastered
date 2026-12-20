// The free-flight loop of a winged flier (Ewa Utopia's free flight, 2026-12-20; render plays `fly` while a ridden
// follower is in the air). Written against the standard joint names, filtered to the creature's own like rigDef():
//   wingL / wingR (and wing2L / wing2R tips): a beat per `seconds / beats`, a hard downstroke (40 %) and a softer
//     upstroke, the tips lagging behind; ry < 0 lifts a wing sticking out along +X (the right one mirrors)
//   body: pitched forward into the flight (rx > 0 tips the top forward), lifted a little on each downstroke
//   head: pitched back against the body so it looks ahead
//   legs (legL / legR, or legFL / legFR / legBL / legBR): tucked back
//   tail1…: streaming behind, a small lagging wave
// Options: up / down (degrees of the beat above and below the rest), beats per loop, seconds, pitch (degrees), lift
// (scad units on the downstroke), tuck (degrees), tail (names), wingRest (a rotation added to both wings: a dragon that
// holds its wings folded opens them first).
import { both, merge, osc, smooth } from './anim.mjs';

/** The wing beat at loop phase u (0..1): -1 fully down .. 1 fully up; down hard in the first 40 %, up softly after. */
export function beat(u, beats, lag = 0) {
  const ph = (((u * beats - lag) % 1) + 1) % 1;
  return ph < 0.4 ? 1 - 2 * smooth(ph / 0.4) : -1 + 2 * smooth((ph - 0.4) / 0.6);
}

/** A `fly` clip for `def` (a rigDef() result); returns the def with the clip added. */
export function withFly(def, o = {}) {
  const {
    up = 40, down = 30, beats = 2, seconds = 1.2, pitch = 16, lift = 0.8, tuck = 35, tail = ['tail1', 'tail2', 'tail3', 'tail4'],
    wingRest = [0, 0, 0], tipLag = 0.08,
  } = o;
  const names = new Set(def.joints.map((j) => j.name));
  const keep = (pose) => Object.fromEntries(Object.entries(pose).filter(([j]) => names.has(j)));
  const angle = (w) => (w > 0 ? -up * w : -down * w);   // w = 1 up (ry < 0), w = -1 down
  const pose = (t, u) => {
    const w = beat(u, beats);
    const w2 = beat(u, beats, tipLag);
    const a = angle(w);
    const a2 = angle(w2) * 0.5;
    const rise = lift * (1 - smooth((w + 1) / 2));      // up on the downstroke
    const sway = osc(u, beats);
    return keep(merge(
      both('wing', { r: [wingRest[0], wingRest[1] + a, wingRest[2]] }),
      both('wing2', { r: [0, a2, 0] }),
      {
        body: { r: [pitch, 0, 0], p: [0, 0, rise] },
        head: { r: [-pitch * 0.7 - 2 * sway, 0, 0] },
        legL: { r: [tuck, 0, 0] }, legR: { r: [tuck, 0, 0] },
        legBL: { r: [tuck, 0, 0] }, legBR: { r: [tuck, 0, 0] },
        legFL: { r: [-tuck * 0.6, 0, 0] }, legFR: { r: [-tuck * 0.6, 0, 0] },
      },
      Object.fromEntries(tail.map((n, i) => [n, { r: [-4 + 3 * osc(u, beats, -0.12 * (i + 1)), 0, 2 * osc(u, 1, -0.1 * i)] }])),
    ));
  };
  return { ...def, clips: { ...def.clips, fly: { seconds, pose } } };
}
