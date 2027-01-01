/**
 * Creature sprite descriptors from the pipeline manifest (SPEC §40.1.5 `creatures.manifest.json` v2 → render
 * §10.4.1): `uv → rect`, `px`, `footV`, `aspect` per side; atlas maps `{ url, mips }` resolved against
 * `/creatures/`; `normalScale`. Types come from content (the manifest carries none). Pure over the parsed manifest;
 * `loadSpriteCatalog()` fetches it once.
 *
 * `sideAtlas(species, side)` names the atlas ONE side is drawn from: `creatureTextures.ts` binds what a view shows.
 * (The animated sides of 28 legendaries, mythicals and forms were retired on 2026-12-22: every side is one still frame.)
 */
import { shinyPaletteOf } from '@ewa/content';
import { formsOf } from '@ewa/core';
import type { SpeciesDef, TypeName as CoreTypeName } from '@ewa/core';
import { publicDir } from '../data/publicUrl';
import type { AtlasSet, AuraKind, SpriteDescriptor, SpriteFrame, TypeName } from '@ewa/render';

export const CREATURE_BASE = publicDir('/creatures/');

/**
 * The live aura a battle form shows on the stage (`.design/majin-tenjin.md`): the shipped Rage Forms are Majin forms.
 * A form id not listed here shows no aura.
 */
export const FORM_AURA: Readonly<Record<string, AuraKind>> = Object.freeze({
  rage: 'majin',
  majin: 'majin',
  tenjin: 'tenjin',
  // ravatar's Avatar State shines; its four elemental relic forms carry their element in the art itself (no aura)
  avatar: 'tenjin',
});

/** Species whose Majin form wears a different aura: zenryu's Majin form is its Super Saiyan (golden flames). */
export const SPECIES_MAJIN_AURA: Readonly<Record<string, AuraKind>> = Object.freeze({ zenryu: 'majin_gold' });

/** The aura of form sprite `spriteId` (`<species>_<form>`) of `speciesId`; undefined for the species' own sprite or an unknown form. */
export function auraOfSprite(speciesId: string, spriteId: string | undefined): AuraKind | undefined {
  if (spriteId === undefined || spriteId === speciesId || !spriteId.startsWith(`${speciesId}_`)) return undefined;
  const aura = FORM_AURA[spriteId.slice(speciesId.length + 1)];
  return aura === 'majin' ? (SPECIES_MAJIN_AURA[speciesId] ?? aura) : aura;
}

interface ManifestMap { readonly url: string; readonly mips: readonly string[]; readonly bytes?: number }
interface ManifestAtlas {
  readonly id: string;
  readonly species: readonly string[];
  readonly size: 2048;
  readonly albedo: ManifestMap;
  readonly normal: ManifestMap;
  readonly emissive: ManifestMap;
  readonly normalScale: 0.5 | 1;
}
interface ManifestRect {
  readonly atlas: string;
  readonly px: readonly [number, number, number, number];
  readonly uv: readonly [number, number, number, number];
  readonly footV: number;
  readonly aspect: number;
  /** the share of the rect's height the creature fills (2026-10-27; absent in an older manifest) */
  readonly bodyV?: number;
}
interface ManifestSprite {
  readonly front: ManifestRect;
  readonly back: ManifestRect;
  readonly sizeScale: number;
  readonly home: string;
  readonly thumb?: string;
}
export interface CreatureManifest {
  readonly version: 2;
  readonly atlases: readonly ManifestAtlas[];
  readonly zones: Readonly<Record<string, readonly string[]>>;
  readonly sprites: Readonly<Record<string, ManifestSprite>>;
}

export interface SpriteCatalog {
  /** AtlasSet for an atlas id (null when unknown). */
  atlas(id: string): AtlasSet | null;
  /** The atlas ids a zone binds (§40.1.4 `zones[zoneId]`). */
  zoneAtlases(zoneId: string): readonly string[];
  /** Every atlas a species' two sides live in. */
  atlasesOf(speciesId: string): readonly string[];
  /** The atlas ONE side of a species is drawn from; null when unknown. */
  sideAtlas(speciesId: string, side: 'front' | 'back'): string | null;
  /** Level-0 bytes (albedo + normal + emissive, mips included when listed) of a set of atlases, for the boot bar. */
  bytesOf(ids: readonly string[]): number;
  /**
   * `spriteId`: a battle form's manifest entry (`<species>_<form>`) drawn in place of the species' own, as tall as the form's
   * `heightM` (the species' when the form names none);
   * types too unless the form names its own (hyoryu's Majin Form: Dragon/Dark, so its type colour follows).
   * A Majin / Tenjin form (`FORM_AURA`) also gets its live aura (`SpriteDescriptor.aura`).
   */
  descriptor(speciesId: string, key: string, isAlpha?: boolean, isShiny?: boolean, spriteId?: string): SpriteDescriptor | null;
  readonly speciesCount: number;
}

function frame(r: ManifestRect): SpriteFrame {
  return { atlas: r.atlas, rect: r.uv, px: r.px, footV: r.footV, aspect: r.aspect, ...(r.bodyV !== undefined ? { bodyV: r.bodyV } : {}) };
}

/** A manifest entry no species names (a stray sprite): drawn as tall as its legacy sizeScale's body on the old 1.6 m card. */
const LEGACY_BODY_M = 1.6 * 0.86;

/**
 * Species whose back stands its full height although its art is drawn wider than the front (`SpriteDescriptor
 * .backFullHeight`): astaroth's back spreads its wings, so from behind it is 3.2 m tall and about 6.4 m wide (the
 * user's call, 2026-10-27, over keeping the front's 3.9 m width).
 */
export const BACK_FULL_HEIGHT: ReadonlySet<string> = new Set(['astaroth']);

/** Forms whose body is so light that the full rim of their aura burns it white (render `SpriteDescriptor.auraRim`). */
export const SOFT_AURA_RIM: Readonly<Record<string, number>> = { voidraxis_tenjin: 0.28 };

export function createSpriteCatalog(m: CreatureManifest, species: (id: string) => SpeciesDef | undefined, base: string = CREATURE_BASE): SpriteCatalog {
  const sets = new Map<string, AtlasSet>();
  const bytes = new Map<string, number>();
  const url = (u: string): string => (u.startsWith('/') || u.startsWith('http') ? u : base + u);
  const map = (x: ManifestMap) => ({ url: url(x.url), mips: x.mips.map(url) });
  for (const a of m.atlases) {
    sets.set(a.id, { id: a.id, albedo: map(a.albedo), normal: map(a.normal), emissive: map(a.emissive), size: a.size, normalScale: a.normalScale });
    bytes.set(a.id, (a.albedo.bytes ?? 0) + (a.normal.bytes ?? 0) + (a.emissive.bytes ?? 0));
  }
  return {
    atlas: (id) => sets.get(id) ?? null,
    zoneAtlases: (zoneId) => m.zones[zoneId] ?? [],
    atlasesOf: (speciesId) => {
      const sp = m.sprites[speciesId];
      if (sp === undefined) return [];
      return sp.front.atlas === sp.back.atlas ? [sp.front.atlas] : [sp.front.atlas, sp.back.atlas];
    },
    sideAtlas: (speciesId, side) => m.sprites[speciesId]?.[side].atlas ?? null,
    bytesOf: (ids) => ids.reduce((n, id) => n + (bytes.get(id) ?? 0), 0),
    descriptor(speciesId, key, isAlpha = false, isShiny = false, spriteId) {
      const sp = m.sprites[spriteId ?? speciesId];
      if (sp === undefined) return null;
      const def = species(speciesId);
      const form = def === undefined ? undefined : formsOf(def).find((f) => spriteId === `${speciesId}_${f.id}`);
      const formTypes = form?.types;
      const t = (formTypes ?? def?.types ?? ['Normal']) as readonly CoreTypeName[];
      const types = (t.length > 1 ? [t[0]!, t[1]!] : [t[0]!]) as unknown as readonly [TypeName] | readonly [TypeName, TypeName];
      const aura = auraOfSprite(speciesId, spriteId);
      return {
        id: key, front: frame(sp.front), back: frame(sp.back), heightM: form?.heightM ?? def?.heightM ?? sp.sizeScale * LEGACY_BODY_M, types, isAlpha,
        ...(isShiny ? { isShiny: true, shinyPalette: shinyPaletteOf(speciesId) } : {}), ...(aura !== undefined ? { aura } : {}), ...(SOFT_AURA_RIM[spriteId ?? ''] !== undefined ? { auraRim: SOFT_AURA_RIM[spriteId ?? '']! } : {}),
        ...(BACK_FULL_HEIGHT.has(speciesId) ? { backFullHeight: true } : {}),
        model: spriteId ?? speciesId,
      };
    },
    get speciesCount() {
      return Object.keys(m.sprites).length;
    },
  };
}

let pending: Promise<CreatureManifest | null> | null = null;

/** Fetches the manifest once (null when the pipeline output is absent). */
export function loadCreatureManifest(): Promise<CreatureManifest | null> {
  pending ??= fetch(`${CREATURE_BASE}creatures.manifest.json`, { priority: 'high' } as RequestInit)
    .then(async (r) => (r.ok ? ((await r.json()) as CreatureManifest) : null))
    .catch(() => null);
  return pending;
}
