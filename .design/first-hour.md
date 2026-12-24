# The first hour

What a player who has never heard of Ewamon meets in the first sixty minutes, what was wrong with it on 2026-12-23, and what
was changed on 2026-12-24. Sources: the code, a headless walk against a real server up to the first badge, and a simulation of
thousands of first hours (`pnpm --filter @ewa/server sim:first-hour`). Minutes are the simulated newcomer's median, with
reading and thinking time; they are the softest numbers here.

## Minute by minute, as it was

| minute | what happens | what the player is told | what they earn | where it went wrong |
|---|---|---|---|---|
| 0 | Register: name, email, password, an optional challenge run | "Create your trainer" | - | fine |
| 1 to 4 | The opening plays: Noon in Mirevale, a look, one of three partners | Wynn: the world is forgetting itself, record what you meet | a partner at Lv 5, 5 potions, 10 spark orbs, 3,000 money | strong. The wait before it (18 to 26 s on a slow GPU) is the weak spot |
| 5 | Control, beside Wynn in the square. "Daily login, day 1 streak" | Wynn's card, step 1 of 7: walk | 100 money | the top bar and the menu held all 23 panels: Market, Factions, Giant Den, Rankings. The Pass had a badge with a number on it |
| 6 | Party panel, then out of town | Step 4: "Walk up to one and start a battle" | - | **wrong**: nothing on the routes can be walked up to; encounters come out of tall grass. The road itself has none, so a player who follows it meets nothing |
| 7 | Mire Route | "Talk to Sable (Mire Route)" in 60 letters, no direction | q01 half done, silently | the first tall grass is 33 m in and off the road; nothing said where |
| 9 to 13 | First wild fights | - | 25 to 45 exp each; the first level after four fights | - |
| 12 | First orbs | Step 5: wear it down, throw | "First Catch" waits, unclaimed, in a tab of a panel | the first orb failed 78 % of the time; one in four caught nothing with five |
| 15 | Sable | "Race you to the first badge" | 300 money, the gym's story opens | a wall for two of three starters: 20 % (Bramblecub) and 13 % (Cindercap) on the first try, and the story stops until you win |
| 20 | Back to town, the Grove-Stone, the gym hall | "Challenge Mira Thornwell" | - | nothing said she was Lv 14 and you were 6 |
| 28 to 60+ | The gym | - | - | **the wall**: 10 % win on the first try, 25 % within two. After an hour 55 % still had no badge. The walk needed 62 battles and level 15 |

Also found on the way: a quest opened only when the one before it was claimed, but "Earn the Ember Badge" ticked only at the
moment of winning it. A player who beat the gym first could never finish that quest, nor any after it.

## What changed

1. **A guide that answers "what now, and where?"** One objective with its reason under the clock; an arrow and the distance on
   foot (round cliffs, through doors, out of halls, over crossings); a pin on the goal; the way as dots on the minimap. It sends
   a beaten team to the healer, and tells an under-levelled one what the leader's strongest is and where to train.
2. **Systems open one at a time.** A new account starts with eight entries. The rest join when they first make sense, with one
   card each and at least 75 s between two. The menu names the next one. Accounts from before 2026-12-24 keep everything.

| opens | when |
|---|---|
| Party, Bag, Map, Quests, Professor, Friends, Profile, Settings | from the start |
| Shop (and History) | the first win or catch |
| Dex | the first catch |
| Rumours (and Journal, Memories) | Sable met |
| Pass | trainer level 2 or the first badge |
| Box | a full party |
| Dreamrift, PvP (and Rankings) | badge 1 |
| Guild, Market | badge 2 |
| Factions | badge 3 |
| Giant Den | badge 4 |

3. **Early rewards with a pulse.** First catch, first evolution, first badge, first full team and first shiny each come up as a
   card with their picture and pay on the spot. **First Day**: seven steps along the road to the badge; at the end a second
   partner, chosen from the three Wynn held at the Seam (Lv 10), with 1,000 money, 5 crest orbs and 3 super potions.
4. **A return visit.** After four hours away: two true lines of news, what is ready to collect, and one thing worth doing now.
5. **The pace.** See below.
6. Tutorial step 4 now tells the truth about tall grass. Quests that opened too late catch up when claimed or at the next login.

## The pace: numbers

`packages/server/scripts/first-hour-sim.ts` plays the game's own battles, grass, catches, prices and rewards; only the player is
a model. A *careless* player picks moves at random, a *newcomer* takes the best damaging move six times in ten, a *careful* one
nine in ten. Two tries at the leader, all three starters together:

| | Mira before | Mira now, first try | Mira now, two tries | Karn before | Karn now, first try | Karn now, two tries |
|---|---|---|---|---|---|---|
| careless | 7 % | 58 % | 77 % | - | 36 % | 61 % |
| **newcomer** | **25 %** | **75 %** | **90 %** | **24 %** | **74 %** | **92 %** |
| careful | 56 % | 95 % | 99 % | - | 98 % | 100 % |

Before: 500 seeds per starter; now: 100. The newcomer's first badge falls after about 23 minutes instead of 62. No fight on the
road is under 50 % for a newcomer any more (Sable was 40 %, Botanist Ilse 21 %).

What was changed, and nothing else (no exp, no core, no layout, no spawn table):

| who | before | now |
|---|---|---|
| Sable, Mire Route | coalette 5, glimp 4 | coalette 2, glimp 4 |
| Mira | bramblecub 11, smellduck 12, briarbear 14 | bramblecub 8, leafcoon 10, bramblecub 9 |
| Kindler Ysolde | flampling 9, wickling 9, embrock 10 | 8, 8, 9 |
| Hiker Born | pebfist 9, coalette 10 | 8, 9 |
| Karn | cindercap 15, moflame 16, pyrecap 18 | kindlegrub 12, cindercap 14 |
| a wild catch until three are caught | x1 | x2 |

The trainers in both halls take their teams from the leader's, so they follow. Her species were the wall more than her levels:
smellduck and briarbear punish two of the three starters. `first-hour-sim.test.ts` pins both gyms in a band.

## Decisions

- The guide replaces the canvas HUD's one-line hint. Two places saying what to do was one too many.
- Closed panels are hidden, not shown with a lock. A list of locks is the same wall of names. Links into them still work, and
  the server refuses nothing.
- Friends are open from the start: people who come from social media come with someone.
- The First Day pays a creature every account could have picked anyway, so throwaway accounts gain nothing worth trading.
- "Firsts" are ordinary achievements that the client claims for you. If that fails, they wait in Quests as before.
- Nothing here gates the story, and nothing was added to the route itself: encounters stay in the grass.

## Still weak

- **The climb now starts at gym three.** Players leave Karn around level 12; Maren stands at 19, 20 and 22, and Tide Route at 11 to
  15. It was a climb before as well, but it was not simulated. The same script can be taught a third leg.
- The careful player's first try is easy at both gyms (95 % and 98 %). Every team that made it harder for them shut the careless
  player out.
- The first evolution comes late: under one in twenty before the second gym. The celebration is there, the moment is not.
- The wait before the opening on a slow GPU, 18 to 26 seconds, comes before anything can hold a new player.
- The road across Mire Route still has no grass on it. The guide and the tutorial now lead into it, which is the cure that leaves the
  layout alone.
