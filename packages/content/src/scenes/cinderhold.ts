/** Somebody heard the old anvil (.design/cinderhold.md): after the first ring of one's own, once. Positions from where the trainer stands to work, forward = the anvil and the lava. */
import { RING_FORGE } from '../data/ringForge';
import { RING_SCENE_ID } from '../sceneIds';
import type { SceneDef, Spot, V3 } from './types';

/** Round the trainer, from the jetty's deck: a point of the part's own would be measured from the bed of the lava. `right` is west here. */
const over = (right: number, up: number, forward: number): Spot => ({ on: 'you', at: 'feet', off: [right, up, forward] satisfies V3 });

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
        { kind: 'person', id: 'karn', name: 'Karn Emberlitt', npc: 'blaze_gym', at: [1.35, 0, -4.6], yaw: 0 },
        { kind: 'player', id: 'you', at: [0, 0, -0.15], yaw: 0 },
      ],
      shots: [
        {
          // over the anvil, back along the jetty: you at work, and somebody coming
          open: 'fade', fadeMs: 700, ms: 6200, lead: 1700,
          cam: { from: { pos: over(0.8, 1.55, 2.9), look: over(0.1, 1.12, -0.6), fov: 36 }, to: { pos: over(0.72, 1.55, 2.6), look: over(0.12, 1.14, -0.6), fov: 35 }, ease: 'linear' },
          say: [{ who: 'karn', text: 'I heard that from the hall. I knew the sound before I knew what it was.', mood: 'neutral' }],
          do: [
            { a: 'music', theme: 'cinder', stems: { base: 0.35, night: 0.8 }, ms: 1500 }, { a: 'walk', who: 'karn', to: [0.78, 0, -1.45], ms: 2900 },
            { a: 'face', who: 'you', toward: { on: 'karn' }, ms: 600, line: 0, t: 500 }, { a: 'look', who: 'karn', at: over(-0.1, 0.8, 1.2), line: 0, t: 900 },
          ],
        },
        {
          ms: 4600,
          cam: { from: { pos: { on: 'karn', at: 'head', off: [0.62, 0.02, 1.5] }, look: { on: 'karn', at: 'head', off: [-0.05, -0.08, 0] }, fov: 31 }, to: { pos: { on: 'karn', at: 'head', off: [0.55, 0.02, 1.36] }, look: { on: 'karn', at: 'head', off: [-0.05, -0.07, 0] }, fov: 30 }, ease: 'linear' },
          say: [{ who: 'karn', text: "That's my father's anvil. He took the corner off it himself, the year I was born.", mood: 'glad' }],
        },
        {
          // the anvil, and the corner that is not there
          ms: 3600,
          cam: { from: { pos: over(-1.25, 1.35, 0.1), look: over(-0.25, 0.74, 1.3), fov: 30 }, to: { pos: over(-1.1, 1.22, 0.3), look: over(-0.3, 0.76, 1.3), fov: 27 }, ease: 'inOut' },
          say: [{ who: 'karn', over: true, text: "There's one in my forge with the same corner gone.", gap: 900 }],
        },
        {
          ms: 5200, lead: 1100,
          cam: { from: { pos: { on: 'karn', at: 'head', off: [0.42, 0, 1.3] }, look: { on: 'karn', at: 'head', off: [0, -0.05, 0] }, fov: 28 }, to: { pos: { on: 'karn', at: 'head', off: [0.36, 0, 1.12] }, look: { on: 'karn', at: 'head', off: [0, -0.05, 0] }, fov: 27 }, ease: 'linear' },
          say: [{ who: 'karn', text: 'He only ever had the one.', mood: 'worried', gap: 1200 }],
          do: [{ a: 'hush', to: 0.4, ms: 900 }],
        },
        {
          ms: 6400,
          cam: { from: { pos: over(1.75, 1.75, 2.9), look: over(0.3, 0.95, -0.7), fov: 36 }, to: { pos: over(1.9, 2.7, 4.9), look: over(0.3, 0.8, -0.8), fov: 42 }, ease: 'inOut' },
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
