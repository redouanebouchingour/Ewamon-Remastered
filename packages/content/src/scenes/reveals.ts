/**
 * The first meeting with each legendary, and the arrival of each mythical (SPEC §3.23): 8 to 15 seconds, no words, one image
 * out of its own myth. A legendary's ends on the frame its battle begins with; it plays once, ever.
 */
import { LEGENDARY_STATICS } from '../data/statics';
import { SPECIES } from '../data/species';
import type { ZoneId } from '../types';
import type { CastMember, SceneAction, SceneAnchor, SceneDef, ShotCam, SceneShot, V3 } from './types';

/** How far the player stands from it. */
const D = 4.8;
const YOU: CastMember = { kind: 'player', id: 'you', at: [0, 0, D], yaw: Math.PI };
const heightOf = (id: string): number => SPECIES.find((s) => s.id === id)?.heightM ?? 1;
const nameOf = (id: string): string => SPECIES.find((s) => s.id === id)?.name ?? id;

/** You, small, and the place where it will be. */
const before = (h: number, side: 1 | -1 = 1): ShotCam => ({
  from: { pos: [side * 1.5, 1.5, D + 3.4], look: [0, 1.3, 0], fov: 40 }, to: { pos: [side * 1.15, 1.35, D + 2.4], look: [0, Math.max(1.3, h * 0.55), 0], fov: 40 }, ease: 'inOut',
});
/** Your face while you do not yet see it whole. */
const yours: ShotCam = {
  from: { pos: { on: 'you', at: 'head', off: [0.55, 0, -1.9] }, look: { on: 'you', at: 'head' }, fov: 28 }, to: { pos: { on: 'you', at: 'head', off: [0.45, 0, -1.6] }, look: { on: 'you', at: 'head' }, fov: 27 }, ease: 'linear',
};
/** All of it, from the floor. `aim`: how high up its body the lens points; the lower, the clearer its face stands over its name. */
const whole = (h: number, side: 1 | -1 = 1, aim = 0.48, fov = 44): ShotCam => ({
  from: { pos: [side * (0.5 + h * 0.35), 0.45, 1.2 + h * 1.15], look: [0, h * aim, 0], fov }, to: { pos: [side * (0.35 + h * 0.25), 0.4, 1.6 + h * 1.3], look: [0, h * (aim + 0.02), 0], fov }, ease: 'out',
});
/** Its eyes. `down`: how far (m) its face hangs under the top of its head (a mane). */
const eyes = (h: number, side: 1 | -1 = 1, down = 0, fov = 24): ShotCam => ({
  from: { pos: [side * h * 0.3, h * 0.86, h * 1.15], look: { on: 'it', at: 'head', off: [0, -down, 0] }, fov }, to: { pos: [side * h * 0.22, h * 0.86, h * 0.98], look: { on: 'it', at: 'head', off: [0, -down, 0] }, fov: fov - 2 }, ease: 'linear',
});
/** Yours again, over its shoulder: how small you are. */
const overIt = (h: number): ShotCam => ({
  from: { pos: [h * 0.55, h * 1.05, -h * 0.9], look: { on: 'you', at: 'chest' }, fov: 36 }, to: { pos: [h * 0.5, h * 1.0, -h * 0.75], look: { on: 'you', at: 'chest' }, fov: 34 }, ease: 'linear',
});

interface Reveal {
  readonly species: string;
  readonly epithet: string;
  readonly recap: string;
  readonly time?: number;
  readonly weather?: 'none' | 'rain' | 'hail';
  readonly harvest?: 0 | 1;
  readonly at?: V3;
  /** it stands there from the first frame */
  readonly there?: boolean;
  readonly shots: (h: number) => readonly SceneShot[];
}

const dark = (exposure: number, ms = 0, t = 0): SceneAction => ({ a: 'grade', exposure, vignette: 0.45, ms, t });
const appear = (t = 0, ms = 0): SceneAction => ({ a: 'show', who: 'it', on: true, t, ms });
const cry = (type: string, t = 0): readonly SceneAction[] => [{ a: 'sfx', id: `cry_${type}`, t }, { a: 'clip', who: 'it', clip: 'celebrate', t }];
const named = (species: string, sub: string, t = 500): SceneAction => ({ a: 'title', text: nameOf(species), sub, t, ms: 2600 });
const awe: SceneAction = { a: 'mood', who: 'you', mood: 'shocked' };
const hidden: SceneAction = { a: 'show', who: 'you', on: false };

const LEGENDARIES: readonly Reveal[] = [
  {
    species: 'raikitsune', epithet: 'The storm with nine tails', time: 0.86, weather: 'rain',
    recap: 'Lightning hit the Galvan Span again and again, and then Raikitsune was standing there. This legendary Ewamon was born in a storm. You can try to catch it now.',
    shots: (h) => [
      {
        ms: 4200, open: 'fade', cam: before(h),
        do: [dark(1.9), { a: 'hush', to: 0.4, ms: 900 }, { a: 'fx', fx: 'lightning', at: [-6, 0, -9], color: '#8fc4ff', scale: 1.4, t: 900 }, { a: 'sfx', id: 'thunder', t: 1000 }, { a: 'fx', fx: 'lightning', at: [4, 0, -5], color: '#8fc4ff', scale: 1.7, t: 2400 }, { a: 'sfx', id: 'thunder', t: 2450 }],
      },
      { ms: 1500, cam: yours, do: [awe, { a: 'hush', to: 0, ms: 300 }] },
      {
        // inside the strike
        ms: 4400, cam: whole(h, 1, 0.3),
        do: [hidden, appear(260), { a: 'fx', fx: 'lightning', at: [0, 0, 0], color: '#5fb0ff', scale: 2.4, t: 200 }, { a: 'sfx', id: 'thunder', t: 200 }, { a: 'shake', amount: 0.14, ms: 700, t: 200 }, { a: 'hush', to: 1, ms: 200, t: 200 }, { a: 'fx', fx: 'embers', at: [0, 0.4, 0], color: '#4aa3ff', scale: 2.2, t: 500 }, dark(2, 400, 200), ...cry('electric', 1500), named('raikitsune', 'The storm with nine tails', 900)],
      },
    ],
  },
  {
    species: 'bankaiser', epithet: 'Guardian of an old promise', time: 0.8, at: [0, 0, -7],
    recap: 'A swordsman in a white mask came walking out of the dark: Bankaiser. Long ago, people locked it up under Forgewall. You can try to catch it now.',
    shots: (h) => [
      { ms: 3600, open: 'fade', cam: before(h, -1), do: [dark(0.7), { a: 'hush', to: 0.3, ms: 700 }, { a: 'sfx', id: 'bell_toll', t: 700 }, { a: 'fx', fx: 'embers', at: [0, 1.4, -6], color: '#ff2b2b', scale: 0.8, t: 1500 }] },
      { ms: 4200, cam: { from: { pos: [-1.5, 0.4, 1.8], look: [0, 1.5, -7], fov: 38 }, to: { pos: [-1.9, 0.45, 4.6], look: [0, h * 0.5, 0], fov: 44 }, ease: 'inOut' }, do: [hidden, appear(0, 900), { a: 'walk', who: 'it', to: [0, 0, 0], ms: 3900 }, ...[600, 1500, 2400, 3300].flatMap((t): SceneAction[] => [{ a: 'sfx', id: 'step_metal', t }, { a: 'shake', amount: 0.03, ms: 220, t }])] },
      { ms: 1700, cam: { from: { pos: [-0.8, 0.7, 3.2], look: { on: 'it', at: 'head', off: [0, 0.1, 0] }, fov: 24 }, to: { pos: [-0.7, 0.75, 3.0], look: { on: 'it', at: 'head', off: [0, 0.1, 0] }, fov: 21 }, ease: 'linear' }, do: [{ a: 'fx', fx: 'embers', at: { on: 'it', at: 'chest' }, color: '#ff2b2b', scale: 0.7, t: 300 }, { a: 'sfx', id: 'lens_hum', t: 200 }] },
      { ms: 3400, cam: whole(h, -1), do: [dark(0.95, 500), { a: 'clip', who: 'it', clip: 'windup', t: 300 }, { a: 'sfx', id: 'cry_steel', t: 500 }, { a: 'fx', fx: 'shards', at: { on: 'it', at: 'chest' }, color: '#ff4b4b', scale: 1.4, t: 700 }, { a: 'shake', amount: 0.1, ms: 600, t: 700 }, { a: 'hush', to: 1, ms: 500, t: 400 }, named('bankaiser', 'Guardian of an old promise', 300)] },
    ],
  },
  {
    species: 'necrion', epithet: 'The first name', time: 0.9, weather: 'none', harvest: 1,
    recap: 'Everything went quiet at the great lens, and Necrion appeared. It is the memory of the first name anybody ever had. Catch it, so it is safe in your Dex.',
    shots: (h) => [
      { ms: 4400, open: 'fade', cam: { from: { pos: [1.1, 1.35, 0.9], look: { on: 'you', at: 'chest', off: [0, 0.1, 0] }, fov: 42 }, to: { pos: [0.95, 1.35, 1.3], look: { on: 'you', at: 'chest', off: [0, 0.12, 0] }, fov: 42 }, ease: 'inOut' }, do: [dark(2.3), { a: 'hush', to: 0, ms: 2400 }, { a: 'title', text: '· · ·', ms: 2600, t: 900 }, { a: 'fx', fx: 'motes', at: [0, 0.6, 0], color: '#7be0ff', scale: 2, t: 1400 }] },
      { ms: 1600, cam: yours, do: [awe] },
      { ms: 4800, cam: whole(h, -1, 0.4), do: [hidden, dark(2.7, 1600, 400), { a: 'fx', fx: 'beam', at: [0, 0, 0], color: '#7be0ff', scale: 2.2, t: 100 }, { a: 'sfx', id: 'bell_toll', t: 100 }, appear(500, 1600), { a: 'hush', to: 1, ms: 1200, t: 1800 }, ...cry('ghost', 2300), named('necrion', 'The first name', 1500)] },
    ],
  },
  {
    // out of the sun: the road has its colours
    species: 'sunjaw', epithet: 'The laughing fire', time: 0.75, harvest: 0, at: [0, 7, -5],
    recap: 'Sunjaw came down out of the sun and landed right in front of you, laughing. It loves a good battle. You can try to catch it now.',
    shots: (h) => [
      { ms: 2600, open: 'fade', cam: { from: { pos: [1.5, 0.7, D - 2.6], look: { on: 'you', at: 'head', off: [0, 0, 0] }, fov: 40 }, to: { pos: [1.3, 0.55, D - 2.3], look: { on: 'you', at: 'head', off: [0, 0.25, 0] }, fov: 38 }, ease: 'inOut' }, do: [dark(1), dark(1.7, 2400), { a: 'clip', who: 'you', clip: 'look_up', t: 500 }, { a: 'sfx', id: 'wind_gust', t: 600 }] },
      { ms: 3600, cam: whole(h, -1, 0.42), do: [hidden, named('sunjaw', 'The laughing fire', 900), appear(), { a: 'walk', who: 'it', to: [0, 0, 0], ms: 650 }, dark(1.05, 500, 500), { a: 'sfx', id: 'impact_fire', t: 640 }, { a: 'shake', amount: 0.2, ms: 800, t: 640 }, { a: 'fx', fx: 'dust', at: [0, 0, 0], color: '#e8b27a', scale: 3, t: 640 }, { a: 'fx', fx: 'burst', at: [0, 0.3, 0], color: '#ffb13d', scale: 1.8, t: 640 }] },
      { ms: 3400, cam: eyes(h, 1, 0.3, 30), do: [{ a: 'face', who: 'it', toward: 0, ms: 200 }, ...cry('fire', 500), { a: 'fx', fx: 'embers', at: { on: 'it', at: 'chest' }, color: '#ff9a3d', scale: 2, t: 500 }] },
    ],
  },
  {
    species: 'titanox', epithet: 'The first thing ever done', time: 0.74, at: [0, 0, -8],
    recap: 'The ground shook, and Titanox came down the mountain. It is the memory of the first thing anybody ever did. Catch it, so it is safe in your Dex.',
    shots: (h) => [
      {
        ms: 4000, open: 'fade', cam: { from: { pos: [-1.6, 0.9, D + 3.0], look: [0.2, 1.1, 0], fov: 40 }, to: { pos: [-1.4, 0.85, D + 2.5], look: [0.2, 1.3, -2], fov: 40 }, ease: 'linear' },
        do: [dark(0.85), ...[500, 1700, 2900].flatMap((t, i): SceneAction[] => [{ a: 'sfx', id: 'impact_rock', t }, { a: 'shake', amount: 0.05 + i * 0.05, ms: 420, t }, { a: 'fx', fx: 'dust', at: [i % 2 === 0 ? -1.4 : 1.5, 0, -1.5 - i], color: '#bdb09c', scale: 1.4 + i * 0.4, t }])],
      },
      { ms: 3000, cam: { from: { pos: [-2.0, 0.5, 2.6], look: [0, 1.6, -6], fov: 44 }, to: { pos: [-2.9, 0.5, 5.4], look: [-1.1, h * 0.5, 0.8], fov: 48 }, ease: 'inOut' }, do: [hidden, appear(), { a: 'walk', who: 'it', to: [-1.1, 0, 0.8], ms: 2700 }, ...[500, 1400, 2300].flatMap((t): SceneAction[] => [{ a: 'sfx', id: 'impact_ground', t }, { a: 'shake', amount: 0.08, ms: 300, t }])] },
      // clear of the slope he came down
      { ms: 3900, cam: { from: { pos: [-2.8, 0.45, 5.9], look: [-1.1, h * 0.47, 0.8], fov: 44 }, to: { pos: [-2.4, 0.4, 6.8], look: [-1.1, h * 0.49, 0.8], fov: 44 }, ease: 'out' }, do: [dark(1, 500), { a: 'face', who: 'it', toward: 0, ms: 300 }, { a: 'clip', who: 'it', clip: 'windup', t: 200 }, { a: 'fx', fx: 'shards', at: { on: 'it', at: 'chest' }, color: '#ff5a48', scale: 1.8, t: 900 }, { a: 'sfx', id: 'orb_break', t: 900 }, ...cry('fighting', 1500), named('titanox', 'The first thing ever done', 700)] },
    ],
  },
  {
    species: 'vespera', epithet: 'The first word', time: 0.88, weather: 'none', at: [0, 2.6, -2],
    recap: 'You wanted to say something, but the words were gone. Then Vespera appeared, the memory of the first word ever spoken. Catch it, so it is safe in your Dex.',
    shots: (h) => [
      { ms: 3200, open: 'fade', cam: yours, do: [dark(2.2), { a: 'hush', to: 0, ms: 1600 }, { a: 'clip', who: 'you', clip: 'talk_a', t: 500 }, { a: 'mood', who: 'you', mood: 'worried', t: 1500 }] },
      { ms: 5200, cam: { from: { pos: [1.9, 0.8, 4.0], look: [0, 3.2, -2], fov: 44 }, to: { pos: [1.3, 1.0, 3.6], look: [0, h * 0.5, 0], fov: 43 }, ease: 'inOut' }, do: [hidden, dark(2.4, 1800), named('vespera', 'The first word', 2500), appear(0, 1800), { a: 'walk', who: 'it', to: [0, 0, 0], ms: 4600 }, { a: 'fx', fx: 'motes', at: [0, 1.6, -1], color: '#b48cff', scale: 2.6, t: 300 }, { a: 'fx', fx: 'beam', at: [0, 0, -0.5], color: '#b48cff', scale: 1.8, t: 600 }] },
      { ms: 3400, cam: eyes(h), do: [{ a: 'face', who: 'it', toward: 0, ms: 0 }, { a: 'hush', to: 1, ms: 300, t: 500 }, ...cry('psychic', 500)] },
    ],
  },
  {
    // three places at once: a light here, a light there, and then it is right beside you
    species: 'voltaura', epithet: 'The dancing lightning', time: 0.88, weather: 'none',
    recap: 'A light danced over the hill, in three places at once. Then Voltaura was standing in front of you. This legendary Ewamon is as fast as lightning. You can try to catch it now.',
    shots: (h) => [
      {
        ms: 4000, open: 'fade', cam: before(h),
        do: [dark(1.8), { a: 'hush', to: 0.3, ms: 900 }, ...([[-3.2, 0, -5], [3, 0, -6], [-0.8, 0, -3]] as const).flatMap((at, i): SceneAction[] => [{ a: 'fx', fx: 'lightning', at, color: '#ffe27a', scale: 1.1 + i * 0.25, t: 900 + i * 750 }, { a: 'fx', fx: 'motes', at: [at[0], 0.8, at[2]], color: '#ff9fe0', scale: 1.4, t: 1000 + i * 750 }, { a: 'sfx', id: 'pylon_crackle', t: 900 + i * 750 }])],
      },
      { ms: 1500, cam: yours, do: [awe, { a: 'hush', to: 0, ms: 300 }] },
      {
        ms: 4400, cam: whole(h),
        do: [hidden, appear(260), { a: 'fx', fx: 'lightning', at: [0, 0, 0], color: '#ffe27a', scale: 2.2, t: 200 }, { a: 'sfx', id: 'thunder', t: 200 }, { a: 'shake', amount: 0.12, ms: 600, t: 200 }, { a: 'hush', to: 1, ms: 200, t: 200 }, { a: 'fx', fx: 'motes', at: [0, 1, 0], color: '#ff9fe0', scale: 2.6, t: 500 }, dark(1.9, 400, 200), ...cry('electric', 1500), named('voltaura', 'The dancing lightning', 900)],
      },
    ],
  },
  {
    species: 'zenryu', epithet: 'The dragon that tests Champions', time: 0.79, there: true,
    recap: 'You bowed, and Zenryu bowed back. This dragon once tested the very first Champion, and now it wants to test you. You can try to catch it.',
    shots: (h) => [
      { ms: 3400, open: 'fade', cam: { from: { pos: [5.2, 1.3, D * 0.5], look: [0, 1.4, D * 0.45], fov: 42 }, to: { pos: [4.6, 1.3, D * 0.5], look: [0, 1.4, D * 0.45], fov: 42 }, ease: 'linear' }, do: [{ a: 'hush', to: 0.2, ms: 900 }, { a: 'clip', who: 'you', clip: 'bow', t: 900 }] },
      { ms: 2200, cam: eyes(h), do: [hidden, { a: 'clip', who: 'it', clip: 'idle_look' }] },
      { ms: 4600, cam: whole(h), do: [...[300, 1000, 1700].flatMap((t, i): SceneAction[] => [{ a: 'fx', fx: 'ripple', at: [0, 0.1, 0], color: '#e6eef8', scale: 1.6 + i * 1.1, t }, { a: 'sfx', id: 'move_dragon', t }]), { a: 'shake', amount: 0.09, ms: 600, t: 1700 }, { a: 'hush', to: 1, ms: 300, t: 1600 }, ...cry('dragon', 1900), named('zenryu', 'The dragon that tests Champions', 900)] },
    ],
  },
  {
    // never whole: a side going by, a claw, and then you from above
    species: 'voidraxis', epithet: 'Older than the world', time: 0.92, weather: 'none', there: true,
    recap: 'At the edge of the world you met Voidraxis. It is older than the world itself, and too big to see all at once. You can try to catch it now.',
    shots: (h) => [
      { ms: 3600, open: 'fade', fadeMs: 1200, cam: { from: { pos: [h * 0.9, h * 0.3, h * 0.35], look: [0, h * 0.22, h * 0.05], fov: 22 }, to: { pos: [h * 0.75, h * 0.62, h * 0.55], look: [0, h * 0.55, 0], fov: 20 }, ease: 'linear' }, do: [hidden, dark(2.4), { a: 'hush', to: 0, ms: 900 }, { a: 'sfx', id: 'lens_hum', t: 400 }] },
      { ms: 2000, cam: yours, do: [{ a: 'show', who: 'you', on: true }, awe, dark(2)] },
      { ms: 3200, cam: overIt(h), do: [dark(2.6), { a: 'fx', fx: 'motes', at: [0, 1, 1.5], color: '#a07bff', scale: 2.6 }, { a: 'shake', amount: 0.04, ms: 2600, t: 300 }] },
      { ms: 3000, close: 'fade', cam: { from: { pos: [h * 0.12, h * 0.8, h * 0.8], look: { on: 'it', at: 'head' }, fov: 18 }, to: { pos: [h * 0.08, h * 0.82, h * 0.7], look: { on: 'it', at: 'head', off: [0, 0.12, 0] }, fov: 18 }, ease: 'in' }, do: [hidden, dark(2.4), { a: 'sfx', id: 'cry_cosmic', t: 700 }, { a: 'shake', amount: 0.12, ms: 1400, t: 700 }, { a: 'hush', to: 1, ms: 400, t: 700 }, named('voidraxis', 'Older than the world', 300)] },
    ],
  },
  {
    species: 'hyoryu', epithet: 'The dragon of ice', time: 0.76, at: [0, 8, -8],
    recap: 'It went quiet, and flowers of ice opened in the sky. Then Hyoryu flew down to you, a dragon made of living ice. You can try to catch it now.',
    shots: (h) => [
      { ms: 4200, open: 'fade', cam: { from: { pos: [1.3, 1.1, D + 2.6], look: [0, 1.8, 0], fov: 42 }, to: { pos: [1.1, 1.0, D + 2.3], look: [0, 4.4, -4], fov: 48 }, ease: 'inOut' }, do: [{ a: 'hush', to: 0, ms: 1200 }, { a: 'clip', who: 'you', clip: 'look_up', t: 700 }, ...([[-3, 5, -5], [2.6, 6, -6], [-0.6, 7.4, -7]] as const).flatMap((at, i): SceneAction[] => [{ a: 'fx', fx: 'shards', at, color: '#cfeeff', scale: 3.2, t: 1300 + i * 800 }, { a: 'sfx', id: 'move_ice', t: 1300 + i * 800 }])] },
      { ms: 3800, cam: { from: { pos: [2.6, 0.7, 5.6], look: [0, 6.8, -7], fov: 46 }, to: { pos: [2.0, 0.6, 5.2], look: [0, h * 0.5, 0], fov: 46 }, ease: 'inOut' }, do: [hidden, appear(0, 500), { a: 'walk', who: 'it', to: [0, 0, 0], ms: 3400 }, { a: 'fx', fx: 'snowfall', at: [0, 0, 0], color: '#eaf7ff', scale: 2.6 }] },
      { ms: 3400, cam: whole(h), do: [{ a: 'face', who: 'it', toward: 0, ms: 0 }, { a: 'sfx', id: 'impact_ice', t: 200 }, { a: 'fx', fx: 'shards', at: [0, 0.3, 0], color: '#cfeeff', scale: 2.4, t: 200 }, { a: 'hush', to: 1, ms: 400, t: 200 }, ...cry('ice', 700), named('hyoryu', 'The dragon of ice', 500)] },
    ],
  },
  {
    species: 'astaroth', epithet: 'The one with two swords', there: true,
    recap: 'In the Sunken Crypt the candles went dark, and Astaroth opened its wings. It has been here since before Vesperveil was built. You can try to catch it now.',
    shots: (h) => [
      { ms: 3600, open: 'fade', cam: before(h, -1), do: [dark(1.3), dark(0.75, 2600, 600), { a: 'hush', to: 0, ms: 2400 }, { a: 'sfx', id: 'bell_toll', t: 1200 }] },
      { ms: 2200, cam: { from: { pos: [0.5, 1.7, 2.9], look: { on: 'it', at: 'head', off: [0, -0.22, 0] }, fov: 27 }, to: { pos: [0.4, 1.75, 2.6], look: { on: 'it', at: 'head', off: [0, -0.22, 0] }, fov: 25 }, ease: 'linear' }, do: [hidden, dark(1.3), { a: 'fx', fx: 'embers', at: { on: 'it', at: 'chest' }, color: '#ff2a3c', scale: 1, t: 300 }] },
      { ms: 4300, cam: whole(h, -1, 0.34, 48), do: [dark(1.5, 300, 300), { a: 'clip', who: 'it', clip: 'windup', t: 200 }, { a: 'sfx', id: 'impact_dark', t: 600 }, { a: 'fx', fx: 'ripple', at: [0, 0.1, 0], color: '#a3122a', scale: 3, t: 600 }, { a: 'shake', amount: 0.14, ms: 800, t: 600 }, { a: 'hush', to: 1, ms: 300, t: 500 }, ...cry('dark', 1700), named('astaroth', 'The one with two swords', 1100)] },
    ],
  },
];

const MYTHICALS: readonly Reveal[] = [
  {
    // the first morning, wherever you are
    species: 'lumyth', epithet: 'The first morning', time: 0.98, weather: 'none',
    recap: 'It got light, and Lumyth was standing in front of you. It is the memory of the very first morning, and it wants to stay with you.',
    shots: (h) => [
      { ms: 5200, open: 'fade', cam: { from: { pos: [1.6, 1.5, D + 3.4], look: [0, 1.4, 0], fov: 40 }, to: { pos: [1.3, 1.4, D + 2.6], look: [0, 1.6, 0], fov: 40 }, ease: 'inOut' }, do: [dark(0.7), { a: 'env', time: 1.27, ms: 4600, t: 300 }, dark(1.25, 4200, 600), { a: 'hush', to: 0.1, ms: 600 }, { a: 'music', theme: 'shrine', stems: { base: 0.7, biome: 0.8 }, ms: 3000, t: 900 }, { a: 'fx', fx: 'beam', at: [0, 0, 0], color: '#fff0c0', scale: 1.8, t: 2600 }] },
      { ms: 1700, cam: yours, do: [{ a: 'mood', who: 'you', mood: 'glad' }] },
      { ms: 4600, cam: whole(h, 1, 0.35, 41), do: [hidden, appear(0, 900), dark(1.15, 900), { a: 'fx', fx: 'motes', at: [0, 0.5, 0], color: '#fff0c0', scale: 2.4, t: 200 }, { a: 'hush', to: 1, ms: 600 }, ...cry('cosmic', 1400), named('lumyth', 'The first morning', 700)] },
    ],
  },
  {
    species: 'noxmyth', epithet: 'The first night', time: 0.77, weather: 'none',
    recap: 'It got dark, and Noxmyth was standing in front of you. It is the memory of the very first night, and it wants to stay with you.',
    shots: (h) => [
      { ms: 5200, open: 'fade', cam: before(h, -1), do: [{ a: 'env', time: 0.95, ms: 4400, t: 300 }, { a: 'hush', to: 0, ms: 3600 }, { a: 'fx', fx: 'motes', at: [0, 0.8, 0], color: '#8fa2ff', scale: 2.2, t: 2600 }, { a: 'clip', who: 'you', clip: 'look_up', t: 1200 }] },
      { ms: 1800, cam: eyes(h, -1), do: [hidden, dark(1.4), appear(0, 700), { a: 'sfx', id: 'lens_hum', t: 200 }] },
      { ms: 4400, cam: whole(h, -1, 0.36), do: [dark(1.8, 600), { a: 'fx', fx: 'ripple', at: [0, 0.1, 0], color: '#8fa2ff', scale: 2.6, t: 500 }, { a: 'hush', to: 1, ms: 700, t: 400 }, ...cry('cosmic', 1100), named('noxmyth', 'The first night', 600)] },
    ],
  },
  {
    species: 'elemutt', epithet: 'A puppy with all four elements', time: 0.74, weather: 'none', at: [3.4, 0, -5],
    recap: 'A puppy ran up to you and sneezed fire, water, earth and air. It is called Elemutt, and it wants to stay with you.',
    shots: (h) => [
      { ms: 3000, open: 'fade', cam: { from: { pos: [1.2, 0.5, D + 1.2], look: [1.8, 0.4, -3], fov: 42 }, to: { pos: [0.9, 0.45, D + 0.6], look: [0, 0.35, 1.6], fov: 42 }, ease: 'inOut' }, do: [appear(), { a: 'walk', who: 'it', to: [0, 0, 2.4], ms: 2500, run: true }] },
      {
        ms: 4600, cam: { from: { pos: [0.5, 0.4, 4.1], look: [0, h * 0.6, 2.4], fov: 32 }, to: { pos: [0.4, 0.38, 3.8], look: [0, h * 0.6, 2.4], fov: 30 }, ease: 'linear' },
        do: [hidden, { a: 'face', who: 'it', toward: 0, ms: 0 }, ...([['embers', '#ff8a3d', 'move_fire', 0.2], ['ripple', '#6fd0ff', 'splash', 0.12], ['dust', '#cbb594', 'move_ground', 0.08], ['motes', '#e8f4ff', 'wind_gust', 0.3]] as const).flatMap(([fx, color, id, scale], i): SceneAction[] => [{ a: 'clip', who: 'it', clip: 'recoil', t: 300 + i * 1000 }, { a: 'fx', fx, at: [0, 0.2, 2.6], color, scale, t: 450 + i * 1000 }, { a: 'sfx', id, t: 450 + i * 1000 }])],
      },
      { ms: 3400, cam: { from: { pos: [3.1, 0.6, 3.3], look: [0, 0.42, 3.55], fov: 40 }, to: { pos: [2.8, 0.58, 3.35], look: [0, 0.42, 3.55], fov: 39 }, ease: 'linear' }, do: [{ a: 'show', who: 'you', on: true }, { a: 'clip', who: 'you', clip: 'crouch' }, { a: 'mood', who: 'you', mood: 'glad' }, ...cry('normal', 500), named('elemutt', 'A puppy with all four elements', 300)] },
    ],
  },
  {
    species: 'kelvyre', epithet: 'Half fire, half ice', time: 0.84, weather: 'none', at: [0, 0, -5],
    recap: 'One side of it burns, and the other side is frozen. Kelvyre was made by people in a laboratory, and it never trusted anybody. Now it trusts you.',
    shots: (h) => [
      { ms: 3600, open: 'fade', cam: before(h), do: [dark(1.6), { a: 'hush', to: 0.2, ms: 900 }, { a: 'fx', fx: 'embers', at: [-1.6, 0.3, -3], color: '#ff7a2f', scale: 1.8, t: 900 }, { a: 'sfx', id: 'move_fire', t: 900 }, { a: 'fx', fx: 'snowfall', at: [1.6, 0.3, -3], color: '#cfeeff', scale: 1.8, t: 1900 }, { a: 'sfx', id: 'move_ice', t: 1900 }] },
      { ms: 3400, cam: { from: { pos: [1.7, 0.5, 2.6], look: [0, h * 0.5, -4], fov: 40 }, to: { pos: [1.5, 0.5, 3.0], look: [0, h * 0.5, 0], fov: 42 }, ease: 'inOut' }, do: [hidden, appear(0, 700), { a: 'walk', who: 'it', to: [0, 0, 0], ms: 3000 }] },
      // from above: its own flame stays out of its eyes
      { ms: 1500, cam: { from: { pos: [-0.25, h * 1.12, h * 1.05], look: { on: 'it', at: 'head' }, fov: 25 }, to: { pos: [-0.2, h * 1.12, h * 0.95], look: { on: 'it', at: 'head' }, fov: 24 }, ease: 'linear' }, do: [{ a: 'sfx', id: 'status_freeze', t: 200 }] },
      { ms: 3500, cam: whole(h, -1, 0.36), do: [dark(1.9, 500), { a: 'fx', fx: 'beam', at: { on: 'it' }, color: '#ffffff', scale: 1.2, t: 300 }, { a: 'hush', to: 1, ms: 500, t: 300 }, ...cry('fire', 800), named('kelvyre', 'Half fire, half ice', 400)] },
    ],
  },
];

function reveal(r: Reveal, zoneId: ZoneId | null, anchor: SceneAnchor): SceneDef {
  const h = heightOf(r.species);
  return {
    id: `meet_${r.species}`,
    title: nameOf(r.species),
    size: 'reveal',
    recap: r.recap,
    parts: [{
      zoneId,
      anchor,
      ...(r.time === undefined ? {} : { time: r.time }),
      ...(r.weather === undefined ? {} : { weather: r.weather }),
      ...(r.harvest === undefined ? {} : { harvest: r.harvest }),
      cast: [YOU, { kind: 'creature', id: 'it', species: r.species, at: r.at ?? [0, 0, 0], yaw: 0, ...(r.there === true ? {} : { hidden: true }) }],
      shots: r.shots(h),
    }],
  };
}

export const REVEAL_SCENES: readonly SceneDef[] = [
  ...LEGENDARIES.map((r) => reveal(r, LEGENDARY_STATICS.find((s) => s.species === r.species)!.zoneId, { kind: 'static', species: r.species })),
  // a gift is handed over wherever the player stands: no zone of its own
  ...MYTHICALS.map((r) => reveal(r, null, { kind: 'player' })),
];
