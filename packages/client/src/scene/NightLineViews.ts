/**
 * The night line of Stormrook, the client side (SPEC §3.33, §20.4.19): the posts, the drum and its tally, `E` at each of them, the wire in the player's hand, other trainers' wires, and
 * the lamps. Every knot is the server's to tie; the plan and the strip on the screen are content's own rules over the line it sent. The first time the switch is thrown the lamps come on
 * one after the other, inside the scene `stormrook_line`; from then on they burn every night.
 *
 * Pure of the DOM; World3D hands in the renderer's parts.
 */
import { Vector3 } from 'three/webgpu';
import { LINE, LINE_FLAGS, LINE_POSTS, linePost } from '@ewa/content';
import type { ZoneDef } from '@ewa/content';
import type { ClientPayload, NightLineEvent } from '@ewa/protocol';
import type { NightDrum, NightPost } from '@ewa/render';
import { knotSound, reelSound } from '../audio/craftSound';
import type { PlayOpts } from '../audio/playOpts';
import { NO_LINE, lineLive, setNightLineActions, useNightLineStore } from '../state/nightLine';
import { makeInteractable } from './interaction';
import type { Interactable, InteractionTargets } from './interaction';

export const DRUM_ID = 'line:drum';
export const TALLY_ID = 'line:tally';
const POST = 'line:post:';

export const LINE_VIEW = Object.freeze({
  /** the switch-on waits this long into its scene (ms), or this long for a scene that does not come */
  litAtMs: 4300, patienceMs: 9000,
  /** the tally closes when its reader walks this far (m), the result after this long (ms) */
  tallyM: 6, keepMs: 20_000,
});

export interface NightLineDeps {
  readonly targets: InteractionTargets;
  interactKey(): string;
  send(m: ClientPayload<'nightLine'>): void;
  height(x: number, z: number): number;
  fx(): {
    set(posts: readonly NightPost[], drum: NightDrum | null): void; line(path: readonly string[]): void; others(paths: readonly (readonly string[])[]): void; carry(last: string | null, to: Vector3 | null): void;
    light(on: boolean, inOrder?: boolean): void; knotAt(id: string, out: Vector3): Vector3 | null;
  } | null;
  sound(id: string, at: { x: number; y: number; z: number } | null, how?: number | PlayOpts): void;
  /** a glint at a knot */
  spark(x: number, y: number, z: number): void;
  feet(): { readonly x: number; readonly z: number };
  /** the hand that holds the wire (false: the body is not there) */
  hand(out: Vector3): boolean;
  /** the scene of the switch-on, once; whether a scene runs now */
  firstLight(): void;
  inScene(): boolean;
}

const _h = new Vector3(); const _k = new Vector3();

export class NightLineViews {
  private here = false;
  private flags: ReadonlySet<string> = new Set();
  private entries: Interactable[] = [];
  private posts: Interactable[] = [];
  private own: readonly string[] = [];
  private readonly theirs = new Map<string, readonly string[]>();
  private burning = false;
  /** the switch was thrown just now: since when (ms), and since when its scene runs */
  private due: { readonly at: number; scene: number | null } | null = null;
  private wholeAt = 0;

  constructor(private readonly d: NightLineDeps) {}

  onZone(zone: ZoneDef | null): void {
    for (const e of [...this.entries, ...this.posts]) this.d.targets.removeDynamic(e.id);
    this.entries = []; this.posts = []; this.theirs.clear(); this.own = []; this.due = null; this.burning = false;
    this.here = zone?.id === LINE.zoneId;
    useNightLineStore.setState(NO_LINE, true);
    setNightLineActions(null);
    if (!this.here) return;
    const h = (x: number, z: number): number => this.d.height(x, z); const S = LINE.start;
    this.d.fx()?.set(LINE_POSTS.map((p) => ({ id: p.id, x: p.x, z: p.z, y: h(p.x, p.z), coil: p.coil, lamp: p.home !== null })), { x: S.x, z: S.z, y: h(S.x, S.z) });
    const key = this.d.interactKey();
    this.entries = [makeInteractable(DRUM_ID, 'post', S.x, S.z, 'Take', 'the wire', key), makeInteractable(TALLY_ID, 'post', S.x + 1.9, S.z + 0.7, 'Read', 'the tally', key, 1.5)];
    for (const e of this.entries) this.d.targets.addDynamic(e);
    setNightLineActions({
      untie: () => this.d.send({ action: 'untie' }),
      leave: () => this.d.send({ action: 'leave' }),
      close: () => useNightLineStore.setState({ whole: null, board: null }),
    });
    // what hangs here of theirs, and who is stringing now
    this.quiet = true;
    this.d.send({ action: 'board' });
    this.dress(false);
  }
  /** the board was asked for to know the own line, not to be read */
  private quiet = false;

  sync(flags: ReadonlySet<string>): void {
    if (flags === this.flags) return;
    const before = this.flags; this.flags = flags;
    if (!this.here) return;
    if (flags.has(LINE_FLAGS.lit) && !before.has(LINE_FLAGS.lit) && before.size > 0) this.due = { at: 0, scene: null };
    else this.dress(false);
  }

  get carrying(): boolean { return useNightLineStore.getState().path !== null; }

  activate(t: Interactable): void {
    if (t.id === DRUM_ID) { if (!this.carrying) this.d.send({ action: 'start' }); return; }
    if (t.id === TALLY_ID) { this.quiet = false; this.d.send({ action: 'board' }); return; }
    if (t.id.startsWith(POST) && this.carrying) this.d.send({ action: 'tie', post: t.id.slice(POST.length) });
  }

  onMessage(m: NightLineEvent, now: number): void {
    if (!this.here) return;
    const st = useNightLineStore;
    switch (m.event) {
      case 'line': {
        const was = st.getState().path;
        st.setState({ path: m.path, dm: m.dm, whole: null, board: null });
        this.d.fx()?.line(m.path);
        const last = m.path.at(-1) ?? null; const up = was === null || m.path.length > was.length;
        if (last !== null && up) this.knot(last);
        else if (was !== null) this.d.sound('ui_back', null);
        else reelSound(this.d.sound);
        this.aim();
        return;
      }
      case 'whole':
        this.own = m.board.mine?.path ?? m.path; this.wholeAt = now;
        st.setState({ path: null, dm: 0, whole: m, at: null, undo: false });
        this.d.fx()?.carry(null, null);
        this.d.sound('ui_item_get', null);
        this.aim(); this.dress(false, m.path);
        return;
      case 'end':
        st.setState({ path: null, dm: 0, at: null, undo: false });
        this.d.fx()?.carry(null, null); this.aim(); this.dress(false);
        return;
      case 'board':
        if (m.board.mine !== null) this.own = m.board.mine.path;
        if (this.quiet) { this.quiet = false; if (!this.carrying) this.dress(false); } else st.setState({ board: m.board, whole: null });
        return;
      case 'seen':
        if (m.path.length === 0) this.theirs.delete(m.by); else this.theirs.set(m.by, m.path);
        this.d.fx()?.others([...this.theirs.values()]);
    }
  }

  private knot(id: string): void {
    const p = linePost(id); const at = this.d.fx()?.knotAt(id, _k) ?? null;
    if (p === null || at === null) return;
    this.d.spark(at.x, at.y, at.z);
    knotSound(this.d.sound, at, p.coil);
  }

  /** `E` at a post is there while there is a wire to tie to it. */
  private aim(): void {
    for (const e of this.posts) this.d.targets.removeDynamic(e.id);
    this.posts = [];
    const path = useNightLineStore.getState().path;
    if (path === null) return;
    const key = this.d.interactKey();
    this.posts = LINE_POSTS.filter((p) => !path.includes(p.id)).map((p) => makeInteractable(`${POST}${p.id}`, 'post', p.x, p.z, 'Tie to', p.coil ? `the coil by ${p.name}` : p.name, key));
    for (const e of this.posts) this.d.targets.addDynamic(e);
  }

  /** The line that hangs, and whether it burns. */
  private dress(inOrder: boolean, path: readonly string[] = this.own): void {
    const fx = this.d.fx(); if (fx === null || this.carrying) return;
    const on = this.flags.has(LINE_FLAGS.lit);
    fx.line(this.flags.has(LINE_FLAGS.strung) || path.length > 0 ? path : []);
    if (inOrder || on !== this.burning || !on) fx.light(on, inOrder);
    this.burning = on;
  }

  /** Per frame. Allocates nothing. */
  frame(now: number): void {
    if (!this.here) return;
    const st = useNightLineStore.getState(); const f = this.d.feet();
    lineLive.x = f.x; lineLive.z = f.z;
    if (st.path !== null) {
      const last = st.path.at(-1) ?? null;
      if (this.d.hand(_h)) this.d.fx()?.carry(last, _h);
      let at: string | null = null; let undo = false;
      for (const p of LINE_POSTS) if (Math.hypot(p.x - f.x, p.z - f.z) <= LINE.useM) { if (p.id === last) undo = true; else if (!st.path.includes(p.id)) at = p.id; }
      if (at !== st.at || undo !== st.undo) useNightLineStore.setState({ at, undo });
    }
    if (st.board !== null && Math.hypot(LINE.start.x + 1.9 - f.x, LINE.start.z - f.z) > LINE_VIEW.tallyM) useNightLineStore.setState({ board: null });
    if (st.whole !== null && now - this.wholeAt > LINE_VIEW.keepMs) useNightLineStore.setState({ whole: null });
    const due = this.due;
    if (due !== null) {
      if (due.at === 0) { this.due = { at: now, scene: null }; this.d.firstLight(); return; }
      if (due.scene === null && this.d.inScene()) due.scene = now;
      if (due.scene !== null ? now - due.scene >= LINE_VIEW.litAtMs : now - due.at >= LINE_VIEW.patienceMs) { this.due = null; this.dress(true); this.d.sound('pylon_crackle', null, 0.9); }
    }
  }

  debug(): object { return { path: useNightLineStore.getState().path, own: this.own, burning: this.burning, due: this.due !== null, others: this.theirs.size }; }

  dispose(): void { this.onZone(null); this.d.fx()?.set([], null); }
}
