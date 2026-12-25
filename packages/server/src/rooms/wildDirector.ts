/**
 * Ewa Utopia's roaming creatures (SPEC §3.22, `.design/ewa-utopia.md`): the wild director of a `wild` zone. Pure: no
 * Colyseus, no Date, no Math.random; every draw comes from its own `Rng`, so a seed and a sequence of `tick`s replay.
 *
 * - **Where**: creatures spawn in a ring round each trainer (35..85 m out, never within 25 m of anyone), up to
 *   `WILD.bubble` within `WILD.bubbleR` of each and `WILD.cap` in the zone, from the slots of the region they land in
 *   (its time of day, its weather, a landmark's secret slots only near the landmark). Far from every trainer for a
 *   while, they go.
 * - **Life**, at `WILD.brainHz`: wander round home, graze, sleep through their off half of the day, herd behind a
 *   leader, hunt prey of their food chain (content `huntsByType`) while the prey runs. A trainer they notice (a sight
 *   cone, or close enough to hear; sneaking halves both, a sleeper only wakes up close) meets their temperament: the
 *   aggressive roar and charge, contact starts a battle (`engage` events); the shy run; the curious come and look; the
 *   territorial charge only near home; the docile step aside. A herd hears its own: one that takes fright raises the
 *   others within `herdHearR`, one after the other, and they run together.
 * - **Levels** scale with badges: a record keeps its tier and its roll in the band; the room resolves the level for
 *   whoever engages (`utopiaLevel`). Region giants (`overlevel`) keep a fixed one.
 *
 * Positions change in place; `tick` reports the records that moved so the room patches their state.
 */
import {
  ALPHA_CHANCE, UTOPIA_LANDMARKS, UTOPIA_SLOTS, huntsByType, interiorFootprintAt, isWalkable, isWater, nocturnal, regionAt, roamSpeeds,
  temperamentOf, utopiaLevel, utopiaRegionTier,
} from '@ewa/content';
import type { Heightfield, Temperament, UtopiaSlot, UtopiaTier, ZoneDef } from '@ewa/content';
import type { ContentIndex, Rng, WeatherKind } from '@ewa/core';
import { isLava } from './movement';
import { isDay, shinyFromDraw, shinyRollOf } from './spawnDirector';
import type { SpawnRecord, SpawnTickResult } from './spawnDirector';

export const WILD = Object.freeze({
  /** creatures kept within `bubbleR` of each trainer */
  bubble: 22,
  bubbleR: 80,
  /** never more than this in the zone */
  cap: 260,
  /** spawn ring round a trainer (m): close enough that the diorama camera shows life round the player */
  ringMin: 16,
  ringMax: 60,
  /** never spawn this close to any trainer */
  clearOfPlayers: 14,
  /** a spawn attempt this often (ms) */
  spawnEveryMs: 350,
  /** brains run this often (Hz); beyond `simR` of every trainer a creature stands still */
  brainHz: 5,
  simR: 130,
  /** out of everyone's `goneR` for `goneAfterMs`, a creature goes; any creature goes after `lifetimeMs` unless engaged */
  goneR: 150,
  goneAfterMs: 15_000,
  lifetimeMs: 9 * 60_000,
  engagedTimeoutMs: 90_000,
  /** sight (m) by temperament; hearing all round; a sleeper wakes within `wakeR` */
  sight: { aggressive: 15, territorial: 12, curious: 13, shy: 17, docile: 6 } as Readonly<Record<Temperament, number>>,
  hearR: 4,
  wakeR: 3,
  /** half-angle of the sight cone (rad) */
  cone: 1.2,
  /** contact distance that starts a battle when a charger reaches a trainer (m) */
  contactR: 1.8,
  /** a charge gives up past this distance or after this long */
  chaseGiveUpR: 30,
  chaseMaxMs: 12_000,
  /** after a charge or a flight the creature ignores that trainer for this long */
  calmMs: 9_000,
  /** a herd: chance a shy or docile spawn brings 2..4 more of its kind */
  herdChance: 0.35,
  /** one of a herd that takes fright is heard by the rest this far off (m), each this much later than the last (ms) */
  herdHearR: 22,
  herdEchoMs: 170,
  /** a hunt: how far a predator looks for prey, and the chance a caught prey is taken (else it escapes) */
  huntR: 18,
  takeChance: 0.3,
  /** region giants: chance an alpha of a high or top region is a giant (fixed level, overlevel tier) */
  giantChance: 0.5,
  /** a struck creature heals this share of its hp per second while nobody fights it */
  healPerS: 1 / 60,
  /** a struck creature that does not run stands and fights this long (ms) */
  fightMs: 10_000,
} as const);

export type WildMode = 'wander' | 'graze' | 'sleep' | 'alert' | 'chase' | 'flee' | 'curious' | 'hunt' | 'fight';

/** What the room needs to know of a trainer this tick. */
export interface WildViewer {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly sneaking: boolean;
  /** in a battle, a trade or a crossing: never charged, never spawned round */
  readonly busy: boolean;
  /** has mapped every landmark (`UTOPIA_CARTOGRAPHER_FLAG`): the Starlit Grove's rarest spawn round them; absent = false */
  readonly groveOpen?: boolean;
}

export interface WildRecord extends SpawnRecord {
  x: number;
  z: number;
  readonly region: string;
  readonly tier: UtopiaTier;
  /** where in its tier's band it rolled (0..1); the level for a trainer is `utopiaLevel(tier, levelRoll, ...)` */
  readonly levelRoll: number;
  readonly temperament: Temperament;
  readonly nocturnal: boolean;
  readonly walk: number;
  readonly run: number;
  /** a herd's id ('' alone) and whether this one leads it */
  readonly herd: string;
  readonly leader: boolean;
  readonly homeX: number;
  readonly homeZ: number;
  heading: number;
  mode: WildMode;
  modeUntil: number;
  /** the trainer (charge, flight, look) or the prey (hunt) the mode is about; '' none */
  focus: string;
  targetX: number;
  targetZ: number;
  /** trainer id → until when it is ignored */
  readonly calm: Map<string, number>;
  /** last time a trainer was within `goneR` */
  seenAt: number;
  /** its hp now, a share of its max (1 full): a lead's strikes lower it, it heals back alone (SPEC §30.3.10) */
  hpFrac: number;
}

export interface WildTickResult extends SpawnTickResult {
  /** records whose position, heading or mode changed (the room patches their state) */
  readonly moved: readonly WildRecord[];
  /** chargers that reached a trainer: the room starts the battle (the record is already engaged by them) */
  readonly engage: readonly { readonly spawnId: string; readonly playerId: string }[];
  /** prey taken by a predator (also in `despawned`) */
  readonly taken: readonly string[];
}

const TAU = Math.PI * 2;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export class WildDirector {
  private readonly records = new Map<string, WildRecord>();
  private counter = 0;
  private nextSpawnAt = Number.NEGATIVE_INFINITY;
  private lastBrainAt = Number.NEGATIVE_INFINITY;
  private readonly pendingDespawn: string[] = [];
  private readonly slotsByRegion = new Map<string, UtopiaSlot[]>();

  constructor(
    private readonly zone: ZoneDef,
    private readonly rng: Rng,
    private readonly h: Heightfield,
    private readonly content: ContentIndex,
    /** the region's weather now (null: none) */
    private readonly weatherOf: (region: string) => WeatherKind | null = () => null,
    slots: readonly UtopiaSlot[] = UTOPIA_SLOTS,
  ) {
    for (const s of slots) {
      let l = this.slotsByRegion.get(s.region);
      if (l === undefined) { l = []; this.slotsByRegion.set(s.region, l); }
      l.push(s);
    }
  }

  get all(): readonly WildRecord[] { return [...this.records.values()]; }

  get(id: string): WildRecord | null { return this.records.get(id) ?? null; }

  tick(now: number, timeOfDay: number, viewers: readonly WildViewer[]): WildTickResult {
    const despawned: string[] = this.pendingDespawn.splice(0, this.pendingDespawn.length);
    const freed: string[] = [];
    const taken: string[] = [];
    // 1. leave: lifetime, far from everyone, stalled engagements freed
    for (const r of [...this.records.values()]) {
      if (r.engagedBy !== null) {
        if (r.engagedAt !== null && now >= r.engagedAt + WILD.engagedTimeoutMs) { r.engagedBy = null; r.engagedAt = null; freed.push(r.id); }
        continue;
      }
      if (viewers.some((v) => Math.hypot(v.x - r.x, v.z - r.z) <= WILD.goneR)) r.seenAt = now;
      if (now >= r.despawnAt || now - r.seenAt >= WILD.goneAfterMs) { this.records.delete(r.id); despawned.push(r.id); }
    }
    // 2. spawn round the trainer who has the fewest creatures near
    const spawned: WildRecord[] = [];
    if (now >= this.nextSpawnAt && this.records.size < WILD.cap) {
      this.nextSpawnAt = now + WILD.spawnEveryMs;
      let best: WildViewer | null = null; let bestN = Infinity;
      for (const v of viewers) {
        if (v.busy) continue;
        let n = 0;
        for (const r of this.records.values()) if (Math.hypot(r.x - v.x, r.z - v.z) <= WILD.bubbleR) n++;
        if (n < WILD.bubble && n < bestN) { best = v; bestN = n; }
      }
      if (best !== null) for (const r of this.spawnNear(best, now, timeOfDay, viewers)) spawned.push(r);
    }
    // 3. brains
    const moved = new Set<WildRecord>();
    const engage: { spawnId: string; playerId: string }[] = [];
    const period = 1000 / WILD.brainHz;
    if (now - this.lastBrainAt >= period) {
      const dt = Math.min(0.5, (this.lastBrainAt === Number.NEGATIVE_INFINITY ? period : now - this.lastBrainAt) / 1000);
      this.lastBrainAt = now;
      const day = isDay(timeOfDay);
      for (const r of this.records.values()) {
        if (r.engagedBy !== null) continue;
        // a struck creature heals back while nobody fights it
        if (r.hpFrac < 1 && r.mode !== 'fight') r.hpFrac = Math.min(1, r.hpFrac + dt * WILD.healPerS);
        let near: WildViewer | null = null; let d = Infinity;
        for (const v of viewers) { const dv = Math.hypot(v.x - r.x, v.z - r.z); if (dv < d) { d = dv; near = v; } }
        if (near === null || d > WILD.simR) continue;
        const out = this.think(r, near, d, now, dt, day, viewers);
        if (out.moved) moved.add(r);
        if (out.engage !== null) engage.push({ spawnId: r.id, playerId: out.engage });
        if (out.take !== null) {
          const prey = this.records.get(out.take);
          if (prey !== undefined && prey.engagedBy === null) { this.records.delete(prey.id); despawned.push(prey.id); taken.push(prey.id); moved.delete(prey); }
        }
      }
    }
    return { spawned, despawned, freed, moved: [...moved], engage, taken };
  }

  /** Claims a creature for a battle (touch or charge): as `SpawnDirector.engage`, within `range` of `from`. */
  engage(spawnId: string, playerId: string, now: number, from?: { readonly x: number; readonly z: number }, range = 3.2): 'ok' | 'notFound' | 'engaged' | 'tooFar' {
    const r = this.records.get(spawnId);
    if (r === undefined) return 'notFound';
    if (from !== undefined && Math.hypot(from.x - r.x, from.z - r.z) > range) return 'tooFar';
    if (r.engagedBy !== null) return 'engaged';
    r.engagedBy = playerId;
    r.engagedAt = now;
    r.mode = 'alert';
    r.despawnAt = Math.max(r.despawnAt, now + WILD.engagedTimeoutMs);
    return 'ok';
  }

  /** Its battle goes on: the time after which a stalled engagement is freed starts over. */
  keep(spawnId: string, now: number): void {
    const r = this.records.get(spawnId);
    if (r !== undefined && r.engagedBy !== null) r.engagedAt = now;
  }

  release(spawnId: string, outcome: 'caught' | 'ko' | 'fled' | 'timeout' | 'playerLeft', now: number): void {
    const r = this.records.get(spawnId);
    if (r === undefined) return;
    if (outcome === 'playerLeft' || outcome === 'fled') {
      // the trainer ran (or left): it lives on, and keeps away from them for a while
      if (r.engagedBy !== null) r.calm.set(r.engagedBy, now + WILD.calmMs * 2);
      r.engagedBy = null;
      r.engagedAt = null;
      r.mode = 'wander';
      r.modeUntil = now;
      return;
    }
    this.records.delete(spawnId);
    this.pendingDespawn.push(spawnId);
  }

  /**
   * An orb missed it (SPEC §30.3.10): free again, it turns on the thrower by temperament: the aggressive and the
   * territorial charge, the curious come and look, the rest run.
   */
  startle(spawnId: string, playerId: string, now: number): void {
    const r = this.records.get(spawnId);
    if (r === undefined) return;
    r.engagedBy = null;
    r.engagedAt = null;
    r.calm.delete(playerId);
    r.focus = playerId;
    if (r.temperament === 'aggressive' || r.temperament === 'territorial') { r.mode = 'alert'; r.modeUntil = now + 500; }
    else if (r.temperament === 'curious') { r.mode = 'alert'; r.modeUntil = now + 400; }
    else { r.mode = 'flee'; r.modeUntil = now + 6000; }
  }

  /**
   * A trainer's lead struck it (SPEC §30.3.10): its hp is now `hpFrac`; the shy run from the trainer, the rest stand and
   * fight the lead, facing them, for `WILD.fightMs`.
   */
  strike(spawnId: string, playerId: string, hpFrac: number, now: number): void {
    const r = this.records.get(spawnId);
    if (r === undefined) return;
    r.hpFrac = Math.min(1, Math.max(0, hpFrac));
    r.calm.delete(playerId);
    r.focus = playerId;
    if (r.temperament === 'shy') { r.mode = 'flee'; r.modeUntil = now + 6000; }
    else { r.mode = 'fight'; r.modeUntil = now + WILD.fightMs; }
  }

  /** A trainer's level for a creature: the tier band of their badges (overlevel: fixed). */
  levelFor(r: WildRecord, badges: number, champion: boolean): number {
    return utopiaLevel(r.tier, r.levelRoll, badges, champion);
  }

  dispose(): void {
    this.records.clear();
    this.pendingDespawn.length = 0;
  }

  // ── spawning ──────────────────────────────────────────────────────────────

  private standable(medium: 'land' | 'water', x: number, z: number): boolean {
    const h = this.h;
    if (medium === 'water') return isWater(h, x, z) && !isLava(h, x, z);
    return isWalkable(h, x, z) && interiorFootprintAt(this.zone.id, x, z) === null;
  }

  private spawnNear(v: WildViewer, now: number, timeOfDay: number, viewers: readonly WildViewer[]): WildRecord[] {
    const rng = this.rng;
    // a point on the ring (a few tries), then what lives there
    for (let attempt = 0; attempt < 6; attempt++) {
      const a = rng.next() * TAU;
      const dist = WILD.ringMin + rng.next() * (WILD.ringMax - WILD.ringMin);
      const x = v.x + Math.cos(a) * dist; const z = v.z + Math.sin(a) * dist;
      if (viewers.some((o) => Math.hypot(o.x - x, o.z - z) < WILD.clearOfPlayers)) continue;
      const region = regionAt(this.zone.id, x, z);
      if (region === null) continue;
      // the Starlit Grove sleeps until the trainer has mapped the reserve (SPEC §30.3.11)
      if (region.id === 'grove' && v.groveOpen !== true) continue;
      const slot = this.pickSlot(region.id, timeOfDay, x, z);
      if (slot === null) continue;
      const medium = slot.medium ?? 'land';
      if (!this.standable(medium, x, z)) continue;
      let crowded = false;
      for (const r of this.records.values()) if (Math.hypot(r.x - x, r.z - z) < 5) { crowded = true; break; }
      if (crowded) continue;
      const lead = this.make(slot, region.id, x, z, now, '', true);
      const out = [lead];
      if ((lead.temperament === 'shy' || lead.temperament === 'docile') && !lead.isAlpha && rng.next() < WILD.herdChance) {
        const herd = lead.id;
        (lead as { herd: string }).herd = herd;
        const n = 2 + rng.int(3);
        for (let k = 0; k < n; k++) {
          const fx = x + (rng.next() - 0.5) * 10; const fz = z + (rng.next() - 0.5) * 10;
          if (!this.standable(medium, fx, fz)) continue;
          out.push(this.make(slot, region.id, fx, fz, now, herd, false));
        }
      }
      for (const r of out) this.records.set(r.id, r);
      return out;
    }
    return [];
  }

  private pickSlot(region: string, timeOfDay: number, x: number, z: number): UtopiaSlot | null {
    const all = this.slotsByRegion.get(region) ?? [];
    const day = isDay(timeOfDay);
    const weather = this.weatherOf(region);
    const ok = all.filter((s) => {
      if (s.timeOfDay !== 'any' && (s.timeOfDay === 'day') !== day) return false;
      if (s.weather !== undefined && s.weather !== weather) return false;
      if (s.landmark !== undefined) {
        const lm = UTOPIA_LANDMARKS.find((l) => l.id === s.landmark);
        if (lm === undefined || Math.hypot(lm.x - x, lm.z - z) > lm.r) return false;
      }
      return true;
    });
    if (ok.length === 0) return null;
    // a landmark's own slots crowd out the rest near it (its secret is what lives there)
    const secret = ok.filter((s) => s.landmark !== undefined);
    const pool = secret.length > 0 && this.rng.next() < 0.5 ? secret : ok;
    let total = 0;
    for (const s of pool) total += s.weight;
    let at = this.rng.next() * total;
    for (const s of pool) { at -= s.weight; if (at < 0) return s; }
    return pool[pool.length - 1]!;
  }

  private make(slot: UtopiaSlot, region: string, x: number, z: number, now: number, herd: string, leader: boolean): WildRecord {
    const rng = this.rng;
    const sp = this.content.species(slot.species);
    const alphaDraw = rng.next();
    const isAlpha = alphaDraw < ALPHA_CHANCE;
    const regionTier = utopiaRegionTier(region);
    const giant = isAlpha && (regionTier === 'high' || regionTier === 'top') && rng.next() < WILD.giantChance;
    const tier: UtopiaTier = giant ? 'overlevel' : regionTier;
    const levelRoll = rng.next();
    const ability = sp.abilities[rng.int(sp.abilities.length)]!;
    const speeds = roamSpeeds(sp.heightM * (isAlpha ? 1.3 : 1));
    this.counter += 1;
    const id = `${this.zone.id}:w${this.counter}`;
    const heading = rng.next() * TAU;
    return {
      id, speciesId: slot.species, level: utopiaLevel(tier, levelRoll, 8, false), isAlpha, isShiny: shinyFromDraw(alphaDraw), shinyRoll: shinyRollOf(alphaDraw),
      ability, medium: slot.medium ?? 'land', x, z, bornAt: now, engagedBy: null, engagedAt: null, despawnAt: now + WILD.lifetimeMs,
      region, tier, levelRoll, temperament: giant ? 'territorial' : temperamentOf(sp), nocturnal: nocturnal(sp.types, slot.timeOfDay),
      walk: speeds.walk, run: speeds.run, herd, leader, homeX: x, homeZ: z, heading, mode: 'wander', modeUntil: now + 1500 + rng.int(3000),
      focus: '', targetX: x, targetZ: z, calm: new Map(), seenAt: now, hpFrac: 1,
    };
  }

  // ── brains ────────────────────────────────────────────────────────────────

  private think(r: WildRecord, v: WildViewer, d: number, now: number, dt: number, day: boolean, viewers: readonly WildViewer[]): { moved: boolean; engage: string | null; take: string | null } {
    const rng = this.rng;
    const was = { x: r.x, z: r.z, heading: r.heading, mode: r.mode };
    let engage: string | null = null;
    let take: string | null = null;
    // asleep in its off half of the day (a herd follower sleeps with its leader)
    const offHours = r.nocturnal ? day : !day;
    if (r.mode === 'sleep') {
      const close = d < (v.sneaking ? 1.2 : WILD.wakeR) && !v.busy;
      if (!offHours || close) { r.mode = 'alert'; r.focus = close ? v.id : ''; r.modeUntil = now + 600; }
    } else if (offHours && (r.mode === 'wander' || r.mode === 'graze') && rng.next() < 0.02) {
      r.mode = 'sleep';
    }
    if (r.mode !== 'sleep') {
      // noticing the nearest trainer
      const calmUntil = r.calm.get(v.id) ?? 0;
      const notices = !v.busy && now >= calmUntil && this.notices(r, v, d);
      const busyMode = r.mode === 'chase' || r.mode === 'flee' || r.mode === 'alert' || r.mode === 'curious' || r.mode === 'fight';
      if (notices && !busyMode) this.react(r, v, d, now);
      switch (r.mode) {
        case 'alert': {
          const f = viewers.find((o) => o.id === r.focus);
          if (f !== undefined) r.heading = Math.atan2(f.z - r.z, f.x - r.x);
          if (now >= r.modeUntil) {
            if (r.focus === '') { r.mode = 'wander'; r.modeUntil = now + 2000; break; }
            if (r.temperament === 'aggressive' || r.temperament === 'territorial') { r.mode = 'chase'; r.modeUntil = now + WILD.chaseMaxMs; }
            else if (r.temperament === 'curious') { r.mode = 'curious'; r.modeUntil = now + 10_000; }
            else { r.mode = 'flee'; r.modeUntil = now + 5000; }
          }
          break;
        }
        case 'chase': {
          const f = viewers.find((o) => o.id === r.focus);
          const fd = f === undefined ? Infinity : Math.hypot(f.x - r.x, f.z - r.z);
          const tooFarHome = r.temperament === 'territorial' && Math.hypot(r.x - r.homeX, r.z - r.homeZ) > 22;
          if (f === undefined || f.busy || fd > WILD.chaseGiveUpR || now >= r.modeUntil || tooFarHome) {
            if (f !== undefined) r.calm.set(f.id, now + WILD.calmMs);
            r.mode = 'wander'; r.modeUntil = now + 3000; r.targetX = r.homeX; r.targetZ = r.homeZ;
            break;
          }
          if (fd <= WILD.contactR) { engage = f.id; r.engagedBy = f.id; r.engagedAt = now; r.despawnAt = Math.max(r.despawnAt, now + WILD.engagedTimeoutMs); break; }
          this.step(r, f.x, f.z, r.run, dt);
          break;
        }
        case 'flee': {
          const f = viewers.find((o) => o.id === r.focus) ?? this.records.get(r.focus) ?? null;
          if (f === null || now >= r.modeUntil) { if (f !== null && 'sneaking' in f) r.calm.set(f.id, now + WILD.calmMs); r.mode = 'wander'; r.modeUntil = now + 2000; break; }
          const a = Math.atan2(r.z - f.z, r.x - f.x);
          this.step(r, r.x + Math.cos(a) * 10, r.z + Math.sin(a) * 10, r.run, dt);
          break;
        }
        case 'curious': {
          const f = viewers.find((o) => o.id === r.focus);
          if (f === undefined || now >= r.modeUntil || f.busy) { if (f !== undefined) r.calm.set(f.id, now + WILD.calmMs); r.mode = 'wander'; r.modeUntil = now + 2000; break; }
          const fd = Math.hypot(f.x - r.x, f.z - r.z);
          if (fd > 4.5) this.step(r, f.x, f.z, r.walk, dt);
          else if (fd < 2.2) { const a = Math.atan2(r.z - f.z, r.x - f.x); this.step(r, r.x + Math.cos(a) * 3, r.z + Math.sin(a) * 3, r.walk, dt); }
          r.heading = Math.atan2(f.z - r.z, f.x - r.x);
          break;
        }
        case 'fight': {
          // struck by a trainer's lead: it stands its ground facing them until they stop (SPEC §30.3.10)
          const f = viewers.find((o) => o.id === r.focus);
          if (f === undefined || now >= r.modeUntil) { r.mode = 'wander'; r.modeUntil = now + 2000; break; }
          r.heading = Math.atan2(f.z - r.z, f.x - r.x);
          break;
        }
        case 'hunt': {
          const prey = this.records.get(r.focus);
          if (prey === undefined || prey.engagedBy !== null || now >= r.modeUntil) { r.mode = 'graze'; r.modeUntil = now + 4000; break; }
          const pd = Math.hypot(prey.x - r.x, prey.z - r.z);
          if (pd <= 1.4) {
            if (rng.next() < WILD.takeChance) take = prey.id;
            r.mode = 'graze'; r.modeUntil = now + 6000;
            break;
          }
          this.step(r, prey.x, prey.z, r.run * 0.92, dt);
          if (prey.mode !== 'flee' && prey.mode !== 'sleep') { prey.mode = 'flee'; prey.focus = r.id; prey.modeUntil = now + 5000; }
          break;
        }
        case 'graze': {
          if (now >= r.modeUntil) { r.mode = 'wander'; r.modeUntil = now + 2000 + rng.int(4000); this.pickWander(r); }
          break;
        }
        default: {   // wander
          if (r.herd !== '' && !r.leader) {
            const lead = this.records.get(r.herd);
            if (lead !== undefined) {
              if (lead.mode === 'flee') { r.mode = 'flee'; r.focus = lead.focus; r.modeUntil = lead.modeUntil; break; }
              const ld = Math.hypot(lead.x - r.x, lead.z - r.z);
              if (ld > 5) this.step(r, lead.x, lead.z, ld > 12 ? r.run * 0.8 : r.walk, dt);
              break;
            }
          }
          if (now >= r.modeUntil) {
            // a predator looks for prey; otherwise graze a while
            const prey = this.findPrey(r);
            if (prey !== null) { r.mode = 'hunt'; r.focus = prey.id; r.modeUntil = now + 10_000; break; }
            r.mode = 'graze'; r.modeUntil = now + 2000 + rng.int(5000);
            break;
          }
          if (Math.hypot(r.targetX - r.x, r.targetZ - r.z) < 1) this.pickWander(r);
          this.step(r, r.targetX, r.targetZ, r.walk, dt);
        }
      }
    }
    const moved = Math.abs(r.x - was.x) > 0.01 || Math.abs(r.z - was.z) > 0.01 || Math.abs(wrap(r.heading - was.heading)) > 0.05 || r.mode !== was.mode;
    return { moved, engage, take };
  }

  private notices(r: WildRecord, v: WildViewer, d: number): boolean {
    const k = v.sneaking ? 0.5 : 1;
    if (d <= WILD.hearR * k) return true;
    if (d > WILD.sight[r.temperament] * k) return false;
    const a = Math.atan2(v.z - r.z, v.x - r.x);
    return Math.abs(wrap(a - r.heading)) <= WILD.cone;
  }

  private react(r: WildRecord, v: WildViewer, d: number, now: number): void {
    if (r.temperament === 'docile' && d > 3) return;
    if (r.temperament === 'territorial' && Math.hypot(r.x - r.homeX, r.z - r.homeZ) > 14) return;
    r.mode = 'alert';
    r.focus = v.id;
    r.modeUntil = now + (r.temperament === 'aggressive' ? 900 : 500);
    r.heading = Math.atan2(v.z - r.z, v.x - r.x);
    if (r.herd !== '' && (r.temperament === 'shy' || r.temperament === 'docile')) this.warn(r, v, now);
  }

  /** One of a herd saw `v`: the others look up one after the other, and what it does they do. */
  private warn(r: WildRecord, v: WildViewer, now: number): void {
    let k = 0;
    for (const o of this.records.values()) {
      if (o === r || o.herd !== r.herd || o.engagedBy !== null || (o.mode !== 'wander' && o.mode !== 'graze') || now < (o.calm.get(v.id) ?? 0) || Math.hypot(o.x - r.x, o.z - r.z) > WILD.herdHearR) continue;
      o.mode = 'alert';
      o.focus = v.id;
      o.modeUntil = r.modeUntil + ++k * WILD.herdEchoMs;
      o.heading = Math.atan2(v.z - o.z, v.x - o.x);
    }
  }

  private findPrey(r: WildRecord): WildRecord | null {
    if (r.temperament !== 'aggressive' && r.temperament !== 'territorial') return null;
    const me = this.content.species(r.speciesId);
    let best: WildRecord | null = null; let bd: number = WILD.huntR;
    for (const o of this.records.values()) {
      if (o === r || o.engagedBy !== null || o.isAlpha) continue;
      const od = Math.hypot(o.x - r.x, o.z - r.z);
      if (od >= bd) continue;
      if (!huntsByType(me, this.content.species(o.speciesId))) continue;
      best = o; bd = od;
    }
    return best;
  }

  private pickWander(r: WildRecord): void {
    const a = this.rng.next() * TAU;
    const dist = 4 + this.rng.next() * 18;
    r.targetX = r.homeX + Math.cos(a) * dist;
    r.targetZ = r.homeZ + Math.sin(a) * dist;
  }

  /** One step toward (tx, tz) at `speed`, sliding round what it cannot stand on (± 45°, ± 90°); else a new target. */
  private step(r: WildRecord, tx: number, tz: number, speed: number, dt: number): void {
    const dx = tx - r.x; const dz = tz - r.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return;
    const len = Math.min(dist, speed * dt);
    const base = Math.atan2(dz, dx);
    for (const off of [0, 0.785, -0.785, 1.571, -1.571]) {
      const a = base + off;
      const nx = r.x + Math.cos(a) * len; const nz = r.z + Math.sin(a) * len;
      if (!this.standable(r.medium, nx, nz)) continue;
      r.x = nx; r.z = nz; r.heading = a;
      return;
    }
    if (r.mode === 'wander') this.pickWander(r);
  }
}
