// @vitest-environment jsdom
/** §20.5.10: the light of a scene runs on to the world's own hour, never backwards, and waits for an hour it does not know yet. */
import { describe, expect, it } from 'vitest';
import { createSceneDirector } from '../src/scene/SceneDirector';

function dir() {
  const times: number[] = [];
  const noop = (): undefined => undefined;
  const any = new Proxy({}, { get: () => noop });
  const d = createSceneDirector({
    renderer: { setTimeOfDay: (t: number) => { times.push(t); }, setWeather: noop, setShadow: noop, setSkyMood: noop, setAmbient: noop, setHarvestLevel: noop, stage: any, actors: any, camera: any },
    hud: any, audio: any, targets: any, selfId: () => 'me', flags: () => new Set<string>(), interactKey: () => 'E', onZone: noop, setInputEnabled: noop, setAccentType: noop, reducedMotion: () => false,
  } as unknown as Parameters<typeof createSceneDirector>[0]);
  return { d, times };
}

describe('the light after a scene', () => {
  it('waits behind the scene, then runs on through the day to the newest hour', () => {
    const { d, times } = dir();
    d.setTimeOfDay(0.9);
    d.hold(true);
    d.setTimeOfDay(0.95);
    expect(times).toEqual([0.9]);
    d.hold(false);
    d.easeTime(0.56, 1000);
    times.length = 0;
    for (let i = 0; i < 25; i++) d.step(50);
    expect(times[0]).toBeGreaterThanOrEqual(0.56);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(times[times.length - 1]).toBeCloseTo(0.95);
  });

  it('passes midnight instead of turning back, and waits for an hour it does not know', () => {
    const { d, times } = dir();
    d.easeTime(0.9, 400);
    times.length = 0;
    d.step(200);
    expect(times).toEqual([]);
    d.setTimeOfDay(0.1);
    expect(times).toEqual([]);
    d.step(200);
    expect(times[0]! > 0.9 || times[0]! < 0.1).toBe(true);
    d.step(300);
    expect(times[times.length - 1]).toBeCloseTo(0.1);
  });
});
