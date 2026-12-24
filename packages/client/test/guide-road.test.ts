/**
 * The road the guide leads along (.design/second-hour.md): a save that does exactly what the card says, from the first badge
 * to the fourth, over the real ground. Nobody is sent past somebody who is standing right there.
 * `EWA_ROAD_LOG=1` prints every leg with its metres and what stands beside the way.
 */
import { describe, expect, it, vi } from 'vitest';
import { LEAGUE, STORY, ZONES, beatDoneFlag, interiorAt, interiorWarps, zone as zoneDef, zonePlan } from '@ewa/content';
import type { BadgeId, LinkDir, ZoneId } from '@ewa/content';
import { objectiveFor } from '../src/guide/objective';
import type * as Zones from '../src/guide/zones';
import { PathField, legTo } from '../src/guide/route';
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
  const c = creature('glimfin', { level: 60 });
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

function follow(start: { zoneId: ZoneId; x: number; z: number; badges: BadgeId[]; flags: string[] }, until: BadgeId): Step[] {
  let { zoneId, x, z } = start;
  const badges = [...start.badges];
  const flags = [...start.flags];
  const out: Step[] = [];
  let metres = 0;
  let zones: ZoneId[] = [zoneId];
  for (let guard = 0; guard < 200 && !badges.includes(until); guard++) {
    const progression: Progression = { badges, trainerExp: 0, trainerLevel: 1, rating: 1000, dexSeen: [], dexCaught: [], dexAlpha: [], flags, quests: {}, questsClaimed: [], missions: [] };
    const o = objectiveFor({ progression, inventory: { party: [strong] }, tracked: null, zoneId, step: null })!;
    const leg = legTo(o.place!, zoneId, x, z)!;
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
    const gym = LEAGUE.find((l) => o.id === `gym:${l.id}`);
    if (beat !== undefined) flags.push(...beat.set, beatDoneFlag(beat.id));
    else if (gym !== undefined) badges.push(gym.badge!);
    else throw new Error(`the guide asks for ${o.id}`);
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
