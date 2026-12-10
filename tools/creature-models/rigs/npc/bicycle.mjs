// The player's bicycle rig (rig.mjs --npc): the frame is the root; each wheel spins about its hub and the crank about
// the bottom bracket, its two pedals counter-turning so they stay level. Coordinates and colours are
// scad/npc/bicycle.scad's: 1 unit = 1 cm, origin = the ground under the bottom bracket, the bike faces -Y, +X its left.
//
// The game turns these joints itself (render stage/actors.ts `BIKE`: the wheels by the distance ridden, the crank by
// the pedalling cadence, the rider's feet on the pedals by IK), so the clips are for the sandbox and inspection only:
// `idle` holds the rest pose, `ride` is one crank turn (1 s) with the wheels turning twice. A positive rotation about
// X rolls forward (the top of a wheel moves towards -Y).

const HUB_Z = 26;
const REAR_Y = 36;
const FRONT_Y = -47;
const BB_Z = 29;
const CRANK = 7.5;
const PEDAL_X = 11;

const joints = [
  { name: 'frame', at: [0, 0, 0] },
  { name: 'wheel_rear', parent: 'frame', at: [0, REAR_Y, HUB_Z] },
  { name: 'wheel_front', parent: 'frame', at: [0, FRONT_Y, HUB_Z] },
  { name: 'crank', parent: 'frame', at: [0, 0, BB_Z] },
  // at rest the left (+X) pedal is down, the right one up
  { name: 'pedal_l', parent: 'crank', at: [PEDAL_X, 0, BB_Z - CRANK] },
  { name: 'pedal_r', parent: 'crank', at: [-PEDAL_X, 0, BB_Z + CRANK] },
];

const near = (rgb, c) => Math.abs(rgb[0] - c[0]) < 0.025 && Math.abs(rgb[1] - c[1]) < 0.025 && Math.abs(rgb[2] - c[2]) < 0.025;
const WHEEL = [[0.1, 0.1, 0.11], [0.88, 0.89, 0.92], [0.66, 0.68, 0.72], [0.42, 0.43, 0.47]];
const CRANK_C = [0.3, 0.3, 0.33];
const PEDAL = [[0.15, 0.15, 0.17], [1, 0.55, 0.12]];

function assign([x, y, z], rgb) {
  if (WHEEL.some((c) => near(rgb, c))) return y < (REAR_Y + FRONT_Y) / 2 ? 'wheel_front' : 'wheel_rear';
  if (near(rgb, CRANK_C)) return 'crank';
  // the pedals (and their reflectors; the other reflector sits under the saddle, far from the crank)
  if (PEDAL.some((c) => near(rgb, c)) && Math.abs(y) < 4 && Math.abs(z - BB_Z) < CRANK + 3) return x > 0 ? 'pedal_l' : 'pedal_r';
  return 'frame';
}

export default {
  joints,
  assign,
  // rigid parts: the skin never blends across a seam (a wheel against its fork, a pedal against its arm)
  seams: false,
  clips: {
    idle: { seconds: 1, pose: () => ({}) },
    ride: {
      seconds: 1,
      pose: (t, u) => ({
        crank: { r: [360 * u, 0, 0] },
        pedal_l: { r: [-360 * u, 0, 0] },
        pedal_r: { r: [-360 * u, 0, 0] },
        wheel_rear: { r: [720 * u, 0, 0] },
        wheel_front: { r: [720 * u, 0, 0] },
      }),
    },
  },
};
