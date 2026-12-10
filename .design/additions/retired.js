// Legacy rows the game no longer ships (2026-12-10).
//
// `.design/legacy/ewamon.js` stays a verbatim copy of the old game (core's fuzz reads only it), so a legacy species or
// move cannot be deleted there. The content generator (`packages/content/scripts/migrate-legacy.ts`) and the sprite
// pipeline (`tools/sprite-pipeline/src/legacy.ts`) drop these after merging the additions.
//
// Galaxion, Voltaura and Glacinid made way for the legendary trio of Body, Mind and Soul (Titanox, Vespera, Necrion,
// species.js). Their signature moves go with them; Spectral Burn stays (other species learn it). Saves are remapped by
// the persist migration `0029_legendary_trio.sql`.
//
// Dependency-free CommonJS, evaluated the same way as ewamon.js.

const EWAMON_RETIRED = {
  species: ["galaxion", "voltaura", "glacinid"],
  moves: ["Cosmic Pyre", "Sparking Grace"],
  // The legacy `world.js` league teams the sprite planner reads still name a retired species: it reads the species
  // that took the slot in content `data/league.ts` instead.
  teamReplacements: { galaxion: "hollowolf", voltaura: "stellaria", glacinid: "blizzraak" },
};

module.exports = { EWAMON_RETIRED };
