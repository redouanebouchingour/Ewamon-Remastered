/**
 * What the other trainers do with their Ewamon (SPEC §3.27): a team lying round a fire with its trainer (`PlayerState.company`), a hand on somebody's
 * head (`petted`), and "Sit down" at a fire somebody sits at. The same bodies, the same brain and the same hand as the player's own (`campTeam.ts`,
 * `hand.ts`), without a camera; each machine plays the evening for itself, so two people do not see the same one asleep first.
 *
 * What it may cost: `COMPANY.bodies` in all, fewer of each team at the fire the player lies at, nothing beyond `COMPANY.nearM`.
 */
import { COMPANION, campWith } from '@ewa/content';
import { decodeCompany, decodeLeadFlags } from '@ewa/protocol';
import type { Company } from '@ewa/protocol';
import { Vector3 } from 'three/webgpu';
import type { FollowerPool } from '@ewa/render';
import type { CampEnv } from '../companion/campMind';
import { CampTeam } from './campTeam';
import type { CampMember, CampTeamDeps } from './campTeam';
import { followerSprite } from './FollowerViews';
import { letGo, reachOut, stepHand } from './hand';
import type { Hand, HandDeps } from './hand';
import { makeInteractable } from './interaction';
import type { Interactable, InteractionTargets } from './interaction';

export const COMPANY = Object.freeze({
  /** bodies of other people's teams at once, by what the machine draws; of one team at a fire where others lie already */
  bodies: { low: 2, medium: 4, high: 6 } as const, beside: 3,
  /** a team comes out when the player is this near its fire (m), and is put away past `farM` */
  nearM: 26, farM: 32,
  /** a trainer sits down once they have stood still this long (s) */
  sitS: 1.2, sitNearM: 4.5,
  /** the fires are looked at this often (s), and a breath of flame comes this often (s) */
  lookS: 0.5, flameS: 0.2,
  /** "Sit down with": offered as if it stood this far off (m), so that whoever stands nearer keeps their own prompt */
  promptM: 1,
});

export interface CompanyDeps extends CampTeamDeps, HandDeps {
  readonly targets: InteractionTargets;
  readonly followers: FollowerPool;
  interactKey(): string;
  quality(): 'low' | 'medium' | 'high';
  /** a trainer with a body in the world, as drawn now */
  trainer(id: string): { readonly name: string; readonly x: number; readonly z: number; readonly angle: number; readonly moving: boolean } | null;
  /** the player's own fire, and how far out its team lies */
  own(): { readonly x: number; readonly z: number; readonly out: number } | null;
  camera(): { readonly x: number; readonly z: number };
  flame(x: number, y: number, z: number): void;
}

interface Sat { readonly c: Company; team: CampTeam | null; still: number; sat: number; facing: number | null }
interface Petting { readonly hand: Hand; readonly at: number }

const _v = new Vector3();
const JOIN = 'company:join';

export class CompanyViews {
  private readonly sat = new Map<string, Sat>();
  private readonly hands = new Map<string, Petting>();
  private readonly env: CampEnv = { px: 0, pz: 0, hour: 12 };
  private lookIn = 0;
  private flameIn = 0;
  private join: { readonly t: Interactable; readonly host: string } | null = null;

  constructor(private readonly d: CompanyDeps) {}

  /** `PlayerState.company` of another trainer. */
  set(id: string, wire: string): void {
    const c = decodeCompany(wire);
    const was = this.sat.get(id);
    if (was !== undefined) {
      if (c !== null && was.c.fire === c.fire && was.c.x === c.x && was.c.z === c.z && JSON.stringify(was.c.team) === JSON.stringify(c.team)) return;
      this.away(id, was);
    }
    if (c !== null) this.sat.set(id, { c, team: null, still: 0, sat: -1, facing: null });
    this.lookIn = 0;
  }

  remove(id: string): void {
    this.endHand(id);
    this.set(id, '');
  }

  clear(): void {
    for (const id of [...this.hands.keys()]) this.endHand(id);
    for (const id of [...this.sat.keys()]) this.set(id, '');
    this.offer(null, 0, 0);
  }

  /** The team of this trainer lies at a fire here, so nobody walks behind them. */
  out(id: string): boolean { return this.sat.get(id)?.team != null; }

  /** The way a trainer is turned while a hand is out, or while they sit (null: their own). */
  facing(id: string): number | null { return this.hands.get(id)?.hand.facing ?? this.sat.get(id)?.facing ?? null; }

  /** The fire behind a "Sit down with" prompt: what the server is asked, and what to build round. */
  joined(targetId: string): { readonly target: string; readonly fire: string; readonly x: number; readonly z: number } | null {
    const j = this.join;
    const c = j === null || targetId !== JOIN ? undefined : this.sat.get(j.host)?.c;
    return c === undefined ? null : { target: campWith(j!.host), fire: c.fire, x: c.x, z: c.z };
  }

  /** `petted`: somebody near lays a hand on one of theirs. */
  petted(by: string, creatureId: string, speciesId: string, stage: number): void {
    const t = this.d.trainer(by);
    if (t === null) return;
    this.endHand(by);
    const team = this.sat.get(by)?.team ?? null;
    const at = team?.bodies.findIndex((b) => b.m.id === creatureId) ?? -1;
    const m = at >= 0 ? team!.mind?.campers[at] : undefined;
    const bb = m !== undefined ? team!.bodies[at]!.bb : at < 0 && team === null ? this.d.followers.billboardOf(by) : null;
    const p = m ?? this.d.followers.positionOf(by, _v);
    if (bb === null || p === null) return;
    const hand = reachOut(this.d, by, t, { id: creatureId, speciesId }, stage, bb, p.x, p.z);
    this.hands.set(by, { hand, at });
    if (at < 0) this.d.followers.hold(by, hand, 'hand'); else team!.mind!.hold(at);
  }

  private endHand(id: string): void {
    const p = this.hands.get(id);
    if (p === undefined) return;
    this.hands.delete(id);
    letGo(this.d, id, p.hand);
    if (p.at < 0) this.d.followers.hold(id, null, 'hand'); else this.sat.get(id)?.team?.mind?.letGo(p.at);
  }

  private away(id: string, s: Sat): void {
    this.endHand(id);
    this.sat.delete(id);
    this.putAway(id, s);
  }

  private putAway(id: string, s: Sat): void {
    if (s.team === null) return;
    const m = s.team.mind?.campers[0];
    if (m !== undefined && m.state !== 'wait') this.d.followers.startAt(id, m.x, m.z, m.yaw);
    s.team.dispose();
    s.team = null; s.facing = null; s.sat = -1;
    this.d.actors.clearScene(id);
  }

  /** Which teams are out, the nearest first, within what this machine may draw. */
  private look(px: number, pz: number): void {
    const q = COMPANY.bodies[this.d.quality()];
    let left: number = q;
    const own = this.d.own();
    const near = [...this.sat].map(([id, s]) => ({ id, s, d: Math.hypot(s.c.x - px, s.c.z - pz) })).sort((a, b) => a.d - b.d);
    const lying: { x: number; z: number; out: number }[] = own === null ? [] : [own];
    for (const { id, s, d } of near) {
      const shown = d < (s.team === null ? COMPANY.nearM : COMPANY.farM) && this.d.trainer(id) !== null;
      const at = lying.find((l) => Math.hypot(l.x - s.c.x, l.z - s.c.z) < 1.5);
      if (s.team !== null) {
        if (!shown) this.putAway(id, s);
        else { left -= s.team.bodies.length; if (at === undefined) lying.push({ x: s.c.x, z: s.c.z, out: s.team.mind?.reach ?? 3 }); }
        continue;
      }
      const n = Math.min(left, at === undefined ? 6 : COMPANY.beside, s.c.team.length);
      if (!shown || n <= 0) continue;
      s.team = new CampTeam(this.d, s.c.team.slice(0, n).map(memberOf), s.c.x, s.c.z, `company:${id}`, at?.out ?? 0);
      left -= n;
      if (at === undefined) lying.push({ x: s.c.x, z: s.c.z, out: 3 });
    }
  }

  /** Per rendered frame; (px, pz) the player, `free` they could sit down. */
  frame(dtMs: number, px: number, pz: number, hour: number, free: boolean): void {
    const dt = Math.min(0.1, Math.max(0, dtMs / 1000));
    if (this.sat.size > 0 && (this.lookIn -= dt) <= 0) { this.lookIn = COMPANY.lookS; this.look(px, pz); }
    const flame = this.sat.size > 0 && (this.flameIn -= dt) <= 0;
    if (flame) this.flameIn = COMPANY.flameS;
    const e = this.env; const cam = this.sat.size > 0 ? this.d.camera() : null;
    if (cam !== null) { e.cx = cam.x; e.cz = cam.z; }
    e.hour = hour;
    const own = this.d.own();
    for (const [id, s] of this.sat) {
      const t = this.d.trainer(id);
      if (s.team === null || t === null) continue;
      e.px = t.x; e.pz = t.z;
      s.team.step(dt, e, this.hands.get(id)?.at ?? -1);
      // a place's own fire burns while somebody sits there; another trainer's burns already (TraceViews)
      if (flame && s.c.fire.startsWith('camp:') && (own === null || Math.hypot(own.x - s.c.x, own.z - s.c.z) > 1)) this.d.flame(s.c.x, this.d.height(s.c.x, s.c.z) + 0.08, s.c.z);
      s.still = t.moving ? 0 : s.still + dt;
      if (s.still > COMPANY.sitS && s.team.mind !== null && !this.hands.has(id) && Math.hypot(t.x - s.c.x, t.z - s.c.z) < COMPANY.sitNearM) {
        s.sat = s.sat < 0 ? 0 : s.sat + dt;
        s.facing = Math.atan2(s.c.x - t.x, s.c.z - t.z);
        this.d.actors.setSceneClip(id, 'sit', s.sat, true);
      } else if (s.sat >= 0) {
        s.sat = -1; s.facing = null;
        if (!this.hands.has(id)) this.d.actors.clearScene(id);
      }
    }
    for (const [id, p] of this.hands) {
      const t = this.d.trainer(id);
      const team = p.at < 0 ? null : (this.sat.get(id)?.team ?? null);
      if (t === null || t.moving || p.hand.bb.isDisposed || (p.at >= 0 && team === null)) { this.endHand(id); continue; }
      if (!stepHand(this.d, id, p.hand, dt, t.x, t.z, (s) => (team === null ? this.d.followers.isHeld(id) : team.bring(p.at, p.hand.x, p.hand.z, p.hand.yaw, s)))) this.endHand(id);
    }
    // the fire somebody sits at, when the player stands by it on their own feet
    let host: string | null = null; let best = COMPANION.campReachM as number;
    if (free && own === null) for (const [id, s] of this.sat) { const d = Math.hypot(s.c.x - px, s.c.z - pz); if (d < best && this.d.trainer(id) !== null) { best = d; host = id; } }
    this.offer(host, px, pz);
  }

  private offer(host: string | null, px: number, pz: number): void {
    if (this.join !== null && this.join.host !== host) { this.d.targets.removeDynamic(JOIN); this.join = null; }
    if (host === null) return;
    if (this.join === null) {
      const t = makeInteractable(JOIN, 'campfire', px, pz, 'Sit down', `with ${this.d.trainer(host)?.name ?? 'them'}`, this.d.interactKey());
      this.join = { t, host };
      this.d.targets.addDynamic(t);
    }
    // toward the fire, at an arm's length
    const c = this.sat.get(host)!.c; const l = Math.hypot(c.x - px, c.z - pz) || 1;
    this.join.t.x = px + ((c.x - px) / l) * COMPANY.promptM; this.join.t.z = pz + ((c.z - pz) / l) * COMPANY.promptM;
  }

  /** Tests, the dev handle. */
  debug(): object {
    return { teams: [...this.sat].map(([id, s]) => ({ id, fire: s.c.fire, out: s.team?.bodies.length ?? 0, sits: s.sat >= 0 })), hands: [...this.hands].map(([id, p]) => ({ id, at: p.at, phase: p.hand.phase })), join: this.join?.host ?? null };
  }

  dispose(): void { this.clear(); }
}

function memberOf(g: Company['team'][number]): CampMember {
  const look = decodeLeadFlags(g[2]);
  return { id: g[0], speciesId: g[1], sprite: followerSprite(g[1], look.form), isAlpha: look.isAlpha, isShiny: look.isShiny, stage: g[3] };
}
