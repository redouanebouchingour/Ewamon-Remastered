/**
 * SPEC §20.5.10: the client side of a cutscene. It turns a content `SceneDef` into something render's `SceneStage` can play in
 * the loaded zone and runs it on one clock: picture, voice, subtitles and cues all follow `tick`.
 *
 * While a scene plays the player's input is off, the canvas HUD is hidden, the server knows (`sceneState`: nothing may start on
 * the player) and the world holds still behind the picture (`hold`: the light, the weather and what the story's flags change).
 * The beat itself is told to the server at the scene's `release` cue, or at its end: a scene left halfway plays again, and
 * nothing the lines are about to say has already happened.
 *
 * It always ends: a body that does not load within `READY_MS` plays without it, a part that cannot be staged is passed over,
 * and everything borrowed is given back on every way out (played, skipped, the zone left, a battle started by the server).
 */
import { calmPart, compilePart, curtainAt, lineAt, partTime } from '@ewa/content';
import type { CastMember, PartTimeline, SceneAnchor, SceneDef, SceneHold, ScenePart, TimedLine, ZoneId } from '@ewa/content';
import type { CastBody, StageAction, StageCast, StageRequest } from '@ewa/render';
import { live, useCutsceneStore } from '../cutscene/state';

/** Holding the key this long skips the scene. */
export const SKIP_HOLD_MS = 900;
/** The most a part waits, under its curtain, for its bodies. */
export const READY_MS = 6000;
export const SKIP_KEYS: ReadonlySet<string> = new Set(['Space', 'Enter', 'NumpadEnter', 'Escape', 'KeyE']);
const FRAME_MAX_MS = 100;
/** From the last shot to the game's own camera. */
export const CAMERA_BACK_MS = 900;

export type CutsceneEnd = 'played' | 'skipped' | 'cancelled';
export interface Frame { readonly x: number; readonly z: number; readonly yaw: number }

/** The scene's sound (audio/AudioDirector.ts); every call is a no-op without audio. */
export interface CutsceneAudio {
  voiceMs(key: string): number | undefined;
  /** the recordings and stingers of a part, asked for before it opens */
  preload(voices: readonly string[], cues: readonly StageAction[]): Promise<void>;
  start(): void;
  voice(key: string): void;
  /** the voice being heard, 0..1; null = none recorded */
  level(): number | null;
  hushVoice(): void;
  cue(a: StageAction): void;
  pause(on: boolean): void;
  stop(fadeMs: number): void;
}

export interface CutsceneDeps {
  readonly stage: { begin(r: StageRequest): void; end(easeMs?: number): void; readonly ready: boolean };
  readonly audio: CutsceneAudio;
  zoneId(): ZoneId | null;
  /** where an anchor stands in the loaded zone; null = it is not there */
  frameOf(a: SceneAnchor): Frame | null;
  bodyOf(c: CastMember): { readonly body: CastBody; readonly heightM: number } | null;
  /** scattered looks of a crowd, as cast of their own */
  crowdOf(c: Extract<CastMember, { kind: 'crowd' }>): readonly CastMember[];
  /** the world's own people taking a part stand aside (and every other player, creature and follower near the set) */
  clearSet(npcs: readonly string[], on: boolean): void;
  /** the live light, weather and story changes wait behind the scene */
  hold(on: boolean): void;
  readonly env: StageRequest['env'];
  /** another zone's part: true once it stands (the curtain is down meanwhile), false = it cannot be staged */
  enterSet(zoneId: ZoneId | null, at: SceneAnchor): Promise<boolean>;
  /** how grey the zone the player is in stands now (0..2) */
  zoneGrey(): 0 | 1 | 2 | null;
  /** the player's own name, for the one line that says it */
  playerName(): string;
  setInputEnabled(on: boolean): void;
  inputAfter(): boolean;
  setHudVisible(on: boolean): void;
  hudVisible(): boolean;
  /** `sceneState` to the server */
  tellServer(on: boolean, id: string): void;
  reduced(): boolean;
  readonly target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
  hidden(): boolean;
}

export interface CutsceneOptions {
  /** the scene's story beat, for the lines it speaks */
  readonly beat?: { readonly lines: readonly string[]; readonly after: readonly string[] } | null;
  /** the world may change now (the `release` cue, else the end): the interact goes out here. Called once. */
  readonly onRelease?: () => void;
  /** answers a `look` / `starter` hold; the scene goes on when it resolves */
  readonly onHold?: (h: SceneHold) => Promise<void>;
  /** no recap card after a skip (a replay) */
  readonly quiet?: boolean;
  /** another scene follows at once (the opening's second half): the set changes on a cut */
  readonly chained?: boolean;
}

/** Back where the player stands. */
const HOME: SceneAnchor = { kind: 'player' };

interface Running {
  readonly def: SceneDef;
  readonly o: CutsceneOptions;
  readonly resolve: (e: CutsceneEnd) => void;
  part: number;
  tl: PartTimeline | null;
  /** ms into the part; -1 while it waits for its bodies */
  t: number;
  waited: number;
  voiceSaid: boolean;
  line: TimedLine | null;
  held: number;
  released: boolean;
  staging: boolean;
  /** the zone the player is in; a part may be set in another */
  readonly home: ZoneId | null;
  /** and how grey it was when the scene began: a later part that names no look goes back to it */
  readonly grey: 0 | 1 | 2 | null;
  /** the way back home is being built behind the curtain */
  leaving: CutsceneEnd | null;
  /** the cast NPCs this part took out of the world */
  taken: readonly string[];
}

export class CutsceneDirector {
  private run: Running | null = null;
  private keyAt = -1;
  private keyMs = 0;
  private paused = false;
  private titleId = 0;
  private titleLeft = 0;

  constructor(private readonly d: CutsceneDeps) {}

  get active(): boolean { return this.run !== null; }
  /** Position for tools and tests: the part, its ms and its length. */
  get at(): { readonly id: string; readonly part: number; readonly t: number; readonly total: number } | null {
    const r = this.run;
    return r === null ? null : { id: r.def.id, part: r.part, t: r.t, total: r.tl?.totalMs ?? 0 };
  }

  /** Plays `def` to its end. A scene already running is cancelled first. */
  play(def: SceneDef, o: CutsceneOptions = {}): Promise<CutsceneEnd> {
    this.finish('cancelled');
    return new Promise((resolve) => {
      const r: Running = { def, o, resolve, part: -1, tl: null, t: -1, waited: 0, voiceSaid: false, line: null, held: 0, released: false, staging: false, home: this.d.zoneId(), grey: this.d.zoneGrey(), leaving: null, taken: [] };
      this.run = r;
      this.d.setInputEnabled(false);
      this.d.setHudVisible(false);
      this.d.hold(true);
      this.d.tellServer(true, def.id);
      this.d.audio.start();
      useCutsceneStore.getState().set({ scene: { id: def.id, title: def.title, size: def.size }, subtitle: null, title: null, hold: null, recap: null });
      this.d.target.addEventListener('keydown', this.onKey, true);
      this.d.target.addEventListener('keyup', this.onKeyUp, true);
      // a scene that opens on a cut starts in the open; one that fades in waits behind the curtain
      live.curtain = def.parts[0]?.shots[0]?.open === 'fade' ? 1 : 0;
      live.white = false;
      void this.nextPart(r);
    });
  }

  /** Per frame, before the render: real ms. */
  tick(dtRealMs: number): void {
    const r = this.run;
    if (r === null) return;
    const dt = Math.min(FRAME_MAX_MS, Math.max(0, dtRealMs));
    const hide = this.d.hidden();
    if (hide !== this.paused) { this.paused = hide; this.d.audio.pause(hide); }
    if (hide) return;
    if (this.keyAt >= 0) {
      this.keyMs += dt;
      live.skip = Math.min(1, this.keyMs / SKIP_HOLD_MS);
      if (live.skip >= 1) { this.skip(); return; }
    }
    if (this.titleLeft > 0 && (this.titleLeft -= dt) <= 0) useCutsceneStore.getState().set({ title: null });
    const tl = r.tl;
    if (tl === null || r.staging || r.leaving !== null) return;
    if (r.t < 0) {
      r.waited += dt;
      if (!this.d.stage.ready && r.waited < READY_MS) return;
      r.t = 0;
    } else if (useCutsceneStore.getState().hold === null) r.t += dt;
    // a hold keeps the clock on its shot's last instant, where the picture still belongs to it
    const h = tl.holds[r.held];
    if (h !== undefined && r.t >= h.at - 1) {
      r.t = h.at - 1;
      if (useCutsceneStore.getState().hold === null) this.openHold(r, h.hold);
    }
    this.speak(r, tl);
    const c = curtainAt(tl, r.t);
    live.curtain = c.k; live.white = c.white;
    if (r.t >= tl.totalMs) void this.nextPart(r);
  }

  /** The player's answer to a `page` hold, or a tap in a conversation: on to what comes next. */
  advance(): void {
    const r = this.run;
    if (r === null || r.tl === null || r.t < 0) return;
    const st = useCutsceneStore.getState();
    if (st.hold === 'page') { this.closeHold(r); return; }
    if (st.hold !== null || r.def.size !== 'talk') return;
    const l = lineAt(r.tl, r.t);
    if (l === null) return;
    // cut the line short: to its end, never past a hold
    this.d.audio.hushVoice();
    r.t = Math.min(l.end, (r.tl.holds[r.held]?.at ?? Infinity) - 1);
  }

  /** Ends the scene now; what it told is on the recap card. */
  skip(): void {
    const r = this.run;
    if (r === null || r.leaving !== null) return;
    // a choice is never skipped: the scene goes straight to it
    const tl = r.tl;
    if (tl !== null) {
      for (let i = r.held; i < tl.holds.length; i++) {
        const h = tl.holds[i]!;
        if (h.hold === 'page') continue;
        this.keyAt = -1; this.keyMs = 0; live.skip = 0;
        if (useCutsceneStore.getState().hold !== null && i === r.held) return;
        r.held = i;
        this.d.audio.hushVoice();
        r.t = h.at - 1;
        return;
      }
    }
    this.finish('skipped');
  }

  /** Stops at once and gives everything back (a battle started, the zone or the game is left). */
  cancel(): void { this.finish('cancelled'); }

  private readonly onKey = (e: Event): void => {
    const k = e as KeyboardEvent;
    if (!SKIP_KEYS.has(k.code)) return;
    const hold = useCutsceneStore.getState().hold;
    // a choice on screen has the keys
    if (hold !== null && hold !== 'page') return;
    k.preventDefault();
    k.stopImmediatePropagation();
    if (k.repeat || this.keyAt >= 0) return;
    this.keyAt = 0; this.keyMs = 0;
  };

  private readonly onKeyUp = (e: Event): void => {
    const k = e as KeyboardEvent;
    if (!SKIP_KEYS.has(k.code) || this.keyAt < 0) return;
    k.preventDefault();
    k.stopImmediatePropagation();
    this.keyAt = -1; this.keyMs = 0; live.skip = 0;
    this.advance();
  };

  private async nextPart(r: Running): Promise<void> {
    r.staging = true;
    const first = r.part < 0;
    r.part += 1;
    const part = r.def.parts[r.part];
    if (part === undefined) { this.finish('played'); return; }
    if (!first) this.strike(r);
    if (part.zoneId !== null && part.zoneId !== this.d.zoneId()) {
      live.curtain = 1;
      const there = await this.d.enterSet(part.zoneId, part.anchor).catch(() => false);
      if (this.run !== r) return;
      if (!there) { void this.nextPart(r); return; }
    }
    const frame = this.d.frameOf(part.anchor);
    if (frame === null) { void this.nextPart(r); return; }
    await this.stagePart(r, part, frame);
  }

  private async stagePart(r: Running, written: ScenePart, frame: Frame): Promise<void> {
    const base = this.d.reduced() ? calmPart(written) : written;
    const part: ScenePart = { ...base, cast: base.cast.flatMap((c) => (c.kind === 'crowd' ? this.d.crowdOf(c) : [c])) };
    const tl = compilePart(part, { beat: r.o.beat ?? null, voiceMs: (k) => this.d.audio.voiceMs(k) });
    const bodies: Record<string, CastBody> = {};
    const cast: StageCast[] = [];
    for (const c of part.cast) {
      if (c.kind === 'crowd') continue;
      const b = this.d.bodyOf(c);
      if (b === null) continue;
      bodies[c.id] = b.body;
      cast.push({ id: c.id, kind: c.kind === 'player' ? 'person' : c.kind, heightM: b.heightM, at: c.at, yaw: c.yaw, hidden: c.hidden === true, listens: c.kind === 'player' });
    }
    r.taken = part.cast.flatMap((c) => (c.kind === 'person' && c.npc !== undefined ? [c.npc] : []));
    this.d.clearSet(r.taken, true);
    // a late or missing recording is no reason to wait: the line then plays without it
    void this.d.audio.preload(tl.lines.map((l) => l.voice), tl.actions.map((a) => a.action)).catch(() => undefined);
    r.tl = tl; r.t = -1; r.waited = 0; r.held = 0; r.line = null; r.voiceSaid = false;
    this.d.stage.begin({
      part: { timeline: tl, cast, frame, time: partTime(part), weather: part.weather ?? null, harvest: part.harvest ?? (r.part > 0 && part.zoneId === r.home ? r.grey : null) },
      bodies,
      env: this.d.env,
      clock: () => Math.max(0, r.t),
      voice: () => this.d.audio.level(),
      onCue: (a, skipped) => this.cue(r, a, skipped),
    });
    r.staging = false;
  }

  private cue(r: Running, a: StageAction, skipped: boolean): void {
    const x = a as StageAction & Record<string, unknown>;
    if (x.a === 'release') { this.release(r); return; }
    if (x.a === 'title') {
      if (skipped) return;
      this.titleLeft = x['ms'] as number;
      useCutsceneStore.getState().set({ title: { id: ++this.titleId, text: this.named(x['text'] as string), sub: x['sub'] === undefined ? null : this.named(x['sub'] as string) } });
      return;
    }
    // music and silence last: they count after a seek too; a sound passed over is not made up for
    if (!skipped || x.a === 'music' || x.a === 'hush') this.d.audio.cue(a);
  }

  /** `{you}` in a line or a title is the player's name (it is never recorded). */
  private named(text: string): string { return text.replaceAll('{you}', this.d.playerName()); }

  private speak(r: Running, tl: PartTimeline): void {
    const l = lineAt(tl, r.t);
    if (l === r.line) return;
    r.line = l;
    const st = useCutsceneStore.getState();
    if (l === null) {
      // the words stay up through the breath before the next line, and go when nothing follows in this shot
      const next = tl.lines.find((q) => q.start >= r.t);
      if (next === undefined || next.start - r.t > 700) st.set({ subtitle: null });
      return;
    }
    st.set({ subtitle: { speaker: l.speaker, text: this.named(l.text), over: l.over } });
    this.d.audio.voice(l.voice);
  }

  private openHold(r: Running, h: SceneHold): void {
    useCutsceneStore.getState().set({ hold: h });
    if (h === 'page') return;
    const answer = r.o.onHold?.(h) ?? Promise.resolve();
    void answer.catch(() => undefined).then(() => { if (this.run === r) this.closeHold(r); });
  }

  private closeHold(r: Running): void {
    const h = r.tl?.holds[r.held];
    r.held += 1;
    useCutsceneStore.getState().set({ hold: null });
    if (h !== undefined) r.t = h.at;
  }

  private release(r: Running): void {
    if (r.released) return;
    r.released = true;
    r.o.onRelease?.();
  }

  /** Clears the set of the part that ended. */
  private strike(r: Running, easeMs = 0): void {
    this.d.audio.hushVoice();
    this.d.stage.end(easeMs);
    this.d.clearSet(r.taken, false);
    r.taken = [];
    r.tl = null;
  }

  private finish(how: CutsceneEnd): void {
    const r = this.run;
    if (r === null) return;
    // filmed away from home: the player's own zone is put back first, behind the curtain
    if (r.home !== null && this.d.zoneId() !== r.home) {
      if (how !== 'cancelled') {
        if (r.leaving !== null) return;
        r.leaving = how;
        this.keyAt = -1; this.keyMs = 0; live.skip = 0;
        live.curtain = 1; live.white = false;
        useCutsceneStore.getState().set({ subtitle: null, title: null, hold: null });
        this.strike(r);
        void this.d.enterSet(r.home, HOME).catch(() => false).then(() => { if (this.run === r) this.conclude(r, how); });
        return;
      }
      void this.d.enterSet(r.home, HOME).catch(() => false);
    }
    this.conclude(r, how);
  }

  private conclude(r: Running, how: CutsceneEnd): void {
    this.run = null;
    this.keyAt = -1; this.keyMs = 0; this.titleLeft = 0;
    live.skip = 0; live.curtain = 0;
    this.d.target.removeEventListener('keydown', this.onKey, true);
    this.d.target.removeEventListener('keyup', this.onKeyUp, true);
    // the last shot flies back to the game's camera, except where something else takes the picture
    this.strike(r, how === 'played' && r.o.chained !== true && !this.d.reduced() ? CAMERA_BACK_MS : 0);
    if (this.paused) { this.paused = false; this.d.audio.pause(false); }
    this.d.audio.stop(how === 'cancelled' ? 0 : 600);
    this.d.tellServer(false, r.def.id);
    if (how !== 'cancelled') this.release(r);
    this.d.hold(false);
    this.d.setHudVisible(this.d.hudVisible());
    this.d.setInputEnabled(this.d.inputAfter());
    const recap = how === 'skipped' && r.o.quiet !== true ? { title: r.def.title, text: r.def.recap } : null;
    useCutsceneStore.getState().set({ scene: null, subtitle: null, title: null, hold: null, recap });
    r.resolve(how);
  }
}
