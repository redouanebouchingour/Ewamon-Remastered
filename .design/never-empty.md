# The world never feels empty

Round three, 2026-12-24, after `first-hour.md` and `second-hour.md`: at any hour, with any number of players online, there is something to do, somebody was
here before you, and something waits for you tomorrow. The numbers are from the server's own `RaidSession` played by a model (a team of six, the best
move every turn; `packages/server/test/raid-odds.test.ts` guards the bands), and from the content tables.

## What a player notices

- **There is always a raid.** Every route's giant stands there every two hours for half an hour, round the clock; in Ewa Utopia one den is always lit.
  Whoever arrives late finds a raid too: one that is over makes room for the next.
- **You never stand there alone.** Join, and the free places fill: the teams other trainers left behind when they stopped playing, and the people who live
  on that road, each with a line of their own. A real trainer who joins takes a companion's place.
- **Somebody camped here.** Whoever stops on the road leaves a small fire. Rest at it and your team is healed, once; they hear who came by.
- **A flower** stands where a challenge run lost a creature: the species, the level, whose it was.
- **Your team was busy while you were away.** "Your team stood beside Kira in a raid, and won. It left you 200." "Kira and Tom rested at your fire."
- **An egg by your fire.** The first fight you win on a day finds one. It hatches after eight hours, whether you play or not, and waits as long as you
  like. When you stop, the log-in page says when.
- **The market has a stall of its own:** three creatures a day, one of them hard to find.
- **No job of the day waits for somebody else to be online,** and a missed day takes nothing away.

## 1. Raids

What each raid was and is, one player with a sensible team; "company" = the two people who live there.

| raid | team | alone, nobody beside you | alone, with company | two friends, with company | four friends |
|---|---|---|---|---|---|
| Mire Route, Thornback Lv 14 | at its level | 52 % | 94 % | 97 % | 94 % |
| | four levels under | 1 % | 74 % | 69 % | 8 % |
| Ash Route, Moblaze Lv 26 | at its level | 89 % | 100 % | 100 % | 100 % |
| | four under | 39 % | 97 % | 99 % | 100 % |
| Tide Route, Kygra Lv 30 | at its level | 97 % | 100 % | 100 % | 100 % |
| | four under | 74 % | 98 % | 100 % | 100 % |
| Galvan Span, Raidori Lv 34 | at its level | 83 % | 100 % | 100 % | 100 % |
| | four under | 50 % | 99 % | 99 % | 100 % |
| Deepcut, Prismolith Lv 40 | at its level | 90 % | 86 % | 98 % | 100 % |
| | four under | 9 % | 67 % | 77 % | 100 % |
| Hollow Route, Wraithtide Lv 44 | at its level | 50 % | 88 % | 99 % | 100 % |
| | four under | 14 % | 70 % | 83 % | 83 % |
| Siege Route, Acier Lv 48 | at its level | 75 % | 98 % | 100 % | 100 % |
| | four under | 40 % | 85 % | 100 % | 100 % |
| The Ascent, Pyrothal Lv 56 | at its level | 70 % | 81 % | 98 % | 100 % |
| | four under | 27 % | 65 % | 94 % | 100 % |
| Ewa Utopia, Rambull Lv 60 | at its level | 27 % | 83 % | 82 % | 57 % |
| Ewa Utopia, Raikoni Lv 65 | at its level | 57 % | 72 % | 98 % | 100 % |

100 raids per cell (Ewa Utopia 60). A fight with company takes 4 to 15 rounds.

- The player takes off 25 to 60 % of the bar beside two companions: the company helps, it does not carry. When the player's last creature is down the raid is
  over, and whoever took off less than a twentieth of the bar is not paid.
- With two ghosts and one of the locals it is about the same: 85 to 100 % at the giant's level, 65 to 100 % four under. A ghost is lifted to at least the locals' level.
  Before that a ghost ten levels under the giant took a stronger helper's seat: Mire Route 42 % instead of 100 %, Siege Route 62 % instead of 85 %.
- The table is for the best move every turn. Somebody who only ever presses the first button wins, at the giant's level: Mire 88 %, Ash 98 %, Tide 100 %, Galvan 92 %,
  Deepcut 85 %, Hollow 87 %, Siege 92 %, Ascent 93 % (60 raids each, the two locals beside them). Always the move with the highest number, whatever its type, is a poor plan
  on the last two: Siege 22 %, Ascent 13 %.
- **Pay:** 50 x the giant's level, once a day per raid, alone or with company. Two trainers: a quarter more each; three: 40 %; four: half.
  After that you can still help: no money, no exp, no credit, no catch try. So the clock opens twelve times a day and pays once.
- **Found on the way:** the first giant, Thornback, knows Synthesis. It restores half of the *raid's* bar and it acts once against every fighter, so each trainer
  who came made it stronger: alone two levels over it a team won 88 %, with two companions 20 %. A route giant no longer heals itself; the one you catch still can. Its
  bar went from x3 to x2.3, and the last route's from x20 to x17.
- Also fixed: the lobby's 90 seconds ran from when the raid opened, so the first trainer who was ready threw out a friend who was still picking.

## 2. Traces

Chosen: the fires, the flowers, and the ghosts that help. All three are things that really happened, with a name the game showed already, and no word or
picture anybody typed. Blocked trainers never see each other's. Left out: photos on a board (pictures from strangers), footprints (grass keeps none, and
that is where people walk), counts per week ("12 people caught one here": true, and on a quiet server it reads "1").

## 3. Guild, market, factions

| | promised before | now |
|---|---|---|
| Guild | found one with friends, or join one that is looking | raise your own banner: your tag beside your name, others can join later |
| Market | buy from another trainer | the market's own stall: three a day, dearer than catching one, and it never buys, so money only leaves the world |
| Factions | what you do counts all season | raids and daily jobs count, and one trainer can win the sky over Solenne |

The guild is still the thinnest of the three: it keeps its promise because it promises less.

## 4. Tomorrow

Of everything that already pays per day (streak, missions, pass, research, bounties, digs, dives, the dream, raids) none was said at the moment of stopping, most were
chores, and the streak punished a missed day in silence. The game's egg was the only thing that already waits for somebody. So: one egg, found without looking
for it, that hatches by the clock and not by walking, holds something the player has not caught (six times sooner), and hatches five levels under their
best, so it can walk along. It is said three times: when it is found, when you log out, and when it is ready.

The day's reward now counts the days you came by, not the days in a row, and is told on the return card instead of in a toast behind the loading screen.
"Away" is measured from when you stopped; it used to be measured from when you had started.

## The money, per day

| | badge 1 | badge 4 | badge 8 |
|---|---|---|---|
| One cleared dream, before | 29,050 | 29,050 | 29,050 |
| One cleared dream, now | 3,590 | 5,930 | 9,050 |
| Giant Den cleared, before / now | - | 29,050 / 5,930 | 29,050 / 9,050 |
| Every dive, before / now | 0 | 10,150 / 5,350 | 20,300 / 10,700 |
| Every route raid that is open to you, alone (as before, but no longer over seven evening hours) | 2,000 | 7,200 | 14,600 |
| The same with three friends | 3,000 | 10,800 | 21,900 |
| For what your team did while you were away, at most | 1,000 | 1,000 | 1,000 |
| All leaders, halls and route trainers up to that badge, once, for scale | 2,180 | 14,640 | 61,000 |
| One creature from the stall (common / rare, at the level of the road) | 1,000 / 3,000 | 2,500 / 7,500 | 3,900 / 11,700 |

Items are counted at what a shop pays for them.

- **The dream** paid 7,800 and a Big Nugget (20,000) to everybody: more than all battles up to the fourth badge. It now pays (badges + 2) tenths and
  no nugget: two to three gym leaders of the moment. The Giant Den shares the rule. The Big Nugget stays where it is an event: seven different dreams cleared,
  behind the boulder, in the wild.
- **Dives** gave one 8 % of the time on twelve spots a day; that is a Nugget now.
- The bicycle (12,000) is again some evenings of play at the second badge, not one dream.

## Decisions

- Every shard has its own raid. The election for one per zone was there because a raid paid whoever was in it; now each trainer is paid once a day.
- A raid cleared today is not named again by the guide or the return card until tomorrow.
- The people beside you are the ones who live on that road, never Sable: her scenes come first. In Ewa Utopia two of the four leaders whose badges opened it.
- A ghost holds back to the giant's level, is lifted to the locals' level when it is weaker, and never stands beside its owner or somebody who blocked them.
- Fires only outside towns: a square would drown in them. A camp stands on the nearest open ground beside the road, wherever its owner stopped: the first one
  seen in the real client burned under a bridge.
- Migration `0035_traces`: two new tables, two nullable columns, one with a constant default. Nothing is rewritten.

## Still weak

- The guild gives a tag and a message, nothing else. A guild that camps, raids or saves for something together would be a feature of its own.
- A fire needs somebody to have stopped on that road within a week. On the first day of a new server there are none, and the travellers' camp has to do.
- The battle tower still gives a Big Nugget every seventh win from the third set on, without a limit. That is after the Champion, and was left alone.
- Two companions of a route are always the same two. Their lines do not change with what you did together.
