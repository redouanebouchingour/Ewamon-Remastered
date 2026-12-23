/**
 * The three images of the title screen's film (SPEC §20.1.1), shot by `scripts/film-title.mjs` through the scene player. The words
 * stand on the left of the page, so what matters is on the right. Not part of the game's scenes: nobody replays it.
 */
import type { SceneDef } from '@ewa/content';

const HEDGE = [-1, 0, 1].map((i) => ({ kind: 'prop' as const, id: `hedge_${i + 1}`, model: 'hedgerow', at: [i * 5.8, 0, -4.2] as const, yaw: 0 }));
const def = (id: string, part: SceneDef['parts'][number]): SceneDef => ({ id, title: id, size: 'reveal', recap: id, parts: [part] });

export const TITLE_FILM: readonly SceneDef[] = [
  def('title_1', {
    // a hedgerow that somebody remembers
    zoneId: 'mire_route', anchor: { kind: 'npc', id: 'mire_route.wynn' }, time: 0.74, weather: 'none', harvest: 2,
    cast: [
      ...HEDGE,
      { kind: 'player', id: 'you', at: [-1.5, 0, 0.2], yaw: Math.PI },
      { kind: 'creature', id: 'sprite', species: 'bloomsprite', at: [-2.7, 0, -0.5], yaw: 0.3, hidden: true },
      { kind: 'creature', id: 'moss', species: 'mossling', at: [-0.35, 0, -0.9], yaw: -0.2, hidden: true },
    ],
    shots: [{
      ms: 6000,
      cam: { from: { pos: [1.4, 1.0, 5.4], look: [0.6, 1.5, -2], fov: 42 }, to: { pos: [1.0, 1.15, 4.4], look: [0.5, 1.5, -2], fov: 42 }, ease: 'inOut' },
      do: [
        { a: 'grade', exposure: 1.05, vignette: 0.3 }, { a: 'grey', to: 0, at: [-2.6, 0, -4.2], ms: 5200, t: 200 },
        { a: 'show', who: 'sprite', on: true, ms: 700, t: 2100 }, { a: 'show', who: 'moss', on: true, ms: 700, t: 2900 },
        { a: 'fx', fx: 'motes', at: [-2.2, 0.3, -2.6], color: '#fff2cf', scale: 2, t: 900 }, { a: 'clip', who: 'sprite', clip: 'celebrate', t: 3100 },
      ],
    }],
  }),
  def('title_2', {
    zoneId: 'celestial_spire', anchor: { kind: 'npc', id: 'celestial_spire.comptroller_varn' }, time: 0.815, weather: 'none',
    cast: [{ kind: 'prop', id: 'lens', model: 'great_lens', at: [-1.6, 0, -4], yaw: 0 }, { kind: 'player', id: 'you', at: [-2.0, 0, 1.2], yaw: Math.PI }],
    shots: [{
      ms: 6000,
      cam: { from: { pos: [1.8, 0.7, 7.8], look: [0.9, 2.5, -4], fov: 44 }, to: { pos: [1.2, 0.9, 6.6], look: [0.8, 2.5, -4], fov: 44 }, ease: 'inOut' },
      do: [{ a: 'grade', exposure: 1.02, vignette: 0.34 }, { a: 'turn', who: 'lens', part: 'disc', axis: 'x', to: -0.5, ms: 6000 }],
    }],
  }),
  def('title_3', {
    // the three of them, and nothing
    zoneId: 'the_rift', anchor: { kind: 'point', x: 0, z: 50, yaw: Math.PI }, time: 0.835, weather: 'none',
    cast: [{ kind: 'player', id: 'you', at: [2.0, 0, 0], yaw: 0 }, { kind: 'creature', id: 'cub', species: 'bramblecub', at: [3.2, 0, 0.1], yaw: 0 }],
    shots: [{
      ms: 6000,
      cam: { from: { pos: [0.4, 2.6, -6.2], look: [0, 1.7, 12], fov: 42 }, to: { pos: [0.6, 1.9, -4.5], look: [0, 1.8, 12], fov: 42 }, ease: 'inOut' },
      do: [{ a: 'grade', exposure: 1.4, vignette: 0.4 }, { a: 'clip', who: 'you', clip: 'look_up', t: 1200 }],
    }],
  }),
];
