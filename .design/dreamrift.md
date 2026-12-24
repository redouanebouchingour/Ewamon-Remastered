# The Dreamrift: a new dream every day

Design brief, 2026-12-10. The build follows it; the SPEC sections (spine §3.20, §30.4.11, §20.9.13) are written from
it once the code lands. The name avoids `the_rift` ("The Rift Below", the Act III story zone): the Dreamrift is a
different place, and code uses `dreamrift` / `dream_` everywhere, never `rift`.

## 1. Fiction (story bible §2.11, to be added)

Children in Mirevale call the Holder "the one who's asleep" (§2.1.1). It is: and every night it dreams a place it
never held. At 00:00 UTC a seam opens into the dream, the **Dreamrift**, and it closes at the next. The dream is put
together from what the Held remembers: tonight it is three places it half-remembers, layered one under the other
(three **strata**), each wrong in its own way, and under them **the Deep**, where it dreams of one of the memories
it holds most tightly, and dreams it badly: a creature in its Majin form.

Nothing in a dream is witnessed. Creatures met there are not seen in the Dex, cannot be caught, and teach no
experience; the trainers met there are **echoes**, half-remembered trainers of the place being dreamt. A trainer who
"wakes" (all three of their creatures fainted) is out of the dream. What the trainer brings back is the memory of
having been there: money, a few items, a place on the day's board.

Tone: quiet and strange, not horror. Echo lines are short and slightly wrong ("I stood here yesterday. Or I will.").
The Holder is never shown or named (bible §9.4).

## 2. Shape of a run

- **Who**: a crew of 1 to 4 players (`DREAMRIFT.crewMax = 4`). Unlock: at least one badge.
- **Picks**: each member brings 3 creatures (`DREAMRIFT.picks = 3`) as copies at exactly level 50
  (`atLevel(c, 50)`, synthetic ids `dream:<creatureId>`, never written back). Unlike the tower and the arena, a copy
  is healed **once**, at the start of the run: hp, pp and status carry from battle to battle (attrition) and are
  restored only by caches, relics, beaten echoes and descents (balance, below). No bag items in battle (`noItem`); the Majin / Tenjin bands still come
  from the inventory, as in the arena.
- **Floors** 0, 1, 2 are strata; floor 3 is the Deep. Each floor is a generated story-kind zone (200 m). Floors 0–2:
  - **3 echoes** (trainers). An echo is shared by the crew: whoever reaches it first fights it; while one member
    fights it, it is locked for the others; once beaten it fades for everyone.
  - **Tall grass** with wild encounters from the floor's pool (flee allowed, no catch).
  - **2 caches** (crew-wide: touching one applies it to every living member).
  - **The Waking Stair** (the floor's set piece stands near it; a warp-like target), sealed until all 3 echoes are
    beaten. When it opens, every living member is offered a **relic**: 1 of 3, the same three for everyone that floor.
  - A living member at the stair asks to descend; after an 8 s countdown (`DREAMRIFT.descendMs`) the crew is pulled
    down together. Refused while any member is in a battle.
- **The Deep** (floor 3): a raid against the day's boss at the centre, the existing raid flow (lobby, 20 s rounds,
  shared hp), with the members' run copies as their parties. The boss is a `wild` side, so it takes its Majin form by
  itself below half hp: a two-phase fight. No catch window. Boss defeated = the dream is **cleared**.
- **Woken**: a member whose 3 picks have all fainted. They stay in the room as a spectator (they can walk, not fight
  or take caches). All members woken = the run ends.
- **Clock**: starts at `begin`, stops at the clear or the end. The dream fades after `DREAMRIFT.maxRunMs` (45 min).
- **Gathering**: before `begin`, the crew stands on floor 0 at the spawn with encounters off; the leader shares a crew
  code (5 letters), members pick and ready, the leader begins.

## 3. Content (`@ewa/content`)

### 3.1 Ids

- `dreamZoneId(dayKey, floor)` → `dream_<yyyymmdd>_<floor>`, e.g. `dream_20261210_2`. Typed `ZoneId` by a documented
  cast (`DreamZoneId` is a branded `ZoneId`); `isDreamZoneId(id)` tests `/^dream_\d{8}_[0-3]$/`, `parseDreamZoneId`.
- Echo ids `<zoneId>.echo<n>` (n = 0..2), cache ids `<zoneId>.cache<n>`, stair warp id `<zoneId>.stair`, lore
  `<zoneId>.lore`.

### 3.2 The day: `dreamriftDay(dayKey): DreamriftDay` (pure, memoised)

Seeded `createRng('dreamrift:' + dayKey)`. `DREAMRIFT_FIRST_DAY = '2026-12-10'` makes that day **#1**.

```ts
interface DreamriftDay {
  dayKey: string; number: number; title: string;            // "The Dream of Ash and Salt"
  floors: readonly DreamFloor[];                              // 4: three strata + the Deep
  boss: { species: string; level: number };                   // a species with a Majin battleForm, level 55
}
interface DreamFloor {
  index: 0 | 1 | 2 | 3; zoneId: ZoneId; deep: boolean;
  source: ZoneId | null;                                      // the zone being dreamt (null for the Deep)
  name: string;                                               // "Stratum I: the dream of Saltmourn" / "The Deep"
  levels: readonly [number, number];                          // wild band: [40,42] [42,44] [44,46]; Deep [55,55]
  pool: readonly string[];                                    // wild species (evolved for the band)
  echoes: readonly TrainerDef[];                              // 3 (none in the Deep)
  relics: readonly string[];                                  // 3 relic ids offered when the stair opens (none in the Deep)
}
```

- **Sources**: 3 distinct zones with an encounter table, never `the_rift`; at most one town; the three biomes differ
  where possible. The floor takes the source's biome, palette and set piece (the dream of Saltmourn shows the
  lighthouse, half-remembered). The Deep is biome `rift`, palette `rift_rift`, set piece `rift_maw`.
- **Pool**: the source table's land species. Each is evolved along level evolutions while the band's low level is past
  its `evolvesAt` (first branch of a split). At most 12 distinct.
- **Echoes**: named "Echo of <name>" after the source's trainers (and its gym leader when the source is a town with a
  gym: the third echo), wearing their `look`, with 1, 2 and 2 creatures from that trainer's team species (else the
  pool), evolved for the floor's band, at its high level. A source trainer with `bands` keeps them. Lines from a small
  bank of dream lines. `reward: 0`, `rematchDays: null`.
- **Boss**: pool `DREAMRIFT_BOSSES` = every species with a Majin battle form (zenryu and hyoryu are the legendaries;
  weight them 3x so a legendary shows up about every other day). Level 55.
- **Title**: "The Dream of <A> and <B>" (two source names; a third word for variety from a seeded bank, e.g. "The
  Long Dream of …", "A Dream of …").

### 3.3 The floor: `dreamZone(id): ZoneDef` and `dreamSculpt(id): ZoneSculpt`

Both pure from the id (they call `dreamriftDay`). A story zone (`kind: 'story'`, ±84 m playable):
- `spawn` near one edge (seeded side), the stair near the far side, the echoes spread along a winding route between
  them (each off the road in a clearing), the 2 caches off the beaten path, 1 lore tablet near the spawn ("What the
  sleeper dreams": 2 short lines about the source, from a template bank). `encounterTable` = `enc_<zoneId>` (a
  generated table, `encounterTableFor` returns it). `links: {}`, no npcs, no shop, no healer. `harvestState:
  'thinning'` (the dream's half-remembered look). `storyRole` all null. `gate: null`.
- The sculpt must look hand-made, not noisy: a main road (spline through the route points, kind `road`, width 4)
  with ramps; 1–2 landforms chosen from a small grammar per biome (a raised plateau with a ramp, a ravine with a
  bridge, a river crossing, a lake with a shore path, a crater rim, a ruined wall line `dress: 'wall'`, standing stones,
  outcrop rings); authored tall grass ellipses along the road (4–7 patches, the encounter places); `setPiece` placed
  ~14 m beside the stair. Quantise coordinates to 1/4 m; no transcendental maths in anything the heightfield reads.
- **Validation inside the generator**: build the surface, flood from the spawn (`walkableComponent`), and require every
  echo, cache, lore, the stair and every grass patch centre reachable (3 m), walkable ratio ≥ 45 %. If an attempt
  fails, retry with `attempt + 1` in the seed (deterministic, up to 8), then fall back to a plain safe layout that is
  known to pass. A test runs 120 consecutive days and asserts every floor passes on its first 8 attempts and builds in
  under 400 ms.
- The Deep: a round arena (a shallow bowl r 30 with the boss raid point at (0, 12)), `rift_maw` behind it, the spawn at
  (0, -70), no echoes, no grass (`encounterTable: null`), 2 caches beside the path down.

### 3.4 Plumbing (the smallest change)

- `buildZoneSurface(zone, opts?: { sculpt?: ZoneSculpt; setPiece?: SetPieceId })`; `planZone` takes the same
  options. Unchanged output for the 21 zones (fixture `r1-pre-move.json` and the committed heightfields must not move).
- `zone(id)`, `getZoneSurface`/`getHeightfield`/`zonePlan`, `encounterTableFor`/`encounterTable`, `arrivalPoint`,
  `harvestStateFor`, `interiorsFor` (`[]`), `SET_PIECE` lookups: a dream id resolves through the generator. Dream
  surfaces are memoised in a small LRU (8) so a server holding yesterday's and today's runs keeps both.
- Validation rule: `validate()` builds today's and a fixed sample of days and runs the same checks.

### 3.5 Relics (`data/dreamrift.ts`)

Held relics are ordinary held `ItemDef`s with existing hooks, `price: null`, never in a bag: the run puts one on a
chosen creature's copy (it replaces that copy's held item for the run). Run relics are server effects.

| id | name | kind | effect |
|---|---|---|---|
| `dream_lucid_fang` | Lucid Fang | held | statMul atk ×1.2 |
| `dream_still_shell` | Still Shell | held | statMul def ×1.25 |
| `dream_quick_feather` | Quickening Feather | held | statMul spd ×1.2 |
| `dream_waking_fruit` | Waking Fruit | held | berry below 0.5, heal 1/3 |
| `dream_fever_band` | Fever Band | held | statMul atk ×1.4 + choiceLock |
| `dream_old_grudge` | Old Grudge | held | onSuperEffectiveHit atk +2 |
| `dream_spring` | Dream Spring | run | after each battle you win, your creatures heal 15 % of max hp |
| `dream_hush_lantern` | Hush Lantern | run | the grass stirs half as often for you |
| `dream_second_wind` | Second Wind | run | on each descent, your creatures come back to full hp, not half |
| `dream_deep_breath` | Deep Breath | run | on each descent, every creature's pp is restored and status cured |
| `dream_kinship` | Kinship | run | when a crewmate beats an echo, your creatures heal 10 % |

Caches: `dream_cache_spring` (every living member's creatures heal 30 %), `dream_cache_ether` (pp restored and
status cured), `dream_cache_ember` (one fainted creature per member wakes at 25 %). Two per floor, seeded.

The fuzz digests do not move: core is not touched, and the fuzz draws held items from a fixed candidate list.

## 4. Server

- Room type `dreamrift` (`rooms/DreamriftRoom.ts`), created by the server only (ticket, like `arena`). State: the
  ordinary `ZoneState` (players, battles, raid, timeOfDay, weather, harvestState) so the client's zone code reads
  it; the run itself goes out as `dreamState` messages (full snapshot on every change).
- Pure run model `rooms/dreamriftRun.ts` (no Colyseus, tested alone): crew, picks, copies with their hp/pp, relics,
  echoes, caches, floor, phase, clock, results.
- Movement: `validateInput` on the floor's heightfield; grass encounters with `inTallGrass` / `encounterChance` /
  `rollWild` on the floor's generated table (Hush Lantern halves the rate); interact on echo / cache / stair ids.
- Battles: a new `BattleCoordinator.startDream(seat, { party copies, foe })` modelled on `startTower`: `trainer` for
  echoes, `wild` for grass (flee ok, no catch), `noExp`, no rewards, no flags, no dex seen, no honor, no inventory
  items. Its end hands the copies' final hp / pp / status back to the run.
- The Deep: a `RaidSession` on a synthetic hotspot (`dream:<runId>`, the floor's boss point, boss level 55,
  `hpMultiplier = 1 + 1.25 × members still standing`), participants' parties = their run copies; no catch window; no creature row
  writes; rewards are the run's. The Majin form must persist on the shared boss (write back the whole battler, not
  only hp) – a test proves it.
- REST (`rest/routes/dreamrift.ts`): `GET /dreamrift` (today, unlock, my best today, the board top 20, a live run
  of mine), `POST /dreamrift/open` (a new crew: room + seat + code), `POST /dreamrift/join { code }`,
  `POST /dreamrift/rejoin`, `GET /dreamrift/board?day=`. `/zone/enter` answers 409 `inDream` while a dream room holds
  the player (as `inArena`). Busy = in a dream counts as busy for the arena, trades and challenges.
- Persist: migration `0030_dreamrift`: `dreamrift_runs` (id, day_key, leader_id, crew size, depth 0..4, cleared,
  time_ms, ended_at) and `dreamrift_members` (run_id, player_id, name at the time; PK run+player); the board ranks a
  day's runs by depth desc, time asc (banned players' runs out). `GET /leaderboard?mode=dreamrift` = today's board.
- Rewards (once per player per day per depth, in the end transaction): depth 1 600, 2 1,200, 3 2,000 money; a clear
  4,000 + a Rare Candy; since 2026-12-24 the money x (badges + 2) tenths and no Big Nugget
  (`.design/never-empty.md`); trainer exp for a clear; achievements `ach_lucid` (first clear) and
  `ach_deep_sleeper` (clears on 7 different days). Audit `dreamrift.end` for the journal.
- Rumours: a world `event` fact "Last night the one who's asleep dreamt of A, B and C. They say a <boss> waits at the
  bottom." Journal: a `dreamrift` fact kind ("went N strata down into the Dreamrift" / "cleared the Dreamrift in m:ss").
- Env `DREAMRIFT=on|off` (default on, on in testEnv too); test hooks may shrink the run (fewer echoes) through the
  room's create options only in tests.

## 5. Client

- `More → Dreamrift` (`/play/dreamrift`, key `J`): the day's card (title, #number, the three dreamt places with their
  biome colours and set-piece names, the boss's front sprite with its type icons and a "Majin" tag, the countdown to
  the next dream), my best today, the board, and **Dream alone / Open a crew / Join with a code**.
- `WorldSession` gets a third kind `dream`: the dream room is adopted like a zone (the zone path, `enterZone`) with
  the floor's dream zone id; a floor change in `dreamState` reloads the scene in place behind a full-screen title
  card ("Stratum II · the dream of Saltmourn").
- In-run HUD: a strip with the stratum, the clock, the objective ("Echoes 1 / 3", "The Waking Stair is open"), the
  crew (name + three hp pips each), my relics; the pick modal in the gathering; the relic choice; the descend
  countdown; beaten echoes fade out; taken caches vanish; the results card (depth, time, rank today, rewards) with
  Back to world.
- The look: the floor renders `thinning` with a dream grade (night-ish time of day, mist), the Deep darker.

## 6. Balance (2026-12-10)

The first build was near impossible alone: a stratum was eight echo creatures at 48 to 52 plus the grass against three
copies at 50 healed only by caches and relics (a scripted player with three legendaries woke on stratum I). The server's
simulation (`packages/server/src/game/dreamriftSim.ts`, `pnpm --filter @ewa/server dream:sim`) plays whole runs from the
real pieces with core's trainer AI on the player side (weaker than a careful player, so the targets are generous):

| run | stratum I | the Deep | cleared |
|---|---|---|---|
| strong solo, before | 9 % | 0 % | 0 % |
| strong solo, after | 95 % | 68 % | 34 % |
| weak solo, after | 94 % | 54 % | 27 % |
| strong crew of four, after | 100 % | 99 % | 87 % |

The rules chosen (content `DREAMRIFT`, `DREAM_FLOOR_LEVELS`, echo team sizes):
- **An echo, beaten, gives back what it took** (`echoGiveBack` 1): the winner's copies regain the hp that battle took;
  a copy that fell in it stands again. A lost echo and the grass give nothing back. A share of max hp healed only the
  standing copies and moved nothing (an even fight costs a copy).
- **The dream shifts** (`descentFloor` 0.5): each descent brings every copy of a member still standing, a fallen one
  too, back to at least half its hp (a woken member stays woken). Second Wind now brings them to full; Deep Breath (pp and status) is unchanged.
- **Echoes bring 1, 2 and 2 creatures**, and the strata's bands sit under the copies' level: [40, 42], [42, 44],
  [44, 46] (echoes at the top of their band).
- **The Deep's boss**: hp × (1 + 1.25 × the members still standing when it opens) (2.25 alone, 6 for four).

