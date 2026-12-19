/** §4.1 SpawnState — a server-owned wild spawn. AOI-scoped through ZoneState.spawns (§4.2). */
import { Schema, type } from '@colyseus/schema';

export class SpawnState extends Schema {
  @type('string') id = '';
  @type('string') speciesId = '';
  @type('uint8') level = 1;
  @type('float32') x = 0;
  @type('float32') z = 0;
  @type('boolean') isAlpha = false;
  /** player uuid while a battle holds it; '' = free */
  @type('string') engagedBy = '';
  @type('uint32') despawnAtTick = 0;
  /** Phase D4: the 1/512 shiny tier (last field: earlier field indexes unchanged) */
  @type('boolean') isShiny = false;
  // ---- Ewa Utopia (2026-12-19, SPEC §3.22): roaming creatures; zero elsewhere (fields appended, indexes unchanged) ----
  /** facing, radians (atan2(dz, dx)) */
  @type('float32') heading = 0;
  /** `WILD_MODES` index: what it is doing (0 wander, 1 graze, 2 sleep, 3 alert, 4 chase, 5 flee, 6 curious, 7 hunt) */
  @type('uint8') mode = 0;
  /** `WILD_TIERS` index (0: not a roamer, `level` is its level; else the level comes from the viewer's badges) */
  @type('uint8') tier = 0;
  /** where it rolled in its tier's band, 0..1 (content `utopiaLevel`) */
  @type('float32') levelRoll = 0;
  /** a herd's id ('' alone) */
  @type('string') herd = '';
}

/** `SpawnState.mode` values, in index order. */
export const WILD_MODES = ['wander', 'graze', 'sleep', 'alert', 'chase', 'flee', 'curious', 'hunt'] as const;
/** `SpawnState.tier` values, in index order (index 0: none). */
export const WILD_TIERS = ['', 'low', 'mid', 'high', 'top', 'overlevel'] as const;
