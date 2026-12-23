/** Act I, The Thinning (SPEC §3.23), in story order. Positions are local to each part's anchor: right, up, forward (m). */
import { face, letGo, medium, npc, overThem, overYou, twoShot, you } from './shots';
import type { CastMember, SceneDef, ShotCam } from './types';

/** A hedge of `n` lengths across the view, centred, `back` metres behind the anchor. */
const hedge = (n: number, back: number): CastMember[] => [
  ...Array.from({ length: n }, (_, i): CastMember => ({ kind: 'prop', id: `hedge_${i}`, model: 'hedgerow', at: [(i - (n - 1) / 2) * 5.8, 0, -back], yaw: 0 })),
  { kind: 'prop', id: 'hedge_l', model: 'hedgerow_end', at: [(n / 2) * 5.8 + 0.8, 0, -back], yaw: 0 },
  { kind: 'prop', id: 'hedge_r', model: 'hedgerow_end', at: [-(n / 2) * 5.8 - 0.8, 0, -back], yaw: Math.PI },
];

/** Along the hedge on Ash Route, seen twice: alive, and after. The same lens both times. */
const ALONG_THE_HEDGE: ShotCam = {
  from: { pos: [5.0, 1.0, -2.2], look: [-2.5, 1.15, -4.9], fov: 38 },
  to: { pos: [4.0, 1.05, -2.2], look: [-3.5, 1.15, -4.9], fov: 38 },
  ease: 'linear',
};

export const ACT1_SCENES: readonly SceneDef[] = [
  {
    // an account that already has its partner (made before the opening, or by a script) hears Wynn out in the square
    id: 'first_witness',
    beatId: 'first_witness',
    title: 'The twelfth Attestor',
    size: 'talk',
    recap: 'Prof. Wynn gave you the Attestor: a second place for the world to be remembered in. Walk the eight badges and record what you meet.',
    parts: [{
      zoneId: 'mirevale',
      anchor: { kind: 'npc', id: 'mirevale.wynn' },
      time: 0.72,
      weather: 'none',
      cast: [
        npc('wynn', 'Prof. Wynn', 'mirevale.wynn'), you(),
        { kind: 'prop', id: 'attestor', model: 'attestor', at: [0, 0.04, 0.03], yaw: 0, hidden: true, held: { by: 'wynn', hand: 'right', tilt: -0.5 } },
      ],
      shots: [
        { cam: twoShot(-1), say: [{ who: 'wynn', beat: 0, mood: 'glad' }], hold: 'page' },
        { cam: medium('wynn', -1), say: [{ who: 'wynn', beat: 1 }], do: [{ a: 'show', who: 'attestor', on: true, t: 500 }, { a: 'clip', who: 'wynn', clip: 'hand_over', loop: true }], hold: 'page' },
        { cam: face('wynn', -1), say: [{ who: 'wynn', beat: 2, mood: 'worried' }], do: [{ a: 'show', who: 'attestor', on: false }, { a: 'clip', who: 'wynn', clip: 'idle' }], hold: 'page' },
        { cam: overThem(-1), say: [{ who: 'wynn', beat: 3, mood: 'glad' }], do: [{ a: 'mood', who: 'you', mood: 'glad', t: 5200 }], hold: 'page' },
        { cam: letGo(-1), say: [{ who: 'wynn', beat: 4, mood: 'stern' }], hold: 'page' },
      ],
    }],
  },
  {
    id: 'mire_rival',
    beatId: 'mire_rival',
    title: 'The rival',
    size: 'scene',
    recap: 'Sable from Cinderhold catches Ewamon for the Office of Provision and is paid by the head. They want to race you to the first badge.',
    parts: [{
      zoneId: 'mire_route',
      anchor: { kind: 'npc', id: 'mire_route.sable' },
      time: 0.77,
      weather: 'none',
      harvest: 0,
      cast: [
        npc('sable', 'Sable', 'mire_route.sable'),
        you(2.4),
        { kind: 'creature', id: 'coalette', species: 'coalette', at: [-1.0, 0, 0.35], yaw: 0.2 },
      ],
      shots: [
        {
          // waiting on the road in the evening light
          ms: 3400, lead: 900,
          cam: { from: { pos: [3.5, 1.35, 5.3], look: [-0.7, 1.15, 0.5], fov: 38 }, to: { pos: [2.9, 1.3, 4.7], look: [-0.6, 1.1, 0.5], fov: 37 }, ease: 'out' },
          say: [{ who: 'sable', beat: 0, mood: 'glad' }],
          do: [
            { a: 'music', theme: 'grove', stems: { base: 0.8, biome: 0.6 }, ms: 1200 },
            { a: 'clip', who: 'coalette', clip: 'celebrate', t: 700 },
          ],
        },
        { cam: overYou('sable', 1, 2.4), say: [{ who: 'sable', beat: 1, mood: 'neutral' }], do: [{ a: 'clip', who: 'sable', clip: 'talk_b', line: 0 }] },
        { cam: overThem(1, 2.4), ms: 1700, do: [{ a: 'mood', who: 'you', mood: 'worried' }, { a: 'look', who: 'you', at: { on: 'coalette', at: 'chest' }, t: 500 }] },
        { cam: face('sable', 1), say: [{ who: 'sable', beat: 2, mood: 'worried' }], do: [{ a: 'look', who: 'you', at: null }] },
        {
          // from below, the partner at their heel: a challenge
          cam: { from: { pos: [1.5, 0.62, 2.55], look: [-0.42, 0.88, 0.1], fov: 43 }, to: { pos: [1.42, 0.6, 2.45], look: [-0.4, 0.9, 0.1], fov: 43 }, ease: 'out' },
          say: [{ who: 'sable', beat: 3, mood: 'glad' }],
          do: [{ a: 'clip', who: 'sable', clip: 'point', line: 0, t: 200 }, { a: 'clip', who: 'coalette', clip: 'celebrate', line: 0, t: 1500 }, { a: 'music', theme: 'battle', stems: { threat: 0.5 }, ms: 900 }],
        },
      ],
    }],
  },
  {
    id: 'grove_stone',
    beatId: 'grove_stone',
    title: 'Two-thirds',
    size: 'talk',
    recap: 'Mira measures the noon light against an old stone. It is two-thirds of what it was twenty years ago, and nobody knows why.',
    parts: [{
      zoneId: 'mirevale',
      anchor: { kind: 'hall', leagueId: 'verdant_gym' },
      cast: [
        npc('mira', 'Mira Thornwell', 'verdant_gym'),
        you(2.2),
        { kind: 'prop', id: 'stone', model: 'grove_stone', at: [-2.0, 0, -0.2], yaw: -0.9 },
      ],
      shots: [
        { cam: twoShot(1, 2.2), say: [{ who: 'mira', beat: 0, mood: 'neutral' }], hold: 'page' },
        {
          // she shows it, then the dial has the picture to itself
          cam: { from: { pos: [0.75, 1.45, 2.0], look: [-1.25, 0.95, -0.15], fov: 44 }, to: { pos: [-0.65, 1.35, 1.0], look: { on: 'stone', off: [0.1, 0.8, 0.1] }, fov: 37 }, ease: 'inOut' },
          say: [{ who: 'mira', beat: 1 }],
          do: [{ a: 'face', who: 'mira', toward: { on: 'stone' } }, { a: 'clip', who: 'mira', clip: 'point', t: 200 }, { a: 'look', who: 'you', at: { on: 'stone', off: [0, 1.2, 0] } }],
          hold: 'page',
        },
        { cam: face('mira', 1), say: [{ who: 'mira', beat: 2, mood: 'worried' }], do: [{ a: 'face', who: 'mira', toward: 0, ms: 0 }, { a: 'look', who: 'you', at: null }, { a: 'clip', who: 'mira', clip: 'idle' }, { a: 'look', who: 'mira', at: [1.6, 3.4, 2.4], line: 0, t: 1700 }, { a: 'look', who: 'mira', at: null, line: 0, t: 4300 }], hold: 'page' },
        { cam: overYou('mira', 1, 2.2), say: [{ who: 'mira', beat: 3, mood: 'stern' }], hold: 'page' },
      ],
    }],
  },
  {
    id: 'bloom_after',
    beatId: 'bloom_after',
    title: 'The Bloom Badge',
    size: 'talk',
    recap: 'You hold the Bloom Badge. Mira sends you east to the Office station at Cinderhold to ask about the light.',
    parts: [{
      zoneId: 'mirevale',
      anchor: { kind: 'hall', leagueId: 'verdant_gym' },
      cast: [npc('mira', 'Mira Thornwell', 'verdant_gym'), you()],
      shots: [
        { cam: overYou('mira', 1), say: [{ who: 'mira', beat: 0, mood: 'glad' }], do: [{ a: 'clip', who: 'mira', clip: 'hand_over', t: 200 }, { a: 'stinger', id: 'ui_stinger_beat' }], hold: 'page' },
        { cam: twoShot(1), say: [{ who: 'mira', beat: 1, mood: 'neutral' }], hold: 'page' },
        { cam: face('mira', 1), say: [{ who: 'mira', beat: 2, mood: 'worried' }], hold: 'page' },
      ],
    }],
  },
  {
    // Reeve chats while the colour drains from everything behind her. She never turns round.
    id: 'first_harvest',
    beatId: 'first_harvest',
    title: 'A settled Seam',
    size: 'film',
    recap: 'Assessor Reeve closed a Seam in front of you. Cinderhold has its grain for the winter, and the hedge on Ash Route has lost its bark, its leaves and its shadow.',
    parts: [{
      zoneId: 'ash_route',
      anchor: { kind: 'npc', id: 'ash_route.assessor_reeve' },
      time: 0.752,
      weather: 'none',
      harvest: 0,
      cast: [
        npc('reeve', 'Assessor Tamsin Reeve', 'ash_route.assessor_reeve'), you(2.5), ...hedge(3, 5),
        { kind: 'prop', id: 'leaflet', model: 'name_card', at: [0, 0.05, 0.05], yaw: 0, scale: 2, hidden: true, held: { by: 'reeve', hand: 'right', tilt: -0.6 } },
      ],
      shots: [
        {
          // the hedge, alive: remember it
          open: 'fade', fadeMs: 700, ms: 3600,
          cam: ALONG_THE_HEDGE,
          do: [{ a: 'music', theme: 'cinder', stems: { base: 0.5, biome: 0.7 }, ms: 1800 }, { a: 'fx', fx: 'motes', at: [1.5, 0.4, -4.4], color: '#d8f0a8', scale: 2 }],
        },
        {
          cam: { from: { pos: [4.2, 1.5, 5.2], look: [-0.6, 1.1, 0.6], fov: 36 }, to: { pos: [3.5, 1.45, 4.7], look: [-0.5, 1.1, 0.5], fov: 36 }, ease: 'linear' },
          say: [{ who: 'reeve', beat: 0, mood: 'glad' }],
        },
        { cam: overYou('reeve', 1, 2.5), say: [{ who: 'reeve', beat: 1, mood: 'neutral' }], do: [{ a: 'clip', who: 'reeve', clip: 'talk_a', line: 0 }] },
        {
          // the wave comes down the hedge from its far end and passes behind her: she is sharp and cheerful, the hedge is going
          ms: 8200,
          cam: { from: { pos: [0.95, 1.42, 2.7], look: [-3.7, 1.15, -5.0], fov: 37 }, to: { pos: [0.8, 1.4, 2.2], look: [-3.3, 1.15, -5.0], fov: 35 }, ease: 'linear' },
          do: [
            { a: 'mood', who: 'reeve', mood: 'glad' },
            { a: 'look', who: 'reeve', at: { on: 'you', at: 'head' } },
            { a: 'grey', to: 2, at: [-10.5, 0, -5], ms: 24_000, t: 700 },
            { a: 'hush', to: 0, ms: 5200, t: 900 },
            { a: 'stinger', id: 'ui_stinger_thinning', t: 1800 },
          ],
        },
        {
          // the same hedge through the same lens
          ms: 3600,
          cam: ALONG_THE_HEDGE,
          do: [{ a: 'fx', fx: 'dust', at: [1.0, 0.6, -4.4], color: '#b8b8b8', t: 400 }],
        },
        { cam: overThem(1, 2.5), ms: 2400, do: [{ a: 'mood', who: 'you', mood: 'shocked' }, { a: 'look', who: 'you', at: [-2.5, 1.2, -5] }, { a: 'grade', exposure: 1.25, vignette: 0.32, ms: 6000 }] },
        {
          cam: medium('reeve', 1),
          say: [{ who: 'reeve', beat: 3, mood: 'glad' }],
          do: [
            { a: 'look', who: 'you', at: null },
            { a: 'show', who: 'leaflet', on: true, line: 0, t: 5300 },
            { a: 'clip', who: 'reeve', clip: 'hand_over', loop: true, line: 0, t: 4800 },
          ],
        },
        {
          ms: 5600, lead: 500, close: 'fade', fadeMs: 900,
          cam: { from: { pos: [1.6, 1.6, 4.4], look: [-0.4, 1.2, -0.8], fov: 36 }, to: { pos: [3.4, 4.6, 9.4], look: [-0.6, 0.8, -2.4], fov: 38 }, ease: 'in' },
          say: [{ who: 'reeve', beat: 4, mood: 'neutral' }],
          // the last of the colour goes on the cut
          do: [{ a: 'grey', to: 2, at: [-10.5, 0, -5], ms: 1 }, { a: 'release' }, { a: 'show', who: 'leaflet', on: false }, { a: 'clip', who: 'reeve', clip: 'idle' }, { a: 'look', who: 'you', at: [-1, 1.0, -5], t: 2600 }, { a: 'walk', who: 'reeve', to: [6.5, 0, -1.6], t: 2100 }],
        },
      ],
    }],
  },
  {
    id: 'forge_gratitude',
    beatId: 'forge_gratitude',
    title: 'Read the names',
    size: 'talk',
    recap: 'Karn owes his forge to the Office, and his town its lives: four thousand one hundred names from the Grey Year. The ledger is public. Go and read it first.',
    parts: [{
      zoneId: 'cinderhold',
      anchor: { kind: 'hall', leagueId: 'blaze_gym' },
      cast: [npc('karn', 'Karn Emberlitt', 'blaze_gym'), you(2.3), { kind: 'prop', id: 'names', model: 'grey_year_memorial', at: [-2.7, 0, -0.3], yaw: -0.9 }],
      shots: [
        { cam: twoShot(1, 2.3), say: [{ who: 'karn', beat: 0, mood: 'neutral' }], hold: 'page' },
        {
          cam: { from: { pos: [-0.2, 1.45, 1.75], look: { on: 'names', off: [0, 1.05, 0] }, fov: 42 }, to: { pos: [-1.1, 1.4, 1.0], look: { on: 'names', off: [-0.2, 1.35, 0.3] }, fov: 34 }, ease: 'inOut' },
          say: [{ who: 'karn', beat: 1, mood: 'sad' }],
          do: [{ a: 'face', who: 'karn', toward: { on: 'names' } }, { a: 'look', who: 'you', at: { on: 'names', off: [0, 1.2, 0] } }],
          hold: 'page',
        },
        { cam: face('karn', 1), say: [{ who: 'karn', beat: 2, mood: 'worried' }], do: [{ a: 'face', who: 'karn', toward: 0 }, { a: 'look', who: 'you', at: null }], hold: 'page' },
        { cam: overYou('karn', 1, 2.3), say: [{ who: 'karn', beat: 3, mood: 'stern' }], do: [{ a: 'clip', who: 'karn', clip: 'talk_b', line: 0 }], hold: 'page' },
      ],
    }],
  },
  {
    id: 'sable_livery',
    beatId: 'sable_livery',
    title: "It's a coat",
    size: 'scene',
    recap: "Sable wears the grey coat now. It keeps their brother Teo's bed in the hospital in Solenne.",
    parts: [{
      zoneId: 'tide_route',
      anchor: { kind: 'npc', id: 'tide_route.sable' },
      time: 0.76,
      weather: 'none',
      cast: [npc('sable', 'Sable', 'tide_route.sable'), you(2.6)],
      shots: [
        {
          // their back first: the coat before the face
          ms: 4200, lead: 2300,
          cam: { from: { pos: [-1.0, 1.05, 3.0], look: { on: 'sable', at: 'chest', off: [0, 0.02, 0] }, fov: 34 }, to: { pos: [-0.85, 1.3, 2.6], look: { on: 'sable', at: 'head', off: [0, -0.2, 0] }, fov: 33 }, ease: 'inOut' },
          say: [{ who: 'sable', beat: 0, mood: 'stern' }],
          do: [{ a: 'place', who: 'sable', at: [0, 0, 0], yaw: Math.PI }, { a: 'face', who: 'sable', toward: 0, ms: 700, t: 1500 }, { a: 'music', theme: 'salt', stems: { base: 0.5, night: 0.6 }, ms: 1500 }],
        },
        { cam: face('sable', -1), say: [{ who: 'sable', beat: 1, mood: 'sad' }], do: [{ a: 'look', who: 'sable', at: [-1.5, 0.8, 2.0] }, { a: 'look', who: 'sable', at: null, fromEnd: true, t: 1900 }] },
        { cam: overThem(-1, 2.6), ms: 1800, do: [{ a: 'mood', who: 'you', mood: 'worried' }] },
        { cam: overYou('sable', -1, 2.6), say: [{ who: 'sable', beat: 2, mood: 'stern' }], do: [{ a: 'clip', who: 'sable', clip: 'talk_b', line: 0 }] },
        {
          cam: { from: { pos: [-1.35, 0.75, 2.5], look: { on: 'sable', at: 'head', off: [0.1, -0.24, 0] }, fov: 35 }, to: { pos: [-1.15, 0.8, 2.15], look: { on: 'sable', at: 'head', off: [0.1, -0.2, 0] }, fov: 34 }, ease: 'out' },
          say: [{ who: 'sable', beat: 3, mood: 'neutral' }],
          do: [{ a: 'clip', who: 'sable', clip: 'point', line: 0, t: 300 }, { a: 'music', theme: 'battle', stems: { threat: 0.5 }, ms: 900 }],
        },
      ],
    }],
  },
  {
    id: 'drowned_harbour',
    beatId: 'drowned_harbour',
    title: 'The chart',
    size: 'scene',
    recap: "Captain Maren's old chart shows no harbour, only a mudflat. The wraithtide at the sunk quay is the last thing that remembers it. Witness it at night.",
    parts: [{
      zoneId: 'saltmourn',
      anchor: { kind: 'npc', id: 'saltmourn.harbourmaster' },
      time: 0.76,
      weather: 'none',
      cast: [npc('maren', 'Captain Maren', 'saltmourn.harbourmaster'), you(2.4), { kind: 'prop', id: 'chart', model: 'old_chart', at: [0, 0.02, 1.1], yaw: Math.PI, hidden: true }],
      shots: [
        { ms: 3800, lead: 900, cam: { from: { pos: [4.4, 1.5, 5.2], look: [-0.3, 1.05, 0.7], fov: 38 }, to: { pos: [3.8, 1.45, 4.7], look: [-0.3, 1.05, 0.8], fov: 38 }, ease: 'inOut' }, say: [{ who: 'maren', beat: 0, mood: 'neutral' }], do: [{ a: 'music', theme: 'salt', stems: { base: 0.6, biome: 0.7 }, ms: 1500 }] },
        {
          // the chart unrolled on the ground between them
          cam: { from: { pos: [2.65, 1.2, 1.85], look: [0, 0.47, 1.0], fov: 47 }, to: { pos: [0.55, 1.45, 1.75], look: [0, -0.1, 1.2], fov: 40 }, ease: 'inOut' },
          say: [{ who: 'maren', beat: 1, mood: 'worried' }],
          do: [
            { a: 'show', who: 'chart', on: true }, { a: 'look', who: 'you', at: { on: 'chart' } }, { a: 'look', who: 'maren', at: { on: 'chart' } },
            { a: 'clip', who: 'maren', clip: 'crouch', loop: true }, { a: 'clip', who: 'you', clip: 'kneel', loop: true },
            { a: 'clip', who: 'maren', clip: 'idle', fromEnd: true, t: 700 }, { a: 'clip', who: 'you', clip: 'idle', fromEnd: true, t: 700 },
          ],
        },
        { cam: overYou('maren', 1, 2.4), say: [{ who: 'maren', beat: 2, mood: 'stern' }], do: [{ a: 'look', who: 'you', at: null }, { a: 'look', who: 'maren', at: null }] },
        { cam: face('maren', 1), say: [{ who: 'maren', beat: 3, mood: 'sad' }] },
      ],
    }],
  },
  {
    id: 'current_after',
    beatId: 'current_after',
    title: 'The Current Badge',
    size: 'talk',
    recap: "You hold the Current Badge. Zia Volt in Stormrook knows how much power the Office buys, and where it goes.",
    parts: [{
      zoneId: 'saltmourn',
      anchor: { kind: 'hall', leagueId: 'tidal_gym' },
      cast: [npc('maren', 'Captain Maren', 'tidal_gym'), you()],
      shots: [
        { cam: overYou('maren', 1), say: [{ who: 'maren', beat: 0, mood: 'glad' }], do: [{ a: 'clip', who: 'maren', clip: 'hand_over', t: 200 }, { a: 'stinger', id: 'ui_stinger_beat' }], hold: 'page' },
        { cam: twoShot(1), say: [{ who: 'maren', beat: 1, mood: 'neutral' }], hold: 'page' },
        { cam: face('maren', 1), say: [{ who: 'maren', beat: 2, mood: 'sad' }], hold: 'page' },
      ],
    }],
  },
];

/** What is said after the two fights with Sable. */
export const ACT1_AFTER: readonly SceneDef[] = [
  {
    id: 'mire_rival_after',
    beatId: 'mire_rival',
    phase: 'after',
    title: 'The rival',
    size: 'talk',
    recap: 'Sable wants to show you the Office station in Cinderhold.',
    parts: [{
      zoneId: 'mire_route',
      anchor: { kind: 'player' },
      time: 0.78,
      weather: 'none',
      cast: [{ kind: 'person', id: 'sable', name: 'Sable', npc: 'mire_route.sable', at: [0, 0, 2.3], yaw: Math.PI }, { kind: 'player', id: 'you', at: [0, 0, 0], yaw: 0 }],
      shots: [
        { cam: { from: { pos: [-3.3, 1.35, 1.2], look: [0, 1.15, 1.2], fov: 34 } }, say: [{ who: 'sable', after: 0, mood: 'worried' }], hold: 'page' },
        { cam: { from: { pos: [-0.8, 1.5, -1.0], look: { on: 'sable', at: 'head' }, fov: 31 }, to: { pos: [-0.75, 1.48, -0.8], look: { on: 'sable', at: 'head' }, fov: 30 }, ease: 'linear' }, say: [{ who: 'sable', after: 1, mood: 'neutral' }], do: [{ a: 'clip', who: 'sable', clip: 'point', t: 300 }], hold: 'page' },
      ],
    }],
  },
  {
    id: 'sable_livery_after',
    beatId: 'sable_livery',
    phase: 'after',
    title: "It's a coat",
    size: 'talk',
    recap: "Sable: ask the Captain in Saltmourn how the town ate before its harbour was provisioned.",
    parts: [{
      zoneId: 'tide_route',
      anchor: { kind: 'player' },
      time: 0.78,
      weather: 'none',
      cast: [{ kind: 'person', id: 'sable', name: 'Sable', npc: 'tide_route.sable', at: [0, 0, 2.3], yaw: Math.PI }, { kind: 'player', id: 'you', at: [0, 0, 0], yaw: 0 }],
      shots: [
        { cam: { from: { pos: [-0.8, 1.5, -1.0], look: { on: 'sable', at: 'head' }, fov: 31 }, to: { pos: [-0.75, 1.48, -0.8], look: { on: 'sable', at: 'head' }, fov: 30 }, ease: 'linear' }, say: [{ who: 'sable', after: 0, mood: 'sad' }], hold: 'page' },
        { cam: { from: { pos: [-3.3, 1.35, 1.2], look: [0, 1.15, 1.2], fov: 34 }, to: { pos: [-3.6, 1.5, 1.0], look: [0, 1.15, 1.2], fov: 34 } }, say: [{ who: 'sable', after: 1, mood: 'stern' }], hold: 'page' },
      ],
    }],
  },
];
