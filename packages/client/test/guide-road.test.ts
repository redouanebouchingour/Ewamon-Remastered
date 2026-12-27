/**
 * The road the guide leads along (.design/second-hour.md): a save that does exactly what the card says, from the first badge
 * to the fourth, and (.design/third-hour.md) from the fourth to the last name on the Champion's road, over the real ground. Nobody is sent past somebody who is standing right there.
 * `EWA_ROAD_LOG=1` prints every leg with its metres and what stands beside the way.
 */
import { describe, expect, it, vi } from 'vitest';
import { LEAGUE, RECOLOUR_LAST, RECOLOUR_LIST_FLAG, RECOLOUR_PLACES, STORY, ZONES, badgeFlag, colourFlag, flagsOfCall, beatDoneFlag, interiorAt, interiorSwitches, interiorTrainers, interiorWarps, visitedFlag, zone as zoneDef, zonePlan } from '@ewa/content';
import type { BadgeId, LinkDir, ZoneId } from '@ewa/content';
import { CHALLENGES, RIFT_ORB } from '../src/guide/champion';
import { hallStep } from '../src/guide/hall';
import { objectiveFor } from '../src/guide/objective';
import type * as Zones from '../src/guide/zones';
import { PathField, legTo } from '../src/guide/route';
import { jumpTo } from '../src/guide/zones';
import { minimapIcons } from '../src/world/minimapDraw';
import { maxHpOf } from '../src/data/content';
import type { Progression } from '../src/state/session';
import { creature } from './fixtures';

/** the old rule for comparison: the first open scene in the story's order, however far */
const order = vi.hoisted(() => ({ story: false }));
vi.mock('../src/guide/zones', async (original) => {
  const z = await original<typeof Zones>();
  return { ...z, nearestBeat: (from: ZoneId | null, flags: ReadonlySet<string>) => z.nearestBeat(order.story ? null : from, flags) };
});

const LOG = process.env['EWA_ROAD_LOG'] === '1';
const BACK: Readonly<Record<LinkDir, LinkDir>> = { n: 's', s: 'n', e: 'w', w: 'e' };

const strong = (() => {
  const c = creature('glimfin', { level: 90 });
  return { ...c, hp: maxHpOf(c) };
})();

interface Step {
  readonly did: string;
  readonly zoneId: ZoneId;
  readonly metres: number;
  readonly zones: readonly ZoneId[];
}

/** What stands within `r` metres of the way: people, trainers, things to pick up, tablets, tall grass. */
function beside(zoneId: ZoneId, way: readonly (readonly [number, number])[], r = 10): string[] {
  const z = zoneDef(zoneId);
  const near = (x: number, zz: number, d: number): boolean => way.some(([a, b]) => Math.hypot(a - x, b - zz) <= d);
  return [
    ...z.trainers.filter((t) => near(t.x, t.z, r)).map((t) => `T:${t.name}`),
    ...z.npcs.filter((t) => near(t.x, t.z, r)).map((t) => `N:${t.name.split(',')[0]}`),
    ...z.items.filter((t) => near(t.x, t.z, r)).map((t) => `I:${t.item}`),
    ...z.lore.filter((t) => near(t.x, t.z, r)).map((t) => `L:${t.title}`),
    ...(zonePlan(zoneId).grassPatches.some((g) => near(g.x, g.z, 6)) ? ['grass'] : []),
  ];
}

/** Takes the guide at its word until `until` is held (null: until it has nothing more to say). `travels`: presses "Travel to" where the card offers it. */
function follow(start: { zoneId: ZoneId; x: number; z: number; badges: BadgeId[]; flags: string[] }, until: BadgeId | null, travels = false): Step[] {
  let { zoneId, x, z } = start;
  const badges = [...start.badges];
  const flags = [...start.flags];
  const out: Step[] = [];
  let metres = 0;
  let zones: ZoneId[] = [zoneId];
  const visited = new Set<string>(ZONES.filter((v) => flags.includes(visitedFlag(v.id))).map((v) => v.id));
  for (let guard = 0; guard < 2000 && (until === null || !badges.includes(until)); guard++) {
    if (!visited.has(zoneId)) {
      visited.add(zoneId);
      flags.push(visitedFlag(zoneId));
    }
    const progression: Progression = { badges, trainerExp: 0, trainerLevel: 1, rating: 1000, dexSeen: [], dexCaught: [], dexAlpha: [], flags, quests: {}, questsClaimed: [], missions: [] };
    const o = objectiveFor({ progression, inventory: { party: [strong] }, tracked: null, zoneId, step: null, at: { x, z } });
    if (o === null && until === null) return out;
    if (o === null || o.place === null) throw new Error(`the guide has nothing to say in ${zoneId} after ${flags[flags.length - 1]}`);
    const jump = travels ? jumpTo(zoneId, o.place.zoneId, visited) : null;
    if (jump !== null) {
      if (LOG) console.log(`${' '.repeat(4)}${zoneId.padEnd(14)}    fast travel to ${jump.town}`);
      zoneId = jump.town;
      zones.push(zoneId);
      ({ x, z } = zoneDef(zoneId).spawn);
      continue;
    }
    const leg = legTo(o.place, zoneId, x, z)!;
    const inside = interiorAt(zoneId, x, z);
    const held = new Set([...flags, ...badges.map(badgeFlag)]);
    const via = inside === null ? null : hallStep(zoneId, inside.def.id, x, z, leg, held);
    if (via !== null) {
      // a trainer of the hall falls, a lever is pulled, a rune carries
      const t = interiorTrainers(zoneId).find((v) => v.x === via.x && v.z === via.z);
      const sw = interiorSwitches(zoneId).find((v) => v.x === via.x && v.z === via.z);
      if (t !== undefined) flags.push(`trainer:${t.id}:beaten`);
      if (sw?.sets != null) flags.push(sw.sets);
      metres += Math.hypot(via.x - x, via.z - z);
      ({ x, z } = sw?.warpTo ?? via);
      continue;
    }
    const f = new PathField(zoneId, leg.x, leg.z);
    const walk = f.distance(x, z)!;
    expect(walk, `${zoneId}: a way to ${leg.label}`).not.toBeNull();
    metres += walk;
    if (LOG) console.log(`${' '.repeat(4)}${zoneId.padEnd(14)} ${String(Math.round(walk)).padStart(4)} m to ${leg.label.padEnd(22)} ${beside(zoneId, f.way(x, z, 3, 200)).join(', ')}`);
    x = leg.x;
    z = leg.z;
    if (!leg.last) {
      const hall = interiorAt(zoneId, x, z);
      const warp = interiorWarps(zoneId).find((w) => Math.hypot(w.x - x, w.z - z) < 0.01);
      if (warp !== undefined) {
        x = warp.toX;
        z = warp.toZ;
      } else {
        expect(hall).toBeNull();
        const icon = minimapIcons(zoneId).find((i) => i.kind === 'exit' && Math.hypot(i.x - x, i.z - z) < 0.01)!;
        const next = zoneDef(zoneId).links[icon.dir!]!;
        const entry = minimapIcons(next).find((i) => i.kind === 'exit' && i.dir === BACK[icon.dir!])!;
        zoneId = next;
        zones.push(next);
        x = entry.x;
        z = entry.z;
      }
      continue;
    }
    const beat = STORY.find((b) => o.id === `beat:${b.id}`);
    const gym = LEAGUE.find((l) => o.id === `gym:${l.id}` || o.id === `league:${l.id}`);
    const name = CHALLENGES.find((c) => o.id === `road:${c.id}`);
    if (beat !== undefined) flags.push(...beat.set, beatDoneFlag(beat.id));
    else if (gym !== undefined) {
      if (gym.badge !== null) badges.push(gym.badge);
      flags.push(...gym.setsFlags);
    } else if (name !== undefined) flags.push(name.flag);
    else if (o.id === 'road:orb') flags.push(RIFT_ORB.flag);
    else if (o.id === 'colour:list') flags.push(RECOLOUR_LIST_FLAG);
    else if (o.id === 'colour:varn') flags.push(colourFlag(RECOLOUR_LAST));
    else if (o.id.startsWith('colour:')) {
      // at a spot: its Ewamon is called back
      const p = RECOLOUR_PLACES.find((c) => c.zoneId === zoneId)!;
      flags.push(...flagsOfCall(p, p.spots.findIndex((s) => s.x === o.place!.x && s.z === o.place!.z), new Set(flags)));
    } else throw new Error(`the guide asks for ${o.id}`);
    out.push({ did: o.id, zoneId, metres: Math.round(metres), zones });
    if (LOG) console.log(`${o.id} · ${o.title} · ${Math.round(metres)} m, ${Math.round(metres / 7)} s at a run, ${zones.join(' > ')}`);
    metres = 0;
    zones = [zoneId];
  }
  return out;
}

const FIRST = ['first_witness', 'mire_rival', 'grove_stone'];
const start = {
  zoneId: 'mirevale' as ZoneId,
  ...(({ x, z }) => ({ x, z }))(minimapIcons('mirevale').find((i) => i.kind === 'exit')!),
  badges: ['bloom'] as BadgeId[],
  flags: STORY.filter((b) => FIRST.includes(b.id)).flatMap((b) => [...b.set, beatDoneFlag(b.id)]),
};

describe('every way out of every zone', () => {
  it('has a way to it on foot from where a player comes in, and lies on the road', () => {
    const lost: string[] = [];
    for (const z of ZONES) {
      for (const e of minimapIcons(z.id).filter((i) => i.kind === 'exit')) {
        if (new PathField(z.id, e.x, e.z).distance(z.spawn.x, z.spawn.z) === null) lost.push(`${z.id} ${e.dir}`);
      }
    }
    expect(lost).toEqual([]);
    // the mire road leaves the zone within a few metres of its middle; the open ground beside it reaches 70 m further
    const west = minimapIcons('mire_route').find((i) => i.dir === 'w')!;
    expect(Math.abs(west.z)).toBeLessThan(6);
  });
});

describe('the road from the first badge to the fourth', () => {
  it('stops at the person you are standing next to, and is no longer for it', () => {
    const steps = follow(start, 'circuit');
    const all = steps.reduce((n, s) => n + s.metres, 0);
    order.story = true;
    if (LOG) console.log('---- the story order');
    const old = follow(start, 'circuit').reduce((n, s) => n + s.metres, 0);
    order.story = false;
    if (LOG) console.log(`${all} m in all, ${old} m in the story's order`);
    const did = steps.map((s) => s.did);
    expect(did).toHaveLength(11);
    // Maren stands in the town you arrive in, Sable one zone further on
    expect(did.indexOf('beat:drowned_harbour')).toBeLessThan(did.indexOf('beat:sable_livery'));
    expect(all).toBeLessThanOrEqual(old);
  });
});

describe('the road from the fourth badge to the title, and on', () => {
  const heard = STORY.slice(0, STORY.findIndex((b) => b.id === 'the_lineman') + 1);
  const out = interiorWarps('stormrook').find((w) => w.id === 'stormrook.gym.out')!;
  const fourth = {
    zoneId: 'stormrook' as ZoneId, x: out.toX, z: out.toZ,
    badges: ['bloom', 'ember', 'current', 'circuit'] as BadgeId[],
    flags: [...heard.flatMap((b) => [...b.set, beatDoneFlag(b.id)]), ...(['mirevale', 'mire_route', 'cinderhold', 'ash_route', 'saltmourn', 'tide_route', 'stormrook', 'galvan_route'] as const).map((v) => visitedFlag(v))],
  };

  it('never leaves the player without a next step until the last grey place is in colour again', () => {
    const steps = follow(fourth, null, true);
    const did = steps.map((s) => s.did);
    // the hedge comes back before the Spire, as Wynn says; then the hall, all four, without leaving the capital
    expect(did.indexOf('beat:restore_the_grove')).toBeLessThan(did.indexOf('beat:spire_withdrawal'));
    const hall = ['league:veil', 'league:aurelia', 'league:kirei', 'league:zeon', 'beat:name_restored', 'beat:the_new_column', 'beat:rift_edge'];
    expect(did.slice(did.indexOf('beat:wardens_charge') + 1, did.indexOf('beat:wardens_charge') + 1 + hall.length)).toEqual(hall);
    expect(did.filter((d) => d.startsWith('beat:'))).toHaveLength(STORY.length - heard.length);
    // after the credits every name once, easiest first, Zeon last
    // the first of them is the orb that lies where the credits end
    expect(did[did.indexOf('beat:rift_edge') + 1]).toBe('road:orb');
    const road = did.filter((d) => d.startsWith('road:') && d !== 'road:orb').map((d) => CHALLENGES.find((c) => d === `road:${c.id}`)!);
    expect(road).toHaveLength(CHALLENGES.length);
    expect(road.map((c) => c.level)).toEqual([...road.map((c) => c.level)].sort((a, b) => a - b));
    expect(road[road.length - 1]!.who).toBe('zeon');
    // then the grey places: Quill, twenty spots, one place after the other, and Varn
    const colour = did.slice(did.indexOf('colour:list'));
    expect(colour).toHaveLength(22);
    expect([...new Set(colour.slice(1, -1).map((d) => d.split(':')[1]))]).toEqual(RECOLOUR_PLACES.map((p) => p.zoneId));
    expect(new Set(colour).size).toBe(22);
    expect(colour[21]).toBe('colour:varn');
    // no step of the story is a march across the world
    for (const s of steps.filter((v) => v.did.startsWith('beat:'))) expect(s.metres, s.did).toBeLessThan(700);
    if (LOG) {
      const sum = (l: readonly Step[]): number => l.reduce((n, s) => n + s.metres, 0);
      const at = did.indexOf('beat:rift_edge') + 1;
      console.log(`${sum(steps.slice(0, at))} m to the credits with the travel button, ${sum(steps.slice(at))} m along the Champion's road`);
    }
  }, 60_000);
});
