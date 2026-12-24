# The second hour

Why somebody comes back after the first badge: the road from Mirevale's gym to the fourth badge, where Ewa Utopia opens. Walked and
changed on 2026-12-24, after the first hour (`first-hour.md`). Sources: the guide's own road over the real ground
(`packages/client/test/guide-road.test.ts`, `EWA_ROAD_LOG=1` prints it), the quests, scenes and unlocks read in order, the real client
with seeded accounts, and the server's own raids played by a model. In the climb simulation a newcomer stands before the fourth gym after
about 1.7 hours, with some 42 wild fights and 23 trainer fights behind them; real players will be slower.

## What was wrong

1. **The quests stopped after the first one.** A finished quest said nothing. It waited in a panel, and every quest after it stayed shut
   until somebody claimed it there. Going back to the person who asked did nothing: they repeated the same line. Whoever never opened Quests
   lost 5,300 money, a rare partner and the road signs that quests are.
2. **The road is empty and nothing says what lies beside it.** The whole stretch is 2.4 km, six minutes at a run. The direct way across
   a route passes one or two things in 200 m. Each route holds two trainers, two or three things on the ground, two or three hidden
   treasures and a raid, and the game named none of them.
3. **The best things were never mentioned at all:** raids, a legendary that wakes with the fourth badge, Ewa Utopia itself, TMs, fast travel,
   photo mode.
4. **Nothing to buy.** Potions, orbs, and a bicycle at 30,000 when a player has earned 20,000 to 30,000 in all. Held items had prices, art and a
   shelf in the shop, and no shop sold one.
5. **Gyms two to eight gave a badge and money**, nothing you could use.
6. **Rewards that came too late:** Grass orbs after the Grass route, Fire orbs after the Fire route, and a TM that taught nothing to anybody
   who could learn it.
7. **The guide led past Captain Maren** to Sable one zone further, and back. In Stormrook, Marrowdig and Skyrend it said "the healer is right
   here" and pointed nowhere: those towns have no healer's house. And across Mire Route, on the way to the second gym, it had no path at all:
   the exit it aimed for lay inside a rock, so there were no dots on the map and the arrow pointed straight through the forest.
8. **The first raid could not be won.** Thornback at Lv 18: no team under Lv 20 beat it, alone or with three.
9. **Cards behind the loading screen.** On a slow machine the reward card came up, paid and left before the world was on the screen.

## What changed

- **Near here.** Under the objective stands one more thing worth a few steps, with its own arrow and distance on foot: a raid that is open, the
  legendary, the road to Ewa Utopia, a tree this team can cut, brambles and who has to lead to burn them, a trainer, something on the
  ground. Only what the player can do now. A second line names a species a quest wants that lives in this grass at this hour.
- **Quests carry themselves.** A finished quest comes up as a card with the giver's thanks, pays, and names the next one. Saves that were stuck
  are helped at their next login. The people who ask say what is still missing, and thank you afterwards.
- **Badges two to eight** each have their own card, a move (Body Slam, Scald, Energy Ball, Stone Edge, Extrasensory, Heat Wave, Double Edge) and
  a line about what comes next. The moves were picked by how many species of that moment learn something new. Badges won before today
  still pay.
- **Worth knowing,** once each, when the road gets there: fast travel (Cinderhold), photo mode (Tide Route), raids (badge three), TMs
  (Stormrook), a bicycle once you can pay it, Ewa Utopia (badge four).
- **Shops** sell held items from Cinderhold on. The bicycle costs 12,000.
- **Quest orbs** are for the road ahead, and "Static at Midnight" pays a Speed Scarf.
- **The return card** names the next raid within eight hours that the team is up to, on the player's own clock: 17:00 to 24:00 UTC is
  the evening in Europe.
- Every way out of a zone is now where the road crosses the edge, on ground a player can reach.
- The guide goes to the nearest open scene first, says who runs each gym and why to go, and in towns without a healer's house says what to press.
- The raid on Mire Route is Lv 14 with half the bar.

## Per stretch, before and after

| stretch | on foot | new before | new now | the guide before | now |
|---|---|---|---|---|---|
| Mirevale to Cinderhold, badge 1 | 440 m | Dreamrift, PvP | also Fast travel, First Witness paid | no path across Mire Route; "on the road to Cinderhold", but she stands past it | the right road; a tree to cut (Nugget), brambles, two trainers, a raid |
| Cinderhold and Ash Route, badge 2 | 440 m | Guild, Market | also Body Slam, held items in the shop | "The story goes on here" | who Karn is; two caches, two trainers, fennorange for the quest |
| Saltmourn and Tide Route, badge 3 | 720 m | Factions, the rod, HM Surf | also Scald, photo mode, raids, the bicycle in reach | past Maren to Sable and back | Maren first; the driftwood tree, two caches, wraithtide at night |
| Stormrook and Galvan, badge 4 | 800 m | Giant Den | also Energy Ball, TMs, Ewa Utopia, the legendary at the pylon | hurt: "the healer is right here", no arrow | "press Heal party" |
| on to Deepcut | - | - | the road north to Ewa Utopia is named | Marrowdig, not a word on Utopia | the road, with its distance |

The walk itself is as long as it was (2.4 km). What changed is that there is something on it.

Raids, one player with a sensible team and the best move every turn (80 runs each):

| raid | boss | two levels over the boss | at its level | four under |
|---|---|---|---|---|
| Mire Route, before | Thornback Lv 18 | 14 % | 0 % | 0 % |
| Mire Route, now | Thornback Lv 14 | 88 % | 11 % | 0 % |
| Ash Route | Moblaze Lv 26 | 100 % | 90 % | 40 % |
| Tide Route | Kygra Lv 30 | 99 % | 98 % | 75 % |
| Galvan Span | Raidori Lv 34 | 96 % | 85 % | 54 % |

## Decisions

- Nothing here is a story gate, no zone layout moved, and the climb bands (`climb-sim.test.ts`) hold. The model does not use TMs or held items, so
  a player who does is a little stronger than its numbers.
- Quests are claimed by the client as the card comes up, over the same route as before. One that gives a creature still asks for a click, because
  the creature arrives in a scene of its own.
- Of several badges won before they had cards only the last is announced; the others wait under Achievements.
- Things on the ground are named only within 45 m, trainers within 70 m: enough to turn your head, not a shopping list.
- Daycare, camps and bounties are left as hard to find as they are: they pay too little at these levels to be worth a detour.

## Still weak

- **One cleared dream pays 27,800** (a Big Nugget sells for 20,000): more than all battles of the stretch together. The bicycle and every shop shrink
  beside it. Left alone, because it is the pay of the whole Dreamrift and not of this stretch.
- **Wraithtide and darkone** are out at night only, about one encounter in eleven; a night lasts 24 minutes. The line now says when they are here, not how long
  to wait.
- **Raids open once a day for half an hour per route.** Whoever plays in the morning never meets one.
- Guild, Market, trades and Factions need other people. With few players online their cards promise more than they hold.
- Saltmourn has no shop building: its shop opens from the menu only, and that is where the bicycle is.
- "Witness 30 species" counts every catch, the same species twice as well.
- The Mire Route raid is still steep: at its own level a team loses nine times in ten, two levels higher it wins nine in ten.
