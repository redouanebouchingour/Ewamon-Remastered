# Playing together

An MMO where the guild was a tag and a message, a friend was a name in a list, and "Wave" on somebody's card told nobody that it was meant for them.
Written on 2026-12-25. It has to work for three friends, for thirty strangers, and for one person whose guild is only them.

## 1. The guild's ground

A meadow in Mirevale (38, 23), south of the road from Mire Route: everybody who comes home passes it. You see your own guild's ground there, and nobody
else's. A fire burns in its middle from the day the guild exists. Round it is room for six things: benches, a well, a turnip bed, a soup stall, a cart, tents.

**Every week one of them is the work.** Members build it by playing as they do anyway. The week runs Monday to Monday, UTC.

| deed | points | | deed | points |
|---|---|---|---|---|
| wild battle won, trade, market stall | 1 | | battle won against a trainer or leader | 3 |
| catch, evolution, something dug up, dived for or burnt free | 2 | | a floor of the Dreamrift or the Giant Den that paid | 3 |
| a raid giant | 6 | | the bells of Skyrend, all eight | 4 |
| an evening at one fire with another trainer, once a day | 3 | | | |

The week's own deed counts double. A trainer adds at most 40 a day. Battles against other players add nothing: two friends could trade wins all evening.

| stage | the guild's points | pays each member | who gets there |
|---|---|---|---|
| 1 | 30 | 400 | one trainer, one or two evenings |
| 2 | 80 | 600, a Crest Orb | one trainer in an ordinary week. **The work stays for good** |
| 3 | 200 | 1,000, 2 Crest Orbs | three friends |
| 4 | 500 | 1,500, a Prism Orb | ten |
| 5 | 1,200 | 2,500, 2 Prism Orbs | thirty |

- The totals are fixed. A goal that grows with the number of members would make every new member a burden.
- A stage pays once a week per trainer, whatever guild they are in, and only who added 10 points. The most anybody can get is 6,000 a week; the route
  raids alone pay 14,600 a day. Last week's pay can still be collected.
- The ground grows while the week goes: crates at the first stage, the work itself at the second, lanterns at the third, the banner at the fourth, a high
  fire at the fifth. On Monday the dressing goes and the work stays.

## 2. Meeting

- **Go to a friend**: one press in the friends list or on the guild page. You stand beside them, in their copy of the zone. The rules of travel stay: you
  have been in that zone, you have its badge, you are in no battle, trade or raid. In a hall you stand at its door. Once a minute.
- **A guild mate** only while they are calling. Anybody can join a guild, so being in one is no consent.
- **Call the guild**: one button, no text: "Kira calls the guild to Mire Route", with "Go" beside it, for five minutes, once in ten. At an open raid it says so.
- Once a minute, to the same person once in five, also after a new login. "Friends may come to me" in the settings turns it off; a friend then reads the same
  words as when you are in a battle, so nobody has to explain themselves.
- Sitting at somebody's fire is the companions' work (SPEC §3.27); this brings you there.

## 3. Doing

**Two trainers side by side in one battle: not now.** Looked into on 2026-12-25. Core has one owner per side: the bench, the switch rules, the shared
transformation and the experience of whoever stands by. Two teams on one side need an owner per creature in core, two seats per side in the server's battle
(the one transaction that writes every fight of the game), "waiting for your mate" and an owner's filter in half the battle menu, and a third trainer on
the stage: about 700 lines in the riskiest files there are. Wild battles would need more, because core refuses them as doubles.
What already lets two people choose their own moves against one foe is the raid: every two hours on every route. So the call and "Go" lead there.
If it is built one day: against trainers only, one creature each, no bench. Then core needs no change.

## 4. A stranger

**Wave** (E on a trainer, or their card): they see that it is for them, and one key waves back. Then both cheer, or high five when they stand close.
- No text, no name to type, nothing to refuse: who does nothing has said nothing, and the other is not told.
- One wave per person until it is answered; without an answer again after ten minutes. Never across a block.
- Who waved back is kept under **People you met** in the friends list, so the nice one from yesterday can be asked to be a friend.
- The first time two people wave at each other, each finds a Spark Orb in the bag. Once per pair, ever, three a day; a full bag takes none and nothing goes wrong.

## 5. A quiet evening

The ground, the week and its pay work for one. "People you met" and the guild page say what to do when they are empty. Nobody online: no button that
cannot work.

## Decisions

- No guild money, no guild chest: a shared purse is a reason to fall out and a hole for stolen accounts.
- No list of who did least. The page names who added something, not who did not.
- What a member built stays when they leave.
