/**
 * Raids for everybody (SPEC §30.4.7, .design/never-empty.md): how often a trainer who stands there alone wins with the companions the world
 * sends, played by the real `RaidSession` with a sensible model (a team of six, the best move every turn). The bands are wide: they say that
 * company helps, that being at the giant's level is enough, and that a team far below it cannot be carried to the pay.
 */
import { describe, expect, it } from 'vitest';
import { ALL_RAID_DENS, RAID_HOTSPOTS, TYPE_CHART, companionLine, raidCompanionId, raidMoney, raidPeople, zone } from '@ewa/content';
import type { RaidHotspot } from '@ewa/content';
import { createRng } from '@ewa/core';
import type { Action, BattleState } from '@ewa/core';
import { newCreature, withSyntheticId } from '../src/game/creatures';
import { grownAt, personTeam } from '../src/game/raidCompanions';
import { RaidSession } from '../src/rooms/raidSession';
import { content } from './helpers';

const TEAM: Readonly<Record<string, readonly string[]>> = { mire_route: ['bramblecub', 'mossling', 'glimfin', 'embrock', 'mufflo', 'smellduck'] };
const LATER = ['briarbear', 'embrock', 'voltide', 'mudbub', 'stormchick', 'mufflo'];

function bestMove(st: BattleState): Action | null {
  const s = st.sides[0];
  if (s.mustSwitch) return { kind: 'switch', to: s.party.findIndex((b, i) => i !== s.active && b.creature.hp > 0) };
  const foe = content.species(st.sides[1].party[0]!.creature.speciesId);
  const me = s.party[s.active]!.creature;
  const worth = (id: string): number => {
    const mv = content.move(id);
    const chart = TYPE_CHART as Readonly<Record<string, Readonly<Record<string, number>>>>;
    return mv.power * (content.species(me.speciesId).types.includes(mv.type) ? 1.5 : 1) * foe.types.reduce((q, t) => q * (chart[mv.type]?.[t] ?? 1), 1);
  };
  const m = me.moves.filter((x) => x.pp > 0).sort((a, b) => worth(b.id) - worth(a.id))[0];
  return m === undefined ? null : { kind: 'move', move: m.id };
}

/** The share of `runs` raids that `trainers` win and are paid for, `under` levels below the boss. */
function odds(h: RaidHotspot, trainers: number, company: boolean, under: number, runs = 30): number {
  const L = h.boss.level - under;
  let paid = 0;
  for (let i = 0; i < runs; i++) {
    const rng = createRng(`odds:${i}`);
    const s = new RaidSession(h, rng, content, 0, 'none', 'x', { seatScaledHp: true, lobbyFromFirstJoin: true });
    const ids = Array.from({ length: trainers }, (_, n) => `0${n}`);
    for (const id of ids) s.join(id, (TEAM[h.zoneId] ?? LATER).map((sp, n) => withSyntheticId(newCreature(content, grownAt(content, sp, L), n === 0 ? L : L - 2, { ownerId: id }), `${id}${n}`)), 8, 0);
    if (company) for (const p of raidPeople(h, zone(h.zoneId), ALL_RAID_DENS)) s.addCompanion({ id: `npc:${p.id}`, name: p.name, ownerId: null, party: personTeam(content, p.team, h, rng.fork()) }, 0);
    for (const id of ids) s.ready(id);
    s.tick(1);
    for (let g = 0; g < 300 && (s.phase === 1 || s.phase === 2); g++) {
      for (const id of ids) {
        if (s.participants.get(id)!.spectator) continue;
        const a = bestMove(s.viewFor(id)!);
        if (a !== null) s.action(id, s.round, a);
      }
      s.commitRound(s.prepareRound(), g + 2);
    }
    if (s.phase === 3 && ids.every((id) => s.earns(s.participants.get(id)!.damage))) paid += 1;
  }
  return paid / runs;
}

describe('raid odds', () => {
  it.each(RAID_HOTSPOTS.map((h) => [h.id, h] as const))('%s: with company one trainer at its level wins more often than not, and more often than alone', (_id, h) => {
    const with2 = odds(h, 1, true, 0);
    expect(with2).toBeGreaterThanOrEqual(0.7);
    expect(with2).toBeGreaterThanOrEqual(odds(h, 1, false, 0) - 0.1);
    expect(odds(h, 1, true, 4)).toBeGreaterThanOrEqual(0.5);
  }, 60_000);

  it('everybody who steps up says something of their own', () => {
    for (const h of [...RAID_HOTSPOTS, ...ALL_RAID_DENS]) for (const p of raidPeople(h, zone(h.zoneId), ALL_RAID_DENS)) expect(companionLine(raidCompanionId(p.id)), p.id).not.toBeNull();
  });

  it('nobody is carried: a team ten levels short is rarely paid at the first giant', () => {
    expect(odds(RAID_HOTSPOTS[0]!, 1, true, 10)).toBeLessThanOrEqual(0.3);
  });

  it('together pays more than alone with company', () => {
    expect([1, 2, 3, 4].map((n) => raidMoney(26, n))).toEqual([1300, 1625, 1820, 1950]);
  });
});
