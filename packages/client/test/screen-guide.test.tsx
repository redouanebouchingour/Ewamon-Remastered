// @vitest-environment jsdom
/**
 * Getting a browser's bars off a phone (SPEC §20.2.3a): which device and browser it is, the steps for each, and the guide in front of the
 * world: once, gone by itself when the bars are, and never on a computer, a tablet or from the Home Screen.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ViewportGate } from '../src/app/UnsupportedViewport';
import { setWorldCapabilityOverride } from '../src/scene/worldHost';
import { ScreenGuide, TurnHelp } from '../src/touch/ScreenGuide';
import { startTouchDevice } from '../src/touch/device';
import { browserOf, deviceOf } from '../src/touch/fullScreen';

const APPLE = 'AppleWebKit/605.1.15 (KHTML, like Gecko)';
const UA = {
  safari: `Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) ${APPLE} Version/26.0 Mobile/15E148 Safari/604.1`,
  chromeIos: `Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) ${APPLE} CriOS/142.0.0.0 Mobile/15E148 Safari/604.1`,
  instagram: `Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) ${APPLE} Mobile/15E148 Instagram 390.0.0.0`,
  webviewIos: `Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) ${APPLE} Mobile/15E148`,
  ipad: `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${APPLE} Version/26.0 Safari/605.1.15`,
  chrome: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36',
  firefox: 'Mozilla/5.0 (Android 15; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0',
  webview: 'Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/142.0.0.0 Mobile Safari/537.36',
} as const;

const use = (ua: keyof typeof UA): void => void vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(UA[ua]);
let letGo: () => void = () => undefined;
let home = false;
const size = (w: number, h: number): void => {
  vi.stubGlobal('innerWidth', w);
  vi.stubGlobal('innerHeight', h);
};
/** A phone with a screen of 390 x 844, of which the page has this much. */
const hold = (w: number, h: number, screenW = 390, screenH = 844): void => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('pointer: coarse') || (home && q.includes('display-mode')), addEventListener: () => undefined, removeEventListener: () => undefined }));
  vi.stubGlobal('screen', { width: screenW, height: screenH });
  size(w, h);
  letGo = startTouchDevice();
};
const become = (w: number, h: number): void => act(() => {
  size(w, h);
  window.dispatchEvent(new Event('resize'));
});
const world = (pathname = '/play') => render(<ViewportGate router={{ state: { location: { pathname } }, subscribe: () => () => undefined }}><p>world</p></ViewportGate>);
const gate = (): string | undefined => screen.queryByTestId('unsupportedviewport')?.dataset['gate'];

beforeEach(() => {
  home = false;
  localStorage.clear();
  setWorldCapabilityOverride(true);
  use('safari');
});
afterEach(() => {
  cleanup();
  letGo();
  setWorldCapabilityOverride(null);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('whose browser it is', () => {
  it.each([
    ['safari', 'iphone', 'safari'],
    ['chromeIos', 'iphone', 'chrome'],
    ['instagram', 'iphone', 'inapp'],
    ['webviewIos', 'iphone', 'inapp'],
    ['ipad', 'ipad', 'safari'],
    ['chrome', 'android', 'chrome'],
    ['samsung', 'android', 'samsung'],
    ['firefox', 'android', 'firefox'],
    ['webview', 'android', 'inapp'],
  ] as const)('%s', (ua, device, browser) => {
    expect([deviceOf(UA[ua]), browserOf(UA[ua])]).toEqual([device, browser]);
  });
});

describe('the steps', () => {
  it.each([
    ['safari', ['Hide Toolbar', 'Add to Home Screen'], ['Install']],
    ['chromeIos', ['Add to Home Screen'], ['Hide Toolbar']],
    ['chrome', ['Install'], ['Hide Toolbar', 'Safari']],
    ['samsung', ['Add page to'], ['Hide Toolbar', 'Safari']],
    ['instagram', ['Open in Safari', 'Send the link'], ['Hide Toolbar']],
    ['webview', ['Open in Chrome'], ['Safari']],
  ] as const)('%s hears about its own buttons and no others', (ua, has, hasNot) => {
    use(ua);
    render(<ScreenGuide />);
    const text = screen.getByTestId('screenguide').textContent ?? '';
    for (const t of has) expect(text).toContain(t);
    for (const t of hasNot) expect(text).not.toContain(t);
  });

  it('a page that may take the whole screen has one button for it; an iPhone never does', () => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
    const ask = vi.fn(async () => undefined);
    Object.defineProperty(document.documentElement, 'requestFullscreen', { value: ask, configurable: true });
    const { unmount } = render(<ScreenGuide />);
    expect(screen.queryByRole('button', { name: 'Fill the screen' })).toBeNull();
    unmount();
    use('chrome');
    render(<ScreenGuide />);
    fireEvent.click(screen.getByRole('button', { name: 'Fill the screen' }));
    expect(ask).toHaveBeenCalledOnce();
    Reflect.deleteProperty(document, 'fullscreenEnabled');
    Reflect.deleteProperty(document.documentElement, 'requestFullscreen');
  });

  it('a screen that stays upright: the lock, by the name it has there', () => {
    const { unmount } = render(<TurnHelp />);
    expect(screen.getByTestId('turnhelp').textContent).toContain('lock with an arrow');
    unmount();
    use('chrome');
    render(<TurnHelp />);
    expect(screen.getByTestId('turnhelp').textContent).toContain('Auto-rotate');
  });
});

describe('in front of the world', () => {
  it('the bars of the browser take a part of the picture: the guide comes first, and goes by itself with the bars', () => {
    hold(844, 330);
    world();
    expect(gate()).toBe('bars');
    expect(screen.getByText('world')).toBeTruthy();
    become(844, 390);
    expect(gate()).toBeUndefined();
    // the bars come back while playing: nobody is stopped for that
    become(844, 330);
    expect(gate()).toBeUndefined();
  });

  it('may be left alone, and comes once', () => {
    hold(844, 330);
    const { unmount } = world();
    fireEvent.click(screen.getByRole('button', { name: 'Play with the bars' }));
    expect(gate()).toBeUndefined();
    unmount();
    world();
    expect(gate()).toBeUndefined();
  });

  it('waits while the phone is turned over in between', () => {
    hold(844, 330);
    world();
    become(390, 760);
    expect(gate()).toBe('turn');
    become(844, 330);
    expect(gate()).toBe('bars');
  });

  it('where the world does not fit it stays, every time, with one way more', () => {
    localStorage.setItem('ewa.screenGuide.v1', '1');
    hold(667, 290, 375, 667);
    world();
    expect(gate()).toBe('small');
    expect(screen.getByTestId('screenguide').textContent).toContain('75%');
    expect(screen.queryByRole('button', { name: 'Play with the bars' })).toBeNull();
    become(667, 345);
    expect(gate()).toBeUndefined();
  });

  it('is not for a tablet, the Home Screen or a page with a form', () => {
    hold(1180, 740, 820, 1180);
    const { unmount } = world();
    expect(gate()).toBeUndefined();
    unmount();
    letGo();
    home = true;
    hold(844, 330);
    const again = world();
    expect(gate()).toBeUndefined();
    again.unmount();
    letGo();
    home = false;
    hold(844, 330);
    world('/login');
    expect(gate()).toBeUndefined();
  });
});
