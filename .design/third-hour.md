# The third hour, and what comes after the title

From the fourth badge to the Champion and on. Walked and changed on 2026-12-24, after `first-hour.md` and `second-hour.md`. Sources: the guide's
own road over the real ground (`packages/client/test/guide-road.test.ts`, `EWA_ROAD_LOG=1` prints every leg), the climb simulation, the quests
and scenes read in order, and the real client with seeded accounts. In the simulation a newcomer stands at the fourth badge after about 1.8 hours
and beats Zeon after about 5.8, at Lv 58, with 20 species and some 140 battles behind them. Real players will be slower.

## What was wrong

1. **The guide stopped at the best part.** It knew eight gyms and the story's scenes. From Kirei's word in the league hall it had nothing to say:
   four fights, the peak of the game, without a name, a level or an arrow. After the credits it went silent for good, for everybody.
2. **Then it sent you 2.7 km back.** Bringing the hedgerow back is the best scene of Act III, and Wynn ends it with "then go to the Spire, she's early".
   The Spire was one zone away and Mire Route sixteen, so by distance everybody did the Spire first and was sent west from the door of the
   league hall, on foot. Fast travel makes it a short walk; nothing said so.
3. **The quests stopped at the fifth badge, for everyone.** "Bring your count to thirty" counted from the day it was asked, and so did 45, 60 and
   80: 215 catches in all. A newcomer has caught 7 times and holds 15 species by then, and 9 and 20 at the eighth badge. Four quests, 23,000
   money and nine rare orbs that nobody ever got.
4. **The quests ask for the rarest ones.** A yahit is one encounter in twenty, a miscarmen the same and only at night, an acier one in thirty. Each
   holds every later quest shut.
5. **No way into Vesperveil's hall, and none out.** Its cells touch only through runes. The guide pointed at Nyx straight through the walls, and
   afterwards at the door through the same walls. In the other halls it said "a gate is closed, look for its switch" and pointed at the leader.
6. **After the title there was everything and no word of it.** Ten legendaries, four shrines, twelve rematches, the tower, the crypt: only the
   Professor's panel summed it up, if asked. The map marked none of it, nor the goal at any time.
7. **A gap of eight levels.** The title falls at about Lv 58. The lowest rematch, Mira's, stood at 66 to 70.
8. **Noxmyth behind five wins against other players**, Lumyth behind Noxmyth. On a quiet evening neither exists.
9. **The journal told a new trainer how it ends:** five quests that begin with "Beat Champion Zeon" stood in it from the first minute.
10. Twenty of the scenes had the same reason: "The story goes on here."

## What changed

- **The guide goes all the way.** Each of the four hall fights has its type, its level and "fight 2 of 4"; a team that is too low is sent to the Spire,
  not to the capital's park ten levels under it. Every scene says why it is worth the walk. The hedgerow comes before the Spire.
- **Travel to ...** on the objective's card, when a town you have stood in saves three crossings or more. The map opens on the goal, marks it, and offers the same town.
- **Halls:** the next trainer by arrow, then the lever or the rune by name ("Look for a rune on the floor"), and by arrow after 40 seconds. The way
  out is pointed at once. `guide/hall.ts`, tested in all eight.
- **"Witness N" counts the whole journey**, 20, 25, 30, 40. Saves that were stuck are helped at their next login. The people who ask say what is still
  missing, and thank you.
- **What a quest asks for shows itself** in one encounter of five while the quest is open, at its own hour, in grass and water. An alpha, a shiny or a
  legend is never taken away. This helps the wraithtide and the darkone of the second hour too.
- **The Champion's road.** After the last scene the guide takes a Champion past 26 names, easiest first, nearest first among equals: ten old powers,
  twelve leaders, four guardians, "3 / 26". Nothing new was built for it; `guide/champion.ts` only puts what was there in order.
- **Beaten is not lost.** A legendary that was knocked out and never caught is back a day later, for whoever holds the title. It used to be gone for good.
- **Rematches are a ladder,** 58 to 62 with Mira up to 75 with Zeon, no step higher than two levels. **The Second Climb** pays for all twelve.
- **The orb that never misses.** A legendary is caught about three times in a hundred with a good orb. An Aether Orb lay on the floor of the Rift, a few
  steps from where the credits end; it is now the first thing the guide points at.
- **Three cards as the credits end:** the road, the battle tower, the count at the Eclipse Shrine. The title pays by itself.
- **On the way:** lessons (Vesperveil) and the roaming legend (badge six) are told once.
- The first night asks for Nyx Hollow, beaten again, instead of five players. The shrines say in which town they stand.
- The journal lists what follows the title once you hold it.

## Per stretch, before and after

Metres are the guide's road; "travel" with its button.

| stretch | on foot | travel | the guide before | now | new on the way |
|---|---|---|---|---|---|
| badge 4 to 5, Marrowdig | 700 m | - | "The story goes on here" | who Petra is, what she hands over; every step of the maze | Stone Edge, Strength, Ewa Utopia, The Deep Cut can be finished |
| badge 5 to 6, Vesperveil | 530 m | - | no way to the leader, nor out | medium, rune, hexer, rune, rune | lessons, Extrasensory |
| badge 6 to 7, Observatory and Forgewall | 910 m | - | five times "The story goes on here" | what each of them wants, and "five at Lv 39, heal first" | both bands, the roaming legend, Heat Wave, Bankaiser |
| badge 7 to 8, Skyrend | 420 m | - | - | why Sable waits, who Sylvane is | Double Edge, the roost-keeper's lessons, Thin Air can be finished |
| Act III to the hall | 3,650 m | 1,200 m | the Spire, then sixteen zones west | the hedgerow by one press, then the Spire | the trio of Body, Mind and Soul |
| the league | 50 m | - | **silent** | four names, four levels, the nurse | - |
| the title to the credits | 1,790 m | 310 m | ten zones on foot (and 2,720 m back to Zeon for whoever had gone to Mire Route) | Zeon, Quill, then Marrowdig by one press | - |
| after the credits | - | 5,060 m | **silent, no card** | 26 names, each with a level and a way | The Second Climb, the tower, the count |

The second climb, simulated (12 climbs per player, team as it stands after Zeon, no legendaries, no TMs, no held items):

| rematch | top | newcomer: first try | within three | careful: first try |
|---|---|---|---|---|
| Mira | 62 | 92 % | 100 % | 92 % |
| Zia | 66 | 67 % | 75 % | 92 % |
| Rell | 69 | 42 % | 75 % | 83 % |
| Veil | 72 | 33 % | 58 % | 75 % |
| Zeon | 75 | 8 % | 58 % | 42 % |

With the old levels the same newcomer beat Mira on the first try in 33 % of the climbs, after four times as much training.

For the newcomer that is about three hours of fights by itself, two for the careful one. With the ten old powers, four guardians (Lv 72), a hundred
witnessed for Noxmyth, a hundred and twenty for Lumyth and a hundred and forty for Kelvyre, ten hours are there and each has a next step.

## Decisions

- Nothing here is a story gate and no zone layout moved. The climb bands hold: the model never read the parts that changed, and the rematches lie behind the title.
- The road is an order, not a list to tick off: a tracked quest always goes first, and the story before both.
- Levers and runes are named before they are pointed at. The halls are riddles; the guide is for whoever is stuck, not for whoever is thinking.
- The objective ids of the changed quests stay (`witness_30`, `pvp_5`): live saves hold rows under them, and a claim wants every row done.
- Counts of the first act are left alone: the first hour is balanced around them.

## Still weak

- **Veil and Zeon are still walls** for a newcomer the second time: one in three and one in twelve on the first try. The guide says to train; it does not say with whom.
- Badge 7 to 8 was thin. It has the bells now: `.design/skyrend.md`.
- **The tower lowers levels and never raises them:** a creature under Lv 50 fights the Lv 50 opponents as it is.
- **One catch ends the roamer for the whole server** until the next season.
- Factions, trades and the market still need other people; bounties too.
- The daycare hatches at Lv 1, useful for collectors only, and nothing tells anybody it exists.
- There are few Aether Orbs (the Rift, two quests, two hunts), and no other orb is much good against a legendary.

## A second look: losing, scenes, the Champion's room (2026-12-25)

A reviewer played the later accounts as a stranger. What was done about the points of this stretch:

- **After a defeat nobody stands before the winner any more.** In a town the healer comes to you and the team is healed where it stands, so the
  way back to Zeon is one press and not 55 m and a door; from a route you wake at the healer of the nearest town you know, in Ewa Utopia at a camp
  you found. It costs nothing, "Stay here" and "Not now" stand beside it, and whoever chose to stay finds the same button on the objective. A
  trainer before such a team is somebody to talk to, not a "Challenge" the server refuses (SPEC §3.30, `rest-after-defeat.test` on both sides).
- **"Witness 100: 5" beside "Witnessed 83" was true, for a played account too.** The quest counts catches, the Dex counts species met. They have
  words of their own now (the words session: "Witness" and "Met").
- **Your trainer listens.** A nod at the end of a line, the weight on the other leg in a long one, the speaker's worry on their own face, their eyes
  on whoever spoke last. The render works it out from the scene's lines, so no scene had to be rewritten; what a scene asks of them goes first.
- **The pictures of three films:** a soft shade under white subtitles, Wynn whole while a partner is chosen, crystals in the Rift with a dark foot
  and cut faces.
- **The Champion's room.** The walls go on up to a gallery and a vault that is open over the ring, with the sun of Ewa over the throne where a pink
  square was. The benches are empty on the way in and full when he fights (render notes "The Champion's room").
