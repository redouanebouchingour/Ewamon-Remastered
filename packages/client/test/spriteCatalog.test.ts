/**
 * §20.4.4 sprite adapter: `uv → rect`, `px`, `footV`, `aspect` per side, one still frame each; `sideAtlas` names the atlas
 * a side is drawn from. Runs on a small inline manifest and, when present, on the shipped
 * `public/creatures/creatures.manifest.json`, where every legendary, mythical and form is a still card on both sides.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LEGENDARY_IDS, MYTHICAL_IDS, SPECIES } from '@ewa/content';
import { species as speciesDef } from '../src/data/content';
import type { CreatureManifest } from '../src/scene/spriteCatalog';
import { BACK_FULL_HEIGHT, FORM_AURA, auraOfSprite, createSpriteCatalog } from '../src/scene/spriteCatalog';

const map = (u: string) => ({ url: `atlases/${u}.webp`, mips: [1, 2, 3].map((i) => `atlases/${u}.m${i}.webp`), bytes: 10 });
const rect = (x: number) => ({ atlas: 'a-000', px: [x * 2048, 0, 1024, 1024] as const, uv: [x, 0.5, x + 0.5, 1] as const, footV: 0.08, aspect: 1 });
const INLINE: CreatureManifest = {
  version: 2,
  atlases: [
    { id: 'a-000', species: ['flap', 'still'], size: 2048, albedo: map('a.albedo'), normal: map('a.normal'), emissive: map('a.emissive'), normalScale: 0.5 },
    { id: 'a-001', species: ['flap'], size: 2048, albedo: map('b.albedo'), normal: map('b.normal'), emissive: map('b.emissive'), normalScale: 0.5 },
  ],
  zones: { mirevale: ['a-000'] },
  sprites: {
    flap: { front: rect(0.5), back: { ...rect(0), atlas: 'a-001' }, sizeScale: 1.2, home: 'a-000' },
    still: { front: rect(0.5), back: rect(0), sizeScale: 1, home: 'a-000' },
  },
};

describe('sprite catalog: atlases and sides', () => {
  it('maps each side to one still frame and names the atlas it is drawn from', () => {
    const cat = createSpriteCatalog(INLINE, () => undefined, '/creatures/');
    const d = cat.descriptor('flap', 'spawn:1')!;
    expect(d.front).toEqual({ atlas: 'a-000', rect: [0.5, 0.5, 1, 1], px: [1024, 0, 1024, 1024], footV: 0.08, aspect: 1 });
    expect(d.back).toEqual({ atlas: 'a-001', rect: [0, 0.5, 0.5, 1], px: [0, 0, 1024, 1024], footV: 0.08, aspect: 1 });
    expect(cat.atlas('a-000')).toEqual({
      id: 'a-000', size: 2048, normalScale: 0.5,
      albedo: { url: '/creatures/atlases/a.albedo.webp', mips: [1, 2, 3].map((i) => `/creatures/atlases/a.albedo.m${i}.webp`) },
      normal: { url: '/creatures/atlases/a.normal.webp', mips: [1, 2, 3].map((i) => `/creatures/atlases/a.normal.m${i}.webp`) },
      emissive: { url: '/creatures/atlases/a.emissive.webp', mips: [1, 2, 3].map((i) => `/creatures/atlases/a.emissive.m${i}.webp`) },
    });
    expect(cat.atlas('nope')).toBeNull();
    expect(cat.atlasesOf('flap')).toEqual(['a-000', 'a-001']);
    expect(cat.atlasesOf('still')).toEqual(['a-000']);
    expect(cat.atlasesOf('nobody')).toEqual([]);
    expect(cat.sideAtlas('flap', 'front')).toBe('a-000');
    expect(cat.sideAtlas('flap', 'back')).toBe('a-001');
    expect(cat.sideAtlas('nobody', 'front')).toBeNull();
    expect(cat.bytesOf(['a-000', 'a-001', 'nope'])).toBe(60);
  });
});

const REAL = fileURLToPath(new URL('../public/creatures/creatures.manifest.json', import.meta.url));

describe('sprite catalog: battle-form auras', () => {
  it('a Majin / Tenjin form sprite carries its aura; the species own sprite and unknown forms carry none', () => {
    expect(auraOfSprite('hollowmane', 'hollowmane_rage')).toBe('majin');   // the shipped Rage Forms are Majin forms
    expect(auraOfSprite('thornback', 'thornback_tenjin')).toBe('tenjin');
    expect(auraOfSprite('infernomorel', 'infernomorel_majin')).toBe('majin');
    expect(auraOfSprite('hollowmane', undefined)).toBeUndefined();
    expect(auraOfSprite('hollowmane', 'hollowmane')).toBeUndefined();
    expect(auraOfSprite('hollowmane', 'hollowmane_zen')).toBeUndefined();
    expect(auraOfSprite('hollowmane', 'castlemaw_rage')).toBeUndefined();   // another species' form is not this one's
    expect(auraOfSprite('zenryu', 'zenryu_majin')).toBe('majin_gold');      // zenryu's Majin form is its Super Saiyan
    expect(auraOfSprite('zenryu', 'zenryu_tenjin')).toBe('tenjin');
    expect(Object.values(FORM_AURA).every((k) => k === 'majin' || k === 'tenjin')).toBe(true);
  });
});

describe.skipIf(!existsSync(REAL))('sprite catalog on the shipped manifest', () => {
  const m = JSON.parse(readFileSync(REAL, 'utf8')) as CreatureManifest;
  const cat = createSpriteCatalog(m, speciesDef);

  it('every shipped battle form with an aura gets it in its descriptor; the plain sprite gets none', () => {
    const forms = Object.keys(m.sprites).filter((id) => id.endsWith('_rage'));
    expect(forms.length).toBeGreaterThanOrEqual(2);
    for (const id of forms) {
      const sp = id.slice(0, -'_rage'.length);
      expect(cat.descriptor(sp, `t:${sp}`, false, false, id)?.aura, id).toBe('majin');
      expect(cat.descriptor(sp, `t:${sp}`)?.aura, sp).toBeUndefined();
    }
  });

  it("astaroth's back stands its full height (BACK_FULL_HEIGHT); everyone else's back keeps the front's scale", () => {
    expect([...BACK_FULL_HEIGHT]).toEqual(['astaroth']);
    expect(cat.descriptor('astaroth', 't:astaroth')!.backFullHeight).toBe(true);
    expect(cat.descriptor('kygra', 't:kygra')!.backFullHeight).toBeUndefined();
  });

  it('every legendary, mythical and battle form (the 28 once animated sprites included) is a still card, front and back', () => {
    const forms = Object.keys(m.sprites).filter((id) => /_(majin|tenjin)$/.test(id));
    expect(forms.length).toBe(22);
    const ids = [...LEGENDARY_IDS, ...MYTHICAL_IDS, ...forms];
    expect(ids).toContain('zenryu');
    expect(ids).toContain('zenryu_majin');
    for (const id of ids) {
      const sp = m.sprites[id]!;
      expect(sp, id).toBeDefined();
      const species = id.replace(/_(majin|tenjin)$/, '');
      const d = cat.descriptor(species, `t:${id}`, false, false, id === species ? undefined : id)!;
      expect(d.model, id).toBe(id);
      for (const side of ['front', 'back'] as const) {
        const r = sp[side];
        // the still frame of the manifest, and nothing that could play
        expect(d[side], `${id}/${side}`).toEqual({ atlas: r.atlas, rect: r.uv, px: r.px, footV: r.footV, aspect: r.aspect, ...(r.bodyV !== undefined ? { bodyV: r.bodyV } : {}) });
        expect(cat.sideAtlas(id, side), `${id}/${side}`).toBe(r.atlas);
        expect(cat.atlas(r.atlas), `${id}/${side}`).not.toBeNull();
        expect(r.uv[2] > r.uv[0] && r.uv[3] > r.uv[1], `${id}/${side}`).toBe(true);
      }
    }
  });
});

describe('sprite catalog: true heights', () => {
  it("passes the species' height, a taller form's, and each side's measured body share", () => {
    const tall = { ...rect(0.5), bodyV: 0.7 };
    const m: CreatureManifest = {
      ...INLINE,
      sprites: { hyoryu: { front: tall, back: rect(0), sizeScale: 1.45, home: 'a-000' }, hyoryu_majin: { front: rect(0.5), back: rect(0), sizeScale: 1.45, home: 'a-000' }, stray: { front: rect(0.5), back: rect(0), sizeScale: 1, home: 'a-000' } },
    };
    const lookup = (id: string) => SPECIES.find((s) => s.id === id);
    const cat = createSpriteCatalog(m, lookup, '/creatures/');
    const hyoryu = lookup('hyoryu')!;
    const d = cat.descriptor('hyoryu', 'x')!;
    expect(d.heightM).toBe(hyoryu.heightM);
    expect(d.front.bodyV).toBe(0.7);
    expect(d.back.bodyV).toBeUndefined();                             // an older manifest's side: the renderer's 0.86
    expect(cat.descriptor('hyoryu', 'y', false, false, 'hyoryu_majin')!.heightM).toBe(hyoryu.battleForm!.heightM);
    expect(cat.descriptor('stray', 'z')!.heightM).toBeCloseTo(1.376, 9);   // no species: the legacy sizeScale's body
    expect(d.backFullHeight).toBeUndefined();
  });
});
