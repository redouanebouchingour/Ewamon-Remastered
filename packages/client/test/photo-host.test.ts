// @vitest-environment jsdom
/** Photo mode in the world: when it opens, what it borrows, and that every way out gives all of it back. */
import { Vector3 } from 'three';
import type * as RenderModule from '@ewa/render';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const studio = vi.hoisted(() => ({ made: null as null | Record<string, unknown> }));
vi.mock('@ewa/render', async (load) => {
  const real = await load<typeof RenderModule>();
  return {
    ...real,
    rendererInternals: () => ({ day: { timeOfDay: 0.4, currentWeather: 'rain' } }),
    createPhotoStudio: () => studio.made,
  };
});

import { PhotoCamera } from '@ewa/render';
import { createPhotoHost } from '../src/scene/photoHost';
import type { PhotoHostDeps } from '../src/scene/photoHost';
import { closePhotoMode, leavePhotoMode, openPhotoMode, openPhotoWith, photoStage, usePhotoStore } from '../src/photo/state';
import { useNotificationsStore } from '../src/state/notifications';

function make() {
  const log: string[] = [];
  let active = false;
  const camera = new PhotoCamera(() => 0);
  const source = Object.assign(document.createElement('canvas'), { width: 1440, height: 900 });
  studio.made = {
    camera, get active() { return active; },
    begin: vi.fn((feet: Vector3, angle: number | null) => { active = true; camera.reset(feet, angle ?? 0); log.push('begin'); }),
    frame: vi.fn(), setLook: vi.fn(), focusNow: () => 3, size: (k: number) => ({ width: 1440 * k, height: 900 * k }),
    capture: vi.fn((_k: unknown, read: (c: HTMLCanvasElement) => unknown) => read(source)),
    end: vi.fn(() => { active = false; log.push('end'); }),
  };
  const actors = {
    feetOf: (_id: string, out: Vector3) => out.set(2, 0, 2), setHidden: vi.fn(), setSceneLook: vi.fn(), clearScene: vi.fn(), setEmote: vi.fn(), setTransform: vi.fn(),
    emoteOf: vi.fn(() => ({ n: 0, left: 0 })),
  };
  const followers = { setPosed: vi.fn(), positionOf: () => null };
  const team = { gather: vi.fn(), dismiss: vi.fn(), frame: vi.fn(), frameLead: vi.fn(), arrived: true, cast: vi.fn(() => [{ x: 4, y: 0, z: 2, r: 0.5, h: 1 }]) };
  const w = { refusal: null as string | null, zone: 'mirevale' as string | null, hud: true, riding: false, fire: false, hill: null as null | ((x: number, z: number) => number) };
  const renderer = { renderer: { domElement: source }, actors, setTimeOfDay: vi.fn((t: number) => void log.push(`time ${t}`)), setWeather: vi.fn((k: string) => void log.push(`weather ${k}`)) };
  const deps = {
    renderer, part3: { actors, followers },
    director: { hold: (on: boolean) => void log.push(`hold ${on}`), get handle() { const h = w.hill; return h === null ? null : { collider: { sample: h } }; }, pocket: null, get currentZone() { return w.zone; } },
    selfId: () => 'me', selfPose: () => ({ x: 2, z: 2, angle: 0 }), refusal: () => w.refusal, zoneName: () => 'Mirevale', trainerName: () => 'Noor',
    hasFollower: () => true, members: () => [{ id: 'a', name: 'Mossling', speciesId: 'mossling', form: null, shiny: false }], team, clearLine: () => true, atFire: () => w.fire, riding: () => w.riding, firstPerson: () => false, setHudVisible: (on: boolean) => void log.push(`hud ${on}`), hudVisible: () => w.hud, click: vi.fn(), kept: vi.fn(),
  };
  const host = createPhotoHost(deps as unknown as PhotoHostDeps)!;
  return { host, log, w, actors, followers, team, renderer, deps, camera, studio: studio.made as Record<string, ReturnType<typeof vi.fn>> };
}
let t: ReturnType<typeof make>;
const store = () => usePhotoStore.getState();
const toasts = () => useNotificationsStore.getState().toasts.map((x) => x.text);

beforeEach(() => { t = make(); });
afterEach(() => { t.host.dispose(); store().setShot(null); });

function opened(): void { openPhotoMode(); t.host.frame(16); }

describe('opening', () => {
  it('holds the zone, hides the HUD and tells the controls where they are', () => {
    opened();
    expect(t.log).toEqual(['hold true', 'hud false', 'begin']);
    expect(store().open).toBe(true);
    expect(store().info).toMatchObject({ zone: 'Mirevale', trainer: 'Noor', hour: 0.4, lead: true, gather: true, fire: false, about: null, two: { width: 2880, height: 1800 } });
  });

  it('waits for the menu to close, not for a battle: that it says at once', () => {
    t.w.refusal = 'menu'; openPhotoMode(); t.host.frame(16); t.host.frame(400);
    expect(t.host.active).toBe(false);
    t.w.refusal = null; t.host.frame(16);
    expect(t.host.active).toBe(true);
    closePhotoMode();
    t.w.refusal = 'Not right now.'; openPhotoMode(); t.w.refusal = null; t.host.frame(16);
    expect(t.host.active).toBe(false); expect(toasts()).toContain('Not right now.');
  });
});

describe('while it is open', () => {
  it('the hour and the weather are the picture\'s alone, and only written when they change', () => {
    opened(); t.log.length = 0;
    t.host.frame(16); expect(t.log).toEqual([]);
    store().set({ time: 0.8, weather: 'hail' }); t.host.frame(16); t.host.frame(16);
    expect(t.log).toEqual(['time 0.8', 'weather hail']);
    store().set({ time: null, weather: 'live' }); t.host.frame(16);
    expect(t.log.slice(2)).toEqual(['time 0.4', 'weather rain']);
  });

  it('a pose is kept up: started again as it runs out, dropped with the trainer', () => {
    opened(); store().set({ pose: 1 }); t.host.frame(16);
    expect(t.actors.setEmote.mock.calls).toEqual([['me', 1]]);
    t.actors.emoteOf.mockReturnValue({ n: 1, left: 0.6 }); t.host.frame(16); expect(t.actors.setEmote).toHaveBeenCalledTimes(1);
    t.actors.emoteOf.mockReturnValue({ n: 1, left: 0.02 }); t.host.frame(16); expect(t.actors.setEmote).toHaveBeenCalledTimes(2);
    store().set({ trainer: false }); t.host.frame(16);
    expect(t.actors.setEmote).toHaveBeenLastCalledWith('me', 0); expect(t.actors.setHidden).toHaveBeenLastCalledWith('me', true, true);
  });

  it('calls the team out once, for where the lens is, poses it every frame and sends it back', () => {
    opened(); expect(t.team.frameLead).toHaveBeenCalled(); expect(t.team.gather).not.toHaveBeenCalled();
    store().set({ who: 'team' }); t.host.frame(16); t.host.frame(16);
    expect(t.team.gather.mock.calls).toEqual([[2, 2, expect.any(Number), null]]); expect(t.team.frame).toHaveBeenCalledTimes(2);
    expect(t.followers.setPosed).toHaveBeenLastCalledWith('me', true, false);
    t.camera.orbit(1, 0); photoStage()!.gather(); expect(t.team.gather).toHaveBeenLastCalledWith(2, 2, t.camera.yaw, null);
    store().set({ who: 'none' }); t.host.frame(16); expect(t.team.dismiss).toHaveBeenCalledTimes(1);
    closePhotoMode(); expect(t.team.dismiss).toHaveBeenCalledTimes(2);
  });

  it('frames everybody again when the shape changes, until the player takes the camera', () => {
    opened(); store().set({ who: 'team' }); t.host.frame(16); t.host.frame(16);
    const wide = t.camera.distance;
    store().set({ aspect: '9:16' }); t.host.frame(16); const tall = t.camera.distance; expect(tall).toBeGreaterThan(wide);
    photoStage()!.orbit(40, 0); const own = t.camera.distance;
    store().set({ aspect: 'free' }); t.host.frame(16); expect(t.camera.distance).toBe(own);
    photoStage()!.frameAll(); t.host.frame(16); expect(t.camera.distance).toBeLessThan(tall);
  });

  it('looks over a hill, or round it at a fire, until everybody is in sight', () => {
    // a ridge on the side the trainer faces, two metres high
    t.w.hill = (_x, z) => (z > 4 && z < 7 ? 2 : 0); t.w.fire = true;
    opened(); t.host.frame(16); t.host.frame(16);
    const at = t.camera.position; const y = (z: number): number => at.y + (0.8 - at.y) * ((z - at.z) / (2 - at.z));
    expect(at.z < 4 || (y(4.1) > 2 && y(6.9) > 2)).toBe(true);
  });

  it('at a fire no big one stands before its trainer', () => {
    // a wide one between the trainer (2, 2) and the side the lens would take
    t.team.cast.mockReturnValue([{ x: 2, y: 0, z: 4, r: 1, h: 2.6 }]); t.w.fire = true;
    opened(); t.host.frame(16); t.host.frame(16);
    const p = t.camera.position; const near = Math.hypot(2 - p.x, 2 - p.z) < Math.hypot(2 - p.x, 4 - p.z);
    const off = Math.abs((2 - p.x) * (2 - p.z) - (4 - p.z) * (2 - p.x)) / Math.hypot(2 - p.x, 4 - p.z);
    expect(near || off > 0.9, 'before it, or well beside it').toBe(true);
  });

  it('calls the one that walks along to the trainer\'s side, alone', () => {
    opened(); photoStage()!.gather(); t.host.frame(16);
    expect(t.team.gather).toHaveBeenLastCalledWith(2, 2, expect.any(Number), 'a');
    expect(t.followers.setPosed).toHaveBeenLastCalledWith('me', true, false);
    store().set({ who: 'none' }); t.host.frame(16); expect(t.team.dismiss).toHaveBeenCalled();
    store().set({ who: 'lead' }); t.host.frame(16); expect(t.followers.setPosed).toHaveBeenLastCalledWith('me', true, true);
  });

  it('at a fire the whole team is in it from the start; an offer of the world brings its words', () => {
    t.w.fire = true; opened(); expect(store().setup.who).toBe('team'); closePhotoMode(); t.w.fire = false;
    openPhotoWith({ about: 'The day it became Rambull', who: 'lead', moment: 'evolved', creatureId: 'a' }); t.host.frame(16);
    expect(store().info!.about).toBe('The day it became Rambull'); expect(store().setup.frame).toBe('title');
    closePhotoMode(); opened(); expect(store().info!.about).toBeNull();
  });

  it('looks into the lens with the head, and turns the body only when the neck would not do', () => {
    opened(); store().set({ trainerLooks: true });
    t.camera.reset(new Vector3(2, 0, 2), 0); t.host.frame(16);
    expect(t.actors.setSceneLook.mock.lastCall![1]).toBeInstanceOf(Vector3);
    expect(t.actors.setTransform.mock.lastCall![3]).toBe(0);
    t.camera.orbit(Math.PI - 0.4, 0); t.host.frame(16);
    expect(Math.abs(t.actors.setTransform.mock.lastCall![3])).toBeGreaterThan(1.5);
    store().set({ pose: 2 }); t.host.frame(16);                                      // an emote has the head: the body faces the lens
    const lens = t.camera.position;
    expect(t.actors.setTransform.mock.lastCall![3]).toBeCloseTo(Math.atan2(lens.x - 2, lens.z - 2), 6);
    t.w.riding = true; t.actors.setTransform.mockClear(); t.host.frame(16);
    expect(t.actors.setTransform).not.toHaveBeenCalled();
  });

  it('held keys move the camera by time, not by frames, and stop with the key', () => {
    opened();
    const run = (ms: number, step: number): number => {
      t.camera.reset(new Vector3(2, 0, 2), 0); const from = t.camera.yaw;
      photoStage()!.key('ArrowRight', true); for (let k = 0; k < ms; k += step) t.host.frame(step); photoStage()!.key('ArrowRight', false);
      return t.camera.yaw - from;
    };
    const slow = run(480, 48); expect(slow).toBeGreaterThan(0.3); expect(run(480, 16)).toBeCloseTo(slow, 6);
    const at = t.camera.yaw; t.host.frame(16); expect(t.camera.yaw).toBe(at);
    photoStage()!.key('KeyE', true); t.host.frame(100); expect(store().setup.roll).toBeGreaterThan(2);
  });
});

describe('leaving', () => {
  const back = (): void => {
    expect(t.log.slice(-5)).toEqual(['end', 'weather rain', 'time 0.4', 'hold false', 'hud true']);
    expect(t.actors.setHidden).toHaveBeenLastCalledWith('me', false);
    expect(t.actors.clearScene).toHaveBeenCalledWith('me');
    expect(t.actors.setEmote).toHaveBeenLastCalledWith('me', 0);
    expect(t.followers.setPosed).toHaveBeenLastCalledWith(null);
    expect(store().open).toBe(false); expect(t.host.active).toBe(false);
  };
  const busy = (): void => { opened(); store().set({ weather: 'hail', time: 0.9, pose: 7, trainerLooks: true, who: 'none' }); t.host.frame(16); };

  it('gives everything back in one step, whoever closes it', () => { busy(); closePhotoMode(); back(); });
  it('a battle, a challenge, a lost connection: whatever stands in the way ends it by the next frame', () => { busy(); t.w.refusal = 'Not right now.'; t.host.frame(16); back(); });
  it('the renderer going down too', () => { busy(); t.host.dispose(); back(); expect(photoStage()).toBeNull(); });

  it('another zone under the player ends it without the old hour', () => {
    busy(); t.w.zone = 'ash_route'; t.host.frame(16);
    expect(t.log.slice(-4)).toEqual(['end', 'weather rain', 'hold false', 'hud true']);
  });

  it('a HUD the player had switched off stays off', () => { t.w.hud = false; opened(); closePhotoMode(); expect(t.log.at(-1)).toBe('hud false'); });
  it('closing what is not open touches nothing', () => { closePhotoMode(); expect(t.log).toEqual([]); });
});

describe('somebody comes while a picture is up', () => {
  const written = (): void => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn(), fillRect: vi.fn(), fillText: vi.fn(), measureText: () => ({ width: 10 }), beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), closePath: vi.fn(), fill: vi.fn() } as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(`data:image/png;base64,${btoa('png')}`);
    URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = vi.fn();
  };
  /** the encoder answers, or (a busy machine) never does */
  const encoder = (answers: boolean): void => void vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => { if (answers) cb(new Blob(['x'])); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('a challenge or a lost connection ends photo mode, never the picture; the player leaving ends both', async () => {
    written(); encoder(true); opened();
    const shot = (await photoStage()!.take())!;
    t.w.refusal = 'Not right now.'; t.host.frame(16);
    expect(t.host.active).toBe(false); expect(store()).toMatchObject({ open: false, shot }); expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    t.w.refusal = null; opened(); expect(store().shot).toBe(shot);
    leavePhotoMode(); expect(store()).toMatchObject({ open: false, shot: null }); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
  });

  it('one that is still being written is finished on the spot, with its occasion', async () => {
    written(); encoder(false);
    openPhotoWith({ about: 'A shiny', who: 'lead', moment: 'shiny', creatureId: 'a' }); t.host.frame(16);
    const p = photoStage()!.take(); t.w.refusal = 'Not right now.'; t.host.frame(16);
    expect(t.host.active).toBe(false);
    const shot = (await p)!; expect(shot).toMatchObject({ moment: 'shiny', about: 'a' }); expect(shot.blob.size).toBe(3); expect(store().shot).toBe(shot);
  });

  it('one the player walks away from is not', async () => {
    written(); encoder(false); opened();
    const p = photoStage()!.take(); leavePhotoMode();
    expect(await p).toBeNull(); expect(store().shot).toBeNull();
  });
});

describe('taking it', () => {
  it('reads the frame in the task that drew it, crops it and hands over a named PNG', async () => {
    const drawn = vi.fn();
    const make2d = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: drawn, fillRect: vi.fn(), fillText: vi.fn(), measureText: () => ({ width: 10 }), beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), closePath: vi.fn(), fill: vi.fn() } as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => void setTimeout(() => cb(new Blob(['x'], { type: 'image/png' })), 0));
    URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = vi.fn();
    opened(); store().set({ aspect: '1:1', scale: 2 });
    const p = photoStage()!.take();
    expect(drawn).toHaveBeenCalledTimes(2);                                          // before anything is awaited
    expect(t.studio['capture']!.mock.calls[0]![0]).toEqual({ width: 2160, height: 2160 });
    expect(t.host.developing).toBe(true);                                            // no frames while the PNG is written
    const shot = (await p)!;
    expect(t.host.developing).toBe(false);
    expect([shot.width, shot.height]).toEqual([900, 900]); expect(shot.name).toMatch(/^ewamon-mirevale-\d{8}-\d{6}\.png$/);
    expect(store().shot).toBe(shot); expect(shot).toMatchObject({ who: ['a'], moment: null, about: null }); expect(t.deps.click).toHaveBeenCalledTimes(1);
    make2d.mockRestore(); vi.restoreAllMocks();
  });
});
