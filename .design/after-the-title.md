# After the title (2026-12-25)

What keeps a Champion playing. The road of 26 names and the levels of the rematches are in `.design/third-hour.md`; this is what was built on top of it.
The rules themselves are in the spec: §3.3 (tower, rematches), §3.14 (Daycare), §3.32 (the roamer's trail), §20.9.2c (whom to train), §20.9.9q (the page).

## The idea

Five things that already existed each had a hole: the tower was unfair below Lv 50 and the same for ever, the leaders repeated one sentence and one team,
the season's roamer ended for everybody with one catch, the Daycare gave a Lv 1 egg and nobody mentioned it, and the guide said "train" without saying whom.
Nothing here is a story gate and no zone layout moved.

| | before | now |
|---|---|---|
| Battle tower | 7 fights a set, above Lv 50 lowered, below it left alone, one nameless opponent, a Big Nugget every seventh win for ever | everybody at Lv 50, five floors, a hall rule and somebody you have met on each, other rules every Monday, each floor pays once a week |
| Rematches | the same line and the same six every day | 5 to 7 openings per trainer that are only said when they are true, up to two of their six chosen against what beat them last time, the hall opens part of the way into its second half |
| The roamer | 1 in 16 on one route, one catch for the whole server | a trail of your own: a rumour, three tracks, a lair. It gets away hurt and stays hurt |
| Daycare | an egg at Lv 1 | lessons (a level per half hour, at most 8, never past the front of your team), eggs that hatch at up to Lv 30, told once when somebody lags ten levels |
| The guide | "Train first" | who of yours answers this team, what they still lack and where to get it |
| "What is left" | nothing | one page with at most six rows, each with one way there |

## Decisions

- **The tower is held by floors, not by levels.** `sim:tower` plays 650 climbs with five ordinary teams over half a year: 73, 37, 19, 8 and 2 % get past the keeper of floor 1
  to 5 in one climb. A climb can be tried as often as one likes; a floor pays once a week.
- **What the tower is worth.** All five floors: 20,000 money, three Rare Candies, two Max Revives and one Big Nugget a week. That is a cap where there was none.
  One table decides it (`TOWER_REWARDS`).
- **A rematch pays in full once a week.** The first win over a leader keeps the half as much again, the next ones that week pay a third of it, on the tower's Monday
  clock (`leagueRematchPay`). Twelve a day in full were 48 % of all money after the title, now they are 29 % (`sim:money`). The box says it before the fight.
- **A keeper's fight is a leader's fight**: the hall stands ready before the first throw, and it turns and ends in front of the camera (`isBoss`).
- **A studied team answers what beat it, not who you are.** The server replays the last won battle. The first rematch is always the authored team, never the last creature
  is changed, and no more than two. In the simulation a careful player loses 0 to 13 points of their chance (Maren and Aurelia take most); the limit is 15 for each of the twelve, and Karn keeps his two of stone for it (`KEEPS`).
- **The hall of a rematch** starts at 40 % of its second half, ten more for each win, never past 70 %: the turning point still has to be one (`rematchPower`).
- **The first catch of a season keeps its honour** (the Dex names who it was) and takes nothing from anybody.
- **The roamer keeps its wounds** (what was left plus 15 hundredths). Three meetings are a hunt; three times from the beginning would be a chore.
- **The Daycare lets the box catch up and never the front**: five levels under your best at most, never past Lv 60, and the price is said first.
- **The page has no boxes to tick.** What is finished steps back into one line. One stranger a day, not a list of everybody missing.
