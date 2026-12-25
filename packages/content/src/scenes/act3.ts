/** Act III, What's Left (SPEC §3.23), in story order. Positions are local to each part's anchor: right, up, forward (m). */
import { face, letGo, npc, overThem, overYou, twoShot, wide, you } from './shots';
import type { CastMember, SceneDef } from './types';

const CITY = ['casual_female', 'suit_male', 'old_classy_male', 'casual_male', 'doctor_female_young', 'casual2_female', 'kimono_male', 'cowboy_female', 'old_classy_female'] as const;
const person = (id: string, name: string, npcId: string, at: CastMember['at'], yaw: number): CastMember => ({ kind: 'person', id, name, npc: npcId, at, yaw });
/** The hedge of Mire Route behind whoever stands on the anchor. */
const HEDGE: readonly CastMember[] = [-1, 0, 1].map((i) => ({ kind: 'prop', id: `hedge_${i + 1}`, model: 'hedgerow', at: [i * 5.8, 0, -4.2], yaw: 0 }));

export const ACT3_SCENES: readonly SceneDef[] = [
  {
    id: 'star_counts',
    beatId: 'star_counts',
    title: 'Counting the sky',
    size: 'talk',
    recap: 'Three hundred years of star charts, each with fewer stars. The Wardens\' answer to the Office was a record: the Attestors. You are one of them.',
    parts: [{
      zoneId: 'skyrend',
      anchor: { kind: 'hall', leagueId: 'draco_gym' },
      cast: [npc('sylvane', 'Sylvane', 'draco_gym'), you()],
      shots: [
        { cam: twoShot(1), say: [{ who: 'sylvane', beat: 0, mood: 'neutral' }], hold: 'page' },
        { cam: overYou('sylvane', 1), say: [{ who: 'sylvane', beat: 1, mood: 'worried' }], do: [{ a: 'clip', who: 'sylvane', clip: 'talk_a', line: 0 }], hold: 'page' },
        { cam: overThem(1), say: [{ who: 'sylvane', beat: 2, mood: 'glad' }], do: [{ a: 'look', who: 'you', at: { on: 'you', at: 'chest', off: [0, -0.1, -0.5] }, fromEnd: true, t: 1900 }, { a: 'look', who: 'you', at: null, fromEnd: true, t: 500 }], hold: 'page' },
        { cam: face('sylvane', 1), say: [{ who: 'sylvane', beat: 3, mood: 'stern' }], hold: 'page' },
        { cam: letGo(1), say: [{ who: 'sylvane', beat: 4, mood: 'worried' }], do: [{ a: 'clip', who: 'sylvane', clip: 'look_up', t: 300 }], hold: 'page' },
      ],
    }],
  },
  {
    id: 'shrine_of_first_night',
    beatId: 'shrine_of_first_night',
    title: 'The first night',
    size: 'talk',
    recap: 'At the oldest shrine the Wardens recorded the first dark there ever was, Noxmyth. When a holder has witnessed enough, it comes to be counted.',
    parts: [{
      zoneId: 'eclipse_shrine',
      anchor: { kind: 'npc', id: 'eclipse_shrine.shrinekeeper' },
      time: 0.82,
      weather: 'none',
      cast: [npc('keeper', 'the Shrinekeeper', 'eclipse_shrine.shrinekeeper'), you()],
      shots: [
        { cam: wide(-1), say: [{ who: 'keeper', beat: 0, mood: 'neutral' }], do: [{ a: 'grade', exposure: 1.2, vignette: 0.32 }, { a: 'music', theme: 'shrine', stems: { night: 0.8 }, ms: 1800 }], hold: 'page' },
        { cam: overYou('keeper', -1), say: [{ who: 'keeper', beat: 1, mood: 'worried' }], do: [{ a: 'clip', who: 'keeper', clip: 'look_up', line: 0, t: 600 }], hold: 'page' },
        { cam: face('keeper', -1), say: [{ who: 'keeper', beat: 2, mood: 'neutral' }], hold: 'page' },
        { cam: letGo(-1), say: [{ who: 'keeper', beat: 3, mood: 'glad' }], do: [{ a: 'clip', who: 'keeper', clip: 'bow', fromEnd: true, t: 1700 }], hold: 'page' },
      ],
    }],
  },
  {
    // a public notice, read to a public
    id: 'permanence_notice',
    beatId: 'permanence_notice',
    title: 'Thirty days',
    size: 'scene',
    recap: 'Varn gives thirty days\' notice of the Permanence Provision: she will spend the name the world is held by, so that Ewa never needs a holder again.',
    parts: [{
      zoneId: 'solenne',
      anchor: { kind: 'npc', id: 'solenne.comptroller_varn' },
      time: 0.77,
      weather: 'none',
      cast: [
        npc('varn', 'Comptroller Odile Varn', 'solenne.comptroller_varn'), you(4.4, -1.6),
        { kind: 'crowd', id: 'city', looks: CITY, count: 16, at: [0, 0, 5.6], area: [4.6, 1.9], face: [0, 0, 0] },
        { kind: 'prop', id: 'ledger', model: 'ledger_lectern', at: [0.1, 0, 0.75], yaw: Math.PI },
        { kind: 'prop', id: 'card', model: 'name_card', at: [0, 0.05, 0.05], yaw: Math.PI, hidden: true, held: { by: 'varn', hand: 'right', tilt: -0.6 } },
      ],
      shots: [
        {
          ms: 5200, lead: 1400, open: 'fade',
          cam: { from: { pos: [3.6, 2.6, 9.4], look: [0, 1.2, 0.4], fov: 40 }, to: { pos: [2.2, 2.0, 7.6], look: [0, 1.3, 0.2], fov: 36 }, ease: 'inOut' },
          say: [{ who: 'varn', beat: 0, mood: 'neutral' }],
          do: [{ a: 'grade', exposure: 0.86, vignette: 0.3 }, { a: 'music', theme: 'capital', stems: { base: 0.6 }, ms: 1800 }],
        },
        { cam: face('varn', 1, 0.3), say: [{ who: 'varn', beat: 1, mood: 'sad' }] },
        { cam: { from: { pos: [1.9, 1.95, 3.0], look: { on: 'varn', at: 'head', off: [0, -0.22, 0] }, fov: 32 }, to: { pos: [1.6, 1.85, 2.6], look: { on: 'varn', at: 'head', off: [0, -0.18, 0] }, fov: 31 }, ease: 'linear' }, say: [{ who: 'varn', beat: 2, mood: 'stern' }], do: [{ a: 'music', theme: 'capital', stems: { base: 0.4, threat: 0.5 }, ms: 2500 }] },
        {
          cam: face('varn', -1, 0.3), lead: 1700,
          say: [{ who: 'varn', beat: 3, mood: 'neutral' }],
          do: [{ a: 'show', who: 'card', on: true }, { a: 'clip', who: 'varn', clip: 'hand_over' }, { a: 'look', who: 'varn', at: [0.1, 0.9, 0.6] }, { a: 'mood', who: 'varn', mood: 'worried' }, { a: 'look', who: 'varn', at: null, line: 0 }],
        },
        {
          // over all their heads, to you
          cam: { from: { pos: [-1.0, 1.75, -1.5], look: { on: 'you', at: 'head', off: [0.3, -0.1, 0] }, fov: 34 }, to: { pos: [-0.95, 1.7, -0.7], look: { on: 'you', at: 'head', off: [0.1, -0.05, 0] }, fov: 27 }, ease: 'inOut' },
          say: [{ who: 'varn', beat: 4, mood: 'neutral' }],
          do: [{ a: 'look', who: 'varn', at: { on: 'you', at: 'head' } }, { a: 'mood', who: 'you', mood: 'stern' }],
        },
      ],
    }],
  },
  {
    // the drained hedge again, and every shot of it runs the other way
    id: 'restore_the_grove',
    beatId: 'restore_the_grove',
    title: 'Let it have been that',
    size: 'film',
    recap: 'Wynn used the Office\'s own form to remember the hedge from your record. It is the first settled Seam in forty-one years to come back.',
    parts: [{
      zoneId: 'mire_route',
      anchor: { kind: 'npc', id: 'mire_route.wynn' },
      time: 0.735,
      weather: 'none',
      harvest: 2,
      cast: [
        npc('wynn', 'Prof. Wynn', 'mire_route.wynn'), you(1.9, 0.9), ...HEDGE,
        { kind: 'prop', id: 'attestor', model: 'attestor', at: [0, 0.06, 0.03], yaw: Math.PI, held: { by: 'you', hand: 'right', tilt: -0.5 } },
        { kind: 'creature', id: 'sprite', species: 'bloomsprite', at: [-0.8, 0, -2.4], yaw: 0.2, hidden: true },
        { kind: 'creature', id: 'moss', species: 'mossling', at: [1.5, 0, -2.6], yaw: -0.3, hidden: true },
      ],
      shots: [
        {
          ms: 5200, lead: 1500, open: 'fade', fadeMs: 1200,
          cam: { from: { pos: [5.6, 1.3, 5.4], look: [-0.8, 1.1, -2.6], fov: 42 }, to: { pos: [4.0, 1.4, 4.6], look: [-0.4, 1.15, -1.6], fov: 38 }, ease: 'inOut' },
          say: [{ who: 'wynn', beat: 0, mood: 'worried' }],
          do: [{ a: 'music', theme: 'grove', stems: { night: 0.6 }, ms: 2500 }],
        },
        { cam: face('wynn', 1, 0.25), say: [{ who: 'wynn', beat: 1, mood: 'neutral' }] },
        {
          ms: 2600,
          cam: { from: { pos: { on: 'you', at: 'head', off: [-0.9, 0.15, -2.0] }, look: { on: 'you', at: 'head', off: [0, -0.3, 0] }, fov: 36 }, to: { pos: { on: 'you', at: 'head', off: [-0.75, 0.12, -1.75] }, look: { on: 'you', at: 'head', off: [0, -0.28, 0] }, fov: 35 }, ease: 'inOut' },
          do: [{ a: 'clip', who: 'you', clip: 'hand_over', t: 100 }, { a: 'look', who: 'you', at: { on: 'attestor' } }, { a: 'hush', to: 0.2, ms: 1500 }],
        },
        {
          cam: { from: { pos: [1.15, 1.45, 3.0], look: [-0.9, 1.25, -3.2], fov: 38 }, to: { pos: [0.95, 1.4, 2.4], look: [-1.1, 1.2, -3.6], fov: 35 }, ease: 'linear' },
          say: [{ who: 'wynn', beat: 2, mood: 'stern' }],
          do: [{ a: 'show', who: 'you', on: false }, { a: 'show', who: 'attestor', on: false }],
        },
        {
          // bark, leaves, a shadow
          ms: 8800,
          cam: { from: { pos: [-1.2, 1.05, -0.4], look: [-2.8, 1.15, -4.2], fov: 34 }, to: { pos: [1.6, 1.3, 1.7], look: [-0.6, 1.15, -3.8], fov: 42 }, ease: 'inOut' },
          do: [
            { a: 'grey', to: 0, at: [-2.6, 0, -4.2], ms: 7600, t: 500 },
            { a: 'stinger', id: 'ui_stinger_restored', t: 900 },
            { a: 'music', theme: 'grove', stems: { base: 0.8, biome: 1 }, ms: 4000 },
            { a: 'hush', to: 1, ms: 3500, t: 700 },
            { a: 'fx', fx: 'motes', at: [-2.4, 0.3, -3.2], color: '#fff2cf', scale: 2, t: 1200 },
            { a: 'show', who: 'sprite', on: true, ms: 900, t: 3600 },
            { a: 'clip', who: 'sprite', clip: 'celebrate', t: 4600 },
            { a: 'show', who: 'moss', on: true, ms: 900, t: 5000 },
            { a: 'grade', exposure: 1.08, vignette: 0.2, ms: 5000, t: 700 },
          ],
        },
        { ms: 2600, cam: { from: { pos: { on: 'wynn', at: 'head', off: [0.7, 0.05, 1.7] }, look: { on: 'wynn', at: 'head' }, fov: 26 }, to: { pos: { on: 'wynn', at: 'head', off: [0.6, 0.05, 1.5] }, look: { on: 'wynn', at: 'head' }, fov: 26 }, ease: 'linear' }, do: [{ a: 'mood', who: 'wynn', mood: 'shocked' }, { a: 'mood', who: 'wynn', mood: 'glad', t: 1400 }, { a: 'show', who: 'you', on: true }, { a: 'release' }] },
        { ms: 6000, close: 'fade', fadeMs: 1000, cam: { from: { pos: [4.0, 1.4, 4.6], look: [-0.2, 1.1, -1.4], fov: 38 }, to: { pos: [5.6, 1.4, 5.6], look: [-0.4, 1.1, -2.4], fov: 42 }, ease: 'inOut' }, say: [{ who: 'wynn', beat: 4, mood: 'glad' }], do: [{ a: 'clip', who: 'sprite', clip: 'celebrate', t: 900 }] },
      ],
    }],
  },
  {
    id: 'spire_withdrawal',
    beatId: 'spire_withdrawal',
    title: 'The withdrawal',
    size: 'scene',
    recap: 'Varn stands under her lens at the Spire, eight days early. She will not send you away. She has never asked anyone to leave a room they had read their way into.',
    parts: [{
      zoneId: 'celestial_spire',
      anchor: { kind: 'npc', id: 'celestial_spire.comptroller_varn' },
      time: 0.815,
      weather: 'none',
      cast: [npc('varn', 'Comptroller Odile Varn', 'celestial_spire.comptroller_varn'), you(3.0, 0.2), { kind: 'prop', id: 'lens', model: 'great_lens', at: [0, 0, -4], yaw: 0 }],
      shots: [
        {
          ms: 6200, lead: 2600, open: 'fade', fadeMs: 1200,
          cam: { from: { pos: [5.8, 0.8, 8.2], look: [0, 2.8, -4], fov: 46 }, to: { pos: [3.0, 1.3, 5.6], look: [0, 1.7, -2], fov: 38 }, ease: 'inOut' },
          say: [{ who: 'varn', beat: 0, mood: 'neutral' }],
          do: [{ a: 'grade', exposure: 1.02, vignette: 0.34 }, { a: 'music', theme: 'sky', stems: { base: 0.6, night: 0.7 }, ms: 2200 }, { a: 'turn', who: 'lens', part: 'disc', axis: 'x', to: -0.35, ms: 5000 }],
        },
        { cam: face('varn', 1, 0.3), say: [{ who: 'varn', beat: 1, mood: 'stern' }] },
        { cam: overThem(1, 3), ms: 1800, do: [{ a: 'mood', who: 'you', mood: 'stern' }] },
        { cam: overYou('varn', 1, 3), say: [{ who: 'varn', beat: 2, mood: 'sad' }], do: [{ a: 'music', theme: 'battle', stems: { threat: 0.7 }, ms: 1500, fromEnd: true, t: 1800 }] },
      ],
    }],
  },
  {
    id: 'three_holds',
    beatId: 'three_holds',
    title: 'Hands, word, name',
    size: 'scene',
    recap: 'Three old holds came loose at the Spire: the hands went up the Ascent, the word to the Galvan Span, the name to the great lens. Witness them if you can.',
    parts: [{
      zoneId: 'celestial_spire',
      anchor: { kind: 'npc', id: 'celestial_spire.wynn' },
      time: 0.82,
      weather: 'none',
      cast: [npc('wynn', 'Prof. Wynn', 'celestial_spire.wynn'), you()],
      shots: [
        {
          // the only time anyone says it
          cam: face('wynn', 1, 0.15), lead: 700,
          say: [{ who: 'wynn', text: '{you}.', mood: 'worried', gap: 700 }, { who: 'wynn', beat: 0, mood: 'worried' }],
          do: [{ a: 'grade', exposure: 1.05, vignette: 0.32 }, { a: 'music', theme: 'sky', stems: { night: 0.8 }, ms: 2000 }],
        },
        { cam: overYou('wynn', 1), say: [{ who: 'wynn', beat: 1, mood: 'neutral' }], do: [{ a: 'clip', who: 'wynn', clip: 'talk_a', line: 0 }] },
        {
          // three lights, three ways
          ms: 6400, lead: 500,
          cam: { from: { pos: [1.5, 1.25, 4.7], look: [0.2, 2.2, -4], fov: 46 }, to: { pos: [1.2, 1.3, 4.3], look: [0.2, 3.0, -5], fov: 48 }, ease: 'inOut' },
          say: [{ who: 'wynn', beat: 2 }],
          do: [
            { a: 'clip', who: 'wynn', clip: 'look_up', t: 100 }, { a: 'clip', who: 'you', clip: 'look_up', t: 500 },
            { a: 'fx', fx: 'beam', at: [-5, 0, -9], color: '#ff5a48', scale: 2.4, t: 700 }, { a: 'stinger', id: 'ui_stinger_beat', t: 700 },
            { a: 'fx', fx: 'beam', at: [0.5, 0, -11], color: '#b48cff', scale: 2.4, t: 2300 },
            { a: 'fx', fx: 'beam', at: [6, 0, -9], color: '#7be0ff', scale: 2.4, t: 3900 },
          ],
        },
        { cam: face('wynn', -1, 0.2), say: [{ who: 'wynn', beat: 3, mood: 'neutral' }] },
        { cam: letGo(1), say: [{ who: 'wynn', beat: 4, mood: 'glad' }] },
      ],
    }],
  },
  {
    // the first walk into a city that cannot say what it is called
    id: 'capital_thinning',
    beatId: 'capital_thinning',
    title: 'The, the',
    size: 'scene',
    recap: 'Solenne has lost its own name. The Wardens in the league hall know who still holds it, and you have to earn being told.',
    parts: [{
      zoneId: 'solenne',
      anchor: { kind: 'npc', id: 'solenne.clerk_of_hall' },
      time: 0.72,
      weather: 'none',
      harvest: 1,
      cast: [npc('clerk', 'the Clerk of the Hall', 'solenne.clerk_of_hall'), you(2.2), { kind: 'crowd', id: 'city', looks: CITY, count: 9, at: [0.5, 0, 8], area: [4.2, 2.0], face: [2.4, 0, 1] }],
      shots: [
        {
          ms: 5000, open: 'fade',
          cam: { from: { pos: [3.4, 1.6, 5.2], look: [0.4, 1.3, 9], fov: 40 }, to: { pos: [2.6, 1.55, 4.2], look: [-0.6, 1.3, 8.4], fov: 38 }, ease: 'linear' },
          do: [
            { a: 'grade', exposure: 0.88, vignette: 0.32 }, { a: 'music', theme: 'capital', stems: { night: 0.6 }, ms: 2500 },
            { a: 'mood', who: 'city_1', mood: 'worried' }, { a: 'mood', who: 'city_4', mood: 'sad' }, { a: 'mood', who: 'city_7', mood: 'worried' },
            { a: 'clip', who: 'city_1', clip: 'talk_a', loop: true }, { a: 'clip', who: 'city_4', clip: 'idle_look' }, { a: 'clip', who: 'city_6', clip: 'talk_b', loop: true, t: 700 },
          ],
        },
        { cam: face('clerk', 1, 0.2), say: [{ who: 'clerk', beat: 0, mood: 'worried' }], do: [{ a: 'mood', who: 'clerk', mood: 'shocked', fromEnd: true, t: 900 }] },
        { cam: twoShot(1, 2.2), lead: 1100, say: [{ who: 'clerk', beat: 1, mood: 'sad' }], do: [{ a: 'hush', to: 0.4, ms: 900 }] },
        { cam: overYou('clerk', 1, 2.2), say: [{ who: 'clerk', beat: 2, mood: 'worried' }], do: [{ a: 'hush', to: 1, ms: 900 }, { a: 'clip', who: 'clerk', clip: 'point', line: 0, t: 300 }] },
      ],
    }],
  },
  {
    id: 'wardens_charge',
    beatId: 'wardens_charge',
    title: 'Out-hold the Champion',
    size: 'talk',
    recap: 'The Champion has held the name of the world for nineteen years, and tells it to whoever wins. Go through Veil, Aurelia, Kirei, and then Zeon.',
    parts: [{
      zoneId: 'solenne',
      anchor: { kind: 'hall', leagueId: 'kirei' },
      cast: [npc('kirei', 'Warden Kirei', 'kirei'), you()],
      shots: [
        { cam: twoShot(1), say: [{ who: 'kirei', beat: 0, mood: 'neutral' }], hold: 'page' },
        { cam: overYou('kirei', 1), say: [{ who: 'kirei', beat: 1, mood: 'neutral' }], hold: 'page' },
        { cam: face('kirei', 1), say: [{ who: 'kirei', beat: 2, mood: 'stern' }], do: [{ a: 'clip', who: 'kirei', clip: 'talk_b', line: 0 }], hold: 'page' },
        { cam: letGo(1), say: [{ who: 'kirei', beat: 3, mood: 'worried' }], hold: 'page' },
      ],
    }],
  },
  {
    // the name is never heard; what it does is
    id: 'name_restored',
    beatId: 'name_restored',
    title: 'The name',
    size: 'film',
    recap: 'Zeon told you the name, and your Attestor heard it. The city has remembered itself, all at once. It is held in three places now, and nobody can draw on that.',
    parts: [
      {
        zoneId: 'solenne',
        anchor: { kind: 'hall', leagueId: 'zeon' },
        harvest: 1,
        cast: [npc('zeon', 'Champion Zeon', 'zeon'), you(2.2)],
        shots: [
          { ms: 5000, lead: 1300, open: 'fade', cam: twoShot(-1, 2.2), say: [{ who: 'zeon', beat: 0, mood: 'glad' }], do: [{ a: 'grade', exposure: 0.88, vignette: 0.4 }, { a: 'music', theme: 'champion', stems: { night: 0.5, base: 0.4 }, ms: 2200 }] },
          { cam: face('zeon', -1, 0.3), say: [{ who: 'zeon', beat: 1, mood: 'neutral' }] },
          {
            // everything goes quiet, and the word is not for us
            ms: 6200, lead: 2600,
            cam: { from: { pos: [-3.1, 1.5, 1.5], look: [0, 1.42, 1.6], fov: 30 }, to: { pos: [-2.3, 1.5, 1.6], look: [0, 1.45, 1.75], fov: 28 }, ease: 'inOut' },
            say: [{ who: 'zeon', text: '· · ·' }],
            do: [{ a: 'walk', who: 'zeon', to: [0.12, 0, 1.35], ms: 1700, t: 200 }, { a: 'hush', to: 0, ms: 1500 }, { a: 'mood', who: 'you', mood: 'shocked', t: 4000 }],
          },
          { ms: 2400, close: 'white', fadeMs: 900, cam: { from: { pos: { on: 'you', at: 'head', off: [-0.5, 0.05, -1.7] }, look: { on: 'you', at: 'head' }, fov: 25 }, to: { pos: { on: 'you', at: 'head', off: [-0.4, 0.05, -1.4] }, look: { on: 'you', at: 'head' }, fov: 24 }, ease: 'linear' }, do: [{ a: 'mood', who: 'you', mood: 'shocked' }, { a: 'mood', who: 'you', mood: 'glad', t: 1100 }, { a: 'show', who: 'zeon', on: false }] },
        ],
      },
      {
        // outside: it comes back to everybody at once
        zoneId: 'solenne',
        anchor: { kind: 'npc', id: 'solenne.clerk_of_hall' },
        time: 0.73,
        weather: 'none',
        harvest: 1,
        cast: [
          npc('clerk', 'the Clerk of the Hall', 'solenne.clerk_of_hall'),
          { kind: 'crowd', id: 'city', looks: CITY, count: 20, at: [1.5, 0, 7.5], area: [6.5, 3.4], face: [1.0, 0, 0] },
        ],
        shots: [
          {
            ms: 5200, open: 'white', fadeMs: 1100,
            cam: { from: { pos: { on: 'clerk', at: 'head', off: [0.5, 0.05, 1.8] }, look: { on: 'clerk', at: 'head' }, fov: 26 }, to: { pos: { on: 'clerk', at: 'head', off: [0.8, 0.1, 2.6] }, look: { on: 'clerk', at: 'head' }, fov: 30 }, ease: 'inOut' },
            do: [
              { a: 'mood', who: 'clerk', mood: 'worried' }, { a: 'mood', who: 'clerk', mood: 'shocked', t: 1900 }, { a: 'mood', who: 'clerk', mood: 'glad', t: 3100 },
              { a: 'grey', to: 0, at: { on: 'clerk' }, ms: 6800, t: 2300 },
              { a: 'stinger', id: 'ui_stinger_restored', t: 2300 },
              { a: 'music', theme: 'capital', stems: { base: 1, biome: 1 }, ms: 3000, t: 2300 },
              { a: 'hush', to: 1, ms: 1600, t: 2300 },
            ],
          },
          {
            ms: 7200, close: 'fade', fadeMs: 900,
            cam: { from: { pos: [4.8, 1.6, 1.4], look: [0.4, 1.4, 7.4], fov: 42 }, via: [{ pos: [2.0, 3.0, -1.2], look: [1.0, 1.4, 8], fov: 44 }], to: { pos: [0.6, 6.4, -4.8], look: [1.4, 1.6, 10], fov: 50 }, ease: 'inOut' },
            do: [
              ...[0, 3, 5, 8, 11, 14, 17].map((n, i) => ({ a: 'clip', who: `city_${n}`, clip: 'cheer', t: 200 + i * 260 }) as const),
              ...[1, 6, 9, 12, 16].map((n, i) => ({ a: 'clip', who: `city_${n}`, clip: 'wave', t: 500 + i * 310 }) as const),
              ...Array.from({ length: 20 }, (_, n) => ({ a: 'mood', who: `city_${n}`, mood: 'glad' }) as const),
              { a: 'fx', fx: 'motes', at: [1, 0.4, 6], color: '#fff2cf', scale: 3, t: 200 },
              { a: 'release', t: 6000 },
            ],
          },
        ],
      },
      {
        zoneId: 'solenne',
        anchor: { kind: 'hall', leagueId: 'zeon' },
        harvest: 0,
        cast: [npc('zeon', 'Champion Zeon', 'zeon'), you(2.2)],
        shots: [
          { open: 'fade', cam: overYou('zeon', -1, 2.2), say: [{ who: 'zeon', beat: 3, mood: 'glad' }] },
          { cam: letGo(-1, 2.2), say: [{ who: 'zeon', beat: 4, mood: 'glad' }] },
        ],
      },
    ],
  },
  {
    id: 'the_new_column',
    beatId: 'the_new_column',
    title: 'Attested',
    size: 'scene',
    recap: 'Quill added a column to the ledger: ATTESTED. The Office stays. Varn said her own name without the card.',
    parts: [{
      zoneId: 'solenne',
      anchor: { kind: 'npc', id: 'solenne.bursar_quill' },
      time: 0.75,
      weather: 'none',
      cast: [
        npc('quill', 'Bursar Elias Quill', 'solenne.bursar_quill'), you(2.4),
        person('varn', 'Comptroller Odile Varn', 'solenne.comptroller_varn', [2.3, 0, 1.0], 1.1),
        { kind: 'prop', id: 'ledger', model: 'ledger_lectern', at: [-0.85, 0, 0.75], yaw: -0.5 },
        { kind: 'prop', id: 'card', model: 'name_card', at: [0, 0.05, 0.05], yaw: Math.PI, held: { by: 'varn', hand: 'right', tilt: -0.6 } },
      ],
      shots: [
        {
          ms: 4600, lead: 1600, open: 'fade',
          cam: { from: { pos: [-0.2, 1.75, 1.9], look: { on: 'ledger', off: [0, 1.05, 0] }, fov: 32 }, to: { pos: [0.9, 1.5, 3.4], look: { on: 'quill', at: 'head', off: [0, -0.1, 0] }, fov: 32 }, ease: 'inOut' },
          say: [{ who: 'quill', beat: 0, mood: 'glad' }],
          do: [{ a: 'grade', exposure: 0.84, vignette: 0.28 }, { a: 'music', theme: 'capital', stems: { base: 0.6, biome: 0.6 }, ms: 1800 }],
        },
        { cam: face('quill', 1), say: [{ who: 'quill', beat: 1, mood: 'neutral' }] },
        {
          cam: { from: { pos: [0.5, 1.5, 4.3], look: { on: 'varn', at: 'head', off: [-0.35, -0.2, 0] }, fov: 30 }, to: { pos: [0.7, 1.5, 3.9], look: { on: 'varn', at: 'head', off: [-0.25, -0.18, 0] }, fov: 29 }, ease: 'linear' },
          lead: 900,
          say: [{ who: 'varn', beat: 2, mood: 'sad' }],
          do: [{ a: 'face', who: 'varn', toward: { on: 'you' }, ms: 900 }, { a: 'look', who: 'you', at: { on: 'varn', at: 'head' } }, { a: 'look', who: 'quill', at: { on: 'varn', at: 'head' } }],
        },
        {
          // she looks at the card, and puts it down
          lead: 1800,
          cam: { from: { pos: [1.2, 1.45, 2.5], look: { on: 'varn', at: 'head', off: [0, -0.05, 0] }, fov: 27 }, to: { pos: [1.35, 1.45, 2.25], look: { on: 'varn', at: 'head' }, fov: 24 }, ease: 'linear' },
          say: [{ who: 'varn', beat: 3, mood: 'glad' }],
          do: [
            { a: 'clip', who: 'varn', clip: 'hand_over' }, { a: 'look', who: 'varn', at: { on: 'varn', at: 'chest', off: [-0.1, -0.1, 0.5] } }, { a: 'show', who: 'card', on: false, t: 1700 },
            { a: 'look', who: 'varn', at: { on: 'you', at: 'head' }, t: 1700 }, { a: 'stinger', id: 'ui_stinger_beat', fromEnd: true, t: 1200 },
          ],
        },
      ],
    }],
  },
  {
    // small, against nothing; then home, at noon
    id: 'rift_edge',
    beatId: 'rift_edge',
    title: 'What\'s left',
    size: 'film',
    recap: 'At the edge of the Rift you saw what Varn was buying: a world that needs nobody to hold it. Mira wants a noon reading with your name on it.',
    parts: [
      {
        zoneId: 'the_rift',
        anchor: { kind: 'point', x: 0, z: 50, yaw: Math.PI },
        time: 0.835,
        weather: 'none',
        harvest: 0,
        cast: [
          person('wynn', 'Prof. Wynn', 'the_rift.wynn', [-1.5, 0, 0.1], 0), person('sable', 'Sable', 'the_rift.sable', [1.4, 0, 0.2], 0),
          { kind: 'player', id: 'you', at: [0, 0, 0], yaw: 0 },
        ],
        shots: [
          {
            // three backs and the dark
            ms: 8200, lead: 3400, open: 'fade', fadeMs: 1800,
            cam: { from: { pos: [0.3, 2.7, -7.0], look: [0, 1.5, 12], fov: 40 }, to: { pos: [0.2, 1.75, -4.4], look: [0, 1.5, 12], fov: 38 }, ease: 'inOut' },
            say: [{ who: 'wynn', beat: 0, mood: 'sad' }],
            do: [{ a: 'grade', exposure: 1.4, vignette: 0.45 }, { a: 'music', theme: 'rift', stems: { night: 0.8 }, ms: 3000 }],
          },
          { cam: { from: { pos: [-3.0, 1.45, 2.4], look: { on: 'wynn', at: 'head' }, fov: 28 }, to: { pos: [-2.7, 1.45, 2.1], look: { on: 'wynn', at: 'head' }, fov: 27 }, ease: 'linear' }, say: [{ who: 'wynn', beat: 1, mood: 'neutral' }] },
          { cam: { from: { pos: [2.8, 1.45, 2.3], look: { on: 'sable', at: 'head' }, fov: 28 }, to: { pos: [2.5, 1.45, 2.1], look: { on: 'sable', at: 'head' }, fov: 27 }, ease: 'linear' }, say: [{ who: 'sable', beat: 2, mood: 'worried' }] },
          { cam: { from: { pos: [-0.4, 1.5, 3.4], look: { on: 'wynn', at: 'head', off: [0.35, -0.1, 0] }, fov: 34 }, to: { pos: [-0.6, 1.5, 3.0], look: { on: 'wynn', at: 'head', off: [0.25, -0.05, 0] }, fov: 30 }, ease: 'linear' }, say: [{ who: 'wynn', beat: 3, mood: 'sad' }] },
          { cam: { from: { pos: [0.3, 1.35, 5.2], look: [0, 1.3, 0], fov: 38 }, to: { pos: [0.2, 1.35, 4.4], look: [0, 1.3, 0], fov: 38 }, ease: 'linear' }, say: [{ who: 'wynn', beat: 4, mood: 'neutral' }] },
          {
            ms: 7200, lead: 700, close: 'white', fadeMs: 1800,
            cam: { from: { pos: [0.2, 1.4, -3.0], look: [0, 1.5, 10], fov: 38 }, to: { pos: [0.4, 7.0, -12], look: [0, -0.9, 14], fov: 46 }, ease: 'in' },
            say: [{ who: 'wynn', beat: 5, mood: 'glad' }],
            do: [{ a: 'look', who: 'you', at: { on: 'wynn', at: 'head' } }, { a: 'look', who: 'you', at: null, fromEnd: true, t: 2600 }, { a: 'music', theme: 'grove', stems: { night: 0.8 }, ms: 3500, fromEnd: true, t: 3500 }],
          },
        ],
      },
      {
        zoneId: 'mirevale',
        anchor: { kind: 'npc', id: 'mirevale.wynn' },
        time: 0.5,
        weather: 'none',
        harvest: 0,
        cast: [
          person('mira', 'Mira Thornwell', 'verdant_gym', [-1.1, 0, 2.5], 2.6), { kind: 'player', id: 'you', at: [0.5, 0, 2.6], yaw: Math.PI },
          { kind: 'prop', id: 'stone', model: 'grove_stone', at: [-0.3, 0, 0.2], yaw: 0.1 },
        ],
        shots: [
          {
            ms: 6000, open: 'white', fadeMs: 1700,
            cam: { from: { pos: [2.6, 1.75, 4.0], look: [-0.4, 1.1, 1.0], fov: 46 }, to: { pos: [1.9, 1.6, 3.9], look: [-0.35, 1.15, 1.0], fov: 42 }, ease: 'inOut' },
            do: [{ a: 'music', theme: 'grove', stems: { base: 0.9, biome: 1 }, ms: 2500 }, { a: 'grade', exposure: 1.05, vignette: 0.2 }, { a: 'mood', who: 'mira', mood: 'glad' }, { a: 'mood', who: 'you', mood: 'glad' }, { a: 'look', who: 'you', at: { on: 'stone', off: [0, 1.2, 0] } }, { a: 'look', who: 'mira', at: { on: 'stone', off: [0, 1.2, 0] } }, { a: 'clip', who: 'mira', clip: 'point', t: 1800 }],
          },
          {
            ms: 6800, close: 'fade', fadeMs: 1800,
            cam: { from: { pos: [0.1, 1.35, 2.3], look: { on: 'stone', off: [0, 1.02, 0] }, fov: 34 }, to: { pos: [0.0, 1.3, 1.9], look: { on: 'stone', off: [0, 1.02, 0] }, fov: 32 }, ease: 'out' },
            do: [{ a: 'show', who: 'mira', on: false }, { a: 'show', who: 'you', on: false }, { a: 'title', text: 'Noon', sub: 'Two-thirds, and a little more. Witnessed by {you}.', t: 900, ms: 5000 }, { a: 'fx', fx: 'motes', at: { on: 'stone' }, color: '#fff2cf', t: 300 }],
          },
        ],
      },
    ],
  },
];

/** The withdrawal itself, once Varn has lost the fight. */
export const ACT3_AFTER: readonly SceneDef[] = [
  {
    id: 'spire_withdrawal_after',
    beatId: 'spire_withdrawal',
    phase: 'after',
    title: 'Who has the name',
    size: 'film',
    recap: 'Varn\'s lens turned, and Solenne lost the word for itself. But the name under it held: somebody keeps it in a second place. Varn does not know who.',
    parts: [
      {
        zoneId: 'celestial_spire',
        anchor: { kind: 'npc', id: 'celestial_spire.comptroller_varn' },
        time: 0.82,
        weather: 'none',
        cast: [
          npc('varn', 'Comptroller Odile Varn', 'celestial_spire.comptroller_varn'), you(3.0, 0.2),
          { kind: 'prop', id: 'lens', model: 'great_lens', at: [0, 0, -4], yaw: 0 },
        ],
        shots: [
          {
            // it turns by itself
            ms: 6200, open: 'fade', fadeMs: 900, close: 'white',
            cam: { from: { pos: [2.4, 1.2, 3.0], look: [0, 2.2, -4], fov: 42 }, to: { pos: [0.7, 1.6, 0.8], look: [0, 2.6, -4], fov: 46 }, ease: 'in' },
            do: [
              { a: 'grade', exposure: 1.02, vignette: 0.36 }, { a: 'music', theme: 'sky', stems: { threat: 0.8, night: 0.5 }, ms: 1500 },
              { a: 'turn', who: 'lens', part: 'disc', axis: 'x', to: 1.2, ms: 5600 }, { a: 'face', who: 'varn', toward: [0, 0, -4], ms: 900, t: 700 },
              { a: 'shake', amount: 0.05, ms: 2600, t: 2800 }, { a: 'fx', fx: 'beam', at: [0, 0, -4], color: '#bfe4ff', scale: 3, t: 3400 },
              { a: 'grade', exposure: 2.2, vignette: 0.2, ms: 2200, t: 3900 },
            ],
          },
        ],
      },
      {
        // below: they stop in the middle of a sentence (seen from high up, on the paving at the Spire's foot: a second city
        // would cost a second loading)
        zoneId: 'celestial_spire',
        anchor: { kind: 'point', x: 0, z: -12, yaw: 0 },
        time: 0.78,
        weather: 'none',
        harvest: 0,
        cast: [{ kind: 'crowd', id: 'city', looks: CITY, count: 12, at: [0, 0, 0], area: [2.6, 1.9], face: [0, 0, -4] }],
        shots: [
          {
            ms: 7600, open: 'white', fadeMs: 1000, close: 'fade',
            cam: { from: { pos: [1.4, 5.2, -4.6], look: [0, 0.9, -0.2], fov: 32 }, to: { pos: [0.4, 4.2, -3.8], look: [0, 1.0, -0.2], fov: 30 }, ease: 'linear' },
            do: [
              { a: 'grade', exposure: 1.1, vignette: 0.32 },
              ...[0, 2, 5, 7, 9].map((n) => ({ a: 'clip', who: `city_${n}`, clip: 'talk_a', loop: true }) as const),
              ...Array.from({ length: 12 }, (_, n) => ({ a: 'mood', who: `city_${n}`, mood: 'glad' }) as const),
              { a: 'grey', to: 1, at: [0, 0, -2], ms: 3200, t: 2300 }, { a: 'hush', to: 0, ms: 700, t: 2600 }, { a: 'stinger', id: 'ui_stinger_thinning', t: 2500 },
              ...[0, 2, 5, 7, 9].map((n, i) => ({ a: 'clip', who: `city_${n}`, clip: 'idle', t: 2700 + i * 160 }) as const),
              ...Array.from({ length: 12 }, (_, n) => ({ a: 'mood', who: `city_${n}`, mood: n % 3 === 0 ? 'shocked' : 'worried', t: 2800 + n * 90 }) as const),
            ],
          },
        ],
      },
      {
        zoneId: 'celestial_spire',
        anchor: { kind: 'npc', id: 'celestial_spire.comptroller_varn' },
        time: 0.82,
        weather: 'none',
        cast: [
          npc('varn', 'Comptroller Odile Varn', 'celestial_spire.comptroller_varn'), you(3.0, 0.2),
          { kind: 'prop', id: 'lens', model: 'great_lens', at: [0, 0, -4], yaw: 0 },
          { kind: 'prop', id: 'card', model: 'name_card', at: [0, 0.05, 0.05], yaw: Math.PI, hidden: true, held: { by: 'varn', hand: 'right', tilt: -0.6 } },
        ],
        shots: [
          { open: 'fade', lead: 1500, cam: face('varn', 1, 0.3), say: [{ who: 'varn', after: 1, mood: 'shocked' }], do: [{ a: 'grade', exposure: 1.05, vignette: 0.36 }, { a: 'music', theme: 'sky', stems: { night: 0.7 }, ms: 2000 }, { a: 'hush', to: 1, ms: 1500 }] },
          {
            lead: 900,
            cam: { from: { pos: [-1.0, 1.4, 1.9], look: { on: 'varn', at: 'head', off: [0, -0.1, 0] }, fov: 28 }, to: { pos: [-0.75, 1.4, 1.5], look: { on: 'varn', at: 'head', off: [0, -0.05, 0] }, fov: 26 }, ease: 'linear' },
            say: [{ who: 'varn', after: 2, mood: 'worried' }],
            do: [{ a: 'show', who: 'card', on: true }, { a: 'clip', who: 'varn', clip: 'hand_over' }, { a: 'look', who: 'varn', at: [0.1, 0.9, 0.6], line: 0, t: 1700 }, { a: 'look', who: 'varn', at: { on: 'you', at: 'head' }, fromEnd: true, t: 1500 }],
          },
          { cam: overThem(1, 3), ms: 2200, do: [{ a: 'mood', who: 'you', mood: 'worried' }] },
          {
            // three lights leave, none of them what she came for
            ms: 6400, close: 'fade', fadeMs: 1400,
            cam: { from: { pos: [2.6, 1.0, 5.2], look: [0, 2.6, -5], fov: 44 }, to: { pos: [4.0, 2.4, 8.0], look: [0, 3.6, -7], fov: 48 }, ease: 'inOut' },
            do: [
              { a: 'show', who: 'card', on: false }, { a: 'face', who: 'varn', toward: [0, 0, -4], ms: 900 },
              { a: 'fx', fx: 'beam', at: [-6, 0, -9], color: '#ff5a48', scale: 2.4, t: 500 }, { a: 'fx', fx: 'beam', at: [1, 0, -12], color: '#b48cff', scale: 2.4, t: 1900 }, { a: 'fx', fx: 'beam', at: [7, 0, -9], color: '#7be0ff', scale: 2.4, t: 3300 },
              { a: 'clip', who: 'you', clip: 'look_up', t: 700 }, { a: 'stinger', id: 'ui_stinger_beat', t: 500 },
            ],
          },
        ],
      },
    ],
  },
];
