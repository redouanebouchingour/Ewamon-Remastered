/**
 * The world is full (SPEC §20.9.13, server rooms/door.ts): where you stand, how long it may take, and something to look at.
 *
 * You stand in the line with your own partner. The ones before you stand there too, as many as fit, and when somebody goes in the
 * line steps forward. Behind it the landing page's pictures take turns, and your partner knows a few things worth hearing: a click
 * asks for the next one. It says nothing the server did not say: no time while nobody can know it.
 */
import { useEffect, useRef, useState } from 'react';
import { displayName } from '../data/content';
import { thumbUrl, useThumbSet } from '../data/thumbs';
import { BATTLE, CATCH, HERO, PHOTO, RAID, UTOPIA, srcOf, srcSet } from '../screens/landing';
import { useSessionStore } from '../state/session';
import type { UiState } from '../state/ui';
import { Button } from '../ui/Button';
import { cssVars } from '../ui/cssVars';
import { cx } from '../ui/cx';
import { uiSound } from '../ui/sound';
import s from './WaitingLine.module.css';

export const PICTURES = [HERO, UTOPIA, CATCH, BATTLE, PHOTO, RAID] as const;
export const PICTURE_MS = 14_000;
export const TIP_MS = 16_000;
/** so many of the ones before you are drawn; the rest is a number */
export const SHOWN = 9;

/** Who the others brought: nobody knows, so it is always the same row for the same place in the line. */
const COMPANY = ['glimfin', 'cindercap', 'ampmite', 'slushpup', 'bramblecub', 'veilpup', 'mossling', 'gustling', 'mufflo'] as const;

export const TIPS: readonly string[] = [
  'A weakened Ewamon is easier to catch, and one that sleeps is easier still.',
  'Your whole team learns from a battle, also the ones that stayed on the bench.',
  'The healer in a town costs nothing. Go by before you leave.',
  'The map brings you back to any town you have been to, for free.',
  'Wild Ewamon live in tall grass. A town square has none.',
  'A trainer who sees you wants to battle. Walk behind their back if your team is tired.',
  'Press G in the world to wave, dance or cheer at whoever is near.',
  'If you lose twice to the same leader, the guide tells you which Ewamon would help.',
];

/** Seconds as a tired person says them. */
export function howLong(etaS: number | null): string {
  if (etaS === null) return 'Nobody can say yet how long it takes.';
  if (etaS < 50) return 'Less than a minute to go.';
  const min = Math.ceil(etaS / 60);
  if (min > 55) return 'This may take more than an hour.';
  const said = min > 10 ? Math.ceil(min / 5) * 5 : min;
  return said === 1 ? 'About a minute to go.' : `About ${said} minutes to go.`;
}

export interface WaitingLineProps {
  readonly line: NonNullable<UiState['line']>;
  /** the server did not answer the last times we asked */
  readonly silent: boolean;
  readonly onLeave: () => void;
}

export function WaitingLine({ line, silent, onLeave }: WaitingLineProps) {
  const lead = useSessionStore((st) => st.inventory?.party[0] ?? null);
  const thumbs = useThumbSet();
  const [picture, setPicture] = useState(0);
  const [tip, setTip] = useState(0);
  const [hops, setHops] = useState(0);
  // the line steps when it got shorter before us; when it got longer our place went on without us
  const last = useRef(line.ahead);
  const [steps, setSteps] = useState(0);
  const [fellBack, setFellBack] = useState(false);
  useEffect(() => {
    if (line.ahead < last.current) {
      setSteps((n) => n + 1);
      setFellBack(false);
    } else if (line.ahead > last.current) setFellBack(true);
    last.current = line.ahead;
  }, [line.ahead]);

  useEffect(() => {
    const t = setInterval(() => setPicture((n) => (n + 1) % PICTURES.length), PICTURE_MS);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => setTip((n) => (n + 1) % TIPS.length), TIP_MS);
    return () => clearTimeout(t);
  }, [tip]);

  // the tab says it too: most people read something else meanwhile
  useEffect(() => {
    const before = document.title;
    document.title = line.ahead === 0 ? `You are next · ${before}` : `${line.ahead} before you · ${before}`;
    return () => {
      document.title = before;
    };
  }, [line.ahead]);
  // in while the tab is out of sight: a sound, and the tab says so until somebody looks
  useEffect(
    () => () => {
      if (!document.hidden) return;
      uiSound('ui_notify');
      const own = document.title;
      document.title = `You are in · ${own}`;
      document.addEventListener('visibilitychange', () => (document.title = own), { once: true });
    },
    [],
  );

  const before = Math.min(SHOWN, line.ahead);
  const others = COMPANY.filter((id) => id !== lead?.speciesId);
  const partner = lead === null ? null : displayName(lead);
  const now = PICTURES[picture]!;
  return (
    <div className={s.page} role="dialog" aria-modal="true" aria-labelledby="line-title" data-testid="waitingline">
      <img key={now.name} className={s.picture} src={srcOf(now)} srcSet={srcSet(now)} sizes="100vw" alt="" decoding="async" />

      <div className={s.card}>
        <h2 id="line-title" className={s.title}>
          The world is full right now
        </h2>
        <div className={s.place} aria-live="polite" aria-atomic="true">
          {line.ahead === 0 ? (
            <p className={s.next}>You are next</p>
          ) : (
            <p className={s.count}>
              <span className={s.number}>{line.ahead}</span> <span className={s.unit}>before you</span>
            </p>
          )}
          <p className={s.eta}>{silent ? 'We cannot reach the world for a moment. Trying again.' : howLong(line.etaS)}</p>
        </div>
        <p className={s.how}>
          {fellBack
            ? 'You were away for a while, so your place went to somebody else. You are in the line again.'
            : 'You go in by yourself when it is your turn. Leave this tab open. Loading the page again is fine, you keep your place.'}
        </p>
        <Button variant="ghost" onClick={onLeave} className={s.leave ?? ''}>
          Leave the line
        </Button>
      </div>

      <div className={s.street}>
        <div key={steps} className={cx(s.row, steps > 0 && s.stepping)} aria-hidden data-testid="line-row">
          {line.ahead > SHOWN && <span className={s.more}>+{line.ahead - SHOWN}</span>}
          {Array.from({ length: before }, (_, i) => {
            // counted from us: the one right before us stays the same one until it is our turn
            const d = before - i;
            const id = others[(d - 1) % others.length]!;
            return thumbs.has(id) ? <img key={d} className={s.other} src={thumbUrl(id)} alt="" decoding="async" style={cssVars({ '--i': i })} /> : null;
          })}
        </div>
        <button
          type="button"
          className={s.you}
          onClick={() => {
            setHops((n) => n + 1);
            setTip((n) => (n + 1) % TIPS.length);
          }}
          aria-label={partner === null ? 'Another tip' : `Ask ${partner} for another tip`}
          data-testid="line-partner"
        >
          {lead !== null && thumbs.has(lead.speciesId) ? (
            <img key={hops} className={cx(s.partner, hops > 0 && s.hop)} src={thumbUrl(lead.speciesId)} alt="" decoding="async" />
          ) : (
            <img className={s.partner} src="/icons/emblem.png" alt="" />
          )}
        </button>
        <p className={s.tip}>
          {partner !== null && <span className={s.who}>{partner}</span>}
          <span>{TIPS[tip]}</span>
        </p>
      </div>
    </div>
  );
}
