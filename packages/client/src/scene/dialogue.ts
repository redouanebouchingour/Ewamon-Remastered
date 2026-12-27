/**
 * SPEC §20.4.7 — NPC dialogue is content, not wire. On `interact { kind: 'npc' }` the client opens the DialogueBox
 * with the lines it computes from content and its own flags:
 *   nextStoryBeat(zone, flags)?.speaker === npcId ? beat.lines
 *   : (honor shapes the world: in the hollowed town at the highest shadow, its people's HOLLOWED_LINES)
 *   : (somebody who gave a quest speaks of it: what is still missing, or thanks once it is paid)
 *   : (the first `react` whose `when` flag is held, else NpcDef.lines)
 * Badges read as `badge:<id>` flags (the server materialises them the same way for nextStoryBeat). Pure.
 */
import { ROUND, homewardTalk, lineTalk, npcIsHere, recolourTalk, ringTalk, roundTalk, taleTalk } from '@ewa/content';
import { leagueHall, HOLLOWED_FLAG, HOLLOWED_LINES, HOLLOWED_TOWN, LEAGUE, LEAGUE_LOSS, LEAGUE_REMATCH, POSTGAME_FLAG, STORY, badgeFlag, beatDoneFlag, beatEligible, leagueRematchPay, leagueRests, leagueStoryGate, nextStoryBeat, storyBeat, zone } from '@ewa/content';
import type { BadgeId, LeagueRematch, NpcDef, StoryBeat, ZoneId } from '@ewa/content';
import type { BattleState } from '@ewa/core';
import { rematchClosing } from '@ewa/content';
import type { RematchMark } from '@ewa/protocol';
import { objectivesOf, questStatus, storyQuests } from '../data/quests';
import type { Progression } from '../state/session';

export interface DialogueLines {
  readonly speaker: string;
  readonly lines: readonly string[];
  /** the story beat the lines belong to (null for plain NPC talk) */
  readonly beatId: string | null;
  /** a word of the game's own under them (`DialogueUi.note`) */
  readonly note?: string;
}

/** The flag set story functions read: the player's flags + `badge:<id>` for every badge held. */
export function storyFlagSet(flags: readonly string[], badges: readonly BadgeId[]): ReadonlySet<string> {
  const s = new Set(flags);
  for (const b of badges) s.add(badgeFlag(b));
  return s;
}

/** Whether an NPC is present for these flags (`when` held or null, `until` not held). */
export function npcVisible(npc: Pick<NpcDef, 'when' | 'until'> & { readonly id?: string }, flags: ReadonlySet<string>): boolean {
  return npcIsHere(npc, flags);
}

export type QuestSave = Pick<Progression, 'quests' | 'questsClaimed'>;

/** What a quest giver says while their quest is open: their line, and what is still missing as a stage direction. */
function openQuestLines(npcId: string, p: QuestSave): readonly string[] | null {
  for (const q of storyQuests()) {
    if (q.giver !== npcId || q.talk === undefined) continue;
    const status = questStatus(q, p);
    if (status !== 'active') continue;
    const left = objectivesOf(q, p).filter((o) => !o.done).map((o) => (o.target > 1 ? `${o.label}, ${o.count} of ${o.target}` : o.label));
    return [q.talk.open, `(Still to do: ${left.join('. ')}.)`];
  }
  return null;
}

/** Their thanks for the last one that was paid. */
function doneQuestLines(npcId: string, p: QuestSave): readonly string[] | null {
  const q = storyQuests().filter((x) => x.giver === npcId && x.talk !== undefined && p.questsClaimed.includes(x.id)).pop();
  return q?.talk === undefined ? null : [q.talk.done];
}

export function npcDialogue(zoneId: ZoneId, npc: NpcDef, flags: ReadonlySet<string>, quests: QuestSave | null = null): DialogueLines {
  const beat = nextStoryBeat(zoneId, flags);
  if (beat !== null && beat.speaker === npc.id && beat.lines.length > 0) return { speaker: npc.name, lines: beat.lines, beatId: beat.id };
  // the walk home in Vesperveil: before what the town says in its bad week, for the server takes the step either way
  const late = homewardTalk(npc.id, flags);
  if (late !== null) return { speaker: npc.name, lines: late.lines, beatId: null };
  const hollowed = zoneId === HOLLOWED_TOWN && flags.has(HOLLOWED_FLAG) ? HOLLOWED_LINES[npc.id] : undefined;
  if (hollowed !== undefined) return { speaker: npc.name, lines: hollowed, beatId: null };
  // the bells of Skyrend: a step of their story goes before a quest that has been open for days
  const bells = zoneId === ROUND.zoneId ? roundTalk(npc.id, flags) : null;
  if (bells !== null) return { speaker: npc.name, lines: bells.lines, beatId: null };
  // the night line of Stormrook and the ring anvil of Cinderhold: the same, and each of their rows is said once
  const wire = lineTalk(npc.id, flags);
  if (wire !== null) return { speaker: npc.name, lines: wire.lines, beatId: null };
  const ring = ringTalk(npc.id, flags);
  if (ring !== null) return { speaker: npc.name, lines: ring.lines, beatId: null };
  // and so does a step of a side story (content data/tales.ts)
  const tale = taleTalk(npc.id, flags);
  if (tale !== null) return { speaker: npc.name, lines: tale.lines, beatId: null };
  // bringing the colour back: Quill's list, and Varn at the end of it (content data/recolour.ts)
  const colour = recolourTalk(npc.id, flags);
  if (colour !== null) return { speaker: npc.name, lines: colour.lines, beatId: null };
  const open = quests === null ? null : openQuestLines(npc.id, quests);
  if (open !== null) return { speaker: npc.name, lines: open, beatId: null };
  for (const r of npc.react) if (flags.has(r.when)) return { speaker: npc.name, lines: r.lines, beatId: null };
  const done = quests === null ? null : doneQuestLines(npc.id, quests);
  if (done !== null) return { speaker: npc.name, lines: done, beatId: null };
  return { speaker: npc.name, lines: npc.lines, beatId: null };
}

/** The lines a `storyBeat` message opens: `start` → the beat's lines, `complete` → its `after` lines. */
export function beatDialogue(beatId: string, phase: 'start' | 'complete', speakerName: (id: string) => string): DialogueLines | null {
  let beat: StoryBeat;
  try {
    beat = storyBeat(beatId);
  } catch (_e) {
    return null;
  }
  const lines = phase === 'start' ? beat.lines : beat.after;
  if (lines.length === 0) return null;
  return { speaker: speakerName(beat.speaker), lines, beatId: beat.id };
}

/** A league trainer as a dialogue speaker ("Mira Thornwell, Grove-Keeper of Mirevale"). */
export function leagueSpeaker(leagueId: string): string {
  const lt = LEAGUE.find((l) => l.id === leagueId);
  return lt === undefined ? leagueId.replace(/_/g, ' ') : `${lt.name}, ${lt.title}`;
}

/** Who says a beat's lines: its NPC's name in the beat's zone, or the league trainer. */
export function beatSpeaker(beat: StoryBeat): string {
  const npc = zone(beat.zoneId).npcs.find((n) => n.id === beat.speaker);
  return npc !== undefined ? npc.name : leagueSpeaker(beat.speaker);
}

/**
 * What `E` does before (or instead of) sending an interact. `dialogue` = the lines to open now; `sendOnFinish` = the
 * interact waits until the player has paged through them (a beat battle / a league challenge would otherwise cover
 * the lines at once); otherwise it is sent immediately. `beatId` = the beat the lines belong to (the server's
 * `storyBeat start` for it is then already on screen).
 */
export interface InteractPlan {
  readonly dialogue: DialogueLines | null;
  readonly sendOnFinish: boolean;
}

/** Before a rematch that pays less: this trainer was beaten again earlier in the same week (content rematchPay.ts). */
export const PRACTICE_NOTE = 'You beat them again this week already, so you get only a third of the money now.';

const SEND_NOW: InteractPlan = { dialogue: null, sendOnFinish: false };

/** §20.4.7 for an NPC: the dialogue it opens; a beat with a battle (mire_rival) sends its interact on finish. */
export function npcPlan(zoneId: ZoneId, npc: NpcDef, flags: ReadonlySet<string>, quests: QuestSave | null = null): InteractPlan {
  const d = npcDialogue(zoneId, npc, flags, quests);
  const battle = d.beatId !== null && storyBeat(d.beatId).battle !== null;
  return { dialogue: d, sendOnFinish: battle };
}

/**
 * A trainer actor. A story trainer whose beat is next (§30.4.8 rule 6: facing it fires the beat) shows the beat's
 * lines first and challenges on finish; any other trainer challenges at once (its first line is a toast, B11).
 */
export function trainerPlan(zoneId: ZoneId, trainerId: string, flags: ReadonlySet<string>): InteractPlan {
  const beat = nextStoryBeat(zoneId, flags);
  if (beat === null || beat.battle?.trainerId !== trainerId || beat.lines.length === 0) return SEND_NOW;
  return { dialogue: { speaker: beatSpeaker(beat), lines: beat.lines, beatId: beat.id }, sendOnFinish: true };
}

/** The leader tells you the rule of their hall before the fight (content `data/halls.ts`). */
function hallSaid(leagueId: string): readonly string[] {
  const h = leagueHall(leagueId);
  return h === null ? [] : [h.say];
}

/** Whether this league trainer has been beaten: a gym leader's badge held, a Warden's or the Champion's flags set. */
export function leagueBeaten(leagueId: string, flags: ReadonlySet<string>, badges: readonly BadgeId[]): boolean {
  const lt = LEAGUE.find((l) => l.id === leagueId);
  if (lt === undefined) return false;
  return lt.badge !== null ? badges.includes(lt.badge) : lt.setsFlags.length > 0 && lt.setsFlags.every((f) => flags.has(f));
}

/**
 * A league trainer, challenged where it waits in its hall (Phase A: the gym leader at its `leaderAt`, the Wardens and
 * the Champion in Solenne's league chambers). A beat the trainer speaks (grove_stone, bloom_after) runs first, exactly
 * like the server (§30.4.8 step 1). Otherwise a fight the server will accept opens the trainer's `pre` lines and
 * challenges on finish; one it will refuse is sent at once for the server's toast. The refusal rules mirror the
 * server's `leagueRefusal`: gyms — badge held, story gate, previous badge missing; Wardens — already beaten, fewer than
 * eight badges, the previous Warden not beaten; the Champion — already beaten, any Warden not beaten.
 *
 * Phase D14 post-game: once the Champion has fallen, a beaten trainer offers a rematch: `opening` (what they say to
 * this player now, `state/rematches.ts`; without it the authored `LEAGUE_REMATCH.pre`), then the challenge. `last` is when they were last beaten
 * again: within the day the server's toast says at once that they rest, and later in the same week a note says that it pays less.
 */
export function gymPlan(zoneId: ZoneId, leagueId: string, flags: ReadonlySet<string>, badges: readonly BadgeId[], opening?: string, last: number | null = null, now = Date.now()): InteractPlan {
  const beat = nextStoryBeat(zoneId, flags);
  if (beat !== null && beat.speaker === leagueId) {
    if (beat.lines.length === 0) return SEND_NOW;
    return { dialogue: { speaker: leagueSpeaker(leagueId), lines: beat.lines, beatId: beat.id }, sendOnFinish: beat.battle !== null };
  }
  const rematch = rematchOffer(leagueId, flags, badges);
  if (rematch !== null) {
    if (leagueRests(last, now)) return SEND_NOW;
    const note = leagueRematchPay(leagueId, last, now).practice ? { note: PRACTICE_NOTE } : {};
    return { dialogue: { speaker: leagueSpeaker(leagueId), lines: opening === undefined ? rematch.pre : [opening], beatId: null, ...note }, sendOnFinish: true };
  }
  const lt = LEAGUE.find((l) => l.id === leagueId);
  if (lt === undefined || lt.pre.length === 0) return SEND_NOW;
  const gate = leagueStoryGate(lt.id);
  if (gate !== null && !flags.has(gate)) return SEND_NOW;
  const beaten = (l: { readonly setsFlags: readonly string[] }): boolean => l.setsFlags.length > 0 && l.setsFlags.every((f) => flags.has(f));
  if (lt.stage === 'gym') {
    if (lt.badge === null || badges.includes(lt.badge)) return SEND_NOW;
    const prev = LEAGUE.find((l) => l.stage === 'gym' && l.order === lt.order - 1);
    if (prev?.badge != null && !badges.includes(prev.badge)) return SEND_NOW;
  } else {
    if (beaten(lt)) return SEND_NOW;
    const elites = LEAGUE.filter((l) => l.stage === 'elite');
    if (lt.stage === 'elite') {
      if (badges.length < 8) return SEND_NOW;
      const prev = elites.find((l) => l.order === lt.order - 1);
      if (prev !== undefined && !beaten(prev)) return SEND_NOW;
    } else if (elites.some((l) => !beaten(l))) return SEND_NOW;
  }
  return { dialogue: { speaker: leagueSpeaker(lt.id), lines: [...lt.pre, ...hallSaid(lt.id)], beatId: null }, sendOnFinish: true };
}

/**
 * Phase D14: the rematch this league trainer offers now — the Champion has fallen (`POSTGAME_FLAG`) and this trainer
 * is beaten (gym: its badge held; Warden / Champion: its `setsFlags`, plus the champion flag for Zeon) — else null.
 * Mirrors the server's `leagueBeaten`.
 */
export function rematchOffer(leagueId: string, flags: ReadonlySet<string>, badges: readonly BadgeId[]): LeagueRematch | null {
  if (!flags.has(POSTGAME_FLAG)) return null;
  const lt = LEAGUE.find((l) => l.id === leagueId);
  const r = LEAGUE_REMATCH.find((x) => x.leagueId === leagueId);
  if (lt === undefined || r === undefined) return null;
  if (lt.stage === 'gym') return lt.badge !== null && badges.includes(lt.badge) ? r : null;
  const need = lt.id === 'zeon' ? [...lt.setsFlags, POSTGAME_FLAG] : lt.setsFlags;
  return need.length > 0 && need.every((f) => flags.has(f)) ? r : null;
}

/**
 * Phase D14: the rematch row of this league battle, else null (a first fight). The server says that it is one (`mark`, `BattleUi.rematch`):
 * the team alone does not, since a trainer who has studied the player changes it. Its `post` is the closing for this many wins. Without a
 * mark (a replay from before there was one) the authored team is the sign.
 */
export function rematchOfBattle(state: BattleState, seat: 0 | 1, mark?: RematchMark): LeagueRematch | null {
  const side = state.sides[seat === 0 ? 1 : 0];
  if (side.kind !== 'npc' || side.trainerId === null) return null;
  const r = LEAGUE_REMATCH.find((x) => x.leagueId === side.trainerId);
  if (r === undefined) return null;
  if (mark !== undefined) return { ...r, post: [rematchClosing(r.leagueId, mark.wins) ?? r.post[0]!] };
  if (r.team.length !== side.party.length) return null;
  return r.team.every((m, i) => side.party[i]?.creature.speciesId === m.species && side.party[i]?.creature.level === m.level) ? r : null;
}

/** A won league battle: the leader's `post` lines (the concession line is post[1], bible §4.4); a rematch's own `post`. */
export function leaguePostDialogue(leagueId: string | null, rematch: LeagueRematch | null = null): DialogueLines | null {
  const lt = leagueId === null ? undefined : LEAGUE.find((l) => l.id === leagueId);
  if (lt === undefined) return null;
  const lines = rematch !== null && rematch.leagueId === lt.id ? rematch.post : lt.post;
  if (lines.length === 0) return null;
  return { speaker: leagueSpeaker(lt.id), lines, beatId: null };
}

/** What a league trainer says to somebody who lost to them. */
export function leagueLossDialogue(leagueId: string | null): DialogueLines | null {
  const line = leagueId === null ? undefined : LEAGUE_LOSS[leagueId];
  return line === undefined ? null : { speaker: leagueSpeaker(leagueId!), lines: [line], beatId: null };
}

/**
 * The HUD's story line (Act I guidance): the first beat in STORY order the player can play now ("Talk to Prof. Wynn
 * (Mirevale)"), else the next gym badge ("Challenge Mira Thornwell (Mirevale)"); null when neither is left.
 */
export function storyHint(flags: ReadonlySet<string>, badges: readonly BadgeId[]): string | null {
  for (const b of STORY) {
    if (flags.has(beatDoneFlag(b.id)) || !beatEligible(b, flags)) continue;
    return `Talk to ${beatSpeaker(b).split(',')[0]} (${zone(b.zoneId).name})`;
  }
  const gyms = LEAGUE.filter((l) => l.stage === 'gym' && l.badge !== null).sort((a, b) => a.order - b.order);
  const next = gyms.find((g) => !badges.includes(g.badge!));
  return next === undefined ? null : `Challenge ${next.name} (${zone(next.zoneId).name})`;
}
