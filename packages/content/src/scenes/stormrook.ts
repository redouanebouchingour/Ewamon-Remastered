/** The night line of Stormrook goes on (.design/stormrook.md): once, after the meter-reader has looked at the dial. Positions from the last house's post, forward = south, right = west: the town lies to the left. */
import { linePost } from '../nightLine';
import { LINE_SCENE_ID } from '../sceneIds';
import type { SceneDef } from './types';

const HOME = linePost('south')!;

export const STORMROOK_SCENES: readonly SceneDef[] = [
  {
    id: LINE_SCENE_ID,
    title: 'The quiet street',
    size: 'scene',
    recap: "You strung Stormrook's own old line, five lamps on one reel, and the meter-reader wrote it down small. The street that was dark every night has its lamps back, and a cat.",
    parts: [{
      zoneId: 'stormrook',
      anchor: { kind: 'point', x: HOME.x, z: HOME.z, yaw: 0 },
      time: 0.9,
      weather: 'none',
      cast: [
        { kind: 'person', id: 'child', name: 'a child', npc: 'stormrook.child', at: [0.35, 0, 1.55], yaw: 0 },
        { kind: 'player', id: 'you', at: [-0.65, 0, 1.35], yaw: 0.1 },
      ],
      shots: [
        {
          // the two of them, and as good as nothing else
          open: 'fade', fadeMs: 900, ms: 4300, lead: 1100,
          cam: { from: { pos: [1.5, 1.0, 4.6], look: { on: 'child', at: 'head', off: [-0.2, 0.05, 0] }, fov: 34 }, to: { pos: [1.3, 1.0, 4.3], look: { on: 'child', at: 'head', off: [-0.2, 0.08, 0] }, fov: 33 }, ease: 'linear' },
          say: [{ who: 'child', text: "It's gone eight. This is when I know where everything is.", mood: 'neutral' }],
          do: [{ a: 'music', theme: 'storm', stems: { base: 0.2, night: 0.8 }, ms: 1500 }, { a: 'clip', who: 'child', clip: 'look_up', t: 3200 }],
        },
        {
          // up over the roofs while the current goes from post to post
          ms: 7600, lead: 700,
          cam: { from: { pos: [3, 4, 14], look: [-4, 2, -6], fov: 44 }, via: [{ pos: [-8, 24, 31], look: [-18, 0, -15], fov: 50 }], to: { pos: [-18, 58, 50], look: [-24, 0, -22], fov: 56 }, ease: 'inOut' },
          say: [{ who: 'child', over: true, text: 'One. Two. That one hums, so that is a coil. One. Two.', gap: 900 }],
        },
        {
          ms: 4400, lead: 700,
          cam: { from: { pos: { on: 'child', at: 'head', off: [-0.5, 0.02, 1.7] }, look: { on: 'child', at: 'head', off: [0, -0.04, 0] }, fov: 31 }, to: { pos: { on: 'child', at: 'head', off: [-0.42, 0.02, 1.5] }, look: { on: 'child', at: 'head', off: [0, -0.04, 0] }, fov: 30 }, ease: 'linear' },
          say: [{ who: 'child', text: "The bucket's red. Nobody said it was red.", mood: 'glad' }],
        },
      ],
    }],
  },
];
