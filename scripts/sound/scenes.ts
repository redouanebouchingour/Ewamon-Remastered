/**
 * What `scripts/sound-render.mjs` plays: short scenes from the game, told as the calls the world would make, through the real director,
 * soundscape, steps and cries. Each scene is a function of time run fifty times a second while the offline context stands still.
 */
import { RING_FORGE, getHeightfield, isWater, sampleHeight, zone } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { createAudioDirector } from '../../packages/client/src/audio/AudioDirector';
import type { AudioDirector } from '../../packages/client/src/audio/AudioDirector';
import { blowSound, breathSound, knotSound, quenchSound } from '../../packages/client/src/audio/craftSound';
import { WorldSound } from '../../packages/client/src/audio/worldSound';
import type { CryMood, HereFrame } from '../../packages/client/src/audio/worldSound';
import type { StepGround } from '../../packages/client/src/audio/steps';
import { DEFAULT_SETTINGS } from '../../packages/client/src/state/settings';

const RATE = 48000;
const DT = 0.02;
const PEOPLE = 48;

/** render `worldfx/footsteps.ts` `strideFor` (that file brings three with it) */
const strideFor = (speed: number): number => 0.62 + 0.38 * Math.min(1, Math.max(0, (speed - 1.6) / 2.6));

interface Stage {
  readonly audio: AudioDirector;
  readonly sound: WorldSound;
  readonly here: HereFrame;
  /** once, at `s` seconds */
  at(s: number, f: () => void): void;
  /** `f` every `every` s between two times */
  every(from: number, to: number, every: number, f: (i: number) => void): void;
  /** walks the trainer: a point and a pace for a time; feet fall by themselves on `ground` */
  walk(t: number, x: number, z: number, speed: number, ground: StepGround, lead?: number): void;
  /** somebody else walking by */
  passer(slot: number, t: number, x: number, z: number, speed: number, ground: StepGround): void;
  readonly t: number;
}
interface Scene { readonly seconds: number; readonly zone: ZoneId; readonly from: readonly [number, number]; readonly set?: Partial<HereFrame>; run(s: Stage): void }

const near = (s: Stage, dx: number, dz: number, up = 0.5) => ({ x: s.here.x + dx, y: s.here.y + up, z: s.here.z + dz });

/** A blow as the timeline tells it: the move, then the hit with its weight, then a voice. */
function blow(s: Stage, t: number, type: string, id: string, force: number, on: '0:0' | '1:0' | '0:1' | '1:1', o: { ko?: boolean; sig?: string } = {}): void {
  const mine = on.startsWith('0'); const x = mine ? -1.6 : 1.6; const by = mine ? '1:0' : '0:0';
  const w = o.sig === undefined ? 0.42 : 0.9;
  s.at(t, () => s.sound.battle(o.sig ?? `move_${type.toLowerCase()}`, near(s, -x, 0), by));
  s.at(t + w, () => s.sound.battle(id, near(s, x, 0), on, force, type as never));
  if (o.ko !== true && (force >= 0.3 || id === 'hit_crit')) s.at(t + w + 0.11, () => s.sound.battle('voice:hurt', near(s, x, 0), on));
  if (o.ko === true) s.at(t + w + 0.75, () => { s.sound.battle('voice:faint', near(s, x, 0), on); s.sound.battle('faint', near(s, x, 0), on); });
}

function catches(s: Stage, t: number, holds: boolean): void {
  s.at(t, () => s.sound.battle('orb_throw', near(s, 1.6, 0), '1:0'));
  s.at(t + 0.6, () => s.sound.battle('orb_pull', near(s, 1.6, 0), '1:0'));
  s.at(t + 0.6 + 0.82, () => s.sound.battle('orb_land', near(s, 1.6, 0), '1:0'));
  let at = t + 1.6;
  for (const gap of [0, 0.3, 0.48]) { at += gap; const k = at; s.at(k, () => s.sound.battle('orb_shake', near(s, 1.6, 0), '1:0')); at += 0.7; }
  at += 0.95;
  s.at(at, () => s.sound.battle(holds ? 'orb_catch' : 'orb_break', near(s, 1.6, 0), '1:0'));
  s.at(at + (holds ? 1.08 : 0.24), () => s.sound.battle(holds ? 'voice:glad' : 'voice:call', near(s, 1.6, 0), '1:0'));
}

function ring(s: Stage, mine: string, theirs: string, mine2?: string, theirs2?: string): void {
  s.at(0, () => {
    s.here.battle = { x: s.here.x, z: s.here.z };
    s.here.camX = s.here.x - 4; s.here.camZ = s.here.z + 6; s.here.camY = s.here.y + 2.4;
    s.sound.battler('0:0', mine); s.sound.battler('1:0', theirs);
    if (mine2 !== undefined) s.sound.battler('0:1', mine2);
    if (theirs2 !== undefined) s.sound.battler('1:1', theirs2);
  });
}

const HALLS: readonly (readonly [string, number])[] = [
  ['hall_tide_in', 2.6], ['hall_tide_out', 2], ['hall_roots', 1.8], ['hall_forge', 1.9], ['hall_quench', 1.5], ['hall_charge', 1.1], ['hall_discharge', 1.7], ['hall_wall_hit', 1], ['hall_wall_fall', 2.1],
  ['hall_dark', 1.9], ['hall_candles', 1.5], ['hall_anvil', 1.5], ['hall_wind', 2.1], ['hall_ledger', 1.2], ['hall_count', 1.4], ['hall_echo', 1.9], ['hall_hold', 1.9], ['hall_turn', 3],
];

const RANGE = ['ampmite', 'glimp', 'stormchick', 'bramblecub', 'smellduck', 'mufflo', 'veilpup', 'nettlewisp', 'flowbot', 'briarbear', 'galeforth', 'hollowolf', 'thornback', 'mesadrake', 'rimetusk', 'voidraxis'];

export const SCENES: Readonly<Record<string, Scene>> = {
  // a morning on Mire Route: road, turf at a run, tall grass at a creep, the brook heard before it is seen
  walk: {
    seconds: 26, zone: 'mire_route', from: [-60, 4], set: { hour: 9 },
    run(s) {
      s.walk(0, -60, 4, 1.7, 'dust', 0.5);
      s.walk(7, -48, 4, 4.2, 'soil', 0.5);
      s.walk(13, -30, 0, 1.7, 'grass', 0.5);
      s.at(17, () => { s.here.sneaking = true; });
      s.walk(17, -24, 0, 0.75, 'grass', 0.5);
      s.at(21, () => { s.here.sneaking = false; });
      s.walk(21, -20, 0, 1.7, 'shallow', 0.5);
    },
  },
  // the same town by day and by night
  town_day: { seconds: 20, zone: 'mirevale', from: [0, 8], set: { hour: 11 }, run(s) { s.walk(3, 0, 8, 1.7, 'stone', 0.5); for (let i = 0; i < 4; i++) s.passer(5 + i, 1 + i * 2.5, -6 + i * 4, 4 - i, 1.4, 'stone'); s.at(9, () => s.audio.play('door_open', near(s, 8, -9))); s.at(15, () => { s.here.hour = 12; }); } },
  town_night: { seconds: 20, zone: 'mirevale', from: [0, 8], set: { hour: 23.5 }, run(s) { s.walk(3, 0, 8, 1.7, 'stone', 0.5); } },
  // up a slope into the wind of Skyrend
  ridge: { seconds: 16, zone: 'ascent_route', from: [0, 0], set: { hour: 14 }, run(s) { for (let i = 0; i < 8; i++) s.walk(i * 2, -60 + i * 16, 0, 4.2, i < 4 ? 'dust' : 'stone', 1.9); } },
  // a herd: it shifts, one sees you, all of them run; birds go up out of the grass
  herd: {
    seconds: 14, zone: 'mire_route', from: [-20, 10], set: { hour: 10 },
    run(s) {
      s.at(1, () => s.sound.wild('stir', 'mufflo', near(s, 9, -7)));
      s.at(3.4, () => s.sound.wild('stir', 'mufflo', near(s, 7, -8)));
      s.at(5, () => s.sound.wild('warn', 'mufflo', near(s, 8, -6)));
      s.at(6.1, () => s.sound.wild('run', 'mufflo', near(s, 9, -8)));
      s.at(8.6, () => s.audio.play('wings_burst', near(s, -5, -6), { group: 'life' }));
      s.at(10.4, () => s.sound.wild('wings', 'galeforth', near(s, 4, -9, 3)));
      s.at(10.9, () => s.sound.wild('wings', 'galeforth', near(s, 6, -11, 5)));
      s.at(11.4, () => s.sound.wild('wings', 'galeforth', near(s, 8, -13, 6)));
    },
  },
  // rain over Stormrook, thunder, and a door that shuts it out
  storm: { seconds: 26, zone: 'stormrook', from: [0, 10], set: { hour: 17, weather: 'rain' }, run(s) { s.walk(1, 0, 10, 4.2, 'shallow'); s.walk(8, 10, 10, 0, 'stone'); s.at(15, () => { s.here.indoor = true; }); s.walk(16, 10, 10, 1.7, 'stone'); s.at(22, () => { s.here.indoor = false; }); } },
  // a wild battle: a scratch, a real hit, a critical one, and a big one goes down
  battle: {
    seconds: 22, zone: 'mire_route', from: [-20, 10], set: { hour: 15 },
    run(s) {
      ring(s, 'bramblecub', 'briarbear');
      s.at(0.1, () => s.sound.battleStart('wild', 'grass'));
      s.at(1, () => { s.sound.battle('switch', near(s, 1.6, 0), '1:0'); }); s.at(1.24, () => s.sound.battle('voice:call', near(s, 1.6, 0), '1:0'));
      s.at(2, () => { s.sound.battle('switch', near(s, -1.6, 0), '0:0'); }); s.at(2.6, () => s.sound.battle('voice:call', near(s, -1.6, 0), '0:0'));
      blow(s, 4.5, 'Grass', 'hit_weak', 0.08, '1:0');
      blow(s, 7, 'Normal', 'hit_normal', 0.25, '0:0');
      blow(s, 10, 'Rock', 'hit_super', 0.45, '0:0');
      blow(s, 13.2, 'Fighting', 'hit_crit', 0.7, '1:0', { ko: true });
      s.at(18.5, () => s.audio.play('ui_levelup', null)); s.at(17.4, () => s.sound.battleEnd(false));
    },
  },
  catch: { seconds: 11, zone: 'mire_route', from: [-20, 10], set: { hour: 15 }, run(s) { ring(s, 'bramblecub', 'glimp'); s.at(0, () => s.sound.preloadBattle()); catches(s, 1.5, true); } },
  miss: { seconds: 10, zone: 'mire_route', from: [-20, 10], set: { hour: 15 }, run(s) { ring(s, 'bramblecub', 'rexaloft'); s.at(0, () => s.sound.preloadBattle()); catches(s, 1.5, false); } },
  halls: { seconds: HALLS.reduce((n, h) => n + h[1], 1), zone: 'mirevale', from: [0, 8], set: { indoor: true }, run(s) { ring(s, 'bramblecub', 'briarbear'); s.at(0, () => s.audio.preload(HALLS.map((h) => h[0]))); let t = 1; for (const [id, len] of HALLS) { s.at(t, () => s.sound.battle(id, null, null)); t += len; } } },
  // the turning point: at half the hall stirs, then the turn, and the same turn passed over after half a second
  turn: { seconds: 13, zone: 'mirevale', from: [0, 8], set: { indoor: true }, run(s) { ring(s, 'bramblecub', 'briarbear'); s.at(0, () => s.sound.battleStart('league', null, 'gym')); s.at(4, () => { s.sound.battle('hit_normal', near(s, 1.6, 0), '1:0', 0.4); s.sound.bossBeat('half'); }); s.at(7.5, () => s.sound.battle('hall_turn', null, null)); s.at(11, () => s.sound.battle('hall_turn', null, null)); s.at(11.9, () => s.sound.bossBeat('clear')); } },
  // the towns' landmarks from their squares: the hammer on the gate, the great bell (it swings widest at 22 s), the forge over its lava
  hammer: { seconds: 21, zone: 'forgewall', from: [0, 16], set: { hour: 11 }, run(s) { s.walk(11, 0, 16, 1.7, 'stone', 0.5); } },
  bell: { seconds: 34, zone: 'solenne', from: [0, 18], set: { hour: 11 }, run(s) { s.walk(27, 0, 18, 1.7, 'stone', 0.5); } },
  hearth: { seconds: 14, zone: 'cinderhold', from: [0, 9], set: { hour: 11 }, run(s) { s.walk(6, 0, 9, 4.2, 'ash', 0.5); } },
  // the ring anvil: a cold blow, three breaths, two hot taps, the bucket; and the wire on two posts and a coil
  anvil: {
    seconds: 17, zone: 'cinderhold', from: [RING_FORGE.stand.x, RING_FORGE.stand.z], set: { hour: 11 },
    run(s) {
      const iron = () => ({ x: RING_FORGE.anvil.x, y: s.here.y + 0.9, z: RING_FORGE.anvil.z }); const coals = () => ({ x: RING_FORGE.hearth.x, y: s.here.y + 0.8, z: RING_FORGE.hearth.z });
      const say = s.audio.play.bind(s.audio);
      s.at(0, () => s.audio.preload(['hall_anvil', 'anvil_strike', 'hall_forge', 'hall_quench', 'step_metal', 'hall_charge']));
      s.at(1, () => blowSound(say, iron(), 0, 0, true));
      for (const [i, heat] of [1, 2, 3].entries()) s.at(3 + i * 0.8, () => breathSound(say, coals(), { heat, flare: heat === 3 ? 3 : 0 }));
      s.at(6.5, () => blowSound(say, iron(), 3, 1, false)); s.at(7.2, () => blowSound(say, iron(), 3, 1, true));
      s.at(9, () => quenchSound(say, iron()));
      for (const [i, coil] of [false, false, true].entries()) s.at(11.5 + i * 1.6, () => knotSound(say, iron(), coil));
    },
  },
  // the fire at night, and a hand on its head
  camp: { seconds: 18, zone: 'mire_route', from: [43, -17], set: { hour: 22 }, run(s) { s.at(0, () => s.sound.preloadVoices(['bramblecub'])); s.at(4, () => s.sound.pet('bramblecub', near(s, 0.7, 0.4))); s.at(11, () => s.sound.creature('bramblecub', 'small', near(s, 0.7, 0.4))); } },
  // the bird over Ewa Utopia: up, along, down
  flight: {
    seconds: 18, zone: 'ewa_utopia', from: [0, 300], set: { hour: 13 },
    run(s) { s.at(0, () => { s.here.gait = 'ride'; }); s.at(2, () => { s.here.gait = 'fly'; }); s.every(2, 14, DT, (i) => { s.here.speed = Math.min(15, 5 + i * 0.03); s.here.y += i < 250 ? 0.07 : i > 460 ? -0.1 : 0; s.here.z -= s.here.speed * DT; }); s.at(14.2, () => { s.here.gait = 'foot'; s.here.speed = 0; }); },
  },
  evolve: { seconds: 11, zone: 'mirevale', from: [0, 8], set: { hour: 16 }, run(s) { let t = 0.4; for (const [ph, ms] of [['stage', 1100], ['charge', 900], ['alternate', 3600], ['peak', 500], ['reveal', 900], ['hold', 1800], ['exit', 700], ['done', 0]] as const) { s.at(t, () => s.sound.evolution(ph, 'bramblecub', 'briarbear')); t += ms / 1000; } } },
  // everything at once: doubles in the rain, a crowd round the ring, a signature move, a critical hit, thunder
  busiest: {
    seconds: 14, zone: 'stormrook', from: [0, 10], set: { hour: 18, weather: 'rain' },
    run(s) {
      ring(s, 'titanox', 'hyoryu', 'raikitsune', 'rimetusk');
      s.at(0, () => s.audio.preload(['sig_chainbreaker', 'move_fire', 'move_ice', 'move_electric']));
      s.at(0.5, () => { for (const [k, x] of [['1:0', 2], ['1:1', 3], ['0:0', -2], ['0:1', -3]] as const) { s.sound.battle('switch', near(s, x, 0), k); s.sound.battle('voice:call', near(s, x, 1), k); } });
      blow(s, 2, 'Fire', 'hit_super', 0.5, '1:1'); blow(s, 2.3, 'Ice', 'hit_normal', 0.3, '0:1'); blow(s, 2.5, 'Electric', 'hit_crit', 0.6, '1:0');
      blow(s, 5, 'Fighting', 'hit_crit', 0.9, '1:0', { ko: true, sig: 'sig_chainbreaker' });
      s.at(5.9, () => { s.sound.battle('raid_roar', near(s, 3, 0), '1:1'); s.audio.play('thunder', near(s, 10, -10, 12)); s.sound.battle('weather_rain', null, null); });
      s.every(0.3, 13, 0.19, (i) => s.audio.play('step_water', near(s, -9 + (i % 7) * 3, -8), { priority: 0, group: 'step', key: `c${i % 9}` }));
      s.every(1, 13, 0.47, (i) => s.audio.play(['splash', 'grass_rustle', 'step_stone', 'door_close'][i % 4]!, near(s, -9 + (i % 7) * 3, -8), { priority: 0, group: 'life', key: `l${i % 6}` }));
    },
  },
  cries: { seconds: RANGE.length * 1.9 + 1, zone: 'mirevale', from: [0, 8], set: { hour: 11, still: true }, run(s) { s.at(0, () => { s.audio.setBus('world', 0); s.sound.preloadVoices(RANGE); }); RANGE.forEach((id, i) => s.at(0.6 + i * 1.9, () => s.sound.creature(id, 'call', near(s, 1.5, -1)))); } },
  moods: { seconds: 6 * 3 * 1.9 + 1, zone: 'mirevale', from: [0, 8], set: { hour: 11, still: true }, run(s) { const who = ['glimp', 'hollowolf', 'mesadrake']; const moods: CryMood[] = ['call', 'glad', 'hurt', 'faint', 'alarm', 'small']; s.at(0, () => { s.audio.setBus('world', 0); s.audio.preload(['x']); s.sound.preloadVoices(who); }); who.forEach((id, k) => moods.forEach((m, i) => s.at(0.6 + (k * 6 + i) * 1.9, () => s.sound.creature(id, m, near(s, 1.5, -1))))); } },
  steps: { seconds: 11 * 3 + 1, zone: 'mirevale', from: [0, 8], set: { hour: 11, still: true }, run(s) { s.at(0, () => { s.audio.setBus('world', 0); s.audio.preload(['step_grass', 'step_dirt', 'step_gravel', 'step_stone', 'step_wood', 'step_snow', 'step_ash', 'step_salt', 'step_sand', 'step_metal', 'step_water']); }); (['dust', 'canyon', 'sand', 'snow', 'ash', 'soil', 'stone', 'grass', 'shallow', 'mud', 'deck'] as StepGround[]).forEach((g, i) => { s.walk(0.6 + i * 3, 0, 8, 1.7, g); s.walk(2 + i * 3, 0, 8, 4.2, g); }); s.walk(33.6, 0, 8, 0, 'stone'); } },
};

// ---- the machine ----

const say = (x: string): Promise<unknown> => fetch('/log', { method: 'POST', body: x });
let waiting = 0;
/** a turn of the event loop (a timer of a page nobody sees may take a second) */
const channel = new MessageChannel();
const turns: (() => void)[] = [];
channel.port1.onmessage = () => turns.shift()?.();
const breath = (): Promise<void> => new Promise((r) => { turns.push(r); channel.port2.postMessage(0); });
const realFetch = globalThis.fetch.bind(globalThis);

async function render(name: string, sc: Scene, debug: boolean): Promise<void> {
  if (debug) await say(`${name}: ${Math.round(performance.now())} ms`);
  const ctx = new OfflineAudioContext(2, Math.round(sc.seconds * RATE), RATE);
  const audio = createAudioDirector({ createContext: () => ctx as unknown as AudioContext });
  const h = getHeightfield(sc.zone);
  const height = (x: number, z: number): number => { const y = sampleHeight(h, x, z); return Number.isFinite(y) ? y : 0; };
  const sound = new WorldSound(audio, { height, onWater: (x, z) => isWater(h, x, z), clock: () => ctx.currentTime });
  const manifest = await (await realFetch('/audio/manifest.json')).json();
  const here: HereFrame = { x: sc.from[0], y: height(...sc.from), z: sc.from[1], speed: 0, gait: 'foot', sneaking: false, hour: 12, weather: 'none', indoor: false, battle: null, harvested: false, still: false, camX: sc.from[0], camY: 6, camZ: sc.from[1] + 9, fx: 0, fy: -0.25, fz: -1, ...sc.set };
  // the default sliders
  const a = DEFAULT_SETTINGS.audio;
  for (const [b, v] of [['master', a.master], ['music', a.music], ['sfx', a.sfx], ['world', a.world], ['ui', a.ui]] as const) audio.setBus(b, v);
  await audio.init(manifest);
  const on = new Map<string, () => void>();
  audio.armOnGesture({ addEventListener: (t: string, f: () => void) => on.set(t, f), removeEventListener() {} } as unknown as Window);
  on.get('pointerdown')?.();
  const z = zone(sc.zone);
  audio.setReverbZone(z.kind === 'town' ? 'plaza' : 'outdoor');
  sound.onZone(z);

  const todo: { t: number; f: () => void }[] = [];
  const legs: { t: number; x: number; z: number; speed: number; ground: StepGround; lead: number }[] = [];
  const others: { slot: number; t: number; x: number; z: number; speed: number; ground: StepGround; far: number }[] = [];
  let t = 0;
  const s: Stage = {
    audio, sound, here, get t() { return t; },
    at: (k, f) => { todo.push({ t: k, f }); },
    every: (from, to, every, f) => { for (let k = from, i = 0; k < to; k += every, i++) { const n = i; todo.push({ t: k, f: () => f(n) }); } },
    walk: (k, x, z1, speed, ground, lead = 0) => { legs.push({ t: k, x, z: z1, speed, ground, lead }); },
    passer: (slot, k, x, z1, speed, ground) => { others.push({ slot, t: k, x, z: z1, speed, ground, far: 0 }); },
  };
  sc.run(s);
  todo.sort((p, q) => p.t - q.t);
  legs.sort((p, q) => p.t - q.t);
  let loops = 0; let covered = 0; let leadCovered = 0; let leg = -1; let vx = 0; let vz = 0;
  const heard: string[] = [];
  const real = audio.play.bind(audio);
  const tick = (): void => {
    while (todo.length > 0 && todo[0]!.t <= t + 1e-6) todo.shift()!.f();
    while (leg + 1 < legs.length && legs[leg + 1]!.t <= t) {
      leg++;
      const l = legs[leg]!; const n = legs[leg + 1];
      here.speed = l.speed;
      const dx = (n?.x ?? l.x + 10) - here.x; const dz = (n?.z ?? l.z) - here.z; const d = Math.hypot(dx, dz) || 1;
      vx = (dx / d) * l.speed; vz = (dz / d) * l.speed;
      sound.setLead(l.lead > 0 ? 'bramblecub' : null);
    }
    const l = legs[leg];
    if (l !== undefined && here.speed > 0 && here.battle === null) {
      here.x += vx * DT; here.z += vz * DT; here.y = height(here.x, here.z);
      here.camX = here.x - 2; here.camY = here.y + 4; here.camZ = here.z + 9;
      covered += here.speed * DT;
      if (covered >= strideFor(here.speed)) { covered = 0; sound.step(0, l.ground, here.x, here.y, here.z, here.speed, PEOPLE); }
      if (l.lead > 0) { leadCovered += here.speed * DT; if (leadCovered >= strideFor(here.speed) * 0.8) { leadCovered = 0; const lx = here.x - 1.6; sound.step(PEOPLE, l.ground, lx, height(lx, here.z + 0.6), here.z + 0.6, here.speed, PEOPLE); } }
    }
    for (const o of others) {
      if (t < o.t || t > o.t + 8) continue;
      o.x += o.speed * DT; o.far += o.speed * DT;
      if (o.far >= strideFor(o.speed)) { o.far = 0; sound.step(o.slot, o.ground, o.x, height(o.x, o.z), o.z, o.speed, PEOPLE); }
    }
    sound.frame(here);
    audio.step();
    loops = Math.max(loops, audio.ambience.state.sources);
  };
  void real;
  const settle = async (): Promise<void> => {
    for (let quiet = 0; quiet < 3;) { await breath(); quiet = waiting === 0 ? quiet + 1 : 0; }
  };
  if (debug) await say(`${name}: ground, ${Math.round(performance.now())} ms`);
  tick();
  if (debug) await say(`${name}: first tick, ${Math.round(performance.now())} ms, waiting ${waiting}`);
  await settle();
  const steps = Math.floor(sc.seconds / DT) - 1;
  for (let i = 1; i <= steps; i++) {
    const at = i * DT;
    void ctx.suspend(at).then(async () => {
      t = at;
      if (debug && i % 50 === 0) await say(`${name}: ${at.toFixed(1)} s of sound at ${Math.round(performance.now())} ms, waiting ${waiting}`);
      tick();
      if (waiting > 0) await settle();
      void ctx.resume();
    });
  }
  if (debug) await say(`${name}: rendering, ${Math.round(performance.now())} ms`);
  const buf = await ctx.startRendering();
  const L = buf.getChannelData(0); const R = buf.getChannelData(1);
  const pcm = new DataView(new ArrayBuffer(44 + L.length * 8));
  const str = (o: number, x: string): void => { for (let i = 0; i < x.length; i++) pcm.setUint8(o + i, x.charCodeAt(i)); };
  // 32-bit float: a peak over full scale is seen, not cut
  str(0, 'RIFF'); pcm.setUint32(4, 36 + L.length * 8, true); str(8, 'WAVEfmt '); pcm.setUint32(16, 16, true); pcm.setUint16(20, 3, true); pcm.setUint16(22, 2, true); pcm.setUint32(24, RATE, true); pcm.setUint32(28, RATE * 8, true); pcm.setUint16(32, 8, true); pcm.setUint16(34, 32, true); str(36, 'data'); pcm.setUint32(40, L.length * 8, true);
  for (let i = 0; i < L.length; i++) { pcm.setFloat32(44 + i * 8, L[i]!, true); pcm.setFloat32(48 + i * 8, R[i]!, true); }
  await realFetch(`/wav?scene=${name}`, { method: 'POST', body: pcm.buffer });
  await realFetch('/report', { method: 'POST', body: JSON.stringify({ scene: name, seconds: sc.seconds, peakVoices: audio.state.peak, played: audio.state.played, dropped: audio.state.dropped, loops, heard }) });
}

async function main(): Promise<void> {
  const { only, list, debug } = JSON.parse(decodeURIComponent(location.hash.slice(1))) as { only: string[]; list: boolean; debug: boolean };
  const names = Object.keys(SCENES).filter((n) => only.length === 0 || only.includes(n));
  if (list) { await say(names.join(' ')); return; }
  globalThis.fetch = (async (...a: Parameters<typeof fetch>) => { waiting++; try { const r = await realFetch(...a); const body = await r.arrayBuffer(); return new Response(body, { status: r.status, headers: r.headers }); } finally { void breath().then(() => { waiting--; }); } }) as typeof fetch;
  // a context that stands still decodes nothing: one beside it does
  const decode = OfflineAudioContext.prototype.decodeAudioData;
  OfflineAudioContext.prototype.decodeAudioData = async function (b: ArrayBuffer) {
    waiting++;
    try { return await decode.call(new OfflineAudioContext(2, 128, RATE), b); } finally { void breath().then(() => { waiting--; }); }
  } as typeof decode;
  for (const n of names) await render(n, SCENES[n]!, debug);
}
addEventListener('error', (e) => void realFetch('/done', { method: 'POST', body: `error: ${e.message} ${e.filename}:${e.lineno}` }));
addEventListener('unhandledrejection', (e) => void say(`rejected: ${String(e.reason)}`));
main().then(() => realFetch('/done', { method: 'POST', body: 'ok' }), (e: unknown) => realFetch('/done', { method: 'POST', body: e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e) }));
