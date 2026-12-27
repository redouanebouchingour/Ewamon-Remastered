/**
 * The guide while the game runs: four times a second it asks what now (`objective.ts`), what to walk to next and how far
 * that is on foot (`route.ts`), and writes the store only when something a player can read changed. The path field is
 * built once per target, off the tick that found it. The line under it, what else is worth a few steps here, comes from
 * `sides.ts` and gets a path field of its own: a treasure nobody can walk to is not named.
 */
import { create } from 'zustand';
import { ZONE_ORDER, gatesClosedFor, interiorAt, isDenZoneId, visitedFlag } from '@ewa/content';
import type { BadgeId, ZoneId } from '@ewa/content';
import { getWorldSession } from '../net/WorldSession';
import { storyFlagSet } from '../scene/dialogue';
import { isDreamZone } from '../data/dreamrift';
import { useDaycareStore } from '../state/daycare';
import { lossesOf } from '../state/losses';
import { useQuestTracking } from '../state/questTracking';
import { useTrailStore } from '../state/roamerTrail';
import { useSessionStore } from '../state/session';
import { tutorialStepOf, useTutorialStore } from '../state/tutorial';
import { hallStep } from './hall';
import type { HallStep } from './hall';
import { objectiveFor } from './objective';
import type { Objective, Place } from './objective';
import { LOOK_AHEAD_M, PathField, legTo } from './route';
import type { Leg } from './route';
import { pickSide, questSpeciesHere, sidesFor } from './sides';
import type { Side } from './sides';
import { jumpTo } from './zones';

export const GUIDE_TICK_MS = 250;
/** This close to the goal itself the guide steps back: the player is there. */
export const ARRIVED_M = 4;
/** The dots of the way on the minimap: one every so many metres. */
const DOT_M = 5;
const MAX_DOTS = 80;
/** A lever or a rune is a hall's riddle: this long the card only names it, then it points. */
export const RIDDLE_MS = 40_000;
/** Further than anybody walks between two ticks: carried by a rune, or through a door. */
const CARRIED_M = 5;

export interface GuideState {
  readonly objective: Objective | null;
  readonly leg: Leg | null;
  /** metres on foot to the end of this leg, rounded; null = not known yet */
  readonly metres: number | null;
  readonly arrived: boolean;
  /** no way leads there now: a gate in this hall is still closed */
  readonly shut: boolean;
  /** part of a hall's riddle: named, not pointed at yet */
  readonly riddle: boolean;
  /** a town that fast travel reaches and that saves a long walk to the goal */
  readonly jump: ZoneId | null;
  /** what else is worth a few steps here, and how far it is on foot */
  readonly side: { readonly at: Side; readonly metres: number } | null;
  /** a species an open quest wants that lives here at this hour */
  readonly wanted: { readonly speciesId: string; readonly text: string } | null;
}

const NONE: GuideState = { objective: null, leg: null, metres: null, arrived: false, shut: false, riddle: false, jump: null, side: null, wanted: null };
export const useGuideStore = create<GuideState>()(() => NONE);

/** What moves with the player, read every frame by the arrow and four times a second by the minimap: never in the store. */
export const guideLive: { aim: { x: number; z: number } | null; way: readonly (readonly [number, number])[]; sideAim: { x: number; z: number } | null } = { aim: null, way: [], sideAim: null };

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

/** The next thing to do in the hall the player stands in, looked up again when the save, the goal or the cell changes. */
let hallNow: { readonly key: string; next: HallStep | null; ready: boolean; since: number } | null = null;
let last = { x: 0, z: 0, cell: 0 };

function wantStep(zoneId: ZoneId, hall: string, leg: Leg, x: number, z: number, now: number): HallStep | null {
  if (Math.hypot(x - last.x, z - last.z) > CARRIED_M) last.cell++;
  last = { ...last, x, z };
  const p = useSessionStore.getState().progression;
  const key = `${zoneId}:${hall}:${leg.x.toFixed(1)}:${leg.z.toFixed(1)}:${p?.flags.length ?? 0}:${last.cell}`;
  if (hallNow?.key !== key) {
    const mine = { key, next: null as HallStep | null, ready: false, since: now };
    const before = hallNow;
    hallNow = mine;
    setTimeout(() => {
      if (hallNow !== mine) return;
      mine.next = hallStep(zoneId, hall, x, z, leg, storyFlagSet(p?.flags ?? [], (p?.badges ?? []) as readonly BadgeId[]));
      mine.ready = true;
      // the same riddle after a hallNow back: the clock runs on
      if (before?.next != null && mine.next !== null && before.next.x === mine.next.x && before.next.z === mine.next.z) mine.since = before.since;
    }, 0);
  }
  return hallNow!.next;
}

const put = (next: GuideState): void => {
  const cur = useGuideStore.getState();
  if (cur.objective?.id === next.objective?.id && cur.objective?.title === next.objective?.title && cur.objective?.why === next.objective?.why
    && cur.objective?.count?.value === next.objective?.count?.value && cur.leg?.label === next.leg?.label && cur.leg?.hopsLeft === next.leg?.hopsLeft && cur.leg?.last === next.leg?.last
    && cur.side?.at.id === next.side?.at.id && cur.side?.at.note === next.side?.at.note && cur.side?.metres === next.side?.metres && cur.wanted?.text === next.wanted?.text
    && cur.leg?.x === next.leg?.x && cur.leg?.z === next.leg?.z && cur.metres === next.metres && cur.arrived === next.arrived && cur.shut === next.shut && cur.riddle === next.riddle && cur.jump === next.jump) return;
  useGuideStore.setState(next, true);
};

/** Metres as the card says them: every metre close by, then calmer steps. */
export function roundMetres(m: number): number {
  return m < 20 ? Math.round(m) : m < 100 ? Math.round(m / 5) * 5 : Math.round(m / 10) * 10;
}

/** Raids open and close, night falls: the list is made again this often without a new save. */
const SIDES_MS = 10_000;
let sides: readonly Side[] = [];
let sidesMemo: readonly unknown[] = [];
let wanted: GuideState['wanted'] = null;
/** the way to the side that is up; null while it is worked out */
let sideWay: { readonly id: string; field: PathField | null } | null = null;
/** sides no way leads to from here (an island without Surf), until the zone changes */
const cutOff = new Set<string>();

/** dusk 18:00 to dawn 06:00 of the world's day (the server's `isDay`) */
export const isNight = (timeOfDay: number): boolean => timeOfDay < 0.25 || timeOfDay >= 0.75;

function sideTick(zoneId: ZoneId, x: number, z: number, now: number, timeOfDay: number, goal: Place | null): Pick<GuideState, 'side' | 'wanted'> {
  const { progression, inventory, profile } = useSessionStore.getState();
  const { trail } = useTrailStore.getState();
  const daycare = useDaycareStore.getState().view;
  const night = isNight(timeOfDay);
  const key = [zoneId, progression, inventory, trail, daycare, night, Math.floor(now / SIDES_MS)];
  if (key.some((v, i) => v !== sidesMemo[i])) {
    if (sidesMemo[0] !== zoneId) {
      cutOff.clear();
      sideWay = null;
    }
    sidesMemo = key;
    sides = progression === null ? [] : sidesFor({ progression, inventory, zoneId, now, trail, playerId: profile?.id ?? '', daycare });
    const fishes = ((inventory?.items['old_rod'] ?? 0) + (inventory?.items['HM Surf'] ?? 0)) > 0;
    wanted = progression === null ? null : questSpeciesHere(progression, zoneId, night, fishes);
  }
  guideLive.sideAim = null;
  if (interiorAt(zoneId, x, z) !== null) return { side: null, wanted: null };
  const at = pickSide(sides.filter((s) => !cutOff.has(s.id) && !(goal !== null && goal.x === s.x && goal.z === s.z)), x, z, sideWay?.id ?? null);
  if (at === null) {
    sideWay = null;
    return { side: null, wanted };
  }
  if (sideWay?.id !== at.id) {
    const mine = { id: at.id, field: null as PathField | null };
    sideWay = mine;
    setTimeout(() => {
      if (sideWay === mine) mine.field = new PathField(zoneId, at.x, at.z);
    }, 0);
    return { side: null, wanted };
  }
  if (sideWay.field === null) return { side: null, wanted };
  const metres = sideWay.field.distance(x, z);
  if (metres === null) {
    cutOff.add(at.id);
    return { side: null, wanted };
  }
  const way = sideWay.field.way(x, z, DOT_M, 3);
  guideLive.sideAim = metres < LOOK_AHEAD_M || way.length === 0 ? { x: at.x, z: at.z } : { x: way[Math.min(1, way.length - 1)]![0], z: way[Math.min(1, way.length - 1)]![1] };
  return { side: { at, metres: roundMetres(metres) }, wanted };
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
  const guests = useDaycareStore.getState().view?.pair.length ?? 0;
  const key = [s.progression, s.inventory, tracked, zoneId, step, losses, guests];
  if (key.some((v, i) => v !== memo[i])) {
    memo = key;
    lastObjective = objectiveFor({ progression: s.progression, inventory: s.inventory, tracked, zoneId, step, losses, guests, at: { x: me.x, z: me.z } });
  }
  if (zoneId !== lastZone) {
    lastZone = zoneId;
    fieldKey = '';
  }
  const objective = lastObjective;
  // a trainer the guide already leads to is not "near here" as well
  const extra = step !== null || isDreamZone(zoneId) || isDenZoneId(zoneId) ? { side: null, wanted: null } : sideTick(zoneId, me.x, me.z, Date.now(), ws.room?.state?.timeOfDay ?? 0.5, objective?.place ?? null);
  const goal = objective?.place == null ? null : legTo(objective.place, zoneId, me.x, me.z);
  const now = Date.now();
  const inHall = interiorAt(zoneId, me.x, me.z)?.def.id ?? '';
  const via = goal === null || inHall === '' ? null : wantStep(zoneId, inHall, goal, me.x, me.z, now);
  const leg: Leg | null = goal === null || via === null ? goal : { x: via.x, z: via.z, label: via.label, hopsLeft: goal.hopsLeft, last: false };
  // the way back out is no riddle any more
  const riddle = via?.riddle === true && goal?.last === true && now - hallNow!.since < RIDDLE_MS;
  const jump = objective?.place == null || isDreamZone(zoneId) || isDenZoneId(zoneId) ? null : (jumpTo(zoneId, objective.place.zoneId, visitedZones(s.progression.flags))?.town ?? null);
  if (leg === null) {
    guideLive.aim = null;
    guideLive.way = [];
    put({ objective, leg: null, metres: null, arrived: objective?.place?.zoneId === zoneId, shut: false, riddle: false, jump, ...extra });
    return;
  }
  const hall = inHall;
  // a hall's gates open with the save's flags: a new flag asks for a new way
  wantField(`${zoneId}:${hall}:${leg.x.toFixed(1)}:${leg.z.toFixed(1)}:${hall === '' ? 0 : s.progression.flags.length}`, zoneId, leg, me.x, me.z);
  const straight = Math.hypot(leg.x - me.x, leg.z - me.z);
  const walk = field?.distance(me.x, me.z) ?? null;
  const metres = Math.max(straight, walk ?? 0);
  const way = field?.way(me.x, me.z, DOT_M, MAX_DOTS) ?? [];
  guideLive.way = way;
  const ahead = way[Math.max(0, Math.round(LOOK_AHEAD_M / DOT_M) - 1)] ?? way[way.length - 1];
  guideLive.aim = ahead === undefined || straight < LOOK_AHEAD_M ? { x: leg.x, z: leg.z } : { x: ahead[0], z: ahead[1] };
  if (riddle) {
    guideLive.aim = null;
    guideLive.way = [];
  }
  put({ objective, leg, metres: riddle || field === null ? null : roundMetres(metres), arrived: leg.last && straight < ARRIVED_M, shut, riddle, jump, ...extra });
}

let visitedMemo: { readonly flags: readonly string[]; readonly zones: ReadonlySet<string> } | null = null;
function visitedZones(flags: readonly string[]): ReadonlySet<string> {
  if (visitedMemo?.flags !== flags) visitedMemo = { flags, zones: new Set(ZONE_ORDER.filter((z) => flags.includes(visitedFlag(z)))) };
  return visitedMemo!.zones;
}

export function stopGuide(): void {
  if (building !== null) clearTimeout(building);
  building = null;
  field = null;
  fieldKey = '';
  shut = false;
  hallNow = null;
  memo = [];
  lastObjective = null;
  guideLive.aim = null;
  guideLive.way = [];
  guideLive.sideAim = null;
  sides = [];
  sidesMemo = [];
  sideWay = null;
  cutOff.clear();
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
