/**
 * The Dreamrift's server-side rules and its one door into content (`.design/dreamrift.md` §3–§4): the day's floors as
 * the run model needs them (content `dreamriftDay`), each floor's ground (`zone` / `getHeightfield` / `zonePlan` resolve
 * dream ids), the rewards a run pays, the rumour of the day and the journal's line.
 */
import { DREAMRIFT, DREAM_BOSS_POINT, DREAM_CACHES, dreamriftDay, dreamriftDayKey, getHeightfield, zone as zoneById, zonePlan } from '@ewa/content';
import type { DreamriftDay, EncounterTable, Heightfield, PlanEllipse, TrainerDef, ZoneDef, ZoneId } from '@ewa/content';
import { TRAINER_EXP } from '@ewa/core';
import { formatDreamTime } from '@ewa/protocol';
import type { DreamCacheKind, DreamFloorPlan } from '../rooms/dreamriftRun';

/** Money for each depth reached, paid once per player per day per depth (4 = a clear), to a trainer with all eight badges. */
export const DREAM_DEPTH_MONEY: Readonly<Record<number, number>> = { 1: 600, 2: 1_200, 3: 2_000, 4: 4_000 };
/** A clear's items (with its money), once per player per day. */
export const DREAM_CLEAR_ITEMS: Readonly<Record<string, number>> = { rarecandy: 1 };
/**
 * The share of it a trainer with this many badges is paid: (badges + 2) tenths, all of it with the eighth. A clear is worth two to three gym
 * leaders of the moment. Until 2026-12-24 it paid everybody the whole sum and a Big Nugget (20,000): one cleared dream was more than every
 * battle up to the fourth badge.
 */
export function dreamPayShare(badges: number): number {
  return Math.min(10, Math.max(0, badges) + 2) / 10;
}
/** A clear's trainer exp (an Elite win's), once per player per day. */
export const DREAM_CLEAR_EXP = TRAINER_EXP.eliteWin;
/** Achievement flags (content achievements `ach_lucid`, `ach_deep_sleeper`). */
export const DREAM_LUCID_FLAG = 'dreamrift:lucid';
export const DREAM_DEEP_SLEEPER_FLAG = 'dreamrift:deep_sleeper';
/** `ach_deep_sleeper`: clears on this many different days. */
export const DREAM_DEEP_SLEEPER_DAYS = 7;
/** The raid boss's hp: its own × (1 + 1.25 × the members still standing when it opens) (content `DREAMRIFT`). */
export function dreamBossHpMultiplier(fighters: number): number {
  return DREAMRIFT.bossHpBase + DREAMRIFT.bossHpPerFighter * Math.max(1, fighters);
}

/** What a run of `depth` pays a member who was not yet paid for `fresh` depths today. */
export function dreamRewardFor(fresh: readonly number[], badges: number): { readonly money: number; readonly items: Readonly<Record<string, number>>; readonly trainerExp: number } {
  let money = 0;
  for (const d of fresh) money += Math.round((DREAM_DEPTH_MONEY[d] ?? 0) * dreamPayShare(badges));
  const clear = fresh.includes(4);
  return { money, items: clear ? { ...DREAM_CLEAR_ITEMS } : {}, trainerExp: clear ? DREAM_CLEAR_EXP : 0 };
}

/** The depths a run of `depth` stands for (1..depth). */
export function depthsOf(depth: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= Math.min(4, depth); d++) out.push(d);
  return out;
}

/** Today's dream day key (00:00 UTC to 00:00 UTC). */
export function dreamDayKey(now: number): string {
  return dreamriftDayKey(now);
}

/** Room create options that shrink a run, honoured only under NODE_ENV=test. */
export interface DreamTestOptions {
  /** keep only the first n echoes of each stratum */
  readonly echoesPerFloor?: number;
  /** every echo creature at this level (a weak echo) */
  readonly echoLevel?: number;
  readonly bossSpecies?: string;
  readonly bossLevel?: number;
  readonly bossHpMultiplier?: number;
  /** grass encounter chance per metre walked (1 = the first step in grass after the grace) */
  readonly encounterRate?: number;
  readonly descendMs?: number;
  readonly maxRunMs?: number;
  /** how long a finished room stays */
  readonly lingerMs?: number;
  /** the room's rng seed (battles, the raid, the grass) instead of `dreamrift:<runId>` */
  readonly seed?: string;
}

/** `DREAMRIFT_DEV=short`: a run a tester walks through in a few minutes. */
export const DREAM_DEV_SHORT: DreamTestOptions = Object.freeze({ echoesPerFloor: 1, echoLevel: 5, bossLevel: 20, bossHpMultiplier: 2, descendMs: 1_000 });

const DEV_NUMBERS = ['echoesPerFloor', 'echoLevel', 'bossLevel', 'bossHpMultiplier', 'descendMs', 'encounterRate', 'maxRunMs', 'lingerMs'] as const;

/**
 * Env `DREAMRIFT_DEV` (dev only): `short` and / or `key=value` pairs, comma-separated, into `DreamTestOptions`. Unknown
 * keys and values that are not finite non-negative numbers (or, for bossSpecies, a species id) throw: a typo must not
 * silently leave a QA server unshrunk.
 */
export function parseDreamDev(raw: string, species: (id: string) => unknown): DreamTestOptions {
  let out: Record<string, number | string> = {};
  for (const part of raw.split(',').map((p) => p.trim()).filter((p) => p.length > 0)) {
    if (part === 'short') {
      out = { ...out, ...DREAM_DEV_SHORT };
      continue;
    }
    const [key, value] = part.split('=').map((x) => x.trim());
    if (key === 'bossSpecies' && value !== undefined && value.length > 0) {
      species(value);
      out[key] = value;
      continue;
    }
    const n = Number(value);
    if (!(DEV_NUMBERS as readonly string[]).includes(key ?? '') || value === undefined || !Number.isFinite(n) || n < 0) throw new Error(`DREAMRIFT_DEV: bad '${part}'`);
    out[key!] = n;
  }
  return out as DreamTestOptions;
}

/** One floor's ground and battles, as the room needs them. */
export interface DreamFloorGround {
  readonly plan: DreamFloorPlan;
  readonly zone: ZoneDef;
  readonly heightfield: Heightfield;
  readonly grass: readonly PlanEllipse[];
  readonly table: EncounterTable | null;
  /** the floor's echoes, placed (`zone.trainers`) */
  readonly echoes: readonly TrainerDef[];
  /** the Waking Stair (`<zoneId>.stair`), null in the Deep */
  readonly stair: { readonly id: string; readonly x: number; readonly z: number } | null;
  /** the Deep's raid point */
  readonly bossPoint: { readonly x: number; readonly z: number };
}

const CACHE_KIND: Readonly<Record<string, DreamCacheKind>> = { dream_cache_spring: 'spring', dream_cache_ether: 'ether', dream_cache_ember: 'ember' };

function cacheKind(item: string): DreamCacheKind {
  const k = CACHE_KIND[item];
  if (k !== undefined) return k;
  const def = DREAM_CACHES.find((c) => c.id === item);
  if (def?.effect.kind === 'restore') return 'ether';
  if (def?.effect.kind === 'revive') return 'ember';
  return 'spring';
}

/** The day (content, memoised there) and each floor's ground. */
export function dreamGround(dayKey: string, test: DreamTestOptions = {}): { readonly day: DreamriftDay; readonly floors: readonly DreamFloorGround[] } {
  const day = dreamriftDay(dayKey);
  const floors = day.floors.map((f): DreamFloorGround => {
    const zone = zoneById(f.zoneId as ZoneId);
    const keep = test.echoesPerFloor ?? f.echoes.length;
    const echoIds = f.echoes.slice(0, keep).map((e) => e.id);
    const echoLevel = test.echoLevel;
    const echoes = zone.trainers
      .filter((t) => echoIds.includes(t.id))
      .map((t) => (echoLevel === undefined ? t : { ...t, team: t.team.map((m) => ({ ...m, level: echoLevel })) }));
    const caches = zone.items.filter((i) => i.id.startsWith(`${f.zoneId}.cache`)).map((i) => ({ id: i.id, kind: cacheKind(i.item) }));
    const stairDef = zone.warps.find((w) => w.id === `${f.zoneId}.stair`);
    return {
      plan: { index: f.index, zoneId: f.zoneId, deep: f.deep, echoes: echoIds, caches, relics: f.deep ? [] : [...f.relics] },
      zone,
      heightfield: getHeightfield(f.zoneId as ZoneId),
      grass: f.deep ? [] : zonePlan(f.zoneId as ZoneId).grassPatches,
      table: f.encounterTable,
      echoes,
      stair: stairDef === undefined ? null : { id: stairDef.id, x: stairDef.x, z: stairDef.z },
      bossPoint: { x: DREAM_BOSS_POINT.x, z: DREAM_BOSS_POINT.z },
    };
  });
  return { day, floors };
}

/** The run's timers (content `DREAMRIFT`, a test may shorten them). */
export function dreamTimers(test: DreamTestOptions = {}): { readonly descendMs: number; readonly maxRunMs: number } {
  return { descendMs: test.descendMs ?? DREAMRIFT.descendMs, maxRunMs: test.maxRunMs ?? DREAMRIFT.maxRunMs };
}

/** The journal's line for a run (audit `dreamrift.end`). */
export function dreamJournalText(depth: number, cleared: boolean, timeMs: number): string {
  if (cleared) return `I cleared the Dreamrift in ${formatDreamTime(timeMs)}.`;
  if (depth <= 0) return 'I walked into the Dreamrift, and woke on the first stratum.';
  if (depth >= 3) return 'I went all the way down to the Deep of the Dreamrift.';
  return `I went ${depth === 1 ? 'one stratum' : `${depth} strata`} down into the Dreamrift.`;
}
