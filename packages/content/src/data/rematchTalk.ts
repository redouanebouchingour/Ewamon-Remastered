/**
 * What the twelve say when you come back (.design/third-hour.md): they know what happened since. A few openings each, every one with a
 * condition over what the client already holds (story flags, the Dex, the party, how often they were beaten again), so a line is only said
 * to a save it is true for. The order in a list is the order of preference: the most particular first. `rematchOpening` takes the first one
 * that is true and was not said yet, and after that the one that was said longest ago; the trainer's authored `pre` is always in the round.
 * `closings` follow the authored `post` after a win, by how often they have been beaten again. `studied` is said as somebody comes in who was
 * not there last time: the server swapped them in to answer the player's team (server `game/rematch.ts`).
 *
 * Voices: `.design/voice.md`. One thought a line, at most `REMATCH_LINE_MAX` characters. The server never reads any of it.
 */
import type { TypeName } from '@ewa/core';
import { LEAGUE_REMATCH } from './league';
import { ROUND_FLAGS } from './windRound';

export const REMATCH_LINE_MAX = 140;

/** Everything given has to hold. */
export interface RematchWhen {
  /** all of these flags are held */
  readonly flags?: readonly string[];
  /** all of these species have been caught (with its `leg_` flag beside it: met where it woke, not bought) */
  readonly caught?: readonly string[];
  /** at least so many species on record */
  readonly dex?: number;
  /** the lead is still the partner the journey began with */
  readonly starter?: true;
  /** somebody of this type is in the party */
  readonly brings?: TypeName;
  /** nobody of any of these types is in the party */
  readonly lacks?: readonly TypeName[];
  /** beaten again at least so many times */
  readonly wins?: number;
}

export interface RematchOpening {
  /** unique within the trainer: what the client remembers as said */
  readonly id: string;
  readonly when: RematchWhen;
  readonly line: string;
}

export interface RematchTalk {
  /** = LeagueTrainer.id */
  readonly leagueId: string;
  readonly openings: readonly RematchOpening[];
  /** after the second and later wins; the first is the authored `post` */
  readonly closings: readonly string[];
  /** `{a}`: the new one with its article ("a resilithorn") */
  readonly studied: string;
}

/** What the client knows of the player as they walk up. */
export interface RematchKnown {
  readonly flags: ReadonlySet<string>;
  readonly caught: ReadonlySet<string>;
  /** the lead is of the line the journey began with, and was never caught in the wild */
  readonly leadIsStarter: boolean;
  readonly partyTypes: ReadonlySet<TypeName>;
  /** rematches won against this trainer */
  readonly wins: number;
  /** openings of this trainer already said, the longest ago first */
  readonly said: readonly string[];
}

export const REMATCH_TALK: readonly RematchTalk[] = [
  {
    leagueId: 'verdant_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: "You come here so often now that I put a chair by the door for you. Let's battle first, and I'll make tea after that." },
      { id: 'hedge', when: { flags: ['grove_reremembered'] }, line: "I walked to Mire Route to see the hedge. It's green again, and there are Ewamon in it! Thank you for bringing it back." },
      { id: 'reading', when: { flags: ['rift_seen'] }, line: "I measured the light at noon again, and it's getting stronger! For the first time in twenty years! Thank you for that." },
      { id: 'starter', when: { starter: true }, line: 'You still have your very first partner with you! Wynn caught it for you on Mire Route. Look how it has grown!' },
      { id: 'nofire', when: { lacks: ['Fire'] }, line: "You didn't bring a Fire type? That's good news for me. My Grass types are afraid of fire." },
      { id: 'second', when: { wins: 1 }, line: "You won last time, so I've been training a lot. Let's see if it helped!" },
    ],
    closings: ["You won again! I'm not even sad. I learn something new every time we battle.", 'My whole team is tired and happy. Could you water the plants by the door on your way out?'],
    studied: "I thought about how you beat me last time. That's why I have {a} on my team today!",
  },
  {
    leagueId: 'blaze_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'You again! Great! I put a second cup next to the furnace, just for you. Battle first, then tea!' },
      { id: 'laugh', when: { flags: ['leg_sunjaw'], caught: ['sunjaw'] }, line: 'You caught Sunjaw! The whole town is talking about it! They say you can hear it laugh from here. Come in, come in!' },
      { id: 'ledger', when: { flags: ['act3_started'] }, line: 'Now I know what my new forge cost. The Office took wild Ewamon for it. I still work here, but I think about them every day.' },
      { id: 'water', when: { brings: 'Water' }, line: "You brought a Water type! That's smart, because Fire is weak to it. I'll have to work hard today!" },
      { id: 'starter', when: { starter: true }, line: "You still battle with your very first partner! I love that. I've had the same hammer all my life, so I know the feeling." },
      { id: 'second', when: { wins: 1 }, line: 'Back for more? Wonderful! The forge is still hot from last time.' },
    ],
    closings: ['Ha! You beat me again! What a great battle. Thank you!', "My fire's out, so you win! Are you hungry? There's soup on the stove."],
    studied: 'You beat my best one last time, so now I have {a}! Thank you for the lesson!',
  },
  {
    leagueId: 'tidal_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: "You again. I've kept a place at the quay free for you, in case you ever buy a boat." },
      { id: 'chart', when: { flags: ['harbour_witness'] }, line: "My grandfather's old map hangs on the wall now. You caught Wraithtide, so nobody says the map is wrong any more." },
      { id: 'maelis', when: { flags: ['trainer:saltmourn.house4.guardian:beaten'] }, line: "I heard that you beat Maelis at the Tide Shrine. She is very strong, so I'm impressed." },
      { id: 'nooar', when: { lacks: ['Grass', 'Electric'] }, line: 'You have no Grass and no Electric type with you. Those are the two types that Water is weak to. Good for me.' },
      { id: 'starter', when: { starter: true }, line: "You still have your first partner with you. That's good. I wouldn't swap my first boat for a new one either." },
      { id: 'second', when: { wins: 1 }, line: "You're back. My floor has only just dried since last time." },
    ],
    closings: ['You win again. My team needs a rest, and so do I.', 'Beaten again. Well, now I have time for a walk along the quay. Thank you for the battle.'],
    studied: "I thought about our last battle for a long time. That's why I brought {a}.",
  },
  {
    leagueId: 'volt_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: "You again! I counted: you're my best customer, by far! Come on, let's go, let's go!" },
      { id: 'junction', when: { flags: ['name_held'] }, line: 'Good news! Tam is remembering his words again! He walked all the way here to tell me, three times in one day!' },
      { id: 'pylon', when: { flags: ['leg_raikitsune'], caught: ['raikitsune'] }, line: 'You caught Raikitsune! It always sent lightning into my power line on the Galvan Span. Now I lose four per cent less power!' },
      { id: 'noground', when: { lacks: ['Ground'] }, line: "You have no Ground type with you? Really? That's the only type Electric is weak to! My chances just went up!" },
      { id: 'starter', when: { starter: true }, line: "Your first partner is still with you! That's so sweet! I replace sixty per cent of my machines every year!" },
      { id: 'second', when: { wins: 1 }, line: "You're back! I've trained for thirty-one hours since last time. Yes, I counted! Let's see if it helped!" },
    ],
    closings: ['Zero Ewamon left! You beat all of them again! How are you this good?', "You blew every fuse in the building! I'm not even angry, that was amazing!"],
    studied: 'I went over our last battle eighty-four times, and the answer was always the same: bring {a}!',
  },
  {
    leagueId: 'stone_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: "You again. I put up a coat hook with your name on it. Hang up your coat and let's start." },
      { id: 'torvald', when: { flags: ['trainer:marrowdig.house4.guardian:beaten'] }, line: "Torvald told me that you beat him at the Stone Shrine. That man is as strong as an ox, so I'm impressed." },
      { id: 'lease', when: { flags: ['read_lease'] }, line: 'That contract hangs on my wall now, with the price written next to it. Everybody who works here should know it.' },
      { id: 'green', when: { brings: 'Grass' }, line: "You brought a Grass type. That's smart, because Rock is weak to it. I'll have to be quick today." },
      { id: 'starter', when: { starter: true }, line: 'You still battle with your first partner. I like people who stay loyal to their friends.' },
      { id: 'second', when: { wins: 1 }, line: 'You beat me fair and square last time. Today I want to win.' },
    ],
    closings: ['You win. Help me put these stones back on the wall, will you? Thanks.', 'That was a good battle. Shake my hand. No, the other one, this one still hurts.'],
    studied: 'You found my weak spot last time. So now I have {a}. Try it again.',
  },
  {
    leagueId: 'phantom_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'Hello again. My Ghost types always know when you are coming. They sit by the door and wait for you.' },
      { id: 'night', when: { caught: ['noxmyth'] }, line: 'You caught Noxmyth, the first night itself! My Ghost types want to know everything. Please tell us about it later.' },
      { id: 'attested', when: { flags: ['new_column'] }, line: 'I still hear the people at the Observatory. But now they talk it over first, before they take any Ewamon. That makes me happy.' },
      { id: 'guest', when: { brings: 'Ghost' }, line: 'You brought a Ghost type! How nice. Mine have already said hello to it. I think they want to be friends.' },
      { id: 'starter', when: { starter: true }, line: "You and your first partner are still together. It's lovely to see you both." },
      { id: 'second', when: { wins: 1 }, line: "There you are! I was hoping you'd come back. It was a bit lonely here without you." },
    ],
    closings: ["You won again. Don't be scared of that noise, it's only my Ghost types. They're clapping for you.", "What a lovely battle. Be careful on your way out, it's still dark in here."],
    studied: "My Ghost types remembered how you won last time. So I brought {a}. Please don't be cross with them.",
  },
  {
    leagueId: 'iron_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'You come here so often that my guards no longer ask for your name. They open the gate at once.' },
      { id: 'foundry', when: { flags: ['mythical_divided'] }, line: 'You took Kelvyre out of our old laboratory. Nobody there was kind to it. I am glad that it has a good trainer now.' },
      { id: 'oath', when: { flags: ['leg_bankaiser'], caught: ['bankaiser'] }, line: 'You caught Bankaiser, which was locked up under this town. I went to look myself. The vault is empty, and I sleep better now.' },
      { id: 'gate', when: { flags: ['siege_held'] }, line: 'This town did not turn grey, because you fought beside me at my gate. I will never forget that. Now, let us battle.' },
      { id: 'spoon', when: { lacks: ['Fire', 'Fighting', 'Ground'] }, line: 'You bring no Fire, no Fighting and no Ground type. Those are the three types that Steel is weak to. This will be hard for you.' },
      { id: 'starter', when: { starter: true }, line: 'You still fight beside your first partner. A good soldier does not leave a friend behind. Well done.' },
      { id: 'second', when: { wins: 1 }, line: 'You defeated me last time. I have thought about it every day since then. I want to try again.' },
    ],
    closings: ['I have lost again, and it was a fair fight. My soldiers watched it, and they are cheering for you.', 'That was a good battle. Go and rest now. You have earned it.'],
    studied: 'I studied our last battle. My team had a weak spot, so I have added {a}.',
  },
  {
    leagueId: 'draco_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'You are here again. I have battled many trainers, and I enjoy it most with you.' },
      { id: 'lamps', when: { flags: [ROUND_FLAGS.lamps] }, line: 'You lit the lamps on all eight bells. Now people can find their way home in the dark. Thank you.' },
      { id: 'marks', when: { flags: ['holds_held'] }, line: 'You caught Titanox, Vespera and Necrion, the three from my oldest map. I never thought that I would live to see that.' },
      { id: 'starter', when: { starter: true }, line: 'Your first partner is still beside you. That tells me more about you than any battle can.' },
      { id: 'second', when: { wins: 1 }, line: 'You defeated me last time. I have thought about that battle a great deal, and I have learned from it.' },
    ],
    closings: ['You win again. Please remember to rest. A good trainer also knows when to stop.', 'Well done. Before you go, enjoy the view for a moment. You can see very far from up here.'],
    studied: 'You showed me last time what my team was missing. So I went out and caught {a}.',
  },
  {
    leagueId: 'veil',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'I have filled a whole page with our battles. Today I will start a new one.' },
      { id: 'lens', when: { flags: ['leg_necrion'], caught: ['necrion'] }, line: 'You caught Necrion, the first name in the world. It is safe in your Dex now, and the Office can never use it.' },
      { id: 'attested', when: { flags: ['new_column'] }, line: "The Office's book has a new column now. It shows which Ewamon are saved. I have wanted to read that for a very long time." },
      { id: 'starter', when: { starter: true }, line: 'The very first Ewamon in your Dex is still travelling with you. I like that very much.' },
      { id: 'second', when: { wins: 1 }, line: 'Hardly anybody ever comes back to battle me again. I am glad that you did.' },
    ],
    closings: ['You win. I will write down every move, so that I can do better next time.', 'Another win for you. My list of lost battles is getting long.'],
    studied: 'I read my notes on our last battle. They told me to bring {a}.',
  },
  {
    leagueId: 'aurelia',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'You visit so often that I look forward to it now. Come in, my team is ready.' },
      { id: 'morning', when: { caught: ['lumyth'] }, line: 'You caught Lumyth, the very first morning. It is the most beautiful Ewamon I have ever seen.' },
      { id: 'hedge', when: { flags: ['grove_reremembered'] }, line: 'I keep a list of every place that has not gone grey. Thanks to you, Mire Route is back on it. That never happened before.' },
      { id: 'teo', when: { flags: ['sable_turned'] }, line: "Sable's little brother Teo is eating well again. I pay for his hospital bed now, and I am glad that I can help." },
      { id: 'starter', when: { starter: true }, line: 'You started with one partner, and it is still with you. You take good care of your friends.' },
      { id: 'second', when: { wins: 1 }, line: 'You came back! Let us find out how much we have both learned since last time.' },
    ],
    closings: ['You win again. Do not worry about my team. They only need some rest.', 'That was lovely, even though I lost. Thank you.'],
    studied: 'Last time you found the gap in my team. I have filled it with {a}.',
  },
  {
    leagueId: 'kirei',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'You have battled me more often than anybody else, and I still enjoy it every time.' },
      { id: 'word', when: { flags: ['leg_vespera'], caught: ['vespera'] }, line: 'You caught Vespera, the first word that anybody ever spoke. I would love to hear its voice one day.' },
      { id: 'eleven', when: { dex: 100 }, line: 'There are twelve Dexes, and I check them all. Yours has more kinds of Ewamon in it than the other eleven together.' },
      { id: 'name', when: { flags: ['name_held'] }, line: "You know the world's true name now, and so does your Dex. Nobody can take it any more. I sleep much better." },
      { id: 'starter', when: { starter: true }, line: 'Your very first partner is still with you. In the records of the other Dexes I have never seen that.' },
      { id: 'second', when: { wins: 1 }, line: 'I have thought a lot about our last battle. I know now what I did wrong. Shall we start?' },
    ],
    closings: ['I told you every move, and I still lost. You are very good at this.', 'You win again. I will add it to your record. That record is getting long.'],
    studied: 'I looked at our last battles, and I saw what I was missing: {a}.',
  },
  {
    leagueId: 'zeon',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'I bought a second chair for this room, because you come so often. We can sit down after the battle.' },
      { id: 'rift', when: { flags: ['leg_voidraxis'], caught: ['voidraxis'] }, line: 'You caught Voidraxis, down in the Rift! I went there once, but I was too scared to go to the edge. What was it like?' },
      { id: 'name', when: { flags: ['name_held'] }, line: "I'm so glad that you know the world's true name too. For nineteen years I was afraid that I would forget it." },
      { id: 'starter', when: { starter: true }, line: "You still have your very first partner with you! In all my years here I've hardly ever seen that." },
      { id: 'second', when: { wins: 1 }, line: "You came back! I was just making tea, but that can wait. Let's battle!" },
    ],
    closings: ["You win again! That was the best hour I've had in weeks.", "Beaten again! I'd be sad if it wasn't so much fun. Same time tomorrow?"],
    studied: "I've had some time to think about our last battle. This is {a}, and I'm really happy with it!",
  },
];

const talkById: ReadonlyMap<string, RematchTalk> = new Map(REMATCH_TALK.map((t) => [t.leagueId, t]));

/** Whether everything in `w` is true for this player. */
export function rematchHolds(w: RematchWhen, k: RematchKnown): boolean {
  if (w.flags !== undefined && !w.flags.every((f) => k.flags.has(f))) return false;
  if (w.caught !== undefined && !w.caught.every((s) => k.caught.has(s))) return false;
  if (w.dex !== undefined && k.caught.size < w.dex) return false;
  if (w.starter === true && !k.leadIsStarter) return false;
  if (w.brings !== undefined && !k.partyTypes.has(w.brings)) return false;
  // an empty party (not loaded yet) lacks nothing
  if (w.lacks !== undefined && (k.partyTypes.size === 0 || w.lacks.some((t) => k.partyTypes.has(t)))) return false;
  return w.wins === undefined || k.wins >= w.wins;
}

/** What this trainer opens a rematch with now; null for an id that has none. */
export function rematchOpening(leagueId: string, k: RematchKnown): RematchOpening | null {
  const row = LEAGUE_REMATCH.find((r) => r.leagueId === leagueId);
  if (row === undefined) return null;
  const all: readonly RematchOpening[] = [...(talkById.get(leagueId)?.openings ?? []).filter((o) => rematchHolds(o.when, k)), { id: 'pre', when: {}, line: row.pre[0]! }];
  const fresh = all.find((o) => !k.said.includes(o.id));
  if (fresh !== undefined) return fresh;
  return [...all].sort((a, b) => k.said.lastIndexOf(a.id) - k.said.lastIndexOf(b.id))[0]!;
}

/** What they say when beaten again; `wins`: how often that had happened before this fight. */
export function rematchClosing(leagueId: string, wins: number): string | null {
  const row = LEAGUE_REMATCH.find((r) => r.leagueId === leagueId);
  if (row === undefined) return null;
  const all = [row.post[0]!, ...(talkById.get(leagueId)?.closings ?? [])];
  return all[Math.max(0, Math.floor(wins)) % all.length]!;
}

/** Their word for the one they put in; people say a kind without its capital, the way one talks about a fox. */
export function rematchStudied(leagueId: string, speciesName: string): string | null {
  const line = talkById.get(leagueId)?.studied;
  const name = speciesName.toLowerCase();
  return line === undefined ? null : line.replace('{a}', `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`);
}
