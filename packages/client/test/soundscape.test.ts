/**
 * What a place sounds like (audio/soundscape.ts), what a foot sounds like (audio/steps.ts), and who asks for it (audio/worldSound.ts):
 * the birds sleep at night, a ridge has more wind than a hollow, water and fire have a place, a wall takes the top off, every id exists.
 */
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ZONES, zonePlan } from '@ewa/content';
import type { Biome } from '@ewa/content';
import type { AudioDirector, Vec3 } from '../src/audio/AudioDirector';
import type { LayerWant } from '../src/audio/ambience';
import type { SoundLayer } from '../src/audio/layers';
import type { AudioManifest } from '../src/audio/manifest';
import type { PlayOpts } from '../src/audio/playOpts';
import { COUNTRY, LAYER_IDS, callersOf, frogsAt, mixOf, nightOf } from '../src/audio/soundscape';
import type { Spot } from '../src/audio/soundscape';
import { stepIds, stepLayers } from '../src/audio/steps';
import type { StepGround } from '../src/audio/steps';
import { WorldSound } from '../src/audio/worldSound';
import type { HereFrame } from '../src/audio/worldSound';

const manifest = JSON.parse(readFileSync(new URL('../public/audio/manifest.json', import.meta.url), 'utf8')) as AudioManifest;
const BIOMES = Object.keys(COUNTRY) as Biome[];
const GROUNDS: StepGround[] = ['none', 'dust', 'canyon', 'sand', 'snow', 'ash', 'soil', 'stone', 'grass', 'shallow', 'mud', 'deck'];
const spot = (o: Partial<Spot> = {}): Spot => ({
  biome: 'grove', kind: 'route', hour: 12, weather: 'none', indoor: false, exposure: 0, speed: 0, gait: 'foot', altitude: 0, battle: false, harvested: false, water: null, fire: null, ...o,
});
const g = (s: Spot, id: string): number => mixOf(s, 0).layers[id]!.gain;

describe('the mix of a spot', () => {
  it('names only what the manifest has', () => {
    for (const id of LAYER_IDS) expect(manifest.sfx[id]?.loop, id).toBe(true);
    for (const b of BIOMES) {
      expect(manifest.ambience[b], b).toBeDefined();
      for (const c of [...COUNTRY[b].day, ...COUNTRY[b].night]) expect(manifest.sfx[c.id]?.clips.length, c.id).toBe(c.clips);
      for (const id of stepIds(b)) expect(manifest.sfx[id], id).toBeDefined();
    }
  });

  it('night: the birds go out of the bed, the crickets come, an owl calls', () => {
    expect([nightOf(12), nightOf(23), nightOf(3)]).toEqual([0, 1, 1]);
    const day = mixOf(spot(), 0); const night = mixOf(spot({ hour: 23 }), 0);
    expect(night.bedGain).toBeLessThan(day.bedGain);
    expect(night.bedLowpassHz).toBeLessThan(1000);
    expect([day.layers['loop_night']!.gain, night.layers['loop_night']!.gain > 0.1]).toEqual([0, true]);
    expect(callersOf(spot()).who.map((c) => c.id)).toEqual(['bird_call']);
    expect(callersOf(spot({ hour: 23 })).who.map((c) => c.id)).toEqual(['owl']);
    expect(callersOf(spot({ hour: 5.4 })).often).toBeGreaterThan(callersOf(spot({ hour: 11 })).often);
  });

  it('the wind follows the ground: more on a ridge, less in a hollow, and lower', () => {
    const at = (exposure: number) => mixOf(spot({ biome: 'sky', exposure }), 0).layers['loop_wind']!;
    expect(at(1).gain).toBeGreaterThan(at(0).gain * 2);
    expect(at(-1).gain).toBeLessThan(at(0).gain * 0.5);
    expect(at(1).lowpassHz!).toBeGreaterThan(at(0).lowpassHz! * 3);
  });

  it('water and fire stand somewhere and end somewhere', () => {
    const water = { x: 5, y: 0, z: 0, d: 5, kind: 'brook' as const };
    expect(mixOf(spot({ water }), 0).layers['loop_brook']).toMatchObject({ at: water });
    expect(g(spot({ water }), 'loop_shore')).toBe(0);
    expect(g(spot({ water: { ...water, d: 41 } }), 'loop_brook')).toBe(0);
    expect(g(spot({ fire: { x: 0, y: 0, z: 3, d: 3 } }), 'loop_fire')).toBeGreaterThan(0.3);
  });

  it('rain silences birds and crickets; through a wall it is soft and dull; a battle stands before it', () => {
    const wet = spot({ weather: 'rain' });
    expect(callersOf(wet).who).toEqual([]);
    expect(g(wet, 'loop_rain')).toBeGreaterThan(0.3);
    expect(g(spot({ weather: 'rain', hour: 23 }), 'loop_night')).toBeLessThan(0.1);
    const inside = mixOf(spot({ weather: 'rain', indoor: true }), 0);
    expect(inside.layers['loop_rain']!.gain).toBeLessThan(g(wet, 'loop_rain') / 2);
    expect(inside.layers['loop_rain']!.lowpassHz!).toBeLessThan(1000);
    expect(inside.bedLowpassHz).toBeLessThan(500);
    expect(mixOf(spot({ battle: true }), 0).bedGain).toBeLessThan(mixOf(spot(), 0).bedGain);
  });

  it('a harvested place loses its birds and its top, not its air', () => {
    const s = spot({ harvested: true });
    expect(callersOf(s).who).toEqual([]);
    expect(mixOf(s, 0).bedLowpassHz).toBeLessThan(1500);
    expect(g(s, 'loop_wind')).toBeGreaterThan(0);
  });

  it('wheels, wings and frogs', () => {
    expect(g(spot({ gait: 'bike', speed: 7 }), 'loop_bike')).toBeGreaterThan(0.2);
    expect(g(spot({ gait: 'bike', speed: 0 }), 'loop_bike')).toBe(0);
    expect(g(spot({ gait: 'fly', speed: 15 }), 'loop_flight')).toBeGreaterThan(g(spot({ gait: 'fly', speed: 3 }), 'loop_flight'));
    const pond = { x: 0, y: 0, z: 6, d: 6, kind: 'shore' as const };
    expect([frogsAt(spot({ hour: 23, water: pond })), frogsAt(spot({ water: pond })), frogsAt(spot({ hour: 23, water: { ...pond, kind: 'brook' } }))]).toEqual([true, false, false]);
  });

  it('no layer is ever louder than its file by more than half, whatever comes together', () => {
    for (const biome of BIOMES) for (const weather of ['none', 'sun', 'rain', 'sand', 'hail'] as const) for (const hour of [0, 6, 12, 20]) for (const exposure of [-1, 0, 1]) {
      const m = mixOf(spot({ biome, weather, hour, exposure, gait: 'fly', speed: 16, altitude: 30, water: { x: 0, y: 0, z: 0, d: 0, kind: 'shore' }, fire: { x: 0, y: 0, z: 0, d: 0 } }), 11);
      for (const [id, l] of Object.entries(m.layers)) expect(l.gain, id).toBeLessThanOrEqual(1.5);
      expect(m.bedGain).toBeLessThanOrEqual(0.5);
    }
  });
});

describe('a foot', () => {
  const step = (o: Partial<Parameters<typeof stepLayers>[0]> = {}) => stepLayers({ ground: 'dust', biome: 'grove', speed: 1.7, who: 'self', heightM: 1.7, sneaking: false, u: 0.5, ...o });
  it('every ground has its own, at most two recordings of it', () => {
    const seen = new Set<string>();
    for (const ground of GROUNDS) { const l = step({ ground }); expect(l.length).toBeLessThanOrEqual(2); seen.add(l.map((x) => `${x.id}${x.opts.rate}`).join('+')); }
    expect(seen.size).toBeGreaterThanOrEqual(GROUNDS.length - 1);
  });
  it('a run is louder and quicker than a walk, a creep hardly there', () => {
    const [walk, run, creep] = [step(), step({ speed: 4.4 }), step({ sneaking: true, speed: 0.8 })].map((l) => l[0]!.opts);
    expect(run!.gainDb!).toBeGreaterThan(walk!.gainDb! + 2);
    expect(run!.rate!).toBeGreaterThan(walk!.rate!);
    expect(creep!.gainDb!).toBeLessThan(walk!.gainDb! - 8);
  });
  it('small feet patter, big ones tread', () => {
    const [mouse, bear] = [0.3, 3].map((heightM) => step({ who: 'creature', heightM })[0]!.opts);
    expect(mouse!.rate! / bear!.rate!).toBeGreaterThan(1.8);
    expect(mouse!.gainDb!).toBeLessThan(bear!.gainDb! - 6);
  });
});

describe('WorldSound', () => {
  interface Heard { id: string; at: Vec3 | null; opts: PlayOpts }
  let heard: Heard[]; let hushed: boolean[]; let stopped: string[]; let layers: Record<string, LayerWant>; let bed: string | null; let clock: number;
  let audio: AudioDirector;
  const water = { on: false };
  let sound: WorldSound;
  const here = (o: Partial<HereFrame> = {}): HereFrame => ({ x: 0, y: 0, z: 0, speed: 0, gait: 'foot', sneaking: false, hour: 12, weather: 'none', indoor: false, battle: null, harvested: false, still: false, camX: 0, camY: 5, camZ: 9, fx: 0, fy: 0, fz: -1, ...o });
  const run = (s: number, f: HereFrame): void => { for (let k = 0; k < s * 50; k++) { clock += 0.02; sound.frame(f); } };
  const ids = () => heard.map((h) => h.id);

  beforeEach(() => {
    heard = []; hushed = []; stopped = []; layers = {}; bed = null; clock = 100; water.on = false;
    audio = {
      play: (id: string, at: Vec3 | null, o?: PlayOpts) => { heard.push({ id, at: at === null ? null : { ...at }, opts: o ?? {} }); },
      playLayers: (l: readonly SoundLayer[], at: Vec3 | null, o?: PlayOpts) => { for (const x of l) heard.push({ id: x.id, at, opts: { ...x.opts, ...o } }); },
      preload: () => undefined, hush: (on: boolean) => { hushed.push(on); }, stop: (key: string) => { stopped.push(key); }, setListener: (x: number, y: number, z: number) => { ears = [x, y, z]; }, setReverbZone: () => undefined,
      ambience: { setBed: (b: string | null) => { bed = b; }, bedTone: () => undefined, layer: (id: string, w: LayerWant) => { layers[id] = w; }, clearLayers: () => { layers = {}; }, hush: () => undefined, state: { layers: () => ({}), bed: null } },
    } as unknown as AudioDirector;
    sound = new WorldSound(audio, { height: () => 0, onWater: (x) => water.on && x > 6, clock: () => clock });
    sound.onZone(ZONES.find((z) => z.id === 'mire_route')!);
  });
  let ears: number[] = [];

  it('hears from beside the trainer, not from the lens', () => {
    sound.frame(here({ camX: 0, camY: 20, camZ: 28 }));
    expect(Math.hypot(ears[0]!, ears[1]! - 1.4, ears[2]!)).toBeCloseTo(3.2, 5);
    sound.frame(here({ battle: { x: 10, z: 0 }, camX: 10, camY: 3, camZ: 8 }));
    expect(ears[0]).toBeCloseTo(10, 5);
  });

  it('finds the water, and gives it a place and a kind', () => {
    run(1.5, here());
    expect(bed).toBe('grove');
    expect(layers['loop_brook']!.gain + layers['loop_shore']!.gain).toBe(0);
    water.on = true;
    run(1.5, here());
    const l = [layers['loop_brook']!, layers['loop_shore']!].find((x) => x.gain > 0)!;
    expect(l.at!.x).toBeGreaterThan(6);
    expect(l.at!.x).toBeLessThan(9);
  });

  it('a river runs and a lake lies: zones of both kinds are told apart', () => {
    const kinds = new Set<string>();
    for (const z of ZONES) for (const w of zonePlan(z.id).water) if (w.samples > 40) kinds.add(Math.hypot(w.x1 - w.x0, w.z1 - w.z0) > 4.4 * w.r ? 'brook' : 'shore');
    expect([...kinds].sort()).toEqual(['brook', 'shore']);
  });

  it('feet: ours, a passer-by, an Ewamon; none in the air, on a bike, or in a battle', () => {
    sound.frame(here());
    sound.step(0, 'dust', 0.1, 0, 0, 1.7, 48);
    expect(heard[0]).toMatchObject({ id: 'step_gravel', opts: { priority: 1, group: 'step', key: 'step:self' } });
    sound.step(3, 'dust', 8, 0, 0, 1.7, 48);
    expect(heard[1]!.opts.priority).toBe(0);
    const n = heard.length;
    sound.step(3, 'dust', 40, 0, 0, 1.7, 48);
    sound.step(0, 'dust', 0.1, 2, 0, 1.7, 48);
    sound.frame(here({ gait: 'bike' }));
    sound.step(0, 'dust', 0.1, 0, 0, 7, 48);
    sound.frame(here({ battle: { x: 0, z: 0 } }));
    sound.step(3, 'dust', 5, 0, 0, 1.7, 48);
    expect(heard).toHaveLength(n);
  });

  it('down from a hop: both feet and a thud', () => {
    sound.frame(here({ y: 1.6 }));
    sound.frame(here({ y: 0 }));
    expect(ids()).toContain('hit_body');
    expect(ids().some((id) => id.startsWith('step_'))).toBe(true);
  });

  it('a hit weighs what it takes, and has its type under it', () => {
    const body = (force: number) => { heard = []; sound.battle('hit_normal', { x: 1, y: 0, z: 0 }, '1:0', force, 'Fire'); return heard; };
    const soft = body(0.05); const hard = body(0.8);
    expect(ids()).toEqual(['hit_normal', 'hit_body', 'impact_fire']);
    expect(hard[1]!.opts.gainDb! - soft[1]!.opts.gainDb!).toBeGreaterThan(8);
    expect(hard[1]!.opts.rate!).toBeLessThan(soft[1]!.opts.rate!);
    expect(hard[0]!.opts.priority).toBe(3);
  });

  it('a creature in a battle has its own voice; nobody has none', () => {
    sound.battle('voice:call', null, '1:0');
    expect(heard).toEqual([]);
    sound.battler('1:0', 'bramblecub');
    sound.battle('voice:call', null, '1:0');
    expect(heard.length).toBeGreaterThan(0);
    expect(heard[0]!.opts).toMatchObject({ group: 'cry', key: 'cry:bramblecub', priority: 2 });
  });

  it('the orb: the world holds its breath from the first wobble to the answer, each wobble lower; and never for good', () => {
    for (const id of ['orb_throw', 'orb_pull', 'orb_land', 'orb_shake', 'orb_shake', 'orb_shake']) sound.battle(id, null, '1:0');
    expect(hushed).toEqual([true, true, true]);
    const shakes = heard.filter((h) => h.id === 'orb_shake').map((h) => h.opts.rate!);
    expect(shakes).toEqual([...shakes].sort((a, b) => b - a));
    sound.battle('orb_catch', null, '1:0');
    expect(hushed.at(-1)).toBe(false);
    sound.battle('orb_shake', null, '1:0');
    run(5, here());
    expect(hushed.at(-1)).toBe(false);
  });

  it('by day birds call from somewhere round, softly; in rain there is thunder now and then and no bird', () => {
    run(60, here());
    const birds = heard.filter((h) => h.id === 'bird_call');
    expect(birds.length).toBeGreaterThan(3);
    expect(birds.length).toBeLessThan(25);
    for (const b of birds) { expect(b.opts).toMatchObject({ priority: 0, bus: 'world' }); expect(Math.hypot(b.at!.x, b.at!.z)).toBeGreaterThan(8); }
    heard = [];
    run(240, here({ weather: 'rain' }));
    expect(new Set(ids())).toEqual(new Set(['thunder']));
    expect(heard.length).toBeLessThan(8);
    // who turns the surroundings off turns these off too
    expect(heard.every((h) => h.opts.bus === 'world')).toBe(true);
    heard = [];
    run(60, here({ still: true }));
    expect(heard).toEqual([]);
  });

  it('a door opens and shuts, but not as one arrives', () => {
    run(0.3, here());
    expect(heard).toEqual([]);
    run(0.3, here({ indoor: true }));
    run(0.3, here());
    expect(ids()).toEqual(['door_open', 'door_close']);
  });

  it('a leader’s fight: the hall stirs at half, and a turn that is passed over stops', () => {
    sound.bossBeat('half');
    expect(heard).toHaveLength(1);
    sound.battle('hall_turn', null, null);
    const [half, turn] = heard;
    expect([turn!.opts.key, turn!.opts.cut]).toEqual([half!.opts.key, true]);
    sound.bossBeat('turn'); sound.bossBeat('finish');
    expect([heard.length, stopped]).toEqual([2, []]);
    sound.bossBeat('clear');
    expect(stopped).toEqual([half!.opts.key]);
  });

  it('Forgewall’s hammer falls with the picture, softer at night, not over a battle or through a wall', () => {
    const blows = () => heard.filter((h) => h.id === 'hall_anvil');
    sound.onZone(ZONES.find((z) => z.id === 'forgewall')!);
    clock = 100.013; heard = [];
    // each is asked for a moment ahead and says how long until it lands
    let asked = 0;
    for (let k = 0; k < 20 * 50; k++) {
      clock += 0.02; sound.frame(here({ still: true }));
      for (const b of blows().slice(asked)) { const off = (clock + b.opts.delayS!) % 9; expect(Math.min(Math.abs(off - 0.225), off, 9 - off)).toBeLessThan(1e-6); }
      asked = blows().length;
    }
    expect(asked).toBe(4);
    expect(blows()[0]!.at!.y).toBe(12.5);
    const day = blows()[0]!.opts.gainDb!;
    heard = []; run(9.5, here({ hour: 1 })); expect(blows()[0]!.opts.gainDb).toBeLessThan(day - 3);
    heard = []; run(10, here({ battle: { x: 0, z: 0 } })); run(10, here({ indoor: true })); expect(blows()).toEqual([]);
    sound.onZone(ZONES.find((z) => z.id === 'mire_route')!); heard = []; run(10, here()); expect(blows()).toEqual([]);
  });

  it('Cinderhold’s forge burns over its own lava; water that is nearer wins', () => {
    sound.onZone(ZONES.find((z) => z.id === 'cinderhold')!);
    run(1, here({ x: 9, z: 0 }));
    expect(layers['loop_lava']!.gain).toBeGreaterThan(0.2);
    expect(layers['loop_lava']!.at).toMatchObject({ x: 0, z: 0 });
    expect(layers['loop_fire']!.gain).toBeGreaterThan(0.2);
    water.on = true; run(2, here({ x: 9, z: 0 }));
    expect(layers['loop_lava']!.at).not.toMatchObject({ x: 0, z: 0 });
  });

  it('something picked up is heard once, when it is really yours', () => {
    sound.item();
    expect(heard).toEqual([]);
    sound.expectItem(); sound.item(); sound.item();
    expect(ids()).toEqual(['ui_item_get']);
  });

  it('every sound it can ask for is in the manifest', () => {
    sound.battler('1:0', 'rimetusk');
    for (const w of ['warn', 'rustle', 'wings', 'splash', 'pounce', 'run', 'stir'] as const) for (const sp of ['mufflo', 'galeforth']) sound.wild(w, sp, { x: 0, y: 0, z: 0 });
    for (const id of ['hit_weak', 'faint', 'orb_throw', 'orb_pull', 'orb_land', 'orb_shake', 'orb_catch', 'orb_break', 'hall_turn', 'hall_charge', 'voice:faint']) sound.battle(id, null, '1:0', 0.5, 'Ice');
    for (const f of ['wild', 'single', 'raid']) { sound.battleStart(f, 'water'); sound.battleEnd(false); sound.battleEnd(true); }
    for (const l of ['gym', 'elite', 'champion']) { sound.battleStart('league', null, l); sound.battleEnd(false); }
    for (const ph of ['stage', 'charge', 'peak', 'reveal', 'done']) sound.evolution(ph, 'bramblecub', 'briarbear');
    for (const [phase, n] of [['place', 0], ['launch', 0], ['fall', 0], ['rock', 0], ['crack', 1], ['rock', 1], ['crack', 2], ['swell', 3], ['burst', 3], ['reveal', 3], ['done', 3]] as const) sound.hatch({ phase, n, tier: n === 2 ? 'rare' : 'common' }, 'dustcub', true);
    sound.pet('bramblecub', { x: 0, y: 0, z: 0 }); sound.bossBeat('half');
    for (const id of ['forgewall', 'solenne']) { sound.onZone(ZONES.find((z) => z.id === id)!); run(95, here()); }
    expect(ids()).toEqual(expect.arrayContaining(['hall_anvil', 'bell_toll', 'hall_wind']));
    for (const id of new Set(ids())) expect(manifest.sfx[id], id).toBeDefined();
  });
});
