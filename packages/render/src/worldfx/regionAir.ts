/**
 * SPEC §10.5.12 (2026-12-20): a wild zone region's air. Where a region carries a look (`ZoneRegion.look`), the air over
 * it is its own while the camera focus stands in it: the fog takes the look's colour and density (eased by
 * `DayCycle.setRegionAir`) and the ambient motes its day and night profiles (`AmbientMotes.setLook`). Pure data.
 *
 * - `fungal`: a violet spore fog, three times the zone's density; drifting spores by day, glowing spores at night.
 * - `crystal`: a clear air with a faint violet tint (thinner than the zone's); glints by day, a slow prism shimmer of coloured motes at night.
 * - `cloud`: a pale, wet air over the cloud sea; wisps of cloud blowing across the isles day and night.
 */
import type { RegionLook } from '../contracts.js';
import type { AmbientProfileId } from './ambient.js';

export interface RegionAir {
  /** the fog colour at night and at noon (sRGB) and how far it replaces the palette's (0..1) */
  readonly fog: readonly [night: string, noon: string];
  readonly mix: number;
  /** the fog density's multiple of the palette's */
  readonly densityMul: number;
  /** the ambient motes by day and at night */
  readonly motes: readonly [day: AmbientProfileId, night: AmbientProfileId];
}

export const REGION_AIR: Readonly<Record<RegionLook, RegionAir>> = Object.freeze({
  fungal: { fog: ['#160d26', '#9a8cb4'], mix: 0.8, densityMul: 3, motes: ['sporeFog', 'sporeGlow'] },
  crystal: { fog: ['#100a22', '#d8d2e6'], mix: 0.3, densityMul: 0.8, motes: ['glints', 'prism'] },
  cloud: { fog: ['#1c2436', '#e6edf5'], mix: 0.65, densityMul: 1.6, motes: ['cloudWisp', 'cloudWisp'] },
});
