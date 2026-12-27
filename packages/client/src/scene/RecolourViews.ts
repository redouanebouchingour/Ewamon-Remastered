/**
 * Bringing the colour back (content `data/recolour.ts`, SPEC §3.38, §20.4.21): in a place that is still grey a faint shape stands where an Ewamon used to
 * live. Called by its name it is there again, and a circle of colour opens round it that stays; the fourth name sends the colour over the whole place.
 *
 * The server decides (`game/recolour.ts` there); this draws what the player's flags say. While the last wave runs the zone keeps its grey (`holding`), or
 * the flag that says it is whole would turn everything at once. During a cutscene the circles are gone: a scene brings its own look.
 */
import { RECOLOUR, RECOLOUR_NOT_YET, circlesFor, colourFlag, colourFriendFlag, colourSpotFlag, missingLine, recolourPlace, recolourThings } from '@ewa/content';
import type { RecolourPlace, ZoneDef } from '@ewa/content';
import type { HarvestCircle } from '@ewa/render';
import { speciesName } from '../data/content';
import { makeInteractable } from './interaction';
import type { Interactable, InteractionTargets } from './interaction';
import { StandingCreature } from './standingCreature';
import type { StandingDeps } from './standingCreature';

export const RECOLOUR_VIEW = Object.freeze({
  /** how much of a shape is missing before it is called (0..1) */
  faint: 0.42, glow: 0.8,
  /** nobody has to look for a speck: a called one stands at least this tall (m), up to this many times its size */
  tallM: 1.25, mostTimes: 4,
  /** a called one becomes whole in this long; its circle opens after it and takes this long (ms) */
  riseMs: 900, circleAfterMs: 450, circleMs: 2600,
  /** the last name: the wave sets out this much after the call, runs this fast, and this far (ms, m/s, m) */
  waveAfterMs: 1500, waveMps: 24, waveM: 190,
  /** what is said waits this long after a call (ms) */
  sayMs: 600,
});

export interface RecolourDeps {
  readonly standing: StandingDeps;
  readonly targets: InteractionTargets;
  interactKey(): string;
  flags(): ReadonlySet<string>;
  send(id: string): void;
  /** `onFinish`: what follows once the last line is read (walking away from it does nothing) */
  open(d: { readonly speaker: string; readonly lines: readonly string[]; readonly targetId: string; readonly onFinish?: () => void }): void;
  /** whether the one that went along is in the party (else the Box) */
  inParty(species: string): boolean;
  notice(text: string, ms?: number): void;
  cry(species: string, x: number, y: number, z: number): void;
  sound(id: string, at: { readonly x: number; readonly y: number; readonly z: number } | null): void;
  spark(kind: 'caught' | 'burst' | 'flash', x: number, y: number, z: number): void;
  cheer(): void;
  /** the lights over the spots that wait, by number, and the one that opens as its name is called */
  lights(spots: readonly ({ readonly x: number; readonly y: number; readonly z: number } | null)[]): void;
  opened(n: number): void;
  /** the circles that stand now, to the renderer; only on a change or while one grows */
  circles(list: readonly HarvestCircle[]): void;
  /** the wave of the whole place: how far it is (m) */
  wave(x: number, z: number, radius: number): void;
  /** the wave has crossed: the place takes its new look for good */
  landed(): void;
  /** the scene of a place that is whole again, once */
  scene(zoneId: string): void;
  inScene(): boolean;
}

interface Body { readonly n: number; readonly c: StandingCreature; readonly species: string; readonly x: number; readonly z: number; e: Interactable | null; faint: number; called: number }

/** A small one stands taller than it is, so that it is seen. */
const grow = (c: StandingCreature): void => { const h = c.bb?.heightM ?? 1; c.bb?.setSizeMul(Math.min(RECOLOUR_VIEW.mostTimes, Math.max(1, RECOLOUR_VIEW.tallM / Math.max(0.05, h)))); };

const ease = (k: number): number => { const left = 1 - Math.min(1, Math.max(0, k)); return 1 - left ** 3; };

export class RecolourViews {
  private place: RecolourPlace | null = null;
  private bodies: Body[] = [];
  private friend: { readonly c: StandingCreature; readonly e: Interactable; leaving: number } | null = null;
  private seen: ReadonlySet<string> = new Set();
  private last: { readonly x: number; readonly z: number; t: number } | null = null;
  private drawn = '';
  private asked = '';

  constructor(private readonly d: RecolourDeps) {}

  onZone(z: ZoneDef | null): void {
    this.clear();
    this.place = z === null ? null : recolourPlace(z.id);
    if (this.place === null) return;
    this.seen = new Set(this.d.flags());
    this.build();
  }

  clear(): void {
    for (const b of this.bodies) this.gone(b);
    if (this.friend !== null) { this.d.targets.removeDynamic(this.friend.e.id); this.friend.c.dispose(); }
    // left in the middle of its wave: the place is whole when the player comes back
    this.bodies = []; this.friend = null; this.last = null; this.place = null; this.asked = ''; this.lit = '';
    this.show([]);
    this.d.lights([]);
  }

  /** The zone keeps its grey while the colour is on its way over it. */
  get holding(): boolean { return this.last !== null; }

  /** The player's progression changed. */
  sync(flags: ReadonlySet<string>): void {
    const p = this.place;
    if (p === null) return;
    const before = this.seen;
    this.seen = new Set(flags);
    if (this.bodies.length === 0) { this.build(); return; }
    for (const b of this.bodies) {
      const f = colourSpotFlag(p.zoneId, b.n);
      if (flags.has(f) && !before.has(f)) this.rise(b, flags.has(colourFlag(p.zoneId)));
    }
    if (this.friend !== null && flags.has(colourFriendFlag(p.zoneId)) && this.friend.leaving < 0) this.goAlong();
    if (!this.holding) this.stay();
  }

  /** `E` at one of the spots, or at the one that stayed: true when it was. */
  activate(id: string): boolean {
    const p = this.place;
    const t = p === null ? undefined : recolourThings(p.zoneId, this.seen).find((v) => v.id === id);
    if (t === undefined) return false;
    this.asked = id;
    // it waits until it has been read, then it goes along
    if (t.kind === 'friend') this.d.open({ speaker: speciesName(t.place.friend.species), lines: [t.place.friend.line], targetId: id, onFinish: () => this.d.send(id) });
    else this.d.send(id);
    return true;
  }

  /** The server said no: why, in words. */
  refused(detail: string): boolean {
    if (detail !== 'colourList' && detail !== 'colourMissing') return false;
    const t = this.place === null ? undefined : recolourThings(this.place.zoneId, this.seen).find((v) => v.id === this.asked);
    if (t?.kind !== 'spot') return true;
    this.d.open({ speaker: 'A faint shape', lines: [detail === 'colourList' ? RECOLOUR_NOT_YET : missingLine(t.spot.species, t.place.zoneId)], targetId: t.id });
    return true;
  }

  /** 2 Hz: whose body moves, by how near the player is. */
  setViewer(x: number, z: number): void {
    for (const b of this.bodies) b.c.setViewer(x, z);
    this.friend?.c.setViewer(x, z);
  }

  private lit = '';
  /** Which spots still have their light, told only when it changes. */
  private light(shown: boolean): void {
    const key = shown ? this.bodies.filter((b) => b.e !== null).map((b) => b.n).join() : '-';
    if (key === this.lit) return;
    this.lit = key;
    this.d.lights([0, 1, 2, 3].map((n) => { const b = shown ? this.bodies.find((q) => q.n === n && q.e !== null) : undefined; return b === undefined ? null : { x: b.x, y: this.d.standing.height(b.x, b.z), z: b.z }; }));
  }

  /** Per rendered frame. */
  frame(dtMs: number, shown: boolean): void {
    const p = this.place;
    if (p === null) return;
    const busy = this.d.inScene();
    this.light(shown && !busy);
    for (const b of this.bodies) {
      if (b.c.isShown !== shown) b.c.setShown(shown);
      if (b.e !== null) b.e.enabled = shown && !busy;
      if (b.called < 0) continue;
      const was = b.called;
      b.called += dtMs;
      const faint = RECOLOUR_VIEW.faint * (1 - ease(b.called / RECOLOUR_VIEW.riseMs));
      if (faint !== b.faint) { b.faint = faint; b.c.bb?.setFaint(faint < 0.004 ? 0 : faint); b.c.bb?.setGlow(faint < 0.004 ? 0 : Math.min(1, (faint / RECOLOUR_VIEW.faint) * 1.15)); }
      if (was < RECOLOUR_VIEW.sayMs && b.called >= RECOLOUR_VIEW.sayMs) this.d.notice(this.last === null ? `${speciesName(b.species)} is back!` : `${speciesName(b.species)} is back, and the colour comes with it!`);
    }
    const f = this.friend;
    if (f !== null) {
      if (f.c.isShown !== shown) f.c.setShown(shown);
      f.e.enabled = shown && !busy && f.leaving < 0;
      if (f.leaving >= 0) {
        f.leaving += dtMs;
        f.c.bb?.setFaint(Math.min(1, f.leaving / 700));
        if (f.leaving >= 700) { this.d.targets.removeDynamic(f.e.id); f.c.dispose(); this.friend = null; }
      }
    }
    this.show(busy ? [] : this.standing());
    this.stepWave(dtMs, busy);
  }

  private standing(): HarvestCircle[] {
    const p = this.place!;
    if (this.seen.has(colourFlag(p.zoneId)) && this.last === null) return [];
    return p.spots.flatMap((s, n) => {
      const b = this.bodies.find((q) => q.n === n);
      if (!this.seen.has(colourSpotFlag(p.zoneId, n)) || (this.last !== null && s.x === this.last.x && s.z === this.last.z)) return [];
      const r = b === undefined || b.called < 0 ? RECOLOUR.circleM : RECOLOUR.circleM * ease((b.called - RECOLOUR_VIEW.circleAfterMs) / RECOLOUR_VIEW.circleMs);
      return r <= 0 ? [] : [{ x: s.x, z: s.z, r }];
    });
  }

  private stepWave(dtMs: number, busy: boolean): void {
    const w = this.last;
    if (w === null || busy) return;
    w.t += dtMs;
    const m = ((w.t - RECOLOUR_VIEW.waveAfterMs) / 1000) * RECOLOUR_VIEW.waveMps;
    if (m < 0) return;
    if (m < RECOLOUR_VIEW.waveM) { this.d.wave(w.x, w.z, m); return; }
    const zoneId = this.place!.zoneId;
    this.last = null;
    this.show([]);
    this.d.landed();
    this.stay();
    this.d.scene(zoneId);
  }

  /** Tells the renderer only what is new. */
  private show(list: readonly HarvestCircle[]): void {
    const key = list.map((c) => `${c.x},${c.z},${c.r.toFixed(2)}`).join(';');
    if (key === this.drawn) return;
    this.drawn = key;
    this.d.circles(list);
  }

  private build(): void {
    const p = this.place!;
    const flags = this.seen;
    if (!flags.has('new_column')) return;
    const open = new Set(recolourThings(p.zoneId, flags).map((t) => t.id));
    this.bodies = p.spots.map((s, n): Body => {
      const back = flags.has(colourSpotFlag(p.zoneId, n)) || flags.has(colourFlag(p.zoneId));
      const id = `colour:${p.zoneId}:${n}`;
      const c = new StandingCreature(this.d.standing, s.species, id, s.x, s.z, null);
      grow(c);
      if (!back) { c.bb?.setFaint(RECOLOUR_VIEW.faint); c.bb?.setGlow(RECOLOUR_VIEW.glow); }
      const e = open.has(id) ? makeInteractable(id, 'npc', s.x, s.z, 'Call', `back the ${speciesName(s.species)}`, this.d.interactKey(), RECOLOUR.rangeM - 0.2) : null;
      if (e !== null) this.d.targets.addDynamic(e);
      return { n, c, species: s.species, x: s.x, z: s.z, e, faint: back ? 0 : RECOLOUR_VIEW.faint, called: -1 };
    });
    this.show(this.d.inScene() ? [] : circlesFor(p.zoneId, flags).map((c) => ({ ...c })));
    this.stay();
  }

  /** The one that stays, once the place is whole. */
  private stay(): void {
    const p = this.place!;
    if (this.friend !== null) return;
    const t = recolourThings(p.zoneId, this.seen).find((v) => v.kind === 'friend');
    if (t === undefined || t.kind !== 'friend') return;
    const c = new StandingCreature(this.d.standing, p.friend.species, t.id, t.x, t.z, null);
    grow(c);
    const e = makeInteractable(t.id, 'npc', t.x, t.z, 'Talk to', speciesName(p.friend.species), this.d.interactKey(), RECOLOUR.rangeM - 0.2);
    this.d.targets.addDynamic(e);
    this.friend = { c, e, leaving: -1 };
  }

  private rise(b: Body, whole: boolean): void {
    if (b.e !== null) { this.d.targets.removeDynamic(b.e.id); b.e = null; }
    b.called = 0;
    this.d.opened(b.n);
    if (whole) this.last = { x: b.x, z: b.z, t: 0 };
    const y = this.d.standing.height(b.x, b.z);
    b.c.bb?.setPose('celebrate', 1400);
    this.d.spark('burst', b.x, y + 0.6, b.z);
    this.d.cry(b.species, b.x, y + 0.5, b.z);
    this.d.sound('ui_stinger_restored', null);
    this.d.cheer();
  }

  private goAlong(): void {
    const f = this.friend!;
    f.leaving = 0;
    const y = this.d.standing.height(f.c.posX, f.c.posZ);
    this.d.spark('caught', f.c.posX, y + 0.6, f.c.posZ);
    this.d.cry(f.c.species, f.c.posX, y + 0.5, f.c.posZ);
    this.d.sound('ui_stinger_catch', null);
    const name = speciesName(f.c.species);
    this.d.notice(this.d.inParty(f.c.species) ? `${name} joined your team!` : `${name} joined you! Your party is full, so it is in your Box.`, 6000);
  }

  private gone(b: Body): void {
    if (b.e !== null) this.d.targets.removeDynamic(b.e.id);
    b.c.dispose();
  }

  list(): { readonly id: string; readonly species: string; readonly x: number; readonly z: number; readonly back: boolean }[] {
    return this.bodies.map((b) => ({ id: `colour:${this.place?.zoneId}:${b.n}`, species: b.species, x: b.x, z: b.z, back: b.called >= 0 || b.faint === 0 }));
  }
}
