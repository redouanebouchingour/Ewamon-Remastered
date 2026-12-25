/**
 * The player's team in photo mode: called out round the trainer for the picture, or as it lies at the fire, each in the pose and with the look the
 * panel gives it (`photo/lineup.ts`). `photoHost` opens and closes it; while it is open the camp's own life waits.
 */
import { Vector3 } from 'three/webgpu';
import type { CastBox, CreatureBillboard } from '@ewa/render';
import { POSE_BODY, SHOW_CLIPS, TEAM_DEFAULT, lineUp } from '../photo/lineup';
import type { Spot, TeamSetup } from '../photo/lineup';
import { CampTeam } from './campTeam';
import type { CampMember, CampTeamDeps } from './campTeam';
import { release } from './hand';

/** The head turns this far from the body (rad); past it the body turns too. */
const NECK = 0.8;
/** A creature's trick is started again this long after the last (s). */
const AGAIN_S = 3.2;

export interface PhotoTeamDeps extends CampTeamDeps {
  /** the party on its feet */
  members(): readonly CampMember[];
  /** the team at the fire, when the player sits there */
  camp(): CampTeam | null;
  /** the camp's own life waits (or goes on) */
  hold(on: boolean): void;
  /** the one that walks with them: its body and its feet (null: none here) */
  lead(): { readonly id: string; readonly bb: CreatureBillboard; readonly x: number; readonly z: number } | null;
}

interface One { readonly id: string; readonly bb: CreatureBillboard; x: number; z: number; yaw: number; shownIn: number }

const _v = new Vector3();
const _box = { h: 1, w: 1, l: 1, card: true };
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export class PhotoTeam {
  private out: CampTeam | null = null;
  private atFire = false;
  private ones: One[] = [];
  private spots: Spot[] = [];
  private yaw = 0;
  /** the places are worked out from the bodies' own sizes, not from the cards that stood in for them */
  private settled = false;
  private feet = { x: 0, z: 0 };
  private lead: string | null = null;

  constructor(private readonly d: PhotoTeamDeps) {}

  /** Those who are out now, by id. */
  get ids(): readonly string[] { return this.ones.map((o) => o.id); }
  get bodies(): boolean { return this.ones.length > 0; }

  private only: string | null = null;

  /** Everybody out (or `only` one of them): from where they lie at the fire, or called up round the trainer for a lens at `yaw`. */
  gather(tx: number, tz: number, yaw: number, only: string | null = null): void {
    const camp = this.d.camp();
    if (camp?.mind != null) {
      if (this.atFire) return;
      this.dismiss();
      this.atFire = true;
      this.d.hold(true);
      this.ones = camp.bodies.map((b, i) => ({ id: b.m.id, bb: b.bb, x: camp.mind!.campers[i]!.x, z: camp.mind!.campers[i]!.z, yaw: camp.mind!.campers[i]!.yaw, shownIn: 0 }));
      this.spots = this.ones.map((o) => ({ x: o.x, z: o.z }));
      this.yaw = yaw;
      return;
    }
    if (this.out === null || this.only !== only) {
      this.dismiss();
      this.only = only;
      this.out = new CampTeam(this.d, this.d.members().filter((m) => only === null || m.id === only), tx, tz, 'photo');
      this.ones = this.out.bodies.map((b) => ({ id: b.m.id, bb: b.bb, x: tx, z: tz, yaw, shownIn: 0 }));
    }
    this.yaw = yaw; this.feet = { x: tx, z: tz };
    this.settled = this.arrived;
    const size = this.ones.map((o) => { const e = o.bb.extent(_box); return { r: Math.min(1.6, Math.max(0.2, e.w * 0.52)), h: e.h }; });
    this.spots = lineUp(size, tx, tz, yaw, (x, z) => this.d.passable(x, z) && Math.abs(this.d.height(x, z) - this.d.height(tx, tz)) < 0.8);
    for (const [i, o] of this.ones.entries()) { o.x = this.spots[i]!.x; o.z = this.spots[i]!.z; o.yaw = yaw; }
  }

  /** Those who were called up go back; those at the fire go on with their evening. */
  dismiss(): void {
    this.letLeadGo();
    if (this.atFire) { for (const o of this.ones) if (!o.bb.isDisposed) { release(o.bb); o.bb.setShown(true); o.bb.rigPlayer?.setRestless(true); } this.d.hold(false); }
    this.out?.dispose();
    this.out = null; this.atFire = false; this.ones = []; this.spots = [];
  }

  private letLeadGo(): void {
    if (this.lead === null) return;
    this.lead = null;
    const l = this.d.lead();
    if (l !== null) { release(l.bb); l.bb.rigPlayer?.setRestless(true); }
  }

  /** Every frame: poses the team, with the lens and the trainer's face where they are now. */
  frame(dt: number, setup: (id: string) => TeamSetup, lens: Vector3, face: Vector3): void {
    this.letLeadGo();
    if (this.out !== null && !this.settled && this.arrived) this.gather(this.feet.x, this.feet.z, this.yaw, this.only);
    const fx = Math.sin(this.yaw); const fz = Math.cos(this.yaw); const rx = fz; const rz = -fx;
    for (const [i, o] of this.ones.entries()) {
      const s = setup(o.id); const at = this.spots[i]!;
      if (o.bb.isDisposed) continue;
      o.bb.setShown(s.on && (this.atFire || o.bb.arrived));
      if (!s.on) continue;
      o.x = at.x + rx * s.side - fx * s.deep; o.z = at.z + rz * s.side - fz * s.deep;
      const y = this.d.height(o.x, o.z);
      const base = this.atFire ? o.yaw : this.yaw;
      const body = base + (s.turn * Math.PI) / 180;
      const look = this.target(o, i, s, lens, face, body, y);
      const off = look === null ? 0 : wrap(Math.atan2(look.x - o.x, look.z - o.z) - body);
      // asleep and at the fire it stays as it lies
      const turn = POSE_BODY[s.pose].looks && Math.abs(off) > NECK ? off - Math.sign(off) * NECK : 0;
      o.bb.setPosition(o.x, y, o.z);
      o.bb.setHeading(body + turn);
      this.pose(o, s, look, dt);
    }
  }

  /** The one that walks with the trainer, alone in the picture: render's follower pool puts it there and turns it, the rest is ours. */
  frameLead(dt: number, setup: (id: string) => TeamSetup, lens: Vector3, face: Vector3): void {
    const l = this.d.lead();
    if (l === null) return;
    this.lead = l.id;
    this.one ??= { id: l.id, bb: l.bb, x: l.x, z: l.z, yaw: 0, shownIn: 0 };
    if (this.one.bb !== l.bb) this.one = { id: l.id, bb: l.bb, x: l.x, z: l.z, yaw: 0, shownIn: 0 };
    this.one.x = l.x; this.one.z = l.z;
    const s = setup(l.id);
    this.pose(this.one, s, s.look === 'ahead' ? null : s.look === 'lens' ? lens : face, dt);
  }
  private one: One | null = null;

  private target(o: One, i: number, s: TeamSetup, lens: Vector3, face: Vector3, body: number, y: number): Vector3 | null {
    switch (s.look) {
      case 'lens': return lens;
      case 'trainer': return face;
      case 'friend': {
        let best: One | null = null; let d0 = Infinity;
        for (const [k, n] of this.ones.entries()) { const d = Math.hypot(n.x - o.x, n.z - o.z); if (k !== i && n.bb.object.visible && d < d0) { d0 = d; best = n; } }
        return best === null ? face : _v.set(best.x, this.d.height(best.x, best.z) + best.bb.extent(_box).h * 0.8, best.z);
      }
      case 'ahead': return _v.set(o.x + Math.sin(body) * 3, y + o.bb.extent(_box).h * 0.8, o.z + Math.cos(body) * 3);
    }
  }

  private pose(o: One, s: TeamSetup, look: Vector3 | null, dt: number): void {
    const p = POSE_BODY[s.pose];
    o.bb.setRest(p.nod, p.crouch);
    o.bb.setRigRate(1);
    const rig = o.bb.rigPlayer;
    rig?.setRestless(false);
    if (s.pose === 'show') {
      if ((o.shownIn -= dt) <= 0) {
        o.shownIn = AGAIN_S;
        const name = rig === null ? undefined : SHOW_CLIPS.find((n) => rig.clipNames.includes(n));
        if (rig !== null && name !== undefined) rig.play(name); else if (rig === null) o.bb.setPose('celebrate', 700);
      }
    } else o.shownIn = 0;
    const t = o.bb.tender();
    if (t === null) return;
    if (look !== null) t.look.copy(look);
    t.lookW = look !== null && p.looks ? 1 : 0;
    t.turn = 0; t.nose = p.nose; t.tilt = p.tilt; t.shut = p.shut; t.smile = p.smile; t.ears = p.ears; t.wag = p.wag; t.wagHz = p.wagHz;
  }

  /** Room each of them takes in the picture. */
  cast(setup: (id: string) => TeamSetup): CastBox[] {
    return this.ones.filter((o) => !o.bb.isDisposed && setup(o.id).on).map((o) => { const e = o.bb.extent(_box); return { x: o.x, y: this.d.height(o.x, o.z), z: o.z, r: Math.min(1.6, e.w * 0.55), h: e.h }; });
  }

  /** Whether everybody who is meant to be there has a body. */
  get arrived(): boolean { return this.ones.every((o) => o.bb.isDisposed || o.bb.arrived); }

  dispose(): void { this.dismiss(); }
}

export const teamSetup = (s: Readonly<Record<string, TeamSetup>>, id: string): TeamSetup => s[id] ?? TEAM_DEFAULT;

