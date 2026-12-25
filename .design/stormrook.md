# Stormrook: the night line

Badge three to badge four, 2026-12-25. The town had one talk with Zia, a quest whose creatures live on the next route, and, since tonight, a clockmaker's tale. No place in it asked you to do
anything with the one thing it is about.

## The idea in one breath

Forty per cent of the power goes east every night, so one street in Stormrook goes dark at eight. The town had a line of its own once, and the posts are still standing. You take the reel and walk
it from post to post, until five lamps hang on one wire.

## What the player notices

1. **Fourteen old posts** with glass on their arms, four with a copper coil as thick as a barrel, five with a lamp that does not burn. A drum on the coil tower, empty.
2. **The map of the dark.** The child by the square has drawn one. That is the house, that is a bucket, that is where I hurt my knee.
3. **Dov Marrat's reel.** He was never told to take the posts down. "One, two, coil. Tam taught me that with a hammer."
4. **The walk.** The wire comes off the drum and hangs behind you. `E` ties it. The current carries two posts; the third has to be a coil. There are three hundred metres on the reel, and the plan on
   the screen shows what can be next. Nothing runs: the only question is which way round.
5. **What it costs.** The meter-reader puts his glasses on for it. Half of one per cent. He will write it small.
6. **It goes on.** The lamps come on one after the other, the way the current goes, over the roofs. "The bucket's red. Nobody said it was red."
7. **It stays on.** Every night from then on, on the line you strung. Tam Ossory, up on Galvan Span, who has lost the word for it, knocks twice and then hits the pylon with the flat of his hand.
8. **The tally.** The shortest line that lights all five, by name, with Tam's own under it: 217 metres, when he had the word for it. A shorter one is the one that hangs.

## Why this

The bells are flying against a clock. The anvil is your hands and a plan. This is the town itself as a riddle: you learn where everything is by thinking about how to get round it. It is on foot, it is quiet, and
two people doing it at once see each other's wire across the square.

It is Zia's hall in the feet. Her coils charge on every third turn; this current wants a coil at every third post, and a test holds the two numbers together. Nobody says so.

## The rule

- A line starts at the drum and goes from post to post, each once, at most 36 m a span.
- **Two posts, then a coil.** A coil sooner is allowed, and wasted.
- **300 m** on the reel. There are 142 ways to light all five. The shortest is 210.9 m; the nearest lamp first comes to 262.5; the longest that works leaves fifteen centimetres.
- The last knot can be undone where it was tied. Walking away, a fight or seven quiet minutes wind the reel up.
- **The server** checks that somebody stands at the post, that the current gets there and that the reel reaches, and counts the metres itself.

## The people

| who | where | |
|---|---|---|
| a child | by the square (was there) | has a map of the dark, and later a cat |
| Dov Marrat | by the hall (was there) | could not throw the reel away |
| the meter-reader | the east side (was there) | has written "forty" every night, and will go on doing so |
| Tam Ossory | Galvan Span (was there) | strung it first |

It takes nothing away from Act II. Everybody here knows that the power goes to a telescope; what the telescope is for is still Zia's to find out. That a town has five lamps' worth of doubt in it belongs to the same story.

## Rewards

The lamps. 2,500 and three Hyper Potions with the quest, the title "Night Linesman", and "One, Two, Coil" for a line shorter than Tam's.

## Data and layers

Content `data/nightLine.ts` and `nightLine.ts` (pure rules). Nothing in `ZoneDef` moved. `night_lines` (migration 0042) keeps each trainer's shortest, as the posts it goes by. Flags `line:*`; no gate,
beat or league row reads any. No light of the renderer's: a lamp is a pane that shines, a card round it and a card on the ground.

## Left out

- The shortest line of all hanging over everybody's town. It would show the answer to whoever is still looking for it.
- Other people's lamps: you see their wire while they carry it, and your own town at night.

## Played (real client, 2026-12-25), as far as it went

By script: the child, Dov Marrat, the drum, and the line as far as the sixth post, with a refused third post on the way (the plan rings only the coils then, and the notice says why). The wire hangs from the posts and to the hand, at
noon and at dusk. The run ended there: the laptop drew a few pictures a second that night and the time for the graphics card was up.

**Not seen in the real client**: the fifth lamp and its card in the world, the meter-reader's turn, the lamps coming on, the scene "The quiet street", the lamps on a later evening, and Tam on Galvan Span. The room test plays the story to
`line:lit`, the renderer's test counts the lamps coming on one after the other, the client's test throws the switch inside the scene, and the cards were photographed on their own at three sizes.

## Still weak

- The scene has been composed, not looked at. If one thing in it is wrong it is the camera: its high shot was placed from the map.
- Fourteen thin posts among fir trees are easy to miss from the ground; the plan is what makes them findable.
- The knot is a footstep on metal and the coil is the pylon's crackle until there is something better. The child's voice is described, not recorded.
- On a phone the plan lies where the team's strip ends; nobody has walked it with a thumb.
