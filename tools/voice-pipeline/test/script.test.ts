import { describe, expect, it } from 'vitest';
import { OPENING, compilePart, voiceKey } from '@ewa/content';
import type { SceneDef } from '@ewa/content';
import { collectScript, numberWords, spokenText } from '../src/script.js';
import { loadVoices, takeStem, voiceHash } from '../src/voices.js';

const voices = loadVoices();
const script = collectScript(voices);
const words = (s: string): string[] => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").match(/[\p{L}]+(?:'\p{L}+)*/gu) ?? [];

describe('the script', () => {
  it('holds every spoken line of the scenes once, under the key the client plays', () => {
    expect(script.length).toBeGreaterThan(200);
    expect(new Set(script.map((l) => l.id)).size).toBe(script.length);
    for (const l of script) expect(l.id).toBe(voiceKey(voices[l.voice]!.name, l.text));
    const opening = OPENING.parts.flatMap((p) => compilePart(p).lines).filter((l) => /\p{L}/u.test(l.text) && !l.text.includes('{you}'));
    expect(script.filter((l) => l.scene === 'opening').map((l) => l.id)).toEqual(expect.arrayContaining(opening.map((l) => l.voice)));
  });

  it('leaves out the player\'s name and the line that is a silence', () => {
    expect(script.some((l) => l.text.includes('{'))).toBe(false);
    expect(script.every((l) => /\p{L}/u.test(l.text))).toBe(true);
  });

  it('never changes a word of the subtitle', () => {
    for (const l of script) expect(words(l.spoken), l.text).toEqual(words(l.text));
  });

  it('gives every voice at least one line, and names a speaker without one', () => {
    expect([...new Set(script.map((l) => l.voice))].sort()).toEqual(Object.keys(voices).sort());
    const { sable: _s, varn: _v, ...rest } = voices;
    expect(() => collectScript(rest)).toThrow(/"Sable", "Comptroller Odile Varn"/);
    expect(collectScript(voices, [OPENING] satisfies SceneDef[]).every((l) => l.voice === 'wynn')).toBe(true);
  });
});

describe('what is read aloud', () => {
  it.each([
    ['...and so the Office waits.', 'And so the Office waits.'],
    ['\u2026Held. Every one.', 'Held. Every one.'],
    ['As a girl, before the... before she wore the grey.', 'As a girl, before the, before she wore the grey.'],
    ["I can't... this is the Office of...", "I can't, this is the Office of."],
    ['Tell Wynn the... Tell her.', 'Tell Wynn the. Tell her.'],
    ['I do the, the. This.', 'I do the. The. This.'],
    ["Everyone's saying 'the, the'. All of them.", "Everyone's saying the. The. All of them."],
    ['When it looks through it, it sees itself.', 'When it looks through it, it sees itself.'],
    ["The answer is 'assay'. Thirty days' notice.", "The answer is assay. Thirty days' notice."],
    ['\u201cRead it,\u201d she said', 'Read it, she said.'],
    ['ATTESTED: held elsewhere.', 'Attested: held elsewhere.'],
    ['Teach it TM 24, Prof. Wynn.', 'Teach it T M twenty-four, Professor Wynn.'],
    ['4,100 names, 40 % of it, 1.5 days \u2013 and 61 miners.', 'Four thousand one hundred names, forty per cent of it, one point five days, and sixty-one miners.'],
  ])('%s', (text, said) => { expect(spokenText(text)).toBe(said); });

  it('says numbers and refuses what it cannot write out', () => {
    expect([0, 17, 90, 105, 3600, 21_012].map(numberWords)).toEqual(['zero', 'seventeen', 'ninety', 'one hundred and five', 'three thousand six hundred', 'twenty-one thousand and twelve']);
    expect(() => spokenText('The 3rd of them.')).toThrow(/cannot write out/);
    expect(() => spokenText('Yes / no.')).toThrow(/cannot write out/);
  });
});

describe('the voices', () => {
  it('are complete, and no two share a seed, a description or a reference text', () => {
    const all = Object.values(voices);
    for (const v of all) {
      expect(v.description, v.name).toMatch(/Natural/);
      expect(v.description, v.name).toMatch(/never .*(theatrical|cartoonish)/);
      expect(v.description, v.name).toMatch(/Clean studio recording, no music, no background noise\.$/);
      expect(v.ref_text.match(/[.?!]/g)!.length, v.name).toBeGreaterThanOrEqual(3);
    }
    for (const k of ['name', 'seed', 'description', 'ref_text'] as const) expect(new Set(all.map((v) => v[k])).size).toBe(all.length);
  });

  it('a changed voice or changed words are new files; the name on the subtitles is not', () => {
    const v = voices['wynn']!;
    expect(voiceHash({ ...v, seed: v.seed + 1 })).not.toBe(voiceHash(v));
    expect(voiceHash({ ...v, name: 'Wynn' })).toBe(voiceHash(v));
    expect(takeStem('a', 'One.', v)).not.toBe(takeStem('a', 'Two.', v));
  });
});
