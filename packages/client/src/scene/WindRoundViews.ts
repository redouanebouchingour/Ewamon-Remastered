/**
 * The bells of Skyrend, the client side (SPEC §3.28, §20.4.17): the poles and what each bell wears for this player (a sock, itself, a lamp), the perch and
 * its board as `E` targets, and the flight. `E` at the perch sends `windRound { start }`; the server answers `ready` and holds the trainer for
 * three seconds; then this lets the controller fly (`flight`, protocol `stepFlightOver`), on the lead or the lent bird, with a boost only when going with the
 * wind. The wind here is content's own clock from the take-off on, the same function the server holds every step against. What rang is what the
 * server says rang.
 *
 * Pure of three and of the DOM; World3D hands in the effects.
 */
import { ALL_BELLS, GREAT_BELL, ROUND, ROUND_FLAGS, bellY, bellsLeft, roundFloor, roundWind, withWind } from '@ewa/content';
import type { RoundBell, ZoneDef } from '@ewa/content';
import type { WindRoundEvent } from '@ewa/protocol';
import type { BellLook, BellSpot, PerchSpot } from '@ewa/render';
import { makeInteractable } from './interaction';
import type { Interactable, InteractionTargets } from './interaction';
import { NO_ROUND, roundLive, useWindRoundStore } from '../state/windRound';

export const PERCH_ID = 'round:perch';
export const BOARD_ID = 'round:board';
/** The bird climbs by itself for this long after the perch (ms). */
export const LIFT_MS = 1100;
/** Outside a flight the wind over the town turns this often (ms): the same wind, unhurried. */
export const IDLE_SWING_MS = 26_000;
/** The board stands this far beside the perch (m; render's perch is 2.4 m of it). */
const BOARD_Z = 4.7;
/** The board closes when its reader walks this far (m). */
const BOARD_M = 6;

/** What the controller asks while a flight is on. */
export interface FlightRules {
  boost(ax: number, az: number): boolean;
  /** the bird takes off by itself */
  lifting(): boolean;
  floor(x: number, z: number): number;
  mayLand(x: number, z: number): boolean;
}

export interface WindRoundDeps {
  readonly targets: InteractionTargets;
  interactKey(): string;
  send(action: 'start' | 'board'): void;
  height(x: number, z: number): number;
  reach(x: number, z: number): boolean;
  /** render's bells (null: no renderer) */
  bells(): {
    set(s: readonly BellSpot[], p: PerchSpot | null): void; state(id: string, l: BellLook): void; ring(id: string, k?: number): void; wind(d: -1 | 1): void;
    targets(ids: readonly string[] | null): void; fly(on: boolean, x?: number, y?: number, z?: number): void;
  } | null;
  sound(id: string, at: { x: number; y: number; z: number } | null, rate?: number): void;
  gust(x: number, y: number, z: number, dx: number, dz: number): void;
  /** the controller: get on, take off (null = down again) */
  mount(on: boolean): void;
  fly(rules: FlightRules | null): void;
  /** where the flier is and which way the camera looks */
  pose(): { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number; readonly vx: number; readonly vz: number };
  /** the lent bird leaves its place by the keeper while it flies */
  away(species: string | null): void;
  /** the lamps were lit just now, and the trainer is down */
  lampsLit(): void;
}

export class WindRoundViews {
  private zone = false;
  private flags: ReadonlySet<string> = new Set();
  private entries: Interactable[] = [];
  private startAt = 0;
  private dir: -1 | 1 = -1;
  private lampsNow = false;
  private chimes: { readonly at: number; readonly b: RoundBell }[] = [];

  constructor(private readonly d: WindRoundDeps) {}

  onZone(zone: ZoneDef | null): void {
    for (const e of this.entries) this.d.targets.removeDynamic(e.id);
    this.entries = [];
    if (this.active) this.stop();
    this.zone = zone?.id === ROUND.zoneId;
    this.lampsNow = false; this.chimes = [];
    useWindRoundStore.setState(NO_ROUND, true);
    if (!this.zone) return;
    const spot = (b: RoundBell): BellSpot => ({ id: b.id, x: b.x, z: b.z, foot: b.id === GREAT_BELL.id ? bellY(b) - 4 : this.d.height(b.x, b.z), y: bellY(b), size: b.id === GREAT_BELL.id ? 1.9 : 1.15 });
    const p = ROUND.perch;
    this.d.bells()?.set(ALL_BELLS.map(spot), { x: p.x + 0.4, z: p.z + 2.3, y: this.d.height(p.x + 0.4, p.z + 2.3), yaw: p.angle });
    const key = this.d.interactKey();
    this.entries = [
      makeInteractable(PERCH_ID, 'perch', p.x, p.z, 'Fly', 'the bells', key),
      makeInteractable(BOARD_ID, 'perch', p.x - 0.2, p.z + BOARD_Z, 'Read', 'the board', key, 1.6),
    ];
    for (const e of this.entries) this.d.targets.addDynamic(e);
    this.dress();
  }

  /** The player's flags as they are now: what the bells wear. */
  sync(flags: ReadonlySet<string>): void {
    if (flags === this.flags) return;
    this.flags = flags;
    this.dress();
  }

  /** Held on the perch, or in the air (also after the last bell, until the landing). */
  get active(): boolean { return useWindRoundStore.getState().phase !== null; }
  get holding(): boolean { return useWindRoundStore.getState().phase === 'hold'; }

  activate(t: Interactable): void {
    if (this.active) return;
    this.d.send(t.id === BOARD_ID ? 'board' : 'start');
  }

  onMessage(m: WindRoundEvent, now: number): void {
    if (!this.zone) return;
    const st = useWindRoundStore;
    switch (m.event) {
      case 'board':
        st.setState({ board: m.board, result: null });
        return;
      case 'ready':
        st.setState({ ...NO_ROUND, phase: 'hold', clock: m.clock, at: now + m.ms }, true);
        this.d.mount(true);
        if (m.species === ROUND.loan) this.d.away(m.species);
        this.turn(-1);
        this.dress();
        return;
      case 'bell': {
        const b = ALL_BELLS.find((x) => x.id === m.id);
        if (b === undefined) return;
        st.setState((s) => ({ rung: [...s.rung, m.id] }));
        this.toll(b, 1);
        const p = this.d.pose();
        this.d.gust(b.x, bellY(b) - 0.6, b.z, p.vx * 0.1, p.vz * 0.1);
        this.dress();
        return;
      }
      case 'done':
        st.setState({ phase: 'free', result: { clock: m.clock, ms: m.ms, best: m.best, before: m.before, board: m.board } });
        // the town answers: every bell once, low to high, and the great one under them
        this.chimes = [...ALL_BELLS].sort((a, b) => a.note - b.note).map((b, i) => ({ at: now + 500 + i * 190, b }));
        if (m.clock && m.before === null) this.lampsNow = true;
        this.d.bells()?.targets(null);
        return;
      case 'end':
        this.stop();
        if (this.lampsNow) { this.lampsNow = false; this.d.lampsLit(); }
        return;
    }
  }

  /** Down, called back, or out of the zone. The result stays on the screen for a while (`WindRoundHud`). */
  private stop(): void {
    useWindRoundStore.setState((s) => ({ phase: null, rung: [], result: s.result }));
    this.d.fly(null);
    this.d.mount(false);
    this.d.away(null);
    this.d.bells()?.fly(false);
    this.dress();
  }

  private toll(b: RoundBell, k: number): void {
    this.d.bells()?.ring(b.id, k);
    this.d.sound('bell_toll', { x: b.x, y: bellY(b), z: b.z }, b.note);
  }

  private turn(dir: -1 | 1): void {
    if (dir === this.dir) return;
    this.dir = dir;
    this.d.bells()?.wind(dir);
  }

  private dress(): void {
    const r = this.d.bells();
    if (!this.zone || r === null) return;
    const { phase, clock, rung } = useWindRoundStore.getState();
    const free = this.flags.has(ROUND_FLAGS.bells); const lit = this.flags.has(ROUND_FLAGS.lamps);
    for (const b of ALL_BELLS) r.state(b.id, lit || (phase !== null && clock && rung.includes(b.id)) ? 'lamp' : free || rung.includes(b.id) ? 'bell' : 'sock');
    r.targets(phase === 'hold' || phase === 'fly' ? bellsLeft(new Set(rung)).map((b) => b.id) : null);
  }

  /** The rules of the air, from the take-off on. */
  private rules(): FlightRules {
    return {
      boost: (ax, az) => withWind(performance.now() - this.startAt, ax, az),
      lifting: () => performance.now() - this.startAt < LIFT_MS,
      floor: (x, z) => roundFloor(ROUND.zoneId, x, z, this.d.height(x, z)),
      mayLand: (x, z) => performance.now() - this.startAt > 2 * LIFT_MS && this.d.reach(x, z),
    };
  }

  /** Per frame. Allocates nothing but at the turns. */
  frame(now: number): void {
    if (!this.zone) return;
    const st = useWindRoundStore.getState();
    const p = this.d.pose();
    if (st.phase === 'hold' && now >= st.at) {
      this.startAt = now;
      useWindRoundStore.setState({ phase: 'fly', at: now });
      this.d.fly(this.rules());
      this.d.sound('wind_gust', null);
    }
    const flying = st.phase === 'fly' || st.phase === 'free';
    const dir = flying ? roundWind(now - this.startAt) : st.phase === 'hold' ? -1 : Math.floor(Date.now() / IDLE_SWING_MS) % 2 === 0 ? -1 : 1;
    if (dir !== this.dir) {
      this.turn(dir);
      if (flying) this.d.sound('wind_gust', null);
      // the wind turns over the town: the nearest bell says so, softly
      else if (this.flags.has(ROUND_FLAGS.bells) && st.phase === null) {
        let near = ALL_BELLS[0]!;
        for (const b of ALL_BELLS) if (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(near.x - p.x, near.z - p.z)) near = b;
        this.toll(near, 0.4);
      }
    }
    if (flying) this.d.bells()?.fly(true, p.x, p.y, p.z);
    roundLive.x = p.x; roundLive.y = p.y; roundLive.z = p.z; roundLive.yaw = p.yaw;
    roundLive.withWind = flying && withWind(now - this.startAt, p.vx, p.vz);
    while (this.chimes.length > 0 && now >= this.chimes[0]!.at) this.toll(this.chimes.shift()!.b, 0.8);
    if (st.board !== null && Math.hypot(ROUND.perch.x - p.x, ROUND.perch.z + BOARD_Z - p.z) > BOARD_M) useWindRoundStore.setState({ board: null });
  }
}
