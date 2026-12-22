// Noxmyth Majin: the raging form. Noxmyth's body and pose (sculpt/noxmyth.mjs `make`), blacker, and breaking: glowing cracks run over
// her cheeks and brow, the chest plate, the pauldrons, the belly and the back of the hood, burning veins through the wings; her
// eyes are red coals, her claws longer and red hot, the crown taller with crimson gems; every eclipse is cut by a burning slash and the
// dying sun in the coil has split open.
import { NOXMYTH, make } from './noxmyth.mjs';

const MAJIN = {
  ...NOXMYTH,
  ramps: {
    ...NOXMYTH.ramps,
    face: [[0, '#070918'], [0.3, '#18203a'], [0.6, '#2f3d5c'], [0.82, '#4a5c7e'], [1, '#6e84a8']],
    hand: [[0, '#0c0c24'], [0.3, '#22244a'], [0.6, '#3a3f70'], [0.82, '#585e94'], [1, '#868cbc']],
    steel: [[0, '#040409'], [0.25, '#14151f'], [0.5, '#2e3040'], [0.72, '#5c5e70'], [0.88, '#9a9cae'], [1, '#e2e2ea']],
    eye: [[0, '#5c0408'], [0.3, '#c01014'], [0.55, '#ff3420'], [0.78, '#ff8858'], [1, '#fff0d0']],
    gold: [[0, '#5a1008'], [0.3, '#b02c14'], [0.6, '#f45c28'], [0.85, '#ff9858'], [1, '#ffe0b0']],
    ember: [[0, '#38040a'], [0.3, '#98101a'], [0.6, '#ec2c20'], [0.85, '#ff6844'], [1, '#ffc09c']],
    star: [[0, '#e02838'], [1, '#ff9c98']],
  },
  sky: [
    [0, [[0, '#010106'], [0.3, '#070714'], [0.6, '#101026'], [0.85, '#1e1e3a'], [1, '#34345a']]],
    [1 / 3, [[0, '#040612'], [0.3, '#0e162c'], [0.6, '#1c2a48'], [0.85, '#304464'], [1, '#4e688c']]],
    [2 / 3, [[0, '#0a0206'], [0.3, '#30060e'], [0.6, '#680e14'], [0.85, '#9e1a1c'], [1, '#d43a2e']]],
    [1, [[0, '#1e0204'], [0.3, '#680a0c'], [0.6, '#b81a18'], [0.85, '#f04028'], [1, '#ff9460']]],
  ],
  hair: [[0, 0, 0.55], [0.14, 0.02, 0.7], [0.28, 0.33, 0.6], [0.42, 0.1, 0.6], [0.52, 0.74, 0.6], [0.58, 0.98, 0.7], [0.66, 0.6, 0.5], [0.8, 0, 0.46]],
  glare: 28,
  claw: { m: 'ember', s: 0.62 },
  crownTall: 1.14,
  cracks: true, slash: true,
  capeTris: 2700, ropeSeg: 38,
};

export function build() { return make(MAJIN); }
