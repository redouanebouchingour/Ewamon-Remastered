/**
 * The ring anvil of Cinderhold, as the room keeps it (content `ringForge.ts`, SPEC §3.31). Who has iron on the anvil and how it stands lives here and nowhere else:
 * a client says what it does (a breath, a blow, water), never what came of it. Several trainers may work at once, each on a ring of their own. No Colyseus here.
 */
import { RING_FLAGS, RING_FORGE, mayMake, newRing, ringCode, ringDone, ringLook, ringOrder, ringOrderFlags, ringPar, ringStep, ringWrong } from '@ewa/content';
import type { RingAct, RingWork } from '@ewa/content';
import type { ContentIndex } from '@ewa/core';
import type { Db, Repos, Tx } from '@ewa/persist';
import type { ClientPayload, RingForgeEvent, RingRefusal, ServerMessage } from '@ewa/protocol';

/** What it needs of a trainer. */
export interface Smith {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  /** in a battle, a trade, a scene, on their way somewhere */
  readonly busy: boolean;
  readonly flags: ReadonlySet<string>;
  /** who walks with them: works the bellows. Null = nobody is on its feet */
  readonly lead: string | null;
}

export interface RingForgeDeps {
  readonly repos: Repos & { readonly db: Db };
  readonly content: ContentIndex;
  now(): number;
  send(playerId: string, m: ServerMessage): void;
  /** to everybody near the anvil but them */
  others(playerId: string, m: ServerMessage): void;
  /** the ring round their orbs changed, for everybody to see */
  wear(playerId: string, code: string): void;
  /** the story's steps, in the transaction of what earned them; what comes back tells the trainer, once it is through */
  flags(tx: Tx, playerId: string, steps: readonly string[]): Promise<() => void>;
}

interface OnAnvil { w: RingWork; readonly species: string; readonly type: string; at: number; saving: boolean }

export class RingForge {
  private readonly works = new Map<string, OnAnvil>();

  constructor(private readonly d: RingForgeDeps) {}

  /** What a trainer has on the anvil (tests). */
  workOf(playerId: string): RingWork | null { return this.works.get(playerId)?.w ?? null; }

  /** One message. A refusal comes back as its reason; null = done. */
  async on(p: Smith, m: ClientPayload<'ringForge'>): Promise<RingRefusal | null> {
    if (m.action === 'rail') { await this.rail(p.id); return null; }
    if (m.action === 'leave') { this.quit(p.id, true); return null; }
    if (Math.hypot(p.x - RING_FORGE.stand.x, p.z - RING_FORGE.stand.z) > (m.action === 'start' ? RING_FORGE.useM : RING_FORGE.leaveM) && m.action !== 'wear') return 'ringFar';
    if (m.action === 'wear') return this.wear(p, m.id);
    if (p.busy) return 'ringBusy';
    if (m.action === 'start') return this.start(p, m.order, m.metal);
    const on = this.works.get(p.id);
    if (on === undefined) { this.quit(p.id, true); return 'ringNone'; }
    if (on.saving) return 'ringBusy';
    const act: RingAct = m.action === 'strike' ? { act: 'strike', place: m.place } : { act: m.action };
    // iron that went wrong for an order is not worth another blow: it is melted down (`start` again)
    const next = ringWrong(on.w) >= 0 ? null : ringStep(on.w, act);
    if (next === null) return 'ringCannot';
    on.w = next;
    on.at = this.d.now();
    this.show(p.id, on, m.action, m.action === 'strike' ? m.place : null);
    if (ringDone(next) && ringWrong(next) < 0) await this.made(p, on);
    return null;
  }

  private start(p: Smith, order: string | null, metal: string): RingRefusal | null {
    if (!mayMake(order, p.flags)) return 'ringNotYet';
    if (p.lead === null) return 'ringNoLead';
    if (this.works.get(p.id)?.saving === true) return 'ringBusy';
    const on: OnAnvil = { w: newRing(order, metal), species: p.lead, type: this.d.content.species(p.lead).types[0]!, at: this.d.now(), saving: false };
    this.works.set(p.id, on);
    this.show(p.id, on, 'start', null);
    return null;
  }

  private show(id: string, on: OnAnvil, act: 'start' | RingAct['act'], place: number | null): void {
    const { order, metal, heat, flare, marks, breaths } = on.w;
    this.d.send(id, { type: 'ringForge', event: 'work', act, place, order, metal, heat, flare, marks: [...marks], breaths, species: on.species });
    this.d.others(id, { type: 'ringForge', event: 'seen', by: id, act, heat, flare });
  }

  /** The last blow. One of their own goes in the book and round their orbs; an order goes to whoever asked for it. */
  private async made(p: Smith, on: OnAnvil): Promise<void> {
    on.saving = true;
    try {
      const { w } = on; const o = ringOrder(w.order); const code = ringCode(w, on.type);
      const first = !p.flags.has(o === null ? RING_FLAGS.own : o.flag);
      const { repos } = this.d;
      const tell = await repos.db.transaction(async (tx) => {
        await repos.players.lock(tx, p.id);
        if (o === null) await repos.rings.add(tx, p.id, code, on.species, RING_FORGE.keep, new Date(this.d.now()));
        return this.d.flags(tx, p.id, o === null ? [RING_FLAGS.own] : ringOrderFlags(o, p.flags));
      });
      if (o === null) this.d.wear(p.id, code);
      tell();
      this.d.send(p.id, { type: 'ringForge', event: 'made', order: w.order, code, breaths: w.breaths, par: o === null ? null : ringPar(o), first });
    } finally {
      this.works.delete(p.id);
    }
  }

  private async wear(p: Smith, id: string | null): Promise<RingRefusal | null> {
    const { repos } = this.d;
    const code = await repos.db.transaction(async (tx) => {
      await repos.players.lock(tx, p.id);
      return (await repos.rings.wear(tx, p.id, id)) ? repos.rings.worn(tx, p.id) : null;
    });
    if (code === null) return 'ringNone';
    this.d.wear(p.id, code);
    await this.rail(p.id);
    return null;
  }

  private async rail(playerId: string): Promise<void> {
    const { repos } = this.d;
    const m: RingForgeEvent = await repos.db.transaction(async (tx) => ({
      type: 'ringForge', event: 'rail',
      rings: (await repos.rings.rail(tx, playerId, RING_FORGE.railRows)).filter((r) => ringLook(r.code) !== null).map((r) => ({ name: r.name, code: r.code, species: r.speciesId, at: r.at.getTime() })),
      mine: (await repos.rings.mine(tx, playerId)).map((r) => ({ id: r.id, code: r.code, species: r.speciesId, worn: r.worn, at: r.at.getTime() })),
    }));
    this.d.send(playerId, m);
  }

  /** Now and then: whoever walked off, was drawn into something else or fell asleep on the bellows has no iron in the fire. Null = their connection is gone for a moment: the iron waits. */
  tick(player: (id: string) => Smith | null): void {
    const now = this.d.now();
    for (const [id, on] of this.works) {
      if (on.saving) continue;
      const p = player(id);
      if (p === null) continue;
      if (p.busy || Math.hypot(p.x - RING_FORGE.stand.x, p.z - RING_FORGE.stand.z) > RING_FORGE.leaveM) this.end(id, 'left');
      else if (now - on.at > RING_FORGE.idleMs) this.end(id, 'time');
    }
  }

  /** No iron of this trainer's any more. `say`: their screen may think otherwise, so they hear it either way. */
  quit(id: string, say = false): void {
    if (say && !this.works.has(id)) this.d.send(id, { type: 'ringForge', event: 'end', why: 'left' });
    this.end(id, 'left');
  }

  private end(id: string, why: 'left' | 'time'): void {
    const on = this.works.get(id);
    if (on === undefined || on.saving) return;
    this.works.delete(id);
    this.d.send(id, { type: 'ringForge', event: 'end', why });
    this.d.others(id, { type: 'ringForge', event: 'seen', by: id, act: 'water', heat: 0, flare: 0 });
  }

  drop(id: string): void { this.works.delete(id); }
}
