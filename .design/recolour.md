# Bring the colour back

After the title, 2026-12-27. The story says straight what the Office did: it took the wild Ewamon and the place went grey. The player saves Mire Route and Solenne, and five places stayed grey for ever.
This lets a Champion put that right, and gives the time after the title a goal that belongs to the story.

The user's calls (2026-12-27): colour spot by spot, from the Champion on, people remember, one Ewamon stays, colour on the map, money and items, and Varn brings back the last place herself.

## What the player does

1. **Quill asks** (Solenne, after `new_column`): here is the list of what we took, and where.
2. **Four spots a place.** A pale shape stands in a beam of light. `E` calls it by its name. It has to be in the Dex; if it is not, the game says which one it is and where it lives.
3. **It is there again**, and a circle of colour of 26 m opens round it and stays, today and next week. The sky clears over whoever stands in one.
4. **The fourth name** sends the colour over the whole place, then a short scene with somebody who lives there.
5. **One Ewamon stays** and goes along with whoever talks to it, once, at Lv 50.
6. **Varn.** When all five are back she puts her card away and reads the names of the last grey place herself.

| place | names | stays |
|---|---|---|
| Ash Route | Flampling, Embrock, Coalette, Moflame | Moblaze |
| Tide Route | Mudbub, Brookrawl, Slushpup, Glowtent | Kygra |
| Galvan Span | Ampmite, Stormchick, Gustuff, Shardling | Raidori |
| Marrowdig | Pebblit, Lithokrysm, Caldermole, Dustcub | Prismolith |
| Hollow Road | Nettlewisp, Zaptus, Hexroach, Murkrat | Hollowmane |

The Rift stays as it is: nothing was ever there to remember.

## How it is made

- **Flags are all of it.** `colour:list`, `colour:<zone>:<0..3>`, `colour:<zone>`, `colour:<zone>:friend`. No table, no migration, no story beat (34 are pinned), nothing in `ZoneDef`.
- Content `data/recolour.ts` (places, words) and `recolour.ts` (rules both sides use; `recolourProblems` runs in `validate`). `harvestStateFor` asks for `colour:<zone>` first.
- Server `game/recolour.ts` judges, `ZoneRoom.onColour` writes under the player's row lock: two presses are one circle and one Ewamon. The client names only what it stands before (`interact`, `npc`, `colour:<zone>:<n>`).
- Render: three circles beside the wave in `harvestBlend` (`setHarvestCircles`), lamps inside one burn, `worldfx/recolour.ts` is the light over a spot. Creatures, fish, prints and ripples follow the circles and the wave
  since this; before it they knew only the zone.
- Client `scene/RecolourViews.ts`. While the last wave runs the zone keeps its grey (`holding`), or the flag that says it is whole would turn everything at once. During a cutscene there are no circles.
- Six quests (q22 to q27) that show themselves once Quill has given the list, a row in "What is left", the guide's "near here", the map.

## To change something

- A place's four names: `RECOLOUR_PLACES`. `validate` says when a spot cannot be reached, stands on something, or a name can be had nowhere.
- How it feels: `RECOLOUR_VIEW` (times, the wave's speed), `MEMORY_LIGHT` (the beam), `RECOLOUR.circleM`.

## Left out

- Doing it together: everybody has their own world, a friend beside you sees their own colours.
- New wild Ewamon in the grass: the tables are everybody's.
