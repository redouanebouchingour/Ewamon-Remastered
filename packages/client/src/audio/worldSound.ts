/**
 * The ear of the world: between what happens on the screen and the director. World3D says where the trainer is and hands over events
 * (a foot lands, a creature calls, a blow falls); this file decides what of it is heard, how loud, from where and how important it is.
 *
 * Eight times a second it feels out the spot: how far it stands over its surroundings (wind), the nearest water and fire, the hour and
 * the weather; `soundscape.ts` turns that into a mix. Between those it lets the place call now and then: a bird, an owl, thunder.
 * Nothing here is needed for the game: every method is safe before there is a zone, a manifest or a context.
 */
import { UTOPIA_CAMPS, campOf, regionAt, zonePlan } from '@ewa/content';
import type { Biome, WaterBody, ZoneDef } from '@ewa/content';
import type { SpeciesDef, TypeName, WeatherKind } from '@ewa/core';
import type { HatchBeat, HatchTier } from '@ewa/render';
import { HALL_SFX } from '../battle/hallRule';
import { species as speciesDef } from '../data/content';
import type { AudioDirector, Vec3 } from './AudioDirector';
import { voiceLayers } from './cries';
import type { CryMood } from './cries';
import { HEARTHS, LANDMARKS } from './landmarks';
import type { Landmark } from './landmarks';
import { MIXER, reverbKindFor } from './mixer';
import type { PlayOpts } from './playOpts';
import { COUNTRY, callersOf, frogsAt, mixOf, newMix, nightOf, thunderIn } from './soundscape';
import type { Caller, Spot, WaterKind } from './soundscape';
import { stepIds, stepLayers } from './steps';
import type { StepGround } from './steps';

export type { CryMood } from './cries';

/** What World3D tells every frame (one object, written over). */
export interface HereFrame {
  /** the trainer's feet as drawn */
  x: number; y: number; z: number;
  speed: number;
  gait: Spot['gait'];
  sneaking: boolean;
  /** 0..24 */
  hour: number;
  weather: WeatherKind;
  indoor: boolean;
  /** the ring's centre while a battle stands, else null */
  battle: { readonly x: number; readonly z: number } | null;
  harvested: boolean;
  /** a cutscene has the picture, or nothing moves: nobody calls */
  still: boolean;
  /** the lens */
  camX: number; camY: number; camZ: number;
  fx: number; fy: number; fz: number;
}

export interface WorldSoundDeps {
  /** ground or water surface at a point; the walkable floor of the zone */
  readonly height: (x: number, z: number) => number;
  readonly onWater: (x: number, z: number) => boolean;
  /** seconds, monotonic (tests, the offline mix); default `performance.now` */
  readonly clock?: () => number;
}

const TICK_S = 0.125;
/** The colours of a hatch, in the order they climb, and what is heard of it. */
const HATCH_TIERS: readonly HatchTier[] = ['common', 'uncommon', 'rare'];
const HATCH_SFX: readonly string[] = ['orb_land', 'orb_throw', 'orb_pull', 'orb_break', 'wind_gust', 'body_fall', 'hit_body', 'hit_crit', 'hit_super', 'impact_cosmic', 'impact_ice', 'impact_fairy', 'ui_levelup', 'spawn_shimmer', 'lens_hum', 'thunder', 'ui_evolve_done'];
/** The water is looked for along these many rays, this far out (m), a few of them each tick. */
const RAYS = 16;
const REACH = [1.5, 4, 7, 11, 16, 22, 29, 37] as const;
const RAYS_PER_TICK = 4;
/** A body longer than this many times its own circle's radius runs: a river; anything rounder lies: a lake. */
const RUNS = 4.4;

/** The share of a blow's HP to what it weighs in the ear: 0..1 → a push of the level and a drop of the pitch. */
const HIT = { quietDb: -12, spanDb: 13, bodyDb: -17, bodySpanDb: 16, pitch: 0.14 } as const;
/** Everything else of a battle: the ears stand nearer to the ring than the lens they used to sit in. */
const RING_DB = -4;
/** The boom of `hall_turn` is 1.4 s into it; the hall turns 1.25 s after the camera leaves (`BOSS_TURN.hallMs`). */
const HALL_TURN_RATE = 1.12;
/** The staged moments of a leader's fight share a key: one takes over from the other, and a skip lets go of both. */
const BOSS_KEY = 'boss';
/** How loud each of a creature's moods is against its call as `cries.ts` levels it (dB). */
const MOOD_DB: Readonly<Record<CryMood, number>> = { call: -4, glad: -8, hurt: -5, faint: -3, alarm: -4, small: -12 };

/** What the place says goes with the Surroundings slider; its bus is this much softer than the effects' (dB). */
const PLACE = { bus: 'world', gainDb: 20 * Math.log10(MIXER.sfx / MIXER.world) } as const;

interface Fire { readonly x: number; readonly z: number; readonly k: number }

export class WorldSound {
  private zone: ZoneDef | null = null;
  private waters: readonly WaterBody[] = [];
  private fires: Fire[] = [];
  /** the pool of lava under a landmark that burns: no water the zone knows of */
  private hearth: { readonly x: number; readonly z: number } | null = null;
  /** the landmark that strikes, where it hangs, and the last blow it was heard for */
  private mark: { readonly l: Landmark; readonly at: Vec3 } | null = null;
  private struck = -Infinity;
  private half = 0;
  private readonly spot: Spot = {
    biome: 'grove', kind: 'town', hour: 12, weather: 'none', indoor: false, exposure: 0, speed: 0, gait: 'foot', altitude: 0, battle: false, harvested: false, water: null, fire: null,
  };
  private readonly mix = newMix();
  private here: HereFrame | null = null;
  private next = 0;
  private ray = 0;
  /** the nearest water each ray met at its last look (Infinity: none) */
  private readonly rayD = new Float64Array(RAYS).fill(Infinity);
  private water: { x: number; y: number; z: number; d: number; kind: WaterKind } | null = null;
  private callIn = 6;
  private frogIn = 4;
  private thunderAt = Infinity;
  private seed = 0x2545f491;
  private hushUntil = 0;
  private shakes = 0;
  private stepU = 0;
  private lastHour = -1;
  private inside: boolean | null = null;
  private airborne = false;
  private itemUntil = 0;
  private format = 'wild';
  private league: string | null = null;
  private readonly battlers = new Map<string, string>();
  /** the lead at the trainer's heel, for the weight of its feet */
  private leadM = 1;
  private lead: string | null = null;
  private flapIn = 0;
  private lastY = 0;
  /** the lead says something to itself, long apart (s) */
  private murmurIn = 30;

  constructor(private readonly audio: AudioDirector, private readonly d: WorldSoundDeps) {}

  private now(): number { return this.d.clock?.() ?? performance.now() / 1000; }
  private rnd(): number {
    this.seed ^= this.seed << 13; this.seed ^= this.seed >>> 17; this.seed ^= this.seed << 5;
    return (this.seed >>> 0) / 0x100000000;
  }
  private between(r: readonly [number, number]): number { return r[0] + (r[1] - r[0]) * this.rnd(); }

  /** The zone that is shown (null: none, or the arena). */
  onZone(z: ZoneDef | null): void {
    if (z === this.zone) return;
    this.zone = z;
    this.rayD.fill(Infinity);
    this.inside = null;
    this.water = null;
    this.fires = [];
    this.waters = [];
    this.hearth = null;
    this.mark = null;
    this.callIn = this.between([4, 9]);
    this.thunderAt = Infinity;
    this.audio.ambience.clearLayers();
    if (z === null) { this.audio.ambience.setBed(null); return; }
    try {
      const plan = zonePlan(z.id);
      this.half = plan.half;
      this.waters = plan.water;
      const camp = campOf(z.id);
      if (camp !== null) this.fires.push({ x: camp.fire.x, z: camp.fire.z, k: 1 });
      if (z.kind === 'wild') for (const c of UTOPIA_CAMPS) this.fires.push({ x: c.x, z: c.z, k: 1 });
      // the braziers of the forge towns burn too, smaller
      for (const l of plan.lights) if (l.generator === 'brazier') this.fires.push({ x: l.x, z: l.z, k: 0.4 });
      const sp = plan.setPiece;
      const burns = HEARTHS[sp.id]; const strikes = LANDMARKS[sp.id];
      if (burns !== undefined) { this.hearth = { x: sp.x, z: sp.z }; this.fires.push({ x: sp.x, z: sp.z, k: burns }); }
      if (strikes !== undefined) { this.mark = { l: strikes, at: { x: sp.x, y: this.d.height(sp.x, sp.z) + strikes.up, z: sp.z } }; this.audio.preload([strikes.id]); }
    } catch (_e) {
      this.half = 0;          // a place without a plan has a bed and no water: sound is never worth a world that does not open
    }
    this.audio.preload([...stepIds(z.biome), ...COUNTRY[z.biome].day.map((c) => c.id), 'grass_rustle', 'spotted']);
  }

  /** What a battle needs, before its first blow. */
  preloadBattle(): void {
    this.audio.preload(['hit_normal', 'hit_super', 'hit_weak', 'hit_crit', 'hit_body', 'body_fall', 'faint', 'switch', 'orb_throw', 'orb_pull', 'orb_land', 'orb_shake', 'orb_catch', 'orb_break', 'stage_up', 'stage_down', 'status_heal']);
  }

  /** What these species say (the party, a foe): their files, before they open their mouth. */
  preloadVoices(speciesIds: readonly string[]): void {
    const ids = new Set<string>();
    for (const id of speciesIds) {
      const sp = speciesDef(id);
      if (sp !== undefined) for (const mood of ['call', 'hurt', 'faint', 'glad'] as const) for (const l of voiceLayers(sp, mood).layers) ids.add(l.id);
    }
    this.audio.preload([...ids]);
  }

  setLead(speciesId: string | null): void {
    this.lead = speciesId;
    this.leadM = (speciesId === null ? undefined : speciesDef(speciesId)?.heightM) ?? 1;
  }

  /** Per rendered frame. Allocates only on its own ticks. */
  frame(f: HereFrame): void {
    this.here = f;
    this.ears(f);
    const t = this.now();
    if (this.hushUntil > 0 && t > this.hushUntil) this.hush(false);
    this.landing(f);
    if (t < this.next) return;
    const dt = Math.min(1, this.next === 0 ? TICK_S : t - this.next + TICK_S);
    this.next = t + TICK_S;
    const a = this.audio.ambience;
    const z = this.zone;
    if (z === null) return;
    const s = this.spot;
    s.biome = this.biomeAt(z, f.x, f.z);
    s.kind = z.kind;
    s.hour = f.hour; s.weather = f.weather; s.indoor = f.indoor; s.speed = f.speed; s.gait = f.gait;
    s.battle = f.battle !== null; s.harvested = f.harvested;
    const ground = this.d.height(f.x, f.z);
    s.altitude = Math.max(0, f.y - ground);
    if (!f.indoor) {
      s.exposure = this.exposure(f.x, f.z, ground);
      this.look(f.x, f.z, s.biome);
    }
    s.water = f.indoor ? null : this.nearWater(f.x, f.z);
    s.fire = f.indoor ? null : this.nearFire(f.x, f.z);
    const m = mixOf(s, t, this.mix);
    a.setBed(m.bed);
    a.bedTone(m.bedGain, m.bedLowpassHz);
    for (const id in m.layers) a.layer(id, m.layers[id]!);
    this.doors(f.indoor);
    this.wings(dt, f);
    if (!f.still) this.calls(dt, f);
    this.strikes();
  }

  /** Through a door: a leaf of it, and another room in the ear. */
  private doors(indoor: boolean): void {
    if (indoor === this.inside) return;
    const first = this.inside === null;
    this.inside = indoor;
    const z = this.zone;
    this.audio.setReverbZone(indoor ? 'interior' : z === null ? 'outdoor' : reverbKindFor(z.kind, z.biome));
    if (!first && z !== null) this.audio.play(indoor ? 'door_open' : 'door_close', null, { rate: 0.94, gainDb: -7 });
  }

  /** The ears between the lens and what is looked at. In a battle that is the ring, a little nearer to the lens. */
  private ears(f: HereFrame): void {
    const e = MIXER.ears;
    const inRing = f.battle !== null;
    const px = f.battle?.x ?? f.x; const pz = f.battle?.z ?? f.z; const py = (inRing ? this.d.height(px, pz) : f.y) + 1.4;
    const dx = f.camX - px; const dy = f.camY - py; const dz = f.camZ - pz;
    const d = Math.hypot(dx, dy, dz);
    const k = d > 0 ? Math.min(e.pull, (inRing ? e.battleM : e.maxM) / d) : 0;
    this.audio.setListener(px + dx * k, py + dy * k, pz + dz * k, f.fx, f.fy, f.fz);
  }

  private biomeAt(z: ZoneDef, x: number, z1: number): Biome {
    return z.kind === 'wild' ? regionAt(z.id, x, z1)?.biome ?? z.biome : z.biome;
  }

  /** How far the spot stands over the ground round it, -1..1. */
  private exposure(x: number, z: number, y: number): number {
    let sum = 0; let n = 0;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2; const r = i % 2 === 0 ? 14 : 24;
      const px = x + Math.cos(a) * r; const pz = z + Math.sin(a) * r;
      if (Math.abs(px) > this.half || Math.abs(pz) > this.half) continue;
      sum += this.d.height(px, pz); n++;
    }
    return n === 0 ? 0 : Math.min(1, Math.max(-1, (y - sum / n) / 4.5));
  }

  /** A few rays a tick: each keeps the nearest water it met; the nearest of all is where the water is heard. */
  private look(x: number, z: number, biome: Biome): void {
    for (let i = 0; i < RAYS_PER_TICK; i++) {
      const r = this.ray; this.ray = (this.ray + 1) % RAYS;
      const a = (r / RAYS) * Math.PI * 2; const c = Math.cos(a); const n = Math.sin(a);
      let hit = Infinity;
      for (const d of REACH) {
        const px = x + c * d; const pz = z + n * d;
        if (Math.abs(px) > this.half || Math.abs(pz) > this.half) break;
        if (this.d.onWater(px, pz)) { hit = d; break; }
      }
      this.rayD[r] = hit;
    }
    let best = -1;
    for (let r = 0; r < RAYS; r++) if (this.rayD[r]! < (best < 0 ? Infinity : this.rayD[best]!)) best = r;
    if (this.d.onWater(x, z)) { this.water = { x, y: this.d.height(x, z), z, d: 0, kind: this.kindOf(x, z, biome) }; return; }
    if (best < 0) { this.water = null; return; }
    const d = this.rayD[best]!; const a = (best / RAYS) * Math.PI * 2;
    const wx = x + Math.cos(a) * d; const wz = z + Math.sin(a) * d;
    this.water = { x: wx, y: this.d.height(wx, wz), z: wz, d, kind: this.water !== null && Math.hypot(this.water.x - wx, this.water.z - wz) < 1 ? this.water.kind : this.kindOf(wx, wz, biome) };
  }

  private kindOf(x: number, z: number, biome: Biome): WaterKind {
    const zone = this.zone!;
    const region = zone.kind === 'wild' ? regionAt(zone.id, x, z) : null;
    if (region === null ? biome === 'cinder' : region.water === 'lava') return 'lava';
    const b = this.waters.find((w) => x >= w.x0 - 1 && x <= w.x1 + 1 && z >= w.z0 - 1 && z <= w.z1 + 1);
    return b !== undefined && Math.hypot(b.x1 - b.x0, b.z1 - b.z0) > RUNS * b.r ? 'brook' : 'shore';
  }

  /** The nearest open water, or the lava in the town's own hearth when that is nearer. */
  private nearWater(x: number, z: number): Spot['water'] {
    const h = this.hearth;
    if (h === null) return this.water;
    const d = Math.hypot(h.x - x, h.z - z);
    return this.water !== null && this.water.d <= d ? this.water : { x: h.x, y: this.d.height(h.x, h.z), z: h.z, d, kind: 'lava' };
  }

  private nearFire(x: number, z: number): { x: number; y: number; z: number; d: number } | null {
    let best: Fire | null = null; let at = Infinity;
    // a small one has to be near to count like a big one far off
    for (const f of this.fires) { const d = Math.hypot(f.x - x, f.z - z) / f.k; if (d < at) { at = d; best = f; } }
    return best === null || at > 45 ? null : { x: best.x, y: this.d.height(best.x, best.z) + 0.4, z: best.z, d: at };
  }

  // ---- the place calls ----

  private calls(dt: number, f: HereFrame): void {
    const s = this.spot;
    const { who, often } = callersOf(s);
    this.callIn -= dt * Math.max(1, often);
    if (this.callIn <= 0) {
      if (who.length === 0) this.callIn = this.between([3, 7]);
      else {
        const c = who[Math.floor(this.rnd() * who.length)]!;
        this.callIn = this.between(c.everyS);
        this.call(c, f);
        // now and then somebody answers
        if (c.id === 'bird_call' && this.rnd() < 0.35) this.callIn = Math.min(this.callIn, 0.6 + this.rnd() * 1.6);
      }
    }
    if (frogsAt(s) && s.water !== null) {
      this.frogIn -= dt;
      if (this.frogIn <= 0) {
        this.frogIn = this.rnd() < 0.6 ? 0.35 + this.rnd() * 0.5 : this.between([4, 13]);
        this.audio.play('frog', { x: s.water.x + (this.rnd() - 0.5) * 6, y: s.water.y, z: s.water.z + (this.rnd() - 0.5) * 6 }, { bus: PLACE.bus, rate: 0.9 + this.rnd() * 0.25, gainDb: PLACE.gainDb - 3 * this.rnd(), priority: 0, group: 'life', key: `frog${Math.floor(this.rnd() * 3)}` });
      }
    }
    this.thunder(f);
    this.townBell(f);
    this.murmur(dt, f);
  }

  /** It walks behind you and is content: a small sound of its own, once in a minute or two, when nothing else goes on. */
  private murmur(dt: number, f: HereFrame): void {
    if (this.lead === null || f.battle !== null || f.gait !== 'foot') return;
    this.murmurIn -= dt;
    if (this.murmurIn > 0) return;
    this.murmurIn = this.between([45, 120]);
    const a = Math.atan2(f.fx, f.fz) + Math.PI;
    this.creature(this.lead, 'small', { x: f.x + Math.sin(a) * 1.5, y: f.y + 0.4, z: f.z + Math.cos(a) * 1.5 });
  }

  /** One stroke of the wings that carry the trainer, `k` hard (0..1). */
  wingBeat(k: number): void {
    const f = this.here;
    if (f === null) return;
    this.audio.play('wing_flap', { x: f.x, y: f.y, z: f.z }, { rate: Math.min(1.25, Math.max(0.7, (1.6 / this.leadM) ** 0.3)) * (0.94 + 0.12 * this.rnd()), gainDb: -13 + 6 * k, priority: 1, group: 'life', key: 'wing:self' });
  }

  /** In the air: strokes while it climbs, a glide with one now and then while it does not. */
  private wings(dt: number, f: HereFrame): void {
    const up = (f.y - this.lastY) / Math.max(0.02, dt);
    this.lastY = f.y;
    if (f.gait !== 'fly') { this.flapIn = 0.5; return; }
    this.flapIn -= dt * (up > 0.8 ? 1 : 0.34);
    if (this.flapIn > 0) return;
    this.flapIn = 0.62 + 0.2 * this.rnd();
    this.wingBeat(up > 0.8 ? 0.8 : 0.25);
  }

  private call(c: Caller, f: HereFrame): void {
    const a = this.rnd() * Math.PI * 2; const r = this.between(c.far);
    const x = f.x + Math.cos(a) * r; const z = f.z + Math.sin(a) * r;
    this.audio.play(c.id, { x, y: this.d.height(x, z) + this.between(c.up), z }, { bus: PLACE.bus, rate: this.between(c.rate), clip: Math.floor(this.rnd() * c.clips), gainDb: PLACE.gainDb + c.gainDb - 4 * this.rnd(), priority: 0, group: 'life' });
  }

  private thunder(f: HereFrame): void {
    const t = this.now();
    const wait = thunderIn(this.spot, this.rnd());
    if (wait === null) { this.thunderAt = Infinity; return; }
    if (this.thunderAt === Infinity) { this.thunderAt = t + wait; return; }
    if (t < this.thunderAt) return;
    this.thunderAt = t + wait;
    // far off as a rule: the low of it only
    const near = this.spot.biome === 'storm' && this.spot.weather === 'rain' ? this.rnd() : this.rnd() * 0.45;
    const a = this.rnd() * Math.PI * 2;
    this.audio.play('thunder', { x: f.x + Math.cos(a) * 20, y: f.y + 14, z: f.z + Math.sin(a) * 20 }, {
      bus: PLACE.bus, rate: 0.72 + 0.2 * near, gainDb: PLACE.gainDb - 4 + 7 * near, lowpassHz: this.spot.indoor ? 220 : 260 + 2600 * near * near, attackS: near > 0.7 ? 0 : 0.25, priority: 1, group: 'life',
    });
  }

  /** A town's bell at eight, noon and six: one toll from the middle of it, far enough to be a time of day. */
  private townBell(f: HereFrame): void {
    const h = Math.floor(f.hour);
    const was = this.lastHour;
    this.lastHour = h;
    if (was < 0 || h === was || (h !== 8 && h !== 12 && h !== 18) || this.zone?.kind !== 'town' || this.zone.id === 'skyrend' || this.spot.battle) return;
    const d = Math.max(16, Math.hypot(f.x, f.z));
    const a = Math.atan2(-f.z, -f.x);
    this.audio.play('bell_toll', { x: f.x + Math.cos(a) * d, y: f.y + 12, z: f.z + Math.sin(a) * d }, { bus: PLACE.bus, rate: this.spot.harvested ? 0.7 : 0.84, gainDb: PLACE.gainDb - 3, lowpassHz: this.spot.harvested ? 700 : 2600, priority: 1, group: 'life' });
  }

  /** The town's landmark on its own clock: a blow is asked for a moment ahead, so that it falls with the picture. Softer at night, and never over a battle. */
  private strikes(): void {
    const m = this.mark; const s = this.spot;
    if (m === null || s.indoor || s.battle) return;
    const t = this.now();
    const b = m.l.next(t);
    if (b.at === this.struck || b.at - t > 2 * TICK_S) return;
    this.struck = b.at;
    if (b.k <= 0) return;
    const o = m.l.opts(b); const gainDb = PLACE.gainDb + (o.gainDb ?? 0) - 5 * nightOf(s.hour);
    // the last one still rings when the next one falls
    const all: PlayOpts = { ...o, bus: PLACE.bus, gainDb, priority: 1, group: 'life', key: `mark${b.n % 3}`, delayS: b.at - t };
    this.audio.play(m.l.id, m.at, all);
    if (m.l.bounce !== undefined) this.audio.play(m.l.id, m.at, { ...all, gainDb: gainDb + m.l.bounce.db, delayS: b.at - t + m.l.bounce.s, key: 'mark:bounce' });
  }

  // ---- who walks ----

  /** A foot landed (render `worldfx/footsteps.ts`): `slot` under 48 a person, above it an Ewamon at somebody's heel. */
  readonly step = (slot: number, kind: StepGround, x: number, y: number, z: number, speed: number, people: number): void => {
    const f = this.here;
    const zone = this.zone;
    if (f === null || zone === null || f.battle !== null) return;
    const d = Math.hypot(x - f.x, z - f.z);
    if (d > 24) return;
    const creature = slot >= people;
    const self = !creature && d < 0.7;
    // a rider's own feet are off the ground, and nobody treads in the air
    if (self && f.gait !== 'foot') return;
    if (y > this.d.height(x, z) + 0.6) return;
    this.stepU = (this.stepU * 1.618 + 0.367) % 1;
    if (self) this.lastGround = kind;
    const layers = stepLayers({
      ground: kind === 'shallow' && this.isDeck(x, z) ? 'deck' : kind, biome: this.biomeAt(zone, x, z), speed,
      who: self ? 'self' : creature ? 'creature' : 'person', heightM: creature ? (d < 6 ? this.leadM : 1) : 1.7, sneaking: self && f.sneaking, u: this.stepU,
    });
    this.audio.playLayers(layers, { x, y, z }, { priority: self ? 1 : 0, group: 'step', key: self ? 'step:self' : `step:${slot}` });
    // something this big is felt
    if (creature && this.leadM >= 2 && d < 9) this.audio.play('hit_body', { x, y, z }, { rate: 0.8, gainDb: -15 + 3 * Math.min(2, this.leadM - 2), priority: 0, group: 'step', key: 'step:tread' });
  };

  /** Down from a hop, a glide or a flight: both feet at once, and what one weighs. */
  private landing(f: HereFrame): void {
    const over = f.y - this.d.height(f.x, f.z);
    if (over > 0.35) { this.airborne = true; return; }
    if (!this.airborne || over > 0.08) return;
    this.airborne = false;
    const z = this.zone;
    if (z === null || f.battle !== null) return;
    this.audio.playLayers(stepLayers({ ground: this.lastGround, biome: this.biomeAt(z, f.x, f.z), speed: 4.4, who: 'self', heightM: 1.7, sneaking: false, u: 0.2 }), { x: f.x, y: f.y, z: f.z }, { gainDb: 3, rate: 0.86, group: 'step', key: 'step:land' });
    this.audio.play('hit_body', { x: f.x, y: f.y, z: f.z }, { gainDb: -11, rate: 1.1, lowpassHz: 900, group: 'step' });
  }
  private lastGround: StepGround = 'soil';

  /** Walkable water is a bridge or a boardwalk: planks, not a puddle. */
  private isDeck(x: number, z: number): boolean {
    if (this.d.onWater(x, z)) return false;
    return this.waters.some((w) => x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1);
  }

  // ---- who calls ----

  /** A creature's own voice. Its importance follows the mood: an idle murmur gives way to anything. */
  creature(speciesId: string, mood: CryMood, at: Vec3 | null, o: PlayOpts = {}): void {
    const sp: SpeciesDef | undefined = speciesDef(speciesId);
    if (sp === undefined) return;
    this.audio.playLayers(voiceLayers(sp, mood).layers, at, { priority: mood === 'small' ? 0 : 2, group: 'cry', key: `cry:${speciesId}`, cut: true, ...o, gainDb: MOOD_DB[mood] + (o.gainDb ?? 0) });
  }

  /** A hand on its head: a word of pleasure, the hand through its fur, and under it, from anything with a chest to do it with, a purr. */
  pet(speciesId: string, at: Vec3): void {
    const m = speciesDef(speciesId)?.heightM ?? 1;
    const k = Math.min(1.6, Math.max(0.7, (0.9 / m) ** 0.4));
    this.creature(speciesId, 'glad', at);
    for (const [i, delayS] of [0.35, 1.05, 1.8].entries()) this.audio.play('pet_stroke', at, { delayS, clip: i, rate: 0.9 + 0.1 * k, gainDb: -2, priority: 1, key: `pet${i}` });
    this.audio.play('purr', at, { delayS: 0.55, rate: k, gainDb: -1, attackS: 0.2, releaseS: 0.5, priority: 1 });
  }

  /** Something picked up off the ground is heard when the server says it is yours. */
  expectItem(): void { this.itemUntil = this.now() + 2; }
  item(): void {
    if (this.now() > this.itemUntil) return;
    this.itemUntil = 0;
    this.audio.play('ui_item_get', null);
  }

  /** The evolution sequence (render `stage/evolution.ts`): it gathers, it holds its breath at the peak, and what comes out has a new voice. */
  evolution(phase: string, from: string, to: string): void {
    switch (phase) {
      case 'stage': this.audio.preload(['ui_evolve_start', 'ui_evolve_done', 'orb_pull']); this.preloadVoices([from, to]); this.creature(from, 'small', null, { priority: 2, delayS: 0.5 }); return;
      case 'charge': case 'fade': this.audio.play('ui_evolve_start', null); this.hush(true, 8); return;
      case 'peak': this.audio.play('orb_pull', null, { rate: 1.6, priority: 3 }); return;
      case 'reveal': this.hush(false); this.audio.play('ui_evolve_done', null); this.creature(to, 'call', null, { priority: 3, delayS: 0.42 }); return;
      default: if (phase === 'exit' || phase === 'done') this.hush(false);
    }
  }

  /** The colour the hatch has climbed to, as it was last heard. */
  private hatchTier: HatchTier = 'common';

  /**
   * An egg hatches on its stage (render `stage/hatch.ts`): up it goes, down it comes, its heart gets quicker with every crack,
   * and before the shell flies the world holds its breath. Every crack is higher than the last; a chime goes with it, brighter when the
   * colour climbs.
   */
  hatch(b: HatchBeat, speciesId: string, shiny: boolean): void {
    const a = this.audio;
    const last = Math.max(0, HATCH_TIERS.indexOf(this.hatchTier));
    const now = HATCH_TIERS.indexOf(b.tier);
    const climbed = now > last;
    this.hatchTier = b.tier;
    switch (b.phase) {
      case 'place':
        a.preload(HATCH_SFX); this.preloadVoices([speciesId]);
        a.play('orb_land', null, { rate: 0.8, gainDb: -6, priority: 2 });
        return;
      case 'launch':
        a.play('orb_throw', null, { rate: 0.7, bendTo: 1.5, priority: 3 });
        a.play('wind_gust', null, { rate: 1.5, gainDb: -4, attackS: 0.05, releaseS: 0.4, priority: 2 });
        return;
      case 'fall':
        a.play('orb_pull', null, { rate: 1.5, bendTo: 0.55, gainDb: -1, priority: 3 });
        a.play('wind_gust', null, { rate: 1.1, bendTo: 0.6, gainDb: -3, attackS: 0.3, releaseS: 0.3, priority: 2 });
        return;
      case 'rock':
        if (b.n === 0) {
          a.play('body_fall', null, { rate: 0.8, priority: 3 });
          a.play('impact_cosmic', null, { clip: 0, rate: 0.7, gainDb: -5, priority: 2 });
        }
        for (let i = 0; i < 2; i++) this.heartbeat(0.35 + i * (0.85 - 0.16 * b.n), b.n);
        return;
      case 'crack': {
        const up = 0.86 + 0.14 * b.n;
        a.play('impact_ice', null, { clip: b.n % 2, rate: up, priority: 3 });
        a.play('hit_crit', null, { clip: 0, rate: 0.8 * up, gainDb: -7 + 2 * b.n, priority: 3 });
        if (climbed) {
          a.play('ui_levelup', null, { rate: 0.94 + 0.1 * now, gainDb: 1, delayS: 0.08, priority: 3 });
          a.play('spawn_shimmer', null, { rate: 1 + 0.15 * now, gainDb: -2, delayS: 0.12, priority: 2 });
        } else a.play('impact_fairy', null, { clip: 0, rate: 1 + 0.12 * b.n, gainDb: -8, delayS: 0.06, priority: 2 });
        return;
      }
      case 'swell':
        this.hush(true, 6);
        a.play('orb_pull', null, { rate: 0.75, bendTo: 1.7, gainDb: 1, priority: 3 });
        a.play('lens_hum', null, { rate: 1.1, bendTo: 1.9, gainDb: -3, attackS: 0.4, releaseS: 0.1, lengthS: 1.4, priority: 3 });
        return;
      case 'burst':
        this.hush(false);
        a.play('orb_break', null, { rate: 0.85, gainDb: 2, priority: 3 });
        a.play('hit_super', null, { clip: 0, rate: 0.7, priority: 3 });
        a.play('impact_ice', null, { clip: 0, rate: 0.62, gainDb: 1, priority: 3 });
        a.play('thunder', null, { rate: 0.8, lowpassHz: 500, gainDb: -4, lengthS: 1.6, releaseS: 0.8, priority: 2 });
        return;
      case 'reveal':
        a.play('ui_evolve_done', null, { priority: 3 });
        this.creature(speciesId, 'call', null, { priority: 3, delayS: 0.42 });
        if (shiny) for (let i = 0; i < 3; i++) a.play('spawn_shimmer', null, { rate: 1.1 + 0.25 * i, gainDb: 1 - i, delayS: 0.15 + 0.28 * i, priority: 3, key: `hatch:shiny${i}` });
        return;
      case 'done':
        this.hatchTier = 'common';
        this.hush(false);
        return;
      default:
    }
  }

  /** Two soft knocks from inside, as through a door. */
  private heartbeat(delayS: number, n: number): void {
    for (const [i, off] of [0, 0.17].entries()) this.audio.play('hit_body', null, { clip: 0, rate: 0.6 + 0.05 * n - 0.06 * i, lowpassHz: 220, gainDb: 1 + n - 3 * i, delayS: delayS + off, priority: 2, key: `hatch:heart${i}` });
  }

  /** What the wild does (`scene/wild`): one of its own words for a sound, by the kind and the size of who makes it. */
  wild(what: 'warn' | 'rustle' | 'wings' | 'splash' | 'pounce' | 'run' | 'stir', speciesId: string, at: Vec3): void {
    const m = speciesDef(speciesId)?.heightM ?? 0.8;
    const rate = Math.min(1.5, Math.max(0.62, (0.9 / m) ** 0.35));
    const o: PlayOpts = { rate, priority: 1, group: 'life' };
    switch (what) {
      case 'warn': this.creature(speciesId, 'alarm', at, { priority: 1 }); return;
      case 'wings': this.audio.play(m > 1.4 ? 'wing_flap' : 'wings_burst', at, m > 1.4 ? { ...o, rate: Math.max(0.7, rate) } : o); return;
      case 'run': this.audio.play('herd_run', at, o); return;
      case 'stir': this.audio.play(this.rnd() < 0.3 ? 'chew' : 'herd_stir', at, { ...o, priority: 0, gainDb: -3 }); return;
      case 'splash': this.audio.play(m > 1.2 ? 'splash' : 'step_water', at, o); return;
      case 'pounce': this.audio.play('grass_rustle', at, { ...o, gainDb: 3 }); this.creature(speciesId, 'hurt', at, { priority: 1, gainDb: -2 }); return;
      case 'rustle': this.audio.play('grass_rustle', at, o); return;
    }
  }

  // ---- a battle ----

  /**
   * The battle opens: with music that says what kind (`ui_stinger_intro_*`; `league`: a leader's stage), a wild one with the grass or the
   * water it comes out of.
   */
  battleStart(format: string, under: 'grass' | 'water' | null, league: string | null = null): void {
    this.format = format;
    this.league = league;
    this.preloadBattle();
    // the first word of a hall's rule and the turn are waited for: they may not come in late
    if (league !== null) this.audio.preload(HALL_SFX);
    if (under !== null) this.audio.play(under === 'grass' ? 'grass_rustle' : 'splash', null, { gainDb: 5, rate: 0.9, priority: 2 });
    const intro = league ?? (format === 'raid' ? 'raid' : format === 'wild' ? null : 'trainer');
    if (intro !== null) this.audio.play(`ui_stinger_intro_${intro}`, null, { gainDb: -3 });
  }

  /** Over: a few bars of it for who won, a falling one for who lost. */
  battleEnd(foeWon: boolean | null): void {
    if (foeWon === null) return;
    const kind = this.league ?? (this.format === 'raid' ? 'raid' : this.format === 'wild' ? 'wild' : 'trainer');
    this.audio.play(foeWon ? 'ui_stinger_defeat' : `ui_stinger_victory_${kind === 'elite' ? 'gym' : kind}`, null, { gainDb: kind === 'wild' ? -5 : 0, delayS: 0.25 });
  }

  /** Who stands where (null: nobody): whose voice it is that a blow brings out. */
  battler(key: string, speciesId: string | null): void {
    if (speciesId === null) this.battlers.delete(key);
    else {
      this.battlers.set(key, speciesId);
      this.preloadVoices([speciesId]);
    }
  }

  /**
   * A sound of the battle's timeline. `voice:<mood>` is the battler's own; a hit weighs what it takes (`force`, the share of HP); the orb's
   * wobbles are waited for with held breath.
   */
  battle(id: string, at: Vec3 | null, who: string | null, force = 0.25, type: TypeName | null = null): void {
    const species = who === null ? undefined : this.battlers.get(who);
    const m = (species === undefined ? undefined : speciesDef(species)?.heightM) ?? 1;
    const big = Math.min(1, Math.max(0, Math.log2(Math.max(0.25, m) / 0.5) / 3));
    if (id.startsWith('voice:')) {
      if (species !== undefined) this.creature(species, id.slice(6) as CryMood, at);
      return;
    }
    if (id.startsWith('hit_')) {
      const k = Math.min(1, Math.max(0, force)) ** 0.6;
      this.audio.play(id, at, { gainDb: HIT.quietDb + HIT.spanDb * k, rate: 1.05 - HIT.pitch * k, priority: 3, group: 'hit' });
      this.audio.play('hit_body', at, { gainDb: HIT.bodyDb + HIT.bodySpanDb * k + 2 * big, rate: 1.2 - 0.3 * k - 0.25 * big, priority: 2, group: 'hit' });
      if (type !== null) this.audio.play(`impact_${type.toLowerCase()}`, at, { gainDb: -7 + 5 * k, rate: 1.06 - 0.14 * big, priority: 2, group: 'hit' });
      return;
    }
    switch (id) {
      case 'faint':
        this.audio.play('faint', at, { rate: 1.12 - 0.28 * big, gainDb: RING_DB - 2, priority: 2 });
        if (m >= 0.7) this.audio.play('body_fall', at, { rate: 1.2 - 0.5 * big, gainDb: -6 + 7 * big, delayS: 0.42, priority: 2, group: 'hit' });
        return;
      case 'orb_throw': this.orb(id, at); return;
      case 'orb_pull': case 'orb_land': case 'orb_shake': case 'orb_catch': case 'orb_break': this.orb(id, at); return;
      case 'hall_charge': this.audio.play(id, at, { priority: 2, gainDb: RING_DB, rate: 0.86 + 0.34 * force }); return;
      case 'hall_turn': this.audio.play(id, null, { priority: 3, rate: HALL_TURN_RATE, key: BOSS_KEY, cut: true }); return;
      default: this.audio.play(id, at, { priority: 2, gainDb: id.startsWith('ui_') ? 0 : RING_DB });
    }
  }

  /** The staged moments of a leader's fight as the stage gets them. At half their team the hall stirs: a low breath through it, after the blow that did it. Passed over: what rose lets go. */
  bossBeat(beat: string): void {
    if (beat === 'clear') this.audio.stop(BOSS_KEY);
    else if (beat === 'half') this.audio.play('hall_wind', null, { priority: 2, rate: 0.66, gainDb: -4, lowpassHz: 620, delayS: 0.3, attackS: 0.15, key: BOSS_KEY });
  }

  // ---- the orb ----

  /** The orb, thrown in a ring or in the open: each wobble a little lower and nearer than the last, and the world holds its breath from the first. */
  orb(id: string, at: Vec3 | null, pullMs = 600): void {
    switch (id) {
      case 'orb_throw': this.shakes = 0; this.audio.play(id, at, { priority: 2 }); return;
      case 'orb_pull': this.audio.play(id, at, { rate: Math.min(1.7, Math.max(0.7, 950 / pullMs)), gainDb: -7, priority: 2 }); return;
      case 'orb_land': this.audio.play(id, at, { gainDb: -3, priority: 2 }); return;
      case 'orb_shake':
        this.hush(true);
        this.audio.play(id, at, { rate: 1.02 - 0.045 * this.shakes, gainDb: 1 + 1.5 * this.shakes, priority: 3 });
        this.shakes = Math.min(3, this.shakes + 1);
        return;
      default:
        this.hush(false);
        this.audio.play(id, at, { priority: 3 });
    }
  }

  private hush(on: boolean, atMostS = 4): void {
    // whatever became of the orb, the world breathes again after a while
    this.hushUntil = on ? this.now() + atMostS : 0;
    this.audio.hush(on);
  }

  /** The dev handle and the tests: what is measured here now. */
  get debug(): { readonly spot: Spot; readonly layers: Readonly<Record<string, number>>; readonly bed: string | null; readonly night: number } {
    return { spot: this.spot, layers: this.audio.ambience.state.layers(), bed: this.audio.ambience.state.bed, night: nightOf(this.spot.hour) };
  }
}
