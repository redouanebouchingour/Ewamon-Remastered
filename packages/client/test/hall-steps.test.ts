/**
 * The way through every hall (guide/hall.ts): a player who does what the guide says, from the door to the leader and back out. Every step is
 * something this player can reach at that moment, and nobody is ever left without one.
 */
import { describe, expect, it } from 'vitest';
import { LEAGUE, interiorLeaders, interiorSwitches, interiorTrainers, interiorWarps } from '@ewa/content';
import { hallStep } from '../src/guide/hall';
import type { HallStep } from '../src/guide/hall';

const GYMS = LEAGUE.filter((l) => l.stage === 'gym');

/** Does what the guide says until it says nothing more; the labels in order. */
function follow(zoneId: (typeof GYMS)[number]['zoneId'], hall: string, from: { x: number; z: number }, goal: { x: number; z: number }, flags: Set<string>): string[] {
  const said: string[] = [];
  let at = from;
  for (let guard = 0; guard < 30; guard++) {
    const s: HallStep | null = hallStep(zoneId, hall, at.x, at.z, goal, flags);
    if (s === null) return said;
    said.push(s.label);
    const t = interiorTrainers(zoneId).find((v) => v.x === s.x && v.z === s.z);
    const w = interiorSwitches(zoneId).find((v) => v.x === s.x && v.z === s.z);
    if (t !== undefined) flags.add(`trainer:${t.id}:beaten`);
    if (w?.sets != null) flags.add(w.sets);
    at = w?.warpTo ?? at;
  }
  throw new Error(`${hall}: goes round in circles: ${said.join(', ')}`);
}

describe('the way through a hall', () => {
  it.each(GYMS.map((l) => [l.name, l] as const))('leads to %s and back to the door', (_name, l) => {
    const leader = interiorLeaders(l.zoneId).find((v) => v.leagueId === l.id)!;
    const warps = interiorWarps(l.zoneId);
    const enter = warps.find((w) => w.id === `${leader.interior}.in`)!;
    const out = warps.find((w) => w.id === `${leader.interior}.out`)!;
    const flags = new Set<string>();
    const door = { x: enter.toX, z: enter.toZ };
    const said = follow(l.zoneId, leader.interior, door, leader, flags);
    // everybody who holds a gate shut is met on the way, once
    const people = interiorTrainers(l.zoneId).filter((t) => t.id.startsWith(`${leader.interior}.`)).map((t) => t.name);
    for (const name of people) expect(said.filter((x) => x === name)).toHaveLength(1);
    // walking in again with the hall solved: only runes that carry are left to name
    const again = follow(l.zoneId, leader.interior, door, leader, flags);
    expect(again.every((x) => x === 'a rune on the floor')).toBe(true);
    expect(again.length).toBe(l.id === 'phantom_gym' ? 3 : 0);
    expect(follow(l.zoneId, leader.interior, leader, out, flags).length).toBe(l.id === 'phantom_gym' ? 1 : 0);
  });
});
