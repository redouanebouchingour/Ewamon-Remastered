// Zenryu Majin's rig: Zenryu's body (rigs/zenryu.mjs) with both fists clenched low, a towering golden mane (the long
// locks down the back sway as mane1), a gold tail plume and six cyan sparks that flicker instead of the wind rings.
// Numbers are scad/zenryu_majin.scad's (majinGeometry() in zenryu.mjs).
import { rigDef } from './lib/anim.mjs';
import { clipsFor, zen } from './zenryu.mjs';

const Z = zen({ majin: true });
export default rigDef({ joints: Z.joints, assign: Z.assign, extras: Z.face.extras, clips: clipsFor({ face: Z.face, majin: true, G: Z.G }) });
