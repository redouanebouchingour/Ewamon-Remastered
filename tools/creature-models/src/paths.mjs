import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PKG = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = resolve(PKG, '../..');
/**
 * `--npc` switches every script to the NPC set (people and their props, e.g. the Mire Route foosball club): sources in
 * `scad/npc/` and `rigs/npc/`, GLBs in `public/npc-models/` (its own index.json). Same conventions as the creatures.
 */
export const NPC_SET = process.argv.includes('--npc');
/**
 * `--trainers` switches to the sculpted trainers: sources in `sculpt/trainers/` and `rigs/trainers/`, GLBs in `glb/trainers/` with their own
 * index.json; `people.mjs` packs them from there into the client's `public/people/`.
 */
export const TRAINER_SET = process.argv.includes('--trainers');
export const SCAD_DIR = join(PKG, NPC_SET ? 'scad/npc' : 'scad');
/** Rigs: `rigs/<id>.mjs` (joints, part assignment, animation clips; rig.mjs). */
export const RIG_DIR = join(PKG, NPC_SET ? 'rigs/npc' : TRAINER_SET ? 'rigs/trainers' : 'rigs');
export const REF_DIR = join(PKG, '.cache/ref');
export const WORK_DIR = join(PKG, '.cache/work');
export const PREVIEW_DIR = join(ROOT, 'previews');
/** Where the client serves the creature GLBs from (`/creature-models/<id>.glb`; the NPC set `/npc-models/<id>.glb`). */
export const OUT_DIR = TRAINER_SET ? join(PKG, 'glb/trainers') : join(ROOT, NPC_SET ? 'packages/client/public/npc-models' : 'packages/client/public/creature-models');
/**
 * The static GLBs of rigged creatures: the rig's input, kept out of the client's public folder (the game only loads
 * the `<id>.rig.glb`, and the public folder has a byte ceiling).
 */
export const STATIC_DIR = join(PKG, NPC_SET ? 'glb/npc' : TRAINER_SET ? '.cache/trainers' : 'glb');

/** The source a build id stands for: a trainer's version `forager-v2` is the sculpt and the rig of `forager` in other colours (sculpt/trainers/_versions.mjs). */
export const sourceOf = (id) => (TRAINER_SET ? id.replace(/-v\d+$/, '') : id);

/** The static GLB of a creature: in STATIC_DIR once it is rigged, in OUT_DIR before. */
export function staticGlb(id) {
  const kept = join(STATIC_DIR, `${id}.glb`);
  return existsSync(kept) ? kept : join(OUT_DIR, `${id}.glb`);
}

export function readManifest() {
  return JSON.parse(readFileSync(join(ROOT, 'packages/client/public/creatures/creatures.manifest.json'), 'utf8'));
}
