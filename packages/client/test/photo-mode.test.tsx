// @vitest-environment jsdom
/** Photo mode on screen and what becomes of the picture: the crop, the frame, the controls, the keys, saving and leaving. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PHOTO_LOOK_IDS } from '@ewa/render';
import { OUT, cropRect, dayLine, drawFrame, photoName, whoLine } from '../src/photo/compose';
import { KEPT_MS, LOOKS, POSES, PhotoMode, clock } from '../src/photo/PhotoMode';
import { DEFAULT_SETUP, bindPhotoStage, captionOf, closePhotoMode, leavePhotoMode, openPhotoMode, usePhotoStore } from '../src/photo/state';
import type { PhotoInfo, PhotoStage } from '../src/photo/state';
import { setNavigator } from '../src/app/navigation';
import { MainMenu } from '../src/screens/MainMenu';
import { runForgets } from '../src/state/account';
import { startApplySettings } from '../src/state/applySettings';
import { DEFAULT_SETTINGS, useSettingsStore } from '../src/state/settings';
import { useUiStore } from '../src/state/ui';
import { setPanelOpen } from '../src/ui/overlays';

const TEAM = [{ id: 'a', name: 'Mossling', speciesId: 'mossling', form: null, shiny: false }, { id: 'b', name: 'Biscuit', speciesId: 'rambull', form: null, shiny: true }];
const INFO: PhotoInfo = { zone: 'Mirevale', trainer: 'Noor', hour: 0.5, team: TEAM, lead: true, gather: true, fire: false, about: null, indoors: false, riding: false, one: { width: 1440, height: 900 }, two: { width: 2880, height: 1800 } };
const SHOT = { id: 1, blob: new Blob(['png'], { type: 'image/png' }), url: 'blob:photo', width: 900, height: 900, name: 'ewamon-mirevale.png', who: ['a'], moment: null, about: null, plain: null };

function fakeStage() {
  const st = {
    request: vi.fn(), close: vi.fn(() => usePhotoStore.getState().end()), leave: vi.fn(() => { usePhotoStore.getState().end(); usePhotoStore.getState().setShot(null); }), kept: vi.fn(), orbit: vi.fn(), pan: vi.fn(), dolly: vi.fn(), key: vi.fn(), letGo: vi.fn(), reset: vi.fn(), gather: vi.fn(), frameAll: vi.fn(),
    subjectM: vi.fn(() => 4.2),
    take: vi.fn(async () => { usePhotoStore.getState().setShot(SHOT); return SHOT; }),
  } satisfies PhotoStage;
  return st;
}
let stage: ReturnType<typeof fakeStage>;
let undo: () => void;
let stopSettings: () => void;
const open = (p: Partial<PhotoInfo> = {}): void => act(() => usePhotoStore.getState().begin({ ...INFO, ...p }, {}));
const setup = () => usePhotoStore.getState().setup;

beforeEach(() => {
  stopSettings = startApplySettings();
  // the guide draws on a canvas jsdom has not got
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  stage = fakeStage();
  undo = bindPhotoStage(stage);
  URL.revokeObjectURL = vi.fn();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS });
  usePhotoStore.setState({ open: false, info: null, shot: null, kept: false, setup: DEFAULT_SETUP });
});
afterEach(() => {
  cleanup();
  undo();
  stopSettings();
  vi.restoreAllMocks();
  setPanelOpen(false);
  setNavigator(null);
});

describe('the picture', () => {
  it('is cut from the middle, as large as the shape allows, and never larger than what was drawn', () => {
    expect(cropRect(1440, 900, 'free')).toEqual({ x: 0, y: 0, w: 1440, h: 900 });
    expect(cropRect(1440, 900, '1:1')).toEqual({ x: 270, y: 0, w: 900, h: 900 });
    expect(cropRect(1440, 900, '16:9')).toEqual({ x: 0, y: 45, w: 1440, h: 810 });
    expect(cropRect(1440, 900, '4:5')).toEqual({ x: 360, y: 0, w: 720, h: 900 });
    for (const a of ['16:9', '1:1', '4:5', '9:16'] as const) {
      const r = cropRect(1919, 1079, a);
      expect(r.x).toBeGreaterThanOrEqual(0); expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(1919); expect(r.y + r.h).toBeLessThanOrEqual(1079);
    }
  });

  /** A context with one width for every letter, which remembers what it drew. */
  const recorder = () => {
    const rects: number[][] = []; const texts: { t: string; x: number; right: boolean }[] = [];
    const c = {
      fillStyle: '' as unknown, font: '', textAlign: 'left', textBaseline: '',
      fillRect: (...r: number[]) => void rects.push(r),
      measureText: (t: string) => ({ width: t.length * Number(/(\d+)px/.exec(c.font)![1]) * 0.42 }) as TextMetrics,
      fillText: (t: string, x: number) => void texts.push({ t, x, right: c.textAlign === 'right' }),
      beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {},
    };
    return { c, rects, texts };
  };

  const WORDS = { zone: 'Mirevale', trainer: 'Noor', who: 'Mossling and Biscuit', when: '25 December 2026' };

  it('has no frame unless asked; paper leaves the middle free', () => {
    const none = recorder(); drawFrame(none.c, 1000, 800, 'none', WORDS); expect(none.rects).toEqual([]);
    const paper = recorder(); drawFrame(paper.c, 1000, 800, 'paper', WORDS);
    expect(paper.rects).toHaveLength(4);
    for (const [x, y, w, h] of paper.rects as [number, number, number, number][]) expect(x <= 500 && x + w > 500 && y <= 400 && y + h > 400).toBe(false);
  });

  it('the broadcast bar names the game, the zone and the trainer, and what does not fit is cut, not squeezed', () => {
    const wide = recorder(); drawFrame(wide.c, 1600, 900, 'broadcast', WORDS, true);
    expect(wide.texts.map((t) => t.t)).toEqual(['EWAMON', 'MIREVALE', 'Noor']);
    expect(wide.texts[2]!.right).toBe(true);
    const tall = recorder(); drawFrame(tall.c, 506, 900, 'broadcast', { who: '', when: '', zone: 'The Long Forgewall Crossing Road Of The Old Kings', trainer: 'A_very_long_trainer_name' }, true);
    expect(tall.texts[1]!.t.endsWith('…')).toBe(true);
    expect(tall.texts.length).toBeLessThanOrEqual(3);
  });

  it('says who, where and when; a name too long for it is cut, and on a story nothing lies under the buttons', () => {
    const post = recorder(); drawFrame(post.c, 1080, 1080, 'title', WORDS);
    expect(post.texts.map((t) => t.t)).toEqual(['MOSSLING AND BISCUIT', 'Mirevale · 25 December 2026']);
    const alone = recorder(); drawFrame(alone.c, 1080, 1080, 'title', { ...WORDS, who: '' });
    expect(alone.texts[0]!.t).toBe('NOOR');
    // three names are written smaller before one of them is cut
    const three = recorder(); drawFrame(three.c, 1080, 1080, 'title', { ...WORDS, who: 'Bramblecub, Mossling and Rambull' });
    expect(three.texts[0]!.t).toBe('BRAMBLECUB, MOSSLING AND RAMBULL');
    const long = recorder(); drawFrame(long.c, 540, 960, 'title', { ...WORDS, who: 'Bartholomew the Third of the Marsh, Archibald of Saltmourn and Biscuit' }, true);
    expect(long.texts[0]!.t.endsWith('…')).toBe(true);
    for (const [, y, , h] of long.rects as [number, number, number, number][]) { expect(y).toBeGreaterThanOrEqual(960 * 0.12); expect(y + h).toBeLessThanOrEqual(960 * 0.88); }
  });

  it('carries the game\'s name in the corner until it is switched off, once, whatever the frame', () => {
    for (const f of ['none', 'title', 'paper', 'broadcast'] as const) {
      const on = recorder(); drawFrame(on.c, 1080, 1080, f, WORDS, true); expect(on.texts.filter((t) => t.t === 'EWAMON'), f).toHaveLength(1);
      const off = recorder(); drawFrame(off.c, 1080, 1080, f, WORDS, false); expect(off.texts.filter((t) => t.t === 'EWAMON'), f).toHaveLength(0);
    }
    expect(DEFAULT_SETUP.mark).toBe(true);
  });

  it('names those who are in it, up to three', () => {
    expect([whoLine([], 'Noor'), whoLine(['A'], 'Noor'), whoLine(['A', 'B'], 'Noor'), whoLine(['A', 'B', 'C'], 'Noor'), whoLine(['A', 'B', 'C', 'D'], 'Noor')]).toEqual(['', 'A', 'A and B', 'A, B and C', 'Noor and the team']);
    const at = new Date(2026, 11, 25);
    expect(dayLine(at)).toBe('25 December 2026');
    expect(captionOf(INFO, DEFAULT_SETUP, at)).toEqual({ zone: 'Mirevale', trainer: 'Noor', who: 'Mossling', when: '25 December 2026' });
    expect(captionOf(INFO, { ...DEFAULT_SETUP, who: 'team' }, at).who).toBe('Mossling and Biscuit');
    expect(captionOf({ ...INFO, about: 'The day it became Rambull' }, { ...DEFAULT_SETUP, who: 'none' }, at)).toMatchObject({ who: '', when: 'The day it became Rambull' });
  });

  it('is as large as the places it goes to ask for', () => {
    for (const [a, o] of Object.entries(OUT)) if (o !== null) { const [w, h] = a.split(':').map(Number) as [number, number]; expect(o.width / o.height).toBeCloseTo(w / h, 3); expect(Math.min(o.width, o.height)).toBe(1080); }
  });

  it('is named after the place and the moment', () => {
    expect(photoName('Ewa Utopia', new Date(2026, 11, 24, 9, 5, 7))).toBe('ewamon-ewa-utopia-20261224-090507.png');
    expect(photoName('', new Date(2026, 0, 2, 0, 0, 0))).toBe('ewamon-photo-20260102-000000.png');
  });
});

describe('the controls', () => {
  it('nothing is there until the world opens it', () => {
    render(<PhotoMode />);
    expect(screen.queryByTestId('photo-mode')).toBeNull();
    open();
    expect(screen.getByTestId('photo-mode')).toBe(document.activeElement);
  });

  it('offers every look render has, and only poses that are emotes', () => {
    expect(LOOKS.slice(1).map((l) => l.value)).toEqual([...PHOTO_LOOK_IDS]);
    expect(new Set(POSES.map((p) => p.value)).size).toBe(POSES.length);
    expect(POSES[0]!.value).toBe(0);
  });

  it('writes what is chosen for the world to read', () => {
    render(<PhotoMode />); open();
    fireEvent.change(screen.getByLabelText('Field of view'), { target: { value: '62' } });
    expect(setup().fov).toBe(62);
    expect(screen.queryByText('Focus on the trainer')).toBeNull();                  // no blur, nothing to focus
    fireEvent.change(screen.getByLabelText('Blur'), { target: { value: '0.5' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Focus on the trainer' }));
    expect(setup().focus).toBeCloseTo(4.2);
    fireEvent.click(screen.getByRole('tab', { name: 'You' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Wave' }));
    expect(setup().pose).toBe(1);
    fireEvent.click(screen.getByRole('tab', { name: 'Light' }));
    fireEvent.change(screen.getByLabelText('Time of day'), { target: { value: '1200' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Rain' }));
    expect(clock(setup().time!)).toBe('20:00'); expect(setup().weather).toBe('rain');
    fireEvent.click(screen.getByText('As it was'));
    expect([setup().time, setup().weather]).toEqual([null, 'live']);
    fireEvent.click(screen.getByRole('tab', { name: 'Look' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Newsprint' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Story 9:16' }));
    fireEvent.click(screen.getByRole('radio', { name: '2160 × 3840' }));
    expect([setup().look, setup().aspect, setup().scale]).toEqual(['newsprint', '9:16', 2]);
    expect(screen.getByTestId('photo-guide').dataset['aspect']).toBe('9:16');
  });

  it('sets the team: everybody at once, or one of them', () => {
    render(<PhotoMode />); open();
    fireEvent.click(screen.getByRole('tab', { name: 'Team' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Happy' }));                       // the one that walks with you
    expect(Object.keys(setup().team)).toEqual(['a']);
    fireEvent.click(screen.getByRole('radio', { name: 'The whole team' }));
    expect([setup().who, setup().trainerLooks]).toEqual(['team', true]);
    fireEvent.click(screen.getByRole('radio', { name: 'You' }));
    expect(['a', 'b'].map((k) => setup().team[k]!.look)).toEqual(['trainer', 'trainer']);
    expect(screen.queryByLabelText('Turned')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Biscuit' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Asleep' }));
    fireEvent.change(screen.getByLabelText('Turned'), { target: { value: '45' } });
    expect(setup().team['b']).toMatchObject({ pose: 'asleep', turn: 45, look: 'trainer' }); expect(setup().team['a']!.pose).toBe('happy');
    fireEvent.click(screen.getByRole('switch', { name: 'Biscuit is in it' }));
    expect(captionOf(INFO, setup(), new Date()).who).toBe('Mossling');
    fireEvent.click(screen.getByText('Line up for the camera')); expect(stage.gather).toHaveBeenCalledTimes(1);
  });

  it('leaves out what the place or the machine has not got', () => {
    render(<PhotoMode />); open({ lead: false, gather: false, indoors: true, two: null });
    fireEvent.click(screen.getByRole('tab', { name: 'Team' })); expect(screen.getByText(/waits outside/)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Light' })); expect(screen.queryByRole('radiogroup', { name: 'Weather' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Look' })); expect(screen.getByText('Saved at 1440 × 900.')).toBeTruthy();
  });

  it('keeps the taste of the last visit, never its light, cast or lens', () => {
    open(); act(() => usePhotoStore.getState().set({ look: 'sepia', frame: 'paper', mark: false, aspect: '1:1', time: 0.1, weather: 'rain', pose: 7, trainer: false, blur: 1, roll: 20 }));
    act(() => closePhotoMode()); open();
    expect(setup()).toEqual({ ...DEFAULT_SETUP, look: 'sepia', frame: 'paper', mark: false, aspect: '1:1' });
  });
});

describe('mouse and keys', () => {
  it('a drag turns, a right drag moves, the wheel goes nearer', () => {
    render(<PhotoMode />); open();
    const v = screen.getByTestId('photo-view');
    // jsdom's PointerEvent carries no position: a MouseEvent of that name does
    const at = (type: string, clientX: number, clientY: number, button = 0) => fireEvent(v, new MouseEvent(type, { bubbles: true, button, clientX, clientY }));
    at('pointerdown', 10, 10); at('pointermove', 30, 15); at('pointerup', 30, 15);
    expect(stage.orbit).toHaveBeenCalledWith(20, 5);
    at('pointermove', 90, 15); expect(stage.orbit).toHaveBeenCalledTimes(1);
    at('pointerdown', 0, 0, 2); at('pointermove', -8, 4); at('pointerup', -8, 4, 2);
    expect(stage.pan).toHaveBeenCalledWith(-8, 4);
    fireEvent.wheel(v, { deltaY: -100 }); expect(stage.dolly).toHaveBeenCalledWith(-100);
  });

  it('two fingers move the picture and pinch it nearer; one left over turns it again', () => {
    render(<PhotoMode />); open();
    const v = screen.getByTestId('photo-view');
    const at = (type: string, id: number, clientX: number, clientY: number) => { const e = new MouseEvent(type, { bubbles: true, clientX, clientY }); Object.defineProperty(e, 'pointerId', { value: id }); fireEvent(v, e); };
    at('pointerdown', 1, 100, 100); at('pointerdown', 2, 200, 100); at('pointermove', 2, 300, 100);
    expect(stage.orbit).not.toHaveBeenCalled(); expect(stage.pan).toHaveBeenCalledWith(50, 0);
    expect(stage.dolly.mock.calls[0]![0]).toBeLessThan(0);
    at('pointerup', 2, 300, 100); at('pointermove', 1, 110, 100);
    expect(stage.orbit).toHaveBeenCalledWith(10, 0);
  });

  it('the world hears no key that goes down, and every key that comes up', () => {
    const world = vi.fn(); const ups = vi.fn();
    window.addEventListener('keydown', world); window.addEventListener('keyup', ups);
    render(<PhotoMode />); open();
    for (const code of ['KeyW', 'KeyP', 'KeyB', 'ArrowLeft', 'KeyE']) fireEvent.keyDown(document.activeElement!, { code });
    expect(world).not.toHaveBeenCalled();
    expect(stage.key.mock.calls).toEqual([['KeyW', true], ['ArrowLeft', true], ['KeyE', true]]);
    fireEvent.keyUp(document.activeElement!, { code: 'KeyW' });
    expect(ups).toHaveBeenCalledTimes(1); expect(stage.key).toHaveBeenLastCalledWith('KeyW', false);
    window.removeEventListener('keydown', world); window.removeEventListener('keyup', ups);
  });

  it('a slider or an option row with the focus keeps the arrows, a button keeps Space', () => {
    render(<PhotoMode />); open();
    screen.getByLabelText('Blur').focus();
    fireEvent.keyDown(document.activeElement!, { code: 'ArrowRight', key: 'ArrowRight' });
    screen.getByRole('tab', { name: 'Camera' }).focus();
    fireEvent.keyDown(document.activeElement!, { code: 'ArrowRight', key: 'ArrowRight' });
    expect(stage.key).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'You' }));
    fireEvent.keyDown(document.activeElement!, { code: 'Space', key: ' ' });
    expect(stage.take).not.toHaveBeenCalled();
  });

  it('H hides every control but the way back', () => {
    render(<PhotoMode />); open();
    fireEvent.keyDown(document.activeElement!, { code: 'KeyH' });
    expect(screen.queryByTestId('photo-shutter')).toBeNull(); expect(screen.queryByRole('tab', { name: 'Look' })).toBeNull();
    fireEvent.click(screen.getByText('Show the controls'));
    expect(screen.getByTestId('photo-shutter')).toBeTruthy();
  });

  it('Esc puts the picture away first, then leaves; its own key leaves too', async () => {
    render(<PhotoMode />); open();
    fireEvent.keyDown(document.activeElement!, { code: 'Space' });
    await waitFor(() => screen.getByTestId('photo-taken'));
    fireEvent.keyDown(document.activeElement!, { code: 'Escape' });
    expect(screen.queryByTestId('photo-taken')).toBeNull(); expect(stage.leave).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { code: 'Escape' });
    expect(stage.leave).toHaveBeenCalledTimes(1); expect(screen.queryByTestId('photo-mode')).toBeNull();
    open(); fireEvent.keyDown(document.body, { code: 'Digit0' });
    expect(stage.leave).toHaveBeenCalledTimes(2);
  });
});

describe('taking it', () => {
  it('one press is one picture, with a flash; none under reduced motion or with flashes off', async () => {
    render(<PhotoMode />); open();
    const shutter = screen.getByTestId('photo-shutter');
    fireEvent.click(shutter); fireEvent.click(shutter);
    expect(screen.getByTestId('photo-flash')).toBeTruthy();
    await waitFor(() => screen.getByTestId('photo-taken'));
    expect(stage.take).toHaveBeenCalledTimes(1);
    for (const accessibility of [{ ...DEFAULT_SETTINGS.accessibility, reducedMotion: 'on' as const }, { ...DEFAULT_SETTINGS.accessibility, screenFlash: false }]) {
      cleanup(); act(() => leavePhotoMode()); useSettingsStore.setState({ accessibility });
      render(<PhotoMode />); open();
      fireEvent.click(screen.getByTestId('photo-shutter'));
      await waitFor(() => screen.getByTestId('photo-taken'));
      expect(screen.queryByTestId('photo-flash')).toBeNull();
    }
  });

  it('says so when it fails', async () => {
    stage.take.mockResolvedValueOnce(null as never);
    render(<PhotoMode />); open();
    fireEvent.click(screen.getByTestId('photo-shutter'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/did not come out/);
  });

  it('saves under its own name, copies a PNG, and shares only where the browser can', async () => {
    const write = vi.fn(async () => undefined); const share = vi.fn(async () => undefined);
    vi.stubGlobal('ClipboardItem', class { constructor(readonly items: Record<string, Blob>) {} });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write } });
    const saved: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { saved.push(`${this.download} ${this.href}`); });
    render(<PhotoMode />); open(); act(() => usePhotoStore.getState().setShot(SHOT));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save' }));
    fireEvent.click(document.activeElement!);
    expect(saved).toEqual(['ewamon-mirevale.png blob:photo']);
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await screen.findByText(/Copied/); expect(write).toHaveBeenCalledTimes(1);
    expect(stage.kept).toHaveBeenCalledTimes(1);                                         // kept twice is kept once
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
    Object.assign(navigator, { share, canShare: () => true });
    act(() => usePhotoStore.getState().setShot({ ...SHOT, id: 2 }));
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    act(() => leavePhotoMode());
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo');
    click.mockRestore(); vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'share'); Reflect.deleteProperty(navigator, 'canShare'); Reflect.deleteProperty(navigator, 'clipboard');
  });
});

describe('somebody comes between', () => {
  const taken = (): void => { render(<PhotoMode />); open(); act(() => usePhotoStore.getState().setShot(SHOT)); };

  it('photo mode goes, the picture stays under what came, and takes no focus from it', () => {
    taken(); act(() => closePhotoMode());
    expect(screen.queryByTestId('photo-mode')).toBeNull(); expect(screen.getByTestId('photo-taken')).toBeTruthy();
    expect(URL.revokeObjectURL).not.toHaveBeenCalled(); expect(document.activeElement).toBe(document.body);
    // out of the way of a battle, and there again after it
    act(() => useUiStore.setState({ battle: {} as never })); expect(screen.queryByTestId('photo-taken')).toBeNull();
    act(() => useUiStore.setState({ battle: null })); expect(screen.getByTestId('photo-taken')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Throw it away' }));
    expect(screen.queryByTestId('photo-taken')).toBeNull(); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo');
  });

  it('kept over the world it says so and goes; kept before, it does not stay behind', () => {
    vi.useFakeTimers(); vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    try {
      taken(); act(() => closePhotoMode());
      fireEvent.click(screen.getByRole('button', { name: 'Save' })); expect(stage.kept).toHaveBeenCalledTimes(1);
      act(() => vi.advanceTimersByTime(KEPT_MS - 1)); expect(screen.getByRole('status').textContent).toMatch(/Saved/);
      act(() => vi.advanceTimersByTime(1)); expect(screen.queryByTestId('photo-taken')).toBeNull();
      open(); act(() => usePhotoStore.getState().setShot({ ...SHOT, id: 2 }));
      fireEvent.click(screen.getByRole('button', { name: 'Save' })); act(() => closePhotoMode());
      expect(screen.queryByTestId('photo-taken')).toBeNull();
    } finally { vi.useRealTimers(); }
  });

  it('opening photo mode again finds it there; signing out does not', () => {
    taken(); act(() => closePhotoMode()); open();
    expect(screen.getByRole('button', { name: 'Back to the camera' })).toBeTruthy();
    act(() => usePhotoStore.getState().end()); act(() => runForgets()); expect(usePhotoStore.getState().shot).toBeNull();
    act(() => usePhotoStore.getState().setShot(SHOT));
    cleanup(); expect(usePhotoStore.getState().shot).toBeNull();
  });
});

describe('the way in', () => {
  it('the menu has it last under Adventure, on the arrows like the rest, and closes for it', () => {
    const nav = vi.fn(); setNavigator(nav); setPanelOpen(true);
    render(<RouterProvider router={createMemoryRouter([{ path: '/play/menu', element: <MainMenu /> }], { initialEntries: ['/play/menu'] })} />);
    const entry = screen.getByRole('button', { name: /Photo mode/ });
    screen.getByRole('link', { name: /Professor/ }).focus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(entry);
    fireEvent.click(entry);
    expect(nav).toHaveBeenCalledWith('/play'); expect(stage.request).toHaveBeenCalledTimes(1);
  });

  it('without a world it says so instead of doing nothing', () => {
    undo(); openPhotoMode();
    expect(stage.request).not.toHaveBeenCalled();
    undo = bindPhotoStage(stage);
  });
});
