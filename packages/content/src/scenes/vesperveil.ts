/**
 * Linnet is home (.design/vesperveil.md): after the first walk, once. Positions from the post with the cord, forward = away from the house, right = to the left of somebody who looks at the
 * door. The lantern itself hangs on that post in the world (render `worldfx/homeward.ts`); the scene only looks at it.
 */
import { HOME_DOORS } from '../data/homeward';
import { HOMEWARD_SCENE_ID } from '../sceneIds';
import type { SceneDef } from './types';

const DOOR = HOME_DOORS.find((d) => d.id === 'thatch')!;

export const VESPERVEIL_SCENES: readonly SceneDef[] = [
  {
    id: HOMEWARD_SCENE_ID,
    title: 'Linnet is home',
    size: 'scene',
    recap: "A lantern that nobody carries followed you through the dark, and you took it home. It is Linnet's, who used to walk others home. Tell Nyx Hollow what you heard at the door.",
    parts: [{
      zoneId: 'vesperveil',
      anchor: { kind: 'point', x: DOOR.x, z: DOOR.z, yaw: DOOR.yaw },
      time: 0.93,
      weather: 'none',
      cast: [
        { kind: 'player', id: 'you', at: [0.15, 0, 1.75], yaw: Math.PI },
        { kind: 'person', id: 'maker', name: 'a lantern-maker', npc: 'vesperveil.lantern_maker', at: [-1.1, 0, 6.2], yaw: Math.PI },
      ],
      shots: [
        {
          // past the lantern on its post, at the face that has not looked round all this time
          open: 'fade', fadeMs: 900, ms: 6400, lead: 2400,
          cam: { from: { pos: [0.75, 1.72, -0.55], look: { on: 'you', at: 'head', off: [0, -0.05, 0] }, fov: 34 }, to: { pos: [0.62, 1.66, -0.3], look: { on: 'you', at: 'head', off: [0, -0.02, 0] }, fov: 32 }, ease: 'linear' },
          say: [{ who: 'maker', text: "You can look round now. You did it! She's home.", mood: 'glad' }],
          do: [
            { a: 'music', theme: 'vesper', stems: { base: 0.2, night: 0.8 }, ms: 1800 }, { a: 'hush', to: 0.4, ms: 1200 }, { a: 'walk', who: 'maker', to: [-0.95, 0, 2.7], ms: 2600 },
            { a: 'clip', who: 'you', clip: 'look_up', line: 0, t: 700 },
          ],
        },
        {
          ms: 8200, lead: 600,
          cam: { from: { pos: [1.7, 1.45, 5.2], look: [-0.35, 1.25, 1.4], fov: 36 }, to: { pos: [1.45, 1.45, 4.7], look: [-0.35, 1.28, 1.4], fov: 35 }, ease: 'linear' },
          say: [
            { who: 'maker', text: 'My mother told me about her. When people were out late, she walked behind them with a light, until they were safely home.', mood: 'neutral' },
            { who: 'maker', text: 'She did that every single night. But nobody ever asked her where she lived herself.', mood: 'sad', gap: 500 },
          ],
        },
        {
          // the cord, close, and down over the fence: the old slip hangs lowest (0.86 m), with the bird on it
          ms: 5200, lead: 700,
          cam: { from: { pos: [-0.55, 1.5, 1.15], look: [-0.02, 0.92, 0.1], fov: 27 }, to: { pos: [-0.42, 1.38, 0.95], look: [-0.02, 0.89, 0.1], fov: 25 }, ease: 'inOut' },
          say: [{ who: 'maker', over: true, text: "Look, her name is on this old slip: Linnet. That's also a kind of bird, so we always thought it was just about the bird.", mood: 'neutral', gap: 900 }],
        },
        {
          // and back from the two of them, the door, and the light by it
          ms: 7200, lead: 1500, close: 'fade', fadeMs: 1400,
          cam: { from: { pos: [1.2, 1.7, 6.4], look: [-0.3, 1.5, 0.4], fov: 36 }, to: { pos: [1.9, 3.4, 11.4], look: [-0.4, 1.9, -0.6], fov: 40 }, ease: 'inOut' },
          say: [{ who: null, name: 'Somebody', over: true, text: 'All in. Everybody is home. Thank you.', gap: 1100 }],
          do: [{ a: 'hush', to: 0.1, ms: 700 }, { a: 'look', who: 'maker', at: { on: 'you', at: 'head' }, line: 0, t: 1500 }, { a: 'hush', to: 1, ms: 1800, line: 0, t: 2600 }],
        },
      ],
    }],
  },
];
