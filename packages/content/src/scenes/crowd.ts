import type { CastMember } from './types';

/** A crowd's people: the same seats for the same crowd, nobody on top of another. */
export function seatCrowd(c: Extract<CastMember, { kind: 'crowd' }>): readonly CastMember[] {
  const out: CastMember[] = [];
  const cols = Math.max(1, Math.round(Math.sqrt((c.count * c.area[0]) / Math.max(0.5, c.area[1]))));
  const rows = Math.ceil(c.count / cols);
  for (let i = 0; i < c.count; i++) {
    const r = (k: number): number => { const s = Math.sin((i + 1) * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) - 0.5; };
    const x = c.at[0] + (((i % cols) + 0.5) / cols - 0.5) * 2 * c.area[0] + r(1) * 0.5;
    const z = c.at[2] + ((Math.floor(i / cols) + 0.5) / rows - 0.5) * 2 * c.area[1] + r(2) * 0.5;
    const f = Array.isArray(c.face) ? (c.face as readonly number[]) : [0, 0, 0];
    out.push({ kind: 'person', id: `${c.id}_${i}`, name: `${c.id} ${i}`, look: c.looks[i % c.looks.length]!, at: [x, c.at[1], z], yaw: Math.atan2(-(f[0]! - x), f[2]! - z) + r(3) * 0.4, ...(c.hidden === true ? { hidden: true } : {}) });
  }
  return out;
}
