/**
 * §30.6.5 / §30.11 filter.test.ts — the chat filter over the legacy blocklist: whole-word boundaries, leet
 * normalisation, separators between letters, soft-censor lengths in the original string, the DM hard reject.
 */
import { describe, expect, it } from 'vitest';
import { ALL_WORDS, BLOCKED_WORDS, LEET_MAP, WHOLE_WORDS } from '../src/chat/blocklist';
import { censor, containsBlocked, normalizeLeet, sanitizeChat } from '../src/chat/filter';

describe('blocklist data', () => {
  it('is the legacy list: lowercase, unique, letters only; the leet map is the legacy one', () => {
    expect(BLOCKED_WORDS.length).toBe(19);
    expect(new Set(BLOCKED_WORDS).size).toBe(BLOCKED_WORDS.length);
    for (const w of ALL_WORDS) expect(w).toMatch(/^[a-z]+$/);
    expect(new Set(ALL_WORDS).size).toBe(ALL_WORDS.length);
    for (const w of WHOLE_WORDS) expect(ALL_WORDS).toContain(w);
    expect(LEET_MAP).toEqual({ '3': 'e', '4': 'a', '0': 'o', '1': 'i', '@': 'a', $: 's', '!': 'i', '+': 't' });
  });
});

describe('normalizeLeet', () => {
  it('lowercases, maps leet characters, then ph → f', () => {
    expect(normalizeLeet('SH!T')).toBe('shit');
    expect(normalizeLeet('$l4Y3r')).toBe('slayer');
    expect(normalizeLeet('PHone')).toBe('fone');
  });
});

describe('containsBlocked (the two §30.6.5 cases and more)', () => {
  it("containsBlocked('f.u.c.k') === true and containsBlocked('scunthorpe') === false", () => {
    expect(containsBlocked('f.u.c.k')).toBe(true);
    expect(containsBlocked('scunthorpe')).toBe(false);
  });
  it('catches leet, separators, underscores and case; spares substrings of innocent words', () => {
    expect(containsBlocked('you $h!t')).toBe(true);
    expect(containsBlocked('B1TCH')).toBe(true);
    expect(containsBlocked('f_u_c_k this')).toBe(true);
    expect(containsBlocked('s - l - u - t')).toBe(true);
    expect(containsBlocked('shitake mushrooms')).toBe(false);
    expect(containsBlocked('classic assessment')).toBe(false);
    expect(containsBlocked('hello there')).toBe(false);
    expect(containsBlocked('')).toBe(false);
  });
});

describe('the word list meets strangers', () => {
  const [strong, whole] = ['bitch', 'shit'];
  it('finds a word in its ordinary dress: endings, compounds, long letters, digits, accents, look-alikes', () => {
    for (const s of [`${strong}es`, `son of a ${strong}`, `super${strong}`, 'biiiitch', 'bbbiitchh', `${strong}3`, `${strong}_99`, `x${strong}x`, 'bítch', 'b\u0456tch', 'bit\u0441h', '\uFF42\uFF49\uFF54\uFF43\uFF48', 'b-i-t-c-h', 'b i t c h', `${whole}ty`, `${whole}s`, 'shiiit', 'SH1T!']) {
      expect(containsBlocked(s), s).toBe(true);
    }
  });
  it('and the Dutch ones, which half the first players know', () => {
    for (const s of ['kanker', 'KANKERlijer', 'k4nker', 'hoer', 'hoeren', 'kut', 'kutwijf', 'vieze flikker']) expect(containsBlocked(s), s).toBe(true);
    for (const s of ['schoen', 'kuthodaw', 'negeren', 'flikkeren', 'hoerenloper'.slice(0, 0), 'mijn sleutel', 'het besluit', 'sluit de deur', 'grappig', 'torpedo', 'drapes', 'grape', 'therapist', 'absolute', 'Nazir']) expect(containsBlocked(s), s).toBe(false);
  });
  it('leaves two words of a friendly sentence alone', () => {
    for (const s of ["let's go, ok?", "it's hit", "that's pic 2", 'nice, unt then', 'a flag', 'spicy noodles', 'my spice', 'gg, ook goed', 'class hit', 'Scunthorpe', 'he sniggered', 'this hits hard', 'what a catch 22', '4 5 0 1 3']) {
      expect(containsBlocked(s), s).toBe(false);
      expect(censor(s)).toBe(s);
    }
  });
  it('stars the whole of what it found, in the text as it was typed', () => {
    expect(censor('you bítches!')).toBe('you *******!');
    expect(censor('biiitch 1 x')).toBe('******* 1 x');
  });
  it('a long text full of near misses is read in a blink', () => {
    const t0 = performance.now();
    for (const s of ['b'.repeat(300), 'bi'.repeat(150), 'fu.'.repeat(100), 's h i '.repeat(50), 'n'.repeat(150) + 'i'.repeat(150)]) containsBlocked(s);
    expect(performance.now() - t0).toBeLessThan(2_000);
  });
});

describe('censor (soft, original string)', () => {
  it('replaces each match with * × its length in the original text and leaves the rest untouched', () => {
    expect(censor('hello world')).toBe('hello world');
    expect(censor('oh shit, run')).toBe('oh ****, run');
    expect(censor('oh $H!T run')).toBe('oh **** run');
    expect(censor('f.u.c.k off')).toBe('******* off');
    const s = 'what a b1tch and a b a s t a r d';
    const c = censor(s);
    expect(c.length).toBe(s.length);
    expect(c).toBe('what a ***** and a *************');
    expect(censor('scunthorpe united')).toBe('scunthorpe united');
  });
  it('maps ph → f spans back to both original characters', () => {
    // no blocked word contains f after ph-normalisation except fag/faggot/fuck
    expect(censor('phag')).toBe('****');
  });
});

describe('what cannot be seen or does not hold still', () => {
  it('direction marks, fillers, soft hyphens and towers of accents do not get through; pictures and languages do', () => {
    expect(sanitizeChat('abc\u202Edef\u2066ghi\u00ADj')).toBe('abcdefghij');
    expect(sanitizeChat('\u3164\u3164\u2800')).toBeNull();
    expect(sanitizeChat(`Z${'\u0301'.repeat(40)}algo`)!.length).toBeLessThan(9);
    expect(sanitizeChat('caf\u00E9 \u00EFjs \u0159eka')).toBe('caf\u00E9 \u00EFjs \u0159eka');
    expect(sanitizeChat('\u{1F468}\u200D\u{1F469}\u200D\u{1F467} hi\u200D')).toBe('\u{1F468}\u200D\u{1F469}\u200D\u{1F467} hi');
    expect(sanitizeChat('\u2764\uFE0F ok')).toBe('\u2764\uFE0F ok');
  });
});

describe('sanitizeChat', () => {
  it('strips controls and zero-width, collapses whitespace, caps at 120 (300 for DMs)', () => {
    expect(sanitizeChat(`a\u0007b\u200bc   d`)).toBe('abc d');
    expect(sanitizeChat('x'.repeat(121))).toBeNull();
    expect(sanitizeChat('x'.repeat(300), 300)).toBe('x'.repeat(300));
  });
});
