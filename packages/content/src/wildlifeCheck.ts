/**
 * The checks of the wildlife layer (`data/wildlife.ts`), run by content `validate` and its own test: everybody lives in their zone's encounter
 * table (or is the evolved form of one who does), nobody is legendary (but the serpent, which only flies over), a hunter hunts by the food
 * chain and has a herd to hunt whose hours meet its own, and each sight can happen somewhere.
 */
import { ENCOUNTER_TABLES } from './data/encounters';
import { foodChain } from './data/ecosystem';
import { SPECIES } from './data/species';
import { LEGENDARY_IDS, MYTHICAL_IDS } from './data/statics';
import { SIGHTS, WILDLIFE, WILDLIFE_MIN_HEIGHT_M, wildlifeHours } from './data/wildlife';
import type { ZoneId } from './types';

export function wildlifeProblems(): string[] {
  const out: string[] = [];
  const by = new Map(SPECIES.map((s) => [s.id, s]));
  const banned = new Set([...LEGENDARY_IDS, ...MYTHICAL_IDS]);
  for (const [zone, rows] of Object.entries(WILDLIFE).sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (!ENCOUNTER_TABLES.some((t) => t.zoneId === zone)) { out.push(`wildlife ${zone}: no encounter table`); continue; }
    const links = foodChain(zone as ZoneId);
    for (const r of rows) {
      const tag = `wildlife ${zone}/${r.kind} ${r.species}`;
      const sp = by.get(r.species);
      const hours = wildlifeHours(zone, r.species);
      if (sp === undefined) { out.push(`${tag}: species unknown`); continue; }
      if (hours === null) out.push(`${tag}: not in the zone's encounter table`);
      if (banned.has(r.species)) out.push(`${tag}: a legendary or mythical does not graze`);
      if (sp.heightM < WILDLIFE_MIN_HEIGHT_M[r.kind]) out.push(`${tag}: ${sp.heightM} m tall, under ${WILDLIFE_MIN_HEIGHT_M[r.kind]} m`);
      const [lo, hi] = r.size;
      if (lo > hi || hi > 7 || (r.kind === 'herd' && lo < 3) || (r.kind === 'flock' && lo < 4) || (r.kind === 'pair' && (lo !== 2 || hi !== 2)) || ((r.kind === 'shy' || r.kind === 'curious' || r.kind === 'hunter') && hi !== 1)) out.push(`${tag}: size ${lo} to ${hi}`);
      if (r.lead !== undefined && (r.kind !== 'herd' || by.get(r.lead)?.evolvesFrom !== r.species)) out.push(`${tag}: ${r.lead} is not the grown one of this herd`);
      if ((r.kind === 'hunter') !== (r.prey !== undefined)) out.push(`${tag}: only a hunter has prey, and always`);
      if (r.prey === undefined) continue;
      if (!links.some((l) => l.predator === r.species && l.prey === r.prey)) out.push(`${tag}: does not hunt ${r.prey} (food chain)`);
      if (!rows.some((q) => q.species === r.prey && (q.kind === 'herd' || q.kind === 'flock'))) out.push(`${tag}: no herd of ${r.prey} here`);
      const theirs = wildlifeHours(zone, r.prey);
      if (hours !== 'any' && theirs !== 'any' && hours !== theirs) out.push(`${tag}: never out together with ${r.prey}`);
    }
  }
  if (new Set(SIGHTS.map((s) => s.id)).size !== SIGHTS.length) out.push('SIGHTS: duplicate id');
  for (const s of SIGHTS) {
    const cast = Object.entries(s.cast).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    if (cast.length === 0) out.push(`sight ${s.id}: happens nowhere`);
    for (const [zone, c] of cast) {
      const tag = `sight ${s.id}/${zone}`;
      if (by.get(c.species) === undefined) { out.push(`${tag}: species ${c.species} unknown`); continue; }
      if (s.id === 'serpent') { if (!banned.has(c.species)) out.push(`${tag}: the one overhead is a legendary`); continue; }
      if (banned.has(c.species)) out.push(`${tag}: ${c.species} is no wild creature`);
      if (wildlifeHours(zone, c.species) === null) out.push(`${tag}: ${c.species} is not in the zone's encounter table`);
      if (c.lead !== undefined && by.get(c.lead)?.evolvesFrom !== c.species) out.push(`${tag}: ${c.lead} is not what ${c.species} grows into`);
    }
  }
  return out;
}
