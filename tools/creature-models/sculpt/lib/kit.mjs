// The sculptor's kit: every helper that grew inside a creature's own file, at one address. Import from here, never from
// another creature: the code can then move into this folder without touching you. SCULPTING.md says what each is for.
export { chainW, clump, lock, pastBend, scaleW, wrap } from './parts.mjs';
// weights by nearest bone, soft flame-like fur
export { SIDES, along, flameClump, flameLock, sideOf, skinBy } from '../sunjaw.mjs';
// points and lines that lie on a field's skin
export { snap } from '../raidori_tenjin.mjs';
export { crackLine } from '../raikoni_majin.mjs';
export { cracks, facet, fire, hit, mark, vein } from '../kelvyre.mjs';
// raw meshes, crystals, blades
export { blade, even, pushMesh, shard } from '../hyoryu.mjs';
// sheets (capes, wings, membranes), stars, ropes, skies
export { disc, kit, onto, rope, sky, skyRamps } from '../lumyth.mjs';
// fur strands, streams of water / cloud / fire, decals, armour, gems, rocks, open mouths
export { arc, curl, decal, gem, lockOf, mesh, mouthOf, panel, plate, rim, rock, settleOn, shell, spiral, strand, stream, throat, wisp } from '../ravatar.mjs';
export { blaze, tongue } from '../ravatar_fire.mjs';
// cloth, feathers, leaves, bark, chains, cracked stone
export { drape } from '../lawlander_tenjin.mjs';
export { feather } from '../solpyre_tenjin.mjs';
export { bark, leaf } from '../thornback_tenjin.mjs';
export { chain } from '../necrion.mjs';
export { cell, crack } from '../acier_majin.mjs';
