/**
 * Ewa Utopia's aimed throw and the catch everyone sees (SPEC §30.3.10, §20.4.15).
 *
 * - **Aim** (hold the throw key): the camera goes over the shoulder (render `setShoulder`), the mouse turns the aim
 *   (`move`) and the wheel or the orb key picks the orb (`cycle`). Each frame the shared arc (protocol `orbHit`) is walked
 *   from the hand over the roamers the client knows: its dots are drawn up to where it ends, the roamer it meets gets a
 *   ring and the reticle (`AimReticle`) its name, level, hp and the chance this orb holds it (core `catchOdds` with the
 *   awareness bonus content `throwAwareness` gives). Releasing the key throws (`throwOrb { orb, yaw, pitch }`).
 * - **The catch** (`orbFlight`, to everyone near the thrower): the orb flies the same arc; struck, the roamer turns to
 *   light and is pulled in, the orb drops and wobbles once a shake, then the star burst (and, for the thrower, the
 *   caught card) or the orb bursts and the roamer pops out. A miss bounces and fizzles; an orb above the catch cap
 *   bounces back off. The beats are protocol `CATCH_BEATS`, so the server holds the roamer exactly as long.
 *
 * Allocation-light per frame (no arrays built in `frame` beyond the deps' own).
 */
import { CATCH_BEATS, ORB_ARC, clampPitch, orbAt, orbBody, orbHit } from '@ewa/protocol';
import type { OrbTarget, ServerMessageOf } from '@ewa/protocol';
import { THROW_AWARENESS, throwAwareness } from '@ewa/content';
import type { ThrowAwareness } from '@ewa/content';
import type { AimTarget, AimView, CatchCardView } from '../state/throwUi';
import { chanceBand, sameAim } from '../state/throwUi';
import { orbColor } from '../data/orbColors';

/** A roamer as the aim sees it. */
export interface RoamerInfo {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly speciesId: string;
  /** facing (server convention atan2(dz, dx)) */
  readonly heading: number;
  /** `WILD_MODES` name */
  readonly mode: string;
  readonly level: number;
  readonly isAlpha: boolean;
  readonly isShiny: boolean;
  /** hp share 0..1 */
  readonly hp: number;
  readonly heightM: number;
  /** held by someone (a battle, a throw): the orb flies past */
  readonly held: boolean;
}

/** What the director asks a roamer's view to show during a catch (null: its own pose again). */
export interface CapturePose {
  x: number; y: number; z: number;
  /** size share (1 = its own) */
  scale: number;
  /** glow 0..1 */
  glow: number;
  /** the rim's colour (0..1 rgb) */
  rim: readonly [number, number, number];
  shown: boolean;
}

export interface OrbPoser {
  begin(): void;
  /** `orb`: the content orb id (its own design) */
  pose(p: { x: number; y: number; z: number; yaw: number; roll: number; spin: number; open: number; scale: number }, orb: string, ring?: string): void;
  dot(x: number, y: number, z: number, k: number, color: string): void;
  commit(): void;
}

export type ThrowFx = 'trail' | 'flash' | 'capture' | 'click' | 'caught' | 'burst' | 'thud' | 'aimRing';

export interface ThrowDeps {
  orbs(): OrbPoser | null;
  fx(kind: ThrowFx, x: number, y: number, z: number): void;
  ground(x: number, z: number): number;
  /** the ring round the orbs of the trainer `id` ('' = the shop's; content `ringCode`) */
  ring?(id: string): string;
  /** the player's drawn place and heading (movement convention: forward = (sin a, cos a)) */
  player(): { readonly x: number; readonly z: number; readonly angle: number };
  selfId(): string;
  roamers(): readonly RoamerInfo[];
  capture(id: string, c: CapturePose | null): void;
  /** the orbs in the bag, in the picker's order */
  bag(): readonly { readonly id: string; readonly name: string; readonly count: number }[];
  odds(r: RoamerInfo, orbId: string, bonus: number): number;
  catchCap(): number;
  sound(id: 'orb_throw' | 'orb_pull' | 'orb_land' | 'orb_shake' | 'orb_catch' | 'orb_break'): void;
  setAim(a: AimView | null): void;
  setCard(c: CatchCardView | null): void;
  shoulder(view: { readonly yaw: number; readonly pitch: number } | null): void;
  watch(p: { readonly x: number; readonly y: number; readonly z: number } | null): void;
  send(orb: string, yaw: number, pitch: number): void;
  /** why the trainer cannot aim now (null: they can) */
  refusal(): string | null;
  /** the player moved this frame (a watched catch gives the camera back) */
  moving(): boolean;
  name(speciesId: string): string;
}

export { ORB_COLOR } from '../data/orbColors';
const rgbOf = (hex: string): [number, number, number] => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** Aim constants: mouse turn and pitch rates (rad per CSS px), the auto-aim cone and reach, the write rate. */
export const AIM = Object.freeze({
  yawPerPx: 0.0042,
  pitchPerPx: 0.0035,
  /** at aim start the arc swings onto the nearest roamer this far (m) inside this half-cone (rad) ahead */
  autoM: 26,
  autoCone: 0.75,
  /** the dots of the arc, at this step (s) */
  dotStepS: 0.055,
  writeMs: 80,
  ringMs: 650,
});

const BONUS_TEXT: Readonly<Record<ThrowAwareness, string>> = {
  asleep: 'Asleep', behind: 'From behind', front: 'Unaware', alert: 'It sees you',
};

/** The pitch (rad) whose arc from a hand at height `y0` reaches (d m away, height `ty`): the lowest that does. Pure. */
export function pitchFor(d: number, y0: number, ty: number): number {
  let best: number = ORB_ARC.startPitch; let bestErr = Infinity;
  for (let i = 0; i <= 80; i++) {
    const p = ORB_ARC.minPitch + ((ORB_ARC.maxPitch - ORB_ARC.minPitch) * i) / 80;
    const vh = Math.cos(p) * ORB_ARC.speed;
    if (vh <= 0.01) continue;
    const t = d / vh;
    const y = y0 + Math.sin(p) * ORB_ARC.speed * t - 0.5 * ORB_ARC.gravity * t * t;
    const err = Math.abs(y - ty);
    if (err < bestErr - 0.05) { bestErr = err; best = p; }
  }
  return best;
}

/** The beats of one orb's sequence (ms from the throw). Pure. */
export interface SeqTimes {
  readonly flight: number;
  readonly pullEnd: number;
  readonly dropEnd: number;
  readonly shakesEnd: number;
  readonly end: number;
  readonly shown: number;
}

export function seqTimes(m: Pick<ServerMessageOf<'orbFlight'>, 't' | 'outcome' | 'shakes'>): SeqTimes {
  const flight = Math.round(m.t * 1000);
  if (m.outcome === 'missed') return { flight, pullEnd: flight, dropEnd: flight, shakesEnd: flight, end: flight + 1100, shown: 0 };
  if (m.outcome === 'tooStrong') return { flight, pullEnd: flight, dropEnd: flight, shakesEnd: flight, end: flight + 900, shown: 0 };
  const shown = Math.min(3, Math.max(0, m.shakes));
  const pullEnd = flight + CATCH_BEATS.pullMs;
  const dropEnd = pullEnd + CATCH_BEATS.dropMs;
  const shakesEnd = dropEnd + shown * CATCH_BEATS.shakeMs;
  return { flight, pullEnd, dropEnd, shakesEnd, end: shakesEnd + CATCH_BEATS.endMs, shown };
}

interface Seq {
  readonly m: ServerMessageOf<'orbFlight'>;
  readonly t0: number;
  readonly own: boolean;
  readonly times: SeqTimes;
  readonly color: string;
  readonly rim: readonly [number, number, number];
  /** the struck roamer where it stood, and its height (m) */
  readonly cx: number; readonly cy: number; readonly cz: number; readonly ch: number;
  readonly ground: number;
  /** beats already played (bit flags) */
  fired: number;
  /** the trainer moved during it: the camera is theirs again */
  released: boolean;
  lastTrail: number;
}

/** How high the orb bobs (m) while it pulls the creature in. */
const HOVER_M = 0.25;

const B = { flash: 1, land: 2, end: 4, done: 8, shake0: 16 } as const;
const smooth = (u: number): number => { const t = Math.min(1, Math.max(0, u)); return t * t * (3 - 2 * t); };

export class ThrowDirector {
  private active = false;
  private yaw = 0;
  private pitch: number = ORB_ARC.startPitch;
  private orbIdx = 0;
  private lastWrite = 0;
  private lastRing = 0;
  private written: AimView | null = null;
  private readonly seqs: Seq[] = [];
  /** the thrower's caught cards waiting for their sequence's end, by spawn id */
  private readonly cards = new Map<string, Omit<CatchCardView, 'at'>>();
  private readonly pose = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, spin: 0, open: 0, scale: 1 };
  private readonly cap: CapturePose = { x: 0, y: 0, z: 0, scale: 1, glow: 0, rim: [1, 1, 1], shown: true };
  private readonly p = { x: 0, y: 0, z: 0 };
  private readonly targets: OrbTarget[] = [];
  /** the thrower's camera stays over the shoulder until then (ms), along this view, to follow their orb */
  private followUntil = 0;
  private aimed: string | null = null;
  private readonly followView = { yaw: 0, pitch: 0 };

  constructor(private readonly d: ThrowDeps) {}

  get aiming(): boolean { return this.active; }
  /** The roamer the aim's arc meets now (null: none, or not aiming): a lead strike goes at it. */
  get aimedId(): string | null { return this.active ? this.aimed : null; }
  /** The aim's heading (movement convention): the body faces it while aiming. */
  get aimAngle(): number { return this.yaw; }

  /** The throw key went down: aim (or say why not). Returns the refusal, null when aiming. */
  start(): string | null {
    if (this.active) return null;
    const why = this.d.refusal();
    if (why !== null) return why;
    const bag = this.d.bag();
    if (bag.length === 0) return 'You have no orbs to throw.';
    if (this.orbIdx >= bag.length) this.orbIdx = 0;
    const me = this.d.player();
    this.yaw = me.angle;
    this.pitch = ORB_ARC.startPitch;
    // swing onto the nearest roamer ahead
    const fx = Math.sin(me.angle); const fz = Math.cos(me.angle);
    let best: RoamerInfo | null = null; let bestD = Infinity;
    for (const r of this.d.roamers()) {
      if (r.held) continue;
      const dx = r.x - me.x; const dz = r.z - me.z;
      const dist = Math.hypot(dx, dz);
      if (dist > AIM.autoM || dist < 0.5) continue;
      if ((dx * fx + dz * fz) / dist < Math.cos(AIM.autoCone)) continue;
      if (dist < bestD) { bestD = dist; best = r; }
    }
    if (best !== null) {
      this.yaw = Math.atan2(best.x - me.x, best.z - me.z);
      const g0 = this.d.ground(me.x, me.z);
      const gt = this.d.ground(best.x, best.z);
      this.pitch = pitchFor(bestD, g0 + ORB_ARC.handM, gt + orbBody(best.heightM).h * 0.5);
    }
    this.active = true;
    this.lastWrite = 0;
    return null;
  }

  /** The mouse moved while aiming (CSS px). */
  move(dx: number, dy: number): void {
    if (!this.active) return;
    this.yaw -= dx * AIM.yawPerPx;
    this.pitch = clampPitch(this.pitch - dy * AIM.pitchPerPx);
  }

  /** The next (1) or previous (-1) orb in the bag. */
  cycle(dir: 1 | -1): void {
    const n = this.d.bag().length;
    if (n === 0) return;
    this.orbIdx = (this.orbIdx + dir + n) % n;
    this.lastWrite = 0;
  }

  /** The throw key came up: throw. Returns whether an orb left the hand. */
  release(): boolean {
    if (!this.active) return false;
    // the camera stays over the shoulder to follow the orb (until its flight is known: `onFlight`)
    this.followView.yaw = this.yaw + Math.PI; this.followView.pitch = this.pitch;
    this.followUntil = performance.now() + 1500;
    this.end(true);
    const bag = this.d.bag();
    const orb = bag[this.orbIdx] ?? bag[0];
    if (orb === undefined || this.d.refusal() !== null) return false;
    this.d.sound('orb_throw');
    this.d.send(orb.id, this.yaw, clampPitch(this.pitch));
    return true;
  }

  /** Stops aiming without a throw (Esc, a right click, a battle). */
  cancel(): void {
    if (this.active) this.end();
  }

  private end(keepCamera = false): void {
    this.active = false;
    if (!keepCamera) { this.d.shoulder(null); this.followUntil = 0; }
    this.d.setAim(null);
    this.written = null;
  }

  /** An orb in the air (everyone near sees it). */
  onFlight(m: ServerMessageOf<'orbFlight'>, now: number): void {
    let cx = m.to.x; let cz = m.to.z; let ch = 1;
    if (m.spawnId !== '') {
      for (const r of this.d.roamers()) if (r.id === m.spawnId) { cx = r.x; cz = r.z; ch = r.heightM; break; }
    }
    const color = orbColor(m.orb);
    const own = m.by === this.d.selfId();
    // the thrower follows their orb over the shoulder through its flight and the pull-in
    if (own && !this.active) this.followUntil = now + seqTimes(m).pullEnd + (m.outcome === 'caught' || m.outcome === 'brokeFree' ? 0 : 500);
    this.seqs.push({
      m, t0: now, own, times: seqTimes(m), color, rim: rgbOf(color),
      cx, cy: this.d.ground(cx, cz), cz, ch, ground: this.d.ground(m.to.x, m.to.z), fired: 0, released: false, lastTrail: -1,
    });
  }

  /** The thrower's own result: a caught card waits for its sequence's end. */
  onResult(m: ServerMessageOf<'throwResult'>, orbName: string): void {
    if (m.outcome !== 'caught' || m.spawnId === '') return;
    this.cards.set(m.spawnId, {
      speciesId: m.speciesId, name: this.d.name(m.speciesId), level: m.level, isShiny: m.isShiny === true, isAlpha: m.isAlpha === true,
      placement: m.placement ?? null, newDex: m.newDex === true, orbName,
    });
    // no sequence for it (the flight went unseen): the card now
    if (!this.seqs.some((s) => s.m.spawnId === m.spawnId)) this.showCard(m.spawnId);
  }

  private showCard(spawnId: string): void {
    const c = this.cards.get(spawnId);
    if (c === undefined) return;
    this.cards.delete(spawnId);
    this.d.setCard({ ...c, at: performance.now() });
  }

  /** Every orb gone (a zone change, a battle). */
  clear(): void {
    for (const s of this.seqs) if (s.m.spawnId !== '') this.d.capture(s.m.spawnId, null);
    this.seqs.length = 0;
    this.cards.clear();
    this.cancel();
    this.d.watch(null);
    const o = this.d.orbs();
    if (o !== null) { o.begin(); o.commit(); }
  }

  /** Per frame. */
  frame(now: number): void {
    const o = this.d.orbs();
    if (o !== null) o.begin();
    if (this.active) this.frameAim(now, o);
    else if (this.followUntil > 0) {
      if (now < this.followUntil && !this.d.moving()) this.d.shoulder(this.followView);
      else { this.followUntil = 0; this.d.shoulder(null); }
    }
    let watching: Seq | null = null;
    for (let i = this.seqs.length - 1; i >= 0; i--) {
      const s = this.seqs[i]!;
      const e = now - s.t0;
      if (e >= s.times.end + 200) {
        if (s.m.spawnId !== '') this.d.capture(s.m.spawnId, null);
        if ((s.fired & B.end) === 0 && s.own) this.showCard(s.m.spawnId);
        this.seqs.splice(i, 1);
        continue;
      }
      this.frameSeq(s, e, o);
      if (s.own && !s.released && (s.m.outcome === 'caught' || s.m.outcome === 'brokeFree') && e >= s.times.flight) {
        if (this.d.moving()) s.released = true;
        else watching = s;
      }
    }
    this.d.watch(watching === null ? null : { x: watching.m.to.x, y: watching.ground, z: watching.m.to.z });
    if (o !== null) o.commit();
  }

  private frameAim(now: number, o: OrbPoser | null): void {
    const me = this.d.player();
    this.d.shoulder({ yaw: this.yaw + Math.PI, pitch: this.pitch });
    const from = { x: me.x, y: this.d.ground(me.x, me.z) + ORB_ARC.handM, z: me.z };
    const roamers = this.d.roamers();
    this.targets.length = 0;
    for (const r of roamers) {
      if (r.held || Math.hypot(r.x - me.x, r.z - me.z) > 40) continue;
      const b = orbBody(r.heightM);
      this.targets.push({ id: r.id, x: r.x, y: this.d.ground(r.x, r.z), z: r.z, r: b.r, h: b.h });
    }
    const hit = orbHit(from, this.yaw, this.pitch, this.targets, (x, z) => this.d.ground(x, z));
    const bag = this.d.bag();
    const orb = bag[this.orbIdx] ?? bag[0];
    let target: AimTarget | null = null;
    let hitRoamer: RoamerInfo | null = null;
    if (hit.kind === 'creature') for (const r of roamers) if (r.id === hit.id) { hitRoamer = r; break; }
    this.aimed = hitRoamer?.id ?? null;
    if (hitRoamer !== null && orb !== undefined) {
      const aw = throwAwareness(hitRoamer, me.x, me.z);
      const bonus = THROW_AWARENESS[aw];
      const tooStrong = hitRoamer.level > this.d.catchCap();
      target = {
        speciesId: hitRoamer.speciesId, name: this.d.name(hitRoamer.speciesId), level: hitRoamer.level, isShiny: hitRoamer.isShiny, isAlpha: hitRoamer.isAlpha,
        hp: hitRoamer.hp, chance: tooStrong ? 0 : this.d.odds(hitRoamer, orb.id, bonus), bonus: `${BONUS_TEXT[aw]} x${bonus}`, tooStrong,
      };
      if (now - this.lastRing >= AIM.ringMs) { this.lastRing = now; this.d.fx('aimRing', hitRoamer.x, this.d.ground(hitRoamer.x, hitRoamer.z) + 0.05, hitRoamer.z); }
    }
    // the dots up to where the arc ends, in the chance's colour (white with no target)
    if (o !== null) {
      const color = target === null ? '#ffffff' : target.tooStrong ? '#ff6a5a' : chanceBand(target.chance) === 'high' ? '#ffd85a' : chanceBand(target.chance) === 'mid' ? '#ffb347' : '#ffffff';
      const n = Math.max(1, Math.floor(hit.t / AIM.dotStepS));
      for (let k = 1; k <= n; k++) {
        orbAt(from, this.yaw, this.pitch, k * AIM.dotStepS, this.p);
        o.dot(this.p.x, this.p.y, this.p.z, 1 - (k / n) * 0.5, color);
      }
    }
    if (now - this.lastWrite >= AIM.writeMs) {
      this.lastWrite = now;
      const view: AimView = { orbId: orb?.id ?? '', orbName: orb?.name ?? 'No orbs', orbCount: orb?.count ?? 0, kinds: bag.length, target, blocked: this.d.refusal() ?? '' };
      if (!sameAim(view, this.written)) { this.written = view; this.d.setAim(view); }
    }
  }

  private frameSeq(s: Seq, e: number, o: OrbPoser | null): void {
    const m = s.m; const T = s.times; const P = this.pose;
    P.yaw = m.yaw; P.roll = 0; P.spin = 0; P.open = 0; P.scale = 1;
    const fire = (bit: number): boolean => { if ((s.fired & bit) !== 0) return false; s.fired |= bit; return true; };
    const struck = m.outcome === 'caught' || m.outcome === 'brokeFree';
    if (e < T.flight) {
      // in the air: the shared arc, spinning, a trail behind it
      orbAt(m.from, m.yaw, m.pitch, e / 1000, P);
      P.spin = (e / 1000) * 16;
      if (e - s.lastTrail >= 35) { s.lastTrail = e; this.d.fx('trail', P.x, P.y, P.z); }
      o?.pose(P, s.m.orb, this.d.ring?.(s.m.by) ?? '');
      return;
    }
    if (fire(B.flash)) {
      if (struck || m.outcome === 'tooStrong') this.d.fx('flash', m.to.x, m.to.y, m.to.z);
      else this.d.fx('thud', m.to.x, s.ground, m.to.z);
      if (struck) { this.d.fx('capture', s.cx, s.cy + s.ch * 0.4, s.cz); this.d.sound('orb_pull'); }
      if (m.outcome === 'missed') this.d.sound('orb_land');
      if (m.outcome === 'tooStrong') this.d.sound('orb_break');
    }
    if (m.outcome === 'missed') {
      // bounces twice along its way, rolls and fizzles
      const u = (e - T.flight) / (T.end - T.flight);
      const fx = Math.sin(m.yaw); const fz = Math.cos(m.yaw);
      const hop = u < 0.35 ? Math.sin((u / 0.35) * Math.PI) * 0.45 : u < 0.6 ? Math.sin(((u - 0.35) / 0.25) * Math.PI) * 0.15 : 0;
      P.x = m.to.x + fx * 1.4 * smooth(u); P.z = m.to.z + fz * 1.4 * smooth(u);
      P.y = this.d.ground(P.x, P.z) + 0.2 + hop;
      P.spin = u * 18;
      P.scale = u > 0.75 ? 1 - smooth((u - 0.75) / 0.25) : 1;
      o?.pose(P, s.m.orb, this.d.ring?.(s.m.by) ?? '');
      return;
    }
    if (m.outcome === 'tooStrong') {
      // knocked back toward the thrower, and gone
      const u = (e - T.flight) / (T.end - T.flight);
      const bx = -Math.sin(m.yaw); const bz = -Math.cos(m.yaw);
      P.x = m.to.x + bx * 2.2 * u; P.z = m.to.z + bz * 2.2 * u;
      P.y = m.to.y + Math.sin(u * Math.PI) * 1.2 - u * u * Math.max(0, m.to.y - this.d.ground(P.x, P.z));
      P.spin = -u * 20;
      P.scale = u > 0.7 ? 1 - smooth((u - 0.7) / 0.3) : 1;
      o?.pose(P, s.m.orb, this.d.ring?.(s.m.by) ?? '');
      return;
    }
    // struck: the pull-in
    const C = this.cap;
    if (e < T.pullEnd) {
      const u = (e - T.flight) / (T.pullEnd - T.flight);
      P.x = m.to.x; P.z = m.to.z; P.y = m.to.y + Math.sin(u * Math.PI) * HOVER_M;
      P.yaw = Math.atan2(s.cx - m.to.x, s.cz - m.to.z);
      P.open = u < 0.2 ? smooth(u / 0.2) : u > 0.82 ? 1 - smooth((u - 0.82) / 0.18) : 1;
      const k = smooth(Math.min(1, u / 0.85));
      C.x = s.cx + (m.to.x - s.cx) * k; C.z = s.cz + (m.to.z - s.cz) * k; C.y = s.cy + (m.to.y - 0.3 - s.cy) * k;
      C.scale = Math.max(0.02, 1 - k * 0.98); C.glow = Math.min(1, u * 3); C.rim = s.rim; C.shown = u < 0.86;
      if (m.spawnId !== '') this.d.capture(m.spawnId, C);
      o?.pose(P, s.m.orb, this.d.ring?.(s.m.by) ?? '');
      return;
    }
    if (m.spawnId !== '' && e < T.shakesEnd + 1) { C.shown = false; C.scale = 0.02; C.glow = 1; this.d.capture(m.spawnId, C); }
    if (e < T.dropEnd) {
      // drops to the ground and bounces once
      const u = (e - T.pullEnd) / (T.dropEnd - T.pullEnd);
      const top = m.to.y; const g = s.ground + 0.2;
      P.x = m.to.x; P.z = m.to.z;
      P.y = u < 0.55 ? top + (g - top) * (u / 0.55) * (u / 0.55) : g + Math.sin(((u - 0.55) / 0.45) * Math.PI) * 0.3;
      if (u >= 0.55 && fire(B.land)) { this.d.fx('click', P.x, g, P.z); this.d.sound('orb_land'); }
      o?.pose(P, s.m.orb, this.d.ring?.(s.m.by) ?? '');
      return;
    }
    P.x = m.to.x; P.z = m.to.z; P.y = s.ground + 0.2;
    if (e < T.shakesEnd) {
      const i = Math.floor((e - T.dropEnd) / CATCH_BEATS.shakeMs);
      const u = ((e - T.dropEnd) % CATCH_BEATS.shakeMs) / CATCH_BEATS.shakeMs;
      if (fire(B.shake0 << i)) { this.d.sound('orb_shake'); this.d.fx('click', P.x, P.y, P.z); }
      P.roll = u < 0.6 ? Math.sin((u / 0.6) * Math.PI * 2) * 0.5 * (i % 2 === 0 ? 1 : -1) : 0;
      o?.pose(P, s.m.orb, this.d.ring?.(s.m.by) ?? '');
      return;
    }
    const u = (e - T.shakesEnd) / CATCH_BEATS.endMs;
    if (m.outcome === 'caught') {
      if (fire(B.end)) {
        this.d.fx('caught', P.x, P.y + 0.2, P.z);
        this.d.sound('orb_catch');
        if (s.own) this.showCard(m.spawnId);
      }
      P.y += u < 0.25 ? Math.sin((u / 0.25) * Math.PI) * 0.35 : 0;
      P.scale = u > 0.7 ? 1 - smooth((u - 0.7) / 0.3) : 1;
      o?.pose(P, s.m.orb, this.d.ring?.(s.m.by) ?? '');
      return;
    }
    // broke free: the orb bursts open, the creature pops out big and settles
    if (fire(B.end)) { this.d.fx('burst', P.x, P.y + 0.2, P.z); this.d.sound('orb_break'); }
    P.open = 1; P.scale = 1 - smooth(u / 0.25);
    if (P.scale > 0.01) o?.pose(P, s.m.orb, this.d.ring?.(s.m.by) ?? '');
    if (m.spawnId !== '') {
      if (u < 0.5) {
        const k = u / 0.5;
        C.x = P.x; C.z = P.z; C.y = s.ground;
        C.scale = k < 0.6 ? 1.25 * smooth(k / 0.6) : 1.25 - 0.25 * smooth((k - 0.6) / 0.4);
        C.glow = 1 - k; C.rim = s.rim; C.shown = true;
        this.d.capture(m.spawnId, C);
      } else if (fire(B.done)) {
        this.d.capture(m.spawnId, null);
      }
    }
  }
}
