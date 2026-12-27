/** The night the eight lamps of Skyrend were lit (.design/skyrend.md): after the first round against the clock, once. Positions from the middle of the square. */
import { LAMPS_SCENE_ID } from '../sceneIds';
import type { SceneDef } from './types';

export const SKYREND_SCENES: readonly SceneDef[] = [
  {
    id: LAMPS_SCENE_ID,
    title: 'Eight new lights',
    size: 'scene',
    recap: 'You flew past all eight bells of Skyrend and lit the lamp in each of them. They hang where eight stars used to be, and they will burn every night from now on.',
    parts: [{
      zoneId: 'skyrend',
      anchor: { kind: 'point', x: 0, z: 0, yaw: 0 },
      time: 0.9,
      weather: 'none',
      cast: [
        { kind: 'person', id: 'astronomer', name: 'the astronomer', npc: 'skyrend.astronomer', at: [0.75, 0, 11.4], yaw: 0 },
        { kind: 'player', id: 'you', at: [-0.75, 0, 11.7], yaw: 0.1 },
      ],
      shots: [
        {
          // the two of them on the square, looking up
          open: 'fade', fadeMs: 900, ms: 4600, lead: 1000,
          cam: { from: { pos: [1.9, 1.15, 15.4], look: { on: 'astronomer', at: 'head', off: [0, 0.02, 0] }, fov: 34 }, to: { pos: [1.5, 1.1, 14.6], look: { on: 'astronomer', at: 'head', off: [0, 0.06, 0] }, fov: 33 }, ease: 'linear' },
          say: [{ who: 'astronomer', text: "Wait, I'm counting. Six, seven, eight! They're all burning!", mood: 'glad' }],
          do: [{ a: 'music', theme: 'sky', stems: { night: 0.9 }, ms: 1500 }, { a: 'clip', who: 'astronomer', clip: 'look_up', t: 300 }, { a: 'clip', who: 'you', clip: 'look_up', t: 900 }],
        },
        {
          // up, until the town is small and the eight of them are what there is
          ms: 9800, lead: 700,
          cam: { from: { pos: [-2, 5, 24], look: [0, 9, -6], fov: 46 }, via: [{ pos: [-3, 26, 52], look: [0, 8, -6], fov: 52 }], to: { pos: [-4, 72, 98], look: [-2, 0, 10], fov: 62 }, ease: 'inOut' },
          say: [
            { who: 'astronomer', over: true, text: 'I have three hundred maps of the sky, one for every year. Every map has fewer stars than the one before it.', gap: 700 },
            { who: 'astronomer', over: true, text: 'But today I can draw a new one, with eight lights more! That has never happened before!' },
          ],
          do: [{ a: 'sfx', id: 'bell_toll', t: 1200 }, { a: 'sfx', id: 'bell_toll', t: 6400 }],
        },
        {
          ms: 3800,
          cam: { from: { pos: { on: 'astronomer', at: 'head', off: [-0.5, 0.05, 1.8] }, look: { on: 'astronomer', at: 'head', off: [0, -0.03, 0] }, fov: 30 }, to: { pos: { on: 'astronomer', at: 'head', off: [-0.42, 0.05, 1.6] }, look: { on: 'astronomer', at: 'head', off: [0, -0.03, 0] }, fov: 29 }, ease: 'linear' },
          say: [{ who: 'astronomer', text: 'Thank you so much! Now I need to buy a bigger sheet of paper.', mood: 'glad' }],
        },
      ],
    }],
  },
];
