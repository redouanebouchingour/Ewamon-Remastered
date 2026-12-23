// @vitest-environment jsdom
/** §20.5.10: the cutscene director on fakes: one clock, what it borrows and gives back, holds, skip, release. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SceneDef, SceneShot } from '@ewa/content';
import type { StageRequest } from '@ewa/render';
import { live, useCutsceneStore } from '../src/cutscene/state';
import { CutsceneDirector, READY_MS, SKIP_HOLD_MS } from '../src/scene/CutsceneDirector';
import type { CutsceneDeps } from '../src/scene/CutsceneDirector';

const cam = { from: { pos: [0, 1.5, 4], look: [0, 1.5, 0] } } as const;
const scene = (shots: readonly SceneShot[], o: Partial<SceneDef> = {}): SceneDef => ({
  id: 'test_scene', title: 'A test', size: 'film', recap: 'It happened.',
  parts: [{ zoneId: 'mirevale', anchor: { kind: 'npc', id: 'mirevale.wynn' }, cast: [{ kind: 'person', id: 'wynn', name: 'Prof. Wynn', look: 'x', npc: 'mirevale.wynn', at: [0, 0, 0], yaw: 0 }], shots }],
  ...o,
});

function rig(o: { sets?: readonly string[]; ready?: boolean; frame?: boolean; hidden?: () => boolean } = {}) {
  const log: string[] = [];
  let at = 'mirevale';
  let req: StageRequest | null = null;
  const target = new EventTarget();
  const d: CutsceneDeps = {
    stage: { begin: (r) => { req = r; log.push('begin'); }, end: () => { if (req !== null) log.push('end'); req = null; }, get ready() { return o.ready ?? true; } },
    audio: { voiceMs: () => 1000, preload: () => Promise.resolve(), start: () => log.push('audio'), voice: (k) => log.push(`voice:${k.split('-')[0]}`), level: () => 0.4, hushVoice: () => undefined, cue: (a) => log.push(`cue:${a.a}`), pause: (on) => log.push(`pause:${String(on)}`), stop: () => log.push('silence') },
    zoneId: () => at as 'mirevale',
    frameOf: () => (o.frame === false ? null : { x: 4, z: -14, yaw: 0 }),
    bodyOf: () => ({ body: { kind: 'person', look: 'x', name: '' }, heightM: 1.7 }),
    crowdOf: () => [],
    clearSet: (n, on) => log.push(`set:${n.join()}:${String(on)}`),
    hold: (on) => log.push(`hold:${String(on)}`),
    env: { time: () => undefined, weather: () => undefined, grey: () => undefined },
    enterSet: (z: string | null) => { if (o.sets?.includes(z ?? '') !== true) return Promise.resolve(false); at = z as string; log.push(`zone:${at}`); return Promise.resolve(true); },
    zoneGrey: () => 1,
    playerName: () => 'Redfern',
    setInputEnabled: (on) => log.push(`input:${String(on)}`),
    inputAfter: () => true,
    setHudVisible: (on) => log.push(`hud:${String(on)}`),
    hudVisible: () => true,
    tellServer: (on) => log.push(`server:${String(on)}`),
    reduced: () => false,
    target,
    hidden: o.hidden ?? (() => false),
  };
  const dir = new CutsceneDirector(d);
  const key = (type: 'keydown' | 'keyup', code = 'Space'): void => void target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, repeat: false }));
  const run = (ms: number, step = 20): void => { for (let t = 0; t < ms; t += step) dir.tick(step); };
  return { dir, log, key, run, clock: () => req?.clock() ?? -1, begun: () => new Promise<void>((r) => setTimeout(r, 0)) };
}
const ui = () => useCutsceneStore.getState();
const RESTORED = ['server:false', 'hold:false', 'hud:true', 'input:true'];

beforeEach(() => { ui().reset(); live.curtain = 0; live.skip = 0; });

describe('CutsceneDirector', () => {
  it('locks, plays on one clock, speaks its lines, and gives everything back', async () => {
    const r = rig();
    const released = vi.fn();
    const done = r.dir.play(scene([{ cam, say: [{ who: 'wynn', beat: 0 }] }, { ms: 1000, cam }]), { beat: { lines: ['Hello.'], after: [] }, onRelease: released });
    await r.begun();
    expect(r.log.slice(0, 5)).toEqual(['input:false', 'hud:false', 'hold:true', 'server:true', 'audio']);
    expect(ui().scene).toMatchObject({ id: 'test_scene', size: 'film' });
    r.run(500);
    expect(ui().subtitle).toEqual({ speaker: 'Prof. Wynn', text: 'Hello.', over: false });
    expect(r.log).toContain('voice:prof');
    expect(released).not.toHaveBeenCalled();
    r.run(4000);
    expect(await done).toBe('played');
    expect(released).toHaveBeenCalledTimes(1);
    expect(r.log.filter((x) => RESTORED.includes(x))).toEqual(RESTORED);
    expect(r.log).toContain('set:mirevale.wynn:false');
    expect([ui().scene, ui().subtitle, ui().recap]).toEqual([null, null, null]);
  });

  it('the release cue lets the world change once, before the end', async () => {
    const r = rig();
    const released = vi.fn();
    const done = r.dir.play(scene([{ ms: 1000, cam, do: [{ a: 'release', t: 500 }] }]), { onRelease: released });
    await r.begun();
    r.run(480);
    expect(released).not.toHaveBeenCalled();
    // the stage fires cues as its clock passes them; the fake stands in for it
    expect(r.clock()).toBeGreaterThan(400);
    r.run(2000);
    await done;
    expect(released).toHaveBeenCalledTimes(1);
  });

  it('holding the key skips to the recap, a tap does not; a scene let go early gives back the same things', async () => {
    const r = rig();
    const released = vi.fn();
    const done = r.dir.play(scene([{ ms: 60_000, cam }]), { onRelease: released });
    await r.begun();
    r.key('keydown'); r.run(SKIP_HOLD_MS / 2); r.key('keyup');
    expect([r.dir.active, live.skip]).toEqual([true, 0]);
    r.key('keydown'); r.run(SKIP_HOLD_MS + 40);
    expect(await done).toBe('skipped');
    expect(ui().recap).toEqual({ title: 'A test', text: 'It happened.' });
    expect(released).toHaveBeenCalledTimes(1);
    expect(r.log.filter((x) => RESTORED.includes(x))).toEqual(RESTORED);
  });

  it('a skip goes straight to a choice, never past it', async () => {
    const r = rig();
    let answer = (): void => undefined;
    const onHold = vi.fn(() => new Promise<void>((res) => { answer = res; }));
    const done = r.dir.play(scene([{ ms: 30_000, cam }, { ms: 5000, cam, hold: 'starter' }, { ms: 500, cam }]), { onHold });
    await r.begun();
    r.run(100);
    r.dir.skip(); r.run(60);
    expect(onHold).toHaveBeenCalledWith('starter');
    expect(ui().hold).toBe('starter');
    r.dir.skip(); r.run(60_000, 100);
    expect(r.dir.active).toBe(true);
    answer(); await r.begun();
    r.run(1000);
    expect(await done).toBe('played');
  });

  it('a conversation goes on with a tap: the line is cut short, a page is turned', async () => {
    const r = rig();
    const done = r.dir.play(scene([{ cam, say: [{ who: 'wynn', text: 'One.' }], hold: 'page' }, { cam, say: [{ who: 'wynn', text: 'Two.' }] }], { size: 'talk' }));
    await r.begun();
    r.run(300);
    r.key('keydown'); r.key('keyup'); r.run(1000);
    expect(ui().hold).toBe('page');
    r.run(5000);
    expect(ui().hold).toBe('page');
    r.key('keydown'); r.key('keyup'); r.run(400);
    expect(ui().subtitle?.text).toBe('Two.');
    r.run(3000);
    expect(await done).toBe('played');
  });

  it('never hangs: bodies that do not load, an anchor that is not there, another zone that cannot be staged', async () => {
    const slow = rig({ ready: false });
    const a = slow.dir.play(scene([{ ms: 700, cam }]));
    await slow.begun();
    slow.run(READY_MS - 100);
    expect(slow.clock()).toBe(0);
    slow.run(2000);
    expect(await a).toBe('played');
    expect(await rig({ frame: false }).dir.play(scene([{ ms: 700, cam }]))).toBe('played');
    const s = scene([{ ms: 700, cam }]);
    expect(await rig().dir.play({ ...s, parts: [{ ...s.parts[0]!, zoneId: 'solenne' }] })).toBe('played');
  });

  it('a part in another zone is entered behind the curtain, and home is back before the player is', async () => {
    const r = rig({ sets: ['the_rift', 'mirevale'] });
    const s = scene([{ ms: 700, cam }]);
    const done = r.dir.play({ ...s, parts: [s.parts[0]!, { ...s.parts[0]!, zoneId: 'the_rift', shots: [{ ms: 900, cam, say: [{ who: 'wynn', text: '{you}.' }] }] }] });
    await r.begun(); r.run(800); await r.begun(); await r.begun(); r.run(400);
    expect(r.log).toContain('zone:the_rift');
    expect(ui().subtitle?.text).toBe('Redfern.');
    r.run(3000);
    expect(live.curtain).toBe(1);
    expect(r.log).not.toContain('input:true');
    expect(await done).toBe('played');
    expect(r.log.indexOf('zone:mirevale')).toBeLessThan(r.log.indexOf('input:true'));
  });

  it('a hidden tab stops the clock and the sound; cancel tells no beat and shows no recap', async () => {
    let hidden = false;
    const r = rig({ hidden: () => hidden });
    const released = vi.fn();
    const done = r.dir.play(scene([{ ms: 5000, cam }]), { onRelease: released });
    await r.begun();
    r.run(200);
    const at = r.clock();
    hidden = true; r.run(2000);
    expect(r.clock()).toBe(at);
    expect(r.log).toContain('pause:true');
    hidden = false; r.run(200);
    expect(r.clock()).toBeGreaterThan(at);
    r.dir.cancel();
    expect(await done).toBe('cancelled');
    expect(released).not.toHaveBeenCalled();
    expect(ui().recap).toBeNull();
  });
});
