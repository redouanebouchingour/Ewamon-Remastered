/**
 * One small, proud moment at a time (state/moments.ts), upper centre like the catch card: what happened with its picture,
 * a sentence, and either the reward it paid or a button to the thing that opened. It waits for a quiet world, leaves by
 * itself, and stays while the pointer or the focus is on it. Nothing in it has to be answered.
 */
import { useEffect, useState } from 'react';
import { zone as zoneDef } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { useLocation, useNavigate } from 'react-router';
import { claimQuest } from '../app/actions';
import { useWorldBoot } from '../app/bootProgress';
import { formatMoney } from '../app/TopBar';
import { BADGE_CASE } from '../data/badgeIcon';
import { questById, rewardSummary } from '../data/quests';
import { useCutsceneStore } from '../cutscene/state';
import { PHOTO } from '../data/unlocks';
import { openPhotoMode } from '../photo/state';
import { useMomentsStore } from '../state/moments';
import { useCardTurn, useCardTurns } from '../state/cards';
import { watchDaycare } from '../state/daycareLessons';
import { hatchEgg, watchEgg } from '../state/nightEgg';
import { toast } from '../state/notifications';
import { describeError } from '../net/errors';
import type { MomentArt } from '../state/moments';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import { CreatureSprite } from '../ui/CreatureSprite';
import { Egg } from '../ui/Egg';
import { Icon } from '../ui/Icon';
import { uiSound } from '../ui/sound';
import s from './MomentCard.module.css';

/** How long a moment stays on its own. */
export const MOMENT_MS = 9000;
/** A moment waits this long after the world went quiet: the result card has just closed. */
const SETTLE_MS = 900;

function Art({ art }: { readonly art: MomentArt }) {
  if (art.kind === 'creature') return <CreatureSprite speciesId={art.speciesId} size="xl" shiny={art.shiny} animated />;
  if (art.kind === 'team') {
    return (
      <span className={s.team}>
        {art.species.slice(0, 6).map((id, i) => (
          <CreatureSprite key={`${id}:${i}`} speciesId={id} size="sm" />
        ))}
      </span>
    );
  }
  if (art.kind === 'egg') return <span className={s.egg}><Egg size="xl" stage={art.ready ? 'wobble' : 'rest'} /></span>;
  if (art.kind === 'badge') {
    const badge = BADGE_CASE.find((b) => b.id === art.badge) ?? BADGE_CASE[0]!;
    return (
      <span className={s.badge} data-type={badge.type}>
        {badge.glyph}
      </span>
    );
  }
  return (
    <span className={s.icon}>
      <Icon name={art.icon} size="lg" />
    </span>
  );
}

const inTown = (zoneId: ZoneId | null): boolean => zoneId !== null && zoneDef(zoneId).kind === 'town';

/** Watches the save and brings the next moment up once nothing else is on the screen. */
function useMoments(quiet: boolean): void {
  useEffect(() => {
    const look = (): void => useMomentsStore.getState().watch(useSessionStore.getState());
    look();
    const offs = [useSessionStore.subscribe((st) => st.progression, look), useSessionStore.subscribe((st) => st.inventory, look)];
    return () => {
      for (const off of offs) off();
    };
  }, []);
  useEffect(() => {
    if (!quiet) return;
    let t: ReturnType<typeof setTimeout>;
    const poll = (): void => {
      const m = useMomentsStore.getState().next(Date.now(), inTown(useSessionStore.getState().zoneId));
      if (m !== null) {
        uiSound('ui_quest_done');
        // a refused claim stays in Quests; the card only thanks for what was paid
        if (m.questId !== null) claimQuest(m.questId).catch(() => undefined);
      }
      t = setTimeout(poll, 500);
    };
    t = setTimeout(poll, SETTLE_MS);
    return () => clearTimeout(t);
  }, [quiet]);
}

export function MomentCard() {
  const location = useLocation();
  const navigate = useNavigate();
  const moment = useMomentsStore((st) => st.shown);
  const dismiss = useMomentsStore((st) => st.dismiss);
  const busy = useUiStore((st) => st.battle !== null || st.dialogue !== null || st.evolution !== null || st.hatching || st.modal !== 'none' || st.prompts.length > 0 || st.trade !== null);
  const filming = useCutsceneStore((st) => st.scene !== null || st.recap !== null || st.credits);
  const inWorld = location.pathname === '/play' || location.pathname === '/play/';
  // behind the loading screen a card would pay and be gone before anybody saw it
  const up = useWorldBoot().ready;
  const quiet = up && inWorld && !busy && !filming;
  const [held, setHeld] = useState(false);
  const banner = useCardTurns((st) => st.banner);
  useMoments(quiet && !banner);
  const turn = useCardTurn('moment', moment !== null && quiet);
  useEffect(() => (up ? watchDaycare() : undefined), [up]);
  useEffect(() => (up ? watchEgg() : undefined), [up]);
  const paid = useSessionStore((st) => moment?.questId != null && st.progression?.questsClaimed.includes(moment.questId) === true);

  useEffect(() => {
    if (moment === null || held || !turn) return;
    const t = setTimeout(dismiss, MOMENT_MS);
    return () => clearTimeout(t);
  }, [moment, held, turn, dismiss]);
  useEffect(() => setHeld(false), [moment]);

  if (moment === null || !turn) return null;
  const quest = moment.questId === null ? undefined : questById(moment.questId);
  const to = moment.to;
  return (
    <section
      key={moment.id}
      className={s.card}
      data-kind={moment.kind}
      data-testid="moment-card"
      aria-label={`${moment.kicker}: ${moment.title}`}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div className={s.art} aria-hidden>
        <Art art={moment.art} />
      </div>
      <div className={s.body}>
        <span className={s.kicker}>{moment.kicker}</span>
        <h2 className={s.title} aria-live="polite">
          {moment.title}
        </h2>
        <p className={s.line}>{moment.line}</p>
        {quest !== undefined && paid && <p className={s.reward}>{rewardSummary(quest, (n) => `+${formatMoney(n)}`)}</p>}
        <div className={s.actions}>
          {moment.hatch !== undefined && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                dismiss();
                hatchEgg(moment.hatch!).catch((e: unknown) => toast('warn', describeError(e)));
              }}
            >
              Open it
            </Button>
          )}
          {to !== null && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                dismiss();
                if (to === PHOTO) openPhotoMode();
                else void navigate(to);
              }}
            >
              {moment.kind === 'day' ? 'Choose' : moment.kind === 'first' ? 'See its page' : moment.kind === 'quest' ? 'Collect' : to === PHOTO ? 'Take a picture' : 'Take a look'}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={dismiss}>
            {to === null && moment.hatch === undefined ? 'Close' : 'Later'}
          </Button>
        </div>
      </div>
    </section>
  );
}
