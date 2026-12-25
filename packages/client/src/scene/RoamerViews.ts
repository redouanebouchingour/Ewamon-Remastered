/**
 * The season's roamer, the client side (SPEC §3.32): the tracks of this trainer's own trail on the ground (render `worldFx.tracks`), the next of them to be
 * read with `E`, and where they end the creature itself. Where things lie follows from content `roamerTrail`, the same the server holds
 * every step of it against; which track is next is what the server says (`state/roamerTrail.ts`).
 */
import type { Group } from 'three/webgpu';
import { ROAMER_LEVEL, ROAMER_TALES, ROAMER_TRAIL, windOf } from '@ewa/content';
import type { CreatureBillboard, SpriteDescriptor, TrackMark } from '@ewa/render';
import { speciesName } from '../data/content';
import { trailHere, useTrailStore } from '../state/roamerTrail';
import type { DialogueUi } from '../state/ui';
import { NO_LEASE, sideFor } from './creatureTextures';
import type { LeaseSprites, SpriteLease } from './creatureTextures';
import { makeInteractable } from './interaction';
import type { InteractionTargets } from './interaction';

export const TRAIL_PREFIX = 'trail:';
const SIDE = sideFor('static');

export interface RoamerViewDeps {
  readonly parent: Group;
  readonly targets: InteractionTargets;
  selfId(): string;
  interactKey(): string;
  acquire(d: SpriteDescriptor): CreatureBillboard;
  descriptor(speciesId: string, key: string): SpriteDescriptor | null;
  readonly leaseSprites: LeaseSprites;
  height(x: number, z: number): number;
  marks(list: readonly TrackMark[]): void;
  send(id: string): void;
}

export class RoamerViews {
  private zoneId: string | null = null;
  private ids: string[] = [];
  private beast: { readonly bb: CreatureBillboard; readonly lease: SpriteLease } | null = null;
  private hidden = false;
  private readonly off: () => void;

  constructor(private readonly d: RoamerViewDeps) { this.off = useTrailStore.subscribe(() => this.apply()); }

  onZone(zoneId: string | null): void { this.zoneId = zoneId; this.apply(); }

  /** A battle is on: the creature fights on the stage. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    if (this.beast !== null) this.beast.bb.object.visible = !hidden;
  }

  private drop(): void {
    for (const id of this.ids) this.d.targets.removeDynamic(id);
    this.ids = [];
    if (this.beast === null) return;
    this.beast.bb.object.removeFromParent(); this.beast.bb.dispose(); this.beast.lease.release(); this.beast = null;
  }

  private apply(): void {
    this.drop();
    const t = useTrailStore.getState().trail; const here = trailHere(t, this.d.selfId(), this.zoneId);
    this.d.marks(here === null ? [] : here.plan.tracks.slice(0, here.open).map((s) => ({ x: s.x, z: s.z, yaw: s.yaw, species: t!.species })));
    if (here === null || t === null) return;
    const key = this.d.interactKey();
    const add = (id: string, at: { readonly x: number; readonly z: number }, verb: string, what: string): void => {
      this.d.targets.addDynamic(makeInteractable(id, 'track', at.x, at.z, verb, what, key, ROAMER_TRAIL.reachM));
      this.ids.push(id);
    };
    if (!here.lair) { const i = here.open - 1; add(`${TRAIL_PREFIX}track:${i}`, here.plan.tracks[i]!, 'Look at', 'the tracks'); return; }
    const { lair } = here.plan;
    add(`${TRAIL_PREFIX}lair`, lair, 'Walk up to', `${speciesName(t.species)} Lv ${ROAMER_LEVEL}`);
    const desc = this.d.descriptor(t.species, `${TRAIL_PREFIX}${t.species}`);
    if (desc === null) return;
    const lease = this.d.leaseSprites(t.species, SIDE) ?? NO_LEASE; const bb = this.d.acquire(desc);
    bb.setFacing(SIDE); bb.setPosition(lair.x, this.d.height(lair.x, lair.z), lair.z);
    this.d.parent.add(bb.object); bb.object.visible = !this.hidden;
    this.beast = { bb, lease };
  }

  /** `E` on one of ours: what is read there. A track is read at once; the creature at the end is met when the player says so. */
  read(id: string): DialogueUi | null {
    const t = useTrailStore.getState().trail; const here = trailHere(t, this.d.selfId(), this.zoneId);
    if (t === null || here === null) return null;
    const tale = ROAMER_TALES[t.species];
    if (tale === undefined) return null;
    const what = id.slice(TRAIL_PREFIX.length);
    if (what === 'lair') return { speaker: speciesName(t.species), lines: [tale.near], index: 0, targetId: id, noTalk: true, finish: 'Go closer', onFinish: () => this.d.send(what) };
    const i = Number(what.slice('track:'.length)); const spot = here.plan.tracks[i];
    if (spot === undefined) return null;
    this.d.send(what);
    return { speaker: 'Tracks', lines: [tale.tracks[i] ?? '', `They lead ${windOf(spot.yaw)}.`], index: 0, targetId: id, noTalk: true };
  }

  dispose(): void { this.off(); this.drop(); }
}
