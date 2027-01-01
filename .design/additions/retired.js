// Legacy rows the game no longer ships (2026-12-10).
//
// `.design/legacy/ewamon.js` stays a verbatim copy of the old game (core's fuzz reads only it), so a legacy species,
// move or ability cannot be deleted there. The content generator (`packages/content/scripts/migrate-legacy.ts`) and the sprite
// pipeline (`tools/sprite-pipeline/src/legacy.ts`) drop these after merging the additions.
//
// Galaxion and Glacinid made way for the legendary trio of Body, Mind and Soul (Titanox, Vespera, Necrion, species.js).
// Their signature moves go with them; Spectral Burn stays (other species learn it). Voltaura went with them and came back
// on 2026-12-27, beside Vespera, with Sparking Grace. The persist migration `0029_legendary_trio.sql` remapped the saves of
// that day (a Voltaura became a Vespera, and stays one).
//
// Dependency-free CommonJS, evaluated the same way as ewamon.js.

const EWAMON_RETIRED = {
  species: ["galaxion", "glacinid"],
  // Bankai Sever went on 2027-01-01, when Bankaiser was drawn anew: Getsuga (moves.js) has its place and its numbers. The
  // persist migration `0049_getsuga.sql` renames it in every save.
  moves: ["Cosmic Pyre", "Bankai Sever"],
  // Wonder Guard went on 2027-01-01 (too strong: most attacks did nothing at all). The generator takes it off every species
  // that had it, and each keeps its other ability. The persist migration `0051_wonder_guard.sql` does the same in the saves.
  abilities: ["Wonder Guard"],
  // The legacy `world.js` league teams the sprite planner reads still name a retired species: it reads the species
  // that took the slot in content `data/league.ts` instead. Stellaria keeps Warden Aurelia's slot now that Voltaura is back.
  teamReplacements: { galaxion: "hollowolf", voltaura: "stellaria", glacinid: "blizzraak" },
};

module.exports = { EWAMON_RETIRED };
