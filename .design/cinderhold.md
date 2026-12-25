# Cinderhold: a ring of your own

Badge one to badge two, 2026-12-25. The town had a memorial, a clerk, four people to talk to and Karn. Nothing in it was something you did.

## The idea in one breath

An orb is a gem in a ring, and the rings are Cinderhold work: the smith makes them all alike, because that is what the shop orders. People used to make their own, on an anvil at
the end of the lava jetty. You make yours, with your Ewamon at the bellows, and from then on it is round every orb you throw.

## What the player notices

1. **A hearth at the end of the jetty.** A brick hearth with a hood, a big pair of bellows, an anvil that is black down one side, a rail with rings on it. Cold.
2. **The smith.** Turn an orb over: the ring is from here. The anvil on the jetty was Karn's father's. Nobody has hit it since the fire.
3. **Brann Sorrel has the tongs.** The yardmaster was the bellows-boy. He was ten; the night it burned he had gone home for his supper. There is still a ring on that anvil, with two of its
   five places done.
4. **The old ring.** Your Ewamon goes and stands behind the bellows. Three breaths and the fire flares: the iron is white for three blows. That is exactly what the ring wants.
5. **Your own.** A metal, five places, and what each blow leaves depends on how hot the iron is: notches cold, studs red, wraps orange, horns white. The colour comes from whoever
   worked the bellows. There is no wrong ring.
6. **Karn comes out.** He heard it from the hall. "There's one in my forge with the same corner gone." He looks at it for a while. "He only ever had the one."
7. **It stays yours.** Round the orbs you throw at a roamer, round the orbs your team comes out of, for everybody who is there. It hangs on the rail with other trainers' rings, by name.
8. **The slate.** People start asking: a harness ring, a lamp ring, a ring for a boy in hospital in Solenne. Each can be made in a smallest number of breaths. What you made is in what they
   say in the street afterwards, and in Teo's case on his bedpost.

## Why this and not a race, and why here

The bells are movement and a clock. This is hands and a plan: nothing asks for speed, a turn waits as long as you do, and the question is in which order. It is also the first thing in the
game a player has made and other players can see. The brief had thought of Forgewall for an orb of one's own. It lies here because the rule of Karn's hall *is* a forge: three
flames and it flares for three turns, yours count as much as his, and water puts it out. The anvil has the same three numbers, and a test holds them together.

## The rule

- **Breath**: one degree hotter, red, orange, white. The third one flares: white for three blows, then cold. A breath into a flare does nothing, so it cannot be taken.
- **Blow**: leaves a mark by how hot the iron is, and takes a degree with it. The three places in the middle are struck left and right alike, so everything comes out as a design.
- **Water**: a degree down; it puts a flare out.
- **An order** is five marks. Hottest first and down as it cools is the whole craft: Sable's neighbour's ring takes eleven breaths from crown to foot and five in the right order.
- A blow that is wrong for an order ends it: melt it down, nothing is lost.
- **The server** has the iron. A client says "a breath", "a blow on the crown", and is told how it stands.

## The people

| who | where | what the anvil is to them |
|---|---|---|
| the smith | west of the square (was there) | has made the same ring for years |
| Brann Sorrel | the yard (was there) | the bellows-boy who went home for supper |
| Karn Emberlitt | his hall | two anvils with the same corner gone, and a father who had one |
| Sable's neighbour | (was there) | puts Teo on the slate |

Karn does not know what his forge is until Act III (story bible §4.4), and he does not find out here. He finds something that does not add up, and he is too decent a man to stop
thinking about it. Whoever plays on will know before he says it.

## Rewards

- The ring, for ever, and up to eight of them to change between. That is the reward.
- The first one: 800 money, five Ember Orbs to put it on, the title "Ringmaker".
- The slate: no money. The town says thank you in the street, and the title "By Appointment".

## Data and layers

Content `data/ringForge.ts` and `ringForge.ts` (pure rules). Nothing in `ZoneDef` moved: the hearth stands on piles in the lava, where nobody walks. A ring is a word of seven letters
(`s303031`: silver, five marks, Fire), saved in `orb_rings` (migration 0040), synced as `PlayerState.ring`, drawn by render `orbRing.ts`. Flags `ring:*`; no gate, beat or league row reads any.

## Left out

- Picking the place's side by hand: symmetry is what makes every ring look meant.
- A ring in the item icons: the aim, the bag and the shop keep the orb's own picture.
- Anything a ring does. It is a ring.

## Played (real client, 2026-12-25)

Before: past the memorial to Karn's door in half a minute; one scene, two tablets, four people with a line each.

After, by a script that reads nothing and knows every answer (a person takes four to five times as long): from the west road to the smith 6 s, Brann, the jetty, three breaths and three
blows on the old ring, 54 s in all; then one's own in 5 breaths, Karn's scene (35 s), an order from the slate in its fewest breaths. No refusal it had not asked for, no correction of its steps.

What the pictures changed: the slate stood before the lens; the ring hid whoever worked the bellows; the brickwork was a pink box; the hood stood between the camera and the rail; in Karn's scene the lens lay in the floor,
because over lava a point is measured from its bed; and in the last shot the trainer stood before him. The test, not the pictures, found the worst one: at four messages a second a quick hand lost blows.

## Still weak

- The ring round an orb in a battle is tested, not seen: the run that would have shown it did not get its turn.
- The last shot of Karn's scene and the first hook of the rail were moved after the last pictures.
- Nobody has listened to it. The bellows are a fire move played low, the water is a splash and some sand. The sound session has the list.
- Karn's new lines have no recording.
- With an Ewamon as big as a house the bellows look small.
- Three breaths do for the coal-carrier's ring whichever way you go: a first order, not a riddle.
