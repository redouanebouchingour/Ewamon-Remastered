/** Somebody heard the old anvil (.design/cinderhold.md): after the first ring of one's own, once. Positions from where the trainer stands to work, forward = the anvil and the lava. */
import { RING_FORGE } from '../data/ringForge';
import { RING_SCENE_ID } from '../sceneIds';
import type { SceneDef } from './types';

export const CINDERHOLD_SCENES: readonly SceneDef[] = [
  {
    id: RING_SCENE_ID,
    title: 'The one anvil',
    size: 'scene',
    recap: "You made a ring of your own on the anvil that came through the Emberlitt fire. Karn heard it from his hall. There is one just like it in his forge, and his father only ever had the one.",
    parts: [{
      zoneId: 'cinderhold',
      anchor: { kind: 'point', x: RING_FORGE.stand.x, z: RING_FORGE.stand.z, yaw: RING_FORGE.stand.angle },
      time: 0.77,
      weather: 'none',
      cast: [
        { kind: 'person', id: 'karn', name: 'Karn Emberlitt', npc: 'blaze_gym', at: [0.95, 0, -4.6], yaw: 0 },
        { kind: 'player', id: 'you', at: [0, 0, -0.15], yaw: 0 },
      ],
      shots: [
        {
          // over the anvil, back along the jetty: you at work, and somebody coming
          open: 'fade', fadeMs: 700, ms: 6200, lead: 1700,
          cam: { from: { pos: [-1.15, 1.35, 2.75], look: { on: 'you', at: 'head', off: [0.15, -0.12, -0.6] }, fov: 34 }, to: { pos: [-0.95, 1.4, 2.45], look: { on: 'you', at: 'head', off: [0.2, -0.1, -0.6] }, fov: 33 }, ease: 'linear' },
          say: [{ who: 'karn', text: 'I heard that from the hall. I knew the sound before I knew what it was.', mood: 'neutral' }],
          do: [
            { a: 'music', theme: 'cinder', stems: { base: 0.35, night: 0.8 }, ms: 1500 }, { a: 'walk', who: 'karn', to: [0.35, 0, -1.5], ms: 2900 },
            { a: 'face', who: 'you', toward: { on: 'karn' }, ms: 600, line: 0, t: 500 }, { a: 'look', who: 'karn', at: [0, 0.75, 1.2], line: 0, t: 900 },
          ],
        },
        {
          ms: 4600,
          cam: { from: { pos: [-0.75, 1.42, 0.35], look: { on: 'karn', at: 'head', off: [0, -0.06, 0] }, fov: 31 }, to: { pos: [-0.68, 1.42, 0.2], look: { on: 'karn', at: 'head', off: [0, -0.05, 0] }, fov: 30 }, ease: 'linear' },
          say: [{ who: 'karn', text: "That's my father's anvil. He took the corner off it himself, the year I was born.", mood: 'glad' }],
        },
        {
          // the anvil, and the corner that is not there
          ms: 3600,
          cam: { from: { pos: [-1.35, 1.25, 0.25], look: [-0.2, 0.74, 1.2], fov: 30 }, to: { pos: [-1.2, 1.12, 0.45], look: [-0.25, 0.76, 1.2], fov: 27 }, ease: 'inOut' },
          say: [{ who: 'karn', over: true, text: "There's one in my forge with the same corner gone.", gap: 900 }],
        },
        {
          ms: 5200, lead: 1100,
          cam: { from: { pos: { on: 'karn', at: 'head', off: [-0.55, 0.02, 1.5] }, look: { on: 'karn', at: 'head', off: [0, -0.04, 0] }, fov: 29 }, to: { pos: { on: 'karn', at: 'head', off: [-0.5, 0.02, 1.32] }, look: { on: 'karn', at: 'head', off: [0, -0.04, 0] }, fov: 28 }, ease: 'linear' },
          say: [{ who: 'karn', text: 'He only ever had the one.', mood: 'worried', gap: 1200 }],
          do: [{ a: 'hush', to: 0.4, ms: 900 }],
        },
        {
          ms: 6400,
          cam: { from: { pos: [2.6, 1.7, 3.1], look: [0.1, 0.85, -0.5], fov: 38 }, to: { pos: [3.6, 2.5, 4.6], look: [0, 0.8, -0.8], fov: 42 }, ease: 'inOut' },
          say: [
            { who: 'karn', text: "Well. Let's see that ring. ...It's crooked. So were his.", mood: 'glad' },
            { who: 'karn', text: 'Thank you for waking it up. Come and hit it whenever you like.', mood: 'glad' },
          ],
          do: [{ a: 'hush', to: 1, ms: 900 }, { a: 'look', who: 'karn', at: { on: 'you', at: 'chest' } }, { a: 'clip', who: 'karn', clip: 'talk_b', line: 1 }],
        },
      ],
    }],
  },
];
