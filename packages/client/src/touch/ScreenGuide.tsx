/**
 * Step by step how to get the browser's bars off a phone or a tablet, in the words of the device and the browser in the player's hand
 * (SPEC §20.2.3a). Shown by the gate in front of the world (app/UnsupportedViewport.tsx) and from Settings, Picture.
 * The names of the buttons are Apple's and Google's own; where one has moved between versions the step says both places.
 */
import type { ReactNode } from 'react';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import type { IconName } from '../ui/Icon';
import { SendLink } from '../ui/SendLink';
import { browserOf, canFill, deviceOf, fillScreen, installed } from './fullScreen';
import type { Browser, Device } from './fullScreen';
import s from './ScreenGuide.module.css';

interface Way {
  readonly title: string;
  readonly steps: readonly ReactNode[];
  readonly after?: string;
}

/** A button of the browser: its picture and its name. */
const Key = ({ icon, children }: { readonly icon?: IconName; readonly children: string }) => (
  <b className={s.key}>
    {icon !== undefined && <Icon name={icon} size="sm" />}
    {children}
  </b>
);

const HIDE_BAR: Way = {
  title: 'Hide the bar for now',
  steps: [
    <>Tap the <Key icon="pageMenu">page button</Key> on the left of the address. On an older version it looks like <Key>aA</Key>.</>,
    <>Tap <Key>Hide Toolbar</Key>. If it is not in the list, tap the <Key icon="more">three dots</Key> in that menu first.</>,
  ],
  after: 'To get the bar back, tap the edge of the screen where it was.',
};

const ZOOM_OUT: Way = {
  title: 'Zoom the page out',
  steps: [
    <>Tap the same <Key icon="pageMenu">page button</Key>.</>,
    <>Tap the small <Key>A</Key> until it says 75%. On a newer version, tap <Key>Page Zoom</Key> first.</>,
  ],
};

/** There are no bars left: the phone itself draws everything too big. */
const smaller = (device: Device): Way => ({
  title: 'Make everything on your screen smaller',
  steps:
    device === 'android'
      ? [<>Open the <Key icon="settings">Settings</Key> of your phone and tap <Key>Display</Key>.</>, <>Tap <Key>Display size</Key> or <Key>Screen zoom</Key> and make it smaller.</>]
      : [<>Open the <Key icon="settings">Settings</Key> of your {device === 'ipad' ? 'iPad' : 'iPhone'} and tap <Key>Display & Brightness</Key>.</>, <>Tap <Key>Display Zoom</Key> and choose the one that shows more.</>],
});

const APPLE_HOME: Way = {
  title: 'Play without bars every time',
  steps: [
    <>Tap <Key icon="share">Share</Key>. If you do not see it, tap the <Key icon="more">three dots</Key> or the <Key icon="pageMenu">page button</Key> first.</>,
    <>Scroll down and tap <Key>Add to Home Screen</Key>. Leave <Key>Open as Web App</Key> on, then tap <Key>Add</Key>.</>,
    <>Open Ewamon from your Home Screen. You log in there once more.</>,
  ],
};

const androidHome = (browser: Browser): Way => ({
  title: 'Play without bars every time',
  steps: [
    browser === 'samsung' ? <>Tap the <Key icon="menuLines">menu</Key> at the bottom right.</> : <>Tap the <Key icon="moreUp">three dots</Key> beside the address bar.</>,
    browser === 'samsung' ? (
      <>Tap <Key>Add page to</Key>, then <Key>Home screen</Key>.</>
    ) : (
      <>Tap <Key>Install</Key> or <Key>Add to Home screen</Key>. If it asks, choose <Key>Install</Key>, not a shortcut.</>
    ),
    <>Open Ewamon from your Home screen.</>,
  ],
});

const outside = (device: Device): Way => ({
  title: 'Open Ewamon in your browser',
  steps: [
    <>You are in the small browser of another app. Tap its <Key icon="more">three dots</Key> or <Key icon="share">Share</Key>.</>,
    device === 'android' ? <>Tap <Key>Open in browser</Key> or <Key>Open in Chrome</Key>.</> : <>Tap <Key>Open in Safari</Key> or <Key>Open in browser</Key>.</>,
  ],
  after: 'If there is no such button, send yourself the link and open it from there.',
});

/** `tight`: the world does not fit even now, so zooming out is worth it too. `home`: opened from the Home Screen. */
export function waysFor(device: Device, browser: Browser, tight: boolean, home = false): readonly Way[] {
  if (home) return [smaller(device)];
  if (browser === 'inapp') return [outside(device)];
  if (device === 'android') return [androidHome(browser)];
  if (browser !== 'safari') return [APPLE_HOME];
  return tight ? [HIDE_BAR, APPLE_HOME, ZOOM_OUT] : [HIDE_BAR, APPLE_HOME];
}

export function ScreenGuide({ tight = false }: { readonly tight?: boolean }) {
  const device = deviceOf(navigator.userAgent);
  const browser = browserOf(navigator.userAgent);
  const home = installed();
  const fill = !home && browser !== 'inapp' && canFill();
  return (
    <div className={s.guide} data-testid="screenguide" data-device={device} data-browser={browser}>
      {fill && (
        <Button variant="primary" size="lg" onClick={() => void fillScreen()}>
          Fill the screen
        </Button>
      )}
      <div className={s.ways}>
        {waysFor(device, browser, tight, home).map((w) => (
          <section key={w.title} className={s.way} aria-label={w.title}>
            <h2 className={s.title}>{w.title}</h2>
            <ol className={s.steps}>
              {w.steps.map((step, i) => (
                <li key={i} className={s.step}>
                  <span className={s.words}>{step}</span>
                </li>
              ))}
            </ol>
            {w.after !== undefined && <p className={s.after}>{w.after}</p>}
          </section>
        ))}
      </div>
      {!home && browser === 'inapp' && <SendLink />}
    </div>
  );
}

const NAME: Readonly<Record<Device, string>> = { iphone: 'iPhone', ipad: 'iPad', android: 'phone or tablet' };

/** What to do when the picture stays upright, for the device in the hand. */
export function TurnHelp() {
  const device = deviceOf(navigator.userAgent);
  return (
    <div data-testid="turnhelp">
      <h2 className={s.title}>Does it stay upright?</h2>
      <ol className={s.steps}>
        {device === 'android' ? (
          <>
            <li className={s.step}><span className={s.words}>Swipe down from the top of the screen, twice if you need to.</span></li>
            <li className={s.step}><span className={s.words}>Turn on <Key>Auto-rotate</Key>. On some phones the button says <Key>Portrait</Key>: tap it.</span></li>
          </>
        ) : (
          <>
            <li className={s.step}><span className={s.words}>Swipe down from the top right corner.{device === 'iphone' && ' If your iPhone has a Home button, swipe up from the bottom.'}</span></li>
            <li className={s.step}><span className={s.words}>Tap the <Key icon="lock">lock with an arrow round it</Key>, so that it is off.</span></li>
          </>
        )}
        <li className={s.step}><span className={s.words}>Turn your {NAME[device]} on its side again.</span></li>
      </ol>
      {device === 'ipad' && <p className={s.after}>Is another app open beside this one? Close it, so that Ewamon has the whole screen.</p>}
      {!installed() && browserOf(navigator.userAgent) === 'inapp' && <p className={s.after}>Did you open Ewamon from another app? Open it in {device === 'android' ? 'Chrome' : 'Safari'} instead.</p>}
    </div>
  );
}
