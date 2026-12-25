# Vesperveil: the walk home

Badge five to badge six, 2026-12-25. The town had one talk with Nyx, a quest whose creature lives on the next road, and, since tonight, an old lady's tea. No place in it asked you to do anything after
dark, in a town where dark is the point.

## The idea in one breath

One of the lanterns goes along behind people at night, as far as they walk without looking round. Nobody has ever got far. You turn your back on it, and walk somebody home without knowing who it is or where
they live.

## What the player notices

1. **A post with a cord beside each of seven doors**, with a slip for everybody who lives there. Under every cord stand three small things: a broom, a tin bowl, boots, a bell. By day that is a street with people
   in it. Under the names at the house with the thatch there is a very old slip that says LINNET, and somebody has drawn a bird on it.
2. **A lantern on a hook by the graveyard gate**, its candle burnt right down every morning. The lantern-maker knows. "Nobody's ever got far. You would look, wouldn't you?"
3. **Turn your back on it.** It comes off the hook and goes along behind you, two steps off, at the height of a hand. You hear the steps. You can see it over your own shoulder, because the camera hangs there. Your
   trainer cannot, and must not.
4. **The candle goes out.** Two lengths of light, two of dark. You stand still in a street full of nothing, and then something is there: a tin bowl being pushed along a stone, with a nose.
5. **You look at the town.** Where have I seen a bowl? One thing heard leaves three doors, two leave one. At the cord you ask. If it is not this door the candle goes out, and there is something more to hear.
6. **It is the house with the thatch.** The lantern goes past you and hangs itself up. "You can look now. She's home."
7. **Who she was.** Whoever was late, she went along behind them with a light until they were in at their door. Every night. And nobody ever thought to ask which door was hers. They always thought the slip was
   about the bird.
8. **"All in."** Nyx Hollow has heard those two words for four hundred nights, after the reading stops, and taken them for the end of the form.
9. **There is always somebody.** The next evening another lantern hangs there. One a day, each with a door of its own, until everybody who is out is in. Your name goes on the cord, where others read it.

## Why this

The bells are flying against a clock, the anvil is your hands and a plan, the night line is a town as a riddle. This is walking slowly, listening, and not doing the one thing you want to. There is nothing to
catch, nothing to collect and nothing to be quick at. The worst that can happen is that you look, and there is nobody there.

**And "Over Here"** (the tide road) also has a voice at night. That one calls you out and is not what it says it is, and your own Ewamon stops you. This one never calls. It says nothing at all until it is home, and it is
exactly what it seems: somebody who is late. **"Tea for Two"**, in this same town, is half a minute on a step. The town's manners are the same in both, because it is the same town: they do not like to be looked at.

It is Nyx's hall on foot. Two of light and two of dark; anything that makes light brings the light back; a Ghost or a Dark one is at home in it. A test holds the numbers and the types to hers. What the hall leaves out,
and this does not: the dark is when you find something out.

## The rule

- After dark, at the hook, with your back turned. It follows your own steps round every corner, 2.6 m a second, and stops 2.3 m behind you. A trainer walks at 4.2, so you wait for it, and it is worth it.
- **Two beats of light, two of dark**, six seconds each. In the dark it stands where it is.
- **Look round** in the light for most of a second and it is gone. A corner is no looking round, and in the dark there is nothing to see: that is when you turn, or walk past it out of a dead end.
- **Run 14 m ahead** and it has lost you. Either way it hangs on its hook again, and what you heard tonight you still know.
- 2.6 seconds into every dark there is something to hear, once.
- **An Ewamon of Fire, Electric, Fairy or Cosmic** in front brings the candle back when you ask. A **Ghost or Dark** one sees in it, and the lantern walks on beside it. Without either you wait. No door is closed to anybody.
- **The server** walks the lantern itself, by where the trainer is and which way they look, on its own clock. A client can not say that it did not look.

## Seven doors

Seven things, three under each cord, so that any two of them stand together at exactly one door (`homewardProblems` checks it). The clue is out in the street, and the card on the screen never says which door it could be.

| door | | | |
|---|---|---|---|
| the house by the well | bell | step | broom |
| the house with the thatch | step | boots | bowl |
| the house on the east road | bell | boots | rosemary |
| the house under the graves | bell | bowl | chime |
| the shop | broom | boots | chime |
| the Healers | step | rosemary | chime |
| the Medium's house | broom | rosemary | bowl |

## The people

| who | where | |
|---|---|---|
| a lantern-maker | by the shop (was there) | makes them, and has one that keeps coming back |
| Linnet | behind you | was always the last one in |
| Nyx Hollow | by her chair (was there) | has been told good night four hundred times |
| the gravetender | the graves (was there) | has always had somebody waiting by his gate |

Whether Linnet was ever a woman nobody in Vesperveil could say. There was always a lantern. That is what a Ghost is here: the world remembering something it is no longer sure of. It takes nothing away from Act II, and
Nyx says nothing of the reading before she has told of it herself.

## Rewards

3,500, five Dusk Orbs and two Full Heals with the quest. The title "All In", and "Eyes Front" for a walk without looking round and without a wrong door. Your name on a cord. And her lantern, every night, by the house with the
thatch.

## Data and layers

Content `data/homeward.ts` and `homeward.ts` (pure rules). Nothing in `ZoneDef` moved. `home_walks` (migration 0045): one row a trainer a day. Flags `home:*`; no gate, beat or league row reads any. No light of the renderer's: a
lantern is a pane that shines, a card round it and a card on the ground.

## Left out

- A list of who has been walked home. There are six of them, they take turns, and nobody is counting.
- A voice in the dark. The tide road has one.
- Something that jumps out. It is only somebody who is late.

## Not seen yet

All of it. The machine had no room for a browser when this was made: the rules, the room, the card and the shapes are tested, and nobody has stood in the street. First to look at:

- whether the seven things can be told apart from the camera of the adventure view, at night, by the light of the lantern;
- whether the lantern stands between the player and the lens;
- the scene "All in", which was placed on paper;
- first person: there the camera is the trainer's eyes, and looking round with the mouse is not turning round.
