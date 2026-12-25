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
  p('mirevale', 'baker', 'the baker', 'casual_female:v1', ['errand', 'sit'], ['Bread\'s out at seven. The smell gets to the square before I do.', 'He gets the crusts. He has opinions about rye.'], { pet: 'smellduck', hours: [5.6, 19] }),
  p('mirevale', 'hedger', 'a hedge-trimmer', 'cowboy_male:v2', ['look', 'sit'], ['I cut the town side. The far side cuts itself, and does it better.', 'Trim dry, sharpen wet. That\'s the whole trade. Don\'t tell my apprentice.']),
  p('mirevale', 'errand_boy', 'a child with a list', 'casual3_male:v2', ['errand', 'look'], ['Eggs, twine, lamp oil. Eggs, twine, lamp oil. Don\'t talk to me, I\'ll drop the twine.', 'I\'ve been round the well four times. It isn\'t any shorter backwards.'], { pace: 1.02, hours: [7.6, 18.4] }),
  p('mirevale', 'sweeper', 'a woman with a broom', 'cowboy_female:v1', ['sweep', 'sit'], ['It\'s a grove. It\'s leaves. I know. I\'ve met the trees.', 'I sweep it to the left on odd days. By evening it\'s all back to the right.'], { hours: [6.4, 19.4] }),
  p('mirevale', 'old_couple_a', 'a retired carter', 'viking_male:v2', ['sit', 'sit', 'look'], ['Forty years I drove the Mire Route. Now I sit and tell the carts they\'re loaded wrong.', 'That bench has a good end and a bad end. You learn which by sitting.'], { pace: 0.7, hours: [8.5, 21] }),
  p('mirevale', 'lamplighter', 'the lamplighter', 'old_classy_male:v3', ['look', 'errand'], ['You\'re up early, or I\'m out late. One of us should go home.'], { pace: 0.75, hours: NIGHT, late: ['I do the lamp by the well first. It sulks if it\'s second.', 'Moths have been at this one again. I don\'t mind. They\'re the only ones who say good evening.'] }),
  p('mirevale', 'seamstress', 'a seamstress', 'casual2_female:v2', ['errand', 'sit'], ['If you\'re going in the ditch, roll the cuffs up. Nobody rolls the cuffs up.', 'I\'ve mended that boy\'s elbows so often there\'s more of me in the shirt than of the shirt.', 'Nan Hob minded my girl\'s mossling from breakfast till dinner. It came home knowing more than my girl. She charges by the level, mind.']),
  p('mirevale', 'beekeeper', 'a beekeeper', 'kimono_male:v2', ['look', 'sit'], ['Walk slow by the flower beds. They know their own business and they\'re late for it.', 'Clover honey this year. Last year it was hedge. You can taste who your neighbours are.'], { pace: 0.8 }),
  p('mirevale', 'stargazer', 'a boy up past bedtime', 'casual_male:v3', ['look', 'sit'], ['I\'m not tired. I\'m resting my eyes with my eyes open.'], { hours: [16, 23], late: ['Mum thinks I\'m in bed. Mum also thinks I like turnips.', 'If you stand by the big tree you can hear it. It\'s mostly creaking. But still.'] }),

  // Cinderhold: the forge town, soot and good boots
  p('cinderhold', 'coalwoman', 'a coal-carrier', 'cowboy_female:v1', ['errand', 'sit'], ['Two sacks a door, three for the smith. He says it\'s for the forge. His kitchen\'s very warm.', 'He\'s not mine. He just likes the cart. And the coal. And me, he says.'], { pet: 'coalette', hours: [6, 19], since: { flag: 'ring:cart', lines: ['You hear him before you see him now. He shakes on purpose.', 'Three sacks for the smith, two a door, and he won\'t pull past the jetty till he\'s had a look at it.'] } }),
  p('cinderhold', 'sweeper', 'an ash-sweeper', 'casual2_male:v1', ['sweep', 'sit'], ['You sweep downwind here. Everybody learns that once.', 'Ash is grand for roses. I\'ve told them. Nobody up here grows roses.'], { hours: [6.2, 20.4], since: { flag: 'quest:q03_ember_yard', lines: ['There\'s a name on the yard door I\'m not to sweep. He chalks it on himself, every morning. Lovely handwriting, for a yardmaster.'] } }),
  p('cinderhold', 'cobbler', 'a cobbler', 'casual_male:v2', ['look', 'errand'], ['Thick soles for Cinderhold. I can tell a visitor by how they hop.', 'Those boots have seen a marsh, a road and no oil. Shame on you.'], { since: { flag: 'ring:boots', lines: ['I said it was too much. I\'ve had it round my neck since. Both of those are my business.', 'I\'ve put three of your studs on a pair of heels. People hop less. They like the noise.'] } }),
  p('cinderhold', 'baker', 'a flatbread-seller', 'old_classy_female:v2', ['errand', 'sit'], ['I bake on the vent-stones. No oven, no bill. If it\'s a windy day it comes pre-seasoned.', 'Eat it hot. Cold, it\'s a roof tile.'], { pace: 0.78, since: { flag: 'ring:bread', lines: ['That\'s your ring on the bread. Hold it to the light, you can count the wraps.', 'I bake on the vent-stones and I turn with your ring. It comes out with a face on it, some days.'] } }),
  p('cinderhold', 'apprentice', 'a forge apprentice', 'casual3_male:v3', ['errand', 'look'], ['He said fetch the left-handed tongs. I\'ve been to three shops. I think I\'m being taught something.', 'My eyebrows grew back! This one did. That one\'s thinking about it.'], { pace: 1.02 }),
  p('cinderhold', 'watchman', 'the fire-watch', 'soldier_male:v2', ['look', 'errand'], ['Quiet night. In Cinderhold that means nothing\'s on fire that shouldn\'t be.'], { pace: 0.8, hours: NIGHT, late: ['If it glows and hums, it\'s the forge. If it glows and runs, fetch me.', 'I walk the rail line, then the square, then the rail line. My boots know it. I just hold the lamp.'], since: { flag: 'ring:watch', lines: ['That lamp hangs off your ring. Six winds this week and it hasn\'t turned a hair.', 'If it glows and hums, it\'s the forge. If it glows and rings, it\'s the jetty. I had to add one.'] } }),
  p('cinderhold', 'stoker', 'an off-shift stoker', 'viking_male:v2', ['sit', 'sit', 'look'], ['Ten hours at the furnace. I\'m sat here to cool off. It isn\'t working. Look where I live.', 'People ask don\'t you get too warm. I ask don\'t you get too cold. Then we both go home.'], { pace: 0.72, hours: [10, 22] }),
  p('cinderhold', 'washerwoman', 'a laundress', 'casual_female:v3', ['errand', 'sweep'], ['White sheets, in Cinderhold. I like a hopeless cause. Pays by the basket.', 'Grey\'s a colour. I tell the customers it was always grey. No, truly, that one was.']),

  // Saltmourn: nets, tar and gulls
  p('saltmourn', 'netmender', 'a net-mender', 'casual2_female:v2', ['sit', 'errand'], ['A net\'s mostly holes. You get paid for the bits in between.', 'He follows me for the fish. I follow him for the company. Don\'t tell him it\'s that way round.'], { pet: 'mudbub' }),
  p('saltmourn', 'dockhand', 'a dock-hand', 'viking_male:v1', ['look', 'errand'], ['Tide\'s in, so I\'m working. Tide\'s out, so I\'m looking at where I\'ll be working.', 'Never stand between a gull and a sandwich. I\'ve the scar. It was a good sandwich.'], { hours: [6, 19.5] }),
  p('saltmourn', 'sweeper', 'a fishwife with a broom', 'old_classy_female:v3', ['sweep', 'sit'], ['Scales. You find them in the bed, you find them in the tea. I sweep for morale.', 'Sand in, sand out. The sea does the same thing and nobody tells her to stop.'], { pace: 0.76 }),
  p('saltmourn', 'cabin_boy', 'a cabin boy', 'casual3_male:v3', ['look', 'errand'], ['I can tie eleven knots! I can untie four.', 'I\'m to paint the boat blue. I\'ve painted me blue. The boat\'s next.'], { pace: 1.02, hours: [7.4, 19] }),
  p('saltmourn', 'old_sailor', 'an old sailor', 'viking_male:v3', ['sit', 'sit', 'look'], ['My knee says rain. My knee also said rain yesterday. I don\'t have it for the weather.', 'I was never lost at sea. I was early somewhere else.'], { pace: 0.62, hours: [8, 22] }),
  p('saltmourn', 'harbour_watch', 'the harbour watch', 'soldier_male:v1', ['look', 'errand'], ['Everything that should float is floating. Put that in the book, I said. They never do.'], { pace: 0.8, hours: NIGHT, late: ['I count the boats in. Then I count the boats. Same number, and I sleep all morning.', 'You hear the bell out past the stage? No bell there. Sound carries funny over water. Goodnight.'] }),
  p('saltmourn', 'smoker', 'a fish-smoker', 'casual_male:v1', ['errand', 'sit'], ['Two days over driftwood. If you\'re in a hurry, buy a raw one and stand near a fire.', 'My wife says I smell of work. She\'s being kind. She means mackerel.'], { since: { flag: T.overTaught, lines: ['Lin at the bakery has started closing early. She walks out to the boards with a bun. She says it\'s for the voice.'] } }),
  p('saltmourn', 'letter_writer', 'a woman with a letter', 'casual_female:v3', ['look', 'sit'], ['He writes from every port. Same letter. Different stamp. I keep them all.', 'Ship\'s due when the ship\'s due. I just like to be where the news lands.'], { hours: [9, 21] }),

  // Stormrook: line workers, kettles, rubber soles
  p('stormrook', 'apprentice', 'an apprentice linesman', 'casual2_male:v2', ['look', 'errand'], ['First rule of the line: one hand in your pocket. Second rule: don\'t ask what happened to the first apprentice. He\'s a baker.', 'She\'s fine with thunder. It\'s kettles she can\'t stand.'], { pet: 'luxtrik', since: { flag: 'line:lit', lines: ['Two posts and a coil. I\'d a chart for it with four colours. You did it walking.', 'Dov had me polish the drum. I asked who for. He said for next time.'] } }),
  p('stormrook', 'teaseller', 'a tea-seller', 'old_classy_female:v1', ['errand', 'sit'], ['Kettle boils faster when there\'s a storm on. Can\'t prove it. Been trying for years, one cup at a time.', 'Drink it standing up. Everybody here drinks it standing up. The chairs used to be metal.'], { pace: 0.8, since: { flag: T.minuteLeft, lines: ['I sell soup when it thunders now. Bring your own bowl to Mrs Harrow\'s step, and look up with the rest of us.'] } }),
  p('stormrook', 'sweeper', 'a gutter-man', 'viking_male:v2', ['sweep', 'look'], ['Rain brings the slates down, wind brings the leaves in. I\'m the only one here with a steady job.', 'Mind the drain. That\'s not a puddle, that\'s a decision.'], { hours: [6.4, 19.6] }),
  p('stormrook', 'kite_girl', 'a child without a kite', 'casual_female:v2', ['look', 'errand'], ['I\'m not allowed a kite. In Stormrook. I asked why and everyone looked at the pylon.', 'I count from the flash to the bang. Yesterday I got to nine and then Gran shut the window.'], { pace: 1.0, hours: [8, 18.6], since: { flag: T.minuteLeft, lines: ['I count from the flash to the bang, and then I count till he\'s down. We all do it now. Out loud.'] } }),
  p('stormrook', 'nightline', 'the night linesman', 'blue_soldier_male:v2', ['look', 'errand'], ['Shift\'s done. If a lamp\'s flickering now, it\'s flickering on somebody else\'s time.'], { pace: 0.9, hours: NIGHT, late: ['Third one along buzzes in B flat. When it goes to A, I climb.', 'Best view in town\'s from up there. Worst place in town to admire it.'], since: { flag: T.minuteLeft, lines: ['I come down, and half the street\'s stood there with bowls. I said, it\'s thunder, it isn\'t a wedding. She said, eat.'] } }),
  p('stormrook', 'roofer', 'a roofer', 'cowboy_male:v2', ['errand', 'sit'], ['Four nails a slate in most towns. Here it\'s six, and a word with the slate.', 'I work Tuesdays. The rest of the week I\'m up there holding on.'], { since: { flag: 'line:lit', lines: ['I can see what I\'m nailing after eight now. Turns out I\'d nailed my hat on, in the spring.'] } }),
  p('stormrook', 'umbrella', 'an umbrella-mender', 'casual2_female:v2', ['sit', 'errand'], ['Wood handles only. The brass ones I sell to people passing through. I do warn them.', 'Broken again? Lovely. I mean, what a pity.', 'My sister in Mirevale leaves hers with Nan Hob and goes to work. Fetches them cleverer. You can\'t do that with an umbrella.'], { hours: [9, 21.4] }),

  // Marrowdig: stone dust and long lunches
  p('marrowdig', 'cartwoman', 'a cart-woman', 'cowboy_female:v1', ['errand', 'sit'], ['Full cart down, empty cart up. If it\'s ever the other way round I\'ll have found the mistake of my life.', 'She sleeps on the warm stones. Then I move the stones, and she looks at me.'], { pet: 'dustcub' }),
  p('marrowdig', 'ropewoman', 'a rope-tester', 'casual2_female:v2', ['look', 'errand'], ['I hang off every rope before a man does. They pay me by the rope, and I weigh the same as a man and his lunch.', 'If it creaks, it\'s talking. If it stops creaking, get off.'], { hours: [6.8, 19.8] }),
  p('marrowdig', 'sweeper', 'a man sweeping dust', 'casual_male:v2', ['sweep', 'sit'], ['I\'m not getting rid of it. I\'m showing it who lives here.', 'Swept the step at six. Swept it at seven. It\'s good stone, under there somewhere.'], { hours: [6, 20] }),
  p('marrowdig', 'boy_helmet', 'a child in a big helmet', 'casual3_male:v1', ['look', 'errand'], ['It was my uncle\'s. It fits if I don\'t turn round fast.', 'I found a rock! It\'s a normal one. I\'m keeping it anyway.'], { pace: 1.0, hours: [7.8, 18.8], since: { flag: T.lunchShared, lines: ['The mole\'s got a man! I always said it was somebody\'s. I thought it would be somebody taller.'] } }),
  p('marrowdig', 'lampman', 'the lamp-man', 'old_classy_male:v2', ['look', 'errand'], ['All lamps in, all lamps counted. Now it\'s only the sun left, and she looks after herself.'], { pace: 0.75, hours: NIGHT, late: ['One lamp out for every soul below. Tonight they\'re all on the hook. Best sight in Marrowdig.', 'You get used to the dark. You don\'t get used to the quiet. So I whistle. Sorry in advance.'], since: { flag: T.lunchShared, lines: ['One extra lamp on the hook, since you came. It\'s a small one. It\'s for a mole. I\'ve put it in the book as staff.'] } }),
  p('marrowdig', 'geologist', 'a stone-seller', 'casual2_female:v1', ['sit', 'errand'], ['Pink band, white band, pink band. People say it\'s a pretty stone. It\'s a very old layer cake.', 'It\'s not lucky. It\'s a nice rock. I charge less for the truth.']),
  p('marrowdig', 'barber', 'the barber', 'kimono_male:v3', ['look', 'errand'], ['First wash gets the town out. Second one finds the customer.', 'Told a man he had grey hair. He went home and rinsed it. He\'s twenty-two.'], { pace: 0.85, hours: [8, 20.4], since: { flag: T.lunchShared, lines: ['Wat\'s been in. He wanted to look smart. I said who for, and it was sat outside the window with a tin.'] } }),

  // Vesperveil: lanterns, late risers
  p('vesperveil', 'candlewoman', 'a candle-maker', 'casual_female:v1', ['errand', 'sit'], ['A good candle burns five hours. A Vesperveil evening is six. That\'s called business.', 'It isn\'t haunted. It\'s shy. Say hello to the left of it.'], { pet: 'gravelwisp', hours: [9, 23.4], since: { flag: T.teaPoured, lines: ['I\'ve put a chair out by the shop. It was warm this morning. I hadn\'t sat in it.'] } }),
  p('vesperveil', 'sweeper', 'a leaf-sweeper', 'cowboy_male:v1', ['sweep', 'look'], ['I sweep the leaves into a heap and in the morning there\'s a heap somewhere else. Tidy, though.', 'Somebody says thank you when I do the far corner. There\'s nobody in the far corner. I say you\'re welcome.'], { hours: [7.4, 21] }),
  p('vesperveil', 'nightowl_a', 'a poet, she says', 'casual2_female:v1', ['sit', 'look'], ['I\'m up before noon. It won\'t happen again. I\'ve a reputation.', 'Nothing rhymes with Vesperveil. I\'ve checked. I moved here before I checked.'], { hours: [11, 2], late: ['This is the good hour. Everything\'s a bit wrong and nobody minds.'] }),
  p('vesperveil', 'milkman', 'a sleepy milkman', 'casual2_male:v1', ['errand', 'sit'], ['First round\'s at four in the morning. Half the town\'s just going to bed. We wave.', 'I knock twice. If they knock back three times, I leave it on the step and I don\'t ask.'], { hours: [4, 17.6] }),
  p('vesperveil', 'lantern_walk', 'a lantern-walker', 'old_classy_male:v1', ['look', 'errand'], ['Lamp\'s out, so it\'s morning. That\'s the only way we can tell, some weeks.'], { pace: 0.75, hours: NIGHT, late: ['I walk whoever\'s late home. Sometimes there\'s footsteps for two and only one of them\'s them. They still say goodnight.', 'Keep the light on your left and the wall on your right. If that\'s not possible, you\'re already home.'], since: { flag: HOMEWARD_FLAGS.walked, lines: ['There used to be a second pair of steps behind me, all the way round. I say \'all in\' myself now, at the end. Somebody should.'] } }),
  p('vesperveil', 'cat_boy', 'a child in a sheet', 'casual3_male:v2', ['look', 'errand'], ['Boo. ...The real ones say it\'s not like that. They say I\'m doing very well, though.', 'I cut the holes in the good sheet. I\'m a ghost now. I can\'t go home.'], { pace: 1.02, hours: [10, 21.4] }),
  p('vesperveil', 'mortar', 'a wall-mender', 'cowboy_female:v2', ['errand', 'sit'], ['I leave a gap every tenth stone. They get in regardless; this way they don\'t knock the pots down.', 'Ivy holds up half of this. I hold up the ivy.'], { since: { flag: T.teaPoured, lines: ['I leave the gaps at sitting height now. And one with a view. You never know how long they\'ve been standing.'] } }),

  // Forgewall: the wall, the watch, the washing
  p('forgewall', 'quarter_boy', 'a kitchen hand', 'casual3_male:v2', ['errand', 'look'], ['Ninety bowls up the wall, ninety bowls down. I\'ve got calves like a siege tower.', 'He guards me on the stairs. He guards the ham as well. Mostly the ham.'], { pet: 'scraphog', pace: 1.0 }),
  p('forgewall', 'off_watch', 'a guard off duty', 'soldier_male:v2', ['sit', 'look'], ['Eight hours looking at a road. On my day off I came down to look at the other side of the wall. It\'s nice.', 'Nothing to report. I say it every night. It\'s my favourite sentence.'], { hours: [8, 21.6], since: { flag: 'quest:q08_anvil_debt', lines: ['Found a full heal in my left boot. I don\'t know who. This is Forgewall, so I said nothing, and stood up straighter.'] } }),
  p('forgewall', 'sweeper', 'a filings-sweeper', 'cowboy_female:v2', ['sweep', 'sit'], ['It\'s all iron, this. I sweep it up, they melt it down, they file it off, I sweep it up.', 'I\'ve a magnet on a string for the corners. Best thing I ever bought. Lost three spoons to it.'], { hours: [6.6, 19.8] }),
  p('forgewall', 'rivet_wife', 'a riveter', 'casual2_female:v2', ['errand', 'sit'], ['Hot rivet, two taps, turn, two taps. I do it to the soup now. The family\'s learned to wait.', 'You could hang the town from one of mine. Not that anyone\'s asked. It\'s a comfort, though.']),
  p('forgewall', 'veteran', 'a retired anvil-man', 'viking_male:v1', ['sit', 'sit', 'look'], ['Say it again? I stood beside a hammer until last spring. I hear all of it, just not in order.', 'That gate weighs what forty carts weigh. My nephew opens it with a finger. It\'s the hinges. Always praise the hinges.'], { pace: 0.64, hours: [8.6, 21] }),
  p('forgewall', 'wall_lamp', 'the lamp-watch', 'old_classy_male:v2', ['look', 'errand'], ['Lamps out, kettle on. The day shift can have the sun, they\'re welcome to it.'], { pace: 0.75, hours: NIGHT, late: ['One lamp on the wall for each hour. When they\'re all lit I\'m allowed my sandwich.', 'All quiet. A big quiet, mind, with a wall round it. That\'s the good kind.'], since: { flag: T.siegeSigned, lines: ['I give him a wave from the wall at midnight. He waves back with a lantern. Best-kept siege I ever worked.'] } }),
  p('forgewall', 'laundress', 'a laundress', 'casual_female:v3', ['errand', 'look'], ['Armour doesn\'t crease. It\'s what they wear under it that keeps me fed.', 'I hang the sheets off the parapet. Marshal says it looks like surrender. I said then dry them yourself.'], { hours: [7, 19.4], since: { flag: T.siegeSigned, lines: ['Tuesdays are official now. Treaty and all. He\'s asked if I\'d do his trousers. For the enemy, I charge half.'] } }),
  p('forgewall', 'peddler', 'a tin-pedlar', 'kimono_male:v1', ['look', 'sit'], ['Selling tin, in Forgewall. I know. My brother sells sand in Saltmourn. It runs in the family.', 'It\'s light! That\'s the selling point. Nobody here has ever wanted anything light.'], { pace: 0.85, hours: [8, 20.6] }),

  // Skyrend: thin air, thick coats
  p('skyrend', 'goatherd', 'a goat-herd', 'casual_female:v2', ['errand', 'sit'], ['Two scarves in summer, four in winter. If you\'re asking whether this is summer, it is.', 'He thinks he\'s a scarf. I\'ve stopped arguing. He\'s a good one.'], { pet: 'shiveruff' }),
  p('skyrend', 'stair_man', 'a stair-sweeper', 'casual_male:v3', ['sweep', 'sit'], ['Snow at the top, snow at the bottom, and me in the middle with a broom.', 'I do the steps from the top down. Did it the other way once. Once.'], { hours: [6.2, 19.6], since: { flag: BELLS, lines: ['I sweep in time now. The wind turns, the bells go, I change hands.'] } }),
  p('skyrend', 'porter', 'a porter', 'viking_male:v2', ['errand', 'sit'], ['Everything you see here came up on somebody\'s back. That stove? Uncle. The bell? Two uncles.', 'Breathe out on the steps, in on the flat. Free advice. The carrying\'s extra.'], { pace: 0.85, since: { flag: BELLS, lines: ['My grandfather carried the big one up. He never heard it. I went and stood under it for him.'] } }),
  p('skyrend', 'kite', 'a child with cold ears', 'casual3_male:v1', ['look', 'errand'], ['I dropped a mitten off the edge. It\'s still going, I think.', 'The clouds go UNDER us here. I told my cousin in Mirevale. She says I\'m a liar and also she\'s jealous.'], { pace: 1.0, hours: [8, 18.4], since: { flag: BELLS, lines: ['EIGHT! I counted them from the bed. Mum counted seven and she\'s wrong.', 'I\'m going to fly it. When I\'m twelve. The roost-keeper wrote it down so I can\'t be too late.'] } }),
  p('skyrend', 'soupmaker', 'a soup-seller', 'old_classy_female:v1', ['sit', 'errand'], ['Water boils sooner up here and cooks nothing for it. So: thin slices, long songs.', 'It\'s turnip. It\'s always turnip. Turnip\'s the only thing that likes the view.'], { pace: 0.74 }),
  p('skyrend', 'night_keeper', 'the night-keeper', 'old_classy_male:v1', ['look', 'sit'], ['Shutters open, lamps down. She\'s up over the ridge any minute. Never once been late.'], { pace: 0.7, hours: NIGHT, late: ['I keep the lamps low on a clear night. The astronomer asked. She said please. She never says please.', 'Hold on to the rail by the drop. Not because you\'ll fall. Because it\'s lonely, and it\'s a nice rail.'], since: { flag: BELLS, lines: ['Eight lamps I don\'t have to light. I\'ve started taking the long way round, just to look up.'] } }),
  p('skyrend', 'ropemaker', 'a rope-maker', 'cowboy_female:v1', ['errand', 'look'], ['I test every one myself. Yes, that way. You only sell a bad rope once, but it\'s a long once.', 'Three strands. Two will hold you. The third\'s so you\'ll sleep.'], { since: { flag: BELLS, lines: ['Those are my mother\'s ropes up there. Forty years in the snow and not one let go. I\'m putting that on the sign.'] } }),
  p('skyrend', 'postwoman', 'the postwoman', 'casual2_female:v2', ['errand', 'sit'], ['Letters go down in a day and come up in a week. Nobody up here writes in a hurry.', 'If the wind\'s from the east I just open the bag and point.'], { pace: 1.0, hours: [7, 18.8], since: { flag: BELLS, lines: ['Somebody wrote \'third lamp from the left, Skyrend\'. It got there in a day. That\'s never happened.'] } }),

  // Solenne: the capital, polished shoes and long queues
  p('solenne', 'dogwalker', 'a lady with her Ewamon', 'casual_female:v1', ['look', 'sit'], ['He\'s been to more openings than the Herald. He\'s better behaved at them, too.', 'We do the square twice, then the fountain side. He decides. I only hold the biscuits.'], { pet: 'mufflo', hours: [7.6, 21.6] }),
  p('solenne', 'sweeper', 'a street-sweeper', 'cowboy_male:v2', ['sweep', 'sit'], ['Cleanest square in Ewa. Go on, look for something. I\'ll wait. ...Give me that.', 'Petals in spring, handbills the rest of the year. Petals are easier to forgive.'], { hours: [5.8, 19] }),
  p('solenne', 'student', 'a student, late for something', 'casual2_male:v2', ['errand', 'look'], ['Is that the hall? Is that the other hall? They all have columns!', 'I had a map. I leant on it. It\'s a very clean square but it\'s a very windy one.'], { pace: 1.05, hours: [7.8, 22.4], since: { flag: T.queueWindow, lines: ['I was late for the lecture, so I joined the queue. I\'ve learnt more in the queue.'] } }),
  p('solenne', 'florist', 'a flower-seller', 'casual2_female:v2', ['errand', 'sit'], ['Lilies for the Hall, daisies for home. Nobody\'s ever bought the Hall daisies. I live in hope.', 'Smell that? That\'s not the roses. That\'s the bakery. I charge for standing near me.']),
  p('solenne', 'pensioner', 'a retired usher', 'viking_male:v1', ['sit', 'sit', 'look'], ['I used to show people to their seats. This one\'s mine. Sit down, that one\'s free too.', 'The league lot walk past looking noble. I\'ve seen them eat. Same as the rest of us.'], { pace: 0.64, hours: [9, 22], since: { flag: T.queueWindow, lines: ['I\'ve been asked to seat people for a book. Forty years an usher, and they\'ve never once been so quiet.'] } }),
  p('solenne', 'lamplighter', 'a lamplighter', 'old_classy_male:v3', ['look', 'errand'], ['All out by sunrise. The city pays me by the lamp and thanks me by the hour. Neither\'s much.'], { pace: 0.8, hours: NIGHT, late: ['I light the grand steps last. It makes an entrance, and somebody ought to.', 'Same city, half the noise, twice the moths. I\'d not swap it for days.'] }),
  p('solenne', 'nanny', 'a child on a walk', 'casual3_male:v3', ['look', 'errand'], ['I\'m seeing the sights. That\'s one. That\'s one. Is that one? That\'s a door.', 'Nurse said walk, don\'t run. This is very fast walking.'], { pace: 1.05, hours: [8.6, 18.6] }),
  p('solenne', 'night_cafe', 'a cook on his break', 'casual3_male:v1', ['sit', 'look'], ['Lunch for forty, and one wants the soup without the wet.', 'I burnt the first batch. The second batch is \'smoked\'. We\'ve put the price up.'], { pace: 0.9, hours: [11, 23.8], since: { flag: T.queueWindow, lines: ['I take them soup at nine. They read me my street. I didn\'t know it had a column.'] } }),

  // The routes: two people on the road each, by day
  p('mire_route', 'peddler', 'a pedlar with a pack', 'casual_male:v2', ['look', 'sit'], ['Needles, buttons, string. If it\'s small and you\'ve just lost it, I\'ve got it.', 'Mirevale\'s flat, Cinderhold\'s hot, and my pack\'s the same weight in both. Unfair, that.'], { pet: 'glimmereen' }),
  p('mire_route', 'botanist', 'a woman picking herbs', 'cowboy_female:v1', ['look'], ['That\'s mint. That\'s also mint. That one isn\'t, and I\'d wash your hands.', 'Step where the moss is lighter. Your boots will thank you. Mine used to be brown.'], { pace: 0.8 }),
  p('ash_route', 'carter', 'an ash-carter', 'cowboy_male:v3', ['look', 'sit'], ['Good ash, this. Gardeners pay for it. I shovel it off a road and sell it to a flower.', 'Walk on the dark bits, they\'ve cooled. The very dark bits. No, darker than that.']),
  p('ash_route', 'traveller', 'a warm traveller', 'casual2_female:v1', ['look'], ['I packed for the cold. That was for the other road. I\'ve carried four jumpers through a volcano.', 'It\'s a dry heat, they said. So\'s an oven, I said.'], { pet: 'embrock' }),
  p('tide_route', 'shellseeker', 'a shell-seeker', 'casual_female:v2', ['look'], ['You want them whole and you want them empty. Knock first. I\'m not joking, knock.', 'My pockets are full of beach. My house is full of pockets.'], { pet: 'joeyjab', pace: 0.8 }),
  p('tide_route', 'postman', 'a postman with wet feet', 'casual2_male:v2', ['look', 'sit'], ['Boards or sand? Boards creak, sand sinks. I\'ve had eleven years to choose and I walk down the middle.', 'It\'s only damp on the outside. The letters, I mean. My socks are another matter.'], { pace: 0.98, since: { flag: T.overTaught, lines: ['Something wished me good evening on the boards. I said it back. I was past the third board before I thought, hang on.'] } }),
  p('galvan_route', 'surveyor', 'a surveyor', 'cowboy_female:v2', ['look'], ['It\'s a straight road. I measured it. It\'s the hills that aren\'t.', 'Needle spins like a top under the wires. I navigate by lunch.']),
  p('galvan_route', 'hiker', 'a walker in rubber boots', 'casual_female:v1', ['look', 'sit'], ['Rubber soles, wooden stick, no umbrella. My mother raised one child and she meant to keep it.', 'My hair\'s not usually like this. It\'s the pylons. It\'s quite nice, actually. Don\'t touch it.'], { pet: 'gustuff' }),
  p('deepcut_route', 'muleteer', 'a rock-hauler', 'casual2_female:v2', ['look', 'sit'], ['I pick the road up a stone at a time and somebody pays me at the other end.', 'Shout before the narrow bit. It shouts back. That\'s how you know it\'s empty.'], { pet: 'wooltug' }),
  p('deepcut_route', 'sketcher', 'a man with a sketchbook', 'casual_male:v1', ['look'], ['I came to draw the cliffs. They\'re very patient. My tea isn\'t.', 'All these stripes, and I brought one pencil.'], { pace: 0.8 }),
  p('hollow_route', 'flower_lady', 'a woman with flowers', 'casual_female:v3', ['look'], ['Leave the ones by the posts, dear. Take one from the bank. The bank doesn\'t mind.', 'It\'s a grey road. So I wear the red scarf. Somebody has to start.'], { pace: 0.8 }),
  p('hollow_route', 'fiddler', 'a fiddler going home', 'casual2_male:v1', ['look', 'sit'], ['I play in Vesperveil Fridays. Best listeners in Ewa. Half of them clap.', 'Lost a string back there. If you hear a high E in the hedge, it\'s mine.'], { pet: 'murmink', hours: [8, 22] }),
  p('siege_route', 'nail_man', 'a nail-gatherer', 'casual_male:v3', ['look', 'sit'], ['Old war, good nails. I straighten them. That\'s the nicest thing that\'s ever happened to them.', 'Boots, thick. Eyes, down. Found a whole helmet once. I grow parsley in it.'], { pace: 0.8 }),
  p('siege_route', 'barrow', 'a woman with a barrow', 'cowboy_female:v1', ['look'], ['Turnips for the wall. They\'ve held it for years and they\'ve never once asked for a parsnip.', 'He pulls, I push. On the downhill we both pretend.'], { pet: 'grubolt' }),
  p('ascent_route', 'slow_climber', 'a slow climber', 'viking_male:v3', ['sit', 'look'], ['I\'m not resting. I\'m letting the view catch up.', 'You go round me. Everybody goes round me. I\'ve met such lovely people from behind.'], { pace: 0.62 }),
  p('ascent_route', 'knitter', 'a woman knitting as she walks', 'casual_female:v1', ['look'], ['Sock by the first cairn, sock by the second. By the shrine I\'ve a pair. I measure it in feet.', 'Cold? It\'s bracing. That\'s cold, but you\'ve paid to come.'], { pet: 'veilpup', pace: 0.86 }),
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
