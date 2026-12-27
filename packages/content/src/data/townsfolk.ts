/**
 * Townsfolk (2026-12-24): the people who live in the towns and walk the routes, and have no part in the story. They stroll,
 * sit, sweep, chat and go in at dusk (client `scene/folk/`); the server never hears of them: no quest, no flag, no battle, no nameplate.
 * A word with one gives a single line of their own.
 *
 * A separate layer, like `ambientCreatures.ts`: nothing here is read by the plan, the sculpt or the heightfield, and a row has no position
 * (the client finds the roads, doors and benches in the zone plan). The order is the order of worth: a weak machine shows the
 * first few who are out at that hour.
 *
 * Rules (`townsfolkProblems`, content tests): a look that nobody of the story wears in that zone, in a coloured version
 * (the plain look belongs to the story and the players); lines of at most 140 characters in the townsfolk's register (story
 * bible §9.3: contractions, concrete nouns, their trade, no cosmology, nothing the world would not bear out).
 */
import { interiorTrainers } from '../interiorIndex';
import { LOOK_VERSIONS, personLook } from './people';
import { HOMEWARD_FLAGS } from './homeward';
import { TALE_FLAGS as T } from './tales';
import { ROUND_FLAGS } from './windRound';
import { ZONES } from './zones';

/** The bells of Skyrend hang free (data/windRound.ts `ROUND_FLAGS.bells`). */
const BELLS = ROUND_FLAGS.bells;

/** What somebody does besides walking about: sit on the benches, sweep before the doors, stand and look at things, run errands from door to door. */
export type FolkHabit = 'sit' | 'sweep' | 'look' | 'errand';

export interface Since {
  readonly flag: string;
  readonly lines: readonly string[];
}

export interface Townsperson {
  readonly id: string;
  readonly zoneId: string;
  /** who the dialogue box says is talking: a trade, never a name (names belong to the story) */
  readonly speaker: string;
  /** a render look id with its version (`cowboy_male:v2`) */
  readonly look: string;
  /** strolling pace (m/s); under 1.1 or they would jog */
  readonly pace: number;
  /** out of doors from … to (hours of the day; a range may pass midnight) */
  readonly hours: readonly [number, number];
  readonly habits: readonly FolkHabit[];
  /** the small Ewamon at their heel */
  readonly pet?: string;
  readonly lines: readonly string[];
  /** said after dark instead */
  readonly late?: readonly string[];
  /**
   * Said instead, day and night, to somebody who holds `flag`: what the town makes of what they did. The first that fits. `quest:<id>` is a quest whose
   * reward was taken (the client knows it from the save's own list).
   */
  readonly since?: Since | readonly Since[];
}

const DAY: readonly [number, number] = [6.8, 20];
const NIGHT: readonly [number, number] = [18.2, 6.6];

/** What this person says of what somebody with these flags did, or null. */
export function sinceLines(who: Pick<Townsperson, 'since'>, flags: ReadonlySet<string>): readonly string[] | null {
  const l = who.since === undefined ? [] : Array.isArray(who.since) ? (who.since as readonly Since[]) : [who.since as Since];
  return l.find((x) => flags.has(x.flag))?.lines ?? null;
}

const p = (zoneId: string, key: string, speaker: string, look: string, habits: readonly FolkHabit[], lines: readonly string[], extra: Partial<Townsperson> = {}): Townsperson =>
  ({ id: `folk:${zoneId}.${key}`, zoneId, speaker, look, pace: 0.92, hours: DAY, habits, lines, ...extra });

export const TOWNSFOLK: readonly Townsperson[] = [
  // Mirevale: gardens, hedges, bread
  p('mirevale', 'baker', 'the baker', 'casual_female:v1', ['errand', 'sit'], ['My bread comes out of the oven at seven every morning. You can smell it all the way to the square.', 'Smellduck follows me everywhere. I think he just wants the crusts.'], { pet: 'smellduck', hours: [5.6, 19] }),
  p('mirevale', 'hedger', 'a hedge-trimmer', 'cowboy_male:v2', ['look', 'sit'], ['I trim the hedges here in town. Out on Mire Route they grow wild, and the wild Ewamon love that.', 'Do you want to catch an Ewamon? Weaken it in battle first, and then throw your orb. That works much better.']),
  p('mirevale', 'errand_boy', 'a child with a list', 'casual3_male:v2', ['errand', 'look'], ["I have to buy eggs, twine and lamp oil. Eggs, twine and lamp oil! Please don't talk to me, or I'll forget it.", "I've already walked around the well four times. I always forget one thing on Mum's list."], { pace: 1.02, hours: [7.6, 18.4] }),
  p('mirevale', 'sweeper', 'a woman with a broom', 'cowboy_female:v1', ['sweep', 'sit'], ["With so many trees, I can sweep leaves all day long. I don't mind. I like being outside.", 'In the morning I sweep all the leaves to one side. By evening the wind has blown them back again!'], { hours: [6.4, 19.4] }),
  p('mirevale', 'old_couple_a', 'a retired carter', 'viking_male:v2', ['sit', 'sit', 'look'], ["I drove a cart along Mire Route for forty years. Now I'm retired, and I sit here and watch other people work.", "Are you going to Cinderhold? Follow Mire Route east. It's a nice walk, and you'll meet lots of Ewamon on the way."], { pace: 0.7, hours: [8.5, 21] }),
  p('mirevale', 'lamplighter', 'the lamplighter', 'old_classy_male:v3', ['look', 'errand'], ['I look after the street lamps, so I work all night and sleep all day. Good night! Or good morning, for you.'], { pace: 0.75, hours: NIGHT, late: ['I light the lamp by the well first, and then all the others. They have to burn until the sun comes up.', 'Moths fly around my lamps all night. I like them. They keep me company while everybody else is asleep.'] }),
  p('mirevale', 'seamstress', 'a seamstress', 'casual2_female:v2', ['errand', 'sit'], ["I repair everybody's clothes. If you're going into the tall grass, roll up your trousers, or you'll be back here soon!", "One boy in this town tears his sleeves every single week. I've already repaired the same shirt ten times.", "Nan Hob at the Daycare looked after my girl's Mossling, and it gained two levels in an hour! You pay her for each level."]),
  p('mirevale', 'beekeeper', 'a beekeeper', 'kimono_male:v2', ['look', 'sit'], ["Please walk slowly near the flower beds. If you leave my bees alone, they'll leave you alone too.", 'I make honey. This year it tastes of clover, because my bees found a whole field of it.'], { pace: 0.8 }),
  p('mirevale', 'stargazer', 'a boy up past bedtime', 'casual_male:v3', ['look', 'sit'], ["I'm waiting until it gets dark, because I want to see the stars. I'm not tired at all!"], { hours: [16, 23], late: ["Mum thinks I'm in bed, but I climbed out of the window. The stars are so bright tonight!", "Some Ewamon only come out at night. There's a Dreambud on Mire Route after dark. I really want to see one!"] }),

  // Cinderhold: the forge town, soot and good boots
  p('cinderhold', 'coalwoman', 'a coal-carrier', 'cowboy_female:v1', ['errand', 'sit'], ['I bring coal to every house in town. Two sacks for each door, and three for the smith, because his fire never goes out.', "This little Coalette isn't even mine. He loves coal, so he follows my cart all day. I've grown very fond of him."], { pet: 'coalette', hours: [6, 19], since: { flag: 'ring:cart', lines: ["Thank you for the ring you made for his harness! It jingles when he walks, and he's so proud of it.", 'Now he stops at the lava jetty every day to look at the anvil. I think he knows his ring was made there.'] } }),
  p('cinderhold', 'sweeper', 'an ash-sweeper', 'casual2_male:v1', ['sweep', 'sit'], ['Ash falls on this town every day, and I sweep it up. Always sweep with the wind, or it blows right into your face!', 'Ash is very good for roses. I have bags and bags of it, but nobody up here has a garden.'], { hours: [6.2, 20.4], since: { flag: 'quest:q03_ember_yard', lines: ["Brann Sorrel wrote your name on the yard door in chalk. I'm not allowed to sweep it off. He's really proud of you!"] } }),
  p('cinderhold', 'cobbler', 'a cobbler', 'casual_male:v2', ['look', 'errand'], ['I make shoes. The ground is hot here, so you need thick soles. I can always spot the visitors, because they hop!', "Your boots have come a long way. Put some oil on them now and then, and they'll last for years."], { since: { flag: 'ring:boots', lines: ['I wear the ring you made me on a string around my neck. I know I said it was too much, but I love it!', "I've put metal studs on a pair of shoes, just like the ones on your ring. People love the sound they make."] } }),
  p('cinderhold', 'baker', 'a flatbread-seller', 'old_classy_female:v2', ['errand', 'sit'], ["I bake flatbread on the hot stones in the ground. They're so warm that I don't need an oven!", "Eat it while it's hot. When it gets cold, it's as hard as a roof tile."], { pace: 0.78, since: { flag: 'ring:bread', lines: ['I turn my bread with the ring you made for me. Look, it leaves a pattern on it! People love that.', 'Thank you again for my ring! I used to turn the bread with my fingers, and I burned them every day.'] } }),
  p('cinderhold', 'apprentice', 'a forge apprentice', 'casual3_male:v3', ['errand', 'look'], ["The smith told me to buy left-handed tongs. I've been to three shops, and they all laughed at me. Do those even exist?", 'I burned off both my eyebrows at the forge. But look, one of them has grown back already!'], { pace: 1.02 }),
  p('cinderhold', 'watchman', 'the fire-watch', 'soldier_male:v2', ['look', 'errand'], ["My shift is nearly over, and nothing caught fire. That's a good night for a fire-watch!"], { pace: 0.8, hours: NIGHT, late: ["I'm the fire-watch. If you see a fire that isn't in a forge, come and get me straight away!", 'I walk along the rails and around the square, all night long. In a town full of forges, somebody has to watch out.'], since: { flag: 'ring:watch', lines: ["My lamp hangs from the ring you made. It used to swing in the wind, and now it doesn't move at all. Thank you!", 'There was a lot of wind this week, and my lamp stayed on its ring the whole time. You did a great job.'] } }),
  p('cinderhold', 'stoker', 'an off-shift stoker', 'viking_male:v2', ['sit', 'sit', 'look'], ["I've just worked ten hours at the furnace. Now I'm trying to cool down, and that isn't easy in Cinderhold!", "Are you going to Karn's gym? He uses Fire types. Take a Water type with you, that helps a lot."], { pace: 0.72, hours: [10, 22] }),
  p('cinderhold', 'washerwoman', 'a laundress', 'casual_female:v3', ['errand', 'sweep'], ["I wash sheets for the whole town. With all this ash in the air, it's really hard to keep them white!", "Some of these sheets were white this morning. Now they're grey again, and I can start all over."]),

  // Saltmourn: nets, tar and gulls
  p('saltmourn', 'netmender', 'a net-mender', 'casual2_female:v2', ['sit', 'errand'], ['I repair fishing nets. Last night a Gnashfin bit right through this one! They come into the harbour after dark.', "My Mudbub follows me because I smell of fish. I don't mind. I like having him around."], { pet: 'mudbub' }),
  p('saltmourn', 'dockhand', 'a dock-hand', 'viking_male:v1', ['look', 'errand'], ['I unload the boats when the tide is in. When the tide is out, I get to sit down for a while.', 'Watch out for the gulls! One of them took a sandwich right out of my hand this morning.'], { hours: [6, 19.5] }),
  p('saltmourn', 'sweeper', 'a fishwife with a broom', 'old_classy_female:v3', ['sweep', 'sit'], ['I sell fish, so I find scales everywhere. On the floor, in my bed, and even in my tea!', 'The wind blows sand into my house every day, and every day I sweep it out again.'], { pace: 0.76 }),
  p('saltmourn', 'cabin_boy', 'a cabin boy', 'casual3_male:v3', ['look', 'errand'], ['I can tie eleven different knots! I can only untie four of them, though.', "The captain told me to paint the boat blue. So far I've mostly painted myself."], { pace: 1.02, hours: [7.4, 19] }),
  p('saltmourn', 'old_sailor', 'an old sailor', 'viking_male:v3', ['sit', 'sit', 'look'], ["My knee always hurts before it rains. It also hurts when it doesn't rain, so it isn't much help.", 'I was a sailor for fifty years, and I only got lost once. We found a lovely little island that day!'], { pace: 0.62, hours: [8, 22] }),
  p('saltmourn', 'harbour_watch', 'the harbour watch', 'soldier_male:v1', ['look', 'errand'], ["I've watched the harbour all night. All the boats are still here, so now I can go to bed."], { pace: 0.8, hours: NIGHT, late: ['I count the boats every night, to make sure none of them has drifted away. So far, so good!', 'An Ewamon called Wraithtide lives in this harbour. It only comes out after dark, and you need a fishing rod to catch it.'] }),
  p('saltmourn', 'smoker', 'a fish-smoker', 'casual_male:v1', ['errand', 'sit'], ['I smoke fish over a wood fire. It takes two whole days, but then it tastes wonderful.', "I smell of mackerel all day long. My wife says she can't smell it any more. I think she's just being kind."], { since: { flag: T.overTaught, lines: ['Lin closes her bakery early now. She walks to Tide Route with a bun, for the Murmink that says good evening.'] } }),
  p('saltmourn', 'letter_writer', 'a woman with a letter', 'casual_female:v3', ['look', 'sit'], ['My husband is a sailor. He sends me a letter from every port, and I keep all of them in a box.', "His ship should be back this week. I come and look every day, just in case it's early."], { hours: [9, 21] }),

  // Stormrook: line workers, kettles, rubber soles
  p('stormrook', 'apprentice', 'an apprentice linesman', 'casual2_male:v2', ['look', 'errand'], ["I'm learning to repair power lines. The first rule is: never touch a wire until you're sure that it's switched off.", "My Luxtrik isn't scared of thunder at all. But when the kettle whistles, she hides under the table!"], { pet: 'luxtrik', since: { flag: 'line:lit', lines: ['You strung the whole night line by yourself? I had made a plan for it in four colours, and you just went and did it!', 'Dov asked me to clean the big drum on the tower, so that other people can try to string the night line too.'] } }),
  p('stormrook', 'teaseller', 'a tea-seller', 'old_classy_female:v1', ['errand', 'sit'], ['Would you like some tea? It storms here so often that everybody needs something warm.', "Zia's gym is full of Electric types. Take a Mudbub with you! It's part Ground, so electricity can't hurt it."], { pace: 0.8, since: { flag: T.minuteLeft, lines: ["When there's thunder, I sell soup instead of tea. We eat it at Mrs Harrow's door until her husband has climbed down safely."] } }),
  p('stormrook', 'sweeper', 'a gutter-man', 'viking_male:v2', ['sweep', 'look'], ['I clean the gutters. The storms blow leaves and roof tiles into them, so I always have work.', "Watch out for the puddle by the drain! It's much deeper than it looks."], { hours: [6.4, 19.6] }),
  p('stormrook', 'kite_girl', 'a child without a kite', 'casual_female:v2', ['look', 'errand'], ["I really want a kite, but I'm not allowed to have one. Mum says it's too dangerous with all these power lines.", 'When I see lightning, I count until I hear the thunder. If I get to nine, the storm is still far away.'], { pace: 1.0, hours: [8, 18.6], since: { flag: T.minuteLeft, lines: ["When there's a storm, we all count out loud until Mrs Harrow's husband is down from his pole. I count the loudest!"] } }),
  p('stormrook', 'nightline', 'the night linesman', 'blue_soldier_male:v2', ['look', 'errand'], ["I repair the power lines at night, and my shift is nearly over. I can't wait to get into bed."], { pace: 0.9, hours: NIGHT, late: ['When a wire buzzes, something is wrong with it. Then I climb the pole and repair it, even in the middle of the night.', "From the top of a pole I can see the whole town. It's beautiful, but it's also a bit scary in the wind!"], since: { flag: T.minuteLeft, lines: ["I climbed down in the last storm, and half the street was waiting for me with soup! My wife isn't alone any more."] } }),
  p('stormrook', 'roofer', 'a roofer', 'cowboy_male:v2', ['errand', 'sit'], ['I repair roofs. Here I use six nails for every tile, because the storms are so strong.', "On windy days I can't work at all. I just sit on the roof and hold on!"], { since: { flag: 'line:lit', lines: ["The lamps in our street are on again at night, thanks to you! Now I can see what I'm doing after eight o'clock."] } }),
  p('stormrook', 'umbrella', 'an umbrella-mender', 'casual2_female:v2', ['sit', 'errand'], ['I repair umbrellas. Buy one with a wooden handle, not a metal one. We get a lot of lightning here!', "Did the wind break your umbrella too? I've repaired five of them today.", "My sister in Mirevale leaves her Ewamon at Nan Hob's Daycare while she works. It gains levels there without a single battle!"], { hours: [9, 21.4] }),

  // Marrowdig: stone dust and long lunches
  p('marrowdig', 'cartwoman', 'a cart-woman', 'cowboy_female:v1', ['errand', 'sit'], ['I take the full carts from the mine down to the road, and I bring the empty ones back up. I do that all day long.', 'My Dustcub loves to sleep on the warm stones. I always feel bad when I have to wake her up.'], { pet: 'dustcub' }),
  p('marrowdig', 'ropewoman', 'a rope-tester', 'casual2_female:v2', ['look', 'errand'], ['I test the ropes for the mine. I hang on every rope myself before a miner is allowed to use it.', "A rope that creaks is fine. But if you see loose threads, don't use it! That has saved a few lives here."], { hours: [6.8, 19.8] }),
  p('marrowdig', 'sweeper', 'a man sweeping dust', 'casual_male:v2', ['sweep', 'sit'], ['So much dust comes out of the mine that I have to sweep this street every day.', "I swept this step at six o'clock, and again at seven. And look, it's dusty again already!"], { hours: [6, 20] }),
  p('marrowdig', 'boy_helmet', 'a child in a big helmet', 'casual3_male:v1', ['look', 'errand'], ["This helmet was my uncle's. It's too big for me, but I want to be a miner, just like him!", "I found a stone! It's just a normal stone, but I'm keeping it anyway."], { pace: 1.0, hours: [7.8, 18.8], since: { flag: T.lunchShared, lines: ["The Caldermole at the mine isn't alone any more! It belongs to Wat. I always said it had to be somebody's!"] } }),
  p('marrowdig', 'lampman', 'the lamp-man', 'old_classy_male:v2', ['look', 'errand'], ['All the miners have come up, and all their lamps are back on the hooks. That means everybody is safe.'], { pace: 0.75, hours: NIGHT, late: ['Every miner takes a lamp from me when they go down. When I have all the lamps back, I know that everybody is safe.', "It's so quiet here at night that I whistle while I work. I hope I'm not keeping you awake!"], since: { flag: T.lunchShared, lines: ["I hung up one extra lamp at the mine, a very small one. It's for Wat's Caldermole. It's one of us now!"] } }),
  p('marrowdig', 'geologist', 'a stone-seller', 'casual2_female:v1', ['sit', 'errand'], ['Look at the pink and white lines in this stone. It took thousands of years to make each one of them!', "People ask me if my stones bring good luck. I'm sorry, but they don't. They're just very pretty."]),
  p('marrowdig', 'barber', 'the barber', 'kimono_male:v3', ['look', 'errand'], ["I have to wash a miner's hair twice. The first time, only dust comes out!", "Are you going to Petra's gym? She uses Rock types. Water types and Grass types are good against those."], { pace: 0.85, hours: [8, 20.4], since: { flag: T.lunchShared, lines: ['Wat came in for a haircut. He wanted to look nice for his Caldermole. It waited outside the window the whole time!'] } }),

  // Vesperveil: lanterns, late risers
  p('vesperveil', 'candlewoman', 'a candle-maker', 'casual_female:v1', ['errand', 'sit'], ['I make candles. The evenings are long here in Vesperveil, so everybody needs a lot of them.', "This is my Gravelwisp. It's a ghost, but you don't have to be scared. It's just very shy."], { pet: 'gravelwisp', hours: [9, 23.4], since: { flag: T.teaPoured, lines: ['I put a chair outside my shop, in case a ghost wants to sit down. This morning the seat was still warm!'] } }),
  p('vesperveil', 'sweeper', 'a leaf-sweeper', 'cowboy_male:v1', ['sweep', 'look'], ['Every evening I sweep the leaves into a pile, and in the morning the pile is somewhere else. I think the ghosts do it.', "When I sweep that corner over there, a voice says thank you. I never see anybody, but I always say you're welcome."], { hours: [7.4, 21] }),
  p('vesperveil', 'nightowl_a', 'a poet, she says', 'casual2_female:v1', ['sit', 'look'], ["I'm a poet. I write at night and I sleep until noon, so I've only just had breakfast.", "I'm writing a poem about ghosts. I read it to three of them last night, and one of them cried!"], { hours: [11, 2], late: ['I love the night. Most of the Ghost types on Hollow Road only come out after dark, so now is the time to go!'] }),
  p('vesperveil', 'milkman', 'a sleepy milkman', 'casual2_male:v1', ['errand', 'sit'], ['I start work at four in the morning. Some people in Vesperveil are only just going to bed then!', 'I knock twice and leave the milk on the step. Sometimes a ghost knocks back. You get used to it.'], { hours: [4, 17.6] }),
  p('vesperveil', 'lantern_walk', 'a lantern-walker', 'old_classy_male:v1', ['look', 'errand'], ['I walk around with my lantern at night, so nobody has to go home alone in the dark. My shift is nearly over.'], { pace: 0.75, hours: NIGHT, late: ['Are you out late? I can walk home with you. I do that for everybody in this town.', "If you hear footsteps behind you, don't be scared. It's probably a ghost, and they only want to walk along with you."], since: { flag: HOMEWARD_FLAGS.walked, lines: ["You walked Linnet's lantern home, didn't you? She used to walk behind me every night. I miss her a bit, but I'm happy for her."] } }),
  p('vesperveil', 'cat_boy', 'a child in a sheet', 'casual3_male:v2', ['look', 'errand'], ["Boo! Did I scare you? I'm a Ghost type now, so your Normal moves can't hurt me!", "I cut two holes in Mum's best sheet, because I wanted to be a ghost. Now I don't dare to go home."], { pace: 1.02, hours: [10, 21.4] }),
  p('vesperveil', 'mortar', 'a wall-mender', 'cowboy_female:v2', ['errand', 'sit'], ['I repair the old walls. I leave little gaps in them, so the ghosts can get through without knocking anything over.', "This wall is so old that the ivy is holding it up. That's why nobody is allowed to cut the ivy."], { since: { flag: T.teaPoured, lines: ['I build little seats into my walls now, for the ghosts. Some of them have been standing around for years!'] } }),

  // Forgewall: the wall, the watch, the washing
  p('forgewall', 'quarter_boy', 'a kitchen hand', 'casual3_male:v2', ['errand', 'look'], ['Every day I carry ninety bowls of soup up the wall for the guards. My legs are really strong now!', 'My Scraphog comes up the stairs with me, to protect me. Well, he mostly protects the ham.'], { pet: 'scraphog', pace: 1.0 }),
  p('forgewall', 'off_watch', 'a guard off duty', 'soldier_male:v2', ['sit', 'look'], ["I stand on the wall and watch the road for eight hours a day. Today I'm off, so I can finally see the town.", "Nothing happened at the wall this week. That's exactly how a guard likes it."], { hours: [8, 21.6], since: { flag: 'quest:q08_anvil_debt', lines: ['There was a full heal in my left boot, just when I had a bad cough! Was that from you? Thank you so much!'] } }),
  p('forgewall', 'sweeper', 'a filings-sweeper', 'cowboy_female:v2', ['sweep', 'sit'], ['I sweep up the iron dust from the workshops. They melt it and make new things out of it, so nothing is wasted.', 'I use a magnet on a string to clean the corners. It works really well, but it has also stolen three of my spoons.'], { hours: [6.6, 19.8] }),
  p('forgewall', 'rivet_wife', 'a riveter', 'casual2_female:v2', ['errand', 'sit'], ['I make rivets. Those are the metal pins that hold armour together. I made the ones in the town gate, too!', "Are you going to Marshal Rell's gym? He uses Steel types. Fire, Fighting and Ground types are good against those."]),
  p('forgewall', 'veteran', 'a retired anvil-man', 'viking_male:v1', ['sit', 'sit', 'look'], ['Could you say that again, a bit louder? I worked next to a big hammer all my life, and now my ears are bad.', 'Our gate weighs as much as forty carts, but my nephew can open it with one finger! It has very good hinges.'], { pace: 0.64, hours: [8.6, 21] }),
  p('forgewall', 'wall_lamp', 'the lamp-watch', 'old_classy_male:v2', ['look', 'errand'], ['I look after the lamps on the wall, and my night is nearly over. The day guards can take it from here.'], { pace: 0.75, hours: NIGHT, late: ["I light one more lamp on the wall every hour. When they're all lit, I'm allowed to eat my sandwich.", "It's a quiet night, and there's nobody on the road. That's just how I like it."], since: { flag: T.siegeSigned, lines: ["Hob Tarrant is still besieging us, but he comes in for soup. He's the nicest enemy we've ever had!"] } }),
  p('forgewall', 'laundress', 'a laundress', 'casual_female:v3', ['errand', 'look'], ["The guards wear thick wool under their armour, and I wash all of it. That's a lot of wool!", "I dry my white sheets up on the wall. The Marshal says it looks as if we're surrendering, but it's just the washing!"], { hours: [7, 19.4], since: { flag: T.siegeSigned, lines: ["Tuesday is washing day, and now that's even in the treaty with Hob Tarrant! I wash his trousers for half the price."] } }),
  p('forgewall', 'peddler', 'a tin-pedlar', 'kimono_male:v1', ['look', 'sit'], ["I sell pots made of tin. That's hard work in Forgewall, because everybody here wants steel.", "My pots are very light! You can carry one all the way to Solenne, and you won't even notice it."], { pace: 0.85, hours: [8, 20.6] }),

  // Skyrend: thin air, thick coats
  p('skyrend', 'goatherd', 'a goat-herd', 'casual_female:v2', ['errand', 'sit'], ["I look after the goats. It's cold up here all year round, so I wear two scarves, even in summer.", "My Shiveruff likes to lie around my neck. He's much warmer than any scarf!"], { pet: 'shiveruff' }),
  p('skyrend', 'stair_man', 'a stair-sweeper', 'casual_male:v3', ['sweep', 'sit'], ["I sweep the snow off the stairs, so that nobody slips. When I get to the bottom, it's already snowing again at the top.", 'Always start at the top when you sweep stairs. I started at the bottom once, and all the snow landed on my head.'], { hours: [6.2, 19.6], since: { flag: BELLS, lines: ['I love listening to the bells while I sweep. Nobody had rung them for forty years, and now we hear them every day!'] } }),
  p('skyrend', 'porter', 'a porter', 'viking_male:v2', ['errand', 'sit'], ['The road is too steep for carts, so I carry everything up the mountain on my back. Even that big stove!', "Are you going to Sylvane's gym? He uses Dragon types. Ice types and Fairy types are good against those."], { pace: 0.85, since: { flag: BELLS, lines: ['My grandfather carried the great bell up here on his back, but he never heard it ring. Now I have. Thank you!'] } }),
  p('skyrend', 'kite', 'a child with cold ears', 'casual3_male:v1', ['look', 'errand'], ["I dropped my mitten over the edge of the mountain. Mum says I'm not allowed to go and get it.", "The clouds are below us up here! I told my cousin in Mirevale, but she doesn't believe me."], { pace: 1.0, hours: [8, 18.4], since: { flag: BELLS, lines: ['I heard all EIGHT bells from my bed! Mum says there were only seven, but I counted them.', "When I'm twelve, I'm going to fly to the bells too, just like you. The roost-keeper has already written down my name!"] } }),
  p('skyrend', 'soupmaker', 'a soup-seller', 'old_classy_female:v1', ['sit', 'errand'], ['Everything takes longer to cook this high up in the mountains. So I cut my turnips very, very thin.', 'Today we have turnip soup. We have it every day, because turnips are the only thing that grows up here.'], { pace: 0.74 }),
  p('skyrend', 'night_keeper', 'the night-keeper', 'old_classy_male:v1', ['look', 'sit'], ["I look after the lamps at night. The sun comes up over that ridge, and it's the most beautiful thing I know."], { pace: 0.7, hours: NIGHT, late: ['When the sky is clear, I keep my lamps low. The astronomer counts the stars, and she needs it to be dark.', "Please hold on to the railing when you're near the edge. It's a very long way down, and it's slippery at night."], since: { flag: BELLS, lines: ["You rang all the bells! I've worked here half my life, and I had never heard them before. It was beautiful."] } }),
  p('skyrend', 'ropemaker', 'a rope-maker', 'cowboy_female:v1', ['errand', 'look'], ["I make ropes for climbers. I hang on every rope myself first, so I know it's strong enough.", "Are you going up the Ascent? Buy some potions first. You won't find another Healer until you're in Solenne."], { since: { flag: BELLS, lines: ['My mother made the ropes for those bells. They hung in the snow for forty years, and not one of them broke!'] } }),
  p('skyrend', 'postwoman', 'the postwoman', 'casual2_female:v2', ['errand', 'sit'], ["A letter goes down this mountain in one day, but it takes a week to come up. It's a very steep climb!", "When it's windy, I have to hold my bag shut with both hands. Last month half my letters blew away!"], { pace: 1.0, hours: [7, 18.8], since: { flag: BELLS, lines: ['Since you rang the bells, we get letters from everywhere. People heard about it, and they want to know what it sounds like.'] } }),

  // Solenne: the capital, polished shoes and long queues
  p('solenne', 'dogwalker', 'a lady with her Ewamon', 'casual_female:v1', ['look', 'sit'], ['My Mufflo and I walk around the square twice every day. He chooses the way, and I carry his biscuits.', "He's very calm, even when it's busy. Go on, you can pet him if you like!"], { pet: 'mufflo', hours: [7.6, 21.6] }),
  p('solenne', 'sweeper', 'a street-sweeper', 'cowboy_male:v2', ['sweep', 'sit'], ["I sweep this square every morning, before everybody wakes up. It's the cleanest square in the country!", 'In spring I sweep up petals, and the rest of the year I sweep up leaflets. I like the petals better.'], { hours: [5.8, 19] }),
  p('solenne', 'student', 'a student, late for something', 'casual2_male:v2', ['errand', 'look'], ["I'm late for my class! Is it in this hall, or in that one? They all look the same to me!", "I had a map of the city, but the wind took it. If you need directions, please don't ask me."], { pace: 1.05, hours: [7.8, 22.4], since: { flag: T.queueWindow, lines: ["I was late for my class, so I joined the queue and read the Office's book. I learned more there than in a month of lessons!"] } }),
  p('solenne', 'florist', 'a flower-seller', 'casual2_female:v2', ['errand', 'sit'], ['I sell flowers. The lilies are for weddings, and the daisies are for people who just want something nice at home.', "Mmm, do you smell that? It isn't my flowers, it's fresh bread from the bakery. I'm hungry all day because of it."]),
  p('solenne', 'pensioner', 'a retired usher', 'viking_male:v1', ['sit', 'sit', 'look'], ['I worked in the League Hall for forty years and showed people to their seats. Now I can finally sit down myself.', 'You have to beat all three Wardens before you may battle the Champion. Take plenty of potions with you!'], { pace: 0.64, hours: [9, 22], since: { flag: T.queueWindow, lines: ["I have my old job back! I show people to the Office's book, one at a time. Everybody goes very quiet when they read it."] } }),
  p('solenne', 'lamplighter', 'a lamplighter', 'old_classy_male:v3', ['look', 'errand'], ['I look after the street lamps, and there are hundreds of them. When the sun is up, I can finally go to bed.'], { pace: 0.8, hours: NIGHT, late: ['I always light the lamps on the big stairs last. People stop to look at them, and I love that.', 'The city is so quiet at night. I like it much better than the daytime.'] }),
  p('solenne', 'nanny', 'a child on a walk', 'casual3_male:v3', ['look', 'errand'], ["I'm looking at all the famous buildings. Is that one famous? And that one? Oh, that's just a door.", "I'm not allowed to run, so I'm walking very, very fast!"], { pace: 1.05, hours: [8.6, 18.6] }),
  p('solenne', 'night_cafe', 'a cook on his break', 'casual3_male:v1', ['sit', 'look'], ["I'm a cook, and this is the only break I get. I've just made lunch for forty people!", 'I burned the first pot of soup, so I called it smoked soup. Now everybody wants it!'], { pace: 0.9, hours: [11, 23.8], since: { flag: T.queueWindow, lines: ['In the evening I bring soup to the people in the queue. They read me the page about my street. I had no idea!'] } }),

  // The routes: two people on the road each, by day
  p('mire_route', 'peddler', 'a pedlar with a pack', 'casual_male:v2', ['look', 'sit'], ["I sell needles, buttons and string. If you've lost something small, I probably have a new one for you.", 'Mirevale is west of here, and Cinderhold is east. I walk up and down between them, and my Glimmereen keeps me company.'], { pet: 'glimmereen' }),
  p('mire_route', 'botanist', 'a woman picking herbs', 'cowboy_female:v1', ['look'], ["I'm picking mint for tea. Don't touch that plant over there, though. It makes your hands itch!", "It's wet here. Walk where the moss is light green, and your feet will stay dry."], { pace: 0.8 }),
  p('ash_route', 'carter', 'an ash-carter', 'cowboy_male:v3', ['look', 'sit'], ['I collect the ash from this road and sell it to gardeners. Plants grow really well in it.', 'Be careful where you walk! The dark stones are cold, but the red ones will burn right through your boots.']),
  p('ash_route', 'traveller', 'a warm traveller', 'casual2_female:v1', ['look'], ['Somebody told me it would be cold here, so I packed four jumpers. Nobody told me about the volcano!', 'My Embrock loves this road. He finds a hot stone, lies down on it and falls asleep straight away.'], { pet: 'embrock' }),
  p('tide_route', 'shellseeker', 'a shell-seeker', 'casual_female:v2', ['look'], ['I collect shells. Always knock on a shell before you pick it up, because somebody may still live in it!', 'My pockets are full of shells, and so is my whole house. My Joeyjab found the biggest one.'], { pet: 'joeyjab', pace: 0.8 }),
  p('tide_route', 'postman', 'a postman with wet feet', 'casual2_male:v2', ['look', 'sit'], ['I carry the post between Saltmourn and Stormrook, so I walk this road every day. My socks are never dry!', 'Stay on the wooden boards if you want to keep your feet dry. The sand is softer than it looks.'], { pace: 0.98, since: { flag: T.overTaught, lines: ['Somebody on the boards wished me a good evening. I said it back, and only then I saw that it was a Murmink!'] } }),
  p('galvan_route', 'surveyor', 'a surveyor', 'cowboy_female:v2', ['look'], ['I measure roads. This one goes straight to Marrowdig, but it goes up and down all the time.', "My compass doesn't work here, because of all the power lines. It just spins around and around!"]),
  p('galvan_route', 'hiker', 'a walker in rubber boots', 'casual_female:v1', ['look', 'sit'], ['I always wear rubber boots on this road, because of the power lines. My mother taught me that.', "The electricity makes my hair stand up! My Gustuff looks even funnier. He's twice his normal size."], { pet: 'gustuff' }),
  p('deepcut_route', 'muleteer', 'a rock-hauler', 'casual2_female:v2', ['look', 'sit'], ['Stones fall on this road all the time, and I clear them away. My Wooltug pulls the heavy ones for me.', 'The road gets very narrow up ahead. Shout before you go in, so that nobody comes from the other side.'], { pet: 'wooltug' }),
  p('deepcut_route', 'sketcher', 'a man with a sketchbook', 'casual_male:v1', ['look'], ['I came here to draw the cliffs. They have so many colours, and I only brought one pencil!', "There's an Ewamon called Yahit on this road. It's rare, and I've been waiting for three days to draw one."], { pace: 0.8 }),
  p('hollow_route', 'flower_lady', 'a woman with flowers', 'casual_female:v3', ['look'], ['Please leave the flowers by the posts. People put them there for somebody they miss. You can pick the ones on the bank.', "Everything is so grey on this road. That's why I always wear my red scarf when I come here."], { pace: 0.8 }),
  p('hollow_route', 'fiddler', 'a fiddler going home', 'casual2_male:v1', ['look', 'sit'], ['I play the fiddle in Vesperveil every Friday. Half of the audience are ghosts, and they clap the loudest!', 'My Murmink copies every sound it hears. It can already sing half of my songs!'], { pet: 'murmink', hours: [8, 22] }),
  p('siege_route', 'nail_man', 'a nail-gatherer', 'casual_male:v3', ['look', 'sit'], ['There was a war here, a long time ago. I pick up the old nails, make them straight and sell them again.', "Wear thick boots here, because there's old metal everywhere. I once found a whole helmet. Now I grow parsley in it!"], { pace: 0.8 }),
  p('siege_route', 'barrow', 'a woman with a barrow', 'cowboy_female:v1', ['look'], ["I'm bringing turnips to the guards on the wall in Forgewall. My Grubolt pulls the barrow, and I push.", "Forgewall is west of here. If you go east, you'll come to Skyrend, high up in the mountains. Bring a warm coat!"], { pet: 'grubolt' }),
  p('ascent_route', 'slow_climber', 'a slow climber', 'viking_male:v3', ['sit', 'look'], ["I'm not in a hurry. I stop at every corner and look at the view, and it's different every time.", "You can go past me, everybody does! I'll get there too, just a bit later."], { pace: 0.62 }),
  p('ascent_route', 'knitter', 'a woman knitting as she walks', 'casual_female:v1', ['look'], ["I knit while I walk. I start a pair of socks in Skyrend, and it's finished when I reach the shrine!", "It's always cold on this mountain. My Veilpup sleeps in my wool basket to keep warm."], { pet: 'veilpup', pace: 0.86 }),
];

const BY_ZONE = new Map<string, readonly Townsperson[]>();
/** The townsfolk of `zoneId`, most welcome first; [] where nobody lives. */
export function townsfolkFor(zoneId: string): readonly Townsperson[] {
  let l = BY_ZONE.get(zoneId);
  if (l === undefined) { l = TOWNSFOLK.filter((t) => t.zoneId === zoneId); BY_ZONE.set(zoneId, l); }
  return l;
}

/** Whether somebody with these hours is out at `hour` (0..24). */
export function isOut(hours: readonly [number, number], hour: number): boolean {
  return hours[0] <= hours[1] ? hour >= hours[0] && hour < hours[1] : hour >= hours[0] || hour < hours[1];
}

/** What is wrong with the rows (empty = nothing): looks, twins, lines, ids. */
export function townsfolkProblems(): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const t of TOWNSFOLK) {
    const bad = (m: string): void => { out.push(`${t.id}: ${m}`); };
    if (seen.has(t.id)) bad('id twice');
    seen.add(t.id);
    const [base, v] = t.look.split(':') as [string, string | undefined];
    const n = v === undefined ? 0 : Number(v.slice(1));
    if (!(n >= 1 && n <= (LOOK_VERSIONS[base] ?? 0))) bad(`look ${t.look} has no such version`);
    if (!(t.pace > 0.4 && t.pace < 1.1)) bad(`pace ${t.pace}`);
    if (t.lines.length === 0) bad('no lines');
    for (const l of [...t.lines, ...(t.late ?? []), ...(t.since === undefined ? [] : [t.since].flat() as readonly Since[]).flatMap((x) => x.lines)]) {
      if (l.length > 140) bad(`line of ${l.length}: ${l}`);
      if (l.includes('\u2014')) bad(`em-dash: ${l}`);
    }
    const z = ZONES.find((q) => q.id === t.zoneId);
    if (z === undefined) { bad('unknown zone'); continue; }
    for (const s of [...z.npcs, ...z.trainers, ...interiorTrainers(z.id)]) if (personLook(s.look, s.name) === t.look) bad(`twin of ${s.name}`);
    for (const o of townsfolkFor(t.zoneId)) if (o.id !== t.id && o.look === t.look) bad(`twin of ${o.id}`);
  }
  return out;
}
