/** Act I's scenes (SPEC §3.23), in story order. Positions are local to each part's anchor: right, up, forward (m). */
import type { SceneDef } from './types';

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
        { kind: 'person', id: 'wynn', name: 'Prof. Wynn', npc: 'mirevale.wynn', at: [0, 0, 0], yaw: 0 },
        { kind: 'player', id: 'you', at: [0.15, 0, 1.9], yaw: Math.PI },
      ],
      shots: [
        {
          cam: { from: { pos: [2.6, 1.5, 3.6], look: [0, 1.25, 0.6], fov: 34 }, to: { pos: [2.1, 1.45, 3.2], look: [0, 1.3, 0.5], fov: 34 } },
          say: [{ who: 'wynn', beat: 0, mood: 'neutral' }],
          hold: 'page',
        },
        {
          cam: { from: { pos: [-0.55, 1.5, 2.5], look: { on: 'wynn', at: 'head' }, fov: 26 } },
          say: [{ who: 'wynn', beat: 1 }],
          hold: 'page',
        },
        {
          cam: { from: { pos: [0.7, 1.4, 1.7], look: { on: 'wynn', at: 'head' }, fov: 24 }, to: { pos: [0.6, 1.4, 1.5], look: { on: 'wynn', at: 'head' }, fov: 22 }, ease: 'linear' },
          say: [{ who: 'wynn', beat: 2, mood: 'worried' }],
          hold: 'page',
        },
        {
          cam: { from: { pos: [-3.6, 1.4, 0.8], look: [0.1, 1.15, 0.95], fov: 32 }, to: { pos: [-3.3, 1.4, 1.5], look: [0.1, 1.15, 0.95], fov: 32 } },
          say: [{ who: 'wynn', beat: 3, mood: 'glad' }],
          do: [{ a: 'clip', who: 'wynn', clip: 'hand_over', t: 200 }],
          hold: 'page',
        },
        {
          cam: { from: { pos: [1.9, 1.6, 4.2], look: [0, 1.2, 0.8], fov: 34 }, to: { pos: [2.2, 2.2, 5.0], look: [0, 1.1, 0.8], fov: 34 }, ease: 'in' },
          say: [{ who: 'wynn', beat: 4, mood: 'stern' }],
          hold: 'page',
        },
      ],
    }],
  },
];
