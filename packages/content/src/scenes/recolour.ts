/**
 * The colour is back (.design/recolour.md): a scene for each of the five places, after the last of its four Ewamon was called, and the film in which
 * Varn reads the names at the Observatory. The wave has crossed the zone before a place's scene begins, so it opens in full colour and stays so; the
 * film turns the last grey place itself.
 */
import { RECOLOUR_LAST, RECOLOUR_PLACES } from '../data/recolour';
import { colourSceneId } from '../sceneIds';
import { face, npc, you } from './shots';
import type { CastMember, SceneDef, V3 } from './types';

/** The Ewamon a place got back, in the order they are called: where each stands and which way it looks. */
function called(zoneId: string, at: readonly (readonly [V3, number])[]): CastMember[] {
  const place = RECOLOUR_PLACES.find((p) => p.zoneId === zoneId)!;
  return place.spots.map((s, n) => ({ kind: 'creature', id: s.species, species: s.species, at: at[n]![0], yaw: at[n]![1] }));
}
const one = (species: string, at: V3, yaw: number): CastMember => ({ kind: 'creature', id: species, species, at, yaw, hidden: true });

export const RECOLOUR_SCENES: readonly SceneDef[] = [
  {
    id: colourSceneId('ash_route'),
    title: 'The birds are back',
    size: 'scene',
    recap: 'Ash Route has its colour back, and the birds are singing again. A Moblaze is waiting for you further down the road: go and talk to it.',
    parts: [{
      zoneId: 'ash_route',
      anchor: { kind: 'npc', id: 'ash_route.charcoal_burner' },
      time: 0.36,
      weather: 'none',
      harvest: 0,
      cast: [
        npc('burner', 'a charcoal-burner', 'ash_route.charcoal_burner'), you(2.5, 1.25),
        ...called('ash_route', [[[-0.75, 0, 0.75], 0.2], [[0.8, 0, 0.65], -0.2], [[-1.45, 0, -0.05], 0.3], [[2.1, 0, -0.25], -0.3]]),
      ],
      shots: [
        {
          open: 'fade', fadeMs: 700, ms: 5000, lead: 900,
          cam: { from: { pos: [-3.6, 1.7, 5.6], look: [0.1, 1.1, 0.2], fov: 40 }, to: { pos: [-2.6, 1.55, 4.7], look: [0.05, 1.05, 0.2], fov: 37 }, ease: 'inOut' },
          say: [{ who: 'burner', text: "The birds are back! It's been so quiet here since the Office came.", mood: 'glad' }],
          do: [{ a: 'music', theme: 'grove', stems: { base: 0.8, biome: 1 }, ms: 1800 }, { a: 'clip', who: 'moflame', clip: 'celebrate', t: 700 }, { a: 'clip', who: 'burner', clip: 'look_up', t: 300 }],
        },
        {
          // down among them
          ms: 4600,
          cam: { from: { pos: [0.6, 0.6, 4.1], look: [0.3, 0.7, 0], fov: 38 }, to: { pos: [0.3, 0.6, 3.85], look: [0.3, 0.7, 0], fov: 38 }, ease: 'linear' },
          say: [{ who: 'burner', text: "Flampling, Embrock, Coalette and Moflame! I've missed every one of you!", mood: 'glad' }],
          do: [{ a: 'show', who: 'you', on: false }, { a: 'clip', who: 'burner', clip: 'crouch', loop: true }, { a: 'clip', who: 'flampling', clip: 'celebrate', t: 400 }, { a: 'clip', who: 'embrock', clip: 'celebrate', t: 1500 }, { a: 'clip', who: 'coalette', clip: 'celebrate', t: 2300 }],
        },
        {
          cam: face('burner', 1, 0.2),
          say: [{ who: 'burner', text: "I make charcoal here, and for a long time I saw nothing but grey. Thank you so much!", mood: 'glad' }],
          do: [{ a: 'show', who: 'you', on: true }, { a: 'clip', who: 'burner', clip: 'idle' }],
        },
        {
          close: 'fade', fadeMs: 800,
          cam: { from: { pos: [-1.7, 1.6, 4.9], look: [0.1, 1.1, 0.8], fov: 36 }, to: { pos: [-2.7, 2.5, 6.8], look: [0.1, 1.05, 0.8], fov: 40 }, ease: 'inOut' },
          say: [{ who: 'burner', text: "Go and look further down the road. A Moblaze is waiting for you there!", mood: 'glad' }],
          do: [{ a: 'clip', who: 'burner', clip: 'point', line: 0, t: 300 }, { a: 'release' }],
        },
      ],
    }],
  },
  {
    id: colourSceneId('tide_route'),
    title: 'All the lamps are lit',
    size: 'scene',
    recap: 'The marsh on Tide Route has its colour back, and all of the lamps burn. A Kygra is waiting for you at the east end of the road: go and talk to it.',
    parts: [{
      zoneId: 'tide_route',
      anchor: { kind: 'npc', id: 'tide_route.lamp_lighter' },
      time: 0.775,
      weather: 'none',
      harvest: 0,
      cast: [
        npc('lighter', 'the lamp-lighter', 'tide_route.lamp_lighter'), you(2.5, 0.8),
        ...called('tide_route', [[[0.75, 0, 0.8], -0.2], [[-1.6, 0, -0.45], 0.25], [[-0.75, 0, 0.75], 0.2], [[1.6, 0, 0.0], -0.3]]),
      ],
      shots: [
        {
          // his own lamps, down the road by the old wreck
          open: 'fade', fadeMs: 700, ms: 3800, lead: 700,
          cam: { from: { pos: [-1.2, 1.7, 19.6], look: [12, 1.9, 18.9], fov: 40 }, to: { pos: [-0.2, 1.6, 19.6], look: [12, 1.9, 18.9], fov: 39 }, ease: 'linear' },
          say: [{ who: 'lighter', over: true, text: 'All of my lamps are burning! Every one!', mood: 'glad' }],
          do: [{ a: 'music', theme: 'salt', stems: { base: 0.7, biome: 1 }, ms: 1800 }],
        },
        {
          cam: face('lighter', -1, 0.2),
          say: [{ who: 'lighter', text: 'For years I thought it was my fault that half of them stayed dark.', mood: 'glad' }],
          do: [{ a: 'clip', who: 'lighter', clip: 'talk_a' }],
        },
        {
          ms: 4600,
          cam: { from: { pos: [-0.6, 0.6, 3.6], look: [-0.1, 0.62, 0], fov: 40 }, to: { pos: [-0.2, 0.6, 3.3], look: [-0.1, 0.62, 0], fov: 40 }, ease: 'linear' },
          say: [{ who: 'lighter', text: "Mudbub, Brookrawl, Slushpup and Glowtent! It's so good to see you here!", mood: 'glad' }],
          do: [{ a: 'show', who: 'you', on: false }, { a: 'clip', who: 'slushpup', clip: 'celebrate', t: 300 }, { a: 'clip', who: 'mudbub', clip: 'celebrate', t: 1200 }, { a: 'clip', who: 'brookrawl', clip: 'celebrate', t: 2200 }, { a: 'clip', who: 'glowtent', clip: 'celebrate', t: 3000 }],
        },
        {
          cam: face('lighter', -1, 0.2),
          say: [{ who: 'lighter', text: 'Thank you. Now nobody has to walk home in the dark any more.', mood: 'glad' }],
          do: [{ a: 'show', who: 'you', on: true }],
        },
        {
          close: 'fade', fadeMs: 800,
          cam: { from: { pos: [-1.9, 1.6, 4.9], look: [0, 1.1, 0.8], fov: 36 }, to: { pos: [-2.8, 2.4, 6.8], look: [0, 1.1, 0.8], fov: 40 }, ease: 'inOut' },
          say: [{ who: 'lighter', text: "There's a Kygra at the end of the road. It's waiting for you!", mood: 'glad' }],
          do: [{ a: 'clip', who: 'lighter', clip: 'point', line: 0, t: 300 }, { a: 'release' }],
        },
      ],
    }],
  },
  {
    id: colourSceneId('galvan_route'),
    title: 'Tam finds his words',
    size: 'scene',
    recap: 'The Galvan Span has its colour back, and Tam knows all of his words again. A Raidori is waiting for you under the power line: go and talk to it.',
    parts: [{
      zoneId: 'galvan_route',
      anchor: { kind: 'npc', id: 'galvan_route.lineman' },
      time: 0.66,
      weather: 'none',
      harvest: 0,
      cast: [
        npc('tam', 'Tam', 'galvan_route.lineman'), you(2.5, 0.7),
        ...called('galvan_route', [[[0.7, 0, 1.15], -0.2], [[-0.6, 0, 1.0], 0.2], [[-1.35, 0, 0.35], 0.3], [[1.45, 0, 0.2], -0.3]]),
      ],
      shots: [
        {
          // the pylon he could not name
          open: 'fade', fadeMs: 700, ms: 3600, lead: 700,
          cam: { from: { pos: [-2.2, 1.6, 24.7], look: [-5.4, 3.9, 35], fov: 50 }, to: { pos: [-2.5, 1.6, 25.7], look: [-5.4, 4.4, 35], fov: 50 }, ease: 'linear' },
          say: [{ who: 'tam', over: true, text: 'Junction! Insulator! Cable clamp!', mood: 'glad' }],
          do: [{ a: 'show', who: 'you', on: false }, { a: 'music', theme: 'storm', stems: { base: 0.8, biome: 1 }, ms: 1800 }],
        },
        {
          lead: 400,
          cam: { from: { pos: { on: 'tam', at: 'head', off: [0.7, 0.05, 2.6] }, look: { on: 'tam', at: 'head', off: [0, -0.12, 0] }, fov: 31 }, to: { pos: { on: 'tam', at: 'head', off: [0.55, 0.05, 2.3] }, look: { on: 'tam', at: 'head', off: [0, -0.1, 0] }, fov: 31 }, ease: 'linear' },
          say: [{ who: 'tam', text: 'I know what everything up there is called again!', mood: 'glad' }],
          do: [{ a: 'show', who: 'gustuff', on: false }, { a: 'clip', who: 'tam', clip: 'cheer' }],
        },
        {
          ms: 4600,
          cam: { from: { pos: [0.5, 0.55, 3.6], look: [0, 0.6, 0.2], fov: 38 }, to: { pos: [0.1, 0.55, 3.35], look: [0, 0.6, 0.2], fov: 38 }, ease: 'linear' },
          say: [{ who: 'tam', text: 'Ampmite, Stormchick, Gustuff and Shardling! I even know all of your names!', mood: 'glad' }],
          do: [{ a: 'show', who: 'gustuff', on: true }, { a: 'clip', who: 'tam', clip: 'crouch', loop: true }, { a: 'clip', who: 'stormchick', clip: 'celebrate', t: 300 }, { a: 'clip', who: 'ampmite', clip: 'celebrate', t: 900 }, { a: 'clip', who: 'gustuff', clip: 'celebrate', t: 2100 }, { a: 'clip', who: 'shardling', clip: 'celebrate', t: 3000 }],
        },
        {
          cam: face('tam', -1, 0.25),
          say: [{ who: 'tam', text: "I was so scared that I'd lose all my words. Thank you! I have to tell Wynn!", mood: 'glad' }],
          do: [{ a: 'show', who: 'you', on: true }, { a: 'clip', who: 'tam', clip: 'idle' }],
        },
        {
          close: 'fade', fadeMs: 800,
          cam: { from: { pos: [-1.9, 1.6, 4.9], look: [0, 1.1, 0.8], fov: 36 }, to: { pos: [-3.2, 2.4, 7.0], look: [0, 1.4, 0.8], fov: 42 }, ease: 'inOut' },
          say: [{ who: 'tam', text: "Oh, and there's a Raidori under the power line. It's waiting for you!", mood: 'glad' }],
          do: [{ a: 'clip', who: 'tam', clip: 'point', line: 0, t: 300 }, { a: 'release' }],
        },
      ],
    }],
  },
  {
    id: colourSceneId('marrowdig'),
    title: 'The miners remember',
    size: 'scene',
    recap: 'Marrowdig has its colour back, and the miners remember how to do their work. A Prismolith is waiting for you in the town square: go and talk to it.',
    parts: [{
      zoneId: 'marrowdig',
      anchor: { kind: 'npc', id: 'marrowdig.cutter' },
      time: 0.4,
      weather: 'none',
      harvest: 0,
      cast: [
        { kind: 'person', id: 'cutter', name: 'a cutter', npc: 'marrowdig.cutter', at: [0.55, 0, 0], yaw: 0 },
        { kind: 'person', id: 'petra', name: 'Petra Stonewright', npc: 'stone_gym', at: [-0.6, 0, 0.1], yaw: 0 },
        you(2.7, -0.9),
        ...called('marrowdig', [[[0.05, 0, 1.0], 0], [[1.95, 0, -0.5], -0.3], [[-2.15, 0, -0.65], 0.25], [[-1.05, 0, 1.15], 0.2]]),
      ],
      shots: [
        {
          open: 'fade', fadeMs: 700, ms: 5600, lead: 800,
          cam: { from: { pos: [1.5, 1.6, 5.8], look: [0.05, 1.1, 0], fov: 38 }, to: { pos: [1.1, 1.5, 5.1], look: [0.05, 1.1, 0], fov: 37 }, ease: 'inOut' },
          say: [{ who: 'cutter', text: "I know how to cut stone again! You look for the line, and you hit it right there.", mood: 'glad' }],
          do: [{ a: 'music', theme: 'marrow', stems: { base: 0.8, biome: 1 }, ms: 1800 }, { a: 'clip', who: 'cutter', clip: 'use', line: 0, t: 1500 }, { a: 'look', who: 'petra', at: { on: 'cutter', at: 'head' } }, { a: 'mood', who: 'petra', mood: 'glad' }],
        },
        {
          ms: 4600,
          cam: { from: { pos: [0.1, 0.62, 4.5], look: [-0.1, 0.78, 0], fov: 40 }, to: { pos: [-0.1, 0.62, 4.25], look: [-0.1, 0.78, 0], fov: 40 }, ease: 'linear' },
          say: [{ who: 'petra', text: 'And Pebblit, Lithokrysm, Caldermole and Dustcub are back home in our mine.', mood: 'glad' }],
          do: [{ a: 'show', who: 'you', on: false }, { a: 'look', who: 'petra', at: null }, { a: 'clip', who: 'pebblit', clip: 'celebrate', t: 500 }, { a: 'clip', who: 'dustcub', clip: 'celebrate', t: 1600 }, { a: 'clip', who: 'caldermole', clip: 'celebrate', t: 2700 }, { a: 'clip', who: 'lithokrysm', clip: 'celebrate', t: 3300 }],
        },
        {
          cam: face('petra', 1, 0.2),
          say: [{ who: 'petra', text: 'The Office saved us with the Ewamon from your road, and you still helped us. Thank you.', mood: 'glad' }],
          do: [{ a: 'show', who: 'you', on: true }],
        },
        {
          close: 'fade', fadeMs: 800,
          cam: { from: { pos: [1.3, 1.6, 5.4], look: [-0.1, 1.05, 0.6], fov: 38 }, to: { pos: [1.7, 2.3, 7.0], look: [-0.1, 1.15, 0.6], fov: 42 }, ease: 'inOut' },
          say: [{ who: 'petra', text: "There's a Prismolith in the square, and it's waiting for you. Go and say hello!", mood: 'glad' }],
          do: [{ a: 'clip', who: 'petra', clip: 'point', line: 0, t: 300 }, { a: 'release' }],
        },
      ],
    }],
  },
  {
    id: colourSceneId('hollow_route'),
    title: 'More than flowers',
    size: 'scene',
    recap: 'Hollow Road was the first place that ever went grey. Now it is in full colour again. A Hollowmane is waiting for you by the road: go and talk to it.',
    parts: [{
      zoneId: 'hollow_route',
      anchor: { kind: 'npc', id: 'hollow_route.pilgrim' },
      time: 0.72,
      weather: 'none',
      harvest: 0,
      cast: [
        npc('pilgrim', 'a Grey Year pilgrim', 'hollow_route.pilgrim'), you(2.5, -0.9),
        ...called('hollow_route', [[[-0.7, 0, 0.9], 0.2], [[1.65, 0, 0.1], -0.25], [[0.7, 0, 1.15], -0.1], [[-1.5, 0, 1.15], 0.3]]),
      ],
      shots: [
        {
          open: 'fade', fadeMs: 700, ms: 5600, lead: 900,
          cam: { from: { pos: [3.2, 1.6, 5.4], look: [0, 1.2, 0.2], fov: 38 }, to: { pos: [2.2, 1.5, 4.5], look: [0, 1.1, 0.2], fov: 35 }, ease: 'inOut' },
          say: [{ who: 'pilgrim', text: "I've brought flowers to this grey road every autumn. And now look at it!", mood: 'glad' }],
          do: [{ a: 'music', theme: 'vesper', stems: { base: 0.8, biome: 1 }, ms: 1800 }, { a: 'look', who: 'pilgrim', at: [1.2, 2.4, 4] }, { a: 'look', who: 'pilgrim', at: null, line: 0, t: 2600 }],
        },
        {
          ms: 4600,
          cam: { from: { pos: [-0.3, 0.6, 4.7], look: [0, 0.72, 0.1], fov: 40 }, to: { pos: [0, 0.6, 4.4], look: [0, 0.72, 0.1], fov: 40 }, ease: 'linear' },
          say: [{ who: 'pilgrim', text: 'Nettlewisp, Zaptus, Hexroach and Murkrat. Ewamon like these saved my mother in the Grey Year.', mood: 'glad' }],
          do: [{ a: 'show', who: 'you', on: false }, { a: 'clip', who: 'pilgrim', clip: 'kneel', loop: true }, { a: 'clip', who: 'nettlewisp', clip: 'celebrate', t: 400 }, { a: 'clip', who: 'zaptus', clip: 'celebrate', t: 1300 }, { a: 'clip', who: 'hexroach', clip: 'celebrate', t: 2100 }, { a: 'clip', who: 'murkrat', clip: 'celebrate', t: 2900 }],
        },
        {
          cam: face('pilgrim', -1, 0.2),
          say: [{ who: 'pilgrim', text: 'I always wanted to thank them, and now I can. And thank you for bringing them home!', mood: 'glad' }],
          do: [{ a: 'show', who: 'you', on: true }, { a: 'clip', who: 'pilgrim', clip: 'idle' }, { a: 'clip', who: 'pilgrim', clip: 'bow', fromEnd: true, t: 1600 }],
        },
        {
          close: 'fade', fadeMs: 800,
          cam: { from: { pos: [1.7, 1.6, 4.9], look: [-0.1, 1.1, 0.8], fov: 36 }, to: { pos: [2.8, 2.5, 6.9], look: [-0.1, 1.15, 0.8], fov: 40 }, ease: 'inOut' },
          say: [{ who: 'pilgrim', text: "A Hollowmane is waiting for you by the road. It's big, but it's very gentle!", mood: 'glad' }],
          do: [{ a: 'clip', who: 'pilgrim', clip: 'point', line: 0, t: 300 }, { a: 'release' }],
        },
      ],
    }],
  },
  {
    // every shot of `the_ledger` again, and this time the card goes away and the names come back
    id: colourSceneId(RECOLOUR_LAST),
    title: 'Varn reads the names',
    size: 'film',
    recap: "Varn read out the names herself, from memory. The Observatory was the last grey place, and it has its colour back. Open your quests and take your reward: you've earned it!",
    parts: [{
      zoneId: 'umbral_observatory',
      anchor: { kind: 'npc', id: 'umbral_observatory.comptroller_varn' },
      time: 0.75,
      weather: 'none',
      harvest: 2,
      cast: [
        npc('varn', 'Comptroller Odile Varn', 'umbral_observatory.comptroller_varn'), you(3.0, -0.9),
        { kind: 'person', id: 'quill', name: 'Bursar Elias Quill', npc: 'umbral_observatory.bursar_quill', at: [1.9, 0, 0.9], yaw: 0.9 },
        { kind: 'person', id: 'sable', name: 'Sable', npc: 'umbral_observatory.sable', at: [-2.1, 0, 1.2], yaw: -0.9 },
        { kind: 'prop', id: 'lens', model: 'great_lens', at: [0, 0, -4.2], yaw: 0 },
        { kind: 'prop', id: 'card', model: 'name_card', at: [0, 0.03, 0], yaw: Math.PI, scale: 1.4, held: { by: 'varn', hand: 'right', tilt: -0.6 } },
        one('dustcub', [0.45, 0, 0.75], 0.4), one('flampling', [-0.55, 0, 0.95], -0.3), one('stormchick', [-0.95, 0, 0.5], -0.4),
        one('mudbub', [1.0, 0, 0.1], 0.3), one('slushpup', [1.35, 0, -0.55], 0.3), one('glowtent', [0.75, 0, -0.75], 0.2),
        one('nettlewisp', [-1.1, 0, -0.35], -0.3), one('zaptus', [-1.65, 0, -0.1], -0.4), one('shardling', [-0.8, 0, -1.1], -0.2),
      ],
      shots: [
        {
          // she waits by the lens, in a room without colour
          open: 'fade', fadeMs: 1300, ms: 8200, lead: 1500,
          cam: { from: { pos: [4.0, 0.9, 6.6], look: [-0.2, 2.0, -3], fov: 46 }, to: { pos: [2.5, 1.35, 5.2], look: [-0.1, 1.45, -1], fov: 40 }, ease: 'inOut' },
          say: [{ who: 'varn', text: 'You came. This is the last grey place, and I made it grey myself. So this time, I would like to read the names.', mood: 'neutral' }],
          do: [{ a: 'grade', exposure: 1.18, vignette: 0.34 }, { a: 'music', theme: 'shrine', stems: { base: 0.5, night: 0.6 }, ms: 2600 }, { a: 'turn', who: 'lens', part: 'disc', axis: 'x', to: -0.35, ms: 9000 }],
        },
        {
          cam: { from: { pos: { on: 'quill', at: 'head', off: [-1.85, 0.05, 0.6] }, look: { on: 'quill', at: 'head', off: [0, -0.12, 0] }, fov: 32 }, to: { pos: { on: 'quill', at: 'head', off: [-1.72, 0.05, 0.55] }, look: { on: 'quill', at: 'head', off: [0, -0.12, 0] }, fov: 32 }, ease: 'linear' },
          say: [{ who: 'quill', text: 'I brought the book, Comptroller. All of the names are in it.', mood: 'neutral' }],
          do: [{ a: 'look', who: 'quill', at: { on: 'varn', at: 'head' } }],
        },
        {
          // the card, one more time
          lead: 1500,
          cam: { from: { pos: [0.62, 1.5, 2.1], look: { on: 'varn', at: 'head', off: [0, -0.22, 0] }, fov: 32 }, to: { pos: [0.52, 1.5, 1.75], look: { on: 'varn', at: 'head', off: [0, -0.12, 0] }, fov: 31 }, ease: 'inOut' },
          say: [{ who: 'varn', text: "Thank you, Elias. But I don't need the book today. And I don't need my card.", mood: 'neutral' }],
          do: [{ a: 'clip', who: 'varn', clip: 'hand_over' }, { a: 'look', who: 'varn', at: [0.1, 0.9, 0.6] }, { a: 'look', who: 'varn', at: null, line: 0 }, { a: 'show', who: 'card', on: false, line: 0, t: 2900 }, { a: 'clip', who: 'varn', clip: 'idle', line: 0, t: 2900 }, { a: 'hush', to: 0.2, ms: 2500, line: 0, t: 2000 }],
        },
        {
          // the first name, and the colour begins at her feet
          ms: 6200, lead: 900,
          cam: { from: { pos: [-1.3, 0.75, 3.1], look: [0.05, 0.85, 0.2], fov: 38 }, to: { pos: [-1.0, 0.7, 2.7], look: [0.1, 0.8, 0.2], fov: 37 }, ease: 'linear' },
          say: [{ who: 'varn', text: 'Dustcub. One of you fell asleep on my shoe once. I remember you.', mood: 'sad', gap: 700 }],
          do: [
            { a: 'show', who: 'you', on: false },
            { a: 'grey', to: 0, at: { on: 'varn' }, ms: 26000, line: 0, t: 900 },
            { a: 'stinger', id: 'ui_stinger_restored', line: 0, t: 900 }, { a: 'hush', to: 0.7, ms: 3000, line: 0, t: 900 },
            { a: 'show', who: 'dustcub', on: true, ms: 900, line: 0, t: 900 }, { a: 'fx', fx: 'motes', at: { on: 'dustcub' }, color: '#fff2cf', scale: 0.7, line: 0, t: 700 },
            { a: 'look', who: 'varn', at: { on: 'dustcub' }, line: 0, t: 1500 }, { a: 'clip', who: 'dustcub', clip: 'celebrate', line: 0, t: 2600 }, { a: 'mood', who: 'varn', mood: 'glad', line: 0, t: 3000 },
          ],
        },
        {
          // the half circle round her, and with every name somebody stands there
          ms: 13000, lead: 500,
          cam: {
            from: { pos: [-2.4, 1.0, 3.2], look: [-0.1, 0.95, 0], fov: 38 },
            via: [{ pos: [0, 1.05, 3.9], look: [0, 0.95, 0], fov: 39 }],
            to: { pos: [2.5, 1.15, 3.7], look: [0.05, 0.95, -0.1], fov: 40 }, ease: 'linear',
          },
          say: [
            { who: 'varn', text: 'Flampling and Stormchick. You sang all day, even in here.', mood: 'glad', gap: 500 },
            { who: 'varn', text: 'Mudbub, Slushpup and Glowtent, from the old marsh.', mood: 'glad', gap: 500 },
            { who: 'varn', text: 'Nettlewisp and Zaptus, from the very first road. And brave little Shardling.', mood: 'glad' },
          ],
          do: [
            { a: 'look', who: 'varn', at: null },
            { a: 'music', theme: 'grove', stems: { base: 0.8, biome: 1 }, ms: 4000 }, { a: 'hush', to: 1, ms: 3000 },
            { a: 'show', who: 'flampling', on: true, ms: 800, line: 0, t: 300 }, { a: 'show', who: 'stormchick', on: true, ms: 800, line: 0, t: 1000 }, { a: 'clip', who: 'flampling', clip: 'celebrate', line: 0, t: 1700 },
            { a: 'show', who: 'mudbub', on: true, ms: 800, line: 1, t: 200 }, { a: 'show', who: 'slushpup', on: true, ms: 800, line: 1, t: 800 }, { a: 'show', who: 'glowtent', on: true, ms: 800, line: 1, t: 1500 }, { a: 'clip', who: 'mudbub', clip: 'celebrate', line: 1, t: 1800 },
            { a: 'show', who: 'nettlewisp', on: true, ms: 800, line: 2, t: 200 }, { a: 'show', who: 'zaptus', on: true, ms: 800, line: 2, t: 900 }, { a: 'show', who: 'shardling', on: true, ms: 800, line: 2, t: 2800 }, { a: 'clip', who: 'zaptus', clip: 'celebrate', line: 2, t: 2200 },
            { a: 'fx', fx: 'motes', at: { on: 'varn' }, color: '#fff2cf', scale: 1.6, line: 1 },
            { a: 'grade', exposure: 1.1, vignette: 0.22, ms: 9000 },
          ],
        },
        {
          cam: face('sable', 1, 0.2),
          say: [{ who: 'sable', text: "She didn't miss a single one! I really didn't think she could do that.", mood: 'glad' }],
          do: [{ a: 'show', who: 'you', on: true }, { a: 'face', who: 'sable', toward: { on: 'you' }, ms: 1 }, { a: 'look', who: 'sable', at: { on: 'you', at: 'head' } }],
        },
        {
          // the lens turns up and lets the light through
          ms: 7400, lead: 1200,
          cam: { from: { pos: [1.7, 0.9, 4.4], look: [0, 1.9, -3], fov: 44 }, to: { pos: [1.2, 0.8, 4.0], look: [0, 2.6, -4], fov: 48 }, ease: 'inOut' },
          say: [{ who: 'varn', text: 'I used this lens to take Ewamon apart. Tonight, I would like to look at the stars through it.', mood: 'neutral' }],
          do: [
            { a: 'turn', who: 'lens', part: 'disc', axis: 'x', to: -1.35, ms: 4200, t: 300 }, { a: 'face', who: 'varn', toward: { on: 'lens' }, ms: 900 }, { a: 'clip', who: 'varn', clip: 'look_up', t: 900 }, { a: 'clip', who: 'quill', clip: 'look_up', t: 1500 }, { a: 'clip', who: 'sable', clip: 'look_up', t: 1300 },
            { a: 'fx', fx: 'beam', at: [0, 0.4, -4.2], color: '#ffe9b8', scale: 3, t: 3600 }, { a: 'fx', fx: 'beam', at: [0, 0.4, -4.2], color: '#ffe9b8', scale: 3, t: 5000 },
            { a: 'show', who: 'you', on: false }, { a: 'face', who: 'sable', toward: { on: 'lens' }, ms: 600 }, { a: 'look', who: 'sable', at: null },
            { a: 'env', time: 0.77, ms: 9000 },
          ],
        },
        {
          lead: 700,
          cam: face('varn', 1, 0.3),
          say: [{ who: 'varn', text: 'My name is Odile Varn. I remember all of them, and I will remember you. Thank you for staying with me.', mood: 'glad', gap: 500 }],
          do: [{ a: 'show', who: 'you', on: true }, { a: 'face', who: 'varn', toward: 0, ms: 1 }, { a: 'clip', who: 'varn', clip: 'idle' }, { a: 'clip', who: 'quill', clip: 'idle' }, { a: 'clip', who: 'sable', clip: 'idle' }, { a: 'face', who: 'sable', toward: { on: 'varn' }, ms: 1 }],
        },
        {
          // everybody, the light, and the whole place in colour (a low wall stands from eight metres out: the lens stays before it)
          ms: 6800, close: 'fade', fadeMs: 1300,
          cam: { from: { pos: [1.9, 1.35, 5.6], look: [0, 1.4, -1.5], fov: 42 }, to: { pos: [3.0, 3.1, 7.2], look: [-0.35, 2.25, -3], fov: 54 }, ease: 'inOut' },
          do: [
            { a: 'fx', fx: 'beam', at: [0, 0.4, -4.2], color: '#ffe9b8', scale: 3, t: 200 }, { a: 'fx', fx: 'beam', at: [0, 0.4, -4.2], color: '#ffe9b8', scale: 3, t: 1600 }, { a: 'fx', fx: 'beam', at: [0, 0.4, -4.2], color: '#ffe9b8', scale: 3, t: 3000 }, { a: 'fx', fx: 'beam', at: [0, 0.4, -4.2], color: '#ffe9b8', scale: 3, t: 4400 },
            { a: 'fx', fx: 'motes', at: [0, 0.2, 0], color: '#fff2cf', scale: 2.4, t: 300 },
            { a: 'clip', who: 'dustcub', clip: 'celebrate', t: 400 }, { a: 'clip', who: 'stormchick', clip: 'celebrate', t: 900 }, { a: 'clip', who: 'glowtent', clip: 'celebrate', t: 1300 }, { a: 'clip', who: 'shardling', clip: 'celebrate', t: 1900 }, { a: 'clip', who: 'slushpup', clip: 'celebrate', t: 2300 },
            { a: 'grade', exposure: 1.32, vignette: 0.18, ms: 3500 }, { a: 'clip', who: 'sable', clip: 'cheer', t: 700 }, { a: 'release', t: 5000 },
          ],
        },
      ],
    }],
  },
];
