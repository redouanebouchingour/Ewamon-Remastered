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
   partner, chosen from the three Wynn held at the Seam, one level under its evolution, with 1,000 money, 5 crest orbs, 3 super
   potions and the Rare Candy that is that level: the first evolution comes with the first badge.
4. **A return visit.** After four hours away: two true lines of news, what is ready to collect, and one thing worth doing now.
5. **The pace.** See below.
6. Tutorial step 4 now tells the truth about tall grass. Quests that opened too late catch up when claimed or at the next login.

## The pace: numbers

`packages/server/scripts/first-hour-sim.ts` plays the game's own battles, grass, catches, prices and rewards; only the player is
a model. A *careless* player picks moves at random and ignores the guide, a *newcomer* takes the best damaging move six times in ten,
a *careful* one nine in ten. `climb-sim.ts` carries the same three from the first minute to the Champion. After a loss they heal,
train a little and try again. On the first morning a newcomer beat Mira within two tries in 25 % of the runs and Karn in 24 %, and the
first badge took 62 minutes; it now takes about 24.

## The climb

The first round tuned gyms one and two alone, and moved the wall to gym three. The cause was the same everywhere: one strong creature,
and a bench 10 to 35 levels behind it, because only the one that fought learned. Two things changed.

1. **The team learns together** (server `game/experience.ts`, SPEC §2.16). A creature that stood by learns 75 % of what the fighter
   learns. Whoever is under the foe's level learns 40 % more per level of difference, at most 400 % more. Nobody learns less than before.
   Only against the wild, trainers and the league, never between players.
2. **The teams follow the levels people arrive with**: all twelve league teams, six story fights and twelve route trainers.

Newcomer and careful, on seeds that were not tuned on (240 runs each now, 120 before). "Before" is the game with gyms one and two already tuned. The numbers
are first try / within two tries.

| fight | newcomer before | newcomer now | careful before | careful now | team before | team now |
|---|---|---|---|---|---|---|
| 1 Mira | 73 / 92 % | 73 / 93 % | 93 / 100 % | 84 / 98 % | 8, 10, 9 | 8, 11, 11 |
| 2 Karn | 77 / 92 % | 65 / 78 % | 100 / 100 % | 95 / 98 % | 12, 14 | 14, 15, 18 |
| Sable, Tide Route | 79 / 94 % | 88 / 98 % | 100 / 100 % | 100 / 100 % | 15, 14, 13 | 18, 18, 18 |
| **3 Maren** | **6 / 13 %** | **84 / 97 %** | 3 / 12 % | 93 / 99 % | 19, 20, 22 | 19, 20, 21, 24 |
| **4 Zia** | **3 / 4 %** | **52 / 79 %** | 3 / 12 % | 98 / 100 % | 24, 25, 26, 27 | 21, 22, 22, 25 |
| Sable, Deepcut | 59 / 71 % | 84 / 99 % | 84 / 95 % | 99 / 100 % | 25, 23, 24 | 27, 26, 27 |
| **5 Petra** | **17 / 28 %** | **51 / 81 %** | 25 / 45 % | 91 / 98 % | 28, 29, 31, 32 | 29, 30, 32, 33 |
| **6 Nyx** | **5 / 8 %** | **57 / 78 %** | 8 / 16 % | 87 / 94 % | 32, 33, 34, 35, 37 | 31, 32, 33, 36 |
| Sable, Observatory | 0 / 2 % | 59 / 88 % | 3 / 6 % | 83 / 98 % | 43 to 45 | 36 to 38 |
| Reeve, Observatory | 0 / 1 % | 50 / 80 % | 4 / 13 % | 87 / 99 % | 44 to 47 | 35 to 39 |
| Hollis, Forgewall | 10 / 23 % | 64 / 83 % | 57 / 63 % | 95 / 98 % | 39 to 41 | 38 to 40 |
| **7 Rell** | **19 / 33 %** | **58 / 77 %** | 53 / 80 % | 84 / 99 % | 36, 37, 39, 40, 42 | 40, 41, 42, 43, 45 |
| **8 Sylvane** | **30 / 46 %** | **76 / 90 %** | 47 / 69 % | 88 / 96 % | 39, 40, 42, 44, 46 | 41, 42, 42, 44, 46 |
| Varn, Spire | 16 / 22 % | 61 / 80 % | 34 / 44 % | 93 / 99 % | 52 to 55 (six) | 46 to 50 (five) |
| League: Veil | 14 / 23 % | 48 / 68 % | 45 / 51 % | 93 / 97 % | 48 to 54 (five) | 48 to 54 (four) |
| League: Aurelia | 50 / 58 % | 72 / 85 % | 68 / 74 % | 90 / 96 % | 48 to 54 | 54 to 57 |
| League: Kirei | 63 / 72 % | 78 / 93 % | 78 / 83 % | 80 / 93 % | 48 to 55 | 54 to 57 |
| **Champion Zeon** | **6 / 9 %** | **39 / 60 %** | 19 / 28 % | 45 / 70 % | 55 to 60 (six) | 48 to 57 (six) |

A newcomer now arrives within about four levels of every leader's ace, where the old game had them arrive far under or, after dozens of
losses, far over. The careless player stays under half from gym four on (18 % at Zia, 10 % at Petra, 23 % at the Champion, all within two
tries): any team they could beat was a walkover for the other two.

**The first battles.** A new player who presses the first move every turn lost their very first battle four times in ten with Bramblecub
or Glimfin: half of what lives on Mire Route resists them, hits their weak spot, or stands at their own level. Until an account has won or
caught three times, the grass gives one of its own creatures that the lead has no weakness to, that takes the lead's attacks in
full and that knows no move that stalls; at the lowest level of its slot until the first win, at most one over it for the next two. A lost
battle does not count, so the next one is kind too. Pressing the first move, 2,000 runs, healed between battles:

| | first, before | now | second and third, before | now |
|---|---|---|---|---|
| Bramblecub, day / night | 62 / 61 % | 100 / 100 % | 61 to 63 % | 100 % |
| Glimfin, day / night | 59 / 56 % | 100 / 100 % | 55 to 59 % | 100 % |
| Cindercap, day / night | 100 / 99 % | 100 / 100 % | 99 to 100 % | 100 % |

Without a visit to the healer in between, Bramblecub's third stands at 80 %. When the whole team is down, the defeat card names the
town with the healer; from the first grass that is about 110 m to the nurse. `pnpm --filter @ewa/server sim:first-battles`.

**After losing.** Easier teams would not help the careless player without boring the rest, so the help comes after a loss. Beaten twice
in a row by the same trainer, the guide and the defeat card name the type to bring, who in the team or the Box has it, or which wild
creature near by does and where, and the level to aim for ("Ground moves hit all 4 of their team hard. Mudbub has one, in the tall
grass of Tide Route."). It is a tip: nothing is given and walking straight back in stays open. The careless player, 360 runs, winning one of
the two tries after two losses in a row, and within five tries in all:

| | next two tries, no tip | when 60 % follow it | when all follow it | within five, no tip | when all follow it |
|---|---|---|---|---|---|
| 3 Maren | 55 % | 68 % | 74 % | 86 % | 96 % |
| 4 Zia | 29 % | 43 % | 53 % | 54 % | 76 % |
| 5 Petra | 18 % | 46 % | 61 % | 38 % | 83 % |
| 6 Nyx | 32 % | 56 % | 71 % | 66 % | 91 % |
| Reeve | 30 % | 59 % | 74 % | 57 % | 91 % |
| 7 Rell | 29 % | 39 % | 50 % | 60 % | 70 % |
| Veil | 26 % | 39 % | 44 % | 57 % | 78 % |

It does little for Hollis, Varn and Zeon, whose teams have no single weak side, and nothing was measured for the first two gyms. How many real
players follow a tip is unknown.

**The first evolution.** Before, 1 % of newcomers had seen one by the first badge. The three starters evolve at 16 and 18, far beyond a
first hour, so the First Day's partner now joins one level under its evolution and the reward holds the Rare Candy. In the model every
newcomer has their first evolution right after the first badge, about 24 minutes in; the model always claims the reward and always
gives the candy to the partner. Evolution levels are as they were.

`first-hour-sim.test.ts` and `climb-sim.test.ts` pin these fights in wide bands.

## A stranger's fifteen minutes

On 2026-12-24 a reviewer played a new account and gave this part a 7. What was behind each point, and what it is now:

| what they saw | cause | now |
|---|---|---|
| Nobody speaks of healing until the whole team is out | the guide only looked at the whole team, and outside a town only when it was gone | until the first badge: "Cindercap needs a rest" at a quarter of its health, "is down" at none, the way to the healer, and one button that gives it a potion |
| "Record your first catch" stays after the first catch | after a reload the step was read from the Dex, and `GET /me` has none | the steps follow the save: Wynn met, a win, the first catch |
| The film's noon is night one cut later | a day lasts 48 minutes and is everybody's: 46 % of the hours are dark | a new player sees the day until the first catch, then the evening falls in 45 s; only their own view |
| "New: Shop" and "New: Dex" in a wood | they came as soon as they opened | "New: ..." waits for a town; the Dex is on the first-catch card, which leads to the page |
| A raid of Lv 14 for a team at Lv 5 (seen on the way) | "near here" named every open raid | before the first badge only one the team is up to |
| Five times "Fill from your box" | - | done in the quiet HUD round: one line, "Catch another to walk with you" |

**Things to read** from the first step to back in town with a first catch. The reviewer's list: 4 tutor cards, 2 "New" cards, a catch card, a victory card, a defeat card,
3 research toasts, 8 commentator lines: 20. The same stretch now, in the real client (two new accounts, the second with its partner's health set low by hand): 4 tutor cards, the rest card and its toast, the catch card (with the
commentator's one line and the research on it), the first-catch card, "New: Shop" in town: 9, and 10 with a defeat. A wild win is one line that leaves by itself. The quiet
HUD, the quiet commentator and the research line are other rounds' work. The reviewer had five fights and this run two, so the numbers are not a strict comparison. Neither list counts the objective line, the daily gift's toast and the hint about walking softly.

Still double: "Caught!" and "Your first catch" come one after the other about the same creature.

## Decisions

- The guide replaces the canvas HUD's one-line hint. Two places saying what to do was one too many.
- Closed panels are hidden, not shown with a lock. A list of locks is the same wall of names. Links into them still work, and
  the server refuses nothing.
- Friends are open from the start: people who come from social media come with someone.
- The First Day pays a creature every account could have picked anyway, so throwaway accounts gain nothing worth trading.
- "Firsts" are ordinary achievements that the client claims for you. If that fails, they wait in Quests as before.
- Nothing here gates the story, and nothing was added to the route itself: encounters stay in the grass.

## Still weak

- The Champion's bench (48 to 50) stands under the Wardens' (54 to 57). He is the hardest fight of the league all the same, because he has
  six and Zenryu; every stronger bench took the newcomer to 50 % or less within two tries.
- The careful player still wins some leaders on the first try nearly always (Zia 98 %, Karn 95 %).
- Players choose for themselves where the Rare Candy goes. The First Day card says what it is for; nothing makes them.
- How long people train, and that they follow the guide, are assumptions. Real players will show whether they hold.
- The wait before the opening on a slow GPU, 18 to 26 seconds, comes before anything can hold a new player.
- The road across Mire Route still has no grass on it. The guide and the tutorial now lead into it, which is the cure that leaves the
  layout alone.
