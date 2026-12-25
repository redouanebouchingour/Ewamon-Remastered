/**
 * The walk home in Vesperveil, the client side (SPEC §3.37, §20.4.20): the hook by the graves, the cords beside the doors, `E` at each of them, the lantern behind the player and those behind
 * other people. The client walks the lantern with content's own step between two words of the server; that somebody looked round, or that the candle went, is the server's to say.
 *
 * Pure of the DOM; World3D hands in the renderer's parts.
 */
import { HOMEWARD, HOMEWARD_FLAGS, HOME_DOORS, HOME_LIGHTS, homeDoor, homewardAt, homewardStep, leadHelp, looksAt, phaseMs } from '@ewa/content';
import type { Homeward, ZoneDef } from '@ewa/content';
import type { ClientPayload, HomewardEvent } from '@ewa/protocol';
import type { CordPost, LanternAt } from '@ewa/render';
import type { PlayOpts } from '../audio/playOpts';
import { NOT_WALKING, homeLive, setHomewardActions, useHomewardStore } from '../state/homeward';
import { makeInteractable } from './interaction';
import type { Interactable, InteractionTargets } from './interaction';

export const HOOK_ID = 'home:hook';
const CORD = 'home:cord:';

export const HOME_VIEW = Object.freeze({
  /** from behind the player to the hook on the cord (ms), and then the scene, once */
  hangMs: 1500, sceneMs: 1900,
  /** a card goes when its reader walks this far (m), or after this long (ms) */
  cardM: 6, keepMs: 16_000,
  /** a step of somebody who is not there, every so far (m); how fast the lantern may be drawn after where it is (m/s: over its own pace) */
  stepM: 0.72, chase: 6,
});

export interface HomewardDeps {
  readonly targets: InteractionTargets;
  interactKey(): string;
  send(m: ClientPayload<'homeward'>): void;
  height(x: number, z: number): number;
  fx(): { set(posts: readonly CordPost[], hook: { readonly x: number; readonly y: number; readonly z: number } | null): void; own(l: LanternAt | null): void; hook(lit: boolean | null): void; hung(doors: readonly string[], lit?: boolean): void; other(i: number, l: LanternAt | null): void } | null;
  sound(id: string, at: { x: number; y: number; z: number } | null, how?: number | PlayOpts): void;
  /** the player where the server sees them, and where they look */
  me(): { readonly x: number; readonly z: number; readonly angle: number };
  /** somebody else in the room (null: not here) */
  person(id: string): { readonly x: number; readonly z: number; readonly angle: number } | null;
  /** the Ewamon beside the player */
  lead(): { readonly name: string; readonly types: readonly string[] } | null;
  night(): boolean;
  /** the scene at the door, once */
  allIn(): void;
}

interface Other { readonly id: string; readonly w: Homeward; readonly at: { x: number; y: number; z: number; lit: boolean } }
const OTHERS = 6;

export class HomewardViews {
  private here = false;
  private flags: ReadonlySet<string> = new Set();
  private entries: Interactable[] = [];
  private w: Homeward | null = null;
  private readonly at = { x: 0, y: 0, z: 0, lit: true };
  private stepped = 0;
  private readonly others: Other[] = [];
  /** somebody waits at the hook for this trainer */
  private waiting = true;
  private dressed = '';
  private tonight: string | null = null;
  /** on its way to the cord it belongs to */
  private hanging: { readonly from: number; readonly x: number; readonly z: number; readonly door: string; scene: boolean } | null = null;
  private cardAt = 0;

  constructor(private readonly d: HomewardDeps) {}

  onZone(zone: ZoneDef | null): void {
    for (const e of this.entries) this.d.targets.removeDynamic(e.id);
    this.entries = []; this.w = null; this.others.length = 0; this.hanging = null; this.tonight = null; this.waiting = true; this.dressed = '';
    this.here = zone?.id === HOMEWARD.zoneId;
    useHomewardStore.setState(NOT_WALKING, true); setHomewardActions(null);
    if (!this.here) return;
    const h = (x: number, z: number): number => this.d.height(x, z); const H = HOMEWARD.hook;
    this.d.fx()?.set(HOME_DOORS.map((p) => ({ id: p.id, x: p.x, z: p.z, y: h(p.x, p.z), yaw: p.yaw, signs: p.signs })), { x: H.x, z: H.z, y: h(H.x, H.z) });
    setHomewardActions({
      light: () => this.d.send({ action: 'light' }), leave: () => this.d.send({ action: 'leave' }), close: () => useHomewardStore.setState({ card: null }),
    });
    this.d.send({ action: 'look' });
    this.aim();
  }

  sync(flags: ReadonlySet<string>): void {
    if (flags === this.flags) return;
    this.flags = flags; this.dressed = '';
    if (this.here) this.aim();
  }

  get walking(): boolean { return this.w !== null; }

  /** What `E` does: the hook while nobody is behind the player, the cords always. */
  private aim(): void {
    for (const e of this.entries) this.d.targets.removeDynamic(e.id);
    const key = this.d.interactKey(); const on = this.w !== null;
    this.entries = HOME_DOORS.map((p) => makeInteractable(`${CORD}${p.id}`, 'cord', p.x, p.z, on ? 'Ask at' : 'Read', on ? p.name : 'the cord', key));
    if (!on) this.entries.push(makeInteractable(HOOK_ID, 'cord', HOMEWARD.hook.x, HOMEWARD.hook.z, this.flags.has(HOMEWARD_FLAGS.asked) ? 'Turn your back on' : 'Look at', 'the lantern', key));
    for (const e of this.entries) this.d.targets.addDynamic(e);
  }

  activate(t: Interactable): void {
    if (t.id === HOOK_ID) { if (this.w === null) this.d.send({ action: 'start' }); return; }
    if (t.id.startsWith(CORD)) this.d.send({ action: this.w === null ? 'cord' : 'ask', door: t.id.slice(CORD.length) });
  }

  onMessage(m: HomewardEvent, now: number): void {
    if (!this.here) return;
    const st = useHomewardStore;
    switch (m.event) {
      case 'walk': {
        const fresh = this.w === null;
        if (this.w === null) { this.w = homewardAt(m.x, m.z); this.at.x = m.x; this.at.z = m.z; this.hanging = null; this.aim(); }
        const w = this.w; w.x = m.x; w.z = m.z; w.lit = m.lit; w.ms = 0; w.looked = 0;
        const lead = this.d.lead();
        st.setState({ walking: true, lit: m.lit, heard: m.heard, now: null, wrong: m.why === 'door', card: null, looking: false, help: lead === null ? null : leadHelp(lead.types), partner: lead?.name ?? '' });
        // the two sounds of Nyx's hall: the candles going, and coming back
        if (!fresh) this.d.sound(m.lit ? 'hall_candles' : 'hall_dark', { x: w.x, y: this.d.height(w.x, w.z) + 1, z: w.z }, { gainDb: -6 });
        else this.d.sound('hall_candles', null, { gainDb: -8 });
        return;
      }
      case 'heard': st.setState({ now: m.sign, heard: m.heard }); return;
      case 'home': {
        const from = this.w ?? homewardAt(this.at.x, this.at.z);
        this.w = null; this.waiting = false; this.tonight = m.door; this.hanging = { from: now, x: from.x, z: from.z, door: m.door, scene: m.first };
        st.setState({ ...NOT_WALKING, card: m.first ? null : m }, true); this.cardAt = now;
        this.d.sound('ui_item_get', null, { gainDb: -6 }); this.aim();
        return;
      }
      case 'end':
        this.w = null; this.d.fx()?.own(null); this.dressed = '';
        st.setState({ ...NOT_WALKING, card: m }, true); this.cardAt = now;
        if (m.why === 'looked' || m.why === 'lost') this.d.sound('hall_dark', null, { gainDb: -4 });
        this.aim();
        return;
      case 'cord': st.setState({ card: m }); this.cardAt = now; return;
      case 'hook': this.waiting = m.waiting; this.dressed = ''; return;
      case 'seen': {
        const i = this.others.findIndex((o) => o.id === m.by);
        if (m.state === 'off') { if (i >= 0) this.others.splice(i, 1); for (let k = this.others.length; k < OTHERS; k++) this.d.fx()?.other(k, null); return; }
        if (i >= 0) { this.others[i]!.w.lit = m.state === 'lit'; this.others[i]!.w.ms = 0; return; }
        const p = this.d.person(m.by);
        if (p === null || this.others.length >= OTHERS) return;
        const x = p.x - Math.sin(p.angle) * HOMEWARD.gapM; const z = p.z - Math.cos(p.angle) * HOMEWARD.gapM; const w = homewardAt(x, z); w.lit = m.state === 'lit';
        this.others.push({ id: m.by, w, at: { x, y: this.d.height(x, z), z, lit: w.lit } });
      }
    }
  }

  /** One lantern goes on a little; the word for when the candle turns is the server's. */
  private follow(w: Homeward, at: { x: number; y: number; z: number; lit: boolean }, me: { readonly x: number; readonly z: number; readonly angle: number }, dtMs: number, sees: boolean): void {
    const ms = Math.min(phaseMs(w.lit) - 1, w.ms + dtMs); w.ms = 0;
    homewardStep(w, me, dtMs, sees);
    w.ms = ms;
    const dx = w.x - at.x; const dz = w.z - at.z; const far = Math.hypot(dx, dz); const go = Math.min(far, (HOME_VIEW.chase * dtMs) / 1000);
    if (far > 1e-4) { at.x += (dx / far) * go; at.z += (dz / far) * go; }
    at.y = this.d.height(at.x, at.z); at.lit = w.lit;
  }

  /** What hangs where, when that changes. */
  private dress(): void {
    const night = this.d.night(); const home = this.flags.has(HOMEWARD_FLAGS.walked) && this.hanging === null;
    const doors = home ? [HOME_LIGHTS[0]!.door, ...(this.tonight !== null && this.tonight !== HOME_LIGHTS[0]!.door ? [this.tonight] : [])] : [];
    const hook = this.w !== null || !this.waiting ? null : night; const key = `${String(night)}|${doors.join()}|${String(hook)}`;
    if (key === this.dressed) return;
    const fx = this.d.fx(); if (fx === null) return;
    this.dressed = key; fx.hook(hook); fx.hung(doors, night);
  }

  /** Per frame; both in ms, like every other view's. */
  frame(now: number, frameMs: number): void {
    if (!this.here) return;
    const fx = this.d.fx(); const dtMs = Math.min(100, frameMs); const me = this.d.me(); const st = useHomewardStore.getState();
    this.dress();
    if (this.w !== null) {
      const w = this.w; const x = w.x; const z = w.z;
      this.follow(w, this.at, me, dtMs, st.help === 'dark');
      fx?.own(this.at); homeLive.part = w.ms / phaseMs(w.lit);
      // steps, and nobody in them
      this.stepped += Math.hypot(w.x - x, w.z - z);
      if (this.stepped >= HOME_VIEW.stepM) { this.stepped = 0; this.d.sound('step_stone', this.at, { gainDb: -5, rate: 0.9, key: 'home:step' }); }
      const looking = w.turned && looksAt(w, me); const behind = Math.hypot(w.x - me.x, w.z - me.z) > HOMEWARD.doorM;
      if (looking !== st.looking || behind !== st.behind) useHomewardStore.setState({ looking, behind });
    }
    const h = this.hanging;
    if (h !== null) {
      const u = Math.min(1, (now - h.from) / HOME_VIEW.hangMs); const e = u * u * (3 - 2 * u); const door = homeDoor(h.door)!;
      this.at.x = h.x + (door.x - h.x) * e; this.at.z = h.z + (door.z - h.z) * e; this.at.y = this.d.height(this.at.x, this.at.z) + 0.7 * e; this.at.lit = true;
      if (u < 1) fx?.own(this.at);
      else {
        fx?.own(null);
        // it hangs there whether the flags have come or not
        fx?.hung([h.door], true);
        if (!h.scene || now - h.from >= HOME_VIEW.sceneMs) { this.hanging = null; this.dressed = ''; if (h.scene) this.d.allIn(); }
      }
    }
    for (let i = this.others.length - 1; i >= 0; i--) {
      const o = this.others[i]!; const p = this.d.person(o.id);
      if (p === null) { this.others.splice(i, 1); for (let k = this.others.length; k < OTHERS; k++) fx?.other(k, null); continue; }
      this.follow(o.w, o.at, p, dtMs, false); fx?.other(i, o.at);
    }
    if (st.card !== null) {
      const door = st.card.event === 'cord' ? homeDoor(st.card.door) : null;
      if (now - this.cardAt > HOME_VIEW.keepMs || (door !== null && Math.hypot(door.x - me.x, door.z - me.z) > HOME_VIEW.cardM)) useHomewardStore.setState({ card: null });
    }
  }

  debug(): object { return { ...useHomewardStore.getState(), at: { ...this.at }, waiting: this.waiting, others: this.others.length }; }

  dispose(): void { this.onZone(null); this.d.fx()?.set([], null); }
}
