# Side stories

2026-12-25. A reviewer gave the words of the game a 7: right, but nothing you repeat to a friend. This is what the edges looked like, what stands there now,
and how to add the next one. Rules and data: SPEC §3.35. Canon: story bible §5.6.

## Every quest, read as a player meets it

"Worth telling" = somebody would repeat it. "Fine" = does its job, one good line. "Errand" = three things to fetch and a price.

| quest | was | what happened to it |
|---|---|---|
| q01 First Witness | fine | left: it teaches the word |
| q02 The Thin Hedgerow | errand | the forager stays for the one minute at dusk when both rosters are out, and sees them nod |
| q03 The Ember Yard | errand | Brann chalks your name on the yard door, and again every morning; the ash-sweeper may not touch it |
| q04 The Drowned Harbour | worth telling | left |
| q05 Static at Midnight | errand | the chewing stops and the hum does not: it is Tam, who hums while he works |
| q06 The Deep Cut | fine | left |
| q07 Lens and Latch | worth telling | left: "so it is a room, and not a sickness" |
| q08 Anvil Debt | errand | the heals go into three left boots, and nobody says a word; one of the boots does |
| q09 Thin Air | fine | left: there is nothing in the upper room but the sky |
| q10 Restore the Grove | worth telling | left: there was no column for the word |
| q11 to q16 | fine | left |
| q13 The Unaligned Pup | worth telling | left: it sneezed a puddle, and the puddle caught fire |
| q17 The Second Climb | fine | left |
| q18 Eight Bells | worth telling | left |

The favours villagers ask with the local model (`npcQuests.ts`) are errands by design: the server draws the goal, the model words it. They are not in this list.

## The six

| story | where, from | kind | the sentence somebody repeats |
|---|---|---|---|
| Over Here | Tide Route, Ember Badge | scary, then not | "There's a woman calling for help in the marsh every night, and it's a small Ewamon that once heard it work." |
| The Same Minute | Stormrook, Current Badge | odd | "Every clock in town is nineteen minutes slow, because of one woman looking up." |
| Two Lunches | Marrowdig, Circuit Badge | sad | "He feels so sorry for that mole whose owner never comes. He is the owner." |
| Tea for Two | Vesperveil, Fault Badge | quiet | "You sit still for half a minute with an old lady and a ghost. Her husband? No, she has no idea who he is." |
| The Quiet Siege | Siege Road, after the siege | funny | "One man has been besieging the town all his life. They signed a treaty. Not on Tuesdays, that's laundry." |
| The Queue | Solenne, from Act III | funny, then not | "Nobody knew what the queue was for. So they put the ledger at the end of it." |

In *Tea for Two* the best answer is to do nothing, and it is measured. In *Over Here* your own Ewamon is why it goes well: it stands in front of you before your foot
is down.

What stays: a murmink that says good evening, a sign in Stormrook, Wat at the pithead beside the mole, a third cup, Hob Tarrant at the soup stall and a note on his
tent, and people in the queue reading. Two or three people in each town speak of it from then on (`Townsperson.since`).

### They hear of each other

Only for somebody who finished both, and nothing asks for it: once the queue has its book, **Hob Tarrant** goes to Solenne to look himself up, and finds that his
family's siege never cost anybody a thing (his note and the town's board say where he is). Once the murmink says good evening, **Wat** gets a bun from Lin. Once the night line
burns (`stormrook.md`), **Mrs Harrow** is waved at from the pole.

## What makes one work

1. Somebody wants something small, and says it in their first breath.
2. The turn is a fact, never an explanation: "My husband? Goodness, no."
3. The player does something with their body: goes there, looks, waits, walks along with somebody slowly.
4. The last line stops early. Nobody says what it meant.
5. Something is different tomorrow, where the player passes anyway.
6. Not two of a kind next to each other.

## Adding one

- A row in `TALES`, posts in `TALE_POSTS`, words in `TALE_TALK` (`packages/content/src/data/tales.ts`). The later in the story, the higher its row stands.
- `taleProblems` walks every story from the first step to the last and complains about ground nobody reaches, twins, long lines and steps nobody takes.
- Things to put down are in render `stage/taleThings.ts`; a new kind is a few boxes.
- Two people in the street who speak of it afterwards, and a paragraph in the story bible.
- None of these words is recorded: they are read, not spoken.
