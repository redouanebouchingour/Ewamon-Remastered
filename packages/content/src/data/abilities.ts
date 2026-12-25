// GENERATED — edit the generator (packages/content/scripts/migrate-legacy.ts), not this file.
// Source: .design/legacy/ewamon.js + .design/additions/texts.js. Regenerate with `pnpm --filter @ewa/content run migrate`.
// Hooks are the 25 §2.5 rows; descriptions rewritten where the spine changed the legacy semantics.
import type { AbilityDef } from '@ewa/core';

export const ABILITIES: readonly AbilityDef[] = [
  {
    id: 'Avatar Cycle',
    name: 'Avatar Cycle',
    description: 'Give it a relic of the old masters to hold and it goes into battle in that element\'s form, and its signature move follows. The Vial of Spirit Water wakes the Avatar State below 30% HP.',
    hooks: [],
  },
  {
    id: 'Chlorophyll',
    name: 'Chlorophyll',
    description: 'Twice as fast in harsh sunlight.',
    hooks: [{ kind: 'modifySpeed', whenWeather: 'sun', mul: 2 }],
  },
  {
    id: 'Competitive',
    name: 'Competitive',
    description: 'When a foe lowers one of its stats, its Attack jumps two stages.',
    hooks: [{ kind: 'onStatLowered', raise: { stat: 'atk', stages: 2 } }],
  },
  {
    id: 'Flame Body',
    name: 'Flame Body',
    description: 'Whoever touches it has a 30% chance of being burned.',
    hooks: [{ kind: 'onContact', reaction: { kind: 'inflictStatus', status: 'burn', chance: 30 } }],
  },
  {
    id: 'Flash Fire',
    name: 'Flash Fire',
    description: 'Fire moves do nothing to it. The first one that hits makes its own Fire moves 50% stronger.',
    hooks: [
      { kind: 'typeImmunity', moveType: 'Fire', reaction: { kind: 'flag', flag: 'flashFired' } },
      { kind: 'modifyDamage', side: 'attacker', moveTypes: ['Fire'], when: 'flashFired', mul: 1.5 },
    ],
  },
  {
    id: 'Guts',
    name: 'Guts',
    description: 'Burned, poisoned or otherwise unwell, it hits 50% harder.',
    hooks: [{ kind: 'modifyAttack', when: 'statused', mul: 1.5 }],
  },
  {
    id: 'Halo Sight',
    name: 'Halo Sight',
    description: 'Lowers the foe\'s Defense one stage as it comes in. Its super-effective moves do 25% more damage.',
    hooks: [
      { kind: 'onSwitchIn', lowerFoe: { stat: 'def', stages: 1 } },
      { kind: 'modifyDamage', side: 'attacker', when: 'superEffective', mul: 1.25 },
    ],
  },
  {
    id: 'Hustle',
    name: 'Hustle',
    description: 'Hits 50% harder, and misses more often.',
    hooks: [
      { kind: 'modifyAttack', when: 'always', mul: 1.5 },
      { kind: 'modifyAccuracy', side: 'attacker', onlyDamaging: true, mul: 0.8 },
    ],
  },
  {
    id: 'Immunity',
    name: 'Immunity',
    description: 'Cannot be poisoned.',
    hooks: [{ kind: 'statusImmunity', statuses: ['poison'] }],
  },
  {
    id: 'Inner Chi',
    name: 'Inner Chi',
    description: 'At full HP, moves that do not touch the foe do 30% more damage.',
    hooks: [{ kind: 'modifyDamage', side: 'attacker', when: 'fullHp', contact: false, mul: 1.3 }],
  },
  {
    id: 'Intimidate',
    name: 'Intimidate',
    description: 'Lowers the foe\'s Attack one stage as it comes in.',
    hooks: [{ kind: 'onSwitchIn', lowerFoe: { stat: 'atk', stages: 1 } }],
  },
  {
    id: 'Iron Barbs',
    name: 'Iron Barbs',
    description: 'Whoever touches it loses an eighth of their HP.',
    hooks: [{ kind: 'onContact', reaction: { kind: 'damageFraction', fraction: 0.125 } }],
  },
  {
    id: 'Keen Eye',
    name: 'Keen Eye',
    description: 'Nothing can lower its accuracy.',
    hooks: [{ kind: 'stageLowerImmunity', stats: ['acc'] }],
  },
  {
    id: 'Last Name',
    name: 'Last Name',
    description: 'Super-effective moves do 40% less damage to it. It gets a third of its HP back when you call it back.',
    hooks: [
      { kind: 'modifyDamage', side: 'defender', when: 'superEffective', mul: 0.6 },
      { kind: 'onSwitchOut', action: 'healFraction', fraction: 0.3333 },
    ],
  },
  {
    id: 'Levitate',
    name: 'Levitate',
    description: 'Never touches the ground, so Ground moves miss it.',
    hooks: [{ kind: 'typeImmunity', moveType: 'Ground', reaction: { kind: 'none' } }],
  },
  {
    id: 'Lightning Rod',
    name: 'Lightning Rod',
    description: 'Electric moves do nothing to it, and raise its Attack one stage.',
    hooks: [
      {
        kind: 'typeImmunity',
        moveType: 'Electric',
        reaction: { kind: 'raiseStat', stat: 'atk', stages: 1 },
      },
    ],
  },
  {
    id: 'Long Watch',
    name: 'Long Watch',
    description: 'Cannot be put to sleep or confused. Its moves hit 20% more often.',
    hooks: [
      { kind: 'statusImmunity', statuses: ['sleep', 'confuse'] },
      { kind: 'modifyAccuracy', side: 'attacker', mul: 1.2 },
    ],
  },
  {
    id: 'Natural Cure',
    name: 'Natural Cure',
    description: 'Call it back and whatever ails it is gone.',
    hooks: [{ kind: 'onSwitchOut', action: 'cureStatus' }],
  },
  {
    id: 'On the Boil',
    name: 'On the Boil',
    description: 'Fire moves do nothing to it but bring it to the boil: its Attack goes up one stage.',
    hooks: [
      {
        kind: 'typeImmunity',
        moveType: 'Fire',
        reaction: { kind: 'raiseStat', stat: 'atk', stages: 1 },
      },
    ],
  },
  {
    id: 'Poison Spores',
    name: 'Poison Spores',
    description: 'Whoever touches it has a 30% chance of being poisoned.',
    hooks: [{ kind: 'onContact', reaction: { kind: 'inflictStatus', status: 'poison', chance: 30 } }],
  },
  {
    id: 'Regenerator',
    name: 'Regenerator',
    description: 'Gets a third of its HP back when you call it back.',
    hooks: [{ kind: 'onSwitchOut', action: 'healFraction', fraction: 0.3333 }],
  },
  {
    id: 'Rough Skin',
    name: 'Rough Skin',
    description: 'Whoever touches it loses an eighth of their HP.',
    hooks: [{ kind: 'onContact', reaction: { kind: 'damageFraction', fraction: 0.125 } }],
  },
  {
    id: 'Sand Veil',
    name: 'Sand Veil',
    description: 'Harder to hit in a sandstorm.',
    hooks: [{ kind: 'modifyAccuracy', side: 'defender', whenWeather: 'sand', mul: 0.8 }],
  },
  {
    id: 'Solid Rock',
    name: 'Solid Rock',
    description: 'Super-effective moves do 25% less damage to it.',
    hooks: [{ kind: 'modifyDamage', side: 'defender', when: 'superEffective', mul: 0.75 }],
  },
  {
    id: 'Speed Boost',
    name: 'Speed Boost',
    description: 'A stage faster at the end of every turn.',
    hooks: [{ kind: 'endOfTurn', raise: { stat: 'spd', stages: 1 } }],
  },
  {
    id: 'Stance Change',
    name: 'Stance Change',
    description: 'A move that touches the foe raises its Defense one stage. Any other raises its Speed. Two stages of each at most, until you call it back.',
    hooks: [
      {
        kind: 'afterMoveUsed',
        contact: { stat: 'def', stages: 1 },
        nonContact: { stat: 'spd', stages: 1 },
        cap: 2,
      },
    ],
  },
  {
    id: 'Swift Swim',
    name: 'Swift Swim',
    description: 'Twice as fast in the rain.',
    hooks: [{ kind: 'modifySpeed', whenWeather: 'rain', mul: 2 }],
  },
  {
    id: 'Thermal Divide',
    name: 'Thermal Divide',
    description: 'Cannot be burned or frozen. Fire and Ice moves do half damage to it.',
    hooks: [
      { kind: 'statusImmunity', statuses: ['burn', 'freeze'] },
      { kind: 'modifyDamage', side: 'defender', moveTypes: ['Fire', 'Ice'], mul: 0.5 },
    ],
  },
  {
    id: 'Thick Fat',
    name: 'Thick Fat',
    description: 'Fire and Ice moves do half damage to it.',
    hooks: [{ kind: 'modifyDamage', side: 'defender', moveTypes: ['Fire', 'Ice'], mul: 0.5 }],
  },
  {
    id: 'Unchained',
    name: 'Unchained',
    description: 'No other creature can lower its Attack, Defense or Speed. It cannot be paralyzed, frozen or put to sleep.',
    hooks: [
      { kind: 'stageLowerImmunity', stats: ['atk', 'def', 'spd'] },
      { kind: 'statusImmunity', statuses: ['paralyze', 'freeze', 'sleep'] },
    ],
  },
  {
    id: 'Void Sovereign',
    name: 'Void Sovereign',
    description: 'Fairy moves do nothing to it.',
    hooks: [{ kind: 'typeImmunity', moveType: 'Fairy', reaction: { kind: 'none' } }],
  },
  {
    id: 'Volt Absorb',
    name: 'Volt Absorb',
    description: 'Electric moves heal it by a quarter of its HP.',
    hooks: [{ kind: 'typeImmunity', moveType: 'Electric', reaction: { kind: 'heal', fraction: 0.25 } }],
  },
  {
    id: 'Water Absorb',
    name: 'Water Absorb',
    description: 'Water moves heal it by a quarter of its HP.',
    hooks: [{ kind: 'typeImmunity', moveType: 'Water', reaction: { kind: 'heal', fraction: 0.25 } }],
  },
  {
    id: 'Wonder Guard',
    name: 'Wonder Guard',
    description: 'Only super-effective moves hurt it. Nothing else does.',
    hooks: [{ kind: 'wonderGuard' }],
  },
];
