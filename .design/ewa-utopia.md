# Ewa Utopia: the wild area

Brief, 2026-12-19 (the user's design session). The binding parts land in the SPEC as they are built; this file is the
intent and the reasons.

## What it is

Prof. Wynn's research reserve, opened to trainers through a canyon gate on the north side of deepcut_route (badge
`circuit`, the route's own gate). One giant zone, `ewa_utopia`, kind `wild`, 768 x 768 m: every kind of land in one
place, where most non-legendary species, finals included, roam in the open in 3D, like the Wild Area of the Sword and
Shield generation and the open fields of creature-survival games. It is optional: the story never needs it.

Why it breaks the old rules on purpose:
- **Finals spawn wild here** (roster-coverage RC-6 and the 16-slot / 14-species table budget do not apply to kind
  `wild`). Everywhere else evolution stays something the player watches happen; Utopia is the reserve where the
  certain memories live.
- **Creatures are visible and roam** (server-side brains), where every other zone keeps the grass roll
  (`WILD_ENCOUNTERS=grass`, the user's call of 2026-10-20).

The user's decisions: off deepcut_route; badge-scaled levels; touch to battle plus a thrown orb with a bonus for an
unaware creature from behind; aggressive species charge into battle (the player has no hp); all biomes incl. floating
isles and a hidden grove; one giant zone; per-region weather, herds and ecology, raid dens and visible giants, shared
spawns; most non-legendaries; paths and rope bridges, bike and camps, updraft gliding, riding your own Ewamon. No
legendary or mythical spawns. Landmark art as OpenSCAD models.

## The map

768 m square, the south edge on deepcut_route's north edge (the handover lands in the middle 240 m; the rest of the
south edge is canyon wall). x grows east, z grows south (the zone convention).

```
 z -384 +---------------------------------------------------------------+
        |  Frosthorn Glacier  |   Starlit Grove (sealed)  |  Emberfall   |
        |  (snow, ice caves)  |   Skywell Isles over the  |  Caldera     |
        |                     |   cloud abyss             |  (volcano)   |
        |---------------------+  Thunderhead Plateau      +--------------|
        |  Lanternwood        |   (storm mesa)            |  Ashen Flats |
        |  (mushroom forest)  +---------------------------+  (cooled     |
        |                     |   Mirrorlake (islands)    |   lava)      |
        |---------------------+                           +--------------|
        |  Sunscar Mesa       |   Verdant Commons         |  Prism       |
        |  (red rock, ruins)  |   (meadow, entry)         |  Canyon      |
 z +384 +---------------------------- gate -------------------------------+
     x -384                                                          x +384
```

| Region | id | Look | Tier | Weather |
|---|---|---|---|---|
| Verdant Commons | `commons` | rolling meadow, tall grass, windmills | low | sun / rain |
| Mirrorlake | `mirrorlake` | great lake, islands, reeds, surf | low to mid | rain / fog |
| Lanternwood | `lanternwood` | giant glowing mushrooms, spore fog | mid | fog / rain |
| Sunscar Mesa | `mesa` | red mesas, sand, ruins, outlaw camp | mid | sun / sand |
| Prism Canyon | `prism` | crystal spires that glow at night | mid | clear |
| Ashen Flats | `ashen` | cooled lava plain, obsidian, steam vents | mid to high | sun / ash |
| Emberfall Caldera | `caldera` | active volcano, lava rivers | high | sun / ash |
| Thunderhead Plateau | `thunderhead` | storm mesa, lightning rods, standing stones | high | storm |
| Frosthorn Glacier | `glacier` | snow highland, ice, the melt river's source | high | hail / snow |
| Skywell Isles | `skywell` | floating isles over a cloud abyss, rope bridges | high | wind / clear |
| Starlit Grove | `grove` | cosmic garden under a permanent night sky | top | starfall |

The glacier's melt river runs through the Thunderhead gorge into Mirrorlake and out through the Commons; the caldera's
lava rivers cool into the Ashen Flats. The isles are high ground ringed by an unwalkable abyss, so one heightfield still
describes the world; rope bridges join them to the plateau so walking reaches everything (gliding is a shortcut).

## Levels and catching

Each regional slot has a tier. `low`, `mid`, `high` and `top` resolve per player from their badges (so two players see
the same creature at levels fit for each); `overlevel` creatures (alphas and the region giants, L60 to 70) are fixed
and walk the high regions from the first visit, as in the reference game. A catch cap by badges (4: L35, 5: L40, 6:
L45, 7: L50, 8: L55, Champion: any): above it an orb bounces off, in battle and in the throw.

## Life

Roaming creatures have a temperament (shy, aggressive, curious, territorial, docile) from their types and body, a day
rhythm (sleepers by day or by night), herds (a leader and followers of one family), and the existing food chain
(predators chase prey, the prey flees). Aggressive ones see the player like trainers do, roar, and charge; contact
starts a normal wild battle. Everyone in the zone sees the same creatures; the first to engage takes it.

The thrown orb: hold to aim at a creature within 15 m; the bonus is largest for an unaware creature hit from behind,
then asleep, then unaware from the front; an alert one is hard. A miss sends a shy creature running and makes an
aggressive one charge.

## Easter eggs

Original designs that nod to the game's homage species; in-game names stay original (the real inspirations appear only
in comments and design notes, the project's convention).

| Landmark | Nods to | Secret spawn |
|---|---|---|
| The Fallen Synthezoid: a giant android head half sunk in the Commons, a gem on its brow | vysion (Vision) | vysion by day, for a lead with honor >= 0 |
| The Drone Throne: a seat of broken drones on the far lake shore | ultraze (Ultron) | ultraze at night, for honor < 0 |
| The Gravity Crater: a training capsule in a perfect crater; seven star stones across the regions | zenryu (Goku) | none (legendary); the stones open the Wish Shrine |
| The Sunlion Wreck: a ship with a straw hat on its figurehead, a meat-on-the-bone campfire | sunjaw (Luffy) | none |
| The Nine-Tail Seal: nine fox-tail pillars round a seal, a noodle stand, a cliff of carved faces | raikitsune (Naruto) | none |
| The Cleaver Hill: a giant blade in a hill with a white bone mask on it | bankaiser (Ichigo), hollowmane | hollowmane at night, acier by day |
| The Ice-Lotus Garden in the glacier | hyoryu (Hyorinmaru) | none |
| The Five-Leaf Grimoire on a pedestal in Lanternwood | astaroth (Black Clover) | none |
| The Split Lab in Prism Canyon, one half burnt, one frozen | kelvyre (Mewtwo twist) | none |
| The Blindfolded Watcher before a void sphere in the grove | hollowolf (Gojo) | hollowolf in the grove |
| The Skull Bunker | castlemaw (the Punisher) | castlemaw at night |
| The Outlaw Camp with a hitching post and a journal on the mesa | lawlander / badlander (Arthur Morgan) | the honor split decides |
| The Three Pillars of Body, Mind and Soul | the legendary trio | none |
| The Kapsalon Scooter: a crashed delivery scooter and Yaschamp graffiti | Team Ewamon 2022 | none |

Finding every landmark (a discovery flag each) earns "Utopia Cartographer" and opens the Starlit Grove. Seven star
stones (weekly pickups) grant one wish at the shrine: an hour of 4x shiny odds in Utopia, three rare candies, or once the
title "Wishgranted". Five fan campers give small quests in the spirit of their heroes.

## Build order

M1 engine (kind `wild`, regions, per-body water / lava, streaming terrain), M2 roaming spawns, M3 orb throw and sneak,
M4 traversal, M5 weather / dens / giants, M6 art, M7 easter eggs and quests, M8 verification. Each lands as its own
commits with its SPEC part and CHANGELOG entry.
