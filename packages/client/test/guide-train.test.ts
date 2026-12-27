/**
 * Whom to train (.design/third-hour.md): before a fight the guide says one concrete thing about the player's own team, or names the wild one
 * that is missing, and leads to grass that teaches somebody of that level something. At most two sentences, and always something.
 */
import { describe, expect, it } from 'vitest';
import { BADGE_ORDER, LEAGUE, STORY, ZONES, beatDoneFlag, visitedFlag } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { CreatureInstance } from '@ewa/core';
import { CHALLENGES } from '../src/guide/champion';
import { objectiveFor } from '../src/guide/objective';
import type { Objective } from '../src/guide/objective';
import { callName, growZone, hallWord } from '../src/guide/train';
import { maxHpOf } from '../src/data/content';
import type { Progression } from '../src/state/session';
import { creature } from './fixtures';

const mon = (species: string, level: number, moves: string[] = ['Tackle'], nickname: string | null = null): CreatureInstance => {
  const c = creature(species, { level, nickname, moves: moves.map((id) => ({ id, pp: 10, ppMax: 10 })) });
  return { ...c, hp: maxHpOf(c) };
};
const STORY_DONE = STORY.flatMap((b) => [...b.set, beatDoneFlag(b.id)]);
const TITLE = [...STORY_DONE, ...LEAGUE.flatMap((l) => l.setsFlags), ...ZONES.map((z) => visitedFlag(z.id))];
const say = (flags: readonly string[], badges: number, party: CreatureInstance[], box: CreatureInstance[] = [], zoneId: ZoneId = 'solenne'): Objective =>
  objectiveFor({
    progression: { badges: BADGE_ORDER.slice(0, badges), trainerExp: 0, trainerLevel: 1, rating: 1000, dexSeen: [], dexCaught: [], dexAlpha: [], flags, quests: {}, questsClaimed: [], missions: [] } as unknown as Progression,
    inventory: { party, box }, tracked: null, zoneId, step: null,
  })!;
/** everything on the Champion's road is done but this one */
const road = (id: string): string[] => [...TITLE, ...CHALLENGES.filter((c) => c.id !== id).map((c) => c.flag)];
const zia = (party: CreatureInstance[], box: CreatureInstance[] = []): Objective => say(STORY_DONE, 3, party, box, 'stormrook');

describe('the next gym', () => {
  it('names who in the party answers it, and what that one still lacks', () => {
    const o = zia([mon('glimfin', 21), mon('mudbub', 16, ['Mud Shot'], 'Moss')]);
    expect(o).toMatchObject({ id: 'train:volt_gym', count: { value: 21, target: 22 }, place: { label: 'Tall grass' } });
    expect(o.why).toMatch(/^Moss's Ground moves are strong against all 4 of Zia's team, but it is only Lv 16\. .+ is a good place to train\.$/);
    expect(zia([mon('mudbub', 21, ['Mud Shot'])]).why).toMatch(/^Mudbub's Ground moves are strong against .+: send it out first\. One more level in the grass of .+, and you are ready\.$/);
  });

  it('knows who waits in the box: one who is ready goes before one who walks along and is not', () => {
    const box = [mon('mudbub', 24, ['Mud Shot'], 'Box')];
    expect(zia([mon('glimfin', 20)], box).why).toBe("Box is in your Box at Lv 24, and its Ground moves are strong against all 4 of Zia's team. Put it in your party and send it out first.");
    expect(zia([mon('glimfin', 20), mon('mudbub', 9, ['Mud Shot'])], box).why).toContain('Box is in your Box');
    expect(zia([mon('glimfin', 20)], [mon('mudbub', 14, ['Mud Shot'])]).why).toContain('Mudbub in your Box is only Lv 14, but its Ground moves');
  });

  it('says so when nobody has the type, high enough or not, and still leads to the leader when they are', () => {
    const low = zia([mon('glimfin', 18)]);
    expect(low.why).toMatch(/^None of your Ewamon is strong against Zia's team\. A wild .+ in the grass of .+ can help: its Ground moves are strong against every one of them\.$/);
    const fit = zia([mon('glimfin', 25)]);
    expect(fit).toMatchObject({ id: 'gym:volt_gym', place: { zoneId: 'stormrook' } });
    expect(fit.why).toMatch(/strongest Lv 25, and none of your Ewamon is strong against it\. A wild /);
    expect(zia([mon('mudbub', 25, ['Mud Shot'])]).why).toContain('Every third turn, the first hit in her hall is much stronger. Badge 4 of 8.');
  });

  it('speaks of the hall only where the type does something to it', () => {
    expect(hallWord('verdant_gym', 'Fire')).toBe(', and they burn the roots away');
    expect(hallWord('phantom_gym', 'Fairy')).toBe(', and they bring the light back');
    expect(hallWord('phantom_gym', 'Dark')).toBe('');
    // his room takes the rule of whoever he has out
    expect(hallWord('zeon', 'Fire')).toBe('');
    expect(hallWord(null, 'Fire')).toBe('');
  });
});

describe('the hall and the Champion\'s road', () => {
  const charged = STORY.slice(0, STORY.findIndex((b) => b.id === 'wardens_charge') + 1).flatMap((b) => [...b.set, beatDoneFlag(b.id)]);

  it('before a Warden: who goes in first; worn out from the last one the nurse comes first', () => {
    const wolf = mon('hollowolf', 55, ['Crunch']);
    expect(say(charged, 8, [wolf]).why).toMatch(/^Ghost type, strongest Lv 54, fight 1 of 4\. Hollowolf's Dark moves are strong against \d of Veil's 4: send it out first\.$/);
    expect(say(charged, 8, [{ ...wolf, hp: Math.floor(wolf.hp / 2) }], [], 'celestial_spire').why).toContain('The nurse stands by the door');
    // nobody is sent into the Rift before the story has been there
    expect(say(charged, 8, [mon('glimfin', 48)]).place!.zoneId).not.toBe('the_rift');
  });

  it('a rematch counts with the team of the rematch, and leads to the grass while the team is too low', () => {
    const veil = CHALLENGES.find((c) => c.id === 'leader:veil')!;
    const low = say(road('leader:veil'), 8, [mon('glimfin', 60), mon('hollowolf', 52, ['Crunch'])]);
    expect(low).toMatchObject({ id: 'road:train:leader:veil', title: 'Train for Warden Veil', count: { value: 60, target: veil.level - 3 } });
    expect(low.why).toMatch(/^Hollowolf's Dark moves are strong against \d of Veil's 6, but it is only Lv 52\. .+ is a good place to train\.$/);
    expect(low.place!.zoneId).not.toBe('solenne');
    const fit = say(road('leader:veil'), 8, [mon('hollowolf', veil.level, ['Crunch'])]);
    expect(fit).toMatchObject({ id: 'road:leader:veil', place: { zoneId: 'solenne' } });
    expect(fit.why).toContain(`6 Ewamon up to Lv ${veil.level}. Hollowolf's Dark moves`);
  });

  it('after the title somebody far behind is taken to Nan Hob, when she has room and there is money for it', () => {
    const party = [mon('glimfin', 60), mon('hollowolf', 42, ['Crunch'])];
    const ask = (money: number, guests: number): Objective =>
      objectiveFor({ progression: { badges: [...BADGE_ORDER], flags: road('leader:veil'), quests: {}, questsClaimed: [] } as unknown as Progression, inventory: { party, box: [], money }, tracked: null, zoneId: 'mirevale', step: null, guests })!;
    expect(ask(9000, 0)).toMatchObject({ id: 'road:train:leader:veil', place: { zoneId: 'mirevale', interior: 'mirevale.house1', label: 'Nan Hob' } });
    expect(ask(9000, 0).why).toMatch(/^Hollowolf's Dark moves are strong against \d of Veil's 6, but it is only Lv 42\. Nan Hob in Mirevale can train it up to Lv 50 while you do something else\.$/);
    expect(ask(9000, 2).why).toContain('is a good place to train');
    expect(ask(500, 0).why).toContain('is a good place to train');
  });

  it('is never silent and never long, whoever comes next', () => {
    const teams = [[mon('glimfin', 1)], [mon('glimfin', 50)], [mon('glimfin', 80)], [mon('hollowolf', 60, ['Crunch']), mon('mudbub', 60, ['Mud Shot'])]];
    for (const party of teams) {
      const all = [...LEAGUE.filter((l) => l.badge !== null).map((_l, i) => say(STORY_DONE, i, party)), ...CHALLENGES.map((c) => say(road(c.id), 8, party))];
      for (const o of all) {
        expect(o.place, o.id).not.toBeNull();
        expect(o.why).not.toMatch(/\u2014|undefined|null| The [A-Z]\w+ (Spire|Below|Shrine) has/);
        if (/train:/.test(o.id)) expect(o.why!.split(/\. /).length, o.why!).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe('where to grow', () => {
  const far = (): number => 1;
  it('is the nearest grass that teaches somebody of that level something, never one that would beat the whole team', () => {
    expect(growZone(24, 26, ['bloom', 'ember', 'current', 'circuit'], far)).toBe('deepcut_route');
    // nothing open is as high as the team: the strongest there is
    expect(growZone(31, 31, ['bloom', 'ember', 'current', 'circuit'], far)).toBe('deepcut_route');
    expect(growZone(5, 5, [...BADGE_ORDER], far)).toBe('tide_route');
    // before the title nobody is sent into the Rift, after it that is where the strongest are
    expect(growZone(58, 62, [...BADGE_ORDER], far)).toBe('celestial_spire');
    expect(growZone(58, 62, [...BADGE_ORDER], far, true)).toBe('the_rift');
  });
  it('calls people what the street calls them', () => {
    expect(['Warden Veil', 'Mira Thornwell', 'Captain Maren', 'Stone Guardian Torvald', 'Sylvane'].map(callName)).toEqual(['Veil', 'Mira', 'Maren', 'Torvald', 'Sylvane']);
  });
});
