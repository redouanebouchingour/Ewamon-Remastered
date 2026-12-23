// Who wears what: every look of the game (@ewa/content LOOKS, plus the `look:palette` variants of BODIES) and the sculpted person it
// draws. The look ids are the content's old names; they stay, because saves and rivals hold them.
import { VERSIONS } from './_versions.mjs';

export const LOOK_OF = {
  casual_male: 'witness',
  casual_female: 'wayfinder',
  casual2_male: 'drifter', 'casual2_male:dusk': 'drifter_dusk',
  casual2_female: 'stormrunner', 'casual2_female:dusk': 'stormrunner_dusk',
  casual3_male: 'apprentice',
  suit_male: 'provisioner',
  doctor_female_young: 'healer',
  soldier_male: 'gatekeeper',
  cowboy_male: 'forager', 'cowboy_male:tide': 'forager_tide',
  cowboy_female: 'stonewright', 'cowboy_female:tide': 'stonewright_tide',
  viking_male: 'foreman',
  blue_soldier_male: 'lineman',
  kimono_male: 'pilgrim',
  ninja_male: 'nightwarden',
  knight_male: 'bastion', 'knight_male:forge': 'bastion_forge',
  knight_golden_male: 'champion',
  old_classy_female: 'professor',
  old_classy_male: 'archivist',
  pirate_male: 'tidewarden',
  emberwright: 'emberwright',
  starcounter: 'starcounter',
};
/** How much bigger or smaller than their sculpt somebody stands (the sculpts share one scale; the children's own is their sculpt's `SCALE`). */
export const SCALE_OF = { foreman: 1.09, tidewarden: 1.08, bastion: 1.04, champion: 1.05, stonewright: 0.97, archivist: 0.96 };
// every version of a person is a look of its own: `cowboy_male:v2` wears `forager-v2` (sculpt/trainers/_versions.mjs)
for (const [look, id] of Object.entries(LOOK_OF)) if (!look.includes(':')) (VERSIONS[id] ?? []).forEach((_, i) => { LOOK_OF[`${look}:v${i + 1}`] = `${id}-v${i + 1}`; });
export const CAST = [...new Set(Object.values(LOOK_OF))].sort();
