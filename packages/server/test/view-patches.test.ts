/** rooms/viewPatches.ts: the shared rows are byte for byte what the library writes for each view, and clients decode them. */
import { Decoder, Encoder, StateView } from '@colyseus/schema';
import { createRng } from '@ewa/core';
import { BattleSummary, PlayerState, SpawnState, WatchBattlerState, ZoneState } from '@ewa/protocol';
import { describe, expect, it } from 'vitest';
import { shareViewPatches } from '../src/rooms/viewPatches';

/** What `SchemaSerializer.applyPatches` does with one patch. */
function patch(encoder: Encoder, views: readonly StateView[]): Uint8Array[] {
  const it = { offset: 1 };
  if (!encoder.hasChanges) return views.map((v) => encoder.encodeView(v, 1, it).slice(1));
  encoder.encode(it);
  const shared = it.offset;
  const out = views.map((v) => encoder.encodeView(v, shared, it).slice(1));
  encoder.discardChanges();
  return out;
}

/** One room played twice from the same seed: `shared` with the shared rows, without them otherwise. */
function play(shared: boolean, ticks: number): { frames: Uint8Array[][]; seen: string[]; truth: string[] } {
  const rng = createRng('view-patches');
  const state = new ZoneState();
  const encoder = new Encoder(state);
  if (shared) shareViewPatches(encoder);
  const views = Array.from({ length: 6 }, () => new StateView());
  const clients = views.map(() => new Decoder(new ZoneState()));
  const sees = views.map(() => new Set<string>());
  const players = new Map<string, PlayerState>();
  const frames: Uint8Array[][] = [];
  let made = 0;
  const send = (): void => {
    const out = patch(encoder, views);
    out.forEach((bytes, i) => clients[i]!.decode(bytes, { offset: 0 }));
    frames.push(out);
  };
  // the first full state, as a join sends it
  {
    const it = { offset: 0 };
    encoder.encodeAll(it);
    const at = it.offset;
    views.forEach((v, i) => clients[i]!.decode(encoder.encodeAllView(v, at, { offset: at }), { offset: 0 }));
    encoder.discardChanges();
  }
  for (let t = 0; t < ticks; t++) {
    state.tick += 1;
    if (made < 12 || rng.next() < 0.1) {
      const p = new PlayerState();
      p.id = `p${made++}`;
      p.name = `name ${p.id}`;
      state.players.set(p.id, p);
      players.set(p.id, p);
    }
    if (rng.next() < 0.05 && players.size > 8) {
      const id = [...players.keys()][rng.int(players.size)]!;
      const p = players.get(id)!;
      views.forEach((v, i) => {
        if (sees[i]!.delete(id)) v.remove(p);
      });
      state.players.delete(id);
      players.delete(id);
    }
    for (const [id, p] of players) {
      views.forEach((v, i) => {
        if (rng.next() > 0.05) return;
        if (sees[i]!.has(id)) {
          v.remove(p);
          sees[i]!.delete(id);
        } else {
          v.add(p);
          sees[i]!.add(id);
        }
      });
      if (rng.next() < 0.6) {
        p.x += rng.int(8) / 4;
        p.z -= rng.int(8) / 4;
        p.seq += 1;
        p.moving = !p.moving;
      }
      if (rng.next() < 0.05) p.lead = `species${rng.int(9)}`;
    }
    if (rng.next() < 0.1) {
      const b = new BattleSummary();
      b.id = `b${t}`;
      b.field.push(new WatchBattlerState());
      state.battles.set(b.id, b);
    }
    if (rng.next() < 0.1) state.spawns.set(`s${t}`, Object.assign(new SpawnState(), { id: `s${t}` }));
    send();
  }
  // one tick without a change of state, only of views
  const [id, p] = [...players][0]!;
  if (!sees[0]!.has(id)) views[0]!.add(p);
  send();
  sees[0]!.add(id);
  const view = (s: ZoneState, ids: Iterable<string>): string => JSON.stringify([...ids].sort().map((k) => s.players.get(k)?.toJSON() ?? null));
  return { frames, seen: clients.map((c, i) => view(c.state as ZoneState, sees[i]!)), truth: sees.map((x) => view(state, x)) };
}

describe('shareViewPatches', () => {
  it('writes the bytes the library writes, for views that come, go and overlap', () => {
    const own = play(false, 400);
    const shared = play(true, 400);
    expect(shared.frames.length).toBe(401);
    for (let t = 0; t < own.frames.length; t++) {
      for (let v = 0; v < 6; v++) expect(Buffer.from(shared.frames[t]![v]!).equals(Buffer.from(own.frames[t]![v]!)), `tick ${t}, view ${v}`).toBe(true);
    }
    expect(shared.seen).toEqual(shared.truth);
  });

  it('encodes a crowd once: two hundred who all see each other cost a fraction of what they did', () => {
    const time = (share: boolean): number => {
      const state = new ZoneState();
      const encoder = new Encoder(state);
      if (share) shareViewPatches(encoder);
      const views = Array.from({ length: 200 }, () => new StateView());
      const all = Array.from({ length: 200 }, (_, i) => Object.assign(new PlayerState(), { id: `p${i}` }));
      for (const p of all) state.players.set(p.id, p);
      for (const v of views) for (const p of all) v.add(p);
      patch(encoder, views);
      let best = Infinity;
      for (let t = 0; t < 12; t++) {
        for (const p of all) {
          p.x += 0.3;
          p.z += 0.1;
          p.seq += 1;
        }
        state.tick += 1;
        const t0 = performance.now();
        patch(encoder, views);
        best = Math.min(best, performance.now() - t0);
      }
      return best;
    };
    const own = time(false);
    const shared = time(true);
    console.log(`200 views of 200 rows: ${own.toFixed(1)} ms each its own, ${shared.toFixed(1)} ms shared`);
    expect(shared).toBeLessThan(own / 2);
  });
});
