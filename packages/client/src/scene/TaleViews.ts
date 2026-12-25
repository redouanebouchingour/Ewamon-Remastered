/**
 * The side stories in the world (content `data/tales.ts`, SPEC §3.35): who and what of them stands in the zone for this player's flags, and `E` beside it.
 *
 * People are actors of the pool (no nameplate, nobody walks into the player), creatures `StandingCreature`s, things `TaleThing`s. A post that comes or goes
 * waits until nobody is talking, so nobody is gone in the middle of their own sentence; a person whose next post is in the same zone (`who`) walks to it.
 *
 * A row with `still` asks for nothing: the trainer sits down, the client says when it begins and when it is over, and the server, which looked at its own
 * clock and at where they stayed, writes the step. A step of the player ends it, and it can be begun again.
 */
import { Frustum, Matrix4, Sphere, Vector3 } from 'three';
import type { Group, PerspectiveCamera } from 'three/webgpu';
import { TALE_POSTS, TALE_ZONES, taleLine, talePosts, taleTalk, zonePlan } from '@ewa/content';
import type { TalePost, TaleTalk, ZoneDef } from '@ewa/content';
import { TaleThing } from '@ewa/render';
import type { TaleThingKind } from '@ewa/render';
import type { FolkActors } from './TownsfolkViews';
import { makeInteractable } from './interaction';
import type { Interactable, InteractionTargets } from './interaction';
import { StandingCreature } from './standingCreature';
import type { StandingDeps } from './standingCreature';

export const TALE_VIEW = Object.freeze({
  /** drawn within this, looks at the player within this, turns to who speaks (m) */
  farM: 60, lookM: 4.5,
  walkMps: 1.05,
  /** a player who moved this far has got up (m), and the server is asked this much later than it wants (ms) */
  stillM: 0.4, lateMs: 500,
  /** the player's own Ewamon steps this far back from whoever is spoken to (m) */
  asideM: 1.9,
  /** left out this close to the player's own battle (m) */
  battleM: 17,
  /** the bench clip, once they are down (s); how far before its middle somebody sits (m) */
  benchS: 1.4, benchM: 0.36,
});

export interface TaleDeps {
  readonly parent: Group;
  readonly actors: FolkActors;
  readonly standing: StandingDeps;
  readonly targets: InteractionTargets;
  interactKey(): string;
  camera(): PerspectiveCamera;
  selfId(): string;
  flags(): ReadonlySet<string>;
  /** the Ewamon in front, by name; null = none */
  partner(): string | null;
  cry(species: string, x: number, y: number, z: number): void;
  notice(text: string, ms?: number): void;
  quiet(): void;
  /** dry ground somebody can stand on */
  passable(x: number, z: number): boolean;
  /** the one that walks along goes to (x, z) and stays there; null = it follows again */
  partnerAt(at: { readonly x: number; readonly z: number; readonly yaw: number } | null): void;
  /** the server takes a step at `id` */
  send(id: string): void;
  open(d: { readonly speaker: string; readonly lines: readonly string[]; readonly targetId: string }): void;
}

export interface TaleFrame {
  hour: number; x: number; z: number; moving: boolean;
  battleX: number; battleZ: number;
  shown: boolean;
  /** the dialogue's target, null when none is open */
  talking: string | null;
}

interface View {
  readonly p: TalePost;
  readonly key: string;
  readonly e: Interactable | null;
  readonly c: StandingCreature | null;
  readonly t: TaleThing | null;
  x: number; z: number; yaw: number;
  /** still to walk, the last one its place */
  way: (readonly [number, number])[];
  live: boolean;
  shown: boolean;
  calledAt: number;
}

const _at = new Vector3(); const _m = new Matrix4(); const _f = new Frustum(); const _ball = new Sphere();
const turn = (a: number, b: number, k: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
/** Where the partner goes when a step speaks of it: from the player's feet, this far toward the post (m). */
const BESIDE: Readonly<Record<string, 'before' | 'beside'>> = { 'tale:over.shore': 'before', 'tale:over.murmink': 'beside' };

export class TaleViews {
  private zoneId: string | null = null;
  private views: View[] = [];
  private seen = '';
  /** the flags may have changed since the last look, and whether it was dark then: who stands here is worked out on a change, not per frame */
  private stale = true;
  private dark = false;
  private t = 0;
  private quietRow: { readonly row: TaleTalk; readonly post: TalePost; s: number; next: number; readonly x: number; readonly z: number } | null = null;
  private held = false;

  constructor(private readonly d: TaleDeps) {}

  onZone(z: ZoneDef | null): void {
    this.clear();
    this.zoneId = z !== null && TALE_ZONES.has(z.id) ? z.id : null;
  }

  /** The player's progression changed: the next frame in which nobody is talking looks again. */
  refresh(): void { this.stale = true; }

  /** The player sits, and nothing is asked of them. */
  get sitting(): boolean { return this.quietRow !== null; }
  /** Which way the sitting player looks, null when they do not sit. */
  get facing(): number | null { const q = this.quietRow; return q === null ? null : q.post.yaw; }

  clear(): void {
    this.getUp();
    this.letGo();
    for (const v of this.views) this.gone(v);
    this.views = []; this.seen = ''; this.stale = true; this.zoneId = null;
  }

  /** `E` beside one of theirs: true when it was. */
  activate(id: string): boolean {
    const v = this.views.find((q) => q.p.id === id);
    if (v === undefined) return false;
    if (this.quietRow !== null) return true;
    const row = taleTalk(id, this.d.flags());
    if (row === null) return true;
    if (row.still !== undefined) { this.quietRow = { row, post: v.p, s: 0, next: 0, x: Number.NaN, z: 0 }; this.d.send(id); return true; }
    // the step first: whatever a picture or a sound does, what was done is done
    if (row.sets !== null) this.d.send(id);
    this.speak(v.p, row);
    return true;
  }

  private speak(p: TalePost, row: TaleTalk): void {
    this.d.quiet();
    this.d.open({ speaker: p.name, lines: row.lines.map((l) => taleLine(l, this.d.partner())), targetId: p.id });
    if (p.kind === 'creature') this.d.cry(p.model, p.x, this.d.actors.groundAt(p.x, p.z) + 0.5, p.z);
    const at = BESIDE[p.id];
    if (at === undefined || row.sets === null && at === 'before') { this.aside(p); return; }
    // before the player's feet, across the way; or next to what was found
    const v = this.views.find((q) => q.p === p)!;
    const dx = v.x - this.px; const dz = v.z - this.pz; const l = Math.hypot(dx, dz) || 1;
    const to = at === 'before' ? { x: this.px, z: this.pz - 1.1, yaw: Math.PI + 1.9 } : { x: v.x - (dx / l) * 0.4 + (dz / l) * 1.1, z: v.z - (dz / l) * 0.4 - (dx / l) * 1.1, yaw: Math.atan2(dx, dz) - 0.8 };
    this.d.partnerAt(to);
    this.held = true;
  }
  /** Whoever speaks is to be seen: the player's own steps back behind them, and looks on from there. */
  private aside(p: TalePost): void {
    const v = this.views.find((q) => q.p === p);
    if (v === undefined || p.kind === 'thing') return;
    const yaw = Math.atan2(v.x - this.px, v.z - this.pz);
    for (const turn of [2.5, -2.5, Math.PI]) {
      const x = this.px + Math.sin(yaw + turn) * TALE_VIEW.asideM; const z = this.pz + Math.cos(yaw + turn) * TALE_VIEW.asideM;
      if (!this.d.passable(x, z)) continue;
      this.d.partnerAt({ x, z, yaw }); this.held = true;
      return;
    }
  }
  private px = 0; private pz = 0;

  private letGo(): void { if (this.held) { this.held = false; this.d.partnerAt(null); } }
  private getUp(): void { if (this.quietRow !== null) { this.quietRow = null; this.d.actors.clearScene(this.d.selfId()); } }

  /** Per rendered frame; reads the flags only after `refresh()`, at dusk and at dawn. */
  frame(dtMs: number, s: TaleFrame): void {
    if (this.zoneId === null) return;
    const dt = Math.min(0.1, Math.max(0, dtMs / 1000));
    this.t += dt; this.px = s.x; this.pz = s.z;
    if (s.talking === null) {
      const night = s.hour < 6 || s.hour >= 18;
      if (this.stale || night !== this.dark) { this.stale = false; this.dark = night; this.sync(night); }
      if (s.moving) this.letGo();
    }
    this.stepQuiet(dt, s);
    const cam = this.d.camera();
    _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (let i = 0; i < this.views.length; i++) this.draw(this.views[i]!, dt, s, cam);
  }

  /** 2 Hz: cards and bodies of the creatures by how near the player is, and voices that carry. */
  setViewer(x: number, z: number): void {
    for (const v of this.views) {
      v.c?.setViewer(x, z);
      const c = v.p.call;
      if (c === undefined || this.t - v.calledAt < c[1] || this.quietRow !== null || !v.shown || Math.hypot(v.x - x, v.z - z) > c[0] || Math.hypot(v.x - x, v.z - z) < 4) continue;
      v.calledAt = this.t;
      this.d.notice(c[2]);
    }
  }

  private sync(night: boolean): void {
    const want = talePosts(this.zoneId!, this.d.flags(), night);
    const seen = want.map((p) => p.id).join();
    if (seen === this.seen) return;
    const first = this.seen === '';
    this.seen = seen;
    const old = this.views;
    this.views = want.map((p) => {
      const same = old.find((v) => v.p === p);
      if (same !== undefined) return same;
      const from = p.who === undefined ? undefined : old.find((v) => v.p.who === p.who);
      return this.make(p, first || from === undefined ? null : from);
    });
    // whoever walks on keeps their body: the new view took it over
    for (const v of old) if (!this.views.includes(v)) { if (this.views.some((n) => n.key === v.key)) { if (v.e !== null) this.d.targets.removeDynamic(v.e.id); } else this.gone(v); }
  }

  private make(p: TalePost, from: View | null): View {
    const e = p.prompt === null ? null : makeInteractable(p.id, 'npc', p.x, p.z, p.prompt[0], p.prompt[1], this.d.interactKey());
    if (e !== null) this.d.targets.addDynamic(e);
    const y = this.d.actors.groundAt(p.x, p.z);
    const c = p.kind === 'creature' ? new StandingCreature(this.d.standing, p.model, p.id, p.x, p.z, p.yaw) : null;
    c?.setViewer(this.px, this.pz);
    const t = p.kind === 'thing' ? new TaleThing(p.model as TaleThingKind, this.d.actors.material) : null;
    if (t !== null) { t.object.position.set(p.x, y, p.z); t.object.rotation.y = p.yaw; this.d.parent.add(t.object); }
    let x = p.x; let z = p.z; let yaw = p.yaw;
    if (p.pose === 'bench') {
      const b = zonePlan(p.zoneId).props.find((q) => q.kind === 'bench' && Math.hypot(q.x - p.x, q.z - p.z) < 0.5);
      if (b !== undefined) { yaw = b.yaw; x = b.x + Math.sin(yaw) * TALE_VIEW.benchM; z = b.z + Math.cos(yaw) * TALE_VIEW.benchM; }
    }
    const way: (readonly [number, number])[] = from === null ? [] : [...(p.via ?? []), [x, z]];
    return { p, key: p.who ?? p.id, e, c, t, x: from?.x ?? x, z: from?.z ?? z, yaw: from?.yaw ?? yaw, way, live: from?.live ?? false, shown: from?.shown ?? false, calledAt: -1e9 };
  }

  private stepQuiet(dt: number, s: TaleFrame): void {
    const q = this.quietRow;
    if (q === null) return;
    if (Number.isNaN(q.x)) { this.quietRow = { ...q, x: s.x, z: s.z }; return; }
    const still = q.row.still!;
    if (s.moving || Math.hypot(s.x - q.x, s.z - q.z) > TALE_VIEW.stillM || !s.shown || !Number.isNaN(s.battleX)) { this.getUp(); this.d.notice(still.broke); return; }
    q.s += dt;
    this.d.actors.setSceneClip(this.d.selfId(), 'sit', q.s, true);
    const n = still.notice[q.next];
    if (n !== undefined && q.s >= n[0]) { q.next++; this.d.notice(n[1], 6500); }
    if (q.s * 1000 < still.s * 1000 + TALE_VIEW.lateMs) return;
    this.getUp();
    this.d.send(q.post.id);
    this.speak(q.post, q.row);
  }

  private draw(v: View, dt: number, s: TaleFrame, cam: PerspectiveCamera): void {
    const near = Math.hypot(v.x - s.x, v.z - s.z);
    const ring = Math.hypot(v.x - s.battleX, v.z - s.battleZ) < TALE_VIEW.battleM;   // NaN: no battle, never near
    const y = this.d.actors.groundAt(v.x, v.z);
    _ball.center.set(v.x, y + 0.9, v.z); _ball.radius = 2.6;
    const out = s.shown && !ring && cam.position.distanceTo(_ball.center) < TALE_VIEW.farM;
    const shown = out && _f.intersectsSphere(_ball);
    if (v.e !== null) {
      v.e.enabled = out && this.quietRow === null && v.way.length === 0 && Number.isNaN(s.battleX);
      // on a bench or in the water's edge the prompt is where the player stands before it
      v.e.x = v.p.x; v.e.z = v.p.z;
    }
    if (v.t !== null) { v.t.object.visible = out; v.shown = out; return; }
    if (v.c !== null) { if (v.c.isShown !== out) v.c.setShown(out); v.shown = out; return; }
    if (v.p.kind === 'spot') { v.shown = out; return; }
    this.person(v, dt, s, near, shown);
  }

  private person(v: View, dt: number, s: TaleFrame, near: number, shown: boolean): void {
    const a = this.d.actors; const id = `tale:who:${v.key}`;
    if (!v.live) {
      if (a.liveCount >= a.capacity - 1) return;
      a.spawn(id, { look: v.p.model, name: '', guildTag: '', isLocal: false });
      v.live = true;
    }
    let walks = false;
    const to = v.way[0];
    if (to !== undefined && s.shown) {
      const dx = to[0] - v.x; const dz = to[1] - v.z; const d = Math.hypot(dx, dz);
      if (d < 0.08) { v.way.shift(); if (v.way.length === 0) { v.x = to[0]; v.z = to[1]; } } else {
        const k = Math.min(d, TALE_VIEW.walkMps * dt) / d; v.x += dx * k; v.z += dz * k; v.yaw = turn(v.yaw, Math.atan2(dx, dz), Math.min(1, dt * 6)); walks = true;
      }
    } else if (s.talking === v.p.id && v.p.pose === undefined) v.yaw = turn(v.yaw, Math.atan2(s.x - v.x, s.z - v.z), Math.min(1, dt * 5));
    else if (v.p.pose !== 'bench') v.yaw = turn(v.yaw, v.p.yaw, Math.min(1, dt * 3));
    a.setTransform(id, v.x, v.z, v.yaw, walks, false);
    a.setHidden(id, !shown, true);
    v.shown = shown;
    if (!shown) return;
    if (v.p.pose !== undefined && !walks && v.way.length === 0) a.setSceneClip(id, v.p.pose, v.p.pose === 'bench' ? TALE_VIEW.benchS + (this.t % 5) : this.t, v.p.pose === 'sit');
    else a.setSceneClip(id, null, 0, false);
    const looks = near < TALE_VIEW.lookM && v.way.length === 0;
    a.setSceneLook(id, looks ? _at.set(s.x, a.groundAt(s.x, s.z) + 1.4, s.z) : null);
    a.setSceneFace(id, 'neutral', s.talking === v.p.id ? Math.max(0, Math.sin(this.t * 11) * 0.5 + Math.sin(this.t * 6.3) * 0.35) : 0);
  }

  private gone(v: View): void {
    if (v.e !== null) this.d.targets.removeDynamic(v.e.id);
    v.c?.dispose(); v.t?.dispose();
    if (v.live) this.d.actors.despawn(`tale:who:${v.key}`);
    v.live = false;
  }

  /** The bodies the zone's stories wear, before anybody meets them. */
  preload(zoneId: string): Promise<void> {
    const looks = [...new Set(TALE_POSTS.filter((p) => p.zoneId === zoneId && p.kind === 'person').map((p) => p.model))];
    return looks.length === 0 ? Promise.resolve() : this.d.actors.preloadLooks(looks, true);
  }

  /** How many bodies they take of the pool now. */
  get reserve(): number { return this.views.reduce((n, v) => n + (v.p.kind === 'person' ? 1 : 0), 0); }

  list(): { readonly id: string; readonly x: number; readonly z: number; readonly shown: boolean; readonly way: number }[] { return this.views.map((v) => ({ id: v.p.id, x: v.x, z: v.z, shown: v.shown, way: v.way.length })); }
}
