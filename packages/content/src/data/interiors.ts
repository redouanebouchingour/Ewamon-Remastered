/**
 * Interior templates: the hall every town building opens into (shop, healer, houses, the gym, Solenne's league
 * hall). Authored in each hall's LOCAL frame — origin at the floor centre, the door in the middle of the +z wall,
 * x across, z along the hall — and placed in the zone by `planInteriors` (`../interiors.ts`).
 *
 * Gym halls are 20 × 34 m: a foyer by the door, a puzzle band, then the leader's chamber behind a gated wall at
 * z = −2 with the arena at (0, −9.5) and the leader waiting at (0, −13.7), facing the door. Each gym has 2–3 gym
 * trainers beside per-player gates (`trainer:<id>:beaten`) and one gimmick built from gates + switches + walls; the
 * leader's gate needs every trainer and every puzzle flag. The league hall is 20 × 62 m: a foyer (nurse + guide) and
 * four 14 m chambers in sequence, each gate opening on the previous Warden's `elite:*` flag.
 *
 * Gym trainers fight with the gym leader's own (non-legendary) species a few levels lower, so no gym adds a species
 * to its zone's bind set.
 */
import type {
  InteriorDef,
  InteriorGate,
  InteriorItem,
  InteriorNpc,
  InteriorProp,
  InteriorRoom,
  InteriorSwitch,
  InteriorSwitchKind,
  InteriorTheme,
  InteriorTrainer,
  InteriorWall,
  InteriorWallStyle,
  InteriorGateStyle,
  LeagueTrainer,
  LocalPoint,
  LocalRect,
  ZoneId,
} from '../types';
import { LEGENDARY_IDS, MYTHICAL_IDS } from './statics';
import { STORY } from './story';
import { LEAGUE_STORY_GATES } from './league';

// ─── flags ───────────────────────────────────────────────────────────────────

/** Same spelling as the server's `trainerBeatenFlag`. */
export function interiorTrainerFlag(trainerId: string): string {
  return `trainer:${trainerId}:beaten`;
}
/** `switch:<zone>:<switch id>` — the server writes it on a successful `interact { kind: 'switch' }`. */
export function switchFlag(zoneId: ZoneId, switchId: string): string {
  return `switch:${zoneId}:${switchId}`;
}

// ─── sizes ───────────────────────────────────────────────────────────────────

export const GYM_HALL = Object.freeze({
  w: 20,
  d: 34,
  arena: { lx: 0, lz: -9.5 },
  leaderAt: { lx: 0, lz: -13.7 },
  leaderWallZ: -2,
});
export const LEAGUE_HALL = Object.freeze({ w: 20, d: 62, chamber: 14, foyer: 6 });
export const SHOP_HALL = Object.freeze({ w: 10, d: 8 });
export const HOUSE_S = Object.freeze({ w: 8, d: 7 });
export const HOUSE_M = Object.freeze({ w: 9, d: 8 });

// ─── small builders ──────────────────────────────────────────────────────────

const wall = (
  lx: number,
  lz: number,
  hw: number,
  hd: number,
  style: InteriorWallStyle = 'wall',
): InteriorWall => ({ lx, lz, hw, hd, style });
const rect = (lx: number, lz: number, hw: number, hd: number): LocalRect => ({ lx, lz, hw, hd });
const pt = (lx: number, lz: number): LocalPoint => ({ lx, lz });
const prop = (kind: string, lx: number, lz: number, yaw = 0, scale = 1): InteriorProp => ({
  kind,
  lx,
  lz,
  yaw,
  scale,
});

interface Ctx {
  readonly zoneId: ZoneId;
  readonly id: string;
}
const T = (c: Ctx, local: string): string => interiorTrainerFlag(`${c.id}.${local}`);
const S = (c: Ctx, local: string): string => switchFlag(c.zoneId, `${c.id}.${local}`);
function sw(
  c: Ctx,
  local: string,
  kind: InteriorSwitchKind,
  lx: number,
  lz: number,
  requires: readonly string[],
  label: string,
  opts: { readonly sets?: boolean; readonly warpTo?: LocalPoint } = {},
): InteriorSwitch {
  return {
    id: `${c.id}.${local}`,
    kind,
    lx,
    lz,
    sets: opts.sets === false ? null : S(c, local),
    requires,
    warpTo: opts.warpTo ?? null,
    label,
  };
}
const gate = (
  id: string,
  r: LocalRect,
  opensWhen: readonly string[],
  style: InteriorGateStyle,
): InteriorGate => ({ id, rect: r, opensWhen, style });

/** The leader's wall at z = −2 with its 3 m gate in the middle. */
function leaderWall(style: InteriorWallStyle): InteriorWall[] {
  const z = GYM_HALL.leaderWallZ;
  return [wall(-5.75, z, 4.25, 0.3, style), wall(5.75, z, 4.25, 0.3, style)];
}
function leaderGate(c: Ctx, flags: readonly string[], style: InteriorGateStyle): InteriorGate {
  return gate(`${c.id}.gate.leader`, rect(0, GYM_HALL.leaderWallZ, 1.5, 0.3), flags, style);
}
/** A cross wall at z with a centred gap of half width `gap` (the gate fills it). */
function crossWall(z: number, gap: number, style: InteriorWallStyle, hd = 0.3): InteriorWall[] {
  const hw = (10 - gap) / 2;
  return [wall(-(gap + hw), z, hw, hd, style), wall(gap + hw, z, hw, hd, style)];
}

// ─── gym trainers ────────────────────────────────────────────────────────────

const NOT_LEGENDARY = (s: string): boolean =>
  !LEGENDARY_IDS.includes(s) && !MYTHICAL_IDS.includes(s);

interface TrainerSpec {
  readonly local: string;
  readonly name: string;
  readonly look: string;
  readonly lx: number;
  readonly lz: number;
  readonly facing: number;
  readonly lines: readonly string[];
}

/** Gym trainer k of n: the leader's non-legendary species, k + 1 of them (at most 3), a few levels under the leader's lowest. */
function gymTrainers(
  c: Ctx,
  leader: LeagueTrainer,
  specs: readonly TrainerSpec[],
): InteriorTrainer[] {
  const pool = leader.team.map((m) => m.species).filter(NOT_LEGENDARY);
  const low = Math.min(...leader.team.map((m) => m.level));
  return specs.map((s, k) => {
    const size = Math.min(3, k + 1, pool.length);
    const team = Array.from({ length: size }, (_, j) => ({
      species: pool[(k + j) % pool.length]!,
      level: Math.max(3, low - (specs.length - k) - 1 + j),
    }));
    return {
      id: `${c.id}.${s.local}`,
      name: s.name,
      lx: s.lx,
      lz: s.lz,
      facing: s.facing,
      look: s.look,
      team,
      lines: s.lines,
      reward: Math.round(leader.reward * (0.25 + 0.1 * k)),
    };
  });
}

/** The leader chamber every gym hall shares. */
function gymRoom(leader: LeagueTrainer): InteriorRoom {
  return {
    id: 'arena',
    arena: pt(GYM_HALL.arena.lx, GYM_HALL.arena.lz),
    leader: leader.id,
    leaderAt: pt(GYM_HALL.leaderAt.lx, GYM_HALL.leaderAt.lz),
    bounds: rect(0, -9.5, 10, 7.5),
  };
}

interface GymDesign {
  readonly theme: InteriorTheme;
  readonly walls: InteriorWall[];
  readonly gates: InteriorGate[];
  readonly switches: InteriorSwitch[];
  readonly trainers: InteriorTrainer[];
  readonly props: InteriorProp[];
}

/** Banners, pillars and braziers along the leader chamber, shared by every theme (the theme picks the colours). */
function chamberDressing(): InteriorProp[] {
  return [
    prop('pillar', -8.6, -4),
    prop('pillar', 8.6, -4),
    prop('pillar', -8.6, -15.2),
    prop('pillar', 8.6, -15.2),
    prop('banner', -4.5, -16.7),
    prop('banner', 4.5, -16.7),
    prop('brazier', -3, -15.6),
    prop('brazier', 3, -15.6),
    prop('spectators', -9.2, -9.5, Math.PI / 2),
    prop('spectators', 9.2, -9.5, -Math.PI / 2),
  ];
}
function foyerDressing(): InteriorProp[] {
  return [prop('statue', -7.8, 15.2), prop('statue', 7.8, 15.2), prop('rug', 0, 14.5, 0, 1.2)];
}

/** Grass — Mirevale: a hedge maze (serpentine) with two root-stones in its dead ends. */
function grassGym(c: Ctx, leader: LeagueTrainer): GymDesign {
  const trainers = gymTrainers(c, leader, [
    {
      local: 't1',
      name: 'Gardener Fen',
      look: 'casual3_male',
      lx: 2.8,
      lz: 11.6,
      facing: 0,
      lines: ["Watch out for the little plants, please! You didn't step on one, did you? All right, then let's battle!"],
    },
    {
      local: 't2',
      name: 'Botanist Ilse',
      look: 'casual2_female',
      lx: 7.4,
      lz: 4.9,
      facing: -Math.PI / 2,
      lines: ["I study plants, and I've been growing my team for years. Let's see how strong yours is!"],
    },
  ]);
  return {
    theme: 'grove',
    walls: [
      ...crossWall(10, 1.5, 'hedge'),
      wall(2, 6.5, 8, 0.3, 'hedge'),
      wall(-2, 3, 8, 0.3, 'hedge'),
      ...leaderWall('hedge'),
    ],
    gates: [
      gate(`${c.id}.gate.g1`, rect(0, 10, 1.5, 0.3), [T(c, 't1')], 'hedge'),
      gate(`${c.id}.gate.g2`, rect(8, 3, 2, 0.3), [T(c, 't2')], 'hedge'),
      leaderGate(c, [T(c, 't1'), T(c, 't2'), S(c, 'stone_a'), S(c, 'stone_b')], 'hedge'),
    ],
    switches: [
      sw(c, 'stone_a', 'rootstone', 8.6, 8.2, [T(c, 't1')], 'Touch the root-stone'),
      sw(c, 'stone_b', 'rootstone', -8.6, 4.75, [T(c, 't1')], 'Touch the root-stone'),
    ],
    trainers,
    props: [
      ...foyerDressing(),
      ...chamberDressing(),
      prop('planter', -8.4, 12.5),
      prop('planter', 8.4, 12.5),
      prop('flowerbed', -4, 8.2),
      prop('flowerbed', 0, 4.75),
      prop('flowerbed', 4, 0.6),
    ],
  };
}

/** Fire — Cinderhold: three lanes; each side lane's furnace, lit, helps open the grate of the centre lane. */
function fireGym(c: Ctx, leader: LeagueTrainer): GymDesign {
  const trainers = gymTrainers(c, leader, [
    {
      local: 't1',
      name: 'Stoker Brann',
      look: 'viking_male',
      lx: -6.75,
      lz: 8.3,
      facing: 0,
      lines: ["Hot in here, isn't it? And this is still the coolest spot in the whole gym!"],
    },
    {
      local: 't2',
      name: 'Smelter Oda',
      look: 'cowboy_female',
      lx: 6.75,
      lz: 8.3,
      facing: 0,
      lines: ["I've been feeding this fire since four in the morning. A good battle is just what I need!"],
    },
  ]);
  return {
    theme: 'cinder',
    walls: [
      wall(-3.5, 4.5, 0.3, 6.5, 'wall'),
      wall(3.5, 4.5, 0.3, 6.5, 'wall'),
      ...leaderWall('wall'),
    ],
    gates: [
      gate(
        `${c.id}.gate.centre`,
        rect(0, 11, 3.2, 0.3),
        [S(c, 'furnace_w'), S(c, 'furnace_e')],
        'grate',
      ),
      gate(`${c.id}.gate.west`, rect(-6.75, 6, 3.25, 0.3), [T(c, 't1')], 'grate'),
      gate(`${c.id}.gate.east`, rect(6.75, 6, 3.25, 0.3), [T(c, 't2')], 'grate'),
      leaderGate(c, [T(c, 't1'), T(c, 't2'), S(c, 'furnace_w'), S(c, 'furnace_e')], 'grate'),
    ],
    switches: [
      sw(c, 'furnace_w', 'furnace', -6.75, 1, [T(c, 't1')], 'Light the furnace'),
      sw(c, 'furnace_e', 'furnace', 6.75, 1, [T(c, 't2')], 'Light the furnace'),
    ],
    trainers,
    props: [
      ...foyerDressing(),
      ...chamberDressing(),
      prop('lava_channel', 0, 4.5, 0, 1),
      prop('brazier', -8.8, 12.5),
      prop('brazier', 8.8, 12.5),
    ],
  };
}

/** Water — Saltmourn: two tide channels; each sluice opens on its lever and the trainer guarding it. */
function waterGym(c: Ctx, leader: LeagueTrainer): GymDesign {
  const trainers = gymTrainers(c, leader, [
    {
      local: 't1',
      name: 'Deckhand Wim',
      look: 'pirate_male',
      lx: 7.6,
      lz: 12,
      facing: 0,
      lines: ['The captain told me to stop everybody who comes in, and to make them wet. So here I come!'],
    },
    {
      local: 't2',
      name: 'Diver Sel',
      look: 'cowboy_male',
      lx: -7.6,
      lz: 6.6,
      facing: 0,
      lines: ["I'm a diver. I can hold my breath for four minutes. I don't think I'll need that long to beat you!"],
    },
  ]);
  return {
    theme: 'salt',
    walls: [
      wall(-2, 10, 8, 0.5, 'channel'),
      wall(2, 4.5, 8, 0.5, 'channel'),
      ...leaderWall('wall'),
    ],
    gates: [
      gate(`${c.id}.gate.s1`, rect(8, 10, 2, 0.5), [S(c, 'lever_1'), T(c, 't1')], 'sluice'),
      gate(`${c.id}.gate.s2`, rect(-8, 4.5, 2, 0.5), [S(c, 'lever_2'), T(c, 't2')], 'sluice'),
      leaderGate(
        c,
        [T(c, 't1'), T(c, 't2'), S(c, 'lever_1'), S(c, 'lever_2'), S(c, 'lever_3')],
        'sluice',
      ),
    ],
    switches: [
      sw(c, 'lever_1', 'lever', -8.6, 12.2, [], 'Pull the lever'),
      sw(c, 'lever_2', 'lever', 8.6, 6.4, [S(c, 'lever_1'), T(c, 't1')], 'Pull the lever'),
      sw(c, 'lever_3', 'lever', 8.6, 1.2, [S(c, 'lever_2'), T(c, 't2')], 'Drain the last channel'),
    ],
    trainers,
    props: [
      ...foyerDressing(),
      ...chamberDressing(),
      prop('anchor', -8.6, 15.6),
      prop('barrel', 8.8, 15.4),
    ],
  };
}

/** Electric — Stormrook: four breakers thrown in order light the path to the leader. */
function electricGym(c: Ctx, leader: LeagueTrainer): GymDesign {
  const trainers = gymTrainers(c, leader, [
    {
      local: 't1',
      name: 'Lineman Pike',
      look: 'casual_male',
      lx: 2.8,
      lz: 10.6,
      facing: 0,
      lines: ["Don't touch the wires, you'll get a shock! My Ewamon can do that, too. Watch!"],
    },
    {
      local: 't2',
      name: 'Engineer Tova',
      look: 'casual2_female',
      lx: 0,
      lz: 3.5,
      facing: 0,
      lines: ['There are four power switches in this gym, and you have to flip them in the right order. But first you have to beat me!'],
    },
  ]);
  return {
    theme: 'storm',
    walls: [
      ...crossWall(9, 1.5, 'iron'),
      wall(-4, 3.5, 0.6, 0.6, 'iron'),
      wall(4, 3.5, 0.6, 0.6, 'iron'),
      ...leaderWall('iron'),
    ],
    gates: [
      gate(`${c.id}.gate.g1`, rect(0, 9, 1.5, 0.3), [T(c, 't1')], 'barrier'),
      leaderGate(
        c,
        [
          T(c, 't1'),
          T(c, 't2'),
          S(c, 'breaker_1'),
          S(c, 'breaker_2'),
          S(c, 'breaker_3'),
          S(c, 'breaker_4'),
        ],
        'barrier',
      ),
    ],
    switches: [
      sw(c, 'breaker_1', 'breaker', -8.6, 6.2, [T(c, 't1')], 'Flip the power switch'),
      sw(c, 'breaker_2', 'breaker', 8.6, 6.2, [S(c, 'breaker_1')], 'Flip the power switch'),
      sw(c, 'breaker_3', 'breaker', 8.6, 0, [S(c, 'breaker_2')], 'Flip the power switch'),
      sw(c, 'breaker_4', 'breaker', -8.6, 0, [S(c, 'breaker_3')], 'Flip the power switch'),
    ],
    trainers,
    props: [
      ...foyerDressing(),
      ...chamberDressing(),
      prop('coil', -4, 3.5),
      prop('coil', 4, 3.5),
      prop('light_path', 0, 3.2, 0, 1),
    ],
  };
}

/** Rock — Marrowdig: a boulder maze; a keystone in the last dead end. */
function rockGym(c: Ctx, leader: LeagueTrainer): GymDesign {
  const trainers = gymTrainers(c, leader, [
    {
      local: 't1',
      name: 'Miner Dag',
      look: 'cowboy_male',
      lx: 6.8,
      lz: 12.8,
      facing: 0,
      lines: ['This whole gym is a maze of boulders. Beat me, and the way ahead opens!'],
    },
    {
      local: 't2',
      name: 'Quarrier Hesk',
      look: 'viking_male',
      lx: 6.8,
      lz: 5,
      facing: 0,
      lines: ["I carry rocks like these all day long. You won't get me out of the way that easily!"],
    },
  ]);
  return {
    theme: 'marrow',
    walls: [
      wall(-3, 11, 7, 0.5, 'boulder'),
      wall(3, 7, 7, 0.5, 'boulder'),
      wall(-3, 3, 7, 0.5, 'boulder'),
      ...leaderWall('boulder'),
    ],
    gates: [
      gate(`${c.id}.gate.g1`, rect(7, 11, 3, 0.5), [T(c, 't1')], 'boulder'),
      gate(`${c.id}.gate.g2`, rect(7, 3, 3, 0.5), [T(c, 't2')], 'boulder'),
      leaderGate(c, [T(c, 't1'), T(c, 't2'), S(c, 'keystone')], 'boulder'),
    ],
    switches: [sw(c, 'keystone', 'keystone', -8.6, 0.3, [T(c, 't2')], 'Put the keystone in place')],
    trainers,
    props: [
      ...foyerDressing(),
      ...chamberDressing(),
      prop('crystal', -8.8, 9),
      prop('crystal', 8.8, 5.2),
      prop('minecart', -8.4, 13.5),
    ],
  };
}

/** Ghost — Vesperveil: sealed cells joined only by teleport tiles; two decoys send you back. */
function ghostGym(c: Ctx, leader: LeagueTrainer): GymDesign {
  const trainers = gymTrainers(c, leader, [
    {
      local: 't1',
      name: 'Medium Orla',
      look: 'old_classy_female',
      lx: -5,
      lz: 12.4,
      facing: 0,
      lines: ['See the runes on the floor? If you step on one, it takes you to another place. But first, a battle!'],
    },
    {
      local: 't2',
      name: 'Hexer Vane',
      look: 'ninja_male',
      lx: -3,
      lz: 8.4,
      facing: Math.PI / 2,
      lines: ['You found me! Be careful after this: some of the runes send you back to the start.'],
    },
  ]);
  return {
    theme: 'vesper',
    walls: [
      wall(0, 10, 10, 0.3, 'wall'),
      wall(0, 7, 0.3, 3, 'wall'),
      wall(0, 4, 10, 0.3, 'wall'),
      ...leaderWall('wall'),
    ],
    gates: [
      leaderGate(
        c,
        [T(c, 't1'), T(c, 't2'), S(c, 'tile_1'), S(c, 'tile_2'), S(c, 'tile_3')],
        'rune',
      ),
    ],
    switches: [
      sw(c, 'tile_1', 'tile', 5, 12.4, [T(c, 't1')], 'Step on the rune', { warpTo: pt(-5, 7) }),
      sw(c, 'tile_2', 'tile', -8.6, 5.4, [T(c, 't2')], 'Step on the rune', { warpTo: pt(5, 7) }),
      sw(c, 'decoy_1', 'tile', -2.2, 5.2, [], 'Step on the rune', {
        sets: false,
        warpTo: pt(0, 14.2),
      }),
      sw(c, 'tile_3', 'tile', 8.6, 8.6, [S(c, 'tile_2')], 'Step on the rune', {
        warpTo: pt(0, 0.6),
      }),
      sw(c, 'decoy_2', 'tile', 2.2, 5.2, [], 'Step on the rune', {
        sets: false,
        warpTo: pt(-5, 7),
      }),
      sw(c, 'return', 'tile', -8.6, 0.6, [], 'Step on the rune', {
        sets: false,
        warpTo: pt(0, 14.2),
      }),
    ],
    trainers,
    props: [
      ...foyerDressing(),
      ...chamberDressing(),
      prop('candles', -8.8, 15.6),
      prop('candles', 8.8, 15.6),
      prop('candles', 8.8, 1.8),
      prop('mirror', 9.4, 7),
    ],
  };
}

/** Steel — Forgewall: three anvils struck in order raise two portcullises. */
function steelGym(c: Ctx, leader: LeagueTrainer): GymDesign {
  const trainers = gymTrainers(c, leader, [
    {
      local: 't1',
      name: 'Apprentice Corr',
      look: 'knight_male',
      lx: 3,
      lz: 11,
      facing: 0,
      lines: ["This is my first week as a smith, and I still have all my fingers! Let's see if I'm lucky in battle, too."],
    },
    {
      local: 't2',
      name: 'Smith Hale',
      look: 'soldier_male',
      lx: 8,
      lz: 6.6,
      facing: 0,
      lines: ["I hit iron with a hammer all day, so I'm strong. And so are my Ewamon!"],
    },
    {
      local: 't3',
      name: 'Armourer Brisk',
      look: 'blue_soldier_male',
      lx: 3.5,
      lz: 1.5,
      facing: 0,
      lines: ["I'm the last trainer before the Marshal. If you want to battle him, you have to beat me first."],
    },
  ]);
  return {
    theme: 'forge',
    walls: [...crossWall(9, 1.5, 'iron'), wall(-1.75, 4, 8.25, 0.3, 'iron'), ...leaderWall('iron')],
    gates: [
      gate(`${c.id}.gate.d1`, rect(0, 9, 1.5, 0.3), [T(c, 't1'), S(c, 'anvil_1')], 'portcullis'),
      gate(
        `${c.id}.gate.d2`,
        rect(8.25, 4, 1.75, 0.3),
        [S(c, 'anvil_2'), T(c, 't2')],
        'portcullis',
      ),
      leaderGate(
        c,
        [T(c, 't1'), T(c, 't2'), T(c, 't3'), S(c, 'anvil_1'), S(c, 'anvil_2'), S(c, 'anvil_3')],
        'portcullis',
      ),
    ],
    switches: [
      sw(c, 'anvil_1', 'anvil', -7.5, 11.6, [], 'Strike the anvil'),
      sw(c, 'anvil_2', 'anvil', -7.5, 5.8, [S(c, 'anvil_1'), T(c, 't1')], 'Strike the anvil'),
      sw(c, 'anvil_3', 'anvil', -7.5, 1, [S(c, 'anvil_2'), T(c, 't2')], 'Strike the anvil'),
    ],
    trainers,
    props: [
      ...foyerDressing(),
      ...chamberDressing(),
      prop('forge', -8.6, 14),
      prop('weapon_rack', 8.8, 14.5),
      prop('weapon_rack', -8.8, 6.6),
    ],
  };
}

/** Dragon — Skyrend: a bridge over the clouds, three trainers holding three gates. */
function dragonGym(c: Ctx, leader: LeagueTrainer): GymDesign {
  const trainers = gymTrainers(c, leader, [
    {
      local: 't1',
      name: 'Wingward Sora',
      look: 'kimono_male',
      lx: 0,
      lz: 11,
      facing: 0,
      lines: ["This bridge is narrow, and it's a long way down. Stay in the middle, and let's battle!"],
    },
    {
      local: 't2',
      name: 'Skyreader Lin',
      look: 'casual2_female',
      lx: 0,
      lz: 7,
      facing: 0,
      lines: ["You're already halfway across the bridge! Most people get scared here and turn around."],
    },
    {
      local: 't3',
      name: 'Drakeherd Oro',
      look: 'old_classy_male',
      lx: 0,
      lz: 3,
      facing: 0,
      lines: ["Sylvane is watching us right now. I want him to be proud of me, so I'll do my very best!"],
    },
  ]);
  return {
    theme: 'sky',
    walls: [wall(-5.9, 5, 4.1, 7, 'chasm'), wall(5.9, 5, 4.1, 7, 'chasm'), ...leaderWall('wall')],
    gates: [
      gate(`${c.id}.gate.g1`, rect(0, 9.5, 1.8, 0.3), [T(c, 't1')], 'rune'),
      gate(`${c.id}.gate.g2`, rect(0, 5.5, 1.8, 0.3), [T(c, 't2')], 'rune'),
      gate(`${c.id}.gate.g3`, rect(0, 1.5, 1.8, 0.3), [T(c, 't3')], 'rune'),
      leaderGate(c, [T(c, 't1'), T(c, 't2'), T(c, 't3')], 'rune'),
    ],
    switches: [],
    trainers,
    props: [
      ...foyerDressing(),
      ...chamberDressing(),
      prop('bridge', 0, 5, 0, 1),
      prop('cloud', -6, 8),
      prop('cloud', 6, 3),
      prop('cloud', -5, 1),
    ],
  };
}

const GYM_DESIGNS: Readonly<Record<string, (c: Ctx, l: LeagueTrainer) => GymDesign>> = {
  verdant_gym: grassGym,
  blaze_gym: fireGym,
  tidal_gym: waterGym,
  volt_gym: electricGym,
  stone_gym: rockGym,
  phantom_gym: ghostGym,
  iron_gym: steelGym,
  draco_gym: dragonGym,
};

export function gymHall(
  zoneId: ZoneId,
  building: string,
  label: string,
  leader: LeagueTrainer,
): InteriorDef {
  const design = GYM_DESIGNS[leader.id];
  if (design === undefined) throw new RangeError(`no gym design for '${leader.id}'`);
  const c: Ctx = { zoneId, id: building };
  const g = design(c, leader);
  const half = GYM_HALL.d / 2;
  return {
    id: building,
    zoneId,
    building,
    template: 'gym_hall',
    theme: g.theme,
    label,
    w: GYM_HALL.w,
    d: GYM_HALL.d,
    entry: pt(0, half - 2.4),
    exit: pt(0, half - 0.8),
    rooms: [gymRoom(leader)],
    walls: g.walls,
    gates: g.gates,
    switches: g.switches,
    trainers: g.trainers,
    npcs: [
      {
        id: `${building}.guide`,
        name: 'Gym Guide',
        lx: -3.2,
        lz: half - 2.6,
        facing: 0,
        look: 'suit_male',
        role: 'guide',
        lines: [
          `Hello! ${leader.name} is at the far end. Beat all the trainers, and if you can push, pull or light something, do it. That opens the gates.`,
        ],
      },
    ],
    items: [],
    props: g.props,
  };
}

// ─── league hall ─────────────────────────────────────────────────────────────

/** The four chambers in fight order: Wardens 1–3, then the Champion. */
export function leagueHall(
  zoneId: ZoneId,
  building: string,
  label: string,
  order: readonly LeagueTrainer[],
): InteriorDef {
  const L = LEAGUE_HALL;
  const half = L.d / 2;
  const c: Ctx = { zoneId, id: building };
  const rooms: InteriorRoom[] = [];
  const walls: InteriorWall[] = [...crossWall(half - L.foyer, 2, 'wall')];
  const gates: InteriorGate[] = [];
  const props: InteriorProp[] = [
    prop('statue', -8, half - 1.8),
    prop('statue', 8, half - 1.8),
    prop('rug', 0, half - 3, 0, 1.4),
  ];
  order.forEach((l, k) => {
    const top = half - L.foyer - k * L.chamber;
    const zc = top - L.chamber / 2;
    // a leader who speaks the beat that sets the hall's story gate (`wardens_charge`, Kirei) greets in the foyer
    // until it has played — her chamber lies behind the gates that gate opens
    const charge = STORY.find((b) => b.zoneId === zoneId && b.speaker === l.id && b.set.some((f) => order.some((o) => LEAGUE_STORY_GATES[o.id] === f)));
    const until = charge?.set.find((f) => order.some((o) => LEAGUE_STORY_GATES[o.id] === f));
    rooms.push({
      id: `chamber${k + 1}`,
      arena: pt(0, zc),
      leader: l.id,
      leaderAt: pt(0, zc - 4.2),
      bounds: rect(0, zc, 10, L.chamber / 2),
      greet: until === undefined ? null : { at: pt(2.5, half - L.foyer + 1.4), until },
    });
    const bottom = top - L.chamber;
    if (k < order.length - 1) {
      walls.push(...crossWall(bottom, 2, 'wall'));
      gates.push(
        gate(`${c.id}.gate.c${k + 1}`, rect(0, bottom, 2, 0.3), [...l.setsFlags], 'portcullis'),
      );
    }
    props.push(
      prop('pillar', -8.6, top - 1.6),
      prop('pillar', 8.6, top - 1.6),
      prop('pillar', -8.6, bottom + 1.6),
      prop('pillar', 8.6, bottom + 1.6),
    );
    props.push(
      prop('banner', -4.5, bottom + 0.6),
      prop('banner', 4.5, bottom + 0.6),
      prop('brazier', -3, zc - 6),
      prop('brazier', 3, zc - 6),
    );
  });
  props.push(prop('throne', 0, -half + 1.4));
  return {
    id: building,
    zoneId,
    building,
    template: 'league_hall',
    theme: 'league',
    label,
    w: L.w,
    d: L.d,
    entry: pt(0, half - 2.4),
    exit: pt(0, half - 0.8),
    rooms,
    walls,
    gates,
    switches: [],
    trainers: [],
    npcs: [
      {
        id: `${building}.nurse`,
        name: 'League Nurse',
        lx: -6.5,
        lz: half - 3,
        facing: Math.PI / 2,
        look: 'doctor_female_young',
        role: 'nurse',
        lines: ["You can rest here between the battles. I'll take good care of your team."],
      },
      {
        id: `${building}.guide`,
        name: 'Herald',
        lx: 6.5,
        lz: half - 3,
        facing: -Math.PI / 2,
        look: 'suit_male',
        role: 'guide',
        lines: ['You battle the three Wardens first, and Champion Zeon after that. When you win a battle, the next door opens.'],
      },
      {
        // Phase D14: the battle tower (post-game; `TOWER.attendantId`). Before the Champion falls it only talks.
        id: `${building}.tower`,
        name: 'Tower Attendant',
        lx: -6.5,
        lz: half - 5,
        facing: Math.PI / 2,
        look: 'suit_male',
        role: 'tower',
        lines: ['This is the Battle Tower, for Champions only. You bring three Ewamon, all at level 50, and climb five floors with four battles each.'],
      },
    ],
    items: [],
    props,
  };
}

// ─── shop / healer ───────────────────────────────────────────────────────────

function counterHall(
  zoneId: ZoneId,
  building: string,
  label: string,
  kind: 'shop' | 'healer',
): InteriorDef {
  const { w, d } = SHOP_HALL;
  const half = d / 2;
  const walls: InteriorWall[] = [
    wall(0, -1.2, 2.6, 0.45, 'counter'),
    wall(0, -3.6, 4.6, 0.35, 'wall'),
  ];
  const props: InteriorProp[] = [
    prop('counter', 0, -1.2, 0, 1),
    prop('rug', 0, 1.4, 0, 0.9),
    prop('plant', 4.2, 3.2),
    prop('plant', -4.2, 3.2),
  ];
  if (kind === 'shop')
    props.push(
      prop('shelf', -3, -3.6),
      prop('shelf', 0, -3.6),
      prop('shelf', 3, -3.6),
      prop('crate', 4.2, 1.2),
      prop('barrel', -4.2, 1.2),
    );
  else {
    walls.push(wall(-4.45, 1.2, 0.4, 0.5, 'wall'));
    props.push(
      prop('cabinet', -2.5, -3.6),
      prop('cabinet', 2.5, -3.6),
      prop('pc', -4.45, 1.2, Math.PI / 2),
      prop('bench', 4.2, 1.2, -Math.PI / 2),
    );
  }
  const npc: InteriorNpc =
    kind === 'shop'
      ? {
          id: `${building}.keeper`,
          name: 'Shopkeeper',
          lx: 0,
          lz: -2.4,
          facing: 0,
          look: 'casual_male',
          role: 'shopkeeper',
          lines: ['Welcome! Have a look around, and tell me what you need.'],
        }
      : {
          id: `${building}.nurse`,
          name: 'Healer',
          lx: 0,
          lz: -2.4,
          facing: 0,
          look: 'doctor_female_young',
          role: 'nurse',
          lines: ['Welcome! Shall I heal your team?'],
        };
  return {
    id: building,
    zoneId,
    building,
    template: kind,
    theme: kind,
    label,
    w,
    d,
    entry: pt(0, half - 1.4),
    exit: pt(0, half - 0.6),
    rooms: [],
    walls,
    gates: [],
    switches: [],
    trainers: [],
    npcs: [npc],
    items: [],
    props,
  };
}
export const shopHall = (zoneId: ZoneId, building: string, label: string): InteriorDef =>
  counterHall(zoneId, building, label, 'shop');
export const healerHall = (zoneId: ZoneId, building: string, label: string): InteriorDef =>
  counterHall(zoneId, building, label, 'healer');

// ─── houses ──────────────────────────────────────────────────────────────────

const RESIDENT_NAMES = [
  'Alder',
  'Briony',
  'Cass',
  'Dell',
  'Edda',
  'Faro',
  'Gwen',
  'Hob',
  'Ines',
  'Jory',
  'Kesh',
  'Linnet',
  'Maddox',
  'Nell',
  'Osric',
  'Pim',
  'Quill',
  'Rosamund',
  'Sten',
  'Tamsin',
  'Ulla',
  'Vic',
  'Wren',
  'Yarrow',
  'Zelda',
  'Bram',
  'Cora',
  'Dunstan',
  'Elsie',
  'Fennick',
] as const;
const RESIDENT_LOOKS = [
  'casual_male',
  'casual_female',
  'casual2_male',
  'casual2_female',
  'casual3_male',
  'cowboy_male',
  'cowboy_female',
  'old_classy_male',
  'old_classy_female',
  'suit_male',
  'kimono_male',
] as const;

/** Town-flavoured small talk, by town. */
const RESIDENT_LINES: Readonly<Partial<Record<ZoneId, readonly string[]>>> = {
  mirevale: [
    "The heart-tree hums at night. If you're very quiet, you can hear it.",
    'My gran says the light between the trees used to be much brighter. I thought she was wrong, but now I see it, too.',
    "Mira's gym is full of hedges, like a maze. If you want to reach her, look for the two root-stones!",
    "My father always said: if your boots are clean, you haven't been anywhere. Mine are never clean!",
    'Prof. Wynn works all night long. I brought her some soup once. A week later the bowl came back, with a label and a date on it!',
    "Mire Route floods every spring. Take dry socks with you, that's my advice.",
    'My son caught his first Ewamon near the old lantern. When it evolved, he was so proud that he cried.',
    'Mira uses Grass types. Fire, Ice, Flying, Poison and Bug moves work best against them. Good luck!',
  ],
  cinderhold: [
    "When the wind comes from the volcano, we close all the shutters. If we don't, there's ash in our soup.",
    "The volcano glows brighter in winter. My wife says it only looks that way because it's dark outside.",
    'Karn eats his breakfast next to the furnace every morning. He says it keeps his tea hot.',
    "Your tea never gets cold in this town. That's the best thing about living next to a volcano!",
    "People from the Office never go up to the volcano. I asked them why, and they said there's nothing there they can use.",
    "There's ash on my windowsill, ash in my bread and ash in my hair. But this is my home, and I love it.",
    "My grandfather made the hinges of the town gate. After all these years they still don't squeak!",
    "Fire types like to sleep in front of our fireplace. Watch where you walk at night, or you'll burn your toes!",
  ],
  saltmourn: [
    "There used to be forty boats in this harbour. Now there are a lot fewer. It's getting harder to live from fishing.",
    'The air here is so salty that even the bread tastes of it. You get used to it!',
    "Captain Maren can smell when the tide is coming in. He's never wrong!",
    'When it gets dark, the fog comes in from the sea. Be careful on the old quay, because the stones are slippery.',
    'Captain Maren looks after the lighthouse, too. In twenty years, it has never been dark for a single night.',
    'We used to dry our fish on the roof. We stopped, because the gulls ate all of it!',
    'When the tide is very low, you can see a row of old wooden posts in the harbour. Nobody knows what they were for.',
    "Never whistle on a boat! Sailors believe that it brings bad weather. I don't believe it, but I don't whistle either.",
  ],
  stormrook: [
    'The coil tower makes a singing sound just before a storm. When you hear it, go inside!',
    "My lamps flicker every night. The Observatory uses so much electricity that there's not enough left for us.",
    "Zia once put new cables in our whole street, in one single night. I don't think she ever sleeps!",
    "The coil tower gets hit by lightning all the time. Don't be scared, that's what it's for!",
    'The power lines hum louder every month. Sometimes I can feel it in my teeth!',
    "It's so windy here that the rain comes from the side. An umbrella won't help you at all.",
    'My cousin works at the substation. When she comes home, her hair stands straight up!',
    "Zia uses Electric types. Bring a Ground type to her gym, because electricity can't hurt it!",
  ],
  marrowdig: [
    'Do you hear that tapping? Those are the miners. They work day and night.',
    'My brother once found a crystal as big as his fist. He sold it for a bowl of soup! I still laugh at him.',
    "Petra can hear if a rock is safe. She throws a pebble at it and listens. That's why the miners trust her.",
    'Watch your head! The beams are very low here. Everybody in Marrowdig has the same bruise.',
    "The mine whistle blows at twelve o'clock every day. That means it's time for lunch!",
    'Deep down in the mine they only use small lamps. A big flame is too dangerous there.',
    'Every miner carves their name into a tunnel wall. Mine is on level four.',
    'Rock types love to lie in the sun behind the mine. If you want to battle them, use Water or Grass moves!',
  ],
  vesperveil: [
    "If somebody knocks three times after dark, don't be scared. It's usually a ghost that wants to say hello.",
    "On quiet nights the candles here burn blue. It's pretty, but I can't read my book that way!",
    "Nyx once looked into my future. She said that I would find my keys. I'm still looking for them!",
    'This house is very old. At night I hear footsteps in the hall, and I live here alone!',
    "We all put a candle in the window at night. Then the Ghost Ewamon can see where they're going.",
    'My mirror is one second too slow. I wave, and then my reflection waves back. You get used to it!',
    'The fog makes everything so quiet that I can hear my neighbours talk. I know everything about their new fence!',
    "Ghost types keep stealing my socks, and only the left ones! By the way, Normal and Fighting moves can't hit a Ghost type.",
  ],
  forgewall: [
    'Our gate has been open for a hundred years. Everybody is welcome in Forgewall, if they come in peace.',
    "You can recognise a smith by the small burns on their left hand. Look, I've got nine of them!",
    'Marshal Rell walks along the whole wall every morning, before anybody else is awake.',
    'Iron makes a sound just before it breaks. I wish my husband did that before he gets angry!',
    'When I was young, they only rang the big bells for practice. This year they rang for real, because of the Office.',
    'Every brick in the wall has the mark of the person who made it. Mine is right above the gate!',
    'The furnaces here burn all year, even on holidays. I bake my bread on one of them!',
    'The Marshal uses Steel types. Fire, Fighting and Ground moves work best against them. Good luck!',
  ],
  skyrend: [
    "It's so windy up here! I've already lost four hats this year.",
    'On some mornings a cloud comes in through my window. Then I have to dry all my books!',
    "Sylvane flies out at sunrise every day. He's always back before it gets dark.",
    "The air is thin up here. Walk slowly and take deep breaths, then you won't get dizzy.",
    "The stairs in this town have nine hundred steps. I've walked them every day for forty years!",
    'The stars look so close from up here! But there are fewer of them than when I was a child. It makes me sad.',
    "Dragon types fly around the peak at sunrise, and they roar. I haven't needed an alarm clock for years!",
    'Sylvane uses Dragon types. Ice, Fairy and Dragon moves work best against them. Remember that!',
  ],
  solenne: [
    'This is the biggest city there is. You can hear the cathedral bells from every street.',
    'Everybody is in a hurry here. I sat down on a bench once, and a man asked me if I was ill!',
    "Zeon became Champion nineteen years ago. I was there, right at the front! It was the best battle I've ever seen.",
    "Bread costs twice as much as last year. The Office says that it will get cheaper again. I hope they're right.",
    "Everybody may read the Office's book. I tried it once, but half of it is written in signs that I don't know.",
    'You can see the Wardens on the cathedral steps in the evening. They look strict, but they always say hello back.',
    'There are four hundred stars painted on the ceiling of the hall. I counted them during a very long speech.',
    "My grandmother always carries a card with the name of this city on it. She's afraid that she'll forget it one day.",
  ],
};
const HOUSE_ITEMS = [
  'potion',
  'superpotion',
  'repel',
  'revive',
  'escape_rope',
  'full_heal',
  'nugget',
  'rarecandy',
] as const;

/** fnv-1a of a string, for stream-free picks. */
function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function houseHall(
  zoneId: ZoneId,
  building: string,
  label: string,
  size: 's' | 'm',
  townIndex: number,
): InteriorDef {
  const { w, d } = size === 's' ? HOUSE_S : HOUSE_M;
  const hw = w / 2;
  const hd = d / 2;
  const h = hashString(building);
  const mirror = (h & 1) === 1 ? -1 : 1;
  const walls: InteriorWall[] = [
    wall(mirror * (hw - 1.1), -hd + 1.3, 0.9, 1.15, 'wall'), // bed
    wall(mirror * -(hw - 1.4), -hd + 0.6, 1.2, 0.3, 'wall'), // bookshelf
    wall(mirror * 0.6, -0.4, 0.75, 0.55, 'wall'), // table
  ];
  const props: InteriorProp[] = [
    prop('bed', mirror * (hw - 1.1), -hd + 1.3, 0),
    prop('bookshelf', mirror * -(hw - 1.4), -hd + 0.45, 0),
    prop('table', mirror * 0.6, -0.4),
    prop('chair', mirror * 0.6, 0.55, Math.PI),
    prop('rug', 0, 0.8, 0, 0.8),
    prop('plant', mirror * (hw - 0.6), hd - 0.8),
    prop('lamp', mirror * -(hw - 0.6), hd - 1.2),
  ];
  if (size === 'm') {
    walls.push(wall(mirror * -(hw - 0.55), 0.6, 0.35, 0.8, 'wall'));
    props.push(prop('cabinet', mirror * -(hw - 0.55), 0.6, (mirror * Math.PI) / 2));
  }
  const pool = RESIDENT_LINES[zoneId] ?? RESIDENT_LINES.mirevale!;
  // each house of a town starts on its own line and name (house index k; 3 and 7 are coprime with the pool sizes)
  const k = Number(/house(\d+)$/.exec(building)?.[1] ?? 0);
  const nLines = 1 + ((h >>> 3) % 3);
  const lines = Array.from({ length: nLines }, (_, j) => pool[(k + j * 3) % pool.length]!);
  const resident: InteriorNpc = {
    id: `${building}.resident`,
    name: RESIDENT_NAMES[(townIndex * 5 + k * 7) % RESIDENT_NAMES.length]!,
    lx: mirror * -1.6,
    lz: -hd + 2.2,
    facing: 0,
    look: RESIDENT_LOOKS[(h >>> 14) % RESIDENT_LOOKS.length]!,
    role: 'resident',
    lines,
  };
  const items: InteriorItem[] = [];
  if ((h >>> 19) % 3 === 0) {
    const pick = Math.min(HOUSE_ITEMS.length - 1, ((h >>> 21) % 5) + Math.floor(townIndex / 3));
    items.push({
      id: `${building}.item`,
      lx: mirror * (hw - 0.9),
      lz: hd - 2.2,
      item: HOUSE_ITEMS[pick]!,
      qty: 1,
    });
  }
  return {
    id: building,
    zoneId,
    building,
    template: size === 's' ? 'house_s' : 'house_m',
    theme: 'house',
    label,
    w,
    d,
    entry: pt(0, hd - 1.4),
    exit: pt(0, hd - 0.6),
    rooms: [],
    walls,
    gates: [],
    switches: [],
    trainers: [],
    npcs: [resident],
    items,
    props,
  };
}
