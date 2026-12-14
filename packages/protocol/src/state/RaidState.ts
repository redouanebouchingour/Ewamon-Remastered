/** §4.1 RaidState — broadcast to every client (no @view). hpPct is the only boss HP a client ever sees. */
import { MapSchema, Schema, type } from '@colyseus/schema';

/**
 * Giant raids (2026-12-14): one fighter's seat on the shared arena, so every client draws the other trainers' creatures:
 * the active creature's species, battle form ('' none), shiny, hp share, whether it is giant, and whether the trainer
 * is out (every creature down, or left).
 */
export class RaidSeat extends Schema {
  @type('string') name = '';
  @type('string') species = '';
  @type('string') form = '';
  @type('boolean') shiny = false;
  @type('float32') hpPct = 1;
  @type('boolean') giant = false;
  @type('boolean') fainted = false;
}

export class RaidState extends Schema {
  @type('string') id = '';
  @type('string') bossSpecies = '';
  @type('uint8') bossLevel = 1;
  /** 0..1, the only HP the client ever sees for a raid boss */
  @type('float32') hpPct = 1;
  /** 0 lobby · 1 fight · 2 enraged (hpPct < 0.3) · 3 catchWindow · 4 over */
  @type('uint8') phase = 0;
  @type('uint16') roundEndsInMs = 0;
  /** player uuid -> total damage */
  @type({ map: 'uint32' }) damageBoard = new MapSchema<number>();
  /** giant raids: player uuid -> the fighter's seat (at most RAID_MAX_PLAYERS = 4) */
  @type({ map: RaidSeat }) seats = new MapSchema<RaidSeat>();
  @type('float32') x = 0;
  @type('float32') z = 0;
}
