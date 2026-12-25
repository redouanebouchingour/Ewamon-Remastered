// Abilities added after the legacy migration: `{ name, desc, hooks }` with core `AbilityHook` rows (§2.5).
//
// `.design/legacy/ewamon.js` stays a verbatim copy of the old game (core's fuzz reads only its ABILITIES). The content
// generator (`packages/content/scripts/migrate-legacy.ts`) merges these after the legacy abilities; `abilities.ts` is
// sorted by id, so order here does not matter. There is no Sp. Atk or Sp. Def: a "special" move is one without contact.
//
// Dependency-free CommonJS, evaluated the same way as ewamon.js.

const EWAMON_ABILITY_ADDITIONS = {
  // elemutt: the four elements stir in it while it is unhurt
  "Inner Chi": {
    name: "Inner Chi",
    desc: "Non-contact moves deal 30% more damage while its HP is full.",
    hooks: [{ kind: "modifyDamage", side: "attacker", when: "fullHp", contact: false, mul: 1.3 }],
  },
  // katamute: every strike is also a stance
  "Stance Change": {
    name: "Stance Change",
    desc: "After hitting with a contact move, raises Defense by one stage; after a non-contact move, Speed. At most two stages each until it switches out.",
    hooks: [{ kind: "afterMoveUsed", contact: { stat: "def", stages: 1 }, nonContact: { stat: "spd", stages: 1 }, cap: 2 }],
  },
  // ravatar: the forms themselves are species data (`battleForms`); the ability names the rule for the player
  "Avatar Cycle": {
    name: "Avatar Cycle",
    desc: "Holding an Original Master Relic, it takes that element's form, type and signature-move type as it enters battle. The Vial of Spirit Water wakes the Avatar State below 30% HP.",
    hooks: [],
  },
  // kelvyre: the fire half cannot freeze, the ice half cannot burn, and the seam soaks up the extremes of both
  "Thermal Divide": {
    name: "Thermal Divide",
    desc: "Cannot be burned or frozen. Fire- and Ice-type moves deal half damage to it.",
    hooks: [
      { kind: "statusImmunity", statuses: ["burn", "freeze"] },
      { kind: "modifyDamage", side: "defender", moveTypes: ["Fire", "Ice"], mul: 0.5 },
    ],
  },
  // titanox: the shackles are broken, and nothing holds the body down again
  "Unchained": {
    name: "Unchained",
    desc: "Other creatures cannot lower its Attack, Defense or Speed. It cannot be paralyzed, frozen or put to sleep.",
    hooks: [
      { kind: "stageLowerImmunity", stats: ["atk", "def", "spd"] },
      { kind: "statusImmunity", statuses: ["paralyze", "freeze", "sleep"] },
    ],
  },
  // vespera: the brow sigil sees the weak point before the hands arrive
  "Halo Sight": {
    name: "Halo Sight",
    desc: "On entering battle, lowers the foe's Defense by one stage. Super-effective moves deal 25% more damage.",
    hooks: [
      { kind: "onSwitchIn", lowerFoe: { stat: "def", stages: 1 } },
      { kind: "modifyDamage", side: "attacker", when: "superEffective", mul: 1.25 },
    ],
  },
  // necrion: a name is the last thing the Held lets go
  "Last Name": {
    name: "Last Name",
    desc: "Super-effective moves deal 40% less damage to it. Restores a third of its max HP when it switches out.",
    hooks: [
      { kind: "modifyDamage", side: "defender", when: "superEffective", mul: 0.6 },
      { kind: "onSwitchOut", action: "healFraction", fraction: 0.3333 },
    ],
  },
  // marmug, marmettle: what would melt another steel creature is what a kettle is for
  "On the Boil": {
    name: "On the Boil",
    desc: "Fire moves do nothing to it but bring it to the boil: its Attack goes up one stage.",
    hooks: [{ kind: "typeImmunity", moveType: "Fire", reaction: { kind: "raiseStat", stat: "atk", stages: 1 } }],
  },
  // periwick, glowhelk, beaconch: whoever keeps a light does not nod off, does not get turned round, and finds what it points at
  "Long Watch": {
    name: "Long Watch",
    desc: "Cannot be put to sleep or confused. Its moves hit 20% more often.",
    hooks: [
      { kind: "statusImmunity", statuses: ["sleep", "confuse"] },
      { kind: "modifyAccuracy", side: "attacker", mul: 1.2 },
    ],
  },
};

module.exports = { EWAMON_ABILITY_ADDITIONS };
