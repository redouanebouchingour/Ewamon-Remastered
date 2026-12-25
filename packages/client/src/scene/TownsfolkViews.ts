/**
 * Townsfolk (content `townsfolkFor`, client IMPLEMENTATION-NOTES "Towns that live"): draws what `folk/folk.ts` has them do with the
 * sculpted people of the actor pool, their small Ewamon at their heel and a broom for whoever sweeps. No nameplate, no collision for
 * the player, nothing the server knows of; `E` beside one opens the dialogue box with one line of their own.
 *
 * Cost: somebody outside the picture (or past `farM`) is hidden, which costs the pool no mixer step and no draw; only those near the lens
 * act (clips, a turning head). Whoever is indoors has no rig at all. In a battle those at the ring are left out, in a hall and in a cutscene
 * all of them; for a photo they stand.
 */
import { Frustum, Matrix4, Sphere, Vector3 } from 'three';
import type { Group } from 'three/webgpu';
import type { PerspectiveCamera } from 'three/webgpu';
import { TALE_POSTS, ambientFor, foosballClubIn, isOut, sinceLines, staticsFor, townsfolkFor, zonePlan } from '@ewa/content';
import type { Townsperson, ZoneDef } from '@ewa/content';
import { Broom } from '@ewa/render';
import type { CharacterPool } from '@ewa/render';
import { FolkSim } from './folk/folk';
import type { Folk, FolkWorld } from './folk/folk';
import { buildFolkMap } from './folk/paths';
import { makeInteractable } from './interaction';
import type { Interactable, InteractionTargets } from './interaction';
import { StandingCreature } from './standingCreature';
import type { StandingDeps } from './standingCreature';

export const FOLK_VIEW = Object.freeze({
  /** out at a time, by quality preset */
  max: { low: 5, medium: 7, high: 9 } as Readonly<Record<string, number>>,
  /** drawn within this (m), and with clips and looks within this (m) */
  farM: 62, actM: 24,
  /** a body's ball (m): its shadow reaches into the picture before it does */
  ballM: 2.6,
  /** E works this close (m) */
  talkM: 1.9,
  /** left out this close to the player's own battle (m) */
  battleM: 17,
  /** a pet's body has as many triangles as a person close by: past this it is not drawn (m) */
  petFarM: 32,
  /** the same three on the `low` preset: a draw costs an integrated GPU's machine about 0.1 ms of CPU, and every actor, mouth, pet and shadow is one */
  low: { farM: 46, actM: 13, petFarM: 18 },
  petM: 0.95, petSideM: 0.45,
});

/** The pool as the views use it. */
export type FolkActors = Pick<CharacterPool, 'spawn' | 'despawn' | 'setTransform' | 'setHidden' | 'setSceneClip' | 'setSceneLook' | 'setSceneFace' | 'clearScene' | 'wristOf' | 'heightOf' | 'groundAt' | 'has' | 'liveCount' | 'capacity' | 'material' | 'setHop' | 'preloadLooks'>;

export interface TownsfolkDeps {
  readonly parent: Group;
  readonly actors: FolkActors;
  readonly standing: StandingDeps;
  readonly targets: InteractionTargets;
  interactKey(): string;
  camera(): PerspectiveCamera;
  /** dry ground the player can walk on */
  passable(x: number, z: number): boolean;
  quality(): string;
  sound(id: string, x: number, y: number, z: number): void;
}

/** What World3D knows this frame. One object, written over every frame. */
export interface FolkFrame {
  hour: number; x: number; z: number;
  /** the player's own battle ring, NaN without one */
  battleX: number; battleZ: number;
  /** false in a hall, a cutscene, the arena */
  shown: boolean;
  /** photo mode */
  still: boolean;
  /** the dialogue's target, null when none is open */
  talking: string | null;
}

interface View {
  readonly f: Folk;
  readonly e: Interactable;
  readonly broom: Broom | null;
  readonly pet: StandingCreature | null;
  petX: number; petZ: number; petYaw: number; petIn: boolean;
  live: boolean;
  acts: boolean;
  clip: boolean;
  shown: boolean;
}

const _at = new Vector3(); const _up = new Vector3(); const _low = new Vector3(); const _m = new Matrix4(); const _f = new Frustum(); const _ball = new Sphere();

export class TownsfolkViews {
  private sim: FolkSim | null = null;
  private world: FolkWorld | null = null;
  private views: View[] = [];
  private room = 99;
  private lastX = Number.NaN; private lastZ = 0;
  private pace = 0;
  private t = 0;
  private hour = 12;
  private anvil: { x: number; y: number; z: number } | null = null;
  private anvilIn = 6;

  constructor(private readonly d: TownsfolkDeps) {}

  /**
   * While `zoneId` loads: the bodies of whoever will be out in it at some hour of the day, ready to act, so that nobody's first appearance or first
   * wave costs a frame of play.
   */
  preload(zoneId: string): Promise<void> {
    const rows = townsfolkFor(zoneId); const max = this.limit(); const looks = new Set<string>();
    for (let h = 0; h < 24; h += 3) rows.filter((t) => isOut(t.hours, h)).slice(0, max).forEach((t) => looks.add(t.look));
    return looks.size === 0 ? Promise.resolve() : this.d.actors.preloadLooks([...looks], true);
  }

  /** The loaded zone (null: none). The first `frame` puts its people in it. */
  onZone(z: ZoneDef | null): void {
    this.clear();
    if (z !== null && townsfolkFor(z.id).length > 0) this.next = z;
  }
  /** the zone whose people the next frame places: by then every gate and set piece of it stands (the walking graph goes round them) */
  private next: ZoneDef | null = null;

  /** Its people stand about at once, as if they had been all along. (x, z) = the player. */
  private people(z: ZoneDef, hour: number, x: number, zz: number): void {
    const rows = townsfolkFor(z.id);
    const plan = zonePlan(z.id);
    const club = foosballClubIn(z.id);
    const standing = [...z.npcs, ...z.trainers, ...z.warps, ...z.items, ...z.lore, ...staticsFor(z.id), ...ambientFor(z.id), ...TALE_POSTS.filter((t) => t.zoneId === z.id), ...(club === null ? [] : [club.table, ...club.players])];
    const map = buildFolkMap(plan, (a, b) => this.d.passable(a, b), standing);
    if (map === null) return;
    this.hour = hour;
    const world: FolkWorld = {
      map, passable: (a, b) => this.d.passable(a, b), hour, px: x, pz: zz, pace: 0, rings: [], still: false,
      unseen: (a, b) => { _ball.center.set(a, this.d.actors.groundAt(a, b) + 0.9, b); _ball.radius = FOLK_VIEW.ballM; return !_f.intersectsSphere(_ball) || Math.hypot(a - this.lastX, b - this.lastZ) > FOLK_VIEW.farM; },
    };
    this.world = world;
    this.sim = new FolkSim(world, z.layoutSeed ^ 0x70111);
    this.sim.setLimit(this.limit());
    this.lastX = Number.NaN;
    for (const who of rows) this.views.push(this.make(this.sim.add(who)));
    // the smithies are heard at work
    const forge = z.biome === 'cinder' || z.biome === 'forge' ? plan.buildings.find((b) => b.kind === 'gym') : undefined;
    this.anvil = forge === undefined ? null : { x: forge.x, y: this.d.actors.groundAt(forge.x, forge.z) + 1, z: forge.z };
  }

  /** Rigs the pool has left for them (other players come first). */
  setRoom(n: number): void { this.room = n; this.sim?.setLimit(this.limit()); }
  /** The most rigs they take now: World3D keeps them out of the other players' share. */
  get reserve(): number { return this.sim === null ? 0 : Math.min(this.limit(), this.views.length); }
  private limit(): number { return Math.max(0, Math.min(this.room, FOLK_VIEW.max[this.d.quality()] ?? 7)); }

  /** 2 Hz: other people's battles (nobody walks through them), and the pets' cards. */
  rings(visit: (add: (x: number, z: number) => void) => void): void {
    const w = this.world;
    if (w === null) return;
    w.rings.length = 0;
    visit((x, z) => { w.rings.push(x, z); });
    // a pet drawn as a card binds its sprites when it comes near
    for (const v of this.views) v.pet?.setViewer(w.px, w.pz);
  }

  /** Those near a dancer hop along (`setHop`), like the villagers. */
  dance(x: number, z: number, r: number, ms: number): void { for (const v of this.views) if (v.shown && v.f.state !== 'sit' && Math.hypot(v.f.x - x, v.f.z - z) <= r) this.d.actors.setHop(v.f.who.id, ms); }

  /** The line somebody says to the player, who gets their attention; null when `id` is nobody of theirs. */
  talk(id: string, flags?: ReadonlySet<string>): { readonly speaker: string; readonly line: string } | null {
    const v = this.views.find((q) => q.f.who.id === id);
    if (v === undefined || this.sim === null) return null;
    this.sim.hold(v.f, true);
    const s = v.f.who.speaker;
    return { speaker: s.charAt(0).toUpperCase() + s.slice(1), line: lineOf(v.f.who, this.hour, v.f.lineN++, flags) };
  }

  /** Per frame; allocates nothing. */
  frame(dtMs: number, s: FolkFrame): void {
    if (this.next !== null) { const z = this.next; this.next = null; this.people(z, s.hour, s.x, s.z); }
    const sim = this.sim; const w = this.world;
    if (sim === null || w === null) return;
    const dt = Math.min(0.1, Math.max(0, dtMs / 1000));
    this.t += dt; this.hour = s.hour;
    if (!s.shown) { for (let i = 0; i < this.views.length; i++) this.hide(this.views[i]!); this.lastX = Number.NaN; return; }
    if (Number.isFinite(this.lastX) && dt > 0) this.pace += (Math.min(9, Math.hypot(s.x - this.lastX, s.z - this.lastZ) / dt) - this.pace) * (1 - Math.exp(-dt * 8));
    this.lastX = s.x; this.lastZ = s.z;
    w.hour = s.hour; w.px = s.x; w.pz = s.z; w.pace = this.pace; w.still = s.still;
    sim.step(dt);
    const cam = this.d.camera();
    _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (let i = 0; i < this.views.length; i++) this.draw(this.views[i]!, dt, s, cam);
    if (this.anvil !== null && !s.still) {
      this.anvilIn -= dt;
      if (this.anvilIn <= 0) {
        // four blows, then a pause; nobody works iron at night
        this.blow = (this.blow + 1) % 5; this.anvilIn = this.blow === 4 ? 9 + ((this.t * 7.3) % 11) : 0.85;
        if (this.blow < 4 && s.hour > 7 && s.hour < 18.5 && Math.hypot(this.anvil.x - s.x, this.anvil.z - s.z) < 45) this.d.sound('anvil_strike', this.anvil.x, this.anvil.y, this.anvil.z);
      }
    }
  }
  private blow = 0;

  clear(): void {
    for (const v of this.views) { this.gone(v); this.d.targets.removeDynamic(v.e.id); v.broom?.dispose(); v.pet?.dispose(); }
    this.next = null; this.views = []; this.sim = null; this.world = null; this.anvil = null;
  }

  /** Who is out, what they do and whether they are drawn (tests, the dev handle). */
  list(): { readonly id: string; readonly state: string; readonly x: number; readonly z: number; readonly shown: boolean; readonly clip: string | null }[] {
    return this.views.map((v) => ({ id: v.f.who.id, state: v.f.state, x: v.f.x, z: v.f.z, shown: v.shown, clip: v.f.clip }));
  }

  // ---- one of them ----

  private make(f: Folk): View {
    const e = makeInteractable(f.who.id, 'npc', f.x, f.z, 'Talk to', f.who.speaker, this.d.interactKey(), FOLK_VIEW.talkM);
    e.enabled = false;
    this.d.targets.addDynamic(e);
    const broom = f.who.habits.includes('sweep') ? new Broom(this.d.actors.material) : null;
    if (broom !== null) this.d.parent.add(broom.object);
    const pet = f.who.pet === undefined ? null : new StandingCreature(this.d.standing, f.who.pet, `${f.who.id}:pet`, f.x, f.z, 0);
    pet?.setShown(false);
    return { f, e, broom, pet, petX: f.x, petZ: f.z, petYaw: 0, petIn: true, live: false, acts: false, clip: false, shown: false };
  }

  private draw(v: View, dt: number, s: FolkFrame, cam: PerspectiveCamera): void {
    const f = v.f; const a = this.d.actors; const id = f.who.id;
    if (f.state === 'in') { if (v.live) { this.door(f); this.gone(v); } return; }
    if (!v.live) {
      // the last rigs are for people who matter more
      if (a.liveCount >= a.capacity - 2) return;
      a.spawn(id, { look: f.who.look, name: '', guildTag: '', isLocal: false });
      v.live = true; v.petIn = true;
      if (f.state === 'out') this.door(f);
    }
    const y = a.groundAt(f.x, f.z);
    _ball.center.set(f.x, y + 0.9, f.z); _ball.radius = FOLK_VIEW.ballM;
    const far = cam.position.distanceTo(_ball.center);
    const ring = Math.hypot(f.x - s.battleX, f.z - s.battleZ) < FOLK_VIEW.battleM;   // NaN: no battle, never near
    const reach = this.d.quality() === 'low' ? FOLK_VIEW.low : FOLK_VIEW;
    const shown = !ring && far < reach.farM && _f.intersectsSphere(_ball);
    a.setTransform(id, f.x, f.z, f.yaw, f.speed > 0.2, false);
    a.setHidden(id, !shown, true);
    v.shown = shown;
    v.e.x = f.x; v.e.z = f.z;
    v.e.enabled = shown && f.state !== 'out' && f.state !== 'enter' && !s.still && Number.isNaN(s.battleX) && Math.hypot(f.x - s.x, f.z - s.z) < 2.4 && !this.storyNear(s.x, s.z);
    if (f.held !== (s.talking === id)) this.sim!.hold(f, s.talking === id);
    // who sits or sweeps does so at any distance; the rest is for those near the lens
    if (shown && (far < reach.actM || f.clip === 'bench' || f.clip === 'sweep')) this.act(v, s, far < reach.actM); else this.rest(v);
    if (v.broom !== null) this.sweep(v, shown, y);
    if (v.pet !== null) this.heel(v, shown && far < reach.petFarM, dt, s.still);
  }

  /** Somebody of the story within reach keeps the prompt. */
  private storyNear(x: number, z: number): boolean {
    const l = this.d.targets.staticEntries();
    for (let i = 0; i < l.length; i++) { const e = l[i]!; if (e.enabled && Math.hypot(e.x - x, e.z - z) <= e.range) return true; }
    return false;
  }

  private act(v: View, s: FolkFrame, near: boolean): void {
    const f = v.f; const a = this.d.actors; const id = f.who.id;
    if (f.clip !== null) { a.setSceneClip(id, f.clip, f.clipT, f.clipLoop); v.clip = true; v.acts = true; } else if (v.clip) { a.setSceneClip(id, null, 0, false); v.clip = false; }
    if (!near) return;
    const mate = f.look === 2 ? this.views[f.mate]?.f : undefined;
    if (f.look === 1) { a.setSceneLook(id, _at.set(s.x, a.groundAt(s.x, s.z) + 1.4, s.z)); v.acts = true; } else if (mate !== undefined) { a.setSceneLook(id, _at.set(mate.x, a.groundAt(mate.x, mate.z) + (mate.state === 'sit' ? 1.05 : (a.heightOf(mate.who.id) ?? 1.6) * 0.82), mate.z)); v.acts = true; } else if (v.acts) a.setSceneLook(id, null);
    if (f.speaks && f.state === 'chat') a.setSceneFace(id, 'neutral', Math.max(0, Math.sin(this.t * 11 + f.i) * 0.5 + Math.sin(this.t * 6.3 + f.i * 2) * 0.35));
    else if (v.acts) a.setSceneFace(id, f.glad ? 'glad' : 'neutral', 0);
    if (v.acts && f.clip === null && f.look === 0) this.rest(v);
  }
  private rest(v: View): void {
    if (!v.acts) return;
    this.d.actors.clearScene(v.f.who.id);
    v.acts = false; v.clip = false;
  }

  /** The broom through both hands at work, over the shoulder on the way; put by on a bench. */
  private sweep(v: View, shown: boolean, y: number): void {
    const b = v.broom!; const f = v.f; const a = this.d.actors; const id = f.who.id;
    const on = shown && f.clip !== 'bench' && a.wristOf(id, false, _up);
    b.object.visible = on;
    if (!on) return;
    if (f.clip === 'sweep' && f.clipT > 0.15 && a.wristOf(id, true, _low)) b.hold(_up, _low, y, f.yaw);
    else b.carry(_up, f.yaw);
  }

  /** The small one trots a step behind them, and sits by when they stop. */
  private heel(v: View, shown: boolean, dt: number, still: boolean): void {
    const f = v.f; const p = v.pet!;
    const tx = f.x - Math.sin(f.yaw) * FOLK_VIEW.petM - Math.cos(f.yaw) * FOLK_VIEW.petSideM; const tz = f.z - Math.cos(f.yaw) * FOLK_VIEW.petM + Math.sin(f.yaw) * FOLK_VIEW.petSideM;
    if (v.petIn || Math.hypot(tx - v.petX, tz - v.petZ) > 6) { v.petX = tx; v.petZ = tz; v.petYaw = f.yaw; v.petIn = false; }
    const dx = tx - v.petX; const dz = tz - v.petZ; const d = Math.hypot(dx, dz);
    // it does not run round them when they only turn on the spot
    if (!still && d > (f.speed > 0.2 ? 0.12 : 0.9)) {
      const s = Math.min(d, (f.who.pace + Math.max(0, d - 0.3) * 1.6) * dt); v.petX += (dx / d) * s; v.petZ += (dz / d) * s;
      const to = Math.atan2(dx, dz); const off = Math.atan2(Math.sin(to - v.petYaw), Math.cos(to - v.petYaw)); v.petYaw += off * Math.min(1, dt * 7);
    }
    const on = shown && f.state !== 'out' && f.state !== 'enter';
    if (p.isShown !== on) p.setShown(on);
    p.bb?.setRigAwake(on);
    if (on) p.moveTo(v.petX, v.petZ, v.petYaw);
  }

  private door(f: Folk): void { if (this.world !== null && Math.hypot(f.x - this.world.px, f.z - this.world.pz) < 16 && this.world.map.doors.length > 0) this.d.sound(f.state === 'in' ? 'door_close' : 'door_open', f.x, this.d.actors.groundAt(f.x, f.z) + 1, f.z); }

  private hide(v: View): void {
    v.e.enabled = false; v.shown = false;
    if (v.live) this.d.actors.setHidden(v.f.who.id, true, true);
    if (v.broom !== null) v.broom.object.visible = false;
    if (v.pet?.isShown === true) { v.pet.setShown(false); v.pet.bb?.setRigAwake(false); }
    this.rest(v);
  }
  private gone(v: View): void {
    this.hide(v);
    if (v.live) this.d.actors.despawn(v.f.who.id);
    v.live = false;
  }
}

/** What they say the `n`th time: what they make of something this trainer did (`since`), else after dark their late lines, if they have any. Pure. */
export function lineOf(who: Townsperson, hour: number, n: number, flags?: ReadonlySet<string>): string {
  const l = (flags === undefined ? null : sinceLines(who, flags)) ?? (who.late !== undefined && (hour >= 18.8 || hour < 6.2) ? who.late : who.lines);
  return l[n % l.length]!;
}
