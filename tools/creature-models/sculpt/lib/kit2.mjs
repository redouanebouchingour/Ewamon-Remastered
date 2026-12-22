// The sculptor's second kit: helpers that grew in wave 2. It stands apart from kit.mjs because these files import kit.mjs
// themselves; one address for both would be a circle. The files named here must never import kit2.mjs. SCULPTING.md says
// what each is for.
// dragons: eyes with real lids, a jaw for a long narrow muzzle, teeth, signs on the skin, antlers
export { antler, claw, dragonEyes, eyeFrames, fangs, gums, jawOf, lidOf, runes } from '../budwing.mjs';
// a bat's wing, scales laid on a skin, a second skin with a clean edge
export { batwing, coat, over } from '../scalewisp.mjs';
export { clawArm, sail } from '../rexaloft.mjs';
export { flower } from '../bloomdrake.mjs';
// furry beasts: a mouth in one skin, eyes of stacked discs, combed coats, collars, fans of tails, wool, hooves, claws
export { collar, combed, foxEar, glassEye, nape, openMouth, pelt, shag } from '../shiveruff.mjs';
export { fanTail } from '../blizzhowl.mjs';
export { cloven, wool } from '../mufflo.mjs';
export { brush, claws, maneRow } from '../veilpup.mjs';
