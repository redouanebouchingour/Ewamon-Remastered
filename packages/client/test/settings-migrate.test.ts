/**
 * Stored settings brought up to date (`migrateSettings`): version 3 turns the old 2D default of "Ewamons overworld"
 * into the 3D bodies, keeps the battle look, and leaves a current blob alone.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, SETTINGS_VERSION, migrateSettings } from '../src/state/settings';
import type { GraphicsSettings } from '../src/state/settings';

const g = (over: Partial<GraphicsSettings>): GraphicsSettings => ({ ...DEFAULT_SETTINGS.graphics, ...over });

describe('settings migrate', () => {
  it('the overworld defaults to 3D, battle stays 2D', () => {
    expect(DEFAULT_SETTINGS.graphics.creaturesWorld).toBe('3d');
    expect(DEFAULT_SETTINGS.graphics.creaturesBattle).toBe('2d');
    expect(SETTINGS_VERSION).toBe(3);
  });

  it('a stored 2D overworld from before version 3 becomes 3D; the battle look and other values are kept', () => {
    const out = migrateSettings({ graphics: g({ creaturesWorld: '2d', creaturesBattle: '3d', bloom: false }) }, 2);
    expect(out.graphics?.creaturesWorld).toBe('3d');
    expect(out.graphics?.creaturesBattle).toBe('3d');
    expect(out.graphics?.bloom).toBe(false);
  });

  it('version 1 also gets the detail distance step', () => {
    const out = migrateSettings({ graphics: g({ detailDistance: 'max', creaturesWorld: '2d' }) }, 1);
    expect(out.graphics?.detailDistance).toBe('auto');
    expect(out.graphics?.creaturesWorld).toBe('3d');
  });

  it('a 2D chosen at version 3 stays 2D; no graphics blob passes through', () => {
    expect(migrateSettings({ graphics: g({ creaturesWorld: '2d' }) }, 3).graphics?.creaturesWorld).toBe('2d');
    expect(migrateSettings({}, 2)).toEqual({});
    expect(migrateSettings(undefined, 2)).toEqual({});
  });
});
