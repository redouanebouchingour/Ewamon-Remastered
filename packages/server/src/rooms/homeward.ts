/**
 * The walk home in Vesperveil, as the room keeps it (content `homeward.ts`, SPEC §3.37). The room walks the lantern behind each trainer by where they really are and which way they really look, so
 * that nobody has looked round because their client says so, or has not. No Colyseus here.
 */
import { HOMEWARD, HOMEWARD_FLAGS, HOMEWARD_ALL_IN, heardNext, homeDoor, homewardAt, homewardStep, leadHelp, lightTonight } from '@ewa/content';
import type { HomeLight, Homeward } from '@ewa/content';
import type { Db, Repos, Tx } from '@ewa/persist';
import type { ClientPayload, HomewardRefusal, ServerMessage } from '@ewa/protocol';

/** What it needs of a trainer. */
export interface Walker {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  /** which way they look (0 = +z) */
  readonly angle: number;
  readonly busy: boolean;
  readonly flags: ReadonlySet<string>;
  /** the types of the Ewamon beside them */
  readonly types: readonly string[];
}

export interface HomewardDeps {
  readonly repos: Repos & { readonly db: Db };
  now(): number;
  night(): boolean;
  send(playerId: string, m: ServerMessage): void;
  /** to everybody else in the town */
  others(playerId: string, m: ServerMessage): void;
  /** the story's steps, in the transaction of what earned them; what comes back tells the trainer, once it is through */
  flags(tx: Tx, playerId: string, steps: readonly string[]): Promise<() => void>;
}

const DAY_MS = 86_400_000;

interface Walk {
  readonly w: Homeward;
  readonly light: HomeLight;
  readonly day: string;
  readonly from: number;
  /** heard in this dark already */
  told: boolean;
  /** no wrong door so far, and nobody looked round tonight */
  front: boolean;
  saving: boolean;
}
/** What a trainer remembers of tonight, over a lantern that went out behind them. */
interface Tonight { readonly key: string; heard: number; front: boolean }

export class HomewardRoom {
  private readonly walks = new Map<string, Walk>();
  private readonly tonight = new Map<string, Tonight>();
  private readonly starting = new Set<string>();

  constructor(private readonly d: HomewardDeps) {}

  /** A trainer's lantern, null = nobody behind them (tests). */
  walkOf(id: string): Readonly<Homeward> | null { return this.walks.get(id)?.w ?? null; }

  /** One message. A refusal comes back as its reason; null = done. */
  async on(p: Walker, m: ClientPayload<'homeward'>): Promise<HomewardRefusal | null> {
    const near = (at: { readonly x: number; readonly z: number }, r: number): boolean => Math.hypot(p.x - at.x, p.z - at.z) <= r;
    if (m.action === 'cord') {
      const door = homeDoor(m.door);
      if (door === null || !near(door, HOMEWARD.useM)) return 'homeFar';
      const { repos } = this.d; const c = await repos.db.transaction((tx) => repos.homeWalks.cord(tx, door.id, HOMEWARD.names));
      this.d.send(p.id, { type: 'homeward', event: 'cord', door: door.id, names: [...c.names], walks: c.walks });
      return null;
    }
    if (m.action === 'look') {
      const { repos } = this.d;
      this.d.send(p.id, { type: 'homeward', event: 'hook', waiting: !(await repos.db.transaction((tx) => repos.homeWalks.done(tx, p.id, this.today()))) });
      return null;
    }
    if (m.action === 'leave') { this.quit(p.id, true); return null; }
    if (p.busy) return 'homeBusy';
    if (m.action === 'start') return this.start(p, near(HOMEWARD.hook, HOMEWARD.useM));
    const walk = this.walks.get(p.id);
    if (walk === undefined) { this.quit(p.id, true); return 'homeNone'; }
    if (walk.saving) return 'homeBusy';
    if (m.action === 'light') {
      if (leadHelp(p.types) !== 'light') return 'homeNoLight';
      if (!walk.w.lit) { walk.w.lit = true; walk.w.ms = 0; walk.w.looked = 0; this.show(p.id, walk, 'light'); }
      return null;
    }
    const door = homeDoor(m.door);
    if (door === null || !near(door, HOMEWARD.useM)) return 'homeFar';
    if (!walk.w.lit) return 'homeDark';
    if (!near(walk.w, HOMEWARD.doorM)) return 'homeBehind';
    if (door.id === walk.light.door) { await this.home(p, walk); return null; }
    // not here: the candle goes, and in the dark there is something to hear again
    walk.front = false; walk.told = false; walk.w.lit = false; walk.w.ms = 0;
    this.show(p.id, walk, 'door');
    return null;
  }

  /** The UTC day. */
  private today(): string { return new Date(this.d.now()).toISOString().slice(0, 10); }

  private async start(p: Walker, near: boolean): Promise<HomewardRefusal | null> {
    if (!p.flags.has(HOMEWARD_FLAGS.asked)) return 'homeNotYet';
    if (!near) return 'homeFar';
    if (!this.d.night()) return 'homeDay';
    if (this.walks.has(p.id) || this.starting.has(p.id)) return 'homeBusy';
    const { repos } = this.d; const now = this.d.now(); const day = this.today();
    this.starting.add(p.id);
    try {
      if (await repos.db.transaction((tx) => repos.homeWalks.done(tx, p.id, day))) return 'homeAllIn';
      const light = lightTonight(p.flags, now / DAY_MS); const key = `${day}:${light.id}`;
      if (this.tonight.get(p.id)?.key !== key) this.tonight.set(p.id, { key, heard: 0, front: true });
      const walk: Walk = { w: homewardAt(HOMEWARD.hook.x, HOMEWARD.hook.z), light, day, from: now, told: false, front: this.tonight.get(p.id)!.front, saving: false };
      this.walks.set(p.id, walk);
      this.show(p.id, walk, 'start');
      return null;
    } finally { this.starting.delete(p.id); }
  }

  private heard(id: string, walk: Walk): string[] { return walk.light.order.slice(0, Math.min(3, this.tonight.get(id)?.heard ?? 0)); }

  private show(id: string, walk: Walk, why: 'start' | 'clock' | 'light' | 'door'): void {
    const { w } = walk;
    this.d.send(id, { type: 'homeward', event: 'walk', why, lit: w.lit, x: w.x, z: w.z, heard: this.heard(id, walk) });
    this.d.others(id, { type: 'homeward', event: 'seen', by: id, state: w.lit ? 'lit' : 'dark' });
  }

  /** The right door: a name on its cord, and the first time a step of the story. */
  private async home(p: Walker, walk: Walk): Promise<void> {
    walk.saving = true;
    try {
      const { repos } = this.d; const { light, day, front } = walk; const first = !p.flags.has(HOMEWARD_FLAGS.walked);
      const tell = await repos.db.transaction(async (tx) => {
        await repos.players.lock(tx, p.id);
        await repos.homeWalks.record(tx, p.id, { day, light: light.id, door: light.door, front }, new Date(this.d.now()));
        return this.d.flags(tx, p.id, front ? [HOMEWARD_FLAGS.walked, HOMEWARD_FLAGS.front] : [HOMEWARD_FLAGS.walked]);
      });
      tell();
      this.d.send(p.id, { type: 'homeward', event: 'home', light: light.id, door: light.door, front, first });
      this.tonight.delete(p.id);
    } finally { this.drop(p.id); }
  }

  /** Every tick of the room: each lantern goes on a little. Null = that trainer's connection is gone for a moment: the lantern waits where it is. */
  tick(dtMs: number, player: (id: string) => Walker | null): void {
    const now = this.d.now();
    for (const [id, walk] of this.walks) {
      if (walk.saving) continue;
      const p = player(id);
      if (p === null) continue;
      if (p.busy) { this.end(id, 'left'); continue; }
      if (now - walk.from > HOMEWARD.idleMs) { this.end(id, 'time'); continue; }
      const { w } = walk; const said = homewardStep(w, p, dtMs, leadHelp(p.types) === 'dark');
      if (said === 'looked' || said === 'lost') { this.end(id, said); continue; }
      if (said !== null) { walk.told = false; this.show(id, walk, 'clock'); }
      if (!w.lit && !walk.told && w.ms >= HOMEWARD.hearMs) {
        walk.told = true;
        const t = this.tonight.get(id)!; const sign = heardNext(walk.light, t.heard); t.heard += 1;
        this.d.send(id, { type: 'homeward', event: 'heard', sign, heard: this.heard(id, walk) });
      }
    }
  }

  /** Nobody behind this trainer any more. `say`: their screen may think otherwise, so they hear it either way. */
  quit(id: string, say = false): void {
    if (say && !this.walks.has(id)) this.d.send(id, { type: 'homeward', event: 'end', why: 'left' });
    this.end(id, 'left');
  }

  private end(id: string, why: 'looked' | 'lost' | 'left' | 'time'): void {
    const walk = this.walks.get(id);
    if (walk === undefined || walk.saving) return;
    const t = this.tonight.get(id);
    if (t !== undefined) t.front = false;
    this.d.send(id, { type: 'homeward', event: 'end', why });
    this.drop(id);
  }

  drop(id: string): void {
    if (this.walks.delete(id)) this.d.others(id, { type: 'homeward', event: 'seen', by: id, state: 'off' });
  }
}

/** What the room says to somebody it cannot help. */
export const HOMEWARD_SAYS: Partial<Record<HomewardRefusal, string>> = {
  noLantern: 'The lantern is in Vesperveil.', homeFar: 'Go a little closer first.', homeBusy: 'Not right now. Finish what you are doing first.', homeAllIn: HOMEWARD_ALL_IN,
  homeNone: 'The ghost is not behind you any more. The lantern is back on its hook by the graves.',
  homeDark: 'The candle has gone out, so you cannot see the door. Wait for the light.', homeBehind: 'The ghost is not close behind you yet. Give it a moment.', homeNoLight: 'None of your Ewamon here can make light, so you have to wait.',
};
