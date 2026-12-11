/**
 * Arena PvP: while render's stadium backdrop stands (scene/arenaBackdrop.ts), the battle camera frames its bowl
 * (`CameraRig.setArenaFraming`, render IMPLEMENTATION-NOTES "Arena battle framing"); disposing it turns that off.
 */
import { describe, expect, it, vi } from 'vitest';
import { Group, Scene } from 'three/webgpu';
import type { Renderer } from '@ewa/render';
import { mountArenaBackdrop } from '../src/scene/arenaBackdrop';

describe('arena backdrop: the battle camera frames the bowl', () => {
  it('turns the arena framing on with the stadium and off with its dispose (once)', () => {
    const setArenaFraming = vi.fn();
    const r = { scene: new Scene(), camera: { setArenaFraming } } as unknown as Renderer;
    const mod = { createArenaBackdrop: () => ({ root: new Group(), update: () => undefined, dispose: () => undefined }) };
    const m = mountArenaBackdrop(r, mod)!;
    expect(setArenaFraming.mock.calls).toEqual([[true]]);
    m.dispose();
    m.dispose();
    expect(setArenaFraming.mock.calls).toEqual([[true], [false]]);
  });

  it('a rig without it (a fake) still mounts the stadium', () => {
    const r = { scene: new Scene(), camera: {} } as unknown as Renderer;
    const mod = { createArenaBackdrop: () => ({ root: new Group(), update: () => undefined, dispose: () => undefined }) };
    const m = mountArenaBackdrop(r, mod);
    expect(m).not.toBeNull();
    m!.dispose();
  });
});
