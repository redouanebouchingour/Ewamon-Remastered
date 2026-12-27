/**
 * §3.1 ZoneDef × 21 — authored from .design/story-bible.md §6 (voices, tablets, set-pieces, harvest per act,
 * story roles) with the legacy world.js AREAS as placement hints. Coordinates are inside the playable interior
 * (town ±64 · route ±104 · story ±84, §3.1) and are cleared to walkable by the heightfield builder (§3.11).
 * NPC ids follow roster-coverage §12.1's `<zoneId>.<role>`; `react` lists most-progressed first (bible §9.9).
 */
import type { GroundItemDef, LoreTabletDef, NpcDef, TrainerDef, ZoneDef, ZoneId } from '../types';
import { SHOP_STOCK_DEFAULT } from './shop';
import { PROGRESSION_STOCK } from './progressionItems';
import { OBSTACLES } from './obstacles';

type React = NpcDef['react'];

const npc = (
  id: string,
  name: string,
  x: number,
  z: number,
  look: string,
  lines: readonly string[],
  o: { when?: string; until?: string; react?: React; tutor?: readonly string[] } = {},
): NpcDef => ({
  id,
  name,
  x,
  z,
  look,
  lines,
  when: o.when ?? null,
  until: o.until ?? null,
  react: o.react ?? [],
  // Phase D2 move tutor: the key exists only on tutors (x/z alone feed the layout)
  ...(o.tutor !== undefined ? { tutor: o.tutor } : {}),
});

const tr = (
  id: string,
  name: string,
  x: number,
  z: number,
  look: string,
  team: readonly (readonly [string, number])[],
  lines: readonly string[],
  reward: number,
  rematchDays: number | null = 3,
): TrainerDef => ({
  id,
  name,
  x,
  z,
  look,
  team: team.map(([species, level]) => ({ species, level })),
  lines,
  reward,
  rematchDays,
});

/** Phase D6: this trainer fights 2-on-2 (the key exists only on doubles trainers; x/z alone feed the layout). */
const doubles = (t: TrainerDef): TrainerDef => ({ ...t, doubles: true });

/** Majin / Tenjin: this trainer fights with the Majin Band (the key exists only on band trainers; x/z alone feed the layout). */
const majinBand = (t: TrainerDef): TrainerDef => ({ ...t, bands: ['majin'] });

const it = (id: string, x: number, z: number, item: string, qty = 1): GroundItemDef => ({
  id,
  x,
  z,
  item,
  qty,
});

const lo = (id: string, x: number, z: number, title: string, text: readonly string[]): LoreTabletDef => ({
  id,
  x,
  z,
  title,
  text,
});

const TOWN_SHOP = (extra: readonly string[]): readonly string[] => [...SHOP_STOCK_DEFAULT, ...extra];
/** Phase D2/D3: the town's TMs and evolution stones (data/progressionItems.ts). */
const stockFor = (id: ZoneId): readonly string[] => PROGRESSION_STOCK[id] ?? [];

const BASE_ZONES: readonly ZoneDef[] = [
  // ───────────────────────── 6.1 mirevale ─────────────────────────
  {
    id: 'mirevale',
    name: 'Mirevale',
    kind: 'town',
    biome: 'grove',
    type: 'Grass',
    palette: 'grove_mirevale',
    layoutSeed: 0x4d1e0001,
    signature: 'grove_stone',
    spawn: { x: 0, z: 6 },
    links: { e: 'mire_route' },
    gate: null,
    encounterTable: null,
    npcs: [
      npc('mirevale.wynn', 'Prof. Wynn', 4, -14, 'old_classy_female', [
        "Mira measures the light every day. It's only two-thirds as bright as it used to be, and I'm really worried about it.",
        'If somebody from the Office wants to see your Dex, just show it to them. We have nothing to hide.',
      ], {
        until: 'act3_started',
        react: [
          { when: 'grove_harvested', lines: ["Nyx told you what the Office did to Mire Route. I was sure they would leave our home alone. I was wrong, and I'm so sorry."] },
        ],
      }),
      npc('mirevale.archivist', 'Hessa Dunmore, town archivist', -12, -4, 'old_classy_male', [
        "I'm the archivist. I write down everything that happens in Mirevale, so that nobody forgets it. Tell me when you catch something new!",
      ], {
        react: [
          { when: 'colour:umbral_observatory', lines: ['All the places that the Office turned grey have their colour back! I had to start a new book for it, and your name is on every page.'] },
          { when: 'grove_restored', lines: ['The hedge on Mire Route is alive again! In forty-one years, no grey place ever came back. I wrote it on the first page of a new book.'] },
        ],
      }),
      npc('mirevale.child', 'a child', -6, 10, 'casual3_male', [
        "When I'm big, I'm going to win all eight badges and catch every Ewamon there is. Even the worms!",
      ], {
        react: [
          { when: 'grove_restored', lines: ['The road to school is green again! Mum cried a little bit when she saw it. She says it was only the pollen.'] },
          { when: 'grove_harvested', lines: ["The road to school is all grey now. Mum says it's fine. It's not fine! I want the green one back."] },
        ],
      }),
      npc('mirevale.gardener', 'the berry-gardener', 14, 12, 'casual_female', [
        "Talk to your partner while you're walking! It can't answer you, but I'm sure it likes to hear your voice.",
        "Sometimes there's a Bloomsprite in the hedge on Mire Route. When my mother was young, she saw them every spring.",
      ]),
    ],
    trainers: [],
    items: [it('mv1', -18, 8, 'potion'), it('mv2', 20, -22, 'spark_orb', 2), it('mv3', -34, -30, 'crest_orb')],
    lore: [
      lo('lore_mirevale_grovestone', 6, -40, 'The Grove-Stone', [
        'This stone measures the light. Every day at noon the sun shines on it through the trees, and you can read how bright the day is.',
        'Twenty years ago the light still reached the top line. It has been getting weaker ever since, and nobody knows why.',
        'Mira Thornwell, the gym leader, reads the stone every day and writes down the number.',
      ]),
      lo('lore_mirevale_attestor', 10, -20, "Prof. Wynn's Dexes", [
        'Prof. Wynn built twelve Dexes. Eleven of them went to other trainers. The twelfth is the last one.',
        'A Dex saves every Ewamon that its trainer catches: what kind it is, where it was caught, and how many there are.',
        'An Ewamon that is saved in a Dex can never be forgotten. That is why Prof. Wynn built them.',
      ]),
    ],
    warps: [],
    shop: TOWN_SHOP(['verdant_orb']),
    healer: true,
    gym: 'verdant_gym',
    storyRole: {
      1: 'Home. Wynn hands over the Attestor; Mira shows the thinning is measurable.',
      2: 'Off-screen: its route is drawn while the player is east (beat 15).',
      3: "Wynn's base for the restoration; Mira's final noon reading.",
    },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.2 mire_route ─────────────────────────
  {
    id: 'mire_route',
    name: 'Mire Route',
    kind: 'route',
    biome: 'grove',
    type: 'Grass',
    palette: 'grove_mire',
    layoutSeed: 0x4d1e0002,
    signature: 'hedgerow_gap',
    spawn: { x: -92, z: 0 },
    links: { w: 'mirevale', e: 'cinderhold' },
    gate: null,
    encounterTable: 'enc_mire_route',
    npcs: [
      npc('mire_route.sable', 'Sable', -60, 6, 'casual2_male', ["I'm catching Ewamon for the Office today. It's a good job, really!", "Don't forget, we're racing for the first gym badge. I'm going to win!"], {
        when: 'met_wynn',
        until: 'saw_assessment',
      }),
      npc('mire_route.forager', 'Odd Pell, forager', -30, 22, 'cowboy_male', [
        "I pick berries here. By day you'll find Seedrift in the hedge. Come back after dark if you want to catch a Snapling.",
      ], {
        react: [
          { when: 'grove_restored', lines: ["The hedge is back! I kept my hand on the bark for a whole hour. I'm so happy, I could cry."] },
          { when: 'grove_harvested', lines: ["I've worked at this hedge for forty years. Now it's all grey, and I can't even remember what I used to pick here."] },
        ],
      }),
      npc('mire_route.wynn', 'Prof. Wynn', 10, -8, 'old_classy_female', ["Stand next to me and hold up your Dex. We'll read the names of the Ewamon out loud together."], {
        when: 'act3_started',
        react: [
          { when: 'colour:umbral_observatory', lines: ["Every place that the Office turned grey has its colour back! I never thought I'd see that. I'm so proud of you."] },
          { when: 'grove_reremembered', lines: ['I wrote down the exact time. This is the first grey place that ever came back, and you did it!'] },
        ],
      }),
      npc('mire_route.walker', 'a route-walker', 40, -30, 'casual_male', [
        'Mossling like the wet ditch, and Glimp like the dry one. Walk softly, or the Glimp will run away.',
      ], {
        react: [
          { when: 'grove_restored', lines: ["I know what this road is called again! It's Mire Route. I say it out loud every time I walk past the sign."] },
          { when: 'grove_harvested', lines: ["I've walked this road since I was six. Today I forgot what it's called! It came back to me, and then I forgot it again."] },
        ],
      }),
    ],
    trainers: [
      tr('sable_mire', 'Sable', -60, 10, 'casual2_male', [['coalette', 2], ['glimp', 4]], ["Don't be sad when I win, okay?"], 300, null),
      tr('mire_route.forager_pim', 'Forager Pim', -20, 40, 'cowboy_female', [['mossling', 4], ['glimp', 4]], ['I came here to pick berries, and I caught two Ewamon instead! Do you want to battle them?'], 320),
      tr('mire_route.bug_catcher', 'Bug-Catcher Tev', 50, 20, 'casual3_male', [['seedrift', 5]], ["I caught something this morning! Let's see if it can beat yours."], 280),
    ],
    items: [it('mr1', -40, 60, 'potion'), it('mr2', 30, 70, 'crest_orb'), it('mr3', 70, -60, 'revive')],
    lore: [
      lo('lore_mire_seam', 0, 50, 'The Old Hedge', [
        'Nobody has cut this hedge for a hundred years. The Wardens, who keep the records of our world, asked people to leave it alone.',
        'That is why it became a nest: a place where many wild Ewamon appear. Seedrift, Mossling and even Bloomsprite come from here.',
        'Please be careful with the hedge. Everybody in Mirevale walks past it on the way to school.',
      ]),
      lo('lore_mire_rate', 80, 40, 'Work for the Office of Provision!', [
        'The Office makes sure every town has enough to eat. We pay our trainers for the wild Ewamon they catch.',
        'You earn 120 for a common Ewamon, 300 for an uncommon one and 900 for a rare one. Ask at our station in Cinderhold.',
        'We do not buy legendary Ewamon, and we never take an Ewamon from its trainer.',
      ]),
    ],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: {
      1: 'The first Seam; the rival; the hedgerow the player learns to witness in.',
      2: "Drawn. The player's home route rendered flat while they are away.",
      3: "The first settled Seam in forty-one years to be re-remembered, from the player's own record.",
    },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.3 cinderhold ─────────────────────────
  {
    id: 'cinderhold',
    name: 'Cinderhold',
    kind: 'town',
    biome: 'cinder',
    type: 'Fire',
    palette: 'cinder_cinderhold',
    layoutSeed: 0x4d1e0003,
    signature: 'grey_year_memorial',
    spawn: { x: -50, z: 0 },
    links: { w: 'mire_route', e: 'ash_route' },
    gate: 'bloom',
    encounterTable: null,
    npcs: [
      npc('cinderhold.yardmaster', 'Brann Sorrel, yardmaster', 16, 14, 'viking_male', [
        'I run the yard here. If you want to get stronger, go to Ash Route: Fennorange live there, and a very good trainer called Ysolde.',
        "That clean building over there is the Office's station. Everything else in town is covered in ash!",
      ]),
      npc('cinderhold.provisioner_a', 'Clerk Anwen Rusk', -10, -22, 'suit_male', [
        'Welcome to the Office of Provision! We make sure that every town has enough to eat. You can read our book, if you like.',
      ], {
        react: [{ when: 'ledger_read', lines: ["You've read our whole book? I only know the part about what we made. I can't read the part about what it cost."] }],
      }),
      npc('cinderhold.sable_neighbour', "Sable's neighbour", 24, -10, 'casual_female', [
        "Sable lives next door to me. Their little brother is very ill, and he's in hospital in Solenne. So please be kind to Sable.",
      ], {
        react: [{ when: 'sable_turned', lines: ["Sable quit their job at the Office! They sat here on the step for an hour, and then they went back east. I think they're okay."] }],
      }),
      npc('cinderhold.smith', 'a smith', -20, 20, 'emberwright', [
        "I work for Karn. The Office gave his family this forge when the old one burned down. It's the best one in the whole region!",
      ], {
        react: [
          { when: 'colour:ash_route', lines: ['Ash Route has its colour back! Karn went to look at it straight away, and he took a whole sack of coal with him for the Coalette.'] },
          { when: 'act3_started', lines: ['Karn found out that the Office made his forge from the wild Ewamon of Ash Route. He tells everybody about it, so nobody forgets them.'] },
        ],
      }),
    ],
    trainers: [],
    items: [it('ch1', -18, -16, 'superpotion'), it('ch2', 36, 30, 'ember_orb', 2)],
    lore: [
      lo('lore_cinderhold_names', 0, -34, 'The Grey Year Memorial', [
        'Forty-one years ago nothing would grow. We call that year the Grey Year.',
        'Four thousand one hundred people starved. Their names are on this wall, so that we never forget them.',
        'The Office of Provision found food for everybody else. The people of Cinderhold are still thankful for that.',
      ]),
      lo('lore_cinderhold_forge', 30, -28, 'The Emberlitt Forge', [
        'The Emberlitt family has worked with iron here for a very long time. Twenty-two years ago their old forge burned down.',
        'The Office of Provision gave them this new one, so that the whole town could go on working.',
        'Karn Emberlitt still makes tools here. He also runs the Fire gym.',
      ]),
    ],
    warps: [],
    shop: TOWN_SHOP(['ember_orb', ...stockFor('cinderhold')]),
    healer: true,
    gym: 'blaze_gym',
    storyRole: {
      1: "The Provision's face at its best: the station, the memorial, Karn's gratitude.",
      2: "Sable's home; Teo's absence.",
      3: 'Karn has read the ledger.',
    },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.4 ash_route ─────────────────────────
  {
    id: 'ash_route',
    name: 'Ash Route',
    kind: 'route',
    biome: 'cinder',
    type: 'Fire',
    palette: 'cinder_ash',
    layoutSeed: 0x4d1e0004,
    signature: 'cinder_hedge',
    spawn: { x: -92, z: 0 },
    links: { w: 'cinderhold', e: 'saltmourn' },
    gate: 'bloom',
    encounterTable: 'enc_ash_route',
    npcs: [
      npc('ash_route.assessor_reeve', 'Assessor Tamsin Reeve', 0, 14, 'doctor_female_young', [
        'Would you like another leaflet? Take one for a friend, too.',
        "There's a copy of our book in Solenne. Everybody may read it. The letters are very small, so bring your glasses!",
      ], { when: 'badge:bloom', until: 'saw_assessment' }),
      npc('ash_route.charcoal_burner', 'a charcoal-burner', -40, -30, 'casual3_male', [
        "I make charcoal here. The Office is working at the hedge further down the road. There were birds in it this morning, and now they're gone.",
      ], {
        react: [
          { when: 'colour:ash_route', lines: ['The birds are back, and so is the colour! I sing along with them while I make my charcoal. Thank you for helping this road.'] },
          { when: 'heard_grey_year', lines: ["I'm not angry with the Office. My daughter has enough to eat because of them. But I wish they had asked us before they took the hedge."] },
        ],
      }),
      npc('ash_route.provisioner_b', 'Provisioner Cole', 8, 24, 'suit_male', [
        "I'm from the Office. The others have gone home, but I stay for a day, in case somebody is upset about the hedge. Are you all right?",
      ], { when: 'saw_assessment', react: [{ when: 'colour:ash_route', lines: ["The colour is back, so nobody is upset any more. Now I can finally go home! I've never been so happy to have nothing to do."] }] }),
    ],
    trainers: [
      tr('ash_route.kindler', 'Kindler Ysolde', -50, 30, 'emberwright', [['flampling', 8], ['wickling', 8], ['embrock', 9]], [
        'I only use Fire types: Flampling, Wickling and Embrock. I hope you brought a Water type!',
        "Wow, you're good! The Office is working at the hedge further down this road. You should go and see what they do.",
      ], 540),
      tr('ash_route.hiker', 'Hiker Born', 50, -40, 'cowboy_male', [['pebfist', 8], ['coalette', 9]], ["Feel how warm these rocks are! The volcano is right behind them. Let's battle before my boots melt!"], 540),
    ],
    items: [it('ar1', 30, 60, 'ember_orb', 2), it('ar2', -30, -60, 'potion', 2), it('ar3', -80, 70, 'superpotion')],
    lore: [
      lo('lore_ash_settled', 4, 4, 'What the Office Took Here', [
        'The Office of Provision took the wild Ewamon from this hedge: Flampling, Embrock, Coalette and Moflame.',
        'They were turned into two hundred sacks of grain, so that Cinderhold has enough to eat this winter.',
        'That is why the hedge is grey. If you have any questions, ask Tamsin Reeve of the Office.',
      ]),
      lo('lore_ash_caldera', 88, -80, 'The Edge of the Volcano', [
        'A legendary Ewamon lives here: Sunjaw, a Fire and Fighting type.',
        'It once stood on this edge and laughed so loudly that the rocks shook. That is how people found out about it.',
        'Sunjaw only shows itself to somebody who has beaten Champion Zeon. Come back when you have done that.',
      ]),
    ],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: {
      1: 'The first visible harvest: the player watches a Seam settle.',
      2: 'A flat road the player crosses twice.',
      3: 'Still flat. Sunjaw at the caldera lip after the title (§7).',
    },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.5 saltmourn ─────────────────────────
  {
    id: 'saltmourn',
    name: 'Saltmourn',
    kind: 'town',
    biome: 'salt',
    type: 'Water',
    palette: 'salt_saltmourn',
    layoutSeed: 0x4d1e0005,
    signature: 'sunk_quay',
    spawn: { x: -50, z: -6 },
    links: { w: 'ash_route', e: 'tide_route' },
    gate: 'ember',
    encounterTable: 'enc_saltmourn',
    npcs: [
      npc('saltmourn.harbourmaster', 'Captain Maren', 30, 40, 'pirate_male', [
        "Go to the old quay after dark, and use the rod I gave you. That's where you'll catch Wraithtide.",
      ], {
        when: 'badge:ember',
        react: [
          { when: 'harbour_witness', lines: ["You caught Wraithtide. So now it's saved in your Dex that there was only mud here once. My grandfather was right. Thank you."] },
        ],
      }),
      npc('saltmourn.fishwife', 'a fish-seller', -20, 10, 'casual_female', [
        'I sell fish, fresh from the harbour! My great-grandmother already had a stall here. At least, I think she did.',
        'On some mornings a Kygra swims into the harbour. It used to happen a lot more often when I was young.',
      ]),
      npc('saltmourn.provisioner_a', 'Assessor Wren Tally', -14, -26, 'doctor_female_young', [
        "I'm Wren, from the Office. We don't take any wild Ewamon here in town, only on Tide Route. You can ask me anything you like.",
      ], {
        react: [
          { when: 'colour:tide_route', lines: ["The marsh has its colour back, and the harbour is still here too! I never knew that we could have both. I'm so glad."] },
          { when: 'ledger_read', lines: ["So you've read it: we made this harbour with the wild Ewamon of Tide Route. The marsh went grey, but Saltmourn has work and food."] },
        ],
      }),
      npc('saltmourn.diver', 'a salvage diver', 12, 26, 'casual2_male', [
        "I dive here for things that fell off the boats. There's an old stone quay down there, and nobody knows who built it!",
      ], {
        react: [{ when: 'harbour_witness', lines: ["You caught Wraithtide! I've seen it down there, sitting on the old stones. I was much too scared to go near it."] }],
      }),
    ],
    trainers: [],
    items: [it('sm1', 18, -18, 'tide_orb', 2), it('sm2', -34, -34, 'hyper_potion')],
    lore: [
      lo('lore_saltmourn_chart', 34, 46, "Captain Maren's Old Map", [
        'This map of the coast was drawn by the grandfather of Captain Maren. It shows mud and a few wooden fishing huts, but no harbour.',
        'The map is older than the harbour. The Office made the harbour thirty-five years ago, with wild Ewamon from Tide Route.',
        'The next morning everybody believed that the harbour had always been there. This map is the only thing that still shows the truth.',
      ]),
      lo('lore_saltmourn_quay', 40, 14, 'The Old Quay', [
        'This quay is older than the harbour. Most of it is under water now, and nobody remembers who built it.',
        'The people who fished from here were poor, but they lived here long before the Office made the big harbour.',
        'After dark the Ewamon Wraithtide comes to these stones. It is a Water and Ghost type, and you need a fishing rod to catch it.',
      ]),
    ],
    warps: [{ id: 'saltmourn.hut_door', x: 30, z: 44, toX: -40, toZ: 44, label: "Harbourmaster's hut" }],
    shop: TOWN_SHOP(['tide_orb', ...stockFor('saltmourn')]),
    healer: true,
    gym: 'tidal_gym',
    storyRole: {
      1: 'The provisioned harbour and the chart that shows no harbour; the drowned quay.',
      2: "Maren points the player to Stormrook's numbers.",
      3: "The harbourmaster's chart is entered into the Attestor as the only record of the mudflat.",
    },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.6 tide_route ─────────────────────────
  {
    id: 'tide_route',
    name: 'Tide Route',
    kind: 'route',
    biome: 'salt',
    type: 'Water',
    palette: 'salt_tide',
    layoutSeed: 0x4d1e0006,
    signature: 'salt_boardwalk',
    spawn: { x: -92, z: 0 },
    links: { w: 'saltmourn', e: 'stormrook' },
    gate: 'ember',
    encounterTable: 'enc_tide_route',
    npcs: [
      npc('tide_route.sable', 'Sable', -30, 8, 'casual2_male', ["Yes, I'm still wearing the Office coat. I need this job, for my brother Teo.", 'I have to catch a few more Ewamon today. See you later, okay?'], {
        when: 'badge:ember',
        until: 'sable_refused',
      }),
      npc('tide_route.marsh_warden', 'the marsh-warden', -60, -30, 'cowboy_male', ["I look after this marsh. It's always been this grey, as far as I know. Stay on the planks, because the mud is deep!"], {
        react: [
          { when: 'colour:tide_route', lines: ["The marsh has its colour back! For years I told visitors that it was always grey. Now I show them around, and I'm really proud of it."] },
          { when: 'ledger_read', lines: ["So the Office took all the Ewamon here, and that's why the marsh is grey? I've been telling visitors for years that it was always like this!"] },
        ],
      }),
      npc('tide_route.surfer', 'a surf-hand', 40, 30, 'casual2_female', [
        'There are Glimfin and Ripshell in the water here. By day you may even meet a Kygra, but you have to be very lucky.',
      ]),
      npc('tide_route.lamp_lighter', 'the lamp-lighter', 70, -20, 'old_classy_male', [
        "I light these lamps every evening, but half of them won't burn any more. I've tried new oil and new wicks. I just don't understand it.",
      ], {
        react: [{ when: 'colour:tide_route', lines: ["All of my lamps burn now, every evening! It takes me twice as long to light them, and I don't mind at all."] }],
      }),
    ],
    trainers: [
      tr('sable_tide', 'Sable', -30, 12, 'casual2_male', [['coalette', 18], ['glimmereen', 18], ['mudbub', 18]], ["Careful, these planks are slippery! Don't say later that you only lost because of that."], 700, null),
      tr('tide_route.swimmer', 'Swimmer Cael', 20, -50, 'casual3_male', [['mudbub', 17], ['slushpup', 18], ['brookrawl', 18]], ["I've had a race with the tide every evening since I was nine. I always win! Let's see if you're faster."], 720),
      tr('tide_route.fisher', 'Fisher Dell', 60, 50, 'pirate_male', [['brookrawl', 18], ['gnashfin', 18], ['tidespine', 19]], ['A big fish bit right through my line this morning! I really need to win something today.'], 760),
    ],
    items: [it('tr1', 30, 70, 'hyper_potion'), it('tr2', -40, -60, 'crest_orb', 2)],
    lore: [
      lo('lore_tide_firstdraw', -10, -40, 'What the Office Took Here', [
        'Thirty-five years ago the Office of Provision took the wild Ewamon from this marsh: Mudbub, Brookrawl, Slushpup and many more.',
        'They were turned into a harbour for Saltmourn. It was the first time that the Office made something as big as that.',
        'The marsh went grey, and it is still grey today. The Office knew that this would happen, and decided it was worth it.',
      ]),
      lo('lore_tide_lamps', 80, 20, 'Why Half of These Lamps Are Dark', [
        'There is nothing wrong with these lamps, and the oil is fine. But half of them will not burn any more.',
        'When the Office takes the wild Ewamon from a place, that place starts to fade. First small things stop working, like a lamp.',
        'After that the colours go, and people begin to forget things: a word, a song, a name.',
      ]),
    ],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: {
      1: "Sable in the grey coat; the first defence of the Provision in a friend's mouth.",
      2: null,
      3: null,
    },
    harvestState: 'thinning',
  },

  // ───────────────────────── 6.7 stormrook ─────────────────────────
  {
    id: 'stormrook',
    name: 'Stormrook',
    kind: 'town',
    biome: 'storm',
    type: 'Electric',
    palette: 'storm_stormrook',
    layoutSeed: 0x4d1e0007,
    signature: 'grid_house',
    spawn: { x: -50, z: 0 },
    links: { w: 'tide_route', e: 'galvan_route' },
    gate: 'current',
    encounterTable: null,
    npcs: [
      npc('stormrook.linekeeper', 'Linekeeper Dov Marrat', 20, -16, 'blue_soldier_male', [
        'I repair the power lines. Ampmite and Darkone keep chewing holes in them! They live on the Galvan Span. Darkone only come out at night.',
      ], {
        react: [
          { when: 'colour:galvan_route', lines: ["Tam knows all of his words again! He came by and told me the name of every tool I have, twice. I've never seen him so happy."] },
          { when: 'saw_forgetting', lines: ["You met old Tam? He taught me this job. He can't remember the word 'junction' any more, but he can repair one with his eyes shut."] },
        ],
      }),
      npc('stormrook.provisioner_a', "Bursar's courier Ilse Penn", -10, 22, 'suit_male', [
        "I'm a courier for the Office. Every month I bring a copy of their book to Solenne. It's very heavy, and nobody ever reads it.",
      ], {
        react: [{ when: 'ledger_read', lines: ["You've read the book? You're the first person I've ever met who has! Is it bad? You look like it's bad."] }],
      }),
      npc('stormrook.child', 'a child', 8, 12, 'casual3_male', ["The power line to the Observatory hums at night! They say there's a telescope at the end. But telescopes don't hum!"]),
      npc('stormrook.meter_reader', 'a meter-reader', 30, 24, 'casual_male', ["I read the power meters. Every night, forty per cent of our electricity goes to the Observatory. That's a lot for a telescope!"]),
    ],
    trainers: [],
    items: [it('st1', -18, -18, 'revive'), it('st2', 36, -30, 'superpotion', 2)],
    lore: [
      lo('lore_stormrook_thirdline', 40, -6, 'The Power Line to the Observatory', [
        'This line carries electricity to the Umbral Observatory. The Office made it fourteen years ago, with wild Ewamon from the Galvan Span.',
        'After that, the people who worked on the Span began to forget words. The Office wrote that it had not meant that to happen.',
        'The order was signed by E. Wynn, who worked for the Office at the time. She quit her job the next spring.',
      ]),
      lo('lore_stormrook_dial', -34, -30, 'The Power Meter', [
        'This meter shows how much electricity Stormrook uses, and where it goes.',
        'Every night, forty per cent of it goes to the Umbral Observatory. The Office says there is a telescope there.',
        'But a telescope needs hardly any electricity. If you want to know more, talk to Zia Volt at the gym.',
      ]),
    ],
    warps: [],
    shop: TOWN_SHOP(stockFor('stormrook')),
    healer: true,
    gym: 'volt_gym',
    storyRole: {
      1: null,
      2: "Zia's numbers: 40 % of the grid at night to a telescope that cannot see.",
      3: null,
    },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.8 galvan_route ─────────────────────────
  {
    id: 'galvan_route',
    name: 'Galvan Span',
    kind: 'route',
    biome: 'storm',
    type: 'Electric',
    palette: 'storm_galvan',
    layoutSeed: 0x4d1e0008,
    signature: 'struck_pylon',
    spawn: { x: -92, z: 0 },
    links: { w: 'stormrook', e: 'marrowdig' },
    gate: 'current',
    encounterTable: 'enc_galvan_route',
    npcs: [
      npc('galvan_route.lineman', 'Tam Ossory, lineman', -20, 30, 'old_classy_male', ["I repair the, the... this thing here. I know how it works. I just can't find the word for it."], {
        when: 'saw_grid_draw',
        react: [
          { when: 'colour:galvan_route', lines: ["Hello! I'm writing down every word I got back: junction, insulator, cable clamp. The list is three pages long already!"] },
          { when: 'name_held', lines: ["Junction! It's called a junction! I said it this morning, and I still know it now. Please tell Wynn!"] },
          { when: 'holds_loosed', lines: ["There's a big Ewamon on the far pylon. It said a word to me, and I... I remembered it! That's the first word I got back in a year."] },
        ],
      }),
      npc('galvan_route.span_walker', 'a span-walker', 30, -20, 'casual_male', [
        "By day you'll see Stormchick under the wires. At night there are Raidori, but they're rare. And stay away from the pylons in the rain!",
      ]),
      npc('galvan_route.provisioner_b', 'Assessor Pim Corrow', 60, 40, 'suit_male', [
        "I'm from the Office. We took the wild Ewamon from this place once, to make the power line to our Observatory. That was fourteen years ago.",
        "You've met Tam? He taught half of the people who work on the power lines. We know he forgets things because of us. I'm sorry about that.",
      ], {
        react: [{ when: 'colour:galvan_route', lines: ['The Span has its colour back, and Tam knows all his words again. I told him I was sorry, and he gave me half of his sandwich.'] }],
      }),
    ],
    trainers: [
      doubles(tr('galvan_route.rocker', 'Rocker Jinx', -50, -40, 'casual2_female', [['ampmite', 22], ['thundrum', 24]], ['I like my music loud and my battles two against two. Turn it up!'], 980)),
      tr('galvan_route.guard', 'Guard Volt', 40, 60, 'soldier_male', [['cirrileap', 23], ['shardling', 23], ['wooltug', 24]], ["I don't let people from the Office cross this bridge. You say you're not one of them? Then show me how you battle!"], 1020),
    ],
    items: [it('gr1', 20, 80, 'superpotion', 2), it('gr2', -70, -70, 'dusk_orb')],
    lore: [
      lo('lore_galvan_struck', -80, 90, 'The Burnt Pylon', [
        'Lightning hit this pylon in a terrible storm. When the smoke was gone, there was an Ewamon with nine tails of blue fire.',
        'It is called Raikitsune. It is a legendary Ewamon, an Electric and Fire type, and there is only one in the world.',
        'Raikitsune shows itself to trainers who have won the Circuit Badge from Zia Volt in Stormrook.',
      ]),
      lo('lore_galvan_hands', -24, 36, 'Tam Ossory, Lineman', [
        'Tam put up eleven of these pylons himself, and he still looks after all of them.',
        'Since the Office took the wild Ewamon from the Span, he has been losing his words. He often cannot say what a part is called.',
        'But his hands still know the work, and he never makes a mistake. If he gets stuck in a sentence, please give him time.',
      ]),
    ],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: {
      1: null,
      2: 'The lineman who cannot name his trade; the first person the player watches forgetting.',
      3: 'Raikitsune at the struck pylon (badge gate); Vespera, the first word, on the Span after the Spire; Voltaura on the south-east hill after the title (§7).',
    },
    harvestState: 'thinning',
  },

  // ───────────────────────── 6.9 marrowdig ─────────────────────────
  {
    id: 'marrowdig',
    name: 'Marrowdig',
    kind: 'town',
    biome: 'marrow',
    type: 'Rock',
    palette: 'marrow_marrowdig',
    layoutSeed: 0x4d1e0009,
    signature: 'pithead',
    spawn: { x: -50, z: 0 },
    links: { w: 'galvan_route', e: 'deepcut_route', s: 'the_rift' },
    gate: 'circuit',
    encounterTable: null,
    npcs: [
      npc('marrowdig.foreman', 'Foreman Aldous Grell', 20, -20, 'viking_male', [
        "I'm Grell, the foreman of the mine. If you want to train, go to Deepcut. You can find Yahit there, a strong Fighting type.",
        "I was one of the sixty-one miners under the rock, and the Office saved me. But now I can't remember how to hold up a tunnel roof.",
      ], {
        react: [{ when: 'colour:marrowdig', lines: ["I remember how to hold up a tunnel roof again! I checked every tunnel today, and they're all safe.", 'If you want to train, go to Deepcut. You can find Yahit there, a strong Fighting type.'] }],
      }),
      npc('marrowdig.cutter', 'a cutter', -16, 18, 'cowboy_male', [
        "I've cut stone for twenty years. On Tuesday I wanted to teach the new boy, and I couldn't explain how it's done any more. It scared me.",
      ], {
        react: [
          { when: 'colour:marrowdig', lines: ["I taught the new boy how to cut stone today, and I could explain every step! He's already better at it than I am."] },
          { when: 'read_lease', lines: ["So the Office used the Ewamon from your road to save us. I'm alive because of that. I'm so sorry about your home."] },
        ],
      }),
      npc('marrowdig.provisioner_a', 'Assessor Hal Bray', -8, -28, 'suit_male', [
        "I'm from the Office. We have a contract for the Ewamon under this mine. I'm sorry that the miners forget things, but they're alive.",
      ], {
        react: [
          { when: 'colour:marrowdig', lines: ['Petra gave me our contract back, and I was glad to take it. The miners remember their work, and the Ewamon can stay in the mine.'] },
          { when: 'siege_held', lines: ["I heard about Forgewall. They said no to us, and you won the battle for them! I honestly don't know what the Office will do now."] },
        ],
      }),
      npc('marrowdig.widow_not', "a miner's wife", 28, 22, 'casual_female', [
        'My husband was trapped in the mine for two days, and the Office got him out. I would have given them anything for that.',
      ]),
    ],
    trainers: [],
    items: [it('md1', 18, -34, 'hyper_potion'), it('md2', 38, 32, 'revive')],
    lore: [
      lo('lore_marrowdig_lease', 24, -26, 'The Contract with the Office', [
        'Three years ago the Office of Provision saved sixty-one miners who were trapped in this mine.',
        'In return, the Office may take the wild Ewamon that live deep under Marrowdig, for as long as it wants.',
        'At the bottom there is a line of old signs that nobody in town can read. Petra Stonewright has the original, at the gym.',
      ]),
      lo('lore_marrowdig_sixtyone', -34, 30, 'The Sixty-One', [
        'Three years ago the roof of the mine came down. Sixty-one miners were trapped under the rock for two days.',
        'The Office of Provision got every one of them out alive. Their names are on this stone.',
        'Many of them have started to forget how to do their work. Please be patient with them, and help them when you can.',
      ]),
    ],
    warps: [],
    shop: TOWN_SHOP(['prism_orb', ...stockFor('marrowdig')]),
    healer: true,
    gym: 'stone_gym',
    storyRole: {
      1: null,
      2: 'Sixty-one lives owed; cutters forgetting how to cut; the lease that carries the Mire Route line.',
      3: null,
    },
    harvestState: 'thinning',
  },

  // ───────────────────────── 6.10 deepcut_route ─────────────────────────
  {
    id: 'deepcut_route',
    name: 'Deepcut',
    kind: 'route',
    biome: 'marrow',
    type: 'Rock',
    palette: 'marrow_deepcut',
    layoutSeed: 0x4d1e000a,
    signature: 'the_cutting',
    spawn: { x: -92, z: 0 },
    links: { w: 'marrowdig', e: 'vesperveil', n: 'ewa_utopia' },
    gate: 'circuit',
    encounterTable: 'enc_deepcut_route',
    npcs: [
      npc('deepcut_route.sable', 'Sable', -70, 6, 'casual2_male', ['You won, okay? Now please leave me alone for a while. I have to think.'], { when: 'badge:circuit', until: 'sable_turned' }),
      npc('deepcut_route.prospector', 'a prospector', 20, -30, 'cowboy_male', [
        "I'm looking for crystals. There are lots of Pebblit here, and sometimes a Lithokrysm. At night you can meet a Rimeidol, too.",
      ]),
      npc('deepcut_route.gate_guard', 'a Provision gate-guard', 50, 20, 'soldier_male', ["This tunnel belongs to the Office. Only people who work there may go in. It's too dangerous for visitors."], {
        react: [{ when: 'ledger_read', lines: ["You've been to the Observatory, so you know what we do down there. I don't like it either. But I have a family, and I need this job."] }],
      }),
      npc('deepcut_route.pyrecap_keeper', 'an old woman with a lantern', -20, 50, 'old_classy_female', [
        "My grandson has a Cindercap, and he wants to know what it will turn into. A Pyrecap! There are a few of them here, but they're rare.",
      ]),
    ],
    trainers: [
      tr('sable_deepcut', 'Sable', -70, 10, 'casual2_male', [['caldermole', 27], ['glimmereen', 26], ['bogmaw', 27]], ["I have to earn money for Teo's hospital bed. I can't stop now, not even for you!"], 1200, null),
      tr('deepcut_route.breaker', 'Breaker Hod', 0, -60, 'viking_male', [['pebblit', 27], ['embrock', 27], ['scorpit', 28]], ["I break rocks all week long. Today is my day off, so let's have some fun!"], 1200),
      doubles(tr('deepcut_route.digger', 'Digger Sten', 60, -30, 'cowboy_male', [['berkest', 27], ['coalette', 28]], ["The deeper we dig, the colder it gets. I don't like it. Come on, a double battle will warm us up!"], 1240)),
    ],
    items: [it('dr1', 30, 70, 'revive'), it('dr2', -50, -60, 'prism_orb')],
    lore: [
      lo('lore_deepcut_strata', 80, 60, 'The Striped Rock', [
        'Every stripe in this rock was made in a different year. There are so many that nobody has ever counted them all.',
        'Under the lowest stripe the miners of Marrowdig found a nest: a place where many wild Ewamon appear.',
        'Since the accident in the mine, the Office takes the wild Ewamon from that nest.',
      ]),
      lo('lore_deepcut_tunnel', 54, 24, 'Office Tunnel: No Entry', [
        'This tunnel belongs to the Office of Provision. Only people who work for us may go in.',
        'It leads to the nest under Marrowdig. We take the wild Ewamon there. We have a contract with the town, so this is allowed.',
        'Do you have a question? The guard will be happy to help you.',
      ]),
    ],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: { 1: null, 2: 'Sable refuses to talk and fights.', 3: null },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.11 vesperveil ─────────────────────────
  {
    id: 'vesperveil',
    name: 'Vesperveil',
    kind: 'town',
    biome: 'vesper',
    type: 'Ghost',
    palette: 'vesper_vesperveil',
    layoutSeed: 0x4d1e000b,
    signature: 'medium_parlour',
    spawn: { x: -50, z: 0 },
    links: { w: 'deepcut_route', e: 'hollow_route', n: 'umbral_observatory' },
    gate: 'fault',
    encounterTable: null,
    npcs: [
      npc('vesperveil.medium', 'Nyx Hollow', 40, -30, 'ninja_male', ["It's nice and quiet here by day. At night I can hear the voices from the Observatory. Come in, I'll make you some tea."], {
        when: 'badge:fault',
        react: [
          { when: 'new_column', lines: ["Last night the Office read out which Ewamon are saved in a Dex. Then they argued about it! I've never heard them argue before."] },
          { when: 'ledger_read', lines: ['You were really inside the Observatory? So the voices are real! I was afraid that I was only imagining them. Thank you.'] },
        ],
      }),
      npc('vesperveil.constable', 'the constable', -10, -20, 'soldier_male', [
        "The cliff road goes to the Observatory of the Office. Don't go up there before you've won the badge from our gym.",
      ]),
      npc('vesperveil.lantern_maker', 'a lantern-maker', 10, 20, 'casual_male', [
        'I make lanterns. There are a lot of Ghost Ewamon around here, and with a light in the street they can find their way home.',
        "I can teach your Ewamon a move, too. It costs 3,000 for each move, because lanterns don't make you rich.",
      ], { tutor: ['Shadow Sneak', 'Spectral Burn', 'Night Slash', 'Endeavor'] }),
      npc('vesperveil.gravetender', 'the gravetender', -30, 30, 'old_classy_male', [
        'Nobody is buried in this graveyard. The Ghost Ewamon like it here, so I keep it clean and quiet for them.',
      ], {
        react: [
          // the Sunken Crypt (data/hideouts.ts) at the back of his graveyard opens to a Champion
          { when: 'champion:zeon:beaten', lines: [
            "You're the Champion? Then I have to tell you something. The old crypt at the back of the graveyard is open again.",
            "It was locked long before I was born. Something with two swords is standing down there, and it's very strong. Be careful!",
          ] },
          { when: 'grove_harvested', lines: ["I heard what the Office did to Mire Route. That's where you come from, isn't it? I'm so sorry."] },
        ],
      }),
    ],
    trainers: [],
    items: [it('vv1', 18, -18, 'dusk_orb', 2), it('vv2', -34, -34, 'full_heal')],
    lore: [
      lo('lore_vesperveil_loose', -36, 34, 'Welcome to Vesperveil', [
        'There are more Ghost Ewamon around Vesperveil than anywhere else. A Ghost is a memory that the world has almost lost.',
        'The people who built this town liked them and wanted to live near them. We still get along very well.',
        'The Observatory on the cliff belongs to the Office of Provision. Nobody asked us if we wanted it there.',
      ]),
      lo('lore_vesperveil_transcript', 44, -34, "Nyx Hollow's Notes", [
        'Every night I hear voices from the Observatory. They read out which wild Ewamon they are going to take, and what they will make with them.',
        'Night 414: they read out the name Mire Route. I know who lives there. I had to stop writing.',
        'If you can do something about this, please take my notes with you. I can only listen. I cannot stop them.',
      ]),
    ],
    warps: [],
    shop: TOWN_SHOP(['phantom_orb', ...stockFor('vesperveil')]),
    healer: true,
    gym: 'phantom_gym',
    storyRole: {
      1: null,
      2: 'Nyx hears the ledger read aloud each night; the Mire Route draw lands here as news.',
      3: null,
    },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.12 hollow_route ─────────────────────────
  {
    id: 'hollow_route',
    name: 'Hollow Road',
    kind: 'route',
    biome: 'vesper',
    type: 'Ghost',
    palette: 'vesper_hollow',
    layoutSeed: 0x4d1e000c,
    signature: 'marle_hedge',
    spawn: { x: -92, z: 0 },
    links: { w: 'vesperveil', e: 'forgewall' },
    gate: 'fault',
    encounterTable: 'enc_hollow_route',
    npcs: [
      npc('hollow_route.pilgrim', 'a Grey Year pilgrim', 0, 12, 'kimono_male', [
        'I bring flowers here every autumn. My mother only survived the Grey Year because of the Ewamon from this road.',
      ], {
        react: [{ when: 'colour:hollow_route', lines: ['I still bring flowers here every autumn, to say thank you. But now there are so many other colours that you can hardly see them!'] }],
      }),
      npc('hollow_route.night_walker', 'a night-walker', -50, -30, 'ninja_male', [
        "After dark you'll find Nettlewisp and Murkrat here, and sometimes a Miscarmen. You can fish for Wraithtide in the black pool.",
      ]),
      npc('hollow_route.provisioner_a', 'Assessor Neve Odell', 10, 20, 'doctor_female_young', [
        "I'm from the Office. This is the first place where we ever took wild Ewamon, in the Grey Year. We still bring flowers here.",
      ], {
        react: [
          { when: 'colour:hollow_route', lines: ["This is the first place where we ever took wild Ewamon, and now its colour is back. I've cried twice today, because I'm so happy."] },
          { when: 'escorted_out', lines: ["Reeve let you walk out of the Observatory, I heard. She'll tell you that those are the rules. I think she just likes you!"] },
        ],
      }),
      npc('hollow_route.zaptus_watcher', 'a child with a notebook', 50, 40, 'casual3_male', [
        "I count the Zaptus on this road every day. There are fewer than last year. Or maybe I'm just bad at counting!",
      ], {
        react: [{ when: 'colour:hollow_route', lines: ["There are more Zaptus than last year! I counted them three times, so I'm sure. I need a new notebook!"] }],
      }),
    ],
    trainers: [
      doubles(tr('hollow_route.medium', 'Medium Sael', -40, 50, 'old_classy_female', [['briarvaunt', 36], ['toxshade', 36]], ["The ghosts told me that somebody strong was coming. I think they mean you! Let's have a double battle."], 1500)),
      tr('hollow_route.clerk', 'Provision Clerk Osk', 60, -50, 'suit_male', [['voidraith', 36], ['murmink', 36], ['darkyon', 37]], ["I work for the Office, and I'm on my way to the Observatory. I have time for one quick battle!"], 1500),
    ],
    items: [it('hr1', 30, 70, 'full_heal', 2), it('hr2', -80, -70, 'phantom_orb')],
    lore: [
      lo('lore_hollow_yr0', 4, 8, 'Where the Office Began', [
        'In the Grey Year, forty-one years ago, the city of Solenne had nothing left to eat.',
        'A clerk called Oswin Marle found out how to turn wild Ewamon into grain. He took hundreds of them from this road, and he fed the city for two months.',
        'That was the start of the Office of Provision. Hollow Road has been grey ever since.',
      ]),
      lo('lore_hollow_pool', -70, -40, 'The Black Pool', [
        'At night you can fish for Wraithtide here. It is a rare Ewamon, a Water and Ghost type.',
        'Wraithtide is a memory of Saltmourn, from before the harbour was made. Nobody there remembers that time any more.',
        'So it has no home, and it swims to dark water all over the world. In your Dex it is safe.',
      ]),
    ],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: {
      1: null,
      2: 'The player crosses the first Seam ever spent, on the way to the room where spending is done.',
      3: null,
    },
    harvestState: 'thinning',
  },

  // ───────────────────────── 6.13 forgewall ─────────────────────────
  {
    id: 'forgewall',
    name: 'Forgewall',
    kind: 'town',
    biome: 'forge',
    type: 'Steel',
    palette: 'forge_forgewall',
    layoutSeed: 0x4d1e000d,
    signature: 'bastion_gate',
    spawn: { x: -50, z: 0 },
    links: { w: 'hollow_route', e: 'siege_route' },
    gate: 'wraith',
    encounterTable: null,
    npcs: [
      npc('forgewall.quartermaster', 'Quartermaster Sef Anvard', -20, 20, 'knight_male', [
        'I look after the supplies of Forgewall. We never have enough Full Heals, and we can always use a strong trainer.',
      ], {
        react: [{ when: 'siege_held', lines: ["The Office lost, and the whole town was watching! Thank you. We'll keep guarding the wall, in case they change their minds."] }],
      }),
      npc('forgewall.assessor_hollis', 'Assessor Bram Hollis', 0, -10, 'soldier_male', [
        "You have a good, strong gate here. I wrote that in my report. I'm not looking forward to this battle, you know.",
        "I've read the ninety names on your memorial. They all starved in the Grey Year. I never want that to happen again.",
      ], { when: 'saw_requisition', until: 'siege_held' }),
      npc('forgewall.wall_watch', 'a wall-watch', 30, -30, 'blue_soldier_male', [
        'We said no to the Office, and that was hard. They fed my family in the Grey Year. My hands were shaking the whole morning.',
      ]),
      npc('forgewall.plater', 'an armour-plater', 20, 26, 'viking_male', [
        'I make armour. The Office likes to use Steel types, just like our Marshal. Fire, Fighting and Ground moves work best against them!',
      ]),
      npc('forgewall.child', 'a child on the wall', 36, -20, 'casual3_male', [
        'I saw everything from up here! You won, and Sable came to stand next to you, and then the Office people went home!',
      ], { when: 'siege_held' }),
    ],
    trainers: [
      majinBand(tr('hollis_siege', 'Assessor Bram Hollis', 0, -6, 'soldier_male', [['trenchtusk', 39], ['ironcarab', 38], ['gemknight', 38], ['rivetalon', 40], ['toxshade', 39]], ["The thirty days are over, so let's begin. May the best trainer win."], 3000, null)),
    ],
    items: [it('fw1', 18, -18, 'hyper_potion', 2), it('fw2', 38, 34, 'revive', 2)],
    lore: [
      lo('lore_forgewall_requisition', 0, -40, 'Letter from the Office', [
        'To the people of Forgewall: a very large number of wild Ewamon live under your town. The Office will take them all in thirty days.',
        'With them we can feed every town through two more Grey Years. The law allows us to do this. Signed: Odile Varn.',
        '(Under the letter somebody has painted one word in big red letters: NO!)',
      ]),
      lo('lore_forgewall_vault', 48, -56, 'The Locked Vault', [
        'A sword has been locked away under this town for a very long time, and a legendary Ewamon lives in it.',
        'It is called Bankaiser, a Ghost and Steel type. Somebody once made a promise on that sword, and Bankaiser still guards it.',
        'Bankaiser shows itself to trainers who have won the Anvil Badge from Marshal Rell.',
      ]),
    ],
    warps: [],
    shop: TOWN_SHOP(['max_potion', ...stockFor('forgewall')]),
    healer: true,
    gym: 'iron_gym',
    storyRole: {
      1: null,
      2: 'The requisition; the town that refused; the standoff in the courtyard.',
      3: 'Bankaiser in the sealed vault under the bastion (badge gate, §7).',
    },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.14 siege_route ─────────────────────────
  {
    id: 'siege_route',
    name: 'Siege Road',
    kind: 'route',
    biome: 'forge',
    type: 'Steel',
    palette: 'forge_siege',
    layoutSeed: 0x4d1e000e,
    signature: 'old_siege_line',
    spawn: { x: -92, z: 0 },
    links: { w: 'forgewall', e: 'skyrend' },
    gate: 'wraith',
    encounterTable: 'enc_siege_route',
    npcs: [
      npc('siege_route.sable', 'Sable', -60, 8, 'casual2_male', ["Skyrend is at the end of this road, up in the mountains. Let's keep walking, then we won't get cold."], { when: 'siege_held', until: 'act3_started' }),
      npc('siege_route.scrapper', 'a scrapper', 20, -30, 'viking_male', [
        'I collect old metal. These machines are from a war, but nobody remembers who was fighting. It was too long ago.',
      ]),
      npc('siege_route.acier_hunter', 'an acier-hunter', 60, 40, 'knight_male', [
        "I'm looking for an Acier. It's a Steel and Fighting type, and it's very rare. I've only ever seen two!",
      ]),
      npc('siege_route.provisioner_b', 'a Provision courier, resting', -20, 50, 'suit_male', [
        "I have to tell Comptroller Varn that Forgewall said no. Nobody has ever said no to her before. I'm a bit nervous.",
      ], { when: 'siege_held' }),
    ],
    trainers: [
      tr('siege_route.sentinel', 'Sentinel Cor', -30, -50, 'knight_golden_male', [['ironcarab', 45], ['glaciarm', 45], ['prismolith', 45]], ["I've been guarding this road for six years, and nobody has ever tried to get past me. Finally, a battle!"], 2000),
      doubles(tr('siege_route.engineer', 'Salvage Engineer Rue', 50, -60, 'cowboy_female', [['vysion', 45], ['flowbot', 46], ['trenchtusk', 46]], ["I repair these old machines, and my Ewamon help me with the heavy parts. Let's have a double battle!"], 2000)),
    ],
    items: [it('sr1', 30, 70, 'revive'), it('sr2', -80, -60, 'max_ether')],
    lore: [
      lo('lore_siege_engines', 64, -66, 'The Old War Machines', [
        'These machines were built for a war. Nobody remembers who fought in it, or why.',
        'The Office has nothing to do with this one. The world has always forgotten things by itself, a little at a time.',
        'But every time the Office takes the wild Ewamon from a place, the forgetting goes faster.',
      ]),
      lo('lore_siege_alloylark', 0, 60, 'The Alloylark Nests', [
        'By day you can see Alloylark here. They are Steel and Flying types, and they build their nests inside the old guns.',
        'The Wardens, who keep the records of our world, love them. Their sign is a steel rivet with a feather.',
        'You can see that sign in Skyrend, at the end of this road.',
      ]),
    ],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: { 1: null, 2: 'Sable, coatless, walking beside the player without making it a thing.', 3: null },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.15 skyrend ─────────────────────────
  {
    id: 'skyrend',
    name: 'Skyrend Peak',
    kind: 'town',
    biome: 'sky',
    type: 'Dragon',
    palette: 'sky_skyrend',
    layoutSeed: 0x4d1e000f,
    signature: 'sky_shrine_records',
    spawn: { x: -50, z: 0 },
    links: { w: 'siege_route', e: 'ascent_route' },
    gate: 'anvil',
    encounterTable: 'enc_skyrend',
    npcs: [
      npc('skyrend.shrinekeeper', 'Under-keeper Rowan Vane', 20, -20, 'kimono_male', [
        "I look after the shrine of the Wardens. A Serpyre keeps stealing our lamps! Could you catch one on the Ascent for me?",
      ], {
        react: [
          { when: 'skyrend:lamps', lines: ["Your name is in the bell-book now, right under Wynn's. I've left some room for whatever you do next.", "Sylvane has read it, too. He didn't ask how fast you were. He asked me what you did when the wind was against you."] },
          { when: 'skyrend:bells', lines: ["You rang all eight bells! I was having breakfast, and I nearly dropped my cup. I've written it in the book twice.", 'The astronomer heard the bells, too, and she came outside. Go and talk to her. She wants to ask you something.'] },
          { when: 'saw_star_counts', lines: ["You've seen the star maps now. Every one of them has fewer stars than the one before. That's why the Wardens never stop counting."] },
        ],
      }),
      npc('skyrend.astronomer', 'an astronomer', -10, -30, 'starcounter', [
        "I've counted the stars since I was a girl. There are fewer every year, and it goes faster and faster. I'm worried.",
      ], {
        react: [
          { when: 'skyrend:lamps', lines: ['This is my new star map, number 301. It has eight more lights than the last one! That has never happened before.', "I know, I know, they're only the lamps you lit on the poles. I counted them anyway. It made me so happy!"] },
          { when: 'skyrend:oil', lines: ['Light the seven lamps round the edge first, then the big one in the middle. You have two and a half minutes, so fly fast!'] },
        ],
      }),
      npc('skyrend.roost_keeper', 'a roost-keeper', 30, 20, 'cowboy_male', [
        "I look after the Ewamon that sleep on these cliffs. You'll always find Scalewisp here, and Glacifang when it's dark.",
        'I can teach a new move to any Ewamon that can fly or fight. It costs 3,000 for each move.',
      ], {
        tutor: ['Brave Bird', 'Sky Pierce', 'Dragon Rush', 'Double Edge'],
        react: [
          { when: 'skyrend:downwind', lines: ["You were faster than me! I've told everybody that it was because of the bird. That's not true. You're just really good.", 'I still teach moves, for 3,000 each.'] },
          { when: 'skyrend:lamps', lines: ['My best time round the bells is forty-one seconds. Nobody heard me, because the bells still had socks on. Can you beat me?', 'I still teach moves, too. It costs 3,000 for each move, for any Ewamon that can fly or fight.'] },
          { when: 'skyrend:wool', lines: ['The bird is ready for you! Go to the perch next to me when you want to fly up to the bells.', "You fly much faster with the wind behind you. It turns every seven seconds. If it's against you, fly across it, or go higher."] },
        ],
      }),
      npc('skyrend.pilgrim', 'a Warden pilgrim', -20, 20, 'kimono_male', [
        "I came here to visit the Wardens. They've counted the stars for three hundred years, and the Dexes were their idea. Wynn built them.",
      ], {
        react: [
          { when: 'skyrend:lamps', lines: ["I came up here because it was so quiet. Now there are bells and lamps, and I love it! I'm staying another month."] },
          { when: 'skyrend:bells', lines: ["I've been here for nine weeks. The bells had socks on, so I thought they were hats!"] },
        ],
      }),
    ],
    trainers: [],
    items: [it('sk1', 18, -18, 'hyper_potion', 2), it('sk2', -34, -34, 'full_heal', 2)],
    lore: [
      lo('lore_skyrend_charts', 24, -26, 'Three Hundred Star Maps', [
        'The Wardens have drawn a map of the night sky every year, for three hundred years. All those maps are kept here.',
        'Every map has fewer stars than the one before it. That is how we know that the world is slowly fading.',
        'Since the Office of Provision began, forty-one years ago, the stars have been disappearing much faster.',
      ]),
      lo('lore_skyrend_emblem', 16, -24, 'The Sign of the Wardens', [
        'The Wardens keep the records of this world. They write things down, so that nobody can forget them.',
        'Their sign is a rivet and a feather. The rivet stands for something that stays. The feather stands for something that is free.',
        'A Dex is made in the same way: it remembers an Ewamon for ever, and it does not hurt it.',
      ]),
    ],
    warps: [],
    shop: TOWN_SHOP(['mythos_orb', 'max_revive', ...stockFor('skyrend')]),
    healer: true,
    gym: 'draco_gym',
    storyRole: { 1: null, 2: null, 3: 'The star-counts; the Wardens explained; the Ascend Badge as judgement.' },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.16 ascent_route ─────────────────────────
  {
    id: 'ascent_route',
    name: 'The Ascent',
    kind: 'route',
    biome: 'sky',
    type: 'Dragon',
    palette: 'sky_ascent',
    layoutSeed: 0x4d1e0010,
    signature: 'glacier_melt',
    spawn: { x: -92, z: 0 },
    links: { w: 'skyrend', e: 'eclipse_shrine' },
    gate: 'anvil',
    encounterTable: 'enc_ascent_route',
    npcs: [
      npc('ascent_route.guide', 'a mountain guide', -60, 10, 'cowboy_male', [
        "Budwing live in the meadows here, and Blizzhowl come out at night. Heal your team before you battle a Serpyre: they're strong!",
      ]),
      npc('ascent_route.hermit', 'a hermit', 30, -50, 'old_classy_male', [
        "I came to live up here because I wanted everybody to forget me. It didn't work. People climb the whole mountain just to look at me!",
      ], {
        react: [{ when: 'act3_started', lines: ["Varn wants a world where nobody has to remember anybody. I tried that up here, all alone. Believe me, it's awful."] }],
      }),
      npc('ascent_route.cirque_watcher', 'a cirque-watcher', -70, -70, 'kimono_male', [
        'People cut every step of this path by hand, long ago. They started right here. Nobody knows their names any more.',
      ], {
        react: [{ when: 'holds_loosed', lines: ["There's something huge up here now! When a climber knocks a stone loose, it picks it up and puts it back in its place."] }],
      }),
    ],
    trainers: [
      doubles(tr('ascent_route.tamer', 'Dragon-Tamer Vir', -20, 40, 'knight_golden_male', [['rexaloft', 48], ['florasage', 49], ['abyssrake', 49]], ['You climbed all the way up here? Well done! Do you still have the energy for a double battle?'], 2600)),
      tr('ascent_route.warden_pilgrim', 'Warden Pilgrim Signe', 50, 30, 'kimono_male', [['dunescale', 49], ['blizzraak', 49], ['galeforth', 49]], ["I'm walking to the Eclipse Shrine, just like you. Let's battle on the way, that keeps us warm!"], 2600),
    ],
    items: [it('ac1', 30, 70, 'full_heal', 3), it('ac2', -60, 80, 'revive', 2)],
    lore: [
      lo('lore_ascent_thin_air', 70, -30, 'Why It Is So Quiet Up Here', [
        'Hardly anybody has ever lived on this mountain. There is not much here to remember, so it has always been a quiet place.',
        'The Office has never taken any Ewamon from the Ascent. This is simply what the mountain is like.',
        'A place that the Office has emptied looks very different. There everything is grey, even the leaves.',
      ]),
      lo('lore_ascent_cirque', -86, -86, 'The Oldest Steps', [
        'People cut these steps into the rock by hand. That was so long ago that they did not even have a word for it yet.',
        'The legendary Ewamon Titanox is the memory of that work: the very first thing that anybody ever did.',
        'Nobody alive has ever seen Titanox. If it ever comes back, it will be here.',
      ]),
    ],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: { 1: null, 2: null, 3: 'The climb; Titanox, the first deed, in the cirque after the Spire (§7).' },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.17 solenne ─────────────────────────
  {
    id: 'solenne',
    name: 'Solenne, the Sun-City',
    kind: 'town',
    biome: 'capital',
    type: null,
    palette: 'capital_solenne',
    layoutSeed: 0x4d1e0011,
    signature: 'provision_hall',
    spawn: { x: -50, z: 0 },
    links: { w: 'eclipse_shrine', n: 'celestial_spire' },
    gate: 'ascend',
    encounterTable: 'enc_solenne',
    npcs: [
      npc('solenne.comptroller_varn', 'Comptroller Odile Varn', -3.5, -22.5, 'old_classy_female', [
        'I do not ask you to trust me. I only ask you to read our book, and then to think about it.',
        'I have something important to tell the whole city today. Please stay and listen.',
      ], { when: 'badge:ascend', until: 'act3_started' }),
      npc('solenne.clerk_of_hall', 'the Clerk of the Hall', -8, -22, 'suit_male', ["The Office's book is in this hall. Everybody may read it, but nobody ever does. I've stood next to it for years, and I'm quite bored."], {
        react: [
          { when: 'name_held', lines: ['Solenne! This city is called Solenne! I said it to the doorman four times, and he said it back to me four times!'] },
          { when: 'saw_capital_thinning', lines: ["I still can't remember what this city is called. I've lived here for fifty years! Please go to Warden Kirei, in the League Hall."] },
        ],
      }),
      npc('solenne.bursar_quill', 'Bursar Elias Quill', 3.5, -22.5, 'suit_male', ["I've added a new column to our book. It shows which Ewamon are saved in a Dex, and who saved them.", "When people can read what something costs, they talk about it first. They have already argued about it twice today. I'm so glad!"], { when: 'name_held' }),
      npc('solenne.hospital_nurse', 'a nurse at the Provision Hospital', 34, 20, 'doctor_female_young', [
        "This is the hospital of the Office. In twenty years, we've never run out of medicine. I never asked where it comes from.",
      ], {
        react: [{ when: 'sable_turned', lines: ["The Wardens pay for Teo's bed now, not the Office. I haven't told him yet. He's only twelve, and he has enough to worry about."] }],
      }),
      npc('solenne.granary_clerk', 'a granary clerk', -30, 20, 'casual_male', [
        "I work with the grain. We've had eleven bad harvests since the Grey Year, and nobody went hungry. I just wish I knew what it cost.",
      ]),
    ],
    trainers: [],
    items: [it('so1', 40, -40, 'max_revive'), it('so2', -40, 40, 'star_piece')],
    lore: [
      lo('lore_solenne_greyyear', -14, -36, 'The Grey Year', [
        'Forty-one years ago nothing would grow, and four thousand one hundred people starved. All their names are on this wall.',
        "A clerk, Oswin Marle, wrote: 'I put a wild Ewamon under the great lens, and the next morning my grain sacks were full. I will do it again.'",
        'That is how he saved this city, and how the Office of Provision began. He also wrote down every Ewamon he took. The Office still does.',
      ]),
      lo('lore_solenne_lectern', -7, -20, "The Office's Book", [
        'In this book the Office writes down everything it has made for the towns, and which wild Ewamon it used for that.',
        'Everybody may read it. But the costs are written in old signs, and almost nobody can read those.',
        'A Dex uses the same signs. If you have one, you can read the whole book.',
      ]),
    ],
    warps: [],
    shop: TOWN_SHOP(['mythos_orb', 'max_potion', 'full_restore', 'max_revive', 'max_ether', 'rarecandy', ...stockFor('solenne')]),
    healer: true,
    gym: null,
    storyRole: {
      1: null,
      2: null,
      3: 'The Provision Hall and its lectern; the Permanence notice; the league; the city that forgets its own name for a day and gets it back.',
    },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.18 eclipse_shrine ─────────────────────────
  {
    id: 'eclipse_shrine',
    name: 'The Eclipse Shrine',
    kind: 'story',
    biome: 'shrine',
    type: 'Cosmic',
    palette: 'shrine_eclipse',
    layoutSeed: 0x4d1e0012,
    signature: 'altar_stone',
    spawn: { x: -70, z: 0 },
    links: { w: 'ascent_route', e: 'solenne' },
    gate: 'ascend',
    encounterTable: 'enc_eclipse_shrine',
    npcs: [
      npc('eclipse_shrine.shrinekeeper', 'the Shrinekeeper', 0, -60, 'kimono_male', ["Come back when you're the Champion and have caught a hundred Ewamon. Then Noxmyth may show itself to you."], {
        when: 'badge:ascend',
        react: [{ when: 'mythical_night', lines: ["Noxmyth came! For the first time in three hundred years, and it came to you! I'll never forget that night."] }],
      }),
      npc('eclipse_shrine.night_warden', 'a night-warden', -30, -20, 'ninja_male', [
        'Look up! Above this shrine you can still see all the stars from three hundred years ago. Everywhere else, many of them are gone.',
      ]),
      npc('eclipse_shrine.pilgrim', 'a pilgrim', 30, 20, 'kimono_male', [
        'After dark there are malice and Devourest here. They like it when people are sad, so I tell them jokes. It really helps!',
      ]),
    ],
    trainers: [],
    items: [it('es1', -40, 40, 'hyper_potion', 2), it('es2', 50, -30, 'revive')],
    lore: [
      lo('lore_eclipse_firstnight', 6, -66, 'The Shrine of the First Night', [
        'This shrine was built for Noxmyth, the memory of the very first night. It is one of the oldest Ewamon in the world.',
        'Noxmyth is a Cosmic and Dark type. Nobody has seen it for three hundred years.',
        'It only comes to a Champion who has caught at least a hundred Ewamon.',
      ]),
      lo('lore_eclipse_oldsky', -50, 50, 'The Sky of Three Hundred Years Ago', [
        'Look up. Above this shrine you can still see every star that was there three hundred years ago.',
        'Then go to Skyrend and look up again. Many of those stars are gone there.',
        'The world is slowly being forgotten. Here you can see how much is already missing.',
      ]),
    ],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: {
      1: null,
      2: null,
      3: "The Wardens' oldest shrine; where the first night was first counted; where Noxmyth comes to a holder with a hundred witnessed.",
    },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.19 umbral_observatory ─────────────────────────
  {
    id: 'umbral_observatory',
    name: 'Umbral Observatory',
    kind: 'story',
    biome: 'vesper',
    type: 'Ghost',
    palette: 'vesper_observatory',
    layoutSeed: 0x4d1e0013,
    signature: 'great_lens',
    spawn: { x: 0, z: 70 },
    links: { s: 'vesperveil' },
    gate: 'wraith',
    encounterTable: 'enc_umbral_observatory',
    npcs: [
      npc('umbral_observatory.bursar_quill', 'Bursar Elias Quill', 0, 40, 'suit_male', ['Please be careful with the ink. One drop in the wrong place, and people will read a wrong number in our book.'], {
        when: 'observatory_open',
        until: 'name_held',
        react: [
          { when: 'holds_loosed', lines: ["There is an enormous Ewamon at the great lens. We didn't bring it here. I have checked our book twice."] },
          { when: 'spire_confronted', lines: ["The Comptroller could not take the world's true name. She asked me who else knows it. I keep the book, and even I don't know."] },
        ],
      }),
      npc('umbral_observatory.comptroller_varn', 'Comptroller Odile Varn', 0, -50, 'old_classy_female', ['Please, go on reading. Hardly anybody ever opens this book, and I would like to know what you think of it.'], {
        when: 'saw_holding',
        until: 'act3_started',
        react: [
          { when: 'colour:umbral_observatory', lines: ['Good day. My name is Odile Varn. I say all of the names out loud every morning, and I have not missed one yet.'] },
          { when: 'sable_turned', lines: ['Sable has quit. They left their badge on our book. I will let it lie there, because this should not be forgotten.'] },
        ],
      }),
      npc('umbral_observatory.sable', 'Sable', 10, -44, 'casual2_male', ['You go on without me. I want to read what else I helped them do.'], { when: 'ledger_read', until: 'escorted_out' }),
      npc('umbral_observatory.assessor_reeve', 'Assessor Tamsin Reeve', -10, 0, 'doctor_female_young', ['The door is over there! I was supposed to throw you out, but you beat me. So take your time.'], {
        when: 'sable_turned',
        react: [
          { when: 'colour:umbral_observatory', lines: ["Look how green it is here! I've worked in this place for years, and I never knew we had such lovely trees.", "I still ask people before we take any wild Ewamon. If they say no, we don't do it."] },
          { when: 'new_column', lines: ['We have a new rule: before we take any wild Ewamon, I go and ask the people who live there. Nobody ever did that before. I like it!'] },
        ],
      }),
      npc('umbral_observatory.aonred_keeper', 'a lens-technician', 40, -20, 'casual2_female', [
        'Sometimes a Darkone turns into an Aonred or a Darkyon under our lens. We let those go. You can meet them outside at night.',
      ], {
        react: [{ when: 'colour:umbral_observatory', lines: ["In the evening we look at the stars through the great lens. I've worked with it for years, and I had no idea you could do that!", 'You can still meet an Aonred or a Darkyon outside at night.'] }],
      }),
    ],
    trainers: [
      tr('sable_observatory', 'Sable', 10, -40, 'casual2_male', [['caldermole', 37], ['glimmereen', 36], ['bogmaw', 37], ['murmink', 37], ['ignispectre', 38]], ["Please don't hold back. I don't deserve it."], 2500, null),
      majinBand(tr('reeve_observatory', 'Assessor Tamsin Reeve', -10, 4, 'doctor_female_young', [['chrysotox', 35], ['fedoraith', 36], ['toxshade', 36], ['glaciarm', 35], ['aonred', 39]], ['The door is right behind me. So come on, show me what you can do!'], 2500, null)),
    ],
    items: [it('uo1', -40, 40, 'dusk_orb', 2), it('uo2', 50, 50, 'phantom_orb', 2)],
    lore: [
      lo('lore_observatory_form', -6, -56, 'How the Great Lens Works', [
        'We put a wild Ewamon under this lens, and it comes apart. Then we say out loud what the world should remember instead.',
        'That can be a harbour, or two hundred sacks of grain. The next morning it is there, and people think it was always there.',
        'First we read out which Ewamon we have taken. That is a rule of Oswin Marle, who started the Office, and we always follow it.',
      ]),
      lo('lore_observatory_ledger_line', 6, -56, "A Page from the Office's Book", [
        'What we made, three years ago: we saved sixty-one miners in Marrowdig and repaired their mine.',
        'What it cost: wild Ewamon from Mire Route. 22 Seedrift, 31 Mossling, 4 Bloomsprite, 19 Smellduck and 9 Resilian.',
        '(The second part is written in old signs. You can only read it because your Dex uses them, too.)',
      ]),
    ],
    warps: [{ id: 'umbral_observatory.stair', x: 0, z: 30, toX: 0, toZ: -40, label: 'The stair to the lens room' }],
    shop: null,
    healer: false,
    gym: null,
    storyRole: {
      1: null,
      2: "The holding, the ledger, Sable's turn, the escort out.",
      3: 'Necrion, the first name kept, at the great lens after the Spire (gate flag:holds_loosed, §7).',
    },
    harvestState: 'harvested',
  },

  // ───────────────────────── 6.20 celestial_spire ─────────────────────────
  {
    id: 'celestial_spire',
    name: 'The Celestial Spire',
    kind: 'story',
    biome: 'shrine',
    type: 'Cosmic',
    palette: 'shrine_spire',
    layoutSeed: 0x4d1e0014,
    signature: 'top_step',
    spawn: { x: 0, z: 70 },
    links: { s: 'solenne' },
    gate: 'ascend',
    encounterTable: 'enc_celestial_spire',
    npcs: [
      npc('celestial_spire.comptroller_varn', 'Comptroller Odile Varn', 0, -60, 'old_classy_female', ['Please go back down. I would rather do this alone.', "I'm doing this so that nobody ever has to go hungry again."], {
        when: 'act3_started',
        until: 'spire_confronted',
      }),
      npc('celestial_spire.wynn', 'Prof. Wynn', -10, -50, 'old_classy_female', ["Varn left her lens behind, and it doesn't work any more. I'm not touching it. I used to work with lenses like that, and I'm ashamed of it."], {
        when: 'spire_confronted',
        react: [{ when: 'mythical_morning', lines: ["You have Lumyth, the memory of the first morning! When I gave you that Dex, you had one single Ewamon. I'm so proud of you."] }],
      }),
      npc('celestial_spire.sable', 'Sable', 10, -50, 'casual2_male', [
        "Teo can leave the hospital in the spring! He isn't cured, but he's much better. The Wardens pay for it, and they want nothing back.",
      ], { when: 'spire_confronted' }),
      npc('celestial_spire.keeper', 'the Spire-keeper', -30, 30, 'kimono_male', [
        'Lumyth was seen here once, three hundred years ago. Catch 120 Ewamon and get Noxmyth first, and then it may come to you.',
      ]),
    ],
    trainers: [
      majinBand(tr('varn_spire', 'Comptroller Odile Varn', 0, -56, 'old_classy_female', [['velvetomb', 47], ['necrogeist', 50], ['glaciarm', 46], ['rivetalon', 48], ['aonred', 50]], ["I'm sorry that it has to be a battle. But I won't hold back."], 6000, null)),
    ],
    items: [it('cs1', 40, 30, 'max_revive'), it('cs2', -50, 40, 'full_restore')],
    lore: [
      lo('lore_spire_firstmorning', 6, -66, 'The Place of the First Morning', [
        'Lumyth is the memory of the very first morning, when there was light for the first time. It is a Cosmic and Psychic type.',
        'The Wardens saw it here once, three hundred years ago. Nobody has seen it since.',
        'It only comes to a trainer who already has Noxmyth and who has caught at least 120 Ewamon.',
      ]),
      lo('lore_spire_vigil', 30, 50, 'The Watch on the Spire', [
        'The Wardens come up here to count the stars. From this high up you can see all of them.',
        'They do not pray here. They write down what they see, so that it cannot be forgotten.',
        'You are welcome to sit down and count with them. It takes all night, so bring a warm coat.',
      ]),
    ],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: {
      1: null,
      2: null,
      3: 'The Permanence withdrawal; where the first morning was first counted; where Lumyth comes to a holder with a hundred and twenty witnessed.',
    },
    harvestState: 'intact',
  },

  // ───────────────────────── 6.21 the_rift ─────────────────────────
  {
    id: 'the_rift',
    name: 'The Rift Below',
    kind: 'story',
    biome: 'rift',
    type: null,
    palette: 'rift_rift',
    layoutSeed: 0x4d1e0015,
    signature: 'the_edge',
    spawn: { x: 0, z: -70 },
    links: { n: 'marrowdig' },
    gate: 'ascend',
    encounterTable: 'enc_the_rift',
    npcs: [
      npc('the_rift.wynn', 'Prof. Wynn', -8, 50, 'old_classy_female', ["If Varn had taken the world's true name, everything would have looked like this one day. I'm so glad you stopped her."], {
        when: 'name_held',
        react: [{ when: 'leg_voidraxis', lines: ["That was Voidraxis! It's older than the world, and everybody who saw it forgot its face. But your Dex remembers it. That's incredible!"] }],
      }),
      npc('the_rift.sable', 'Sable', 8, 50, 'casual2_male', [
        "There's something huge down there. Your Dex has no idea what it is, and neither do I!",
        "Be careful at the edge, okay? But if anybody can handle that thing, it's you.",
      ], { when: 'name_held' }),
      npc('the_rift.rift_watch', 'a Warden rift-watch', -30, -30, 'ninja_male', [
        "I'm a Warden. One of us always stands guard here and looks into the dark. If anything comes out of it, we warn everybody.",
      ], { when: 'name_held' }),
    ],
    trainers: [],
    items: [it('rf1', -40, 20, 'aether_orb'), it('rf2', 50, -20, 'big_nugget')],
    lore: [
      lo('lore_rift_floor', 0, 60, 'The Edge of the World', [
        'The world ends here. There is no colour and no sound, because there is nothing here that anybody remembers.',
        'Before the very first morning, everything looked like this.',
        'Every time a place is forgotten, the world becomes a little more like the Rift. Every Ewamon in a Dex helps to stop that.',
      ]),
      lo('lore_rift_before', 0, 74, 'Voidraxis', [
        'Voidraxis is older than the world itself. It is a legendary Ewamon, a Cosmic and Dragon type.',
        'Everybody who has seen it forgot straight away what it looks like. Only a Dex can remember its face.',
        'It waits here, at the edge of the world, and it shows itself to the Champion.',
      ]),
    ],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: { 1: null, 2: null, 3: 'What Varn was buying, shown; Voidraxis at the edge after the title (§7).' },
    harvestState: 'harvested',
  },

  // ───────────────────────── Ewa Utopia (2026-12-19, `.design/ewa-utopia.md`) ─────────────────────────
  // Prof. Wynn's research reserve north of the Deepcut: one 768 m wild zone of eleven regions (`regions.ts`), shaped by
  // `data/utopiaSculpt.ts`. Optional: nothing in the story needs it.
  {
    id: 'ewa_utopia',
    name: 'Ewa Utopia',
    kind: 'wild',
    biome: 'grove',
    type: 'Normal',
    palette: 'grove_mire',
    layoutSeed: 0x4d1e0016,
    signature: 'the_reserve',
    spawn: { x: 0, z: 340 },
    links: { s: 'deepcut_route' },
    gate: 'circuit',
    // its creatures roam (data/utopia.ts `UTOPIA_TABLE`, `wildTableFor`): no grass table of the roster's fifteen
    encounterTable: null,
    npcs: [
      npc('ewa_utopia.warden', 'Reserve Warden Halvard', -12, 334, 'cowboy_female', [
        "Welcome to Ewa Utopia, Professor Wynn's nature reserve! The Office has never taken any Ewamon here, so nothing has gone grey.",
        'The Ewamon walk around freely. Some run away, some come to look at you, and some attack. So keep your eyes open!',
        'The further you go in, the stronger they get. The strongest ones live in the far north. And be careful on the bridges!',
      ]),
      npc('ewa_utopia.researcher', 'a reserve researcher', -34, 150, 'suit_male', [
        'I count the herds here for Professor Wynn. Yesterday a whole family walked over the causeway, right past me. It was wonderful!',
        "Ewamon evolve here all by themselves, out in the wild. So you can meet kinds here that you won't see on the roads.",
      ]),
      npc('ewa_utopia.camper', 'a camper at the ash camp', 240, 52, 'viking_male', [
        "Don't put your feet in that river. It's lava! I tried it with one boot, and now I only have one boot.",
      ]),
      npc('ewa_utopia.frost_guide', 'a frost guide', -198, -118, 'old_classy_male', [
        'The water runs from the glacier through the gorge, all the way to the lake. If you get lost, just follow it down.',
      ]),
      // the fan campers: each camps by the landmark of the legend they grew up on (data/utopia.ts UTOPIA_LANDMARKS)
      npc('ewa_utopia.hermit', 'Hermit Goro', 136, 270, 'kimono_male', [
        'I train inside that pod. It makes me ten times as heavy, so even standing up is hard work. I love it!',
        'There are seven star stones hidden in this reserve. They look like little orange suns. If you find all seven, you may make a wish!',
        "One of them is on the Heart Isle, in the lake. Another one is far up north, near the Starlit Grove. You'll have to find the others yourself.",
      ]),
      npc('ewa_utopia.sailor', 'Sailor Rubio', 28, 136, 'pirate_male', [
        "That lion was on the front of a famous ship. One day I'll have a ship like that, and then I'll be king of this whole lake!",
        "I've got meat on the fire and a lake full of Water types right in front of me. What more do you need?",
      ]),
      npc('ewa_utopia.noodle_chef', 'Noodle-maker Jiro', -240, -108, 'old_classy_male', [
        'I make noodles here, next to the big stone with the fox on it. Sit down and have a bowl. You look hungry!',
        'Everybody pays for one bowl. Strong trainers always pay for two, because they always eat two!',
      ]),
      npc('ewa_utopia.blade_keeper', 'Blade-keeper Shiro', 286, 96, 'ninja_male', [
        "Nobody can pull that giant sword out of the hill. At night a Hollowmane comes here to try. It wears a white mask, and it's very strong!",
        'By day you can sometimes see an Acier here. It wants the sword, too. Everybody wants that sword!',
      ]),
      npc('ewa_utopia.android_scholar', 'Dr. Vey', -80, 300, 'suit_male', [
        'I study machines that can think. This big one was good to people until it broke down. By day you may see a Vysion near it.',
        'If you treat a Cryptorb well, it becomes a Vysion. If not, it becomes an Ultraze. Those come at night, to the throne beyond the lake.',
      ]),
    ],
    trainers: [],
    items: [
      it('eu1', 150, 300, 'prism_orb'), it('eu2', -290, 70, 'revive'), it('eu3', 300, 60, 'big_nugget'),
      it('eu4', -208, -176, 'prism_orb'), it('eu5', 70, -270, 'aether_orb'),
    ],
    lore: [
      lo('lore_utopia_charter', 8, 352, 'Ewa Utopia, Nature Reserve', [
        'Prof. Wynn and the Wardens look after this land together. All Ewamon live free here.',
        'The Office of Provision has never taken any Ewamon from here, so nothing has faded. All the colours are still as they should be.',
        'You may catch Ewamon here. Please be careful with the land, and take your rubbish home.',
      ]),
      lo('lore_utopia_wynn', -5, 30, 'A Note from Prof. Wynn', [
        'I come to this island to find out how Ewamon live when nobody takes them away.',
        'They are braver here than anywhere else. They walk right up to you and look at you for a long time.',
        'You have found my favourite spot! Sit down for a while. I usually bring sandwiches.',
      ]),
    ],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: { 1: null, 2: null, 3: null },
    harvestState: 'intact',
  },
];

/** The 22 zones; Phase D10 merges each zone's Cut / Strength obstacles (data/obstacles.ts), absent where none. */
export const ZONES: readonly ZoneDef[] = BASE_ZONES.map((z) => {
  const obstacles = OBSTACLES[z.id];
  return obstacles === undefined ? z : { ...z, obstacles };
});
