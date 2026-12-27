/**
 * The Original Master Relics: five held items that open ravatar's relic forms (`SpeciesDef.battleForms[].heldItem`,
 * core `checkBattleForm`). No hooks of their own and never sold. The four elemental relics wait in the postgame shrines
 * (data/shrines.ts); the Vial of Spirit Water is the reward of quest q14, once all four are found.
 */
import type { ItemDef } from '@ewa/core';

export const SPIRIT_KOI_SCALE = 'spirit_koi_scale';
export const BADGERMOLE_GEM = 'badgermole_gem';
export const SUN_DRAGON_EMBER = 'sun_dragon_ember';
export const SKY_BISON_WHISTLE = 'sky_bison_whistle';
export const SPIRIT_WATER_VIAL = 'spirit_water_vial';

const relic = (id: string, name: string, description: string): ItemDef => ({
  id,
  name,
  description,
  slot: 'held',
  fieldVerb: null,
  hooks: [],
  price: null,
});

export const RELICS: readonly ItemDef[] = [
  relic(SPIRIT_KOI_SCALE, 'Spirit Koi Scale', "Changes Ravatar into its Water Form when it enters battle. Let Ravatar hold it. It's a shiny scale from a koi in the far north."),
  relic(BADGERMOLE_GEM, 'Badgermole Gem', 'Changes Ravatar into its Earth Form (Ground and Rock) when it enters battle. Let Ravatar hold it. The crystal hums softly.'),
  relic(SUN_DRAGON_EMBER, 'Sun Dragon Ember', 'Changes Ravatar into its Fire Form when it enters battle. Let Ravatar hold it. This ember never goes out.'),
  relic(SKY_BISON_WHISTLE, 'Sky Bison Whistle', 'Changes Ravatar into its Air Form (Flying) when it enters battle. Let Ravatar hold it. The wind makes this wooden whistle sing.'),
  relic(SPIRIT_WATER_VIAL, 'Vial of Spirit Water', 'Wakes the Avatar State (Normal and Psychic) when Ravatar has less than 30% of its HP left. Let Ravatar hold it.'),
];
