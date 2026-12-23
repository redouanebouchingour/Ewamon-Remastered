/** Act II, The Ledger (SPEC §3.23), in story order. Positions are local to each part's anchor: right, up, forward (m). */
import { face, letGo, npc, overThem, overYou, twoShot, wide, you } from './shots';
import type { CastMember, SceneDef } from './types';

const sableNpc = (id: string, at: CastMember['at'] = [0, 0, 0], yaw = 0): CastMember => ({ kind: 'person', id: 'sable', name: 'Sable', npc: id, at, yaw });
/** Whoever fought stands before the player, who is the anchor. */
const facing = (id: string, name: string, npcId: string): CastMember[] => [
  { kind: 'person', id, name, npc: npcId, at: [0, 0, 2.3], yaw: Math.PI },
  { kind: 'player', id: 'you', at: [0, 0, 0], yaw: 0 },
];
const overBack = (who: string) => ({ from: { pos: [-1.2, 1.52, -1.2], look: { on: who, at: 'head' }, fov: 29 }, to: { pos: [-1.1, 1.5, -1.0], look: { on: who, at: 'head' }, fov: 28 }, ease: 'linear' }) as const;
const closeBack = (who: string) => ({ from: { pos: { on: who, at: 'head', off: [-0.5, 0.05, -1.75] }, look: { on: who, at: 'head' }, fov: 25 }, to: { pos: { on: who, at: 'head', off: [-0.45, 0.05, -1.58] }, look: { on: who, at: 'head' }, fov: 25 }, ease: 'linear' }) as const;

const TOWN = ['casual_male', 'casual_female', 'viking_male', 'cowboy_female', 'soldier_male', 'old_classy_male', 'cowboy_male', 'casual2_female'] as const;

export const ACT2_SCENES: readonly SceneDef[] = [
  {
    id: 'grid_numbers',
    beatId: 'grid_numbers',
    title: 'Forty per cent',
    size: 'talk',
    recap: 'Forty per cent of Stormrook\'s night power runs over Galvan to a telescope with a mirror ground flat. Zia has stopped asking what for. You have not.',
    parts: [{
      zoneId: 'stormrook',
      anchor: { kind: 'hall', leagueId: 'volt_gym' },
      cast: [npc('zia', 'Zia Volt', 'volt_gym'), you()],
      shots: [
        { cam: twoShot(-1), say: [{ who: 'zia', beat: 0, mood: 'glad' }], do: [{ a: 'clip', who: 'zia', clip: 'talk_b', line: 0 }], hold: 'page' },
        { cam: overYou('zia', -1), say: [{ who: 'zia', beat: 1, mood: 'neutral' }], do: [{ a: 'clip', who: 'zia', clip: 'point', t: 1200 }], hold: 'page' },
        { cam: face('zia', -1), say: [{ who: 'zia', beat: 2, mood: 'worried' }], hold: 'page' },
        { cam: letGo(-1), say: [{ who: 'zia', beat: 3, mood: 'stern' }], hold: 'page' },
      ],
    }],
  },
  {
    // one long close-up: his hands know it, his mouth does not
    id: 'the_lineman',
    beatId: 'the_lineman',
    title: 'The, the',
    size: 'scene',
    recap: 'Tam has oiled the pylon every third day for thirty-one years. His hands still know it. The word for it is gone.',
    parts: [{
      zoneId: 'galvan_route',
      anchor: { kind: 'npc', id: 'galvan_route.lineman' },
      time: 0.76,
      weather: 'none',
      cast: [npc('tam', 'Tam', 'galvan_route.lineman'), you(2.3)],
      shots: [
        { ms: 4200, lead: 1200, cam: wide(1, 2.3), say: [{ who: 'tam', beat: 0, mood: 'glad' }], do: [{ a: 'music', theme: 'storm', stems: { night: 0.8 }, ms: 2000 }] },
        {
          lead: 700,
          cam: { from: { pos: { on: 'tam', at: 'head', off: [0.55, 0.05, 2.0] }, look: { on: 'tam', at: 'head' }, fov: 27 }, to: { pos: { on: 'tam', at: 'head', off: [0.4, 0.05, 1.35] }, look: { on: 'tam', at: 'head' }, fov: 25 }, ease: 'linear' },
          say: [{ who: 'tam', beat: 1, mood: 'neutral', gap: 900 }, { who: 'tam', beat: 2, mood: 'worried', gap: 1200 }],
          do: [{ a: 'look', who: 'tam', at: [-3, 5, 1], line: 1, t: 900 }, { a: 'hush', to: 0.35, ms: 2500, line: 1 }],
        },
        { cam: overThem(1, 2.3), ms: 2400, do: [{ a: 'mood', who: 'you', mood: 'sad' }, { a: 'clip', who: 'tam', clip: 'use' }] },
        { lead: 1100, cam: twoShot(1, 2.3), say: [{ who: 'tam', beat: 4, mood: 'glad' }], do: [{ a: 'look', who: 'tam', at: null }, { a: 'hush', to: 1, ms: 2000 }] },
      ],
    }],
  },
  {
    id: 'sable_refuses',
    beatId: 'sable_refuses',
    title: 'No',
    size: 'talk',
    recap: 'Sable will not hear about the pylons. They have a quota and a brother.',
    parts: [{
      zoneId: 'deepcut_route',
      anchor: { kind: 'npc', id: 'deepcut_route.sable' },
      time: 0.75,
      weather: 'none',
      cast: [sableNpc('deepcut_route.sable'), you(2.6)],
      shots: [
        { cam: { from: { pos: [1.2, 1.3, 4.0], look: { on: 'sable', at: 'head' }, fov: 26 } }, lead: 500, say: [{ who: 'sable', beat: 0, mood: 'stern' }], do: [{ a: 'music', theme: 'marrow', stems: { base: 0.5, threat: 0.3 }, ms: 1200 }], hold: 'page' },
        { cam: face('sable', 1), say: [{ who: 'sable', beat: 1, mood: 'stern' }], do: [{ a: 'look', who: 'sable', at: [-2, 0.6, 2] }, { a: 'look', who: 'sable', at: null, line: 0, t: 1500 }], hold: 'page' },
        { cam: { from: { pos: [1.2, 0.85, 3.6], look: { on: 'sable', at: 'head', off: [0.2, -0.2, 0] }, fov: 34 } }, say: [{ who: 'sable', beat: 2, mood: 'stern' }] },
      ],
    }],
  },
  {
    id: 'the_seam',
    beatId: 'the_seam',
    title: 'Two pockets',
    size: 'talk',
    recap: 'The Office brought sixty-one miners back alive and leased the Seam under Marrowdig. Since then Petra\'s cutters are forgetting how to cut.',
    parts: [{
      zoneId: 'marrowdig',
      anchor: { kind: 'hall', leagueId: 'stone_gym' },
      cast: [npc('petra', 'Petra Stonewright', 'stone_gym'), you()],
      shots: [
        { cam: twoShot(1), say: [{ who: 'petra', beat: 0, mood: 'neutral' }], hold: 'page' },
        { cam: overYou('petra', 1), say: [{ who: 'petra', beat: 1, mood: 'worried' }], do: [{ a: 'clip', who: 'petra', clip: 'talk_a', line: 0 }], hold: 'page' },
        { cam: face('petra', 1), say: [{ who: 'petra', beat: 2, mood: 'sad' }], hold: 'page' },
        { cam: overYou('petra', 1), say: [{ who: 'petra', beat: 3, mood: 'stern' }], do: [{ a: 'clip', who: 'petra', clip: 'talk_b', line: 0 }], hold: 'page' },
      ],
    }],
  },
  {
    // the marks resolve into the name of your own road
    id: 'fault_after',
    beatId: 'fault_after',
    title: 'Your road',
    size: 'scene',
    recap: 'The lease under Petra\'s town was paid for with creatures drawn from Mire Route: the road you grew up on.',
    parts: [{
      zoneId: 'marrowdig',
      anchor: { kind: 'hall', leagueId: 'stone_gym' },
      cast: [
        npc('petra', 'Petra Stonewright', 'stone_gym'), you(),
        { kind: 'prop', id: 'attestor', model: 'attestor', at: [0, 0.06, 0.03], yaw: Math.PI, held: { by: 'you', hand: 'right', tilt: -0.5 } },
        { kind: 'prop', id: 'lease', model: 'name_card', at: [0, 0.05, 0.04], yaw: 0, scale: 1.8, held: { by: 'petra', hand: 'right', tilt: -0.3 } },
      ],
      shots: [
        { cam: overYou('petra', 1), say: [{ who: 'petra', beat: 0, mood: 'glad' }], do: [{ a: 'clip', who: 'petra', clip: 'hand_over', line: 0, t: 1300 }, { a: 'stinger', id: 'ui_stinger_beat' }] },
        { cam: face('petra', 1), say: [{ who: 'petra', beat: 1, mood: 'neutral' }], do: [{ a: 'clip', who: 'petra', clip: 'hand_over', t: 200 }] },
        { cam: twoShot(1), say: [{ who: 'petra', beat: 2, mood: 'stern' }] },
        {
          ms: 4600,
          cam: { from: { pos: { on: 'you', at: 'head', off: [0.75, 0.1, -1.4] }, look: { on: 'you', at: 'chest' }, fov: 34 }, to: { pos: { on: 'you', at: 'head', off: [0.5, 0.05, -1.1] }, look: { on: 'you', at: 'head' }, fov: 30 }, ease: 'inOut' },
          do: [
            { a: 'clip', who: 'you', clip: 'hand_over', t: 100 },
            { a: 'title', text: 'Mire Route', sub: 'Drawn against, year 38', t: 1300, ms: 3000 },
            { a: 'stinger', id: 'ui_stinger_thinning', t: 1300 },
            { a: 'mood', who: 'you', mood: 'shocked', t: 1500 },
          ],
        },
        { cam: face('petra', 1), say: [{ who: 'petra', beat: 4, mood: 'sad' }] },
      ],
    }],
  },
  {
    // Nyx tells it. Meanwhile, at four in the morning, nobody is on your road to see it go.
    id: 'grove_gone',
    beatId: 'grove_gone',
    title: 'Four in the morning',
    size: 'film',
    recap: 'The Office drew on Mire Route again, though an Attestor-holder comes from there. The hedge you walked to school past is grey. Wynn was wrong.',
    parts: [
      {
        zoneId: 'vesperveil',
        anchor: { kind: 'npc', id: 'vesperveil.medium' },
        time: 0.8,
        weather: 'none',
        cast: [npc('nyx', 'Nyx Hollow', 'vesperveil.medium'), you()],
        shots: [
          { ms: 4200, lead: 1700, open: 'fade', cam: wide(-1), say: [{ who: 'nyx', beat: 0, mood: 'worried' }], do: [{ a: 'music', theme: 'vesper', stems: { night: 0.9 }, ms: 2500 }] },
          { cam: overYou('nyx', -1), say: [{ who: 'nyx', beat: 1, mood: 'worried' }], do: [{ a: 'clip', who: 'nyx', clip: 'talk_a', line: 0 }] },
          { cam: face('nyx', -1, 0.35), say: [{ who: 'nyx', beat: 2, mood: 'sad' }], close: 'fade', fadeMs: 900 },
        ],
      },
      {
        // a hedge in the dark, tight enough to be the one at home
        zoneId: 'vesperveil',
        anchor: { kind: 'npc', id: 'vesperveil.medium' },
        time: 0.15,
        weather: 'none',
        harvest: 0,
        cast: [
          ...[-1, 0, 1].map((i): CastMember => ({ kind: 'prop', id: `hedge_${i + 1}`, model: 'hedgerow', at: [i * 5.8, 0, 7], yaw: 0 })),
          { kind: 'creature', id: 'sprite', species: 'bloomsprite', at: [0.6, 0, 8.6], yaw: 0.4 },
        ],
        shots: [
          {
            open: 'fade', fadeMs: 1100, ms: 5000,
            cam: { from: { pos: [2.9, 1.5, 11.2], look: [0.2, 0.95, 7.4], fov: 38 }, to: { pos: [2.1, 1.35, 10.9], look: [0.3, 0.85, 7.7], fov: 36 }, ease: 'linear' },
            do: [{ a: 'grade', exposure: 2.1, vignette: 0.45 }, { a: 'hush', to: 0.3, ms: 1500 }, { a: 'fx', fx: 'motes', at: [0.5, 0.2, 8.4], color: '#cfe8ff' }],
          },
          {
            ms: 7600, close: 'fade', fadeMs: 1300,
            cam: { from: { pos: [2.1, 1.35, 10.9], look: [0.3, 0.85, 7.7], fov: 36 }, to: { pos: [1.2, 1.25, 10.6], look: [0.3, 0.95, 7.0], fov: 34 }, ease: 'inOut' },
            do: [
              { a: 'grey', to: 2, at: [-9, 0, 7], ms: 5600, t: 200 },
              { a: 'hush', to: 0, ms: 2200, t: 300 },
              { a: 'face', who: 'sprite', toward: [-9, 0, 7], ms: 500, t: 900 },
              { a: 'show', who: 'sprite', on: false, ms: 1200, t: 2500 },
              { a: 'stinger', id: 'ui_stinger_thinning', t: 2400 },
            ],
          },
        ],
      },
      {
        zoneId: 'vesperveil',
        anchor: { kind: 'npc', id: 'vesperveil.medium' },
        time: 0.8,
        weather: 'none',
        cast: [npc('nyx', 'Nyx Hollow', 'vesperveil.medium'), you()],
        shots: [
          { open: 'fade', fadeMs: 700, ms: 2600, cam: overThem(-1), do: [{ a: 'mood', who: 'you', mood: 'sad' }, { a: 'release' }] },
          { cam: face('nyx', -1, 0.3), say: [{ who: 'nyx', beat: 4, mood: 'sad' }] },
          { ms: 3600, close: 'fade', fadeMs: 1200, cam: letGo(-1), do: [{ a: 'mood', who: 'you', mood: 'sad' }, { a: 'mood', who: 'nyx', mood: 'sad' }] },
        ],
      },
    ],
  },
  {
    id: 'wraith_after',
    beatId: 'wraith_after',
    title: 'They will let anyone in',
    size: 'talk',
    recap: 'The cliff road leads to the Umbral Observatory. Its gate is open to anyone. You are the only one outside it who can read the book.',
    parts: [{
      zoneId: 'vesperveil',
      anchor: { kind: 'hall', leagueId: 'phantom_gym' },
      cast: [npc('nyx', 'Nyx Hollow', 'phantom_gym'), you()],
      shots: [
        { cam: overYou('nyx', 1), say: [{ who: 'nyx', beat: 0, mood: 'glad' }], do: [{ a: 'clip', who: 'nyx', clip: 'hand_over', t: 200 }, { a: 'stinger', id: 'ui_stinger_beat' }], hold: 'page' },
        { cam: face('nyx', 1), say: [{ who: 'nyx', beat: 1, mood: 'worried' }], hold: 'page' },
        { cam: twoShot(1), say: [{ who: 'nyx', beat: 2, mood: 'stern' }], hold: 'page' },
      ],
    }],
  },
  {
    id: 'the_holding',
    beatId: 'the_holding',
    title: 'The holding',
    size: 'scene',
    recap: 'Bursar Quill shows you the holding: a wall of orbs, each with its line in the ledger already written. The Comptroller waits upstairs, under the lens.',
    parts: [{
      zoneId: 'umbral_observatory',
      anchor: { kind: 'npc', id: 'umbral_observatory.bursar_quill' },
      time: 0.805,
      weather: 'none',
      cast: [
        npc('quill', 'Bursar Elias Quill', 'umbral_observatory.bursar_quill'), you(2.4),
        { kind: 'prop', id: 'wall_a', model: 'orb_wall', at: [-3.4, 0, -2.4], yaw: -0.35 },
        { kind: 'prop', id: 'wall_b', model: 'orb_wall', at: [1.7, 0, -3.1], yaw: 0.12 },
      ],
      shots: [
        {
          // the light of the orbs first, then who keeps them
          ms: 4800, lead: 1900, open: 'fade',
          cam: { from: { pos: [-3.0, 1.5, 0.2], look: [-3.6, 1.6, -2.4], fov: 36 }, to: { pos: [2.9, 1.5, 3.9], look: [-0.6, 1.35, -1.4], fov: 42 }, ease: 'inOut' },
          say: [{ who: 'quill', beat: 0, mood: 'neutral' }],
          do: [{ a: 'grade', exposure: 1.3, vignette: 0.34 }, { a: 'music', theme: 'shrine', stems: { base: 0.6, night: 0.6 }, ms: 2200 }],
        },
        {
          cam: { from: { pos: [1.7, 1.5, 2.0], look: { on: 'wall_a', off: [0, 1.6, 0] }, fov: 38 }, to: { pos: [0.6, 1.5, 0.9], look: { on: 'wall_a', off: [0, 1.7, 0] }, fov: 34 }, ease: 'inOut' },
          say: [{ who: 'quill', beat: 1 }],
          do: [{ a: 'face', who: 'quill', toward: { on: 'wall_a' } }, { a: 'clip', who: 'quill', clip: 'point', line: 0, t: 200 }],
        },
        { cam: overThem(1, 2.4), ms: 1500, do: [{ a: 'mood', who: 'you', mood: 'worried' }, { a: 'look', who: 'you', at: { on: 'wall_a', off: [0, 1.6, 0] } }] },
        { cam: face('quill', 1), say: [{ who: 'quill', beat: 2, mood: 'worried' }], do: [{ a: 'face', who: 'quill', toward: 0, ms: 500 }, { a: 'look', who: 'you', at: null }] },
        { cam: overYou('quill', 1, 2.4), say: [{ who: 'quill', beat: 3, mood: 'neutral' }], do: [{ a: 'clip', who: 'quill', clip: 'bow', fromEnd: true, t: 1700 }] },
      ],
    }],
  },
  {
    // Varn makes her case, and it is a good one
    id: 'the_ledger',
    beatId: 'the_ledger',
    title: 'The ledger',
    size: 'film',
    recap: 'Comptroller Varn reads her own name off a card, then opens the ledger. Forty-one years of purchases, every one public. Mire Route bought sixty-one miners out of the dark.',
    parts: [{
      zoneId: 'umbral_observatory',
      anchor: { kind: 'npc', id: 'umbral_observatory.comptroller_varn' },
      time: 0.805,
      weather: 'none',
      cast: [
        npc('varn', 'Comptroller Odile Varn', 'umbral_observatory.comptroller_varn'), you(2.8, 0.2),
        { kind: 'prop', id: 'lens', model: 'great_lens', at: [0, 0, -4.2], yaw: 0 },
        { kind: 'prop', id: 'ledger', model: 'ledger_lectern', at: [-1.35, 0, 0.75], yaw: -0.6 },
        { kind: 'prop', id: 'card', model: 'name_card', at: [0, 0.05, 0.05], yaw: Math.PI, held: { by: 'varn', hand: 'right', tilt: -0.6 } },
      ],
      shots: [
        {
          ms: 5600, lead: 5600, open: 'fade', fadeMs: 1300,
          cam: { from: { pos: [4.6, 0.9, 7.4], look: [0, 2.4, -4], fov: 44 }, to: { pos: [2.7, 1.3, 5.2], look: [0, 1.7, -2.4], fov: 40 }, ease: 'inOut' },
          do: [{ a: 'grade', exposure: 1.3, vignette: 0.34 }, { a: 'music', theme: 'shrine', stems: { base: 0.7, night: 0.5 }, ms: 2600 }, { a: 'turn', who: 'lens', part: 'disc', axis: 'x', to: -0.5, ms: 5000 }],
        },
        {
          cam: face('varn', 1, 0.35),
          say: [{ who: 'varn', beat: 0, mood: 'neutral' }],
          do: [
            { a: 'clip', who: 'varn', clip: 'hand_over', line: 0, t: 1500 },
            { a: 'look', who: 'varn', at: [0.1, 0.9, 0.6], line: 0, t: 1700 },
            { a: 'mood', who: 'varn', mood: 'worried', line: 0, t: 2600 },
            { a: 'mood', who: 'varn', mood: 'neutral', line: 0, t: 5200 },
            { a: 'look', who: 'varn', at: null, line: 0, t: 5400 },
          ],
        },
        {
          cam: { from: { pos: [-0.2, 1.75, 1.9], look: { on: 'ledger', off: [0, 1.05, 0] }, fov: 38 }, to: { pos: [-0.75, 1.75, 1.5], look: { on: 'ledger', off: [0, 1.05, 0] }, fov: 34 }, ease: 'inOut' },
          say: [{ who: 'varn', beat: 1 }],
          do: [{ a: 'face', who: 'varn', toward: { on: 'ledger' } }, { a: 'show', who: 'card', on: false }],
        },
        {
          // the long half circle round her while she argues
          cam: {
            from: { pos: [2.7, 1.45, 2.3], look: { on: 'varn', at: 'chest', off: [0, 0.25, 0] }, fov: 34 },
            via: [{ pos: [0.6, 1.4, 3.3], look: { on: 'varn', at: 'chest', off: [0, 0.3, 0] }, fov: 32 }],
            to: { pos: [-1.9, 1.35, 2.7], look: { on: 'varn', at: 'chest', off: [0, 0.3, 0] }, fov: 32 }, ease: 'linear',
          },
          say: [{ who: 'varn', beat: 2, mood: 'neutral' }, { who: 'varn', beat: 3, mood: 'sad' }],
          do: [{ a: 'face', who: 'varn', toward: 0, ms: 600 }, { a: 'clip', who: 'varn', clip: 'talk_a', line: 0 }, { a: 'show', who: 'you', on: false }],
        },
        { cam: overYou('varn', -1, 2.8), say: [{ who: 'varn', beat: 4, mood: 'stern' }], do: [{ a: 'show', who: 'you', on: true }, { a: 'clip', who: 'varn', clip: 'talk_b', line: 0 }] },
        { cam: overThem(-1, 2.8), ms: 1800, do: [{ a: 'mood', who: 'you', mood: 'sad' }, { a: 'hush', to: 0.4, ms: 1500 }] },
        { cam: face('varn', -1, 0.4), say: [{ who: 'varn', beat: 5, mood: 'sad' }], close: 'fade', fadeMs: 700 },
      ],
    }],
  },
  {
    id: 'sables_turn',
    beatId: 'sables_turn',
    title: 'Times four',
    size: 'scene',
    recap: 'Sable reads the ledger over your shoulder. The four bloomsprites drawn from Mire Route were theirs. They fight you, because it is the only thing they know how to do.',
    parts: [{
      zoneId: 'umbral_observatory',
      anchor: { kind: 'npc', id: 'umbral_observatory.sable' },
      time: 0.805,
      weather: 'none',
      cast: [sableNpc('umbral_observatory.sable'), you(2.8), { kind: 'prop', id: 'ledger', model: 'ledger_lectern', at: [-0.8, 0, 0.7], yaw: -0.4 }],
      shots: [
        {
          lead: 1500,
          cam: { from: { pos: [-0.1, 1.7, 1.9], look: { on: 'ledger', off: [0, 1.05, 0] }, fov: 34 }, to: { pos: [0.5, 1.5, 2.3], look: { on: 'sable', at: 'head' }, fov: 30 }, ease: 'inOut' },
          say: [{ who: 'sable', beat: 0, mood: 'worried' }],
          do: [{ a: 'grade', exposure: 1.3, vignette: 0.34 }, { a: 'face', who: 'sable', toward: { on: 'ledger' }, ms: 0 }, { a: 'look', who: 'sable', at: { on: 'ledger', off: [0, 1.05, 0] } }, { a: 'music', theme: 'shrine', stems: { night: 0.7 }, ms: 1500 }],
        },
        { cam: face('sable', 1, 0.35), lead: 700, say: [{ who: 'sable', beat: 1, mood: 'sad' }], do: [{ a: 'face', who: 'sable', toward: 0, ms: 900, t: 300 }, { a: 'look', who: 'sable', at: null, t: 300 }] },
        { cam: overThem(1, 2.8), ms: 1700, do: [{ a: 'mood', who: 'you', mood: 'worried' }] },
        {
          cam: { from: { pos: [1.3, 0.85, 3.9], look: { on: 'sable', at: 'head', off: [0.2, -0.2, 0] }, fov: 34 }, to: { pos: [1.1, 0.9, 3.4], look: { on: 'sable', at: 'head', off: [0.2, -0.2, 0] }, fov: 31 }, ease: 'out' },
          say: [{ who: 'sable', beat: 2, mood: 'stern' }],
          do: [{ a: 'music', theme: 'battle', stems: { threat: 0.6 }, ms: 1200, fromEnd: true, t: 2200 }],
        },
      ],
    }],
  },
  {
    id: 'escorted_out',
    beatId: 'escorted_out',
    title: 'The procedure',
    size: 'scene',
    recap: 'You have read the ledger, so Assessor Reeve has to escort you out. By the procedure, which is a fight.',
    parts: [{
      zoneId: 'umbral_observatory',
      anchor: { kind: 'npc', id: 'umbral_observatory.assessor_reeve' },
      time: 0.805,
      weather: 'none',
      cast: [npc('reeve', 'Assessor Tamsin Reeve', 'umbral_observatory.assessor_reeve'), you(2.6), { kind: 'prop', id: 'lens', model: 'field_lens', at: [0, 0.05, 0.05], yaw: 0, hidden: true, held: { by: 'reeve', hand: 'left' } }],
      shots: [
        { ms: 3600, lead: 800, cam: wide(-1, 2.6), say: [{ who: 'reeve', beat: 0, mood: 'neutral' }], do: [{ a: 'grade', exposure: 1.3, vignette: 0.34 }, { a: 'music', theme: 'shrine', stems: { base: 0.5, threat: 0.3 }, ms: 1500 }] },
        { cam: face('reeve', -1), say: [{ who: 'reeve', beat: 1, mood: 'glad' }] },
        {
          ms: 4200, lead: 1500,
          say: [{ who: 'reeve', beat: 2, mood: 'stern' }],
          cam: { from: { pos: [-1.2, 1.2, 2.6], look: { on: 'reeve', at: 'chest', off: [-0.2, 0.1, 0] }, fov: 32 }, to: { pos: [-1.0, 1.0, 2.2], look: { on: 'reeve', at: 'chest', off: [-0.25, 0.15, 0] }, fov: 30 }, ease: 'out' },
          do: [{ a: 'show', who: 'lens', on: true }, { a: 'clip', who: 'reeve', clip: 'hand_over', t: 100 }, { a: 'mood', who: 'reeve', mood: 'stern' }, { a: 'fx', fx: 'burst', at: { on: 'reeve', at: 'chest', off: [0, 0, 0.5] }, color: '#8fd0ff', scale: 0.4, t: 900 }, { a: 'music', theme: 'battle', stems: { threat: 0.6 }, ms: 1200, t: 2400 }],
        },
      ],
    }],
  },
  {
    // a warden, his gate, and paper
    id: 'the_requisition',
    beatId: 'the_requisition',
    title: 'My own gate',
    size: 'scene',
    recap: 'The Office requisitions Forgewall\'s bastion, legally. Marshal Rell refuses, legally: whoever wants the Seam under his gate comes through him. He asks you to stand there with him.',
    parts: [{
      zoneId: 'forgewall',
      anchor: { kind: 'hall', leagueId: 'iron_gym' },
      cast: [npc('rell', 'Marshal Rell', 'iron_gym'), you(2.4), { kind: 'prop', id: 'paper', model: 'name_card', at: [0, 0.05, 0.05], yaw: 0, scale: 2, held: { by: 'rell', hand: 'right', tilt: -0.3 } }],
      shots: [
        { cam: twoShot(-1, 2.4), lead: 600, say: [{ who: 'rell', beat: 0, mood: 'stern' }], do: [{ a: 'clip', who: 'rell', clip: 'hand_over', t: 500 }, { a: 'music', theme: 'forge', stems: { base: 0.6 }, ms: 1500 }] },
        { cam: overYou('rell', -1, 2.4), say: [{ who: 'rell', beat: 1, mood: 'neutral' }], do: [{ a: 'show', who: 'paper', on: false, fromEnd: true, t: 200 }] },
        { cam: face('rell', -1, 0.3), say: [{ who: 'rell', beat: 2, mood: 'stern' }] },
        { cam: { from: { pos: [-1.6, 0.8, 4.0], look: { on: 'rell', at: 'head', off: [0, -0.2, 0] }, fov: 34 }, to: { pos: [-1.4, 0.85, 3.5], look: { on: 'rell', at: 'head', off: [0, -0.15, 0] }, fov: 32 }, ease: 'out' }, say: [{ who: 'rell', beat: 3, mood: 'neutral' }], do: [{ a: 'clip', who: 'rell', clip: 'talk_b', line: 0 }] },
      ],
    }],
  },
  {
    // Rell alone in the gate, the town watching, a man with paper
    id: 'siege_of_forgewall',
    beatId: 'siege_of_forgewall',
    title: 'The old way',
    size: 'film',
    recap: 'Assessor Hollis comes to take the bastion, in the open, with the whole town watching. The Marshal declines. Whoever is standing at the end holds the gate.',
    parts: [{
      zoneId: 'forgewall',
      anchor: { kind: 'npc', id: 'forgewall.assessor_hollis' },
      time: 0.74,
      weather: 'none',
      cast: [
        npc('hollis', 'Assessor Bram Hollis', 'forgewall.assessor_hollis'), you(3.0, 0.7),
        { kind: 'person', id: 'rell', name: 'Marshal Rell', npc: 'iron_gym', at: [-0.8, 0, 3.3], yaw: Math.PI },
        { kind: 'crowd', id: 'town', looks: TOWN, count: 14, at: [0, 0, 7.4], area: [5.5, 1.7], face: [0, 0, 0] },
        { kind: 'prop', id: 'paper', model: 'name_card', at: [0, 0.05, 0.05], yaw: 0, scale: 2, held: { by: 'hollis', hand: 'right', tilt: -0.3 } },
      ],
      shots: [
        {
          ms: 6000, lead: 6000, open: 'fade', fadeMs: 1000,
          cam: { from: { pos: [5.6, 3.6, -3.4], look: [-0.4, 1.2, 4.4], fov: 42 }, to: { pos: [2.9, 1.7, -2.4], look: [-0.4, 1.3, 4.6], fov: 38 }, ease: 'inOut' },
          do: [{ a: 'music', theme: 'forge', stems: { base: 0.7, threat: 0.4 }, ms: 2200 }, { a: 'mood', who: 'rell', mood: 'stern' }, { a: 'mood', who: 'you', mood: 'stern' }],
        },
        { cam: { from: { pos: [-0.05, 1.6, 4.4], look: { on: 'hollis', at: 'head', off: [0, -0.12, 0] }, fov: 34 }, to: { pos: [-0.05, 1.55, 3.9], look: { on: 'hollis', at: 'head', off: [0, -0.12, 0] }, fov: 33 }, ease: 'linear' }, say: [{ who: 'hollis', beat: 0, mood: 'neutral' }], do: [{ a: 'clip', who: 'hollis', clip: 'hand_over', line: 0, t: 1800 }] },
        { cam: face('hollis', 1, 0.3), say: [{ who: 'hollis', beat: 1, mood: 'sad' }] },
        {
          // Rell says nothing at all
          ms: 3200,
          cam: { from: { pos: { on: 'rell', at: 'head', off: [0.5, 0, -1.9] }, look: { on: 'rell', at: 'head' }, fov: 27 }, to: { pos: { on: 'rell', at: 'head', off: [0.4, 0, -1.6] }, look: { on: 'rell', at: 'head' }, fov: 26 }, ease: 'linear' },
          do: [{ a: 'hush', to: 0.2, ms: 900 }, { a: 'look', who: 'rell', at: { on: 'hollis', at: 'head' } }],
        },
        {
          ms: 5200, lead: 700,
          cam: { from: { pos: [4.4, 1.1, 1.4], look: [0, 1.15, 1.9], fov: 40 }, to: { pos: [4.0, 1.2, 1.5], look: [0, 1.15, 1.9], fov: 38 }, ease: 'linear' },
          say: [{ who: 'hollis', beat: 2, mood: 'stern' }],
          do: [{ a: 'walk', who: 'you', to: [0.1, 0, 2.6], t: 900, ms: 1100 }, { a: 'face', who: 'you', toward: { on: 'hollis' }, ms: 300, t: 2050 }, { a: 'hush', to: 1, ms: 600, t: 900 }, { a: 'music', theme: 'battle', stems: { threat: 0.7 }, ms: 1200, t: 2600 }],
        },
      ],
    }],
  },
  {
    id: 'sable_beside',
    beatId: 'sable_beside',
    title: 'Beside you',
    size: 'talk',
    recap: 'Sable walks with you now. Next is Skyrend: the Wardens have waited forty years for someone to get this far.',
    parts: [{
      zoneId: 'siege_route',
      anchor: { kind: 'npc', id: 'siege_route.sable' },
      time: 0.79,
      weather: 'none',
      cast: [sableNpc('siege_route.sable', [0, 0, 0], 0.35), { kind: 'player', id: 'you', at: [1.0, 0, 0.1], yaw: -0.2 }],
      shots: [
        { cam: { from: { pos: [2.2, 1.4, 4.6], look: [0.4, 1.2, 0], fov: 34 }, to: { pos: [1.8, 1.4, 4.2], look: [0.4, 1.2, 0], fov: 34 }, ease: 'linear' }, lead: 900, say: [{ who: 'sable', beat: 0, mood: 'worried' }], do: [{ a: 'music', theme: 'forge', stems: { biome: 0.7 }, ms: 1500 }], hold: 'page' },
        { cam: face('sable', -1), say: [{ who: 'sable', beat: 1, mood: 'glad' }], do: [{ a: 'look', who: 'sable', at: { on: 'you', at: 'head' } }], hold: 'page' },
      ],
    }],
  },
];

/** What is said after the four fights of the act. */
export const ACT2_AFTER: readonly SceneDef[] = [
  {
    id: 'sable_refuses_after',
    beatId: 'sable_refuses',
    phase: 'after',
    title: 'No',
    size: 'talk',
    recap: 'Sable sends you to Marrowdig: go and tell sixty-one rescued miners about the pylons.',
    parts: [{
      zoneId: 'deepcut_route',
      anchor: { kind: 'player' },
      time: 0.77,
      weather: 'none',
      cast: facing('sable', 'Sable', 'deepcut_route.sable'),
      shots: [
        { cam: overBack('sable'), say: [{ who: 'sable', after: 0, mood: 'sad' }], hold: 'page' },
        { cam: closeBack('sable'), say: [{ who: 'sable', after: 1, mood: 'stern' }], hold: 'page' },
      ],
    }],
  },
  {
    // the whole confession: a token on a line, and a lens held out
    id: 'sables_turn_after',
    beatId: 'sables_turn',
    phase: 'after',
    title: 'I read it',
    size: 'film',
    recap: 'Sable laid the brass token on the line of the second draw, and gave you the lens off their wrist: the Majin Band. Point it at something that won\'t come apart.',
    parts: [{
      zoneId: 'umbral_observatory',
      anchor: { kind: 'npc', id: 'umbral_observatory.sable' },
      time: 0.805,
      weather: 'none',
      cast: [
        sableNpc('umbral_observatory.sable'), you(2.4),
        { kind: 'prop', id: 'ledger', model: 'ledger_lectern', at: [-0.8, 0, 0.7], yaw: -0.4 },
        { kind: 'prop', id: 'token', model: 'assay_token', at: [0, 0, 0], yaw: 0, hidden: true, on: { prop: 'ledger', part: 'page' } },
        { kind: 'prop', id: 'lens', model: 'field_lens', at: [0, 0.05, 0.05], yaw: 0, hidden: true, held: { by: 'sable', hand: 'right' } },
      ],
      shots: [
        {
          ms: 4600, open: 'fade', fadeMs: 900,
          cam: { from: { pos: [2.4, 1.4, 3.2], look: { on: 'sable', at: 'chest' }, fov: 32 }, to: { pos: [1.6, 1.4, 2.6], look: { on: 'sable', at: 'chest', off: [-0.2, 0.1, 0.2] }, fov: 30 }, ease: 'inOut' },
          do: [{ a: 'grade', exposure: 1.3, vignette: 0.34 }, { a: 'mood', who: 'sable', mood: 'sad' }, { a: 'face', who: 'sable', toward: { on: 'ledger' }, ms: 1200, t: 900 }, { a: 'look', who: 'sable', at: { on: 'ledger', off: [0, 1.05, 0] }, t: 900 }, { a: 'clip', who: 'sable', clip: 'hand_over', t: 2600 }, { a: 'music', theme: 'shrine', stems: { night: 0.8 }, ms: 1800 }],
        },
        {
          // the token on the line
          ms: 4200, lead: 1700,
          cam: { from: { pos: { on: 'ledger', off: [0.55, 1.75, 0.75] }, look: { on: 'ledger', off: [0.1, 1.07, 0.05] }, fov: 30 }, to: { pos: { on: 'ledger', off: [0.4, 1.6, 0.55] }, look: { on: 'ledger', off: [0.1, 1.07, 0.05] }, fov: 26 }, ease: 'out' },
          say: [{ who: 'sable', after: 1, mood: 'sad', over: true }],
          do: [{ a: 'show', who: 'token', on: true, t: 300 }, { a: 'sfx', id: 'ui_toast', t: 300 }, { a: 'hush', to: 0.3, ms: 900 }],
        },
        { cam: face('sable', 1, 0.4), lead: 900, say: [{ who: 'sable', after: 2, mood: 'sad' }], do: [{ a: 'face', who: 'sable', toward: 0, ms: 900 }, { a: 'look', who: 'sable', at: null }, { a: 'hush', to: 1, ms: 2500 }] },
        {
          ms: 2600,
          cam: { from: { pos: [1.5, 1.3, 2.1], look: { on: 'sable', at: 'chest', off: [-0.2, 0.05, 0.3] }, fov: 32 }, to: { pos: [1.3, 1.25, 1.8], look: { on: 'sable', at: 'chest', off: [-0.2, 0.05, 0.4] }, fov: 29 }, ease: 'out' },
          do: [{ a: 'show', who: 'lens', on: true }, { a: 'clip', who: 'sable', clip: 'hand_over', t: 100 }],
        },
        { cam: overYou('sable', 1, 2.4), say: [{ who: 'sable', after: 4, mood: 'neutral' }], do: [{ a: 'clip', who: 'sable', clip: 'hand_over' }] },
        { cam: face('sable', 1, 0.2), say: [{ who: 'sable', after: 5, mood: 'worried' }], do: [{ a: 'show', who: 'lens', on: false, t: 500 }] },
        {
          ms: 4400, close: 'fade', fadeMs: 1200,
          cam: { from: { pos: [2.6, 1.5, 4.3], look: [-0.2, 1.1, 0.6], fov: 34 }, to: { pos: [3.8, 2.7, 6.6], look: [-0.4, 1.0, 0.4], fov: 36 }, ease: 'in' },
          do: [{ a: 'walk', who: 'sable', to: [3.5, 0, -4], t: 900 }, { a: 'stinger', id: 'ui_stinger_beat', t: 200 }],
        },
      ],
    }],
  },
  {
    id: 'escorted_out_after',
    beatId: 'escorted_out',
    phase: 'after',
    title: 'The procedure',
    size: 'talk',
    recap: 'Reeve tells you the Comptroller wants Forgewall\'s bastion, and that Marshal Rell has refused her.',
    parts: [{
      zoneId: 'umbral_observatory',
      anchor: { kind: 'player' },
      time: 0.805,
      weather: 'none',
      cast: facing('reeve', 'Assessor Tamsin Reeve', 'umbral_observatory.assessor_reeve'),
      shots: [
        { cam: overBack('reeve'), say: [{ who: 'reeve', after: 0, mood: 'glad' }], hold: 'page' },
        { cam: closeBack('reeve'), say: [{ who: 'reeve', after: 1, mood: 'worried' }], hold: 'page' },
      ],
    }],
  },
  {
    id: 'siege_of_forgewall_after',
    beatId: 'siege_of_forgewall',
    phase: 'after',
    title: 'The gate held',
    size: 'scene',
    recap: 'The gate held, with the town watching. Sable stepped out of the crowd without the coat and stood beside you.',
    parts: [{
      zoneId: 'forgewall',
      anchor: { kind: 'npc', id: 'forgewall.assessor_hollis' },
      time: 0.77,
      weather: 'none',
      cast: [
        npc('hollis', 'Assessor Bram Hollis', 'forgewall.assessor_hollis'), you(2.6, 0.1),
        { kind: 'person', id: 'rell', name: 'Marshal Rell', npc: 'iron_gym', at: [-1.2, 0, 3.2], yaw: Math.PI },
        { kind: 'person', id: 'sable', name: 'Sable', npc: 'siege_route.sable', at: [3.0, 0, 6.6], yaw: Math.PI },
        { kind: 'crowd', id: 'town', looks: TOWN, count: 14, at: [0, 0, 7.6], area: [5.5, 1.5], face: [0, 0, 0] },
      ],
      shots: [
        {
          ms: 5200,
          cam: { from: { pos: [1.8, 1.5, -1.8], look: [1.6, 1.25, 5], fov: 38 }, to: { pos: [1.2, 1.45, -1.0], look: [0.5, 1.25, 2.8], fov: 33 }, ease: 'inOut' },
          do: [{ a: 'grade', exposure: 1.3, vignette: 0.34 }, { a: 'music', theme: 'forge', stems: { base: 0.6, biome: 0.8 }, ms: 1500 }, { a: 'walk', who: 'sable', to: [1.05, 0, 2.7], t: 500, ms: 3000 }, { a: 'look', who: 'you', at: { on: 'sable', at: 'head' }, t: 2400 }, { a: 'mood', who: 'you', mood: 'glad', t: 3200 }],
        },
        { cam: overYou('hollis', 1, 2.6), say: [{ who: 'hollis', after: 1, mood: 'neutral' }], do: [{ a: 'look', who: 'you', at: null }] },
        { cam: face('hollis', 1), say: [{ who: 'hollis', after: 2, mood: 'glad' }], do: [{ a: 'clip', who: 'hollis', clip: 'bow', fromEnd: true, t: 1500 }] },
        {
          ms: 3800, close: 'fade', fadeMs: 900,
          cam: { from: { pos: [1.4, 1.5, -1.6], look: [0, 1.3, 3.2], fov: 34 }, to: { pos: [2.4, 3.4, -4.4], look: [0, 1.1, 4.2], fov: 38 }, ease: 'in' },
          do: [{ a: 'show', who: 'hollis', on: false }, { a: 'clip', who: 'town_2', clip: 'cheer', t: 300 }, { a: 'clip', who: 'town_5', clip: 'cheer', t: 600 }, { a: 'clip', who: 'town_9', clip: 'wave', t: 500 }, { a: 'stinger', id: 'ui_stinger_beat', t: 200 }],
        },
      ],
    }],
  },
];

