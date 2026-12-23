/**
 * The scene gate (SPEC §3.23), run by `validate` and the tests: every id a scene names exists, its story lines are all spoken once
 * and in order, its words fit, its actions stay inside their shots. Returns the errors as sentences; [] = sound.
 */
import type { StoryBeat, ZoneId } from '../types';
import { compilePart, estimateLineMs, lineText } from './compile';
import { CREATURE_CLIPS, PERSON_CLIPS, SCENE_FX } from './types';
import type { SceneDef, SceneLine, ScenePart, Spot } from './types';

export interface SceneCheckContext {
  readonly beats: readonly Pick<StoryBeat, 'id' | 'zoneId' | 'lines' | 'after'>[];
  readonly species: ReadonlySet<string>;
  readonly looks: ReadonlySet<string>;
  readonly leagueIds: ReadonlySet<string>;
  readonly npcs: (zone: ZoneId) => ReadonlySet<string>;
  /** the NPCs of every zone: somebody may turn up away from home */
  readonly everyNpc: ReadonlySet<string>;
  /** the audio manifest's sound and theme ids */
  readonly sounds: ReadonlySet<string>;
  readonly themes: ReadonlySet<string>;
  /** set pieces of `public/scene-models/` and their parts */
  readonly props: ReadonlyMap<string, ReadonlySet<string>>;
}

export const RECAP_MAX = 200;
export const LINE_MAX = 140;
/** The longest a scene may run (ms), by size. */
export const SCENE_MAX_MS: Readonly<Record<SceneDef['size'], number>> = { film: 300_000, scene: 75_000, talk: 90_000, reveal: 20_000, entrance: 25_000 };

/** A beat's stage direction: played, never spoken. */
export const isDirection = (line: string): boolean => line.startsWith('(') && line.endsWith(')');

export function sceneErrors(scenes: readonly SceneDef[], c: SceneCheckContext): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const s of scenes) {
    const err = (m: string): void => void errors.push(`scene ${s.id}: ${m}`);
    if (seen.has(s.id)) err('the id is used twice');
    seen.add(s.id);
    if (!/^[a-z0-9_]{2,40}$/.test(s.id)) err('the id is not lower snake case of 2 to 40 characters');
    if (s.recap.length === 0 || s.recap.length > RECAP_MAX) err(`the recap has ${s.recap.length} characters (1 to ${RECAP_MAX})`);
    const beat = s.beatId === undefined ? null : (c.beats.find((b) => b.id === s.beatId) ?? null);
    if (s.beatId !== undefined && beat === null) { err(`no beat ${s.beatId}`); continue; }
    if (s.parts.length === 0) err('it has no parts');
    let ms = 0;
    const spoken: SceneLine[] = [];
    s.parts.forEach((p, i) => {
      partErrors(p, beat, c, (m) => err(`part ${i + 1}: ${m}`));
      for (const shot of p.shots) spoken.push(...(shot.say ?? []));
      try {
        for (const shot of p.shots) for (const l of shot.say ?? []) if (l.text !== undefined && lineText(l, beat).length > LINE_MAX) err(`a line of ${l.text.length} characters (at most ${LINE_MAX})`);
        ms += compilePart(p, { beat }).totalMs;
      } catch (e) {
        err((e as Error).message);
      }
    });
    if (ms > SCENE_MAX_MS[s.size]) err(`it runs ${Math.round(ms / 1000)} s (a ${s.size} at most ${SCENE_MAX_MS[s.size] / 1000} s)`);
    if (beat !== null) {
      const after = s.phase === 'after';
      const from = after ? beat.after : beat.lines;
      const said = spoken.map((l) => (after ? l.after : l.beat)).filter((n): n is number => n !== undefined);
      const want = from.map((l, n) => (isDirection(l) ? -1 : n)).filter((n) => n >= 0);
      if (said.join() !== want.join()) err(`it speaks lines [${said.join(', ')}] of its beat, not [${want.join(', ')}]`);
    }
  }
  return errors;
}

function partErrors(p: ScenePart, beat: { readonly lines: readonly string[]; readonly after: readonly string[] } | null, c: SceneCheckContext, err: (m: string) => void): void {
  const cast = new Map(p.cast.map((m) => [m.id, m]));
  if (cast.size !== p.cast.length) err('two of the cast share an id');
  if (p.shots.length === 0) err('it has no shots');
  if (p.anchor.kind === 'npc' && (p.zoneId === null || !c.npcs(p.zoneId).has(p.anchor.id))) err(`no NPC ${p.anchor.id} in ${p.zoneId ?? 'no zone'}`);
  if (p.zoneId === null && p.anchor.kind !== 'player') err('a part without a zone stands where the player does');
  if (p.anchor.kind === 'static' && !c.species.has(p.anchor.species)) err(`no legendary ${p.anchor.species}`);
  if (p.anchor.kind === 'hall' && !c.leagueIds.has(p.anchor.leagueId)) err(`no league trainer ${p.anchor.leagueId}`);
  let bodies = 0;
  for (const m of p.cast) {
    bodies += m.kind === 'crowd' ? m.count : m.kind === 'person' ? 1 : 0;
    if (m.kind === 'person' && m.look === undefined && m.npc === undefined) err(`${m.id} has neither an npc nor a look`);
    if (m.kind === 'person' && m.look !== undefined && m.npc !== undefined) err(`${m.id} is an NPC: the look is the game's, not the scene's`);
    if (m.kind === 'person' && m.look !== undefined && !c.looks.has(m.look)) err(`${m.id} wears the unknown look ${m.look}`);
    if (m.kind === 'person' && m.npc !== undefined && !c.everyNpc.has(m.npc) && !c.leagueIds.has(m.npc)) err(`${m.id} stands in for the unknown NPC ${m.npc}`);
    if (m.kind === 'crowd') for (const l of m.looks) if (!c.looks.has(l)) err(`the crowd ${m.id} wears the unknown look ${l}`);
    if (m.kind === 'creature' && !c.species.has(m.species)) err(`${m.id} is the unknown species ${m.species}`);
  }
  for (const m of p.cast) {
    if (m.kind !== 'prop') continue;
    if (!c.props.has(m.model)) err(`${m.id} is the unknown set piece ${m.model}`);
    if (m.held !== undefined && cast.get(m.held.by)?.kind !== 'person' && cast.get(m.held.by)?.kind !== 'player') err(`${m.id} is held by ${m.held.by}, who has no hands`);
    if (m.on !== undefined) {
      const under = cast.get(m.on.prop);
      if (under?.kind !== 'prop' || c.props.get(under.model)?.has(m.on.part) !== true) err(`${m.id} lies on ${m.on.prop}.${m.on.part}, which is not there`);
    }
  }
  if (bodies > 28) err(`${bodies} people (at most 28: the actor pool holds the zone's own too)`);
  // a crowd's people are `<crowd>_<n>`
  const seated = new Set(p.cast.flatMap((m) => (m.kind === 'crowd' ? Array.from({ length: m.count }, (_, i) => `${m.id}_${i}`) : [])));
  const has = (id: string, what: string): void => { if (!cast.has(id) && !seated.has(id)) err(`${what} names ${id}, who is not in the cast`); };
  const spot = (s: Spot | null | undefined, what: string): void => { if (s !== null && s !== undefined && !Array.isArray(s)) has((s as { on: string }).on, what); };
  p.shots.forEach((s, i) => {
    const at = `shot ${i + 1}`;
    for (const cam of [s.cam.from, ...(s.cam.via ?? []), ...(s.cam.to !== undefined ? [s.cam.to] : [])]) {
      spot(cam.pos, `${at}'s camera`); spot(cam.look, `${at}'s camera`);
      if (cam.fov !== undefined && (cam.fov < 10 || cam.fov > 75)) err(`${at}: a ${cam.fov} degree lens (10 to 75)`);
    }
    if (s.cam.via !== undefined && s.cam.to === undefined) err(`${at}: a camera that passes poses needs a last one`);
    for (const l of s.say ?? []) {
      if (l.who !== null) has(l.who, `${at}'s line`);
      if (l.who === null && l.over !== true) err(`${at}: a line nobody says must be a voice over`);
      if ([l.text, l.beat, l.after].filter((x) => x !== undefined).length !== 1) err(`${at}: a line has exactly one of text, beat, after`);
    }
    const shortest = Math.max(s.ms ?? 0, (s.say ?? []).reduce((n, l) => { try { return n + estimateLineMs(lineText(l, beat)); } catch { return n; } }, 0));
    for (const a of s.do ?? []) {
      if ('who' in a) has(a.who, `${at}'s ${a.a}`);
      if (a.a === 'clip') {
        const m = cast.get(a.who);
        if (m?.kind === 'creature' && !(CREATURE_CLIPS as readonly string[]).includes(a.clip)) err(`${at}: no clip ${a.clip} for a creature`);
        if (m?.kind !== 'creature' && !(PERSON_CLIPS as readonly string[]).includes(a.clip)) err(`${at}: no clip ${a.clip} for a person`);
      }
      if ((a.a === 'sfx' || a.a === 'stinger') && !c.sounds.has(a.id)) err(`${at}: no sound ${a.id}`);
      if (a.a === 'music' && a.theme !== null && !c.themes.has(a.theme)) err(`${at}: no theme ${a.theme}`);
      if (a.a === 'fx' && !(SCENE_FX as readonly string[]).includes(a.fx)) err(`${at}: no effect ${a.fx}`);
      if (a.a === 'turn') {
        const m = cast.get(a.who);
        if (m?.kind === 'prop' && c.props.get(m.model)?.has(a.part) !== true) err(`${at}: ${a.who} has no part ${a.part}`);
      }
      if (a.a === 'grey' || a.a === 'fx' || a.a === 'look') spot(a.at, `${at}'s ${a.a}`);
      if (a.a === 'face' && typeof a.toward !== 'number') spot(a.toward, `${at}'s face`);
      if (a.line !== undefined && a.line >= (s.say?.length ?? 0)) err(`${at}: an action waits for line ${a.line + 1}, which it does not have`);
      if (a.line === undefined && a.fromEnd !== true && (a.t ?? 0) > shortest) err(`${at}: an action at ${a.t ?? 0} ms falls after its end`);
    }
  });
}
