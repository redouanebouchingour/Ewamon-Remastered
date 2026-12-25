/**
 * The guild's ground in Mirevale (SPEC §20.4.19, .design/together.md): what the room said of the guild's week (state/together.ts) stands on the meadow
 * (render `ZoneHandle.guildGround`), the fire burns and lights the grass, and `E` at it opens the guild's page. Nobody without a guild sees anything.
 */
import { GUILD_GROUND } from '@ewa/content';
import type { GuildGroundHandle } from '@ewa/render';
import { useTogether } from '../state/together';
import type { InteractionTargets } from './interaction';
import { makeInteractable } from './interaction';

export const GUILD_TARGET = 'guild:ground';
const FLAME_MS = 130;
const NEAR_M = 40;
const GLOW_NEAR_M = 24;

export interface GuildViewDeps {
  readonly targets: InteractionTargets;
  interactKey(): string;
  ground(): GuildGroundHandle | null;
  height(x: number, z: number): number;
  fx(kind: 'campfire' | 'warmth', x: number, y: number, z: number): void;
  /** the one fire light (render `FollowerPool.setFire`); Mirevale has no other fire that asks for it */
  glow(at: { readonly x: number; readonly y: number; readonly z: number } | null): void;
  sitting(): boolean;
}

export class GuildViews {
  private here = false;
  private shown = false;
  private flameAt = 0;
  private lit = false;
  private readonly off: () => void;

  constructor(private readonly d: GuildViewDeps) {
    this.off = useTogether.subscribe((s, was) => { if (s.work !== was.work) this.apply(); });
  }

  onZone(zoneId: string | null): void {
    this.here = zoneId === GUILD_GROUND.zoneId;
    this.apply();
  }

  private apply(): void {
    const w = this.here ? useTogether.getState().work : null;
    this.d.ground()?.set(w === null ? null : { built: w.built, work: w.work, stage: w.stage });
    if ((w !== null) === this.shown) return;
    this.shown = w !== null;
    if (this.shown) this.d.targets.addDynamic(makeInteractable(GUILD_TARGET, 'guild', GUILD_GROUND.x, GUILD_GROUND.z, 'Look', "your guild's week", this.d.interactKey(), GUILD_GROUND.reachM));
    else {
      this.d.targets.removeDynamic(GUILD_TARGET);
      this.dark();
    }
  }

  /** Every frame: the flames, higher in the last stage. */
  frame(now: number, x: number, z: number): void {
    if (!this.shown || now < this.flameAt) return;
    this.flameAt = now + FLAME_MS;
    const far = Math.hypot(GUILD_GROUND.x - x, GUILD_GROUND.z - z);
    const y = this.d.height(GUILD_GROUND.x, GUILD_GROUND.z);
    if (far < NEAR_M) {
      this.d.fx('campfire', GUILD_GROUND.x, y + 0.12, GUILD_GROUND.z);
      if ((useTogether.getState().work?.stage ?? 0) >= 5) { this.d.fx('campfire', GUILD_GROUND.x + 0.15, y + 0.55, GUILD_GROUND.z); this.d.fx('campfire', GUILD_GROUND.x - 0.1, y + 0.95, GUILD_GROUND.z + 0.1); }
    }
    if (this.d.sitting()) this.lit = false;
    else if (far < GLOW_NEAR_M) { this.lit = true; this.d.glow({ x: GUILD_GROUND.x, y, z: GUILD_GROUND.z }); }
    else this.dark();
  }

  private dark(): void {
    if (!this.lit) return;
    this.lit = false;
    this.d.glow(null);
  }

  dispose(): void {
    this.off();
    this.dark();
    this.d.targets.removeDynamic(GUILD_TARGET);
    this.shown = false;
  }
}
