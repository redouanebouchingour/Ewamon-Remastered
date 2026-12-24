/**
 * The guide while the game runs: four times a second it asks what now (`objective.ts`), what to walk to next and how far
 * that is on foot (`route.ts`), and writes the store only when something a player can read changed. The path field is
 * built once per target, off the tick that found it.
 */
import { create } from 'zustand';
import { gatesClosedFor, interiorAt } from '@ewa/content';
import type { BadgeId, ZoneId } from '@ewa/content';
import { getWorldSession } from '../net/WorldSession';
import { storyFlagSet } from '../scene/dialogue';
import { lossesOf } from '../state/losses';
import { useQuestTracking } from '../state/questTracking';
import { useSessionStore } from '../state/session';
import { tutorialStepOf, useTutorialStore } from '../state/tutorial';
import { objectiveFor } from './objective';
import type { Objective } from './objective';
import { LOOK_AHEAD_M, PathField, legTo } from './route';
import type { Leg } from './route';

export const GUIDE_TICK_MS = 250;
/** This close to the goal itself the guide steps back: the player is there. */
export const ARRIVED_M = 4;
/** The dots of the way on the minimap: one every so many metres. */
const DOT_M = 5;
const MAX_DOTS = 80;

export interface GuideState {
  readonly objective: Objective | null;
  readonly leg: Leg | null;
  /** metres on foot to the end of this leg, rounded; null = not known yet */
  readonly metres: number | null;
  readonly arrived: boolean;
  /** no way leads there now: a gate in this hall is still closed */
  readonly shut: boolean;
}

const NONE: GuideState = { objective: null, leg: null, metres: null, arrived: false, shut: false };
export const useGuideStore = create<GuideState>()(() => NONE);

/** What moves with the player, read every frame by the arrow and four times a second by the minimap: never in the store. */
export const guideLive: { aim: { x: number; z: number } | null; way: readonly (readonly [number, number])[] } = { aim: null, way: [] };

/** World3D's side of the guide: where a ground point is on the page, and which way it lies from the player on the screen. */
export interface GuideEye {
  /** clockwise from straight ahead, radians, seen through the camera; and the point's place on the page when it is on screen */
  guideEye(x: number, z: number): { readonly turn: number; readonly page: { readonly x: number; readonly y: number } | null } | null;
}

let field: PathField | null = null;
let fieldKey = '';
let building: ReturnType<typeof setTimeout> | null = null;
let shut = false;

function wantField(key: string, zoneId: ZoneId, leg: Leg, x: number, z: number): void {
  if (key === fieldKey) return;
  fieldKey = key;
  field = null;
  if (building !== null) clearTimeout(building);
  building = setTimeout(() => {
    building = null;
    const p = useSessionStore.getState().progression;
    const hall = interiorAt(zoneId, x, z);
    const flags = storyFlagSet(p?.flags ?? [], (p?.badges ?? []) as readonly BadgeId[]);
    const gates = hall === null ? [] : gatesClosedFor(zoneId, flags).filter((g) => g.interior === hall.def.id).map((g) => g.solid);
    let f = new PathField(zoneId, leg.x, leg.z, gates);
    shut = gates.length > 0 && f.distance(x, z) === null;
    if (shut) f = new PathField(zoneId, leg.x, leg.z);
    field = f;
  }, 0);
}

const put = (next: GuideState): void => {
  const cur = useGuideStore.getState();
  if (cur.objective?.id === next.objective?.id && cur.objective?.title === next.objective?.title && cur.objective?.why === next.objective?.why
    && cur.objective?.count?.value === next.objective?.count?.value && cur.leg?.label === next.leg?.label && cur.leg?.hopsLeft === next.leg?.hopsLeft && cur.leg?.last === next.leg?.last
    && cur.leg?.x === next.leg?.x && cur.leg?.z === next.leg?.z && cur.metres === next.metres && cur.arrived === next.arrived && cur.shut === next.shut) return;
  useGuideStore.setState(next, true);
};

/** Metres as the card says them: every metre close by, then calmer steps. */
export function roundMetres(m: number): number {
  return m < 20 ? Math.round(m) : m < 100 ? Math.round(m / 5) * 5 : Math.round(m / 10) * 10;
}

let lastZone: ZoneId | null = null;
let lastObjective: Objective | null = null;
let memo: readonly unknown[] = [];

/** One look at the world. Exported for the tests; `startGuide` runs it. */
export function guideTick(): void {
  const ws = getWorldSession();
  const zoneId = ws.zoneId;
  const me = ws.room?.state?.players?.get(ws.selfId);
  const s = useSessionStore.getState();
  if (zoneId === null || me === undefined || s.progression === null) return stopGuide();
  const step = tutorialStepOf(useTutorialStore.getState(), s.profile?.id ?? null, s.progression);
  const tracked = useQuestTracking.getState().tracked;
  const losses = lossesOf(s.profile?.id ?? null);
  const key = [s.progression, s.inventory, tracked, zoneId, step, losses];
  if (key.some((v, i) => v !== memo[i])) {
    memo = key;
    lastObjective = objectiveFor({ progression: s.progression, inventory: s.inventory, tracked, zoneId, step, losses });
  }
  if (zoneId !== lastZone) {
    lastZone = zoneId;
    fieldKey = '';
  }
  const objective = lastObjective;
  const leg = objective?.place == null ? null : legTo(objective.place, zoneId, me.x, me.z);
  if (leg === null) {
    guideLive.aim = null;
    guideLive.way = [];
    put({ objective, leg: null, metres: null, arrived: objective?.place?.zoneId === zoneId, shut: false });
    return;
  }
  const hall = interiorAt(zoneId, me.x, me.z)?.def.id ?? '';
  // a hall's gates open with the save's flags: a new flag asks for a new way
  wantField(`${zoneId}:${hall}:${leg.x.toFixed(1)}:${leg.z.toFixed(1)}:${hall === '' ? 0 : s.progression.flags.length}`, zoneId, leg, me.x, me.z);
  const straight = Math.hypot(leg.x - me.x, leg.z - me.z);
  const walk = field?.distance(me.x, me.z) ?? null;
  const metres = Math.max(straight, walk ?? 0);
  const way = field?.way(me.x, me.z, DOT_M, MAX_DOTS) ?? [];
  guideLive.way = way;
  const ahead = way[Math.max(0, Math.round(LOOK_AHEAD_M / DOT_M) - 1)] ?? way[way.length - 1];
  guideLive.aim = ahead === undefined || straight < LOOK_AHEAD_M ? { x: leg.x, z: leg.z } : { x: ahead[0], z: ahead[1] };
  put({ objective, leg, metres: field === null ? null : roundMetres(metres), arrived: leg.last && straight < ARRIVED_M, shut });
}

export function stopGuide(): void {
  if (building !== null) clearTimeout(building);
  building = null;
  field = null;
  fieldKey = '';
  shut = false;
  memo = [];
  lastObjective = null;
  guideLive.aim = null;
  guideLive.way = [];
  put(NONE);
}

/** Runs the guide until the returned function is called. */
export function startGuide(): () => void {
  guideTick();
  const t = setInterval(guideTick, GUIDE_TICK_MS);
  return () => {
    clearInterval(t);
    stopGuide();
  };
}
