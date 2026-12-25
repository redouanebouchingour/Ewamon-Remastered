/**
 * Every creature's own voice (audio/cries.ts): every species has a recipe in every mood out of recordings that ship, no
 * recipe breaks a limit, bigger is lower and longer, a line keeps its voice, no two are alike, and a species nobody has
 * described gets one from its row. How they sound is measured by tools/audio-pipeline/cc0-tools/cries.py.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SPECIES } from '@ewa/content';
import type { SpeciesDef } from '@ewa/core';
import { CRY_LIMITS, CRY_MOODS, cryNature, cryOf, voiceLayers } from '../src/audio/cries';
import type { Cry } from '../src/audio/cries';
import { CRY_TRIM_DB } from '../src/audio/cryTrim';
import { CLIPS, CRY_OVERRIDES } from '../src/audio/cryVoices';
import type { AudioManifest } from '../src/audio/manifest';

const manifest = JSON.parse(readFileSync(resolve(__dirname, '../public/audio/manifest.json'), 'utf8')) as AudioManifest;
const byId = new Map(SPECIES.map((s) => [s.id, s]));
const species = (id: string): SpeciesDef => byId.get(id)!;
const every = SPECIES.flatMap((sp) => CRY_MOODS.map((mood) => ({ name: `${sp.id}/${mood}`, sp, mood, cry: voiceLayers(sp, mood) })));

/** The most layers that sound at the same moment (an overlap of a millisecond is a rounding). */
function atOnce(cry: Cry): number {
  const spans = cry.layers.map((l) => [l.opts.delayS ?? 0, (l.opts.delayS ?? 0) + l.opts.lengthS! - 0.001] as const);
  return Math.max(...spans.map(([t]) => spans.filter(([a, b]) => a <= t && t < b).length));
}

/** The rate of the first note: the throat's own pitch, whatever comes with it. */
const pitchOf = (sp: SpeciesDef): number => {
  const clip = CLIPS[cryNature(sp).voice];
  return Math.min(...cryOf(sp).layers.filter((l) => l.opts.formant !== undefined).map((l) => l.opts.rate!)) * clip.pitch;
};

const stranger = (over: Partial<SpeciesDef>): SpeciesDef => ({ ...species('puffinch'), id: 'nobody_yet', evolvesFrom: null, evolution: null as unknown as SpeciesDef['evolution'], ...over });

describe('the recordings', () => {
  it('are in the manifest, with the voice inside them', () => {
    for (const [name, k] of Object.entries(CLIPS)) {
      const ref = manifest.sfx[k.id]?.clips[k.clip];
      expect(ref, name).toBeDefined();
      expect(k.off, name).toBeLessThanOrEqual(ref!.durationSec + 0.01);
      expect(k.on <= k.peak && k.peak < k.off, name).toBe(true);
    }
  });

  it('are as loud in the manifest as when they were measured (else run cries.py --clips and --write)', () => {
    for (const k of Object.values(CLIPS)) {
      if (k.id.startsWith('cry_')) expect(manifest.sfx[k.id]!.gainDb, k.id).toBe(-4);
      if (k.id.startsWith('hurt_')) expect(manifest.sfx[k.id]!.gainDb, k.id).toBe(-6);
    }
  });
});

describe('a voice for every species', () => {
  it('plays recordings that ship, in every mood', () => {
    for (const { name, cry } of every) {
      expect(cry.layers.length, name).toBeGreaterThan(0);
      for (const l of cry.layers) expect(manifest.sfx[l.id]?.clips[l.opts.clip!], `${name}: ${l.id}`).toBeDefined();
    }
  });

  it('keeps to the limits: speed, layers, length', () => {
    const [slow, fast] = CRY_LIMITS.rate;
    for (const { name, sp, cry } of every) {
      expect(cry.layers.length, name).toBeLessThanOrEqual(CRY_LIMITS.layers);
      expect(atOnce(cry), name).toBeLessThanOrEqual(CRY_LIMITS.atOnce);
      expect(cry.lengthS, name).toBeLessThanOrEqual(sp.legendary ? CRY_LIMITS.legendLengthS : CRY_LIMITS.lengthS);
      for (const { opts } of cry.layers) {
        for (const rate of [opts.rate!, opts.rate! * (opts.bendTo ?? 1)]) expect(rate >= slow && rate <= fast, `${name}: ${rate}`).toBe(true);
        expect(opts.lengthS, name).toBeGreaterThan(0.02);
        expect((opts.delayS ?? 0) + opts.lengthS!, name).toBeLessThanOrEqual(cry.lengthS + 0.001);
        expect(Object.values(opts).every((v) => typeof v !== 'number' || Number.isFinite(v)), name).toBe(true);
      }
    }
  });

  it('is heard: no call is a mere tick', () => {
    for (const sp of SPECIES) expect(cryOf(sp).lengthS, sp.id).toBeGreaterThan(0.2);
  });

  it('is the same every time', () => {
    const again = (sp: SpeciesDef): Cry => cryOf({ ...sp });
    for (const sp of SPECIES) expect(again(sp)).toBe(cryOf(sp));
    // not only from the cache: the same row under another name shares nothing but the rules
    const a = stranger({ id: 'twice_a' });
    expect(voiceLayers(a, 'call').layers).not.toBe(voiceLayers(stranger({ id: 'twice_b' }), 'call').layers);
    expect(cryNature(a)).toEqual(cryNature({ ...a }));
  });

  it('is nobody else\'s', () => {
    for (const mood of CRY_MOODS) {
      const seen = new Map<string, string>();
      for (const sp of SPECIES) {
        const recipe = JSON.stringify(voiceLayers(sp, mood).layers.map((l) => ({ ...l, opts: { ...l.opts, gainDb: 0 } })));
        expect(seen.get(recipe), `${sp.id} in ${mood}`).toBeUndefined();
        seen.set(recipe, sp.id);
      }
    }
  });
});

describe('size', () => {
  it('makes a body lower and longer, step by step', () => {
    const grown = [0.2, 0.4, 0.8, 1.6, 3.2].map((heightM) => cryOf(stranger({ id: `grown_${heightM}`, heightM, types: ['Normal'] })));
    const pitches = [0.2, 0.4, 0.8, 1.6, 3.2].map((heightM) => pitchOf(stranger({ id: `grown_${heightM}`, heightM, types: ['Normal'] })));
    expect([...pitches].sort((a, b) => b - a)).toEqual(pitches);
    expect(grown[4]!.lengthS).toBeGreaterThan(1.5 * grown[0]!.lengthS);
    expect(pitches[0]! / pitches[4]!).toBeGreaterThan(2.5);
  });

  it('puts the ground under a giant, and nothing under a mouse', () => {
    const soft = (id: string) => cryOf(species(id)).layers.filter((l) => l.opts.formant === undefined).map((l) => l.id);
    expect(soft('rimetusk')).toContain('cry_ground');
    expect(soft('craterhulk')).toContain('cry_cosmic');
    expect(cryOf(species('puffinch')).layers.every((l) => l.opts.highpassHz! > 200)).toBe(true);
  });
});

describe('a line of evolutions', () => {
  const kin = SPECIES.filter((s) => s.evolvesFrom !== null && byId.has(s.evolvesFrom)).map((s) => [species(s.evolvesFrom!), s] as const);

  it('sings one melody', () => {
    expect(kin.length).toBeGreaterThan(90);
    for (const [parent, child] of kin) expect(cryNature(child).motif, child.id).toBe(cryNature(parent).motif);
  });

  it('speaks with one recording, lower and no shorter with every stage', () => {
    const other = new Set(Object.entries(CRY_OVERRIDES).filter(([, o]) => o.voice !== undefined && o.motif === undefined).map(([id]) => id));
    for (const [parent, child] of kin) {
      if (other.has(child.id)) continue;
      expect(cryNature(child).voice, child.id).toBe(cryNature(parent).voice);
      if (child.heightM < parent.heightM * 1.15) continue;
      expect(pitchOf(child), `${child.id} under ${parent.id}`).toBeLessThan(pitchOf(parent) * 1.02);
      expect(cryOf(child).lengthS, `${child.id} after ${parent.id}`).toBeGreaterThan(cryOf(parent).lengthS * 0.98);
    }
  });
});

describe('the marmot in the mug', () => {
  const marmot = (id: string, heightM: number, evolvesFrom: string | null): SpeciesDef => byId.get(id) ?? stranger({ id, heightM, evolvesFrom, types: ['Water', 'Steel'] });

  it('yawns once as a pup, and grown up comes to the boil: the whole whistle, with the lid rattling behind it', () => {
    const pup = cryOf(marmot('marmug', 0.4, null));
    const kettle = cryOf(marmot('marmettle', 1.3, 'marmug'));
    const [yawn] = pup.layers;
    expect([yawn!.id, yawn!.opts.bendTo]).toEqual(['status_sleep', undefined]);
    expect(pup.lengthS).toBeGreaterThan(0.6);
    const [whistle, lid] = kettle.layers;
    expect(kettle.layers.map((l) => [l.id, l.opts.clip])).toEqual([['cry_kettle', 0], ['cry_kettle', 1]]);
    // from its first breath, at about the height it was made for, long enough to climb and to hold
    expect(whistle!.opts.fromS!).toBeLessThan(0.1);
    expect(whistle!.opts.rate!).toBeGreaterThan(0.85); expect(whistle!.opts.rate!).toBeLessThan(1.2);
    expect(kettle.lengthS).toBeGreaterThan(0.95);
    expect(lid!.opts.gainDb!).toBeLessThan(whistle!.opts.gainDb! - 4);
  });
});

describe('the lighthouse snails', () => {
  // on their own rows, so this holds whether or not the line is in SPECIES yet
  const snail = (id: string, heightM: number, evolvesFrom: string | null): SpeciesDef => byId.get(id) ?? stranger({ id, heightM, evolvesFrom, types: ['Water', 'Fire'] });

  it('sing the same two notes up: a pip that bubbles, and at last a horn in the fog', () => {
    const pip = cryOf(snail('periwick', 0.4, null));
    const horn = cryOf(snail('beaconch', 3.2, 'glowhelk'));
    for (const cry of [pip, horn]) {
      const [low, high] = cry.layers.filter((l) => l.opts.formant !== undefined);
      expect(high!.opts.rate!).toBeGreaterThan(low!.opts.rate! * 1.2);
    }
    expect(pip.layers.map((l) => l.id)).toContain('cry_water');
    expect(pip.lengthS).toBeLessThan(0.5);
    // nothing beside the horn to roughen it, and it takes its time
    expect(new Set(horn.layers.map((l) => l.id)).size).toBe(1);
    expect(horn.layers.every((l) => l.opts.attackS! > 0.1)).toBe(true);
    expect(horn.lengthS).toBeGreaterThan(1.25);
    expect(horn.lengthS).toBeLessThan(1.55);
    expect(horn.layers[0]!.opts.rate!).toBeLessThan(pip.layers[0]!.opts.rate! / 2);
  });
});

describe('a mood', () => {
  it('is said with the creature\'s own recording and mouth', () => {
    for (const sp of SPECIES) {
      const voice = CLIPS[cryNature(sp).voice];
      const mouth = cryOf(sp).layers.find((l) => l.opts.formant !== undefined)!.opts.formant;
      for (const mood of CRY_MOODS) {
        const own = voiceLayers(sp, mood).layers.filter((l) => l.opts.formant !== undefined);
        expect(own.length, `${sp.id}/${mood}`).toBeGreaterThan(0);
        for (const l of own) expect([l.id, l.opts.clip, l.opts.formant], `${sp.id}/${mood}`).toEqual([voice.id, voice.clip, mouth]);
      }
    }
  });

  it('sounds like what it means', () => {
    for (const sp of SPECIES) {
      const own = (mood: (typeof CRY_MOODS)[number]) => voiceLayers(sp, mood).layers.filter((l) => l.opts.formant !== undefined).map((l) => l.opts);
      const [first, second] = own('glad');
      expect(second!.rate!, `${sp.id} is glad upwards`).toBeGreaterThanOrEqual(first!.rate!);
      expect(voiceLayers(sp, 'hurt').lengthS, `${sp.id} is hurt briefly`).toBeLessThanOrEqual(0.5);
      expect(own('faint').at(-1)!.bendTo!, `${sp.id} falls`).toBeLessThan(0.85);
      expect(own('small')[0]!.gainDb!, `${sp.id} mumbles`).toBeLessThan(Math.max(...own('call').map((o) => o.gainDb!)) - 5);
      expect(own('alarm').length, `${sp.id} warns in a word or two`).toBeLessThanOrEqual(2);
    }
  });

  it('brings the type\'s own pain into a hit', () => {
    expect(voiceLayers(species('thornback'), 'hurt').layers.map((l) => l.id)).toContain('hurt_grass');
    expect(voiceLayers(species('mesadrake'), 'hurt').layers.map((l) => l.id)).toContain('hurt_dragon');
  });
});

describe('temper', () => {
  it('knows a Glimp from a Dreadmaw', () => {
    const fierce = (id: string): number => cryNature(species(id)).fierce;
    expect(fierce('glimp')).toBeLessThan(0.1);
    expect(fierce('dreadmaw')).toBeGreaterThan(0.8);
    for (const sp of SPECIES) expect(fierce(sp.id) >= 0 && fierce(sp.id) <= 1, sp.id).toBe(true);
  });
});

describe('a species nobody has described', () => {
  it('gets a throat from its types and a cry within the limits, whatever they are', () => {
    for (const type of new Set(SPECIES.flatMap((s) => [...s.types]))) {
      for (const heightM of [0.1, 0.5, 2, 10]) {
        const sp = stranger({ id: `new_${type}_${heightM}`, types: [type], heightM });
        expect(CRY_TRIM_DB[sp.id]).toBeUndefined();
        for (const mood of CRY_MOODS) {
          const cry = voiceLayers(sp, mood);
          expect(cry.layers.length, sp.id).toBeGreaterThan(0);
          expect(cry.lengthS, sp.id).toBeLessThanOrEqual(CRY_LIMITS.lengthS);
          expect(atOnce(cry), sp.id).toBeLessThanOrEqual(CRY_LIMITS.atOnce);
        }
      }
    }
    expect(cryNature(stranger({ id: 'a_wyrm', types: ['Water', 'Dragon'] })).throat).toBe('dragon');
  });

  it('follows its parent when it evolves from somebody known, and stands alone when it does not', () => {
    const child = stranger({ id: 'later_duck', types: ['Grass'], evolvesFrom: 'bloomduck', heightM: 1.8 });
    expect(cryNature(child)).toMatchObject({ first: 'smellduck', throat: 'duck', voice: cryNature(species('smellduck')).voice });
    expect(cryNature(stranger({ id: 'orphan', evolvesFrom: 'nobody_knows' })).first).toBe('orphan');
  });
});
