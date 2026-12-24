/**
 * A raid's view written into the broadcast `RaidState` (zone rooms, the Dreamrift's Deep, the Giant Den): only the
 * fields that changed are set, so a quiet round patches nothing. The countdown is whole seconds (it patches once a
 * second, not every tick); a seat's name comes from `nameOf` while the player is in the room.
 */
import { RaidSeat } from '@ewa/protocol';
import type { RaidState } from '@ewa/protocol';
import type { RaidView } from './raidSession';

export function mirrorRaidView(rs: RaidState, v: RaidView, nameOf: (playerId: string) => string | undefined): void {
  if (rs.id !== v.id) rs.id = v.id;
  if (rs.bossSpecies !== v.bossSpecies) rs.bossSpecies = v.bossSpecies;
  if (rs.bossLevel !== v.bossLevel) rs.bossLevel = v.bossLevel;
  if (Math.abs(rs.hpPct - v.hpPct) > 1e-7) rs.hpPct = v.hpPct;
  if (rs.phase !== v.phase) rs.phase = v.phase;
  const ends = Math.min(0xffff, Math.ceil(v.roundEndsInMs / 1000) * 1000);
  if (rs.roundEndsInMs !== ends) rs.roundEndsInMs = ends;
  if (rs.x !== v.x) rs.x = v.x;
  if (rs.z !== v.z) rs.z = v.z;
  for (const [pid, dmg] of Object.entries(v.damageBoard)) if (rs.damageBoard.get(pid) !== dmg) rs.damageBoard.set(pid, dmg);
  for (const pid of [...rs.damageBoard.keys()]) if (!(pid in v.damageBoard)) rs.damageBoard.delete(pid);
  // giant raids: each fighter's seat
  for (const [pid, seat] of Object.entries(v.seats)) {
    let row = rs.seats.get(pid);
    if (row === undefined) {
      row = new RaidSeat();
      rs.seats.set(pid, row);
    }
    const name = seat.name ?? nameOf(pid) ?? row.name;
    if (row.name !== name) row.name = name;
    if (row.species !== seat.species) row.species = seat.species;
    if (row.form !== seat.form) row.form = seat.form;
    if (row.shiny !== seat.shiny) row.shiny = seat.shiny;
    if (Math.abs(row.hpPct - seat.hpPct) > 1e-4) row.hpPct = seat.hpPct;
    if (row.giant !== seat.giant) row.giant = seat.giant;
    if (row.fainted !== seat.fainted) row.fainted = seat.fainted;
  }
  for (const pid of [...rs.seats.keys()]) if (!(pid in v.seats)) rs.seats.delete(pid);
}
