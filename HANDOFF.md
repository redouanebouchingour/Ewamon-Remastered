# HANDOFF — Ewamon Remastered (as of 2026-10-12, after the finish plan's phases A–E and the post-plan additions)

This file is the single entry point for whoever continues the build. Read it, then
`.design/PLAN.md` (approved plan) and `.design/SPEC.md` (BINDING contract, assembled from
`.design/spec/*.md` by `node .design/spec/assemble.mjs`; any change to a part file needs a
`.design/spec/CHANGELOG.md` entry in the same commit).

## Voidraxis Tenjin and Big Bang (2027-01-01, released as v0.8.40 and v0.8.41)

- Voidraxis has a Tenjin Form (145/118/202, the Tenjin template, Cosmic/Dragon stays): `.design/majin-tenjin.md` "the night breaks open". The user's own Gemini art, prompts and what was learned in `.design/imagegen/voidraxis-tenjin-prompts.md`.
- In the form Rift Collapse is **Big Bang** (Cosmic, 150, 90 %, 5 PP, ignores raised Defense), with a film, an ordinary move, a flat fallback and two sounds. No migration, no saved data changes: the client and the server only have to go out together because of the new move and form.
- The body shares Voidraxis' sculpt and rig (`make` / `makeRig`); the base model is byte-identical. Joint `spark` is the point between its claws.
- Played in the real client against the rival on Siege Road: transformed, film, ordinary move, 61 pictures a second on an M1 Pro. The form's aura burned him white there; it is out during the film now and softer on his body (`auraRim`).
- v0.8.41 (17:27 the same day): wings swept back and the ring turned (they were edge-on from the battle camera), no stray burst in the film's silence, its silent shot holds both in doubles, the disc stands in the frozen frame, a softer rim. Played in 3D singles (to the faint), 3D doubles and on an emulated phone screen.
- Not done: nobody has listened to `sig_big_bang` and `film_bigbang`; a real phone and the Intel laptop.

## Wonder Guard is gone (2027-01-01, released as v0.8.39)

- Too strong, the user wanted it out. Lumyth and Mismagmen keep Regenerator, Voidraith Levitate, Yasprime Competitive; `retired.js` names the ability and the generator takes it off the species.
- Migration 0051 does the same in the saves, so the server and the client go out together and going back is not safe: repair forward. Old replays in which it mattered no longer play.
- Core still knows the `wonderGuard` hook: the seeded fuzz runs on the legacy rows and its digests must not move. Nothing in the game uses it.

## Bankaiser anew, Getsuga, and a film for every signature move (2027-01-01, released as v0.8.36)

- The user's own art: a masked swordsman with a cleaver and burning chains. New sprites, 3D body, portrait and shiny; the signature move Bankai Sever is gone and Getsuga has its place and its numbers (Steel, 125, 95 %, 5 PP, more critical
  hits), but it makes no contact. Migration 0049 renames the move in the saves, so going back to v0.8.35 is not safe: repair forward.
- v0.8.36 (`ea8edf5c`) is on ewamon.com since 1 January 2027, 13:36. The clock repairs for Apple GPUs of 31 December went out with it.
- Every signature move is a film with camera shots of its own the first time a battler uses it in a battle, and its ordinary self after that: SPEC §10.7.20, `packages/render/src/stage/films/README.md`.
- The art sources and the script that cut them out are in `assets-src/imagegen/bankaiser-swordsman/` (gitignored), with the old ones.
- All 17 were played in the built client against the rival on Siege Road (first use the film, second the move, 60 pictures a second on an M1 Pro). Found and repaired there, released as v0.8.38 (client only, no migration): bystanders, wild Ewamon, a neighbour's battle, a slope and a boulder in the picture, a column before the lens, a tear cut off straight (render notes). In a browser that never played a film the first one can hitch once or twice for 0.1 to 0.25 s.
- Not done: nobody has listened to the new sounds yet (`sig_getsuga`, `film_*`); a phone and the Intel laptop (Halo's building, Devour's black hole and Foxfire's floor are the heavy ones); a film in doubles; the story walk; old replays with Bankai Sever no longer play.

## Who comes from where (2027-01-01, released as v0.8.37)

- `/admin?tab=arrivals` (Visitors): visits, sign-ups, first battles, back the next day and a week later, per platform. SPEC §20.9.18, §30.6.9, migration 0050. Links for the posts and profiles: `ewamon.com/?from=tt` (ig, yt, fb, rd, dc, x, bs, cr).
- Totals only. Where one player came from is kept for two weeks, to count the steps, and the privacy page says so.

## The launch basics (2026-12-27, released as v0.8.33)

- A privacy page (`/privacy`), Delete account and Write to us (Settings, Account), and crash reports from players' browsers. SPEC §20.9.17, §30.6.8. Admins read the last two at `/admin?tab=feedback`; nobody gets
  a mail of it, so look there every day of the beta.
- Who runs the game and the address players write to stand in `packages/client/src/data/operator.ts` (mail to ewamon.com arrives nowhere).
- Whoever stores, sends or logs something new about a player changes the privacy page with it. A new column that keeps another player's name goes into persist `account.ts` `takeNameDown`.
- Not done: a warning when the server is down, backups off the server, the mail container's log (it keeps addresses and is never rotated), messages and reports are kept until an account goes.

## Bring the colour back (2026-12-27, released as v0.8.30)

- Read `.design/recolour.md`: after the title a Champion restores the five places the story leaves grey, four names a place, and Varn the last one. SPEC §3.38, §10.7.18, §20.4.21, §30.3.18.
- All of it is flags (`colour:*`): no table, no migration, no story beat, nothing in `ZoneDef`. Places, names and words are content `data/recolour.ts`; `recolourProblems` walks it from the list to the end and says
  when somebody the player has to speak to is not there (`npcIsHere`: Varn leaves in Act 3 and comes back for this).
- Render: `setHarvestCircles` (three lasting circles in the grey shader), and creatures now follow the wave and the circles too. It costs nothing that can be measured on the Intel laptop at low.
- To play it: `seed:progression act3c <name>`, then give the Dex the species (`dex_entries.caught_at`) and put the trainer at a spot with SQL while logged out; a session that just closed saves its place over yours for some 25 seconds.
- The welcome card tells it once to whoever was here before (`data/whatsNew.ts`, edition 2026-12-27: the grey places, Voltaura, the plain words).
- Not done: the voices of the six scenes, a real phone; the closing scenes of Tide Route, Marrowdig and Hollow Road were only looked at as pictures.

**v0.8.35 (`2a96a7dc`) is on ewamon.com since 30 December 2026, 16:52:** the flames on 38 Ewamon burn (render notes "Fire that burns", `tools/creature-models/src/fire.mjs`). Client and models only, no migration.
Lint, types and the build were green. The full test run beside them on a busy machine had 19 files with failures (timeouts and tick times); each of the 19 passed alone afterwards. The story walk was not run.
The compose Postgres was off: without it the server tests skip and a run looks greener than it is. Not done: a fight on the live site, a phone, the Intel laptop.

**v0.8.34 (`59f4e34c`) is on ewamon.com since 28 December 2026, 16:51:** an egg waits for its 3D stage (SPEC §20.9.9o); opened right after the login it was the flat drawn egg of before. Client only.
Lint, types and the build were green. The full test run had one failure, `authority.test` A24 (its snapshot is taken before the server has written the `visited:` flag; passes alone), and vitest's own `onTaskUpdate`
timeouts on a busy machine; after the last change to the client its 1,929 tests ran again, all green. The story walk was not run. The deploy took under two minutes. Not done: a phone, a really slow computer.

**v0.8.33 (`557baabc`) is on ewamon.com since 28 December 2026, 01:11:** the launch basics, with migration 0048. On a clean copy of exactly that tree lint, types, the build and all 5,430 tests were green,
the tests with `--maxWorkers=9`: at full load `arena.test` (the cup) failed once, as for v0.8.31, and passed alone. The story walk was not run. The deploy took under two minutes. Not done on the live site: deleting
an account, sending feedback.

**v0.8.32 (`f29cba44`) is on ewamon.com since 28 December 2026, 00:48:** the people walk, jog and run anew (SPEC §10.7.7, `rigs/trainers/_gait.mjs`) and an egg hatches in 3D (SPEC §10.7.19). Client and
models only. On a clean copy of exactly that tree lint, types, the build and all 5,416 tests were green. The story walk was not run. The deploy took under two minutes. The launch basics are not in it: they
wait for `data/operator.ts`. Not done: the new gait was looked at in the render sandbox, not on foot in the live game.

**v0.8.31 (`483ba963`) is on ewamon.com since 28 December 2026, 00:11:** on a phone, step by step how to put the browser's bars away (SPEC §20.2.3a, `touch/ScreenGuide.tsx`). Lint, types and
the build were green on exactly that tree; of the tests two failed in the full run on a busy machine (`arena.test`, `zone-dispose.test`) and passed alone. The story walk was not run. The deploy took two minutes.
Not done: a real phone.

**v0.8.30 (`66439f96`) is on ewamon.com since 27 December 2026, 23:00:** bringing the colour back, and its welcome card. All tests, lint, the build and the whole story walk were green; the walk ran on
`ad63fb05`, the same but for the card. The deploy took 95 seconds.

**v0.8.29 (`39ddb90b`) went to ewamon.com on 27 December 2026, 20:20:** the words below, Voltaura, and the creature sprites without the generator's watermark. All tests, lint, the
build and the whole story walk were green on exactly that tree. The deploy took a minute and a half; the server did not answer for some seconds while it was replaced.

## The words, once more (2026-12-27): plain first

The user found all dialogue "super vague and cringe, it's not clear what's happening". Every line of the game was written anew: story, scenes, leaders, quests, side stories, townspeople,
signs, guide, commentator and the prompts of the local model. Read `.design/voice.md` before you write a line: the one rule, the words that are gone (Seam, Attestor, witness, held) and what to say
instead, the story in ten sentences and from when each may be said. What is not done: the voices are not recorded (`tools/voice-pipeline/CHANGED-LINES.md`), the prompts were not tried on the model
since, and the lines quoted in `.design/side-stories.md`, the town notes and story bible §4 and §6 are the old wording.

## Start here: the night of 25 December 2026 (v0.8.27, live since that afternoon)

**v0.8.27 (`64c626d4`) is on ewamon.com since 25 December, 16:36.** All tests, lint, the build, the whole story walk and a rehearsal of the release with a new player were
green before it. The server has the `infra/server/` files of that tag (the ones before stand in `/opt/ewamon/vorige`), and the deploy took a minute and a half without the
game going away: the model rests while the site is built.

**v0.8.28 (`205cfc99`) followed the same day at 18:31**: the objective can be hidden (SPEC §20.9.2i). Client only. The server did not answer for some ten seconds while it
was replaced.

Thirteen sessions and five readers, some 350 commits. Most pieces have a part of their own below; the ones without one stand here.

| What | Read |
|---|---|
| Playing together, after the title, one thing per town, side stories | their parts below |
| Phones and tablets play (`touch/`, `data-touch`, `data-phone`); tried on emulated ones only | client notes "A phone and a tablet" |
| The world is heard: steps, beds per country, weather, a voice per Ewamon, the halls | `.design/audio-bible.md`, client notes; `scripts/sound-render.mjs` measures a mix |
| Six new Ewamon (188 to 193), sprites drawn in code | `tools/creature-models/SCULPTING.md`, `.design/imagegen/PIXEL-STYLE.md` "Pixel art drawn in code" |
| Four towns with a face, horizons over Utopia and the eight routes, wild battles without a ring | render notes |
| From the sign-up button to the opening in 2 to 4 s; who comes back walks through a world that remembers itself | render and client notes, `scripts/measure-load.mjs` |
| A battle: a shape per type, five ways to win, the catch filmed, hall sets | render notes, `.design/spec/20-client.md` |
| Fair play: trades, reports, short drops, money per week | server notes |

**Before a release** read `infra/server/README.md` "Deploying": the files on the server do not travel with a tag, and there is no way back to v0.8.26 once somebody has one of the
six new Ewamon.

**What is left, small first**
- The tower's keeper can say "The healer is free, by the way" after a lost climb; the tower heals by itself. "Climb again" was never pressed in the real client.
- The list of sound files is asked for once: when that one request fails the whole visit is silent. The victory theme loads when a trainer falls, so on a slow line the last
  shot is quiet; asking for it when the battle opens costs about 1 MB.
- A hard crash of the server, unlike a restart, loses the depths of a dream or a den that were not paid out yet.
- `Async render pipeline creation failed (ewa:dirt_86)` came up once in a day of runs; nothing was missing on screen.
- A camp at night costs about 2 ms a frame for its creatures (the aim was 1). What all of tonight's additions to Ewa Utopia cost together was never measured: about 28 frames a
  second at Low on this laptop while riding, 22 at the gate.
- Photo mode has no switch that keeps passers-by out of the picture.
- Of the six new Ewamon only Marmug was met as a wild foe in the real client.
- Two pieces wait as patches that were never run, in the orchestrator's notes folder: the gust that crosses the fields of Utopia, and the night of the Starlit Grove.

**Nobody has done these yet:** played on a real phone or tablet, listened to the sounds (`marketing/sound/luister.html`, on this laptop only), or read the new canon with a writer's eye (the six side
stories, the bell-book of Skyrend, the walk home in Vesperveil).

**Working with many sessions on this laptop**
- `node scripts/heavy.mjs <command>` before tests, tsc, eslint and builds; `scripts/gpu-lock.mjs` for a Chrome that draws.
- Never run node in a copy of the repo under `AppData` whose `node_modules` is a link: every look at a missing file leaks kernel memory in this Windows (12 GB in a night,
  only a restart gives it back). Copies go in `C:/Users/<you>/ewamon-copies/`.
- A session that commits only its own lines of a shared file must type-check HEAD by itself, not only the shared folder: twice a line was left behind.

## The big polish round (night of 2026-12-24)

Each line is written up under the same heading in the client's or the render package's `IMPLEMENTATION-NOTES.md`.

- **Views.** The game starts in the adventure view (behind the trainer); H cycles adventure, top-down, first person. Pictures of the world:
  the sandbox with `?zone=<id>&view=adventure&quality=low`. Judge at `low` first: that is what "auto" gives an integrated GPU.
- **Photo mode** (camera, hour, weather, poses, save), **controllers** (Xbox and PlayStation glyphs, every menu), the **HUD on its own
  canvas** at the screen's own pixels.
- **World:** painted sky and light of the hours, lamps that go out by day, meadow, flowers, conifers, water, trees that step aside for the
  lens, weather that comes in. Towns have 89 townsfolk (`content/src/data/townsfolk.ts`), smoke, birds and butterflies.
- **Battle:** seen over the shoulder, close shots on the big moments, the field clears itself and grows back, a living crowd in the stands,
  the menu opens only once the creatures stand there.
- **Balance:** the whole team learns, the climb to the Champion is held in a band by simulations, and a new account's first battles are
  ones its lead can win (`server/src/game/kindEncounter.ts`).
- **Movement:** the server walks the straight line between two messages, so the client now sends the corner before it cuts one
  (`corner-walk.test.ts`). Before that a player could be thrown out for walking along a wall.
- **Pages the browser keeps** give their GPU back: the slow machine after many reloads was that, not a leak.
- **The front door:** `/` is a page of real pictures, also on a phone. `public/landing/trailer.mp4` shows itself when it exists.
  `marketing/` holds the pictures, their alt texts, the post texts and a plan. `og:image` still needs the full address of the domain.
- **One GPU, many sessions:** every headless Chrome that draws goes through `scripts/gpu-lock.mjs`; `scripts/shoot.mjs` takes pictures of
  the sandbox or the real client that way; `scripts/measure-load.mjs` times the way to the first frame.

## The wild Ewamon live their own lives (2026-12-24)

- Routes: herds with one on watch, flocks, pairs, a shy one, one that follows you, a hunter that misses (`client/src/scene/wild/`, who lives where in
  content `data/wildlife.ts`: only what that route's grass holds). To look at, never an encounter. Client IMPLEMENTATION-NOTES "Wild lives".
- Noise decides how near they let you come: running, walking, creeping (now with a pose), waiting, and who walks with you.
- Ewa Utopia has fliers that circle and herds that run (content `data/utopiaLife.ts`), a first look over the land on arrival, and a horizon; so have the
  eight routes, with the next town on it (render `zone/vistaPlaces.ts`).
- Five sights happen by themselves and stand in the Dex under Field notes. To see one now: `__ewaWorld.wild.begin('procession')`.

## The world never feels empty (2026-12-24)

- Read `.design/never-empty.md`: raids all day with company, traces of other trainers, the egg by the fire, the market's own stall, what a dream pays, and the
  numbers. SPEC §3.24, §3.25, §30.4.7, §20.9.2f.
- A raid's clock is `RaidWindow` in content `liveops.ts` (`raidWindowAt` is the one function that reads it); who steps up beside a lone trainer and what they
  say is `raidCompanions.ts`; `raid-odds.test.ts` plays all eight and holds the bands. `RAID_OPEN_NOW=<hotspot>` opens one at once.
- What happened while a player was away is one message, `whileAway` (`ZoneRoom.welcomeBack`): add a line there, never a toast at the join, which dies behind the
  loading screen.

## Playing together (2026-12-25)

- Read `.design/together.md`: the guild's week and its ground in Mirevale, one press to a friend, the wave that is meant for one person, what every deed counts for,
  and why two trainers side by side in one battle was left out (raids are the place for that). SPEC §3.36, §10.7.14, §20.9.16.
- The numbers stand in content `data/guildGround.ts`; a deed counts through `advanceQuests` and nowhere else, so a new deed is one line in server `game/guildWork.ts`
  `deedOf`. Everything about who may reach whom is `rooms/meeting.ts` plus `onVisit`, `onWave` and `onCallGuild` in `ZoneRoom`.
- `together.test` (server) plays it with one, two and three clients in a room. Seen on 25 December with two and three accounts in the real client: the ground and the week's pay, asking and accepting a friend, "Go to", the wave and the high five, a trade with and without a badge, one fire, a closed door, logging out into another account. Not seen: "Call the guild", leaving a guild, a phone.

## The third hour, and after the title (2026-12-24)

- Read `.design/third-hour.md`: badge four to the Champion and on, what was wrong, before and after per stretch, what is still weak.
- The guide's order is `client/src/guide/objective.ts`; the way through a gym's hall is `guide/hall.ts` (`hall-steps.test.ts` walks all eight); what follows the
  title is `guide/champion.ts`, one list by level: a new fight for a Champion joins it with a flag, a level and a place, and has a next step at once.
- `guide-road.test.ts` follows the guide from the first badge to the last name on the Champion's road and fails where it goes silent.
- "Witness N" is the whole journey's catches (server `game/quests.ts` `witnessed`), and a species an open quest asks for shows itself (`wantedWild`).
- **A second look (2026-12-25, end of `.design/third-hour.md`):** after a defeat `rest { to: 'healer' }` (content `rest.ts`, server `onNeedRest`,
  client `world/rest.ts`, SPEC §3.30) heals in a town on the spot and wakes the trainer at a known healer from anywhere else. The player's trainer
  listens in scenes (render `stage/listening.ts`). The League Hall has galleries and a vault (render `zone/generators/leagueRoom.ts`): nothing of it
  touches the floor or the heightfield, and the battle sets are lit through its open middle.

## After the title (2026-12-25)

- Read `.design/after-the-title.md`: the tower's week, leaders who know you, a trail of the roamer for everybody, the Daycare's lessons, whom to train, the
  page "What is left" (`/play/champion`).
- Everything that depends on a week or a season follows from its number in content (`data/tower.ts` `towerWeek`, `roamerTrail.ts`), so client and server need not
  tell each other who stands where. What was paid, found or left where is in migration 0038 (`repos.champion`).
- Balance: `pnpm --filter @ewa/server sim:tower` for the floors, `scripts/rematch-sim.ts` for what a studied team costs a player. One table each decides what it pays
  (`TOWER_REWARDS`, `DAYCARE_LESSONS`, `ROAMER_TRAIL`).
- A new line for a leader who comes back goes into `data/rematchTalk.ts` with the condition under which it is true; the test proves that it can come true.
- Fire in a bowl: an interior or generator notes its bowls in `userData.ewaFires`, and render `worldfx/braziers.ts` lights the nearest.

## One thing to do in a gym town: Cinderhold and Stormrook (2026-12-25)

- Read `.design/cinderhold.md` (you make the ring round your own orbs) and `.design/stormrook.md` (you string the town's old line) and `.design/vesperveil.md` (you walk a lantern home that nobody holds, and do not look round; not seen in a browser yet). SPEC §3.31, §3.33, §3.37. Skyrend's bells are the first of the kind.
- All three are built alike, and a fourth can be: content `data/<thing>.ts` (places, words, flags) and `<thing>.ts` (pure rules both sides use), a room module without Colyseus that keeps the state, a render
  module on `WorldFx` that wears the thrown orbs' material, a client `scene/<Thing>Views.ts`, a HUD that offers only what the rule allows. Nothing in `ZoneDef` moves, and no gate reads a flag of it.
- Each teaches the hall of its town by the hall's own numbers, and a content test compares the two: change `halls.ts` and `ringForge.test.ts` or `nightLine.test.ts` will say so.
- `RING_TALK` and `LINE_TALK` rows are each said once. A row that sets nothing would cover somebody's quest for ever.
- In a cutscene over lava or water a point is measured from the bed: hang the lens on somebody's feet instead (`scenes/cinderhold.ts`, `over`).

## Side stories, and people who remember them (2026-12-25)

- Read `.design/side-stories.md`: every quest marked, six small stories between the second badge and the Champion, how to add one. SPEC §3.35, canon in the story
  bible §5.6. The words are in content `data/tales.ts`; `taleProblems` walks every story; `tales-room.test.ts` tells all six over the wire.
- What a town says about something a player did: `Townsperson.since`, one or more, also for a paid quest (`quest:<id>`).
- **A release with something to tell** (`client/src/data/whatsNew.ts`): the welcome card says once what is new, five things at most. New release: a new `EDITION` (its `at` is
  when the last release went out, so accounts made since never hear of it), new rows, the old ones out. Posts for it: `marketing/POSTS.md`, Dutch in `POSTS.nl.md`.
- Spoken lines that are worded differently than before: `tools/voice-pipeline/CHANGED-LINES.md`, the one list.
- Seen in the real client on 2026-12-25: all six, to the reward; the welcome card for somebody who was last here with v0.8.26, once. `EDITION.at` in client
  `data/whatsNew.ts` is the moment of the release: accounts made after it are not told.

## The bells of Skyrend (2026-12-24)

- Read `.design/skyrend.md`: badge seven to eight, a flight round eight bells under a wind that swings, the story of the socks and the lamps. SPEC §3.28, §30.3.13, §20.4.17.
- The rules both sides fly by are content `windRound.ts` and protocol `stepFlightOver`; the server's judge is `server/src/game/windRound.ts`. `EWA_ROUND_LOG=1 npx vitest run
  packages/server/test/wind-round.test.ts --disable-console-intercept` prints what a perfect pilot needs: change a bell's place or the wind and look there first.
- A title that a flag earns is a row in `FLAG_TITLES`; what somebody in the street says once a player has done something is `Townsperson.since`.

## The second hour (2026-12-24)

- Read `.design/second-hour.md`: badge one to four, what was wrong, before and after per stretch, what is still weak.
- "Near here" under the objective is `client/src/guide/sides.ts`; new things worth a detour go there. Cards that tell something once are
  `POINTERS` in `client/src/data/unlocks.ts`; what a quest giver says is `QuestDef.talk`; what a badge pays is `LEADER_MOVES` in content `achievements.ts`.
- `EWA_ROAD_LOG=1 npx vitest run packages/client/test/guide-road.test.ts --disable-console-intercept` prints the road the guide leads along, with metres and
  what stands beside it.

## The second round (24 December, by day; after v0.8.25)

- **Live.** ewamon.com runs the newest tag; pushing a tag is the release (`infra/server/README.md`). `Dockerfile`, `compose.yml`, `deploy.sh` and
  `Caddyfile` do not go with a tag: they are copied to the server by hand.
- **What a visit downloads:** 50 MB became 23, a second visit almost nothing. What the game loads lives under `/assets/` at an address made of its
  content; a new asset folder needs a line in `FAMILIES` (`packages/client/vite/publicAssets.ts`).
- **A crowd:** hashing off the main thread, a full town encoded once, 100 players a room, limits that let a school in, players come back by
  themselves after a restart. `pnpm --filter @ewa/server crowd --bots 200` measures it (server IMPLEMENTATION-NOTES "A crowd arrives").
- **Badge one to four:** `.design/second-hour.md`. Quests pay themselves, the guide names what is near, every badge brings a move.
- **Towns:** Saltmourn, Skyrend, Stormrook and Marrowdig have a look of their own (render `zone/generators/`, shared parts in `townscape.ts`), and since 25 December so have
  Cinderhold, Vesperveil, Forgewall and Solenne (what moves: `zone/movers.ts`; gates, rails and paving: `townGates.ts`; render notes "Four more towns with a face").
- **The front page** comes before the first-visit notice, and search engines may show it. The trailer and the shorts are local only
  (`marketing/trailer/`, in `.git/info/exclude`).
- **Tests on a busy machine:** the story walk in parallel parts beside other work fails on waits; one part after the other is green.
- Ewa Utopia loads what is near first (render notes "Ewa Utopia, lighter and further"): 13 MB of textures on `low` where it was 52.

## The words (2026-12-24)

- `.design/voice.md`: who talks how, the Dex, the interface, habits to avoid. Read it before writing a line a player sees.
- Dex pages live in `.design/additions/flavor.js`; what moves, abilities, items and pass rewards say in `.design/additions/texts.js`
  (then `pnpm --filter @ewa/content run migrate`). No voice is recorded yet: once it is, a changed scene line loses its recording.

## The first hour (2026-12-24)

- Read `.design/first-hour.md`: the walkthrough, what opens when, the numbers, what is still weak. Client SPEC §20.9.2c to §20.9.2e.
- `pnpm --filter @ewa/server sim:first-hour --legs 2 --seeds 100` plays the way to the first two gyms (about a minute). Run it after
  touching early levels, moves, catches or prices; `first-hour-sim.test.ts` holds both gyms in a band.
- `pnpm --filter @ewa/server crowd --bots 200` plays a launch crowd against a server of its own on this machine (Postgres on 5433, database
  `ewa_crowd`, made and dropped by it). What it found: server IMPLEMENTATION-NOTES "A crowd arrives".
- `pnpm --filter @ewa/server sim:climb` plays the whole climb to the Champion (about two minutes; `--levers <file.json>` tries other teams).
  `climb-sim.test.ts` holds every leader and story fight in a band. Exp for the whole team: server `game/experience.ts`.
- To see it as a new player you need a new account: menus and moments go by `createdAt`, and `localStorage` keeps what was told
  (`ewa.moments`, `ewa.tutorial`, `ewa:last-visit:<id>`; set the last one five hours back for the welcome card).

## Cutscenes (2026-12-23)

- Scenes are data in `packages/content/src/scenes/` (SPEC §3.23): the opening, all 34 beats, the league (`league.ts`), the
  legendaries and mythicals (`reveals.ts`). `npx vitest run packages/content/test/scenes.test.ts` is their gate. The client
  side is SPEC §20.5.10 to §20.5.12, the render side §10.7.11.
- Look at one: the sandbox with `?zone=<zone>&demo=scene&id=<scene>[&part=n][&interior=<pocket id>&at=arena]` (a scrub bar;
  `__ewaSandbox.scene.{load,seek,play,info,ready,cam}`). It shows a zone as grey as it is at that point of the story.
  Effects fire only when time passes them in steps under 700 ms, so a jump shows none.
- In the game: `/play/memories` replays any scene the save has a `seen:scene:<id>` flag for (insert one while logged out).
- A test account is best placed with SQL while the server is stopped: a live or lately closed session saves over it.
- Voices: `pnpm voices --refs`, then `pnpm voices --until 07:00` (`tools/voice-pipeline`; needs 10 GB of free memory, 6 to
  7 hours in all, can be stopped at any time). Until then the scenes are subtitled at an estimated length.
- The title film: `scripts/film-title.mjs`, then `scripts/film-title.sh`.

## Working rules

- Repo: `C:\Users\Flowmatic - Redouane\Ewamon-Remastered`, branch `main`. **Work directly in the main checkout on
  `main`** (the user's call, 2026-10-08): no side worktrees or feature branches. When another session has uncommitted
  files, stage your own paths explicitly (never `git add -A`). From 2026-09-23 to 2026-10-06 work was done in the
  worktree `.claude/worktrees/wonderful-nightingale-29f3d5` (branch `claude/wonderful-nightingale-29f3d5`); it still
  exists but is stale (last commit `80571df`, 2026-10-06) and everything in it is on `main`.
- `assets-src/creatures`, `assets-src/models` and `tools/sprite-pipeline/.cache` are gitignored: they exist only in the
  main checkout. A worktree would need Windows directory junctions to them (`New-Item -ItemType Junction`).
- Old game (read-only reference): `C:\Users\Flowmatic - Redouane\Ewamon`. Legacy data copies: `.design/legacy/`.
  `.design/legacy/ewamon.js` stays verbatim: post-legacy species go in `.design/additions/species.js`, new moves in
  `.design/additions/moves.js`, legacy row patches (learn levels, signature moves, battle forms) in
  `.design/additions/patches.js`.
- Rate limit: the account's 5-hour session limit trips after roughly 1.5–2 M subagent tokens. Run
  **2–3 agents at a time**, tell them to save files incrementally, and `git commit` after each lands.
  When the limit trips mid-agent, WIP-commit what is on disk and resume the agent with SendMessage.
- Each package records spec deviations in `packages/<pkg>/IMPLEMENTATION-NOTES.md` (tools likewise).
- Architectural laws are lint rules (`eslint.config.js`, `eslint/local-rules.js`): `@ewa/core` imports
  nothing; `@ewa/render` imports only three; server never renders; client never imports server/persist;
  `ewa/no-inline-style` in the client. `pnpm check` = typecheck + lint + lint-rule tests + tests + build.
- Browser verification: the desktop app's Browser pane only draws frames while the session window is
  visible. Use headless Chrome over CDP instead: `chrome.exe --headless=new --remote-debugging-port=9446
  --enable-unsafe-webgpu --enable-gpu --ignore-gpu-blocklist --window-size=1440,900 --user-data-dir=<scratch>` and
  `node scripts/cdp.mjs <steps.mjs> --shots <dir>` (eval / screenshot / keys / navigate). In the client,
  `window.__ewaWorld.walkTo(x, z)` walks the real prediction + server path and `.debug()` snapshots pose, server
  pose, target, dialogue, battle, toasts and party. The render sandbox is `pnpm --filter @ewa/render sandbox`
  (port 5180; `?zone=<id>`, `&interior=<pocket id>&at=arena`, `?demo=battle`, `window.__ewaSandbox`).
- The user's playtest server/client may be running on 4000 / 2567 / 5173. Use the isolated pair `node scripts/dev-alt.mjs
  server|client` (REST 4100, WS 2667, client 5174, database `ewa_alt` on the dev Postgres; `.claude/launch.json`
  `ewa-server-alt` / `ewa-client-alt`).
- Database: PostgreSQL only (PGlite was removed 2026-10-27). `docker compose up -d postgres` runs it on
  localhost:5432 (`ewa`/`ewa`); `pnpm dev`, the dev scripts and `pnpm test` (a scratch database per test file) all use
  it. Production sets `DATABASE_URL`.
- The admin page (`/admin`, Admin in the top-bar menu for an `is_admin` account) does all of the below from the browser on
  any server: inspect a player, give creatures and items, story jump (offline players only), kick, announce, and read
  the audit log. Make an account admin with `update players set is_admin = true where username_lower = '<name>'`.
- Dev accounts (the scripts take `DATABASE_URL`, default the dev database `ewa`; the alt pair's is `ewa_alt`):
  - At any story point: `DATABASE_URL=postgres://ewa:ewa@localhost:5432/ewa_alt pnpm --filter @ewa/server seed:progression <act1|act2|act3a|act3b|act3c>
    <username> --password <pw>`.
  - A creature: `pnpm --filter @ewa/server grant:creature <username> <species> <level> [--moves ...] [--box] [--shiny]`
    (the moves it knows at that level, dex marked caught), or `grant:creature <username> all <level> [--missing]` (one of
    every species into the box).
  - An item: `pnpm --filter @ewa/server grant:item <username> <item> <qty> [--set]`.
- A new species can push the sprite planner over the atlas cap through its spawn zone (veilpup: ascent_route made it
  duplicate 6 species, skyrend did not). A signature move needs a cinematic entry and a portrait
  (`pnpm --filter @ewa/sprite-pipeline portraits`); `signatures.test` fails without them.


## Status (2026-10-11)

Everything below is on `main` at `5ec964f`; `pnpm check` is green (230 files / 2,110 tests; timing-sensitive tests can
fail under machine load and pass alone).

| Area | State | Proof |
|---|---|---|
| core | 1,000-battle singles fuzz byte-identical through every phase (battle forms, honor, Majin / Tenjin all optional with defaults); doubles behind `slots: 2` with their own fuzz; capLevel / noExp for the tower; battle forms (`formChange`, form signature moves, `Action.transform`); honor ledger (`honor` event, 37 event kinds) | `npx vitest run packages/core` |
| content | 194 species / 96 families obtainable (128 legacy + 66 post-legacy, see below); 203 moves; 33 abilities; 21 zones; interiors for every town building (8 themed gym halls with puzzles, the 4-chamber league hall); 39 TMs, 6 stones, 30 achievements, 12 league rematch teams, Cut/Strength obstacles, water slots; town arrival points; 13 Majin / Tenjin species and the two bands in the story | `pnpm --filter @ewa/content run validate` |
| server | interiors (door warps, per-player gates, switches, hall arenas), story grants, quests incl. restoreZone / deliverItem, TMs / tutor / evolve (incl. the honor split, migration `0005_honor`), trade evolutions, shinies, achievements, weather, doubles, surf / fishing / obstacles / bike, raids resync, fast travel + visited flags, ranked queue, rematches, battle tower, password reset + email verification; denser wild spawns (80 / 20 / 36 alive on route / town / story) | `npx vitest run packages/server` |
| progression | Acts I–III + all 12 league fights headless, 0 desyncs, final `GET /me` has 8 badges + Wardens + Champion + 34 beats + 11 legendaries (act3c re-recorded 2026-12-27 with Voltaura; full walk re-run and re-recorded 2026-10-20 on the sculpted terrain: 6/6 files in 2583 s, act1 563 s, act2 803 s, act3a 282 s, act3b 472 s, act3c 220 s, halls 9/9, 0 desyncs; `packages/server/test/fixtures/progression/PROGRESS.md`; act2 to act3c re-recorded 2026-12-10 for the legendary trio: 819 / 293 / 537 / 245 s, 0 desyncs; green again 2026-12-14 after the hall reach check and the variant retirement (walker presses hall tiles from their own side and reads Flash Fire style abilities, fixtures lose the 0033 columns): 6/6 files in 2434 s, act1 520 s, act2 752 s, act3a 264 s, act3b 473 s, act3c 198 s, halls 9/9, 0 desyncs) | `pnpm test:progression` (~41 min) |
| client | every server system has UI. The **Broadcast UI** (2026-10-11): carbon panels, paper white, one hot orange for selected / press / focus, type colour as the hero, Barlow Condensed over Barlow, 19 type icons instead of letter codes, canvas HUD in the same language, battle command deck, five top-bar links + More, Party as a card row. Signature-move cinematics, the staged battle sequences (2026-12-23: the Majin / Tenjin transformation, the trainers' face-off, the orbs they send creatures out with; SPEC §20.5.9), the transform toggle + band tutorial, the honor meter | `npx vitest run packages/client`; Playwright `client-e2e` |
| render | interiors, doubles stage, shiny glow, surf ripple, weather, art pass, density dressing, neighbour skirt, fixed light layout + off-scene zone prepare, device-lost recovery; 14 move motion styles (63 → 64 VFX ids with `form_tenjin`); battle-form auras (flames / light, sigil ring, rim); M3 town art for Saltmourn, Skyrend, Cinderhold, Stormrook (`albedoCal`, `Palette.grassTone`, `lava_glow` emissive, plaza clutter) | `npx vitest run packages/render`; `.design/audits/M3-render-audit.md` |
| sprites | 224 sprite keys (194 species + 30 battle forms), 117 atlases, 59,313,594 B at the top rung, creature byte ceiling 59,768,832 (57 MiB since 2026-12-27 for Voltaura; 56 MiB from 2026-12-11 for the mythic band forms; 55 MiB from 2026-12-10 for the ink-brush weasel line; 54 MiB from 2026-12-09 for the thunder-drum oni line; 53 MiB from 2026-10-27 for kykaiser_tenjin; 52 MiB from 2026-10-26 for the type-gap lines; 44 MiB from 2026-10-25, 41 MiB from 2026-10-24); stills only since the moving 2D flipbooks were retired (2026-12-22, 70.6 MB), 28 animated dex pictures stay in `dex-anim/` | `pnpm --filter @ewa/sprite-pipeline` tests |
| arena PvP | out-of-world battles: Standard, Level 50, Ranked (Lv 50, the only rated kind), Weekly Cup, friend invites, AI Training; healed copies (no hp / exp); a dedicated `arena` room + stadium; the in-world challenge and Mirevale ranked queue unchanged | `npx vitest run packages/server/test/arena.test.ts packages/client/test/arena.test.tsx`; SPEC §30.4.10, §20.9.9d |
| audio | 455 jobs (237 sfx ids) from the 58 user-approved CC0 downloads and synthesis, no new downloads since; 76.09 MiB of 80; since 2026-12-25 the world is heard (`audio/worldSound.ts`, audio bible §13; measured with `scripts/sound-render.mjs`, heard by nobody yet); credits + licences shipped; 15 signature-move premixes (`sig_*`, `sig_thermal_shock` since 2026-10-30) and 2 bond sounds | `npx vitest run tools/audio-pipeline`; `IMPLEMENTATION-NOTES.md` "Phase E4 downloads" |

## Since 2026-10-06 (post-plan additions)

- **Species #131–137** (`.design/additions/species.js`, each from the user's reference art): hollowmane #131
  (Ghost/Fighting, the_rift night), dustcub #132 → badlander #133 (Ground → Ground/Dark, deepcut_route) or lawlander #137
  (Ground/Fighting), veilpup #134 → hollowolf #135 (Psychic → Psychic/Cosmic, skyrend), castlemaw #136 (Dark/Steel,
  umbral_observatory night).
- **hyoryu #138** (2026-10-13, inspired by Daiguren Hyorinmaru): an Ice/Dragon legendary, the ninth static (eclipse_shrine
  (-70, -70), L60, after the title; on ascent_route the sprite planner duplicated 6 species). Its Majin Form is the first
  form that changes types (Dragon/Dark: core `BattleFormDef.types` / `formTypes`, read by the type chart, STAB, status
  and weather immunity, the orb bonus, the battle plate, the move menu's effectiveness and the dex). Signature move
  Crimson Lotus Prison (Dragon 120, freeze) with its cinematic (`sigfx/Lotus.tsx`), portrait and `sig_crimson_lotus_prison`
  premix. Ships with still sprites only (the other legendaries animate). The creature byte ceiling went to 40 MiB and
  §40.1.6.4 test 5 to 6.5° to keep every sprite at the top rung.
- **The Harmonic Cycle: elemutt #142 → katamute #143 → ravatar #144** (2026-10-25, the user's design and Gemini art):
  a mythical Normal line given early by quest q13 (Mirevale berry-gardener; win 3, witness 5; Lv 5), evolving at 16
  and 36. New abilities Inner Chi (non-contact ×1.3 at full hp) and Stance Change (contact: Def +1, non-contact: Spd
  +1, at most +2 each per switch-in): there is no Sp. Atk / Sp. Def, so "special" means non-contact. Ravatar's held
  relic opens a form as it lands (core `battleForms` + `heldItem`): Water, Earth (Ground/Rock), Fire, Air (Flying);
  the Vial of Spirit Water opens the Normal/Psychic Avatar State below 30% hp. Cosmic Convergence (100, non-contact)
  takes the form's type (`typeFromForm`, core `formMove`); in base form it has a 20% chance of raise_all. The four
  relics wait in shrines that take over one house hall each in saltmourn, marrowdig, cinderhold and skyrend (rune gate
  on the Champion, a Lv 68 to 72 guardian, rune gate on the guardian, the relic; `requires` on the trainer and the item
  because the interact range reaches past a gate; the fight forms at the door approach). Quest q14 (the Champion + the
  four guardians) gives the Vial. Stills only; the ravatar sources are git-ignored like all art, the keyed PNGs and
  the keying script are also in the user's `Downloads/avatar-postgame/keyed`.
- **Kykaiser #145** (2026-10-26, the user's art): kygra's evolution at 45, still Water (108 / 132 / 98 / 122, Swift
  Swim / Intimidate). Kygra is a legacy row, so the evolution is a `.design/additions/patches.js` patch (the generator
  now takes `evolvesInto` / `evolvesAt` there) with kygra's learn levels pinned. Evolution only, no table. The white
  backgrounds were keyed by border flood, the white claw tips that touch the background restored by hand; the back is
  mirrored to face right. 45.79 MB of the 44 MiB ceiling, top rung.
- **The type-gap lines #146 to #179** (2026-10-26): 14 families, 34 species aimed at the thinnest types and the
  missing combinations (concepts in `.design/type-gap-concepts.pdf`): five three-stage lines (puffinch, sproutgrub,
  tuskling, twinklit, burrowyrm), corvlet's honor split at 30 (augurvane Psychic/Flying or ravenmourne Dark/Flying, the
  meter reads Thief / Oracle) and eight two-stage lines. Comet Tap is the first 40-power Cosmic move. Every root spawns
  in one table (roster-coverage §6); the tables were chosen with the sprite planner so no zone duplicates an atlas and
  every ecosystem migration route stays drawable (galvan_route broke rimeidol, yaschamp and wooltug). The sprites are
  low-res pixel art from gpt-image (`.design/imagegen/PIXEL-STYLE.md`, tools in `pixel-tools/`): 128 px sources
  enlarged 8x nearest into `assets-src/creatures/`, copies of the 128 px files in `.design/imagegen/concepts/`.
  52.88 MB at the top rung: the creature ceiling went to 52 MiB (the user's call), and acceptance test 4 gives these
  34 pixel-art species an edge-share bound of 90 %. Existing moves and abilities otherwise; no signature moves.
- **kelvyre #181** (2026-10-30, inspired by Mewtwo with a twist): a Fire/Ice mythical made in a lab, its body split
  down the middle, one half living fire and the other glacial ice. Pixel-art stills (gpt-image, low budget; concept in
  `.design/imagegen/concepts/kelvyre/`), the new ability Thermal Divide (no burn or freeze, Fire and Ice moves deal
  half), the reward of the new postgame quest q15 The Divided Core (Forgewall: the Champion, 140 witnessed, 30 wins;
  L60). Signature move Thermal Shock (Ice 120, 30 % burn) with its cinematic (`sigfx/Thermal.tsx`: the fire half of
  its embers turns toward the target in both views), portrait and premix `sig_thermal_shock`. Atlas `a-104`, 54.84 of
  55.57 MB (0.73 MB left). 3D model `tools/creature-models/scad/kelvyre.scad` (split down x = 0, cracks and facets
  laid on as seeded short blades, flat flame plates), rigged on the biped template with flickering flame joints and
  two fidgets of its own (`idle_flare`, `idle_shake`).
- **The thunder-drum oni line #182 to #184** (2026-12-09, the first sheet from Nano Banana 3): Dondon, an imp whose
  belly is a taiko drum, evolves at 24 into Thundrum and at 40 into Raikoni, a thunder oni ringed with eight drums;
  the first Electric/Fighting family (Lightning Rod / Guts, existing moves only). Raikoni has a Majin form (the template,
  no signature move; bond portraits for both), shipped as a still where the other 16 forms animate. Dondon spawns
  on tide_route (uncommon, L12 to 15, which fills it at 14 species); galvan_route would break two migrations. One 4 x 2
  sheet (fronts over backs) snapped to its 480 x 270 art grid by `pixel-tools/snap_sheet.py` and cleaned by
  `clean_fringe.py` (`.design/imagegen/PIXEL-STYLE.md`, concept and prompt in `concepts/raikoni-line/`). Dex 166 to
  168, so the legendaries and mythicals moved up three. Atlases `a-105` and `a-106`, 55.67 MB at the top rung: the
  creature ceiling went to 54 MiB (the user's call over dropping every sprite to q85), 0.95 MB left.
- **The ink-brush weasel line #185 to #187** (2026-12-10, a Nano Banana Pro sheet): Blotkit, a round weasel kit with a
  brush-tip tail, evolves at 20 into Sumistoat and at 36 into Calligrave, a serpentine scholar coiled like one brush
  stroke that writes with three tails; the first Dark/Psychic family (Inner Chi / Competitive, existing moves only).
  Calligrave has a Majin form (the template, lowers every foe's Defense, no signature move; bond portraits for
  both), shipped as a still. Blotkit spawns on ash_route at night (uncommon, L8 to 11, which fills it at 14 species).
  The sheet's 512 x 288 art grid was snapped per cell and the magenta-blended outlines recoloured from their
  neighbours (`.design/imagegen/concepts/blotkit-line/README.md`); the first roll's Majin lost the line's look, so that
  column was re-rolled. Dex 169 to 171, so the legendaries and mythicals moved up three. Atlases `a-107` and `a-108`,
  56.34 MB at the top rung but 3.7 KB over 54 MiB on disk: the ceiling went to 55 MiB (the user's call over q85).
- **The lighthouse line #188 to #190** (2026-12-25, drawn in code): Periwick, a sea snail with a lamp the size of a match on
  its shell, evolves at 23 into Glowhelk, whose spire leans forward with a lantern on its tip, and at 38 into Beaconch, a snail
  with a whole lighthouse on its back (a Tank, 400 base stats, 34 of them Speed); the first Water/Fire family. The new ability Long Watch
  (no sleep, no confusion, moves hit 20% more often) / Solid Rock, existing moves only, no battle form. Periwick spawns on
  tide_route (uncommon, any hour, L11 to 15, which fills it at 14 species); all three live by the Mirrorlake in Ewa Utopia,
  Beaconch at night. No image model: the OpenAI key had expired, so `.design/imagegen/pixel-tools/draw/` draws the sprites from
  simple solid shapes (`PIXEL-STYLE.md`, "Pixel art drawn in code"; the line in `concepts/periwick-line/`). Dex 172 to
  174, so the legendaries and mythicals moved up three. Two new atlases (`a-111`, `a-112`) and four paired again because
  tide_route was at its cap of 8; 58.03 MB at the top rung, 0.69 MB left under the 56 MiB ceiling.
- **Gampire #191** (2026-12-25, drawn in code): an umbrella that is a bat. The wings are the canopy, the tail is the wooden handle
  it stands on; the first Water/Flying species, a single stage (86 / 84 / 86 / 116, Water Absorb / Swift Swim, existing moves only,
  no battle form). It spawns on galvan_route (rare, any hour, L16 to 20), dances the rain dance there where ampmite did, and one
  follows walkers; in Ewa Utopia it is in the Thunderhead while it rains. Dex 175, so the legendaries start at 176. The planner's
  own answer broke two migration routes, so its atlas was placed by hand (`tools/sprite-pipeline/README.md`, "Steering a plan by
  hand"): it shares `a-025` with darkone, murmink moved to the new `a-113`. 58.17 MB, 0.55 MB left under the ceiling.
- **The kettle line #192 and #193** (2026-12-25, drawn in code): Marmug, a marmot pup that lives in an enamel mug, evolves at 40 into
  Marmettle, a marmot that is a kettle: one arm is the handle, the other is the spout, and the mug it was small in is its lid. Marmots
  keep a lookout who whistles when somebody comes; so does a kettle. The first Water/Steel family (72 / 58 / 78 / 42 and 108 / 104 / 118 /
  52), existing moves only (Scald was "fresh from the kettle" already), no battle form. The new ability On the Boil: Fire moves do nothing
  to it and raise its Attack one stage. Marmug spawns on ascent_route (uncommon, any hour, L35 to 39), grazes there in a herd, and crosses
  the road at sunrise behind a Marmettle; both live in the Glacier of Ewa Utopia. Dex 176 and 177, so the legendaries start at 178.
  The Marmettle among them whistles when somebody starts the climb (once a visit for the player, once for another trainer who arrives), and in a
  kitchen in Skyrend (house 1) one of the twelve mugs on the board is a Marmug asleep.
  Marmug took the free cell beside shiveruff in `a-111`, Marmettle has the new `a-114`. 58.45 MB, 0.27 MB left under the ceiling.
- **The legendary trio of Body, Mind and Soul** (2026-12-10, the user's art and call): Titanox (Fighting/Cosmic),
  Vespera (Psychic/Cosmic) and Necrion (Ghost/Cosmic) replace Galaxion, Voltaura and Glacinid completely. 580 base stat
  total each, the three strongest species. Signatures on two new core move fields: Chainbreaker (`pierceDef`, ignores
  raised Defense), Fourfold Halo (`hits: 4`), Soulchain (trap), with new cinematics, portraits and CC0 premixes.
  Story bible §2.10: they are the Held's memories of the first deed, the first word and the first name kept, shaken
  loose by Varn's withdrawal at the Spire; the new beat 29 `three_holds` (Wynn) sets `holds_loosed`, which opens the
  three statics (Lv 60, in the old trio's slots: the ascent cirque, the Galvan Span, the great lens) and quest q16.
  Legacy rows are retired by `.design/additions/retired.js`; the trio took dex 172 to 174, so nothing else moved.
  The old trio's league slots went to blizzraak, stellaria and hollowolf; the roamer is Raikitsune, Sunjaw, Hyoryu.
  Saves are remapped by persist `0029_legendary_trio.sql`. Their battle sprites are 24-page idle loops bone-rigged from
  the stills (`.design/imagegen/pixel-tools/anim/rig_pixel.py`, `PIXEL-STYLE.md`); their rigged 3D models came the
  same day (`tools/creature-models/PROGRESS.md`).
- **Voltaura is back** (2026-12-27, the user's call): Electric/Fairy, the legacy numbers (112 / 146 / 96 / 150), beside Vespera and not instead of her.
  It waits on the wooded hill in the south-east of the Galvan Span (78, 78), Lv 55, after the title; it has no part in the trio's story, the league or the
  roamers. Sparking Grace is back with it (the old SVG layer and premix, a new 3D effect, `render/src/stage/signatures/grace.ts`), and it has a sculpted model.
  A save whose Voltaura became a Vespera on 2026-12-10 keeps the Vespera. Dex 181, so every legendary and mythical after it moved up one. The week's legend
  of the Giant Den now turns through eleven, so it changes on the day this goes live.
- **The Dreamrift** (2026-12-10, a daily co-op dungeon; brief `.design/dreamrift.md`, SPEC §3.20 / §30.4.11 /
  §20.9.9t, story bible §2.11): every UTC day the one who's asleep dreams a new place. A crew of 1 to 4 (More →
  Dreamrift, key N; open a crew and share its 5-letter code, or dream alone) walks three generated strata, each a dream
  of a real zone (its biome, palette, set piece, species and its trainers as "echoes"), beats three echoes to open the
  Waking Stair, takes a relic (held relics are ordinary held items, run relics are server effects), descends together,
  and fights the day's boss in the Deep as a raid; the boss takes its Majin form below half hp. Copies fight at level 50,
  healed once: hp, pp and status carry (attrition). Nothing is caught, seen or written but the run's end (a daily board,
  rewards once per depth per day, `ach_lucid`, `ach_deep_sleeper`). Code: content `dreamrift.ts` / `dreamFloor.ts`
  (floors are plain story zones through plan → sculpt → heightfield, ids `dream_<yyyymmdd>_<floor>`, built by server and
  client alike in ~20–120 ms), server `rooms/DreamriftRoom.ts` + `dreamriftRun.ts` (pure), migration 0030, client
  `screens/DreamriftScreen.tsx`, `world/DreamriftOverlays.tsx`, `WorldSession` kind `dream`. It is not `the_rift`: code
  says `dream*`. Debug a floor with `pnpm --filter @ewa/content zone-map <dir> dream_20261210_0`. Two raid rules came
  with it for every raid (a form change keeps a multiplied boss's hp; a boss never falls before its form).
- **Giant raids and the Giant Den** (2026-12-14, a Dynamax-style feature; SPEC §2.10 Gigantify, §3.21, §4.1
  `RaidState.seats`, §10.7.4, §20.5 "Giant raids", §20.9.9u, §30.4.7, §30.4.12). Route raids are now giant raids: at
  most 4 trainers, the boss 9 to 15 m tall beyond the ring with the four fighters' creatures before it (the others' from
  `RaidState.seats`, their turns played from `raidFeed`), a bar sized by who came (45 / 65 / 85 / 100 %), and each
  trainer may Gigantify once per raid (key X; 3 turns, hp x1.5, damaging moves x1.3, no flinch; one gimmick per battle
  with Majin / Tenjin; core `giant.ts`, absent outside `format: 'raid'`, fuzz digests unchanged). Open a raid on demand
  with `RAID_OPEN_NOW=<hotspot id>` (dev and test only, e.g. `raid_mire_thornback`). **The Giant Den** (More → Giant
  Den, 4 badges): a crew of 1 to 4 brings up to 3 creatures each as Lv 55 copies, votes at three forks of two tunnels
  (the giant's type shows), fights each chamber's giant as a raid, then the week's legend (Monday 00:00 UTC rotation).
  Every giant beaten can be caught with the den's own orb, which never misses and never touches the bag (real
  creatures at the giant's level; the legend once per player per week); a catch below the legend offers a swap into the
  crew. Rewards once per depth per day. Code: content `giantDen.ts` (plan, chamber floors `den_<8 hex>_<0..3>`), persist
  `0034_giant_den.sql`, server `rooms/DenRoom.ts` + `denRun.ts` (pure) + `denLobby.ts`, routes `/den`, env
  `GIANT_DEN=on|off`, client `screens/GiantDenScreen.tsx`, `world/DenOverlays.tsx`, `WorldSession` kind `dream` with
  `runKind` `den`. Debug a chamber with `pnpm --filter @ewa/content zone-map <dir> den_0badc0de_0`. Deviations from the
  plan (no walked maze, no world entrance or light pillar, a sure orb instead of x5) are in the server and client
  IMPLEMENTATION-NOTES "The Giant Den".
- **Performance round: smoothness** (2026-12-10; SPEC §20.4.2 / §20.4.6 / §30.2.2 step 7, render / server / client
  IMPLEMENTATION-NOTES "Per-frame garbage", "First sight", N1, "Hitch round"). Measured in a production build over CDP,
  then fixed:
  - **The client draws between fixed steps.** The avatar is interpolated between its last two steps (`input.interpolate`),
    and remotes are sampled at the frame's own time (`remotes.frame`). A frame cap draws every n-th refresh, evenly spaced
    (`scene/framePacer.ts`): 72 fps at a cap of 60 on 144 Hz, where frames used to alternate 13.9 and 20.8 ms.
  - **Remote samples are stamped on the sender's input clock** (`PlayerState.seq`). A sender whose inputs straddled
    the server tick walked in jerks.
  - **The room loop runs at a true 20 Hz.** `rooms/timestep.ts` sends the patch with its tick. Node's `setInterval` had
    the tick at 19.3–19.97 Hz, which drained the input budget: 20–40 snap-backs per walking player per minute under load.
  - **Render garbage is down about 60%.** The shadow pass gets an override twin for alpha-tested casters, and the forced
    lights key is memoised. Minor GCs are down 2–6×, at 0 changed pixels.
  - **Hitches cut.** Battle cards and accessories compile before they first show, zone prepare steps are shorter, panel
    chunks prefetch in idle time, and the Dex grid uses `content-visibility`.
  - **A reload mid-battle resumes the battle in every zone** (it left an invisible fight that refused every step).
  - **Wave 2 (2026-12-19), the round closed** (`.design/perf/NEXT.md` is now history):
    - shadow-pass variants compile ahead with every zone unit, and rigged creature bodies, NPC set pieces, character
      body shapes, ambient motes and fish compile before they first show: 0 synchronous node builds on load, walk and
      battle start in six sandbox zones (render IMPLEMENTATION-NOTES "Shadow variants compiled ahead");
    - inputs credit the dt budget from elapsed time, so a stalled tick no longer refuses the inputs queued behind it
      (server IMPLEMENTATION-NOTES 2026-12-19);
    - dropped with reasons: frame-sliced background compiles (measured worse here), the battle-start handler and the
      other hitches that sit under a wipe or overlay, and three's per-draw garbage (needs patching three; GC is healthy);
    - still open: Colyseus patch p99 at 200 players (10 to 60 ms against 8 ms; look at what each view carries), and the
      owner's product calls: the default frame cap (60 vs "Display"), the 313 KB entry chunk, a 30 fps world under
      panels.
- **Ewa Utopia, the wild area** (2026-12-19; brief `.design/ewa-utopia.md`, SPEC §3.22, §10.5.12, §20.4.11 / 12,
  §30.3.9 to 11). Zone 22 `ewa_utopia`, kind `wild`, 768 m sampled every 1 m, north of deepcut_route through a 28 m
  canyon mouth (gate `circuit`); never a story gate. Eleven regions (content `regions.ts`, a warped Voronoi read through
  one 1 m raster): Verdant Commons, Mirrorlake (two basins and a causeway), Lanternwood, Sunscar Mesa, Prism Canyon,
  Ashen Flats (a lava river), Emberfall Caldera (a lava lake in the crater, a ramp down to it), Thunderhead Plateau,
  Frosthorn Glacier, the Skywell Isles (chasms round the Well, four bridges) and the Starlit Grove. Each region has its
  own biome set, palette, water (lava burns per region), weather (`ZoneState.regionWeather`) and roster.
  - **Roamers** (server `rooms/wildDirector.ts`): no grass roll here; creatures spawn 16..60 m round trainers from
    `UTOPIA_SLOTS` (finals included, never a legendary), wander, graze, sleep, herd, hunt their prey and meet trainers
    by temperament (charge, flee, come and look). A touch or a charge starts the battle at the level the trainer's
    badges give the roamer's tier (`utopiaLevel`); region giants are fixed L62..70.
  - **Sneak** Z, **throw** O (`throwOrb`): asleep x2, from behind x2.5, front x1.5, alert x0.5, the badge catch cap
    (35 at four badges, +5 a badge to 55, the Champion any), resolved through core's one catch step.
  - **The hunt**: 14 landmark set pieces (`tools/creature-models/scad/npc/ulm_*.scad`, original designs nodding to the
    homage Ewamon: the Fallen Synthezoid, the Drone Throne, the Gravity Crater, the Sunlion Wreck, the Nine-Tail Seal,
    the Cleaver Hill, the Ice-Lotus Garden, the Five-Leaf Grimoire, the Split Lab, the Blindfolded Watcher, the Skull
    Bunker, the Outlaw Camp, the Three Pillars, the Kapsalon Scooter), discovered by walking up (achievement Utopia
    Cartographer; all found opens the Starlit Grove's spawns), secret spawns at six of them (vysion by day, ultraze at
    night, hollowmane / acier, castlemaw, lawlander / badlander, hollowolf), seven star stones (achievement Seven
    Stars, the wish), five fan campers.
  - **Traversal and dens** (2026-12-20, content `data/utopiaTravel.ts`, `data/utopiaRide.ts`; a layer of its own, no
    heightfield digest moved; validate keeps every point walkable, reachable and in a clearing of the scatter):
    - **Camps** (Gate, Lakeshore, Ashfall, Frostline): found by walking within 10 m of the fire (`utopia:camp:<id>`), then
      world-map fast travel (`fastTravel { zoneId, camp }`) lands beside the fire. The bare zone is never a stop.
    - **Raid dens** (`UTOPIA_DENS`, eight, one per region, L60..65 finals, 90 min every 3 h UTC from 01:00): the route
      raid scheduler reads `ALL_RAID_DENS`; `RAID_OPEN_NOW=den_commons_rambull` forces one in dev.
    - **Updrafts** (Thunderhead east / west, Mirrorlake shore; E at the foot): `updraft { id }`, the server sets the
      trainer down on the north isles and holds input for the flight; the client draws the spiral and the glide.
    - **Riding** (V with a rideable lead, `RIDEABLE_SPECIES`, 15 big finals): bike speed over any land in Utopia; the
      bicycle there keeps its speed only on the trails (`onTrail`, the sculpt's roads and paths), a run elsewhere.
  - **Region looks** (2026-12-20, SPEC §10.5.12, content `RegionDef.look`, render `zone/generators/looks.ts`,
    `zone/cloudSea.ts`, `worldfx/regionAir.ts`): a render layer over each region's biome, on content's own scatter
    points (no solid, digest or fixture moved). Lanternwood `fungal`: giant parasol mushrooms with glowing gills and
    spots, violet glowing clumps, lantern-bell mushrooms by the water, a violet spore fog. Prism Canyon `crystal`: crystal
    spires and crystal-studded rocks, crystal clusters in every steep face (the outcrop spires and canyon walls glow),
    a dark stone floor. Skywell `cloud`: a billowing cloud sea 13 m under the isles' rim in the chasms and the Well. In
    Utopia the motes and the heat haze now follow the region under the camera. Existing surfaces only (Utopia binds 46 of
    the 48 materials; ask before adding a material there). Sandbox A/B `&looks=0`.
  - **Aimed throw, lead strikes, free flight** (2026-12-20, SPEC §3.22, §20.4.15, §20.4.16, §30.3.10, after the user
    played it): hold O to aim over the shoulder (mouse aims, wheel or U picks the orb, release or left click throws,
    right click or Esc cancels); the shared arc (protocol `throwArc.ts`) can miss; everyone near sees the orb fly, the
    roamer pulled in, the wobbles and the burst (`orbFlight`, client `throwDirector.ts`, render `worldfx/thrownOrb.ts`,
    rig `setShoulder` / `setWatch`); the thrower gets a caught card. X: the lead dashes at a roamer and one core turn
    resolves both blows (server `leadStrike.ts`), the roamer's hp share on `SpawnState.hp` (never below 1, heals 1/60 a
    second, carried into a battle or a throw). Free flight: ride one of the 11 `FLYABLE_SPECIES` (V), Space takes off and
    climbs, Z sinks, Shift boosts; protocol `stepFlight`, server `validateFlight` (caps, 90 m ceiling, 26 m edge band,
    landing near the ground), `PlayerState.flying` / `alt`. Core exports `catchOdds` (the reticle's %), allowed by the
    repairs test next to `CATCH_B`.
  - Fliers loop a `fly` clip in the air (their wing beat, `tools/creature-models/rigs/lib/fly.mjs`, added to each flier's
    rig with `withFly`). Pyrothal is wingless: rideable, not a flier. Hyoryu is the one legendary flier (the user's pick,
    `FLYABLE_LEGENDARIES`; validate keeps every other flier non-legendary).
  - Not built: other trainers see an updraft flier jump to the landing (no flight on the wire).
  - Live checks: roamers charge often (a Briarbear herd by the gate keeps a trainer busy); `__ewaWorld.walkTo` before
    `debug().zoneLoaded` predicts with no collider and the server kicks the client for movement (wait for the zone after
    every page load).
  - Debug: `pnpm --filter @ewa/content zone-map <dir> ewa_utopia`; sandbox `?zone=ewa_utopia&x=..&z=..`; seed a
    trainer with 4+ badges and set `players.zone_id = 'ewa_utopia'` while they are offline.
  - The progression walk was re-run after deepcut_route gained its north spur: 6/6 files green in 2333 s (act1 497 s,
    act2 741 s, act3a 256 s, act3b 450 s, act3c 198 s, halls 191 s); no fixture moved.
  - The big landmarks block the walk on the client only (`LANDMARK_FOOTPRINT`, like the foosball table); the Dex lists
    Utopia as a habitat (its eight-badge levels).
- **The people, sculpted** (2026-12-23, SPEC §10.7.7, §40.2.3, §3.12): the KayKit characters are gone. Every player body, NPC,
  trainer and rival is a sculpted model of our own from `tools/creature-models/sculpt/trainers/`: 21 people, 5 palette
  bodies and 49 coloured versions, 75 GLBs in `packages/client/public/people/` (15.6 of a new 24 MiB line), each with its own
  skeleton, nine clips and three levels of detail. Make or change one: `tools/creature-models/README.md` "The people
  (`--trainers`)" and SCULPTING.md "People"; `node src/build.mjs --trainers <id>`, then `node src/people.mjs <id>`. Which
  look wears whom is `cast.mjs` there; which version a named person wears is content `personLook` (`data/people.ts`, the
  story's faces fixed in `FACES`). Look ids keep their old names because saves hold them. New player bodies: Emberwright,
  Tidewarden, Stormrunner, Starcounter. Render draws them all with one material and one program (every skeleton evened out
  to 48 bones; before that a newcomer took 4 to 7 s to appear), and the bicycle is drawn 1.28 times as big for their longer
  legs. `tools/model-pipeline` builds only the four legendaries now. Sandbox: `?demo=people`.
- **Team Ewamon HQ** (2026-10-30, an easter egg for the original 2022 team): Mirevale's house 5 is the office of Red1,
  Internet Friend, King Smali and Mr Ching (content `data/devTeam.ts`, a redress like the shrines: no pocket moves).
  The four sit at one desk as rigged OpenSCAD models (`tools/creature-models --npc` `ewa_*`, seated rig
  `rigs/npc/_seated.mjs`, monitors showing the original 2022 pixel art), chat in looping bubbles, talk with an LLM
  persona each, their Ewamon stand beside them, and a whiteboard reads the pinned Discord list and the 8/10. Talking to
  all four completes the achievement `ach_original_party` (31 achievements). Outside, a student-house set piece on the
  door (`ewa_hq_front`): the team's Yaschamp logo on a blade sign, bikes, a pallet bench, pizza boxes, string lights.
  Since the team's own retelling: sharper personas and lines (Yasin's short fuse, Mohaned the scapegoat, Yasser the
  "neutral" one, Red1 the clown and his if statements), 24 banter lines, and on about 1 visit in 7 Mohaned is out
  delivering kapsalons (his chair empty, not talkable, the others' banter about him). The twelve 2022 originals carry an
  "OG 2022" mark in the Ewadex.
- **astaroth #180** (2026-10-26, inspired by Asta and the devils of Black Clover): a Dark/Ghost legendary, the tenth
  static (L60 after the title), animated front and back from the user's two videos (keyed loops, 32 and 18 pages).
  It waits in the **Sunken Crypt**, a hidden building of its own at the back of Vesperveil's graveyard (content
  `data/hideouts.ts`: a layer outside the zone plan, so nothing reshuffles; `LegendaryStatic.interior` puts the static
  in the crypt's hall). Inside: the warden Morwen, an anti-magic seal that opens on the Champion, the throne chamber
  in the new `abyss` theme with a five-leaf clover sigil under the arena. The gravetender points at it after the
  Champion. Signature move Demon Lord's Descent (Dark 120, flinch) with its cinematic, portrait and premix. The anim
  ceiling went to 25 MiB (the user's call). Progression act3b wins it.
- **The Dex upgrade** (2026-10-26): tabbed entries (Overview, Research, Moves, Matchups, Habitat, Evolution, Forms) with a
  form / variant / shiny / alpha viewer and split evolutions as branches with their conditions; sorting, a list view,
  more filters and arrow keys; a habitat atlas, compare, rewards; Listen (type cry + the entry read aloud); deep links
  from battle results, the professor, creature details and hatches. Research per species (content `data/research.ts`,
  server `game/research.ts`, migration 0025) gates moves at level 2 and matchups / compare at 3, gives a catch bonus
  from 3 and 1/256 shiny odds at 5; completion rewards (content `data/dexRewards.ts`) pay money, items, earned titles
  and stamp looks. SPEC §20.9.5, §30.9.4.
- **cryptorb #139 → ultraze #140 / vysion #141** (2026-10-24, inspired by Ultron and Vision, Marvel): an Electric/Ghost
  orb of unknown code (ash_route night rare L9–11) that splits by honor at 34 like dustcub: vysion (Steel/Psychic,
  High Honor) or ultraze (Steel/Dark, Low Honor). Existing moves and abilities only; still sprites.
- **Honor ledger**: `CreatureInstance.honor` (−10..10) moves in battle (Dark-type hit −1, wild KO −1, catch +1, won duel
  +2; never in the tower); dustcub evolves into lawlander (high) or badlander (low). Honor meter in the creature detail.
- **Signature moves**: one for every legendary and mythical plus hollowmane's Hollow Crescent and castlemaw's Vendetta
  Volley (12), each with an SVG/CSS cut-in cinematic synced to the battle timeline's clock and its own layered sound.
  A signature move belongs to its owner only and is pinned as the newest learnable move, so a met legendary knows it.
- **Move motion styles**: all 166 damaging moves get one of 14 3D particle motions in their type's colours.
- **Majin / Tenjin** (`.design/majin-tenjin.md`): a form change once per battle per trainer, with the Majin Band (below
  half hp; beat 19 `sables_turn`) or the Tenjin Band (at or above half; beat 21 `the_requisition`). 7 Majin species
  (incl. hollowmane and castlemaw, whose Rage Forms became Majin, and zenryu's Super Saiyan form) and 6 Tenjin, and
  since 2026-12-10 Noxmyth Majin, Lumyth Tenjin and Kelvyre with both (its hp decides which). Wild
  Majin transform alone. Trainers use it: Hollis (debut, beat 22), Wardens Veil / Aurelia, Comptroller Varn, Champion Zeon.
  Not in the Battle Tower or raids.
- **Broadcast UI** (direction C, chosen from three mockups; see the auto-memory "Broadcast UI direction": no green,
  type icons not letter codes, real sprites not initials).
- **M3**: the independent review landed (2026-10-06, `c16d772`, section R of the audit); the four towns below the bar
  and the green tufts are answered "Fixed (to judge)" (2026-10-11).
- **Arena PvP** (2026-10-12, like the old game's battle page): `/play/pvp` (More → PvP, key K; "Open PvP" on Rankings).
  Queue Standard / Level 50 / Ranked / Weekly Cup from anywhere (a top-bar chip while queued), invite an online friend,
  or start AI Training. A match moves the player out of the zone into a fresh `arena` room (server `ArenaRoom` /
  `arenaQueue` / `arenaLobby`, REST `/arena/*`) rendered in render's stadium (`createArenaBackdrop`, sandbox
  `?demo=arena`); Back to world returns them where they stood. Teams are healed synthetic copies (`atLevel`), so nothing
  about a creature is written; only Ranked moves the rating. Weekly Cup rules rotate Monday 00:00 UTC (content
  `weeklyCup` / `cupRefusal`). A reload mid battle: `/zone/enter` 409 `inArena` → `/arena/rejoin`.
- **Old-game encounters** (2026-10-20, the user's call): no wild creature stands in the overworld any more; walking in
  tall grass (the zone plan's patches) or surfing rolls a random encounter, and an unbeaten trainer who sees the player
  (6 m, clear line) holds them: "!" over the trainer, it walks up, its lines, then the fight. Server env
  `WILD_ENCOUNTERS=grass|overworld` and `TRAINER_SIGHT=on|off` (defaults `grass` / `on`; `testEnv` keeps `overworld` /
  `off`). SPEC §30.3; `packages/server/src/rooms/encounters.ts`, client `scene/trainerApproach.ts`.
- **Tuning / dev**: denser wild spawns; `grant:creature` / `grant:item`; the tower test's Wonder Guard flake fixed.
- **Zone sculpts** (2026-10-20): every zone has its own hand-authored landform (content `sculpt.ts` + `data/sculpts.ts`,
  SPEC §3.11 "Zone sculpts", §10.5.5): cliffs, plateaus, terraces, ravines, rivers with bridges, lakes and coasts, crater
  rims, ramparts, walls and towers, rock spires, winding roads with ramps, authored tall grass (where the wild
  encounters are) and a travellers' camp on every route. Edit a shape, then `pnpm --filter @ewa/content zone-map <dir>
  <zone>` (top-down debug map: unreachable ground shows magenta) and `pnpm --filter @ewa/content validate` (rule 12
  proves reachability). The sandbox's `&far=<m>` gives a survey camera. A handover keeps the lateral coordinate, so
  where a neighbour's entry line is cut off the edge is closed with `shoulder` (SPEC §3.11 "Handover landings");
  `npx vitest run packages/server/test/handover-landing.test.ts` checks every link both ways in seconds.
- **Creatures standing in the world** (2026-12-11): every trainer stands with its lead (`team[0]`), every league leader
  with its ace, and towns and routes have hand-placed ambient creatures (content `data/ambientCreatures.ts`, a layer
  beside `ZoneDef`: add one there, then `npx vitest run packages/content/test/ambientCreatures.test.ts`; the finder that
  placed them used `zonePlan` points, roads, grass and water). Dressing only, the server never sees them. "Ewamons
  overworld" defaults to 3D. Past 52 m their rigs sleep (render `setRigAwake`). SPEC §20.4.10; client
  `scene/{PartnerViews,AmbientCreatureViews,standingCreature}.ts`.

## LLM features (branch `uniforcemusic/llm`, 2026-10-24)

A local model (`gemma4-e2b` under llama.cpp, docker service `llm`, reached at `/npc/llm/v1`) drives ten features, one
commit each after `2ac5de4`. The rules they share: the model only words things or picks from a fixed menu; every
effect on the save goes through a capped, audited server route; facts come from content and the save, and model output
is checked against them (`talk/professor.ts` checker); every feature has a template fallback when the model is down or
slow; LLM calls stay in the client (`packages/client/src/talk/llm.ts`: `chatOnce`, `streamChat`, `noDashes`), so server
tests never need a model. Each module's header comment records what was measured on the real model. Details per package
in the `IMPLEMENTATION-NOTES.md` sections dated 2026-10-24 (not in the SPEC: the NPC talk stack lives in the notes).

| # | Feature | Where | Gate / storage |
|---|---|---|---|
| 1 | NPCs remember you; town reputation and gossip | `talk/npcMemory.ts`, server `game/npcMemory.ts` | `NPC_TOOLS`; migration 0021 |
| 2 | Villager favours (server-generated, capped rewards) | `talk/npcQuest.ts`, server `game/npcQuests.ts` | `NPC_TOOLS`; 0022 |
| 3 | Battle commentator + trainer banter | `battle/commentator.ts`, `talk/commentary.ts` | settings toggles |
| 4 | Haggling with shopkeepers | `talk/haggle.ts`, server `game/haggle.ts` | `NPC_TOOLS`; deals in memory |
| 5 | Prof. Wynn (L) + "Why did I lose?" | `talk/professorFacts.ts`, `talk/professor.ts` | client only |
| 6 | Talk to your own Ewamon (Y), follower chatter | `talk/buddy*.ts`, `world/BuddyTalk.tsx` | client only |
| 7 | A recurring rival on the routes | server `game/rival.ts`, `talk/rival.ts` | `RIVAL=on|off|always` (off in testEnv); 0023 |
| 8 | Town crier + rumour board | server `game/rumours.ts`, `talk/rumours.ts` | cached per UTC day |
| 9 | Adventure journal | server `game/journal.ts`, `talk/journal.ts` | 0024 |
| 10 | Voices (local speech synthesis) + push-to-talk (backquote) | `packages/client/src/voice/` | both off by default; push-to-talk sends audio to Google, the setting says so |

- **Migrations:** main's `0020_camps` arrived with the merge `61f3049` after 0021 existed. A database that applied
  0021+ before the merge skips 0020 (drizzle only applies migrations newer than the last one): `.data-alt2` is such a
  database (no `camp_raids`); recreate it. The docker stack bakes `packages/persist/drizzle` into its image: rebuild it
  (`docker compose up -d --build`) so its server applies 0020 to 0024.
- **Known model weak spots:** villagers' faint lines sometimes read as if the player's creature fell (~5 in 24); the
  buddy's temperament barely shows in model wording (templates carry it); the frustrated rival copies its example;
  journal pages on quiet days read like the template. The commentator uses templates only for super-effective, KO and
  status moments, because the model stated wrong type facts there.

## The finish plan

**A** interiors + themed gym halls + correct arenas → **B** story-complete → **C** missing UI → **D** systems →
**E** art, CC0 audio, release. A–D are DONE. E: E1–E7 DONE (E4 needs a human listen; the M3 audit is not yet answered).

## Open items, in order

1. **Progression walker on the new defaults**: `pnpm test:progression` was re-run and re-recorded on 2026-10-20 on the
   sculpted terrain (every leg passes, 0 desyncs; the first try stranded the walker on a caldera rim and a pinnacle top
   after a handover, fixed in the sculpts, see PROGRESS.md session 3). It covers the Majin / Tenjin band grants, the
   trainer bands and the arena changes, but still runs with `testEnv`'s visible spawns and no trainer sight; to cover
   the new defaults it would train by walking grass patches and answer `trainerSpotted` while walking.
2. **Audio — a human listen**: nothing was auditioned by ear. In order: the grove, marrow and champion loop seams
   (non-repeating pieces joined with a 1.5–2 s fade; grove plays first), battle / victory seams, the short sky / elite /
   gym loops, derived threat / biome / night layers, creature cries, stinger starts, tiled ambience beds, arcade-ish
   synthetic Kenney sfx next to the orchestral music, the 12 `sig_*` premixes (played at +6 dB) and the 2 bond sounds.
   Raw downloads live in `assets-src/audio/cc0/` (gitignored).
3. **M3 audit** (answered 2026-12-10; `.design/audits/M3-render-audit.md` "Answers" and "Independent re-judge of the
   towns"). Fixed and re-shot (all 21 zones in `.screenshots/audit/M3/<zone>/`, `index.json` current; the_rift and
   umbral_observatory also `@intact`): the avatar no longer covers the near battler (camera-side cover, overlap 0 in
   all 21 battle rows), explicit rig indices (Spec), the forgewall ring pad, eclipse vs celestial, galvan's grass,
   grass blades per biome (no X tufts), housed set-piece lights, the weighted DOF (no speckle), gym-dusk at door + 4 m
   and a level fallback, nameplates off the top HUD, the sky ring in cobble. Every M2 (41) and M3 / R id has an answer.
   **The user's call**: the "as good as Mirevale" sign-off. Since 2026-12-24 saltmourn, skyrend, stormrook and marrowdig have a
   face of their own (render IMPLEMENTATION-NOTES "Four towns with a face"; to judge again). Before that the independent re-judge
   said no town was at the bar yet (saltmourn, skyrend, stormrook, marrowdig below; cinderhold, vesperveil, forgewall, solenne close). Look at each
   town's `spawn-noon-*-full.png` and `gym-dusk-0_-22-full.png` beside `mirevale/spawn-noon-0_6-full.png` and
   `mirevale/gym-dusk-0_-22-full.png`; the re-judge section lists the exact frames per town. Still open: the arrival
   framing (set-pieces cut at the top-left, no NPC in focus), dusk exposure (M3-all-10 / R-all-5: marrowdig, skyrend),
   textures over the cap at 2560 (M3-all-7, 886 MB) and programs over 128 (peak 165, mire_route sprite-edge), the far
   battler not drawn in five battle rows (N-1) and the_rift's battle row framing the horizon (N-2), ~20 M2 art
   findings accepted as deferred (so the M2 art gate is not met), the raised-deck mask residual (R-all-6). The budget
   line (`--budget-ms 1` on the reference machine) cannot be measured on the dev iGPU and is not claimed.
4. **Handover**: preloaded 42–46 ms, cold 0.69–0.74 s, prepare worst frame 67 ms (all within SPEC on the dev iGPU).
   Closed 2026-12-10 (render IMPLEMENTATION-NOTES "First frame and bike handover"): the prepare starts by speed, within
   48 m of the edge line or 9 s from it at the closing speed (bike: 94.5 m instead of 48 m, i.e. 9 s instead of 4.6 s
   for a 3–4 s prepare; `src/scene/handoverPrepare.ts`); its textures load while it builds and compiles; the two three
   internals `ScatterMesh` relies on are guarded by `packages/render/test/three-internals.test.ts` (pinned to r186,
   builds real WGSL). `handover-hitch.spec.ts` has two bike approaches (48 m and speed-scaled). Measured 2026-12-10
   only under 100 % CPU from other work (every frame over 33 ms, so no timing verdict): preloaded 180 ms, cold 5.7 s,
   bike 48 m crossing 2.9 s, bike speed-scaled 3.4 s with the prepare unfinished after 9 s (its sliced build runs one
   8 ms slice a frame and got 5 fps). Re-measure on an idle machine; if a bike still beats it there, let the slice
   budget grow when the ETA is short.
5. **First frame**: ~25 s on the dev iGPU (SPEC 2.5 s on the reference GPU). Cut 2026-12-10 (render
   IMPLEMENTATION-NOTES "First frame and bike handover"): step 8 compiles only the subsystem warm objects
   (`deferWarmUp`, boot compile 8.5–13.4 s / 95 units → 2.8–3.3 s / 10 units), the library warm quads compile in the
   background after the first view; the boot zone's prepare builds while its textures download. Mirevale cold,
   `first-frame.spec.ts` under the same heavy load: 19.0–35.4 s (four runs) → 23.9 s; the critical path is now the
   zone's ~15 near pipelines (2–4 s each on the iGPU, four at a time). Left: rocks and scatter that compile the same
   material twice for two attribute sets (`ewaDetail` on rock_b, not rock_a; terrain vs scatter layout), a re-measure
   on an idle machine.
6. Smaller: the DOF speckle in 4 m close-ups (custom DOF node). Majin / Tenjin "later" closed 2026-12-10
   (`.design/majin-tenjin.md` "The mythical pair and the one with both"): Lumyth Tenjin, Noxmyth Majin and Kelvyre with
   both forms (its hp picks which, once a battle), sprites from Gemini snapped to pixel art, still (not animated),
   3D models and rigs, and the achievement "Held and Unsaid". Server side closed 2026-12-10 (server
   IMPLEMENTATION-NOTES): two trainers fight as a doubles pair (content `TRAINER_PAIRS`: the Mire Route foosball
   forwards; the client still draws only the trainer who spoke or spotted you), a hall warp or switch is pressed from
   its own side only (`clearReach`), used and expired email tokens are purged hourly (`jobs/tokenPurge.ts`), a tower
   run is stored (`tower_runs`) and survives a restart or a reconnect.
7. Arena PvP left open (the battle camera frames the stadium bowl since 2026-12-10, render notes "Arena battle
   framing"): never run as two full server processes with the Redis matchmaker driver; the client shows no Weekly Cup
   milestone count. Closed 2026-12-10 (server IMPLEMENTATION-NOTES "Arena across processes"): presence, the queue and
   the pushes are tested across two processes on Redis (`docker compose up -d redis`, `EWA_TEST_REDIS_URL`, a CI
   service); "busy" sees a tower run held between fights and a crossing in flight; Weekly Cup wins earn the old game's
   milestones (3 / 7 / 12 wins a week: 2 crest orbs, 2 prism orbs, a rare candy, granted at the win). Spectating
   (`/arena/live`, Watch) and ranked seasons (`/seasons`) exist since 2026-10-20.
8. Deployment: a Strato VPS (4 cores, 8 GB, Ubuntu 26.04) with PostgreSQL, set up by hand (no Plesk); PGlite is
   gone from the repo. `LLM_THREADS` defaults to 2 so llama.cpp leaves cores for the 20 Hz tick.
