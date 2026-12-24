# Skyrend: the bells

Badge seven to badge eight, 2026-12-24. `third-hour.md` called it thin: a last gym, a shop and a view, 420 m on foot, and a quest that wants
a serpyre from the zone behind the town.

## The idea in one breath

Skyrend hung a bell for every badge: seven round the edge of the mountain, and the great one over the square. Whoever came for more than the badge
flew the round and rang them. Nobody has for forty years, so the town put a sock on every bell to get some sleep. You take the socks off.

## What the player notices

1. **Eight tall poles with something woollen on top.** They stand on the crags and the ridge from the first step into town, with long streamers
   that all lean the same way. A bell in a sock says nothing.
2. **The book.** Under-keeper Rowan Vane keeps the bell-book. Plenty come up for the badge; nobody has asked about the bells for forty years. The last line
   is somebody you know: Wynn, twenty-one, of Stormrook. Seven bells. She never rang the eighth.
3. **The socks.** The wool-spinner knitted them, the winter it was clear that nobody was coming. She has also knitted a scarf for the next
   challenger every year since. There are forty.
4. **The first flight.** The roost-keeper lends you his hoarfrowl. No clock. Fly up, pull seven socks and then the great one. Each bell has its
   own note. The wind is on: with it you are half as fast again, and every seven seconds it swings round.
5. **The lamps.** The astronomer comes out because she heard them. The eight poles stand where eight stars stood on chart one. She wants a lamp in
   each, lit on one round. This one has a clock.
6. **What stays.** Eight lamps over the town, every night from then on, bells that sound when the wind swings, streamers let loose, and people in
   the street who talk about it. Chart 301 has more points on it than chart 300: the first in three centuries.
7. **The round, for ever after.** A clock, a best time, ten names on the board by the perch, and the roost-keeper's own time to beat.
8. **Sylvane.** The rule of his hall is the wind you have just flown in: behind you first, then behind him, half as fast again.

## Why not a race through rings

Rings in a fixed order test steering, and in a small town that is thirty seconds of holding a key. Free flight already has two speeds, 13 and
19 m/s, which is almost exactly the hall rule's 50 %. So the wind decides the speed and the player decides the order. The nearest bell first
costs about a fifth more time than reading the wind (`wind-round.test.ts` holds that). It is a small riddle, it is short enough to go again at once, and it
teaches the last hall without a word about it.

## The round

- **Start** at the perch by the roost-keeper (`E`). A lead that can fly carries you itself; everybody else borrows the hoarfrowl. All fliers are
  equally fast.
- **Hold** three seconds on the perch, then the wind takes you. The clock starts when the server accepts the first flown step, so a slow line costs nothing.
- **Wind** along the east-west line, off the Ascent first (blowing west), turning every 7 s. Flying within 60 degrees of it gives 19 m/s, anything else 13.
- **Bells**: seven in any order, the great one last. Passing within 5 m rings it. Over a roof the bird climbs by itself.
- **End**: the last bell stops the clock. The bird is yours until you land. Landing early ends the round, and so do two and a half minutes.
- **The server** knows the wind, checks every step's speed against it, sees each bell passed on its own accepted positions, and writes the time.
  The client sends steps and the wish to start, never a time.

## Rewards

- First flight (the socks): the scarf, a held Speed Scarf, from the spinner.
- First round against the clock (the lamps): 6,000 money, two rare candies, two mythos orbs, and the title "Bellringer".
- After that only honour: "Downwind" for beating the roost-keeper, and the board.

## The people

| who | where | what the wait did |
|---|---|---|
| Rowan Vane, under-keeper | by the shrine (was there) | dusts a book nobody writes in |
| Ottla, the wool-spinner | her house, `skyrend.house2` | forty scarves, eight socks |
| the roost-keeper | the roost (was there) | keeps a bird saddled for a stranger, every morning |
| the astronomer | (was there) | never looked down |

Wynn in the book fits what is known: she is sixty-one now, forty years ago she was twenty-one, and she joined the Office thirteen years later. It is
also why it is Wynn who says they have waited forty years. Zeon is no exception: he was the stair-boy and lived here already.

## Thin Air

The serpyre stays in the quest, because saves hold it. It now comes to the town: a serpyre cannot leave a lamp alone (its Dex page says so). Once the
eight lamps burn, serpyre are in the grass at Skyrend, at the levels the Ascent has them, and a quest that asks for one meets one in one encounter of
five, as everywhere. Whoever would rather climb still can.

## The road to Sylvane

Nobody explains the last hall. The guide says his wind is the one over the town; the roost-keeper says what to do when it is against you (go across it, or go up); you fly in it, twice; Rowan
Vane says what Sylvane asked about you ("what you did when the wind was against you"); then Sylvane says his line and the strip over the arena shows the same arrow turning. Whoever walks past all of
it can: no step of it is a gate.

## Data and layers

Content `data/windRound.ts` (poles, bells, wind, times) and `windRound.ts` (pure rules). Nothing in `ZoneDef` moved: the poles stand on ground nobody walks or
are thin enough to walk through, the spinner lives in a house hall, the lines of people who were there changed. Fixtures prove it.

Flags: `skyrend:book`, `skyrend:wool`, `skyrend:bells`, `skyrend:lamps`, `skyrend:downwind`. Not one of them is read by a gate, a beat or the league.

## Left out

- Flying anywhere else. The bird knows one round.
- Ghosts of other fliers. You see others fly live; replays can come later.
- Anything inside the hall: that is the battle session's.
