/**
 * The league (SPEC §3.23): how each of the twelve is met in their own hall, and what they say when it is over. Cut from one
 * pattern (the hall, the face, the partner), told apart by what they are doing when you walk in.
 */
import { LEAGUE_HALLS } from '../data/halls';
import { LEAGUE } from '../data/league';
import { SPECIES } from '../data/species';
import type { LeagueTrainer } from '../types';
import { face, npc, overYou, twoShot, you } from './shots';
import type { CastMember, PersonClip, SceneAction, SceneDef, SceneFx, SceneMood, SceneShot, ShotCam } from './types';

interface Entrance {
  /** back: busy with their back to you · low: down with their partner · still: they were waiting · late: the partner comes out of nothing */
  readonly open: 'back' | 'low' | 'still' | 'late';
  readonly side: 1 | -1;
  readonly fx: SceneFx;
  readonly color: string;
  readonly fxScale?: number;
  readonly clip: PersonClip;
  readonly moods: readonly [SceneMood, SceneMood];
  /** how dark the hall is when you come in (exposure), lit by the time they speak */
  readonly from?: number;
  readonly light?: number;
  readonly shake?: number;
  /** hair or a halo that a close face has no room for */
  readonly roomy?: boolean;
  /** what they carry over the badge */
  readonly after: readonly SceneMood[];
}

const ENTRANCES: Readonly<Record<string, Entrance>> = {
  verdant_gym: { open: 'low', side: 1, fx: 'motes', color: '#c9f29b', clip: 'talk_a', moods: ['glad', 'stern'], after: ['glad', 'neutral', 'worried'] },
  blaze_gym: { open: 'back', side: -1, fx: 'embers', color: '#ff9a3d', clip: 'talk_b', moods: ['stern', 'glad'], from: 0.72, after: ['glad', 'neutral', 'stern'] },
  tidal_gym: { open: 'back', side: 1, fx: 'ripple', color: '#6fd0ff', fxScale: 0.8, clip: 'point', moods: ['neutral', 'stern'], after: ['glad', 'neutral', 'neutral'] },
  volt_gym: { open: 'still', side: -1, fx: 'lightning', color: '#ffe95a', clip: 'talk_b', moods: ['glad', 'stern'], from: 0.62, shake: 0.03, roomy: true, after: ['shocked', 'glad', 'worried'] },
  stone_gym: { open: 'still', side: 1, fx: 'dust', color: '#cbb594', fxScale: 2, clip: 'talk_a', moods: ['stern', 'stern'], shake: 0.05, after: ['glad', 'neutral', 'worried'] },
  phantom_gym: { open: 'late', side: -1, fx: 'ripple', color: '#a77bff', fxScale: 1.2, clip: 'talk_a', moods: ['worried', 'stern'], from: 0.45, light: 0.85, after: ['neutral', 'neutral', 'worried'] },
  iron_gym: { open: 'still', side: 1, fx: 'shards', color: '#d6e2ee', clip: 'talk_b', moods: ['stern', 'stern'], shake: 0.04, after: ['neutral', 'glad', 'neutral'] },
  draco_gym: { open: 'back', side: -1, fx: 'snowfall', color: '#ffffff', clip: 'look_up', moods: ['neutral', 'stern'], after: ['glad', 'neutral', 'neutral'] },
  veil: { open: 'late', side: 1, fx: 'ripple', color: '#8f7bff', fxScale: 1.8, clip: 'talk_a', moods: ['stern', 'stern'], from: 0.4, light: 0.82, after: ['neutral', 'neutral'] },
  aurelia: { open: 'low', side: -1, fx: 'motes', color: '#ffd9f3', fxScale: 1.6, clip: 'talk_a', moods: ['neutral', 'stern'], after: ['glad', 'neutral'] },
  kirei: { open: 'still', side: 1, fx: 'beam', color: '#c9b0ff', clip: 'look_up', moods: ['neutral', 'stern'], from: 0.6, light: 0.92, roomy: true, after: ['shocked', 'glad'] },
  zeon: { open: 'late', side: -1, fx: 'beam', color: '#ffd36b', fxScale: 2, clip: 'talk_b', moods: ['neutral', 'stern'], from: 0.5, light: 0.92, shake: 0.06, after: ['shocked', 'glad'] },
};

const ROOMY = (s: 1 | -1): ShotCam => ({
  from: { pos: { on: 'leader', at: 'head', off: [s * 0.62, 0.05, 2.15] }, look: { on: 'leader', at: 'head', off: [0, 0.05, 0] }, fov: 33 },
  to: { pos: { on: 'leader', at: 'head', off: [s * 0.55, 0.05, 1.95] }, look: { on: 'leader', at: 'head', off: [0, 0.05, 0] }, fov: 33 },
  ease: 'linear',
});

/** Face, chest and hands with the badge's name across the chest. */
const BADGE = (s: 1 | -1): ShotCam => ({
  from: { pos: { on: 'leader', at: 'head', off: [s * 0.62, -0.02, 2.2] }, look: { on: 'leader', at: 'head', off: [0, -0.37, 0] }, fov: 43 },
  to: { pos: { on: 'leader', at: 'head', off: [s * 0.56, -0.02, 2.08] }, look: { on: 'leader', at: 'head', off: [0, -0.37, 0] }, fov: 43 },
  ease: 'linear',
});

const THEME = { gym: 'gym', elite: 'elite', champion: 'champion' } as const;
/** The partner they send last, which stands with them. */
const ace = (l: LeagueTrainer): string => l.team[l.team.length - 1]!.species;
const capital = (s: string): string => `${s[0]!.toUpperCase()}${s.slice(1)}`;
const badgeName = (badge: string): string => `${capital(badge)} Badge`;
const town = (l: LeagueTrainer): string => capital(l.zoneId);

function entrance(l: LeagueTrainer): SceneDef {
  const e = ENTRANCES[l.id]!;
  const s = e.side;
  const light = e.light ?? 0.96;
  const big = l.stage !== 'gym';
  const say = LEAGUE_HALLS.find((h) => h.leagueId === l.id)?.say;
  // the partner stands on the far side of the line: a big one half a step back, a small one well in front
  const tall = SPECIES.find((x) => x.id === ace(l))?.heightM ?? 1;
  const at = [s * (tall > 2 ? -2.5 : tall > 1 ? -1.6 : -1.15), 0, tall > 2 ? -1.0 : tall > 1 ? -0.2 : 0.9] as const;
  // the pair of them, whole: aimed at the middle of the taller one
  const pair = tall > 2 ? { look: [s * -1.15, tall - 1.35, -0.6], fov: 47, back: 0.9 } as const : tall > 1 ? { look: [s * -0.7, 0.92, 0], fov: 43, back: 0.2 } as const : { look: [s * -0.4, 0.7, 0], fov: 46, back: 0 } as const;
  const wait = big ? 2200 : 1500;
  const openers: Readonly<Record<Entrance['open'], readonly SceneAction[]>> = {
    back: [{ a: 'face', who: 'leader', toward: Math.PI, ms: 0 }, { a: 'face', who: 'leader', toward: 0, ms: 900, t: wait }],
    low: [{ a: 'face', who: 'leader', toward: { on: 'ace' }, ms: 0 }, { a: 'clip', who: 'leader', clip: 'crouch' }, { a: 'clip', who: 'leader', clip: 'idle', t: wait }, { a: 'face', who: 'leader', toward: 0, ms: 900, t: wait }],
    still: [{ a: 'look', who: 'leader', at: { on: 'you', at: 'head' } }],
    late: [{ a: 'show', who: 'ace', on: true, ms: 900, t: wait }, { a: 'look', who: 'leader', at: { on: 'you', at: 'head' }, t: wait }],
  };
  const shots: SceneShot[] = [
    {
      ms: wait + (big ? 2300 : 2100), open: 'fade', fadeMs: 500,
      // the name stands over the hall with somebody small under it; then the lens comes down to who it is
      cam: { from: { pos: [s * 1.9, 1.15, 6.6], look: [s * -0.6, 2.4, 0], fov: 46 }, via: [{ pos: [s * 1.8, 1.1, 6.3], look: [s * -0.6, 2.3, 0], fov: 46 }], to: { pos: [s * 1.1, 0.6, 3.8 + pair.back], look: pair.look, fov: pair.fov }, ease: 'linear' },
      do: [
        { a: 'show', who: 'you', on: false },
        { a: 'grade', exposure: e.from ?? light, vignette: 0.4 }, { a: 'grade', exposure: light, vignette: 0.3, ms: 900, t: wait },
        { a: 'music', theme: THEME[l.stage], stems: { base: 0.5, threat: 0.4 }, ms: 900 },
        ...openers[e.open],
        { a: 'fx', fx: e.fx, at: { on: 'ace', off: [0, 0.4, 0] }, color: e.color, scale: e.fxScale ?? 1.2, t: wait },
        { a: 'title', text: l.name, sub: l.title, ms: wait, t: 200 },
        ...(e.shake === undefined ? [] : [{ a: 'shake', amount: e.shake, ms: 500, t: wait } as const]),
      ],
    },
    { cam: e.roomy === true ? ROOMY(s) : face('leader', s), lead: 200, say: [{ who: 'leader', text: l.pre[0]!, mood: e.moods[0] }], do: [{ a: 'show', who: 'you', on: true }, { a: 'clip', who: 'leader', clip: e.clip, line: 0, t: 200 }] },
    // the rule of their hall, said with the whole of them in the picture
    ...(say === undefined ? [] : [{ cam: twoShot(s), lead: 150, say: [{ who: 'leader' as const, text: say, mood: 'neutral' as const }], do: [{ a: 'show' as const, who: 'you', on: true }, { a: 'clip' as const, who: 'leader', clip: 'talk_a' as const, line: 0, t: 150 }] }]),
    {
      // from the floor, both of them over you
      lead: 250,
      cam: { from: { pos: [s * 0.75, 0.5, 3.3 + pair.back], look: pair.look, fov: pair.fov }, to: { pos: [s * 0.6, 0.45, 3.0 + pair.back], look: pair.look, fov: pair.fov }, ease: 'linear' },
      say: [{ who: 'leader', text: l.pre[1]!, mood: e.moods[1] }],
      do: [
        { a: 'show', who: 'you', on: false }, { a: 'music', theme: THEME[l.stage], stems: { base: 0.8, threat: 1 }, ms: 1500 },
        { a: 'clip', who: 'ace', clip: 'windup', fromEnd: true, t: 1300 }, { a: 'shake', amount: 0.03, ms: 400, fromEnd: true, t: 500 },
      ],
    },
  ];
  return {
    id: `enter_${l.id}`,
    title: l.name,
    size: 'entrance',
    recap: l.badge !== null ? `${l.name} is the gym leader of ${town(l)}. Win this battle and you get the ${badgeName(l.badge)}.`
      : l.stage === 'elite' ? `${l.name} is one of the three Wardens. Win this battle, and you can go on to the next room.`
        : "This is Champion Zeon. If you win this battle, Zeon will tell you the world's true name.",
    parts: [{
      zoneId: l.zoneId,
      anchor: { kind: 'hall', leagueId: l.id },
      cast: [npc('leader', l.name, l.id), you(), { kind: 'creature', id: 'ace', species: ace(l), at, yaw: s * 0.25, ...(e.open === 'late' ? { hidden: true } : {}) }],
      shots,
    }],
  };
}

/** The badge itself (`scene-models/badge_<id>`), life size times this: a little more than the palm it stands on. */
const BADGE_SCALE = 3;
/** In the leader's hand first, its face to the lens; then in yours, turned so that you and the lens both see it. */
const badgeProps = (badge: string, s: 1 | -1): readonly CastMember[] => [
  { kind: 'prop', id: 'badge', model: `badge_${badge}`, at: [0, 0.06, 0.04], yaw: s * -0.2, scale: BADGE_SCALE, hidden: true, held: { by: 'leader', hand: 'right', tilt: -0.25 } },
  { kind: 'prop', id: 'mine', model: `badge_${badge}`, at: [0, 0.035, 0.02], yaw: Math.PI - s, scale: BADGE_SCALE, hidden: true, held: { by: 'you', hand: 'right', tilt: -0.2 } },
];

function won(l: LeagueTrainer): SceneDef {
  const e = ENTRANCES[l.id]!;
  const s = e.side;
  const badge = l.badge === null ? null : badgeName(l.badge);
  const cams = [badge === null ? overYou('leader', s) : BADGE(s), e.roomy === true ? ROOMY(s) : face('leader', s), twoShot(s)];
  return {
    id: `won_${l.id}`,
    title: badge ?? `You beat ${l.name}`,
    size: 'scene',
    recap: badge !== null ? `You beat ${l.name} and got the ${badge}.` : l.stage === 'elite' ? `You beat ${l.name}. Go on to the next room.` : 'You beat Champion Zeon, and Zeon has something important to tell you.',
    parts: [{
      zoneId: l.zoneId,
      anchor: { kind: 'hall', leagueId: l.id },
      cast: [npc('leader', l.name, l.id), you(), ...(l.badge === null ? [] : badgeProps(l.badge, s))],
      shots: l.post.map((text, i): SceneShot => ({
        cam: cams[i % cams.length]!,
        ...(i === 0 ? { open: 'fade' as const, lead: 700 } : {}),
        say: [{ who: 'leader', text, mood: e.after[i] ?? 'neutral' }],
        do: i > 0 ? [
          { a: 'clip', who: 'leader', clip: 'talk_a', line: 0, t: 200 },
          ...(badge === null ? [] : [
            // it has changed hands between the shots: you hold it up, look at it, and then at them
            { a: 'show', who: 'badge', on: false },
            ...(i === l.post.length - 2 ? [{ a: 'clip', who: 'you', clip: 'hand_over', loop: true, fromEnd: true, t: 1900 }] as const : []),
            ...(i === l.post.length - 1 ? [
              { a: 'show', who: 'mine', on: true },
              { a: 'look', who: 'you', at: { on: 'you', at: 'chest', off: [0, -0.1, -0.5] } }, { a: 'look', who: 'you', at: { on: 'leader', at: 'head' }, t: 2100 },
            ] as const : []),
          ] as const),
        ] : [
          { a: 'grade', exposure: e.light ?? 0.96, vignette: 0.28 },
          // the open hand stays out until the cut: what lies on it is the shot
          { a: 'clip', who: 'leader', clip: badge === null ? 'bow' : 'hand_over', t: 400, ...(badge === null ? {} : { loop: true }) },
          ...(badge === null ? [] : [{ a: 'show', who: 'badge', on: true, t: 1000 }, { a: 'sfx', id: 'ui_badge', t: 1300 }, { a: 'fx', fx: 'burst', at: { on: 'leader', at: 'chest', off: [0, 0, 0.6] }, color: e.color, scale: 0.5, t: 1300 }, { a: 'title', text: badge, ms: 2200, t: 1300 }] as const),
        ],
      })),
    }],
  };
}

export const LEAGUE_SCENES: readonly SceneDef[] = LEAGUE.flatMap((l) => [entrance(l), won(l)]);
