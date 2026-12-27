/**
 * The opening of a new account (SPEC §3.23). Two scenes with the player's choice between them: `OPENING` runs from the first
 * picture to "one of them is yours", `openingEnd` from the chosen partner to the player's first step. The square starts half
 * drained; the colour comes back from where the partner stands, which is what a second holder does to a memory.
 */
import type { CamPose, CastMember, SceneDef } from './types';

/** Part 1 is set in the world's own axes: anchored at the zone's middle, facing +z, so a point is [-x, up, z]. */
const SQUARE = { kind: 'point', x: 0, z: 0, yaw: 0 } as const;
/** Wynn's spot in Mirevale, facing the heart tree. */
const MEETING = { kind: 'npc', id: 'mirevale.wynn' } as const;

const WYNN: CastMember = { kind: 'person', id: 'wynn', name: 'Prof. Wynn', npc: 'mirevale.wynn', at: [0, 0, 0], yaw: 0 };
/** Where the three wait, by starter: in front of Wynn, facing the player. */
export const STARTER_SPOTS = { bramblecub: [1.15, 0, 1.4], glimfin: [0, 0, 1.55], cindercap: [-1.15, 0, 1.4] } as const;
export type OpeningStarter = keyof typeof STARTER_SPOTS;
const PARTNERS: readonly OpeningStarter[] = ['bramblecub', 'glimfin', 'cindercap'];
const YOU: CastMember = { kind: 'player', id: 'you', at: [0, 0, 3.6], yaw: Math.PI };

/** Where the player stands when the opening lets go (the last shot's own spot, in Mirevale): the server puts them there. */
export const OPENING_EXIT = { zoneId: 'mirevale', x: 3.01, z: -10.54, angle: 0 } as const;

/** The choice of a partner: Wynn whole, with air over her hair, and the three in front of her over their name cards (from 76 % of the height down). Nearer than this the lens cuts her hair, farther back a barrel of the square stands in the way. */
const STARTER_CHOICE: CamPose = { pos: [-0.7, 1.0, 4.7], look: [0, 0.59, 1.45], fov: 45 };

const vo = (text: string, gap?: number) => ({ who: null, name: 'Prof. Wynn', over: true, text, ...(gap !== undefined ? { gap } : {}) });

export const OPENING: SceneDef = {
  id: 'opening',
  title: 'Noon in Mirevale',
  size: 'film',
  recap: "The world is fading: places turn grey and people forget things. Prof. Wynn gave you a partner and a Dex. What you catch is saved in it and can't be forgotten.",
  parts: [
    {
      zoneId: 'mirevale',
      anchor: SQUARE,
      time: 0.56,
      weather: 'none',
      harvest: 1,
      cast: [{ kind: 'player', id: 'you', at: [-8.5, 0, -7], yaw: -0.9 }],
      shots: [
        {
          // down past the lantern tree
          open: 'fade', fadeMs: 1800, ms: 7600, lead: 1700,
          cam: { from: { pos: [-7, 17, 15], look: [0, 6, 0], fov: 44 }, via: [{ pos: [-10, 9, 12], look: [0, 4, 0], fov: 42 }], to: { pos: [-11, 3.2, 7], look: [-2, 3, -3], fov: 40 }, ease: 'inOut' },
          say: [vo('This world is made of memories.', 700)],
          do: [
            { a: 'music', theme: 'grove', stems: { night: 0.9 }, ms: 2500 },
            { a: 'grade', exposure: 0.92, vignette: 0.42 },
            { a: 'title', text: 'Ewamon', t: 3900, ms: 3300 },
            { a: 'stinger', id: 'ui_stinger_title', t: 3900 },
          ],
        },
        {
          cam: { from: { pos: [12, 1.6, 9], look: [-2, 3, -3], fov: 46 }, to: { pos: [9.5, 1.6, 9.6], look: [-2, 2.8, -3], fov: 46 }, ease: 'linear' },
          say: [vo('The trees, the towns, the light. As long as they are remembered, they exist.', 500), vo('And Ewamon? They are memories that came alive.')],
          do: [{ a: 'fx', fx: 'motes', at: [2, 0.2, 5], t: 400, scale: 1.6 }],
        },
        {
          cam: { from: { pos: [-6.3, 0.75, -5.0], look: { on: 'you', at: 'head', off: [0, 0.3, 0] }, fov: 30 }, to: { pos: [-6.7, 0.9, -5.3], look: { on: 'you', at: 'head', off: [0, 0.12, 0] }, fov: 28 }, ease: 'linear' },
          say: [vo('But the world has started to forget. Everything is slowly turning grey.', 500), vo('Nobody in this town asks why.', 900), vo('Except you.')],
          do: [{ a: 'clip', who: 'you', clip: 'look_up', t: 200 }],
        },
        {
          cam: { from: { pos: [-10.9, 1.25, -5.1], look: { on: 'you', at: 'chest' }, fov: 32 } },
          ms: 900,
          do: [{ a: 'face', who: 'you', toward: [-10.9, 0, -5.1], ms: 500 }],
          hold: 'look',
        },
      ],
    },
    {
      zoneId: 'mirevale',
      anchor: MEETING,
      time: 0.56,
      weather: 'none',
      harvest: 1,
      cast: [WYNN, YOU, ...PARTNERS.map((p): CastMember => ({ kind: 'creature', id: p, species: p, at: STARTER_SPOTS[p], yaw: 0, hidden: true }))],
      shots: [
        {
          cam: { from: { pos: [-3.5, 1.5, 4.6], look: [0, 1.15, 1.8], fov: 36 }, to: { pos: [-3.1, 1.45, 4.3], look: [0, 1.2, 1.7], fov: 36 } },
          say: [{ who: 'wynn', text: "There you are! You're the only one in town who keeps asking why the light is turning grey. I've been asking too.", mood: 'glad' }],
          do: [{ a: 'grade', exposure: 0.95, vignette: 0.36 }, { a: 'music', theme: 'grove', stems: { night: 0.5, biome: 0.6 }, ms: 2500 }],
        },
        {
          cam: { from: { pos: [-0.6, 1.45, 2.3], look: { on: 'wynn', at: 'head' }, fov: 27 }, to: { pos: [-0.5, 1.45, 2.0], look: { on: 'wynn', at: 'head' }, fov: 26 }, ease: 'linear' },
          say: [
            { who: 'wynn', text: "This is your Dex. Every Ewamon you catch is saved in it, and what is saved in it can't be forgotten." },
            { who: 'wynn', text: "The Office says it's normal that the world is fading. I used to work there, and I don't agree. I want to save it.", mood: 'worried' },
          ],
          do: [{ a: 'clip', who: 'wynn', clip: 'hand_over', t: 300 }],
        },
        {
          // through the player's eyes: from behind them their back stood before one of the three
          cam: { from: { pos: [-1.1, 1.25, 4.5], look: [0, 0.62, 1.3], fov: 46 }, to: STARTER_CHOICE, ease: 'out' },
          lead: 700,
          say: [{ who: 'wynn', text: "You'll need a partner. I caught these three on Mire Route, especially for you. Choose one!", mood: 'glad' }],
          do: [{ a: 'show', who: 'you', on: false } as const, ...PARTNERS.flatMap((p, i) => [
            { a: 'sfx', id: 'orb_break', t: 200 + i * 480 } as const,
            { a: 'fx', fx: 'orb_open', at: STARTER_SPOTS[p], t: 200 + i * 480 } as const,
            { a: 'show', who: p, on: true, ms: 420, t: 200 + i * 480 } as const,
            { a: 'clip', who: p, clip: 'enter', t: 200 + i * 480 } as const,
          ])],
        },
        {
          cam: { from: STARTER_CHOICE },
          ms: 700,
          hold: 'starter',
        },
      ],
    },
  ],
};

/** From the choice to the first step, for the partner the player took. */
export function openingEnd(partner: OpeningStarter): SceneDef {
  const at = STARTER_SPOTS[partner];
  const others = PARTNERS.filter((p) => p !== partner);
  return {
    id: 'opening',
    title: OPENING.title,
    size: 'film',
    recap: OPENING.recap,
    parts: [{
      zoneId: 'mirevale',
      anchor: MEETING,
      time: 0.56,
      weather: 'none',
      harvest: 1,
      cast: [WYNN, YOU, ...PARTNERS.map((p): CastMember => ({ kind: 'creature', id: p, species: p, at: STARTER_SPOTS[p], yaw: 0 }))],
      shots: [
        {
          // the partner comes; the two others go home
          ms: 3000,
          cam: { from: { pos: [at[0] * 0.5 - 1.2, 0.6, 3.4], look: { on: partner, at: 'chest' }, fov: 32 }, to: { pos: [-1.9, 0.8, 4.5], look: { on: partner, at: 'chest' }, fov: 34 }, ease: 'out' },
          do: [
            { a: 'clip', who: partner, clip: 'celebrate' },
            { a: 'walk', who: partner, to: [0.35, 0, 2.75], ms: 1300, t: 1100, run: true },
            { a: 'clip', who: 'you', clip: 'crouch', t: 1500 },
            ...others.flatMap((p) => [
              { a: 'fx', fx: 'orb_close', at: STARTER_SPOTS[p], t: 700 } as const,
              { a: 'show', who: p, on: false, ms: 420, t: 800 } as const,
            ]),
            { a: 'music', theme: 'grove', stems: { base: 0.8, biome: 1 }, ms: 1800 },
          ],
        },
        {
          // the colour comes back from where it stands
          ms: 5200, lead: 1500,
          cam: { from: { pos: [-2.4, 0.9, 4.9], look: [0.2, 0.7, 2.9], fov: 38 }, to: { pos: [-4.2, 2.3, 5.6], look: [0.4, 1.5, 0.6], fov: 50 }, ease: 'inOut' },
          say: [{ who: 'wynn', text: "Look, the colour is coming back! That's what happens when somebody remembers. It's the first Ewamon in your Dex.", mood: 'glad' }],
          do: [
            { a: 'grey', to: 0, at: { on: partner }, ms: 4600 },
            { a: 'fx', fx: 'burst', at: { on: partner }, color: '#fff2cf' },
            { a: 'fx', fx: 'motes', at: { on: partner }, t: 300, scale: 2 },
            { a: 'stinger', id: 'ui_stinger_restored' },
            { a: 'grade', exposure: 1.04, vignette: 0.24, ms: 4200 },
          ],
        },
        {
          cam: { from: { pos: [0.75, 1.4, 1.9], look: { on: 'wynn', at: 'head' }, fov: 26 }, to: { pos: [0.65, 1.4, 1.75], look: { on: 'wynn', at: 'head' }, fov: 25 }, ease: 'linear' },
          say: [
            { who: 'wynn', text: 'Win the badges of all eight gyms, and catch every Ewamon you can.', mood: 'neutral' },
            { who: 'wynn', text: "Start on Mire Route, just outside town. You'll meet people in grey coats there and beyond: they work for the Office.", mood: 'stern' },
          ],
        },
        {
          // back and round the stall, to the very place the game's own camera takes over from (`ARRIVAL_VIEWS`, behind the player)
          ms: 3000,
          cam: { from: { pos: [-1.7, 1.5, 5.9], look: [0, 1.0, 2.2], fov: 36 }, to: { pos: [-5.4, 4.16, 11.03], look: [0, 1.7, 3.6], fov: 44 }, ease: 'inOut' },
          do: [{ a: 'face', who: 'you', toward: [0, 0, 9], ms: 700, t: 300 }],
        },
      ],
    }],
  };
}
