/**
 * The night line of Stormrook, as the room keeps it (content `nightLine.ts`, SPEC §3.33). A client says "I tie it here"; whether somebody stands there, whether the
 * current gets that far and how many metres it all is, is decided here. Several trainers may each have a reel out at once. No Colyseus here.
 */
import { LINE, LINE_FLAGS, lineLength, linePost, lineRefusal, lineWhole } from '@ewa/content';
import type { Db, Repos, Tx } from '@ewa/persist';
import type { ClientPayload, LineBoard, LineRefusalDetail, ServerMessage } from '@ewa/protocol';

/** What it needs of a trainer. */
export interface Linesman {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly busy: boolean;
  readonly flags: ReadonlySet<string>;
}

export interface NightLineDeps {
  readonly repos: Repos & { readonly db: Db };
  now(): number;
  send(playerId: string, m: ServerMessage): void;
  /** to everybody else in the town: a line is longer than anybody's reach */
  others(playerId: string, m: ServerMessage): void;
  /** the story's steps, in the transaction of what earned them; what comes back tells the trainer, once it is through */
  flags(tx: Tx, playerId: string, steps: readonly string[]): Promise<() => void>;
}

/** Metres as they are kept and shown: decimetres, rounded up. */
export const toDm = (m: number): number => Math.ceil(m * 10 - 1e-6);

interface Reel { path: string[]; at: number; saving: boolean }

export class NightLine {
  private readonly reels = new Map<string, Reel>();

  constructor(private readonly d: NightLineDeps) {}

  /** A trainer's line so far, null = no reel out (tests). */
  pathOf(playerId: string): readonly string[] | null { return this.reels.get(playerId)?.path ?? null; }

  /** One message. A refusal comes back as its reason; null = done. */
  async on(p: Linesman, m: ClientPayload<'nightLine'>): Promise<LineRefusalDetail | null> {
    if (m.action === 'board') { this.d.send(p.id, { type: 'nightLine', event: 'board', board: await this.board(p.id) }); return null; }
    if (m.action === 'leave') { this.quit(p.id, true); return null; }
    if (p.busy) return 'lineBusy';
    const near = (at: { readonly x: number; readonly z: number }): boolean => Math.hypot(p.x - at.x, p.z - at.z) <= LINE.useM;
    if (m.action === 'start') {
      if (!p.flags.has(LINE_FLAGS.reel)) return 'lineNotYet';
      if (!near(LINE.start)) return 'lineFar';
      if (this.reels.get(p.id)?.saving === true) return 'lineBusy';
      this.reels.set(p.id, { path: [], at: this.d.now(), saving: false });
      this.show(p.id);
      return null;
    }
    const r = this.reels.get(p.id);
    if (r === undefined) { this.quit(p.id, true); return 'lineNone'; }
    if (r.saving) return 'lineBusy';
    if (m.action === 'untie') {
      const last = r.path.at(-1);
      if (last === undefined) return 'lineFar';
      if (!near(linePost(last)!)) return 'lineFar';
      r.path = r.path.slice(0, -1);
    } else {
      const post = linePost(m.post);
      if (post === null) return 'lineFar';
      if (!near(post)) return 'lineFar';
      const why = lineRefusal(r.path, post.id);
      if (why !== null) return why === 'tied' ? 'lineTied' : why === 'coil' ? 'lineCoil' : why === 'far' ? 'lineSpan' : 'lineShort';
      r.path = [...r.path, post.id];
    }
    r.at = this.d.now();
    this.show(p.id);
    if (m.action === 'tie' && lineWhole(r.path)) await this.whole(p, r);
    return null;
  }

  private show(id: string): void {
    const path = [...(this.reels.get(id)?.path ?? [])];
    this.d.send(id, { type: 'nightLine', event: 'line', path, dm: toDm(lineLength(path)) });
    this.d.others(id, { type: 'nightLine', event: 'seen', by: id, path });
  }

  /** The fifth lamp: the line goes in the book, and the first time so does the step of the story. */
  private async whole(p: Linesman, r: Reel): Promise<void> {
    r.saving = true;
    try {
      const { repos } = this.d; const m = lineLength(r.path); const dm = toDm(m);
      const first = !p.flags.has(LINE_FLAGS.strung);
      const { kept, tell } = await repos.db.transaction(async (tx) => {
        await repos.players.lock(tx, p.id);
        const kept = await repos.nightLines.record(tx, p.id, r.path.join(','), dm, new Date(this.d.now()));
        return { kept, tell: await this.d.flags(tx, p.id, m < LINE.tamM ? [LINE_FLAGS.strung, LINE_FLAGS.tam] : [LINE_FLAGS.strung]) };
      });
      tell();
      this.d.send(p.id, { type: 'nightLine', event: 'whole', path: [...r.path], dm, best: kept.best, before: kept.before, board: await this.board(p.id), first });
    } finally {
      this.reels.delete(p.id);
      this.d.others(p.id, { type: 'nightLine', event: 'seen', by: p.id, path: [] });
    }
  }

  private async board(playerId: string): Promise<LineBoard> {
    const { repos } = this.d;
    return repos.db.transaction(async (tx) => {
      const mine = await repos.nightLines.mine(tx, playerId);
      return { rows: (await repos.nightLines.board(tx, LINE.boardRows)).map((r) => ({ name: r.name, dm: r.dm })), mine: mine === null ? null : { dm: mine.dm, rank: mine.rank, path: mine.path.split(',') } };
    });
  }

  /** Now and then: whoever was drawn into something else or forgot the reel does not hold a wire. Null = their connection is gone for a moment: the wire waits (whoever does not come back is dropped by the room). */
  tick(player: (id: string) => Linesman | null): void {
    const now = this.d.now();
    for (const [id, r] of this.reels) {
      if (r.saving) continue;
      const p = player(id);
      if (p === null) continue;
      if (p.busy) this.end(id, 'left');
      else if (now - r.at > LINE.idleMs) this.end(id, 'time');
    }
  }

  /** No wire for this trainer any more. `say`: their screen may think otherwise, so they hear it either way. */
  quit(id: string, say = false): void {
    if (say && !this.reels.has(id)) this.d.send(id, { type: 'nightLine', event: 'end', why: 'left' });
    this.end(id, 'left');
  }

  private end(id: string, why: 'left' | 'time'): void {
    const r = this.reels.get(id);
    if (r === undefined || r.saving) return;
    this.d.send(id, { type: 'nightLine', event: 'end', why });
    this.drop(id);
  }

  drop(id: string): void {
    if (this.reels.delete(id)) this.d.others(id, { type: 'nightLine', event: 'seen', by: id, path: [] });
  }
}
