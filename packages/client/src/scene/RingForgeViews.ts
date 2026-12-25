/**
 * The ring anvil of Cinderhold, the client side (SPEC §3.31, §20.4.18): the place at the end of the lava jetty, the rail, `E` at both, and the work. Every act goes to the
 * server and is shown when it answers: a breath squeezes the bellows and the coals flare, a blow swings the hammer (left and right for the three places in the
 * middle), water steams. Acts that come faster than the hammer queue up and it swings faster. The lead stands behind the bellows for as long as it lasts, and the lens
 * comes in over the lava from the side that shows the iron and both of them.
 *
 * Pure of the DOM; World3D hands in the renderer's parts.
 */
import { Vector3 } from 'three/webgpu';
import { OLD_RING, RING_FLAGS, RING_FORGE, ringDone, ringJobs, ringOrder } from '@ewa/content';
import type { RingMark, RingWork, ZoneDef } from '@ewa/content';
import type { ClientPayload, RingForgeEvent } from '@ewa/protocol';
import type { OrbRingLook, RingForgeSpot } from '@ewa/render';
import { blowSound, breathSound, quenchSound } from '../audio/craftSound';
import type { PlayOpts } from '../audio/playOpts';
import { NO_RING, setRingForgeActions, useRingForgeStore } from '../state/ringForge';
import { makeInteractable } from './interaction';
import type { Interactable, InteractionTargets } from './interaction';

export const ANVIL_ID = 'ring:anvil';
export const RAIL_ID = 'ring:rail';

export const RING_VIEW = Object.freeze({
  /** a swing lands this far into it (s), and lasts this long; at most this much faster when more is waiting */
  hitS: 0.46, swingS: 0.72, hurry: 1.9,
  /** the coals and the iron answer a breath after this long (s); a breath and a bucket last this long */
  gustS: 0.3, breathS: 0.75, waterS: 0.6,
  /** the coals with nobody at them, once the old ring is done; at work, cold; and what a degree adds */
  embers: 0.34, stoked: 0.42, degree: 0.13,
  /** the lens over the lava: where from, on what (m from the anvil, over the deck), its angle, how it comes and goes (ms) */
  cam: Object.freeze({ x: 1.85, y: 2.25, z: 3.15, lookX: -1.1, lookY: 0.68, lookZ: -0.75, fov: 41, inMs: 900, outMs: 700 }),
  /** the last steps to the anvil take no longer than this (s), and end this near (m) */
  walkS: 1.6, nearM: 0.16,
  /** a flame over the coals this often (s) */
  flameS: 0.24,
});

type Act = Extract<RingForgeEvent, { readonly event: 'work' }>;
type Msg = ClientPayload<'ringForge'>;

export interface RingForgeDeps {
  readonly targets: InteractionTargets;
  interactKey(): string;
  send(m: Msg): void;
  height(x: number, z: number): number;
  /** render's anvil (null: no renderer) */
  fx(): {
    set(s: RingForgeSpot | null): void; fire(k: number): void; iron(l: OrbRingLook | null, heat?: number): void; turnTo(place: number | null, half?: number): void; blow(): void; breathe(): void;
    rail(codes: readonly string[]): void; hammer(wrist: Vector3 | null, along: Vector3 | null): void; ironAt(out: Vector3): Vector3 | null; coalsAt(out: Vector3): Vector3 | null;
  } | null;
  field(kind: 'burn' | 'campfire' | 'warmth' | 'dive', x: number, y: number, z: number): void;
  /** a glint on the iron */
  spark(kind: 'click', x: number, y: number, z: number): void;
  sound(id: string, at: { x: number; y: number; z: number } | null, how?: number | PlayOpts): void;
  /** the player's body: the swing of the hammer (its clock in s), and the wrist it is in */
  swing(t: number): void;
  wrist(out: Vector3, along: Vector3): boolean;
  /** the trainer's own legs, for the last steps to the anvil (0, 0 = their own again), and where they stand */
  steer(dx: number, dz: number): void;
  feet(): { readonly x: number; readonly z: number };
  /** the lead goes behind the bellows (null: it follows again); `gap` = from its middle to the handle */
  lead(at: { readonly x: number; readonly z: number; readonly yaw: number; readonly y: number } | null): void;
  /** somebody of the team is on their feet, to work the bellows */
  standing(): boolean;
  /** nothing else holds the player (a battle, a panel, a scene) */
  free(): boolean;
  /** how far the lead reaches in front of its middle (m) */
  leadReach(): number;
  /** the lead blows */
  leadBreath(speciesId: string): void;
  /** the lens (`k` 0 = the player's own); null: let go */
  lens(k: number, pos: Vector3 | null, look: Vector3 | null, fov: number): void;
  /** the lens stays where it is (reduced motion) */
  still(): boolean;
  /** the ring round the player's orbs, as the room has it */
  worn(): string;
  toast(text: string): void;
  /** the first ring of their own is made and looked at */
  firstRing(): void;
}

const smooth = (t: number): number => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

/** The ring as the renderer draws it. */
export const lookOf = (w: Pick<RingWork, 'metal' | 'marks'>, temper: string): OrbRingLook => ({ metal: w.metal, marks: w.marks, temper });

const _a = new Vector3(); const _b = new Vector3(); const _p = new Vector3(); const _l = new Vector3();

export class RingForgeViews {
  private here = false;
  private flags: ReadonlySet<string> = new Set();
  private entries: Interactable[] = [];
  private y = 0;
  /** acts the server answered that are still to be seen */
  private queue: { readonly m: Act; readonly from: readonly (RingMark | null)[] }[] = [];
  private act: { readonly m: Act; t: number; hit: number } | null = null;
  private shown: Act | null = null;
  private k = 0;
  private flameIn = 0;
  private after: Extract<RingForgeEvent, { readonly event: 'made' }> | null = null;
  private wornNow = '';
  private sceneDue = false;
  /** left of the walk to the anvil (s) */
  private walkS = 0;
  private readonly seen = new Map<string, number>();

  constructor(private readonly d: RingForgeDeps, private readonly temper: (speciesId: string) => string) {}

  onZone(zone: ZoneDef | null): void {
    for (const e of this.entries) this.d.targets.removeDynamic(e.id);
    this.entries = [];
    this.away('zone');
    this.here = zone?.id === RING_FORGE.zoneId;
    this.queue = []; this.act = null; this.shown = null; this.after = null; this.sceneDue = false;
    useRingForgeStore.setState(NO_RING, true);
    setRingForgeActions(null);
    const F = RING_FORGE;
    if (!this.here) return;
    this.y = this.d.height(F.stand.x, F.stand.z);
    this.d.fx()?.set({ y: this.y, anvil: F.anvil, hearth: F.hearth, bellows: F.bellows, rail: F.rail });
    this.embers();
    const key = this.d.interactKey();
    this.entries = [
      makeInteractable(ANVIL_ID, 'anvil', F.stand.x, F.stand.z, 'Work', 'the anvil', key),
      makeInteractable(RAIL_ID, 'anvil', F.railAt.x, F.railAt.z, 'Look at', 'the rings', key, 1.7),
    ];
    for (const e of this.entries) this.d.targets.addDynamic(e);
    setRingForgeActions({
      start: (order, metal) => this.d.send({ action: 'start', order, metal: metal as 'c' }),
      breathe: () => this.d.send({ action: 'breathe' }),
      water: () => this.d.send({ action: 'water' }),
      strike: (place) => this.d.send({ action: 'strike', place }),
      again: () => { this.clearIron(); useRingForgeStore.setState({ view: 'jobs', work: null, made: null }); },
      wear: (id) => this.d.send({ action: 'wear', id }),
      close: () => this.close(),
    });
    this.d.send({ action: 'rail' });
  }

  /** The player's flags as they are now: whether the fire is in. */
  sync(flags: ReadonlySet<string>): void {
    if (flags === this.flags) return;
    this.flags = flags;
    if (this.here && !this.open) this.embers();
  }

  /** Somebody stands at the anvil or reads the rail: the world waits. */
  get open(): boolean { return useRingForgeStore.getState().view !== null; }
  /** On their way to the anvil: the world lets their legs go. */
  get walking(): boolean { return this.walkS > 0; }
  /** The way they face at it (null: their own). */
  get facing(): number | null { return this.working && this.walkS <= 0 ? RING_FORGE.stand.angle : null; }
  private get working(): boolean { const v = useRingForgeStore.getState().view; return v !== null && v !== 'rail'; }

  activate(t: Interactable): void {
    if (this.open) return;
    if (t.id === RAIL_ID) { this.d.send({ action: 'rail' }); useRingForgeStore.setState({ view: 'rail' }); return; }
    const jobs = ringJobs(this.flags);
    // not yet, or nobody left to work the bellows: the server says why, and nothing opens
    if ((!jobs.old && !jobs.own) || !this.d.standing()) { this.d.send(jobs.own ? { action: 'start', order: null, metal: 'c' } : { action: 'start', order: OLD_RING.id, metal: 'i' }); return; }
    const F = RING_FORGE; const L = this.d.leadReach();
    this.walkS = RING_VIEW.walkS;
    const dx = F.hearth.x - F.bellows.x; const dz = F.hearth.z - F.bellows.z; const l = Math.hypot(dx, dz);
    // its nose at the handle, whatever its size
    this.d.lead({ x: F.hearth.x - (dx / l) * (2.05 + L), z: F.hearth.z - (dz / l) * (2.05 + L), yaw: Math.atan2(dx, dz), y: this.y - 0.04 });
    useRingForgeStore.setState({ ...NO_RING, view: 'jobs', rail: useRingForgeStore.getState().rail }, true);
    // one thing to do: the ring that lies there
    if (jobs.old) this.d.send({ action: 'start', order: OLD_RING.id, metal: 'i' });
    this.d.fx()?.fire(RING_VIEW.stoked);
  }

  onMessage(m: RingForgeEvent): void {
    if (!this.here) return;
    const st = useRingForgeStore;
    switch (m.event) {
      case 'work': {
        if (!this.working) { this.d.send({ action: 'leave' }); return; }
        const from = this.queue.at(-1)?.m.marks ?? this.act?.m.marks ?? this.shown?.marks ?? m.marks;
        const work: RingWork = { order: m.order, metal: m.metal, heat: m.heat, flare: m.flare, marks: m.marks as readonly (RingMark | null)[], breaths: m.breaths };
        st.setState({ view: 'work', work, species: m.species, made: null });
        if (m.act === 'start') { this.queue = []; this.act = null; this.after = null; }
        this.queue.push({ m, from: from as readonly (RingMark | null)[] });
        return;
      }
      case 'made': this.after = m; return;
      case 'end':
        if (this.working) { this.close('room'); if (m.why === 'time') this.d.toast('The fire went down while you stood there. The iron is back in the box.'); }
        return;
      case 'rail': st.setState({ rail: m }); this.hang(); return;
      case 'seen': {
        // somebody else at the anvil: their sparks and their fire, if nobody of ours is in the way
        const p = this.d.fx()?.[m.act === 'strike' ? 'ironAt' : 'coalsAt'](_p);
        if (p == null || this.working) return;
        this.seen.set(m.by, m.heat);
        if (m.act === 'strike') { this.sparks(p, m.heat + m.flare > 0); blowSound(this.d.sound, p, m.heat + (m.flare > 0 ? 1 : 0), 2, true); } else if (m.act === 'breathe') { this.d.fx()?.breathe(); this.d.field('warmth', p.x, p.y, p.z); breathSound(this.d.sound, p, m); }
        this.d.fx()?.fire(m.heat === 0 ? this.rest() : RING_VIEW.stoked + m.heat * RING_VIEW.degree);
      }
    }
  }

  /** Off the iron under the hammer: embers when it is hot, a glint when it is not. */
  private sparks(p: { readonly x: number; readonly y: number; readonly z: number }, hot: boolean): void {
    if (hot) this.d.field('warmth', p.x, p.y + 0.25, p.z);
    this.d.spark('click', p.x, p.y + 0.3, p.z);
  }

  private rest(): number { return this.flags.has(RING_FLAGS.old) ? RING_VIEW.embers : 0; }
  private embers(): void { this.d.fx()?.fire(this.rest()); }
  private clearIron(): void { this.queue = []; this.act = null; this.shown = null; this.after = null; this.d.fx()?.iron(null); }

  /** The rail: their own ring first, and other people's after it. */
  private hang(): void {
    const r = useRingForgeStore.getState().rail; const own = this.d.worn();
    this.wornNow = own;
    this.d.fx()?.rail([...(own === '' ? [] : [own]), ...(r?.rings ?? []).map((x) => x.code)]);
  }

  /** A battle takes the picture: away from the anvil and the lens given back, before the battle's own begins. Karn waits until it is over. */
  leave(): void { this.away('battle'); }

  private away(by: 'battle' | 'zone'): void {
    if (this.open) this.close(by);
    // the lens does not ease home from here: whoever comes next has it
    if (this.k > 0) { this.k = 0; this.d.lens(0, null, null, 0); }
  }

  /** Away from the anvil: the player's wish, the room's word (it knows), a battle, or another zone (its room has no anvil to ask about). */
  private close(by: 'player' | 'room' | 'battle' | 'zone' = 'player'): void {
    const was = this.working;
    useRingForgeStore.setState({ ...NO_RING, rail: useRingForgeStore.getState().rail }, true);
    if (!was) return;
    if (by === 'player' || by === 'battle') this.d.send({ action: 'leave' });
    this.clearIron();
    this.d.fx()?.hammer(null, null);
    this.d.steer(0, 0); this.walkS = 0; this.d.lead(null);
    this.embers();
    if (by !== 'zone') this.d.send({ action: 'rail' });
    if (by === 'player' || by === 'room') this.karn();
  }

  /** The scene with Karn over the first ring of their own, once. */
  private karn(): void { if (this.sceneDue) { this.sceneDue = false; this.d.firstRing(); } }

  /** The way the server has it, all at once (an act begins or ends). */
  private settle(m: Act): void {
    this.shown = m;
    this.d.fx()?.iron(lookOf(m as unknown as RingWork, this.temper(m.species)), m.heat / RING_FORGE.flareAt);
    this.d.fx()?.fire(m.flare > 0 ? 1 : RING_VIEW.stoked + m.heat * RING_VIEW.degree);
  }

  private begin(q: { readonly m: Act; readonly from: readonly (RingMark | null)[] }): void {
    this.act = { m: q.m, t: 0, hit: 0 };
    const fx = this.d.fx();
    if (q.m.act === 'start') { this.settle(q.m); fx?.turnTo(null); }
    if (q.m.act === 'breathe') { fx?.breathe(); this.d.leadBreath(q.m.species); if (fx?.coalsAt(_p) != null) breathSound(this.d.sound, _p, q.m); }
    if (q.m.act === 'strike') fx?.turnTo(q.m.place, 0);
  }

  /** Plays the act on the anvil on; true when it is over. */
  private play(a: { readonly m: Act; t: number; hit: number }, dt: number): boolean {
    const V = RING_VIEW; const fx = this.d.fx(); a.t += dt * (this.queue.length > 0 ? V.hurry : 1);
    switch (a.m.act) {
      case 'start': return a.t > 0.3;
      case 'breathe':
        if (a.hit === 0 && a.t >= V.gustS) {
          a.hit = 1; this.settle(a.m);
          if (fx?.coalsAt(_p) != null) this.d.field(a.m.flare > 0 ? 'burn' : 'warmth', _p.x, _p.y, _p.z);
        }
        return a.t > V.breathS;
      case 'water':
        if (a.hit === 0) { a.hit = 1; if (fx?.ironAt(_p) != null) { this.d.field('dive', _p.x, _p.y - 0.2, _p.z); quenchSound(this.d.sound, _p); } this.settle(a.m); }
        return a.t > V.waterS;
      case 'strike': {
        const hits = a.m.place === 0 || a.m.place === RING_FORGE.places - 1 ? 1 : 2;
        const swing = a.t - a.hit * V.swingS;
        this.d.swing(Math.max(0, swing));
        if (a.hit < hits && swing >= V.hitS) {
          a.hit += 1; fx?.blow();
          if (fx?.ironAt(_p) != null) { const heat = a.m.marks[a.m.place ?? 0] ?? 0; this.sparks(_p, heat > 0); blowSound(this.d.sound, _p, heat, a.m.place ?? 0, a.hit === hits); }
          if (a.hit === hits) this.settle(a.m); else a.t = Math.max(a.t, a.hit * V.swingS - 0.12);
        }
        if (a.hit === 1 && hits === 2 && a.t > V.swingS * 0.86) fx?.turnTo(a.m.place, 1);
        return a.hit >= hits && a.t > hits * V.swingS + 0.1;
      }
    }
  }

  /** Per frame. */
  frame(now: number, dtMs: number): void {
    if (!this.here) return;
    const V = RING_VIEW; const dt = Math.min(0.1, dtMs / 1000); const fx = this.d.fx(); const st = useRingForgeStore.getState();
    if (this.walkS > 0) {
      const at = this.d.feet(); const dx = RING_FORGE.stand.x - at.x; const dz = RING_FORGE.stand.z - at.z; const l = Math.hypot(dx, dz);
      this.walkS -= dt;
      if (l < V.nearM || this.walkS <= 0) { this.walkS = 0; this.d.steer(0, 0); } else { const k = Math.min(1, l / 0.6); this.d.steer((dx / l) * k, (dz / l) * k); }
    }
    if (this.act !== null && this.play(this.act, dt)) this.act = null;
    if (this.act === null && this.walkS <= 0 && this.queue.length > 0) this.begin(this.queue.shift()!);
    if (this.act === null && this.queue.length === 0 && this.after !== null && this.working) {
      const m = this.after; this.after = null;
      fx?.turnTo(null);
      if (fx?.ironAt(_p) != null) this.d.spark('click', _p.x, _p.y, _p.z);
      if (m.order === null && m.first) this.sceneDue = true;
      useRingForgeStore.setState({ view: 'made', made: m });
      this.d.sound('ui_item_get', null);
      this.d.send({ action: 'rail' });
    }
    // the hammer stays in the hand for as long as there is iron on the anvil
    if (st.view === 'work' && this.d.wrist(_a, _b)) fx?.hammer(_a, _b); else fx?.hammer(null, null);
    // the lens
    const on = this.working && !this.d.still();
    this.k = Math.min(1, Math.max(0, this.k + (on ? dtMs / V.cam.inMs : -dtMs / V.cam.outMs)));
    if (this.k > 0) {
      const A = RING_FORGE.anvil; const C = V.cam; const sway = Math.sin(now / 5200) * 0.05;
      _p.set(A.x + C.x + sway, this.y + C.y, A.z + C.z); _l.set(A.x + C.lookX, this.y + C.lookY, A.z + C.lookZ);
      this.d.lens(smooth(this.k), _p, _l, C.fov);
    } else this.d.lens(0, null, null, 0);
    // flames over the coals while the fire is in
    if (this.flags.has(RING_FLAGS.old) || this.working) {
      this.flameIn -= dt;
      if (this.flameIn <= 0 && fx?.coalsAt(_p) != null) {
        this.flameIn = V.flameS * (this.working ? 1 : 2);
        const j = Math.sin(now * 0.013); this.d.field('campfire', _p.x + j * 0.35, _p.y, _p.z + Math.cos(now * 0.017) * 0.16);
      }
    }
    if (this.wornNow !== this.d.worn()) this.hang();
    // a battle came between
    if (this.sceneDue && !this.open && this.d.free()) this.karn();
  }

  /** What is on the anvil and how far the hammer is behind (tests, the dev handle). */
  debug(): object { return { view: useRingForgeStore.getState().view, act: this.act?.m.act ?? null, waiting: this.queue.length, k: this.k, shown: this.shown?.marks ?? null, done: this.shown !== null && ringDone(this.shown as unknown as RingWork), order: ringOrder(this.shown?.order ?? null)?.id ?? null }; }

  dispose(): void { this.onZone(null); this.d.fx()?.set(null); }
}
