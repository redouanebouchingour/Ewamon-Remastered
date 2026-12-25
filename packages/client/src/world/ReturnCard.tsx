/**
 * Welcome back (state/returnVisit.ts): what happened, what is ready, one thing worth doing now. On the left edge where
 * Prof. Wynn's card used to be. After a release with something to tell (data/whatsNew.ts) it tells that, once, instead of the news of the day. It steps aside for everything, and goes for good on Close, after a while, or with the
 * first battle.
 */
import { useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router';
import { useWorldBoot } from '../app/bootProgress';
import { useGuideStore } from '../guide/state';
import { useCutsceneStore } from '../cutscene/state';
import { noteVisit } from '../cutscene/welcomeBack';
import { PHOTO, unlockFacts } from '../data/unlocks';
import { editionDue, editionTold, whatsNew } from '../data/whatsNew';
import type { NewsRow } from '../data/whatsNew';
import { openPhotoMode } from '../photo/state';
import { useCardTurn } from '../state/cards';
import { useDaycareStore } from '../state/daycare';
import { daycareNews } from '../state/daycareLessons';
import { useNotificationsStore } from '../state/notifications';
import { eggReady, restingEgg } from '../state/nightEgg';
import { toast } from '../state/notifications';
import { NEWS_MAX, awayText, readyRows, useReturnStore } from '../state/returnVisit';
import { useSessionStore } from '../state/session';
import { tutorialStepOf, useTutorialStore } from '../state/tutorial';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { cx } from '../ui/cx';
import type { BadgeId } from '@ewa/content';
import { isChampion } from '../data/whatsLeft';
import { storyFlagSet } from '../scene/dialogue';
import s from './ReturnCard.module.css';

export const RETURN_MS = 60_000;
/** the greeting's camera first */
const PASSING_MS = 2500;

/** What waits for them stands under the news, two rows of it: the card is no taller for having something to tell. */
const READY_BESIDE_NEW = 2;

/** One thing that is new, and where it is: a link when there is a page for it, else only the words. */
function NewRow({ row }: { readonly row: NewsRow }) {
  const inside = (
    <>
      <Icon name={row.icon} size="sm" />
      <span>
        {row.text}
        <span className={s.where}>{row.where}</span>
      </span>
    </>
  );
  if (row.to === null) return <p className={cx(s.row, s.out)}>{inside}</p>;
  const more = <Icon name="chevronRight" size="sm" />;
  return row.to === PHOTO ? <button type="button" className={s.row} onClick={openPhotoMode}>{inside}{more}</button> : <Link to={row.to} className={s.row}>{inside}{more}</Link>;
}

export function ReturnCard() {
  const away = useReturnStore((st) => st.away);
  const news = useReturnStore((st) => st.news);
  const heard = useReturnStore((st) => st.heard);
  const newDay = useReturnStore((st) => st.newDay);
  const close = useReturnStore((st) => st.close);
  const location = useLocation();
  const profile = useSessionStore((st) => st.profile);
  const progression = useSessionStore((st) => st.progression);
  const inventory = useSessionStore((st) => st.inventory);
  const teaching = useTutorialStore((st) => progression !== null && tutorialStepOf(st, profile?.id ?? null, progression) !== null);
  const passClaims = useNotificationsStore((st) => st.pendingBattlePassClaims);
  const unread = useNotificationsStore((st) => Object.values(st.unreadDm).reduce((a, b) => a + b, 0));
  const requests = useNotificationsStore((st) => st.friendRequests);
  const eggs = useDaycareStore((st) => {
    const egg = restingEgg(st.view);
    return egg !== null && eggReady(egg, Date.now()) ? 1 : 0;
  });
  const daycare = useDaycareStore((st) => daycareNews(st.view, Date.now()));
  const objective = useGuideStore((st) => st.objective);
  const fighting = useUiStore((st) => st.battle !== null);
  const covered = useUiStore((st) => st.dialogue !== null || st.evolution !== null || !st.hudVisible);
  const filming = useCutsceneStore((st) => st.scene !== null || st.recap !== null);
  const up = useWorldBoot().ready;
  const quiet = up && (location.pathname === '/play' || location.pathname === '/play/') && !covered && !filming;
  const open = away !== null;

  useEffect(() => {
    if (open && fighting) close();
  }, [open, fighting, close]);
  const turn = useCardTurn('welcome', open && progression !== null && !teaching && !fighting && quiet);
  useEffect(() => {
    if (!open || !turn) return;
    const t = setTimeout(close, RETURN_MS);
    return () => clearTimeout(t);
  }, [open, turn, close]);

  // "away" counts from when a visit ended, not from when it began
  const me = profile?.id ?? null;
  const born = profile?.createdAt ?? null;
  const fresh = useMemo(() => open && me !== null && born !== null && editionDue(me, born), [open, me, born]);
  useEffect(() => { if (fresh && turn && me !== null) editionTold(me); }, [fresh, turn, me]);
  useEffect(() => {
    if (!up || me === null) return;
    const note = (): void => void noteVisit(me, Date.now());
    const t = setInterval(note, 60_000);
    window.addEventListener('pagehide', note);
    return () => {
      clearInterval(t);
      window.removeEventListener('pagehide', note);
    };
  }, [up, me]);

  // away only a moment, or still at Wynn's lesson: there is no card, so what happened is said in passing, once there is a world to say it in
  const passing = up && !fighting && (away === null || teaching) && heard.length > 0;
  useEffect(() => {
    if (!passing) return;
    const t = setTimeout(() => {
      for (const line of heard.slice(0, 3)) toast('success', line);
      useReturnStore.setState({ heard: [] });
    }, PASSING_MS);
    return () => clearTimeout(t);
  }, [passing, heard]);

  if (away === null || progression === null || !turn) return null;
  const told: readonly NewsRow[] = fresh ? whatsNew({ badges: progression.badges.length, champion: isChampion(progression), flags: storyFlagSet(progression.flags, progression.badges as readonly BadgeId[]) }) : [];
  const rows = readyRows(progression, { passClaims, unread, requests, eggs, daycare, newDay, facts: unlockFacts({ profile, progression, inventory }), best: Math.max(0, ...(inventory?.party ?? []).map((c) => c.level)), now: Date.now() }).slice(0, told.length > 0 ? READY_BESIDE_NEW : undefined);
  const said = told.length > 0 ? heard : [...heard, ...news].slice(0, Math.max(NEWS_MAX, heard.length));
  return (
    <aside className={s.card} aria-label="Welcome back" data-testid="return-card">
      <header className={s.head}>
        <span>Welcome back</span>
        <span>{awayText(away)} away</span>
      </header>
      <div className={s.body}>
        {told.length > 0 && (
          <section className={s.part}>
            <h3 className={s.label}>New since you were here</h3>
            <ul className={s.rows}>
              {told.map((r) => (
                <li key={r.id}>
                  <NewRow row={r} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {said.length > 0 && (
          <section className={s.part}>
            <h3 className={s.label}>While you were away</h3>
            {said.map((n) => (
              <p key={n} className={s.text}>
                {n}
              </p>
            ))}
          </section>
        )}
        {rows.length > 0 && (
          <section className={s.part}>
            <h3 className={s.label}>Ready for you</h3>
            <ul className={s.rows}>
              {rows.map((r) => (
                <li key={r.to}>
                  <Link to={r.to} className={s.row}>
                    <Icon name={r.icon} size="sm" />
                    <span>{r.text}</span>
                    <Icon name="chevronRight" size="sm" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {told.length === 0 && objective !== null && (
          <section className={s.part}>
            <h3 className={s.label}>Worth doing now</h3>
            <p className={s.now}>{objective.title}</p>
            {objective.why !== null && <p className={s.text}>{objective.why}</p>}
          </section>
        )}
        <div className={s.actions}>
          <Button size="sm" variant="primary" onClick={close}>
            Off we go
          </Button>
        </div>
      </div>
    </aside>
  );
}
