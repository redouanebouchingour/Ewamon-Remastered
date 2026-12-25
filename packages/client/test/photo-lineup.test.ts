/** A team set up for a picture (photo/lineup.ts): nobody inside anybody, the small ones in front, and in sight of the lens from every side. */
import { describe, expect, it } from 'vitest';
import { LINEUP, POSE_BODY, TEAM_POSES, lineUp } from '../src/photo/lineup';
import type { LineOne } from '../src/photo/lineup';

const TEAMS: Record<string, LineOne[]> = {
  small: Array.from({ length: 6 }, (_v, i) => ({ r: 0.25 + i * 0.03, h: 0.4 + i * 0.1 })),
  mixed: [{ r: 0.3, h: 0.5 }, { r: 0.9, h: 2.4 }, { r: 0.4, h: 0.8 }, { r: 1.2, h: 3 }, { r: 0.35, h: 1.1 }, { r: 0.7, h: 1.6 }],
  giants: Array.from({ length: 6 }, () => ({ r: 1.4, h: 3 })),
  one: [{ r: 0.4, h: 0.7 }],
};

describe('the line-up', () => {
  it('nobody stands in anybody, whatever the team and wherever the lens', () => {
    for (const [name, team] of Object.entries(TEAMS)) for (const yaw of [0, 1, 2.5, -2]) {
      const at = lineUp(team, 5, -3, yaw, () => true);
      expect(at).toHaveLength(team.length);
      for (let i = 0; i < at.length; i++) {
        expect(Math.hypot(at[i]!.x - 5, at[i]!.z + 3), `${name} ${i} and the trainer`).toBeGreaterThan(team[i]!.r + 0.2);
        for (let k = 0; k < i; k++) expect(Math.hypot(at[i]!.x - at[k]!.x, at[i]!.z - at[k]!.z), `${name} ${i} and ${k}`).toBeGreaterThanOrEqual(team[i]!.r + team[k]!.r - 0.03);
      }
    }
  });

  it('the tall ones stand behind the small ones, and it turns with the lens', () => {
    const deep = (yaw: number): number[] => lineUp(TEAMS['mixed']!, 0, 0, yaw, () => true).map((p) => -(p.x * Math.sin(yaw) + p.z * Math.cos(yaw)));
    const d = deep(0);
    TEAMS['mixed']!.forEach((o, i) => { if (o.h > LINEUP.tallM) expect(d[i]).toBeGreaterThan(0.6); else expect(d[i]).toBeLessThan(0.05); });
    deep(1.9).forEach((v, i) => expect(v).toBeCloseTo(d[i]!, 6));
  });

  it('keeps off ground nobody can stand on while there is other ground near', () => {
    const wall = (x: number): boolean => x < 0.6;
    for (const p of lineUp(TEAMS['small']!.slice(0, 3), 0, 0, 0, wall)) expect(wall(p.x)).toBe(true);
  });

  it('a pose is a body: asleep looks nowhere, happy shuts its eyes with a smile', () => {
    expect(Object.keys(POSE_BODY).sort()).toEqual([...TEAM_POSES].sort());
    expect(POSE_BODY.asleep).toMatchObject({ looks: false, shut: 1, smile: false });
    expect(POSE_BODY.happy).toMatchObject({ looks: true, shut: 1, smile: true });
  });
});
