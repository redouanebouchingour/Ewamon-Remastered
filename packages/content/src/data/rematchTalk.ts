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
      { id: 'again', when: { wins: 2 }, line: "I keep your visits in the margin beside the noon readings. That margin's full, so I've turned the book round." },
      { id: 'hedge', when: { flags: ['grove_reremembered'] }, line: "I walked out to the hedgerow with the meter. There's shade under it at noon again. I measured the shade, too." },
      { id: 'reading', when: { flags: ['rift_seen'] }, line: 'Wynn says I owe you a noon reading with your name on it. Stand in the light a moment. There. Written.' },
      { id: 'starter', when: { starter: true }, line: "That's the one Wynn raised by the Seam. It came up to my knee then. Stand it by the doorpost, I'll mark the height." },
      { id: 'nofire', when: { lacks: ['Fire'] }, line: 'I looked your team over. No Fire type in it. My roots are grateful. I went and looked a second time.' },
      { id: 'second', when: { wins: 1 }, line: "The roots are four centimetres deeper than last time. I put that down to you. Mind the third one, it's new." },
    ],
    closings: ["Held again. I'll write it beside the noon reading. Same ink.", "Down to the last root. Water them on your way out, would you? The can's by the door."],
    studied: "I measured how last time went. So there's {a} in the grove today. You know which of yours it's for.",
  },
  {
    leagueId: 'blaze_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: "You again! Good. There's a second cup by the furnace. It's been yours for a while, so thank you for using it." },
      { id: 'laugh', when: { flags: ['leg_sunjaw'], caught: ['sunjaw'] }, line: 'You caught the laugh off the caldera! I told my furnace about it. It roared. Come in, come in.' },
      { id: 'ledger', when: { flags: ['act3_started'] }, line: 'I read the ledger. Four nights and a sack of coal. Then I got up and lit the forge, same as always. Come in, you look cold.' },
      { id: 'water', when: { brings: 'Water' }, line: "You've brought Water into my forge! Thank you for not hiding it. Mind the floor, it spits." },
      { id: 'starter', when: { starter: true }, line: "Still walking in with your first partner! Good. I've had the one anvil all my life, and look at it." },
      { id: 'second', when: { wins: 1 }, line: 'I still had the coals in from last time! Thank you, that saves me half a sack. Take your coat off.' },
    ],
    closings: ['Ha! Out cold. Thank you. Nobody else makes me sweep this forge properly.', "Burned down to the grate again! Come and eat something. There's soup on the furnace."],
    studied: "You melted my best last time, so I've put {a} on the coals. Thank you for the lesson!",
  },
  {
    leagueId: 'tidal_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: "You again. I've given you your own mooring. The fee is monthly." },
      { id: 'chart', when: { flags: ['harbour_witness'] }, line: "My grandfather's chart hangs in the office now. Nobody's called it wrong since. They've called it crooked." },
      { id: 'maelis', when: { flags: ['trainer:saltmourn.house4.guardian:beaten'] }, line: "Maelis says you got past her at the Tide Shrine. She says it the way I say 'fog'." },
      { id: 'nooar', when: { lacks: ['Grass', 'Electric'] }, line: "No Grass with you, no Electric. You've put to sea without an oar. I'll wait while you think about that." },
      { id: 'starter', when: { starter: true }, line: "Still the one you started with, up in front. I've kept boats for less time. Some of them floated." },
      { id: 'second', when: { wins: 1 }, line: "Back already. I'd only just got last time out of the carpet." },
    ],
    closings: ["Sunk. Again. I'll send you the bill for the boat.", "That's the tide gone out with my whole crew in it. Lovely evening otherwise."],
    studied: "I had a think about last time. That's {a}. It had a think about you.",
  },
  {
    leagueId: 'volt_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: "You're eleven per cent of my evening load now. No, twelve, you just made me boot the third coil. Come on, come on." },
      { id: 'junction', when: { flags: ['name_held'] }, line: "Tam said 'junction' this morning. Then he said it, hang on, I've got the count, ninety-one times. Right. You. Coils are hot." },
      { id: 'pylon', when: { flags: ['leg_raikitsune'], caught: ['raikitsune'] }, line: 'Line loss on the Span fell four per cent, and I thought, who did, oh. It was on the struck pylon. You caught it.' },
      { id: 'noground', when: { lacks: ['Ground'] }, line: "Ground types in your party: zero per cent. Do you know how good that is for, no, don't change it. Keep up." },
      { id: 'starter', when: { starter: true }, line: 'Still running your first partner? Sixty per cent of my grid is spare parts. The other forty, no, forget it. Impressive.' },
      { id: 'second', when: { wins: 1 }, line: "Repeat visitors: one. That's up, hang on, a hundred per cent. You're the whole graph. Coils on." },
    ],
    closings: ["Zero per cent left. Zero! I haven't seen that since, well, since you.", "You tripped every breaker in the hall. Thirty-one of them. I'm keeping the list."],
    studied: 'I ran last time again, eighty, no, eighty-four times. Every single run says: bring {a}.',
  },
  {
    leagueId: 'stone_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'You know where the wall is. Hang your coat on the left nail. That one is yours.' },
      { id: 'torvald', when: { flags: ['trainer:marrowdig.house4.guardian:beaten'] }, line: 'Torvald at the Stone Shrine says you shifted him. Show me your palms. Hm. You did.' },
      { id: 'lease', when: { flags: ['read_lease'] }, line: 'The lease is back in its tin. I know what it says now. Give me a hand with the lid, it sticks.' },
      { id: 'green', when: { brings: 'Grass' }, line: "You've brought a Grass type. Roots split rock, given time. Hold this lamp. I'm not giving you time." },
      { id: 'starter', when: { starter: true }, line: "Same partner in front as at the start. Put your hand on its back. That's all I ever tried to build." },
      { id: 'second', when: { wins: 1 }, line: 'Four of these stones are still warm from last time. Carry that one over for me. Right. Now stand there.' },
    ],
    closings: ["Wall's down. Take that stone by your foot and put it on the pile. Thanks. That's how it goes back up.", "Good. Shake the left one. The right one's done for today."],
    studied: "You found the crack last time. I've set {a} in it. Go on. Knock.",
  },
  {
    leagueId: 'phantom_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: "Sit. That chair's yours now. When somebody else tries it, they get asked to move. I don't do the asking." },
      { id: 'night', when: { caught: ['noxmyth'] }, line: "Sit before I say it. They've stopped whispering about the first night. They say it has somebody now. They said your name." },
      { id: 'attested', when: { flags: ['new_column'] }, line: "Sit a moment. I hear them read 'attested' at night now. One of them says it very carefully. I think that's Mr Quill." },
      { id: 'guest', when: { brings: 'Ghost' }, line: "Sit, and let your Ghost sit too. It's been saying hello to everyone since the door. I think they're pleased." },
      { id: 'starter', when: { starter: true }, line: "Sit down, the two of you. You and your first partner came in together just now, and I only heard one set of footsteps." },
      { id: 'second', when: { wins: 1 }, line: 'Sit, please. They heard you on the stairs and went very quiet. Last time they talked all the way through.' },
    ],
    closings: ["They're clapping. I think that's clapping. Sit a minute before you go.", "There. Somebody's lit the candles again, and it wasn't me. Shut the door softly behind you."],
    studied: "I asked them how you did it last time. They all said the same thing, so I brought {a}. Don't be cross with them.",
  },
  {
    leagueId: 'iron_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'At ease. The watch no longer asks your name at the gate. I ordered them to stop. They had stopped already.' },
      { id: 'foundry', when: { flags: ['mythical_divided'] }, line: 'The sealed laboratory in the foundry is empty. You did not sign for what was in it. I have signed for you. Stand ready.' },
      { id: 'oath', when: { flags: ['leg_bankaiser'], caught: ['bankaiser'] }, line: 'The oath under this bastion left with you. I inspected the door afterwards. It had been closed properly. Good. Begin.' },
      { id: 'gate', when: { flags: ['siege_held'] }, line: 'You held my gate with me. Go back and open it once. Listen. Nothing. New oil. That is a door. Now, plating.' },
      { id: 'spoon', when: { lacks: ['Fire', 'Fighting', 'Ground'] }, line: 'You bring no Fire, no Fighting and no Ground. You have come to a wall of plate with a spoon. Strike anyway.' },
      { id: 'starter', when: { starter: true }, line: 'The partner you began with still stands in front. That is called keeping a post. I do not say it often. Stand to.' },
      { id: 'second', when: { wins: 1 }, line: 'You stood here once and won. I have had the spot marked on the floor. Take your place on it.' },
    ],
    closings: ['The position is lost. It was held to the last plate. The report will say so, and I will sign it.', 'You may stand down. The door behind you is open. Note how quietly.'],
    studied: 'I read the report of my last defeat. There was a gap in the line. I have posted {a} in it. Proceed.',
  },
  {
    leagueId: 'draco_gym',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'You return, and I have not finished judging. Today I shall watch what you do when the wind is mine.' },
      { id: 'lamps', when: { flags: [ROUND_FLAGS.lamps] }, line: 'You lit the eight lamps. Last night I flew home after dusk, because for once I could see where home was.' },
      { id: 'marks', when: { flags: ['holds_held'] }, line: 'Three marks stand on the oldest chart. Hands, word, name. You have met all three, so I have written the date beside them.' },
      { id: 'starter', when: { starter: true }, line: 'The partner you began with is still beside you. You know what I judge here. Half of it is answered already.' },
      { id: 'second', when: { wins: 1 }, line: 'You took the sky from me once. I have flown over that fight since. From above it was closer than you think.' },
    ],
    closings: ['The judgement is the same. The fight was another. I would remember the second part, if I were you.', 'The sky is yours until tomorrow. Look up on your way home. Most people forget to.'],
    studied: 'You showed me where I stood open. Now {a} stands there. It is only courteous to tell you.',
  },
  {
    leagueId: 'veil',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'Your column has outgrown its page, and I have given it a new one. Page 1,401.' },
      { id: 'lens', when: { flags: ['leg_necrion'], caught: ['necrion'] }, line: 'The name that sat at the great lens answers to you, and no line of the ledger ever held it. I looked on all 1,400 pages.' },
      { id: 'attested', when: { flags: ['new_column'] }, line: 'They have added one word to a book I believed finished, and I have read it nine times. ATTESTED.' },
      { id: 'starter', when: { starter: true }, line: "The first entry in your device is in Wynn's hand, and it is standing next to you. Line one." },
      { id: 'second', when: { wins: 1 }, line: 'Yours is the first page I have had to reopen in this office. Page 912.' },
    ],
    closings: ['You have struck out everything I wrote today. Six lines.', 'I am filing this under your name, where there is little room left. One more folder.'],
    studied: 'Your last win is on file, and I have read it to the end. The correction is {a}.',
  },
  {
    leagueId: 'aurelia',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'I have ruled a page for your visits, and it is filling. Forty lines to the page.' },
      { id: 'morning', when: { caught: ['lumyth'] }, line: 'The first morning is with you, and I have entered it among the things that are left. Item one.' },
      { id: 'hedge', when: { flags: ['grove_reremembered'] }, line: 'A road has moved from the other book back into mine, and I had no form for that. One, in forty-one years.' },
      { id: 'teo', when: { flags: ['sable_turned'] }, line: "Sable's brother had breakfast this morning, and then he had it again. I count those as well. Two." },
      { id: 'starter', when: { starter: true }, line: 'You were given one partner at the beginning, and I still count one. That is a full count.' },
      { id: 'second', when: { wins: 1 }, line: 'You won, you left and you came back, and I have a column for the first two only. One visitor.' },
    ],
    closings: ['Everything I brought is spent, and none of it is lost. Six down, six to mend.', 'I have counted what I have left, and then I counted again. Zero, twice.'],
    studied: 'I counted what you took from me last time, and from which side you took it. I have added one: {a}.',
  },
  {
    leagueId: 'kirei',
    openings: [
      { id: 'again', when: { wins: 2 }, line: 'I compare your visits with each other now. There is nobody else to compare them with.' },
      { id: 'word', when: { flags: ['leg_vespera'], caught: ['vespera'] }, line: 'I listened to the Span before you went there and after. There is one word fewer loose on it.' },
      { id: 'eleven', when: { dex: 100 }, line: 'I laid the twelve devices side by side again. The other eleven together know fewer kinds than yours does.' },
      { id: 'name', when: { flags: ['name_held'] }, line: 'The name is held in three places, and I look in on each of them at dawn. Yours is the only one that walks about.' },
      { id: 'starter', when: { starter: true }, line: 'Your record opens with one creature, and it has just walked in with you. Of the twelve, only yours can say that.' },
      { id: 'second', when: { wins: 1 }, line: 'I read our last fight to the end, and then I read it again from your side. The second was longer.' },
    ],
    closings: ['I have both records open. This one is louder than the last, and no less true.', 'I read you every move beforehand, and you still had an answer. Nobody else has one.'],
    studied: 'I laid our last fight beside the one before it. The difference is {a}.',
  },
  {
    leagueId: 'zeon',
    openings: [
      { id: 'again', when: { wins: 2 }, line: "I bought a second chair. Nineteen years I only needed the one. Sit down afterwards. We'll see who needs it." },
      { id: 'rift', when: { flags: ['leg_voidraxis'], caught: ['voidraxis'] }, line: "You went down to the Rift and brought somebody back up. I've never got further than the door. What's the weather like?" },
      { id: 'name', when: { flags: ['name_held'] }, line: 'I said the name out loud last night, on my own in here. It sounds better since somebody else has it too.' },
      { id: 'starter', when: { starter: true }, line: "You've still got your first one with you. I tried to think who else ever came in here like that. It didn't take long." },
      { id: 'second', when: { wins: 1 }, line: "I'd just put the kettle on. It can wait. It's got used to you as well." },
    ],
    closings: ["That's the room yours again. I'll keep it dusted.", 'Well. That was the best hour I have had since the last time you came. Same time tomorrow?'],
    studied: "I've had some evenings to think about last time. This is {a}. It hasn't got a name yet, so be kind.",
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
