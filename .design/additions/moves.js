// Moves added after the legacy migration, in the legacy `MOVES` row shape (power, type, pp, effect, accuracy). An addition
// may also set `effectChance`, `contact`, `typeFromForm`, `effectOnlyBaseForm`, `hits`, `pierceDef` and `description` (core MoveDef).
//
// `.design/legacy/ewamon.js` stays a verbatim copy of the old game (core's fuzz reads only it). The content generator
// (`packages/content/scripts/migrate-legacy.ts`) merges these rows into the legacy moves; `moves.ts` is sorted by id,
// so order here does not matter.
//
// Dependency-free CommonJS, evaluated the same way as ewamon.js.

const EWAMON_MOVE_ADDITIONS = {
  // hollowmane's Rage Form signature move (SpeciesDef.battleForm.signatureMove): in Rage Form, Night Slash becomes this.
  // Learned by no species; the replaced slot pays the PP.
  "Hollow Crescent": { power: 110, type: "Ghost", pp: 5, effect: "crit", accuracy: 95 },
  // castlemaw's Rage Form signature move: in Rage Form, Flash Cannon becomes this. Learned by no species.
  "Vendetta Volley": { power: 110, type: "Steel", pp: 5, effect: "burn", accuracy: 90 },
  // hyoryu's signature move (pinned as its newest learnable move): ice petals open across the sky around the foe and
  // close into a crimson lotus of ice. Dragon, so it keeps its STAB in the Dragon/Dark Majin form. Learned by hyoryu only.
  "Crimson Lotus Prison": { power: 120, type: "Dragon", pp: 5, effect: "freeze", accuracy: 90 },
  // ravatar's signature move (pinned as its newest learnable move): the energy of every past life, drawn in at once.
  // Its type follows the relic form it holds (`typeFromForm`); in its base form (no relic) it has a 20% chance to raise
  // Attack, Defense and Speed (`effectOnlyBaseForm`). Non-contact, so it counts as a "special" move. Learned by ravatar only.
  "Cosmic Convergence": {
    power: 100, type: "Normal", pp: 5, effect: "raise_all", accuracy: 100,
    effectChance: 20, contact: false, typeFromForm: true, effectOnlyBaseForm: true,
    description: "All four elements, brought round to one point. Takes the type of Ravatar's form, and is Normal without one; then it has a 20% chance to raise the user's Attack, Defense and Speed one stage each.",
  },
  // The first low-power Cosmic attack (2026-10-26): Twinklit and Meteorb start with it, so a Cosmic line has STAB
  // before Starfall (90). Plain damage, no effect.
  "Comet Tap": { power: 40, type: "Cosmic", pp: 30, effect: null, accuracy: 100, contact: false },
  // astaroth's signature move (pinned as its newest learnable move): the demon lord dissolves into smoke, a five-leaf
  // clover sigil flares under the foe and it drops onto it with both blades. Learned by astaroth only.
  "Demon Lord's Descent": { power: 120, type: "Dark", pp: 5, effect: "flinch", accuracy: 90 },
  // kelvyre's signature move (pinned as its newest learnable move): the seam down its body splits open and it fires a
  // beam of absolute cold wrapped in white flame. Ice, but the shock of both can burn. Learned by kelvyre only.
  "Thermal Shock": { power: 120, type: "Ice", pp: 5, effect: "burn", accuracy: 90, contact: false },
  // The legendary trio's signature moves (2026-12-10), each pinned as its owner's newest learnable move and learned by
  // that owner only (client battle/signatures.ts).
  // titanox: the broken shackles on its wrists come down on the foe. Ignores the target's raised Defense (`pierceDef`)
  // and always lowers it.
  "Chainbreaker": { power: 140, type: "Fighting", pp: 5, effect: "lower_def", accuracy: 100, effectChance: 100, pierceDef: true },
  // vespera: four halos open around the foe and a hand strikes through each in turn. Four hits of 35 (`hits`), each with
  // its own critical-hit roll; never misses.
  "Fourfold Halo": { power: 35, type: "Psychic", pp: 5, effect: null, accuracy: null, contact: false, hits: 4 },
  // necrion: four gold rings drop around the foe and chain it to the battle. It cannot switch out or flee and loses 1/8
  // of its HP each turn for 4 to 5 turns.
  "Soulchain": { power: 120, type: "Ghost", pp: 5, effect: "trap", accuracy: 100, effectChance: 100, contact: false },
  // bankaiser's signature move since its redesign (2027-01-01), in place of the legacy Bankai Sever (retired.js) and with
  // its numbers: the power of the blade itself, thrown in one cut as a black crescent. It leaves the sword, so it makes
  // no contact. Learned by bankaiser only.
  "Getsuga": { power: 125, type: "Steel", pp: 5, effect: "crit", accuracy: 95, contact: false },
  // voidraxis' Tenjin Form signature move: in Tenjin Form, Rift Collapse becomes this. All light goes into one point between
  // its claws, and then the point goes off. No chance effect; it ignores the target's raised Defense (`pierceDef`).
  // Learned by no species; the replaced slot pays the PP.
  "Big Bang": { power: 150, type: "Cosmic", pp: 5, effect: null, accuracy: 90, contact: false, pierceDef: true },
};

module.exports = { EWAMON_MOVE_ADDITIONS };
