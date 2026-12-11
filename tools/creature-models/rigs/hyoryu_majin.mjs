// Hyoryu Majin's rig: Hyoryu's body (hyoryu.mjs) in its corrupted colours. The crimson icicles under the wings share
// the feathers' crimson and ride the wings; the red spines and chest crystals go with the body link they sit on; the
// open jaw, fangs and red mouth are inside the head blob's reach. Numbers are scad/hyoryu_majin.scad's.
import { hyoryuRig } from './hyoryu.mjs';

export default hyoryuRig({
  body: [0.3, 0.58, 0.74],
  wing: [[0.24, 0.4, 0.68], [0.56, 0.7, 0.9], [0.8, 0.14, 0.28], [0.95, 0.3, 0.42], [0.36, 0.12, 0.32]],
  mane: [[0.78, 0.76, 0.95], [0.62, 0.55, 0.86]],
  head: [[0.56, 0.4, 0.66], [0.5, 0.1, 0.28], [0.06, 0.05, 0.21], [0.82, 0.92, 1], [1, 0.18, 0.12],
    [0.55, 0.05, 0.12], [0.5, 0.06, 0.15], [0.9, 0.92, 0.98]],
});
