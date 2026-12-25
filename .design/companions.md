# Somebody, not a row

Round three, 2026-12-24. The player's own Ewamon: they know you, they have habits, they remember, and it grows from what you do anyway.
"Bond" is the word of the Majin and Tenjin bands (`battle/bond.ts`), so nothing here uses it: in the code it is **companion**, on the screen it is
the creature's own name ("Mossling's book").

## What a player notices

- **It lets you pet it.** Stand still in front of the one that walks with you, or beside any of the team at a camp, and `E` says "Pet Mossling". It turns to
  you, looks up at your face, and your hand comes down on its head. The camera drops to its height. What it does then is its temperament: the shy one
  leans back first, the grumpy one looks the other way and then does not.
- **It stands still when you walk up to it.** It used to be pushed ahead of you by its own path.
- **It has habits.** One for the road (left of you, right of you, close behind, or lagging), one for when you stand about (smells what grows there, looks at
  the water, turns once round before it lies down, watches the sky, digs), one for the camp (next to the fire, asleep before the others, on watch, close
  to you, going round to everybody). They are seeded by its id and its types, so they never change, and two of one species differ.
- **A camp is an evening with six of them.** At a fire: "Sit down with the team". You sit down, everybody comes out, each finds the place it likes, they look at each other, two of
  them are friends and lie side by side, one is always asleep first. Walk away and they come along.
- **It has a book.** Party or Box, "Open the book": where you met, the first win, the leader it finished, the fight it got through on 2 HP, what it was
  before it evolved, the summit. With the day. Nothing in it is made up, and it says so when there is little.

## What grows

`companionPoints` in content `companions.ts`, from what the server counted:

| what | how much | when |
|---|---|---|
| walking together | 1 per 500 m | it is the one that walks with you, outdoors |
| a won fight it was in | 1 | the battle's own transaction |
| an evening at a fire | 3 | sat down with the team; the same creature again after 20 minutes |
| healed after a hard fight | 2 | at a healer or a fire, when it was at a quarter of its HP or less |
| a page in its book | 3 | badge, Champion, legendary, evolution and every line below |

Five stages, at 0, 6, 25, 70 and 160 points. There is no bar and no number on the screen, only a sentence, and what was counted ("12 km on the road, 31 fights won").
Nothing goes down, there is no day in it anywhere, and **petting pays nothing**: it is there because it is nice. No battle number depends on any of it.

What a stage changes is how it behaves:

| stage | |
|---|---|
| 0 just met | lets itself be petted, with its eyes open and little of its weight |
| 1 used to you | keeps its place on the road (the habit of the road); gives a little more |
| 2 knows you | does what it likes while you stand about; shuts its eyes under the hand; looks up when you come near at a camp |
| 3 trusts you | all three habits are in its book |
| 4 your shadow | comes to you first when you sit down at a camp; leans in hardest |

The book writes a habit down once the creature has shown it to you: one at stage 1, the next at 2, the last at 3.

## The book: what it can hold

From the history every creature already had (`creature_events`, only the part since it came to you): met or hatched or came by trade, evolved, badge, Champion, legendary,
nemesis, bounty. New, in `companion_memories`:

- `firstWin`: the first fight it won with you, against whom and where. **Only for a creature that was yours from the day this was built**: for an older one nobody knows which was the first.
- `leader`: it landed the last blow on a gym leader, a member of the Elite or the Champion. Once per leader.
- `closeCall`: it stood at the end of a won fight on a twentieth of its HP or less. At most three.
- `firstCamp`: the first evening at a fire, and whose fire it was.
- `road`: 10, 42 and 100 km together.
- `summit`: it walked up to the Umbral Observatory with you.

One row per creature, owner, kind and `ref` (unique), so nothing can be farmed and no book passes about forty lines.

## Data

- `companions` (creature, owner): `walked_m`, `wins`, `camps`, `mends`, `camped_at`, `whole` (yours from the first day), `since`. Keyed by both: a creature that is traded starts afresh with its new
  trainer, and when it comes back the old book is still there.
- `companion_memories`. Both go with the creature and with the account.
- Written by the server when it happens: the battle's end inside its own transaction, the healer and the fire inside theirs, the road every 100 m and on leaving the room.
- `GET /companions` (the party: stages), `GET /creature/:id/book` (its owner only). The market shows the old history and never the book.
- `interact { kind: 'camp' }`: sat down at a fire; the room checks the fire and the distance.

## Other people

- What you do with yours, the trainers near you see: the hand on its head, the team round the fire, you sitting there. By the same code, so it looks the same.
- "Sit down with Kira": within reach of a fire where somebody sits, whoever's fire it is. Your team lies down behind you, outside theirs. The evening is a page on both
  sides, once for each other trainer, five in all.
- A raid counts as a fight won for those who fought it, and each kind of giant is a page once, five in all.
- What a crowd may cost is a number of bodies: 2, 4 or 6 of other people's by quality, three of a team at a fire where others lie, nothing past 26 m.

## The picture

Photo mode is where people take it home. It stays a file on the player's own machine: no upload, no service.

- **The team in it**: the one that walks with you, or everybody, called out round you for where the lens stands (the small ones in front, the big ones behind), or as they lie
  at the fire. Each stands, sits, sleeps, is happy or shows off, and looks at the camera, at you, at its neighbour or straight ahead; all at once or one by one.
- **The frame "Name and place"**: who is in it, where, and the day. An offered picture says what it is of instead of the day.
- **The lens takes everybody in** by itself when the team comes out, when it is asked ("Everybody in") and when the shape changes, until the player moves it. At a fire it looks over the flames and
  keeps the tent out of the way. Trees between it and the trainer step aside, as while playing; a switch keeps them.
- **Shapes** as the places people post them ask for: a story 1080 x 1920, a post 1080 x 1080 or 1080 x 1350, a wide one 1920 x 1080, each drawn at that size (not cut out of the
  screen), or twice that where the machine can. On a story nothing is written where the buttons of the app lie.
- **The game's name** small in the corner. A switch takes it off, and it stays off.
- **Offered once, softly**: the first that changes, the first shiny, the first evening with the whole team lying round the fire. One line for eight seconds with the photo key, after
  every card has had its turn. Never again, whether it was taken or not.
- **In the book**: a picture that was saved, copied or shared is a line, once per occasion, and the browser keeps a small copy beside it (`photo/album.ts`, IndexedDB, 120 at
  most). It is worth no points: nobody gets closer by a camera. The server checks the occasion (it did change today, it is a shiny, they do lie there); else it is "the first picture".
- **"Show a friend"** in the book: one page, 1080 x 1350: its picture, its name, since when, what it is like between you, the three best lines of the book, what was counted.

## How it is built

- Render: `sprites/creatureTender.ts` poses the bones the rig already has, after the mixer: the head toward a point, eyes shut or happy (`happyL`, `shutL`: they are in the models), ears, tail, a lean. What it
  turns is taken off again before the next step. `CharacterPool.setReach`: a hand on a point, bent knees for a small one.
- The crown of the head is measured once per model from its own vertices (as `creatureSeat.ts` does for a rider), so the hand lies on it and not in it.
- Client: `companion/` (habits, the camp's brain, the petting) pure and tested; `scene/CompanionViews.ts` puts it in the world.

## What a camp costs

Measured on 2026-12-25 in Mire Route, 1280 x 800, this laptop, all six of the team against the same place without them, medians of 37 to 87 readings of the GPU clock a case, the
cases in turn. The machine was full of other work: two runs of one case differ by up to half a millisecond.

| quality | GPU, ms more |
|---|---|
| low, by day | 0.7 |
| medium, by day | 0.4 |
| medium, at night: the bodies | 1.1 |
| medium, at night: the fire's light on top | 0.85 |

By day it is inside the 1 ms it was meant to cost (it was 1.35 for five the day before: the renderer's lamps and depth twins did most of that). **At night it is about 2 ms, over it**: six
bodies near a lamp and a fire are lit pixel by pixel. A body is 20 to 29 thousand triangles whatever its size on the screen, so what is left is mostly their shape, not their skin: a second,
lighter model for a camp's distance is the next thing to win. Whoever is lower than 0.6 m throws no cast shadow, and one that sleeps is posed every third frame (the main thread).

## Left out, on purpose

- A number, a bar, hearts, a daily treat, a creature that is sad because you were away.
- Any effect in battle.
- A cosmetic: a scarf has to fit 216 different necks. The behaviour is the reward.
- An upload, a share link, a gallery of other people's pictures. A picture is a file; who sees it is the player's business.
