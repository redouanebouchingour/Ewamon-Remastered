/**
 * Ewa Utopia (SPEC §20.4.12): the landmarks always stand; a star stone leaves once its flag is held.
 */
import { describe, expect, it } from 'vitest';
import { UTOPIA_LANDMARKS, UTOPIA_STAR_STONES, utopiaStarFlag } from '@ewa/content';
import { utopiaSetPieces } from '../src/scene/SceneDirector';

describe('Ewa Utopia set pieces', () => {
  it('places every landmark and the star stones not yet taken, each with its model', () => {
    const none = utopiaSetPieces(new Set());
    expect(none).toHaveLength(UTOPIA_LANDMARKS.length + UTOPIA_STAR_STONES.length);
    expect(new Set(none.map((p) => p.id)).size).toBe(none.length);
    for (const p of none) expect(p.model).toMatch(/^ulm_/);
    const two = utopiaSetPieces(new Set([utopiaStarFlag(1), utopiaStarFlag(5)]));
    expect(two).toHaveLength(UTOPIA_LANDMARKS.length + UTOPIA_STAR_STONES.length - 2);
    expect(two.some((p) => p.id === 'utopia:star:1')).toBe(false);
    expect(two.some((p) => p.id === 'utopia:star:2')).toBe(true);
  });
});
