/**
 * The guide on screen (.design/first-hour.md): what now, why, and which way. `GuideWhere` is the arrow and the distance
 * on foot (Prof. Wynn's card carries it too); `GuideCard` is the objective under the clock; `GuideMarker` hangs over the
 * goal itself once it is in view. The reason shows for a while when the objective is new, and again on hover. The player can hide
 * the card and the marker (`accessibility.objective`): a small button in the card's place brings them back.
 *
 * The arrow and the marker move with the camera, so they are written straight to their elements in one animation frame
 * loop that only runs while there is something to point at.
 */
import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Link } from 'react-router';
import { FIRST_DAY } from '@ewa/content';
import { giveItem } from '../app/actions';
import { displayName, itemInfo, zoneName } from '../data/content';
import { objectivesOf, questStatus } from '../data/quests';
import { getWorldSession } from '../net/WorldSession';
import { tiredLead } from '../guide/objective';
import { startGuide, guideLive, useGuideStore } from '../guide/state';
import { describeError } from '../net/errors';
import { toast } from '../state/notifications';
import type { GuideEye } from '../guide/state';
import { currentWorld } from '../scene/worldHost';
import { useCutsceneStore } from '../cutscene/state';
import { watchLosses } from '../state/losses';
import { useSessionStore } from '../state/session';
import { useSettingsStore } from '../state/settings';
import { noteTutorialEvent, tutorialStepOf, useTutorialStore } from '../state/tutorial';
import { useUiStore } from '../state/ui';
import { rest, restLabel, restOffer } from './rest';
import { Button } from '../ui/Button';
import { CreatureSprite } from '../ui/CreatureSprite';
import { cx } from '../ui/cx';
import { Icon } from '../ui/Icon';
import { useFresh } from '../ui/useFresh';
import { useQuietHud } from '../state/quietHud';
import s from './GuideCard.module.css';

/** How long a new objective keeps its reason open. */
export const WHY_MS = 16_000;

/** Runs the guide while the live world is up, and counts the lost battles it gives tips on. Renders nothing. */
export function GuideDriver() {
  useEffect(() => startGuide(), []);
  useEffect(() => watchLosses(), []);
  return null;
}

const eye = (): GuideEye | null => {
  const w = currentWorld() as Partial<GuideEye> | null;
  return typeof w?.guideEye === 'function' ? (w as GuideEye) : null;
};

/** Calls `draw` every frame while `on`. */
function useFrames(on: boolean, draw: () => void): void {
  const fn = useRef(draw);
  fn.current = draw;
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    const loop = (): void => {
      fn.current();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on]);
}

function useArrow(ref: RefObject<HTMLSpanElement | null>, on: boolean, which: 'aim' | 'sideAim' = 'aim'): void {
  const shown = useRef<number | null>(null);
  useFrames(on, () => {
    const el = ref.current;
    const aim = guideLive[which];
    if (el === null || aim === null) return;
    const v = eye()?.guideEye(aim.x, aim.z) ?? null;
    if (v === null) return;
    // the shortest way round, eased: the look-ahead point jumps from corner to corner
    let to = v.turn;
    if (shown.current !== null) {
      const d = Math.atan2(Math.sin(to - shown.current), Math.cos(to - shown.current));
      if (Math.abs(d) < 0.004) return;
      to = shown.current + d * 0.18;
    }
    shown.current = to;
    el.style.setProperty('--turn', `${to.toFixed(3)}rad`);
  });
}

/** The arrow, the distance on foot, what it leads to, and how much road is left after that. */
export function GuideWhere() {
  const leg = useGuideStore((st) => st.leg);
  const metres = useGuideStore((st) => st.metres);
  const arrived = useGuideStore((st) => st.arrived);
  const shut = useGuideStore((st) => st.shut);
  const riddle = useGuideStore((st) => st.riddle);
  const arrow = useRef<HTMLSpanElement>(null);
  useArrow(arrow, leg !== null && !arrived && !riddle);
  if (leg === null) return null;
  if (arrived) {
    return (
      <p className={s.where} data-testid="guide-where">
        <span className={s.label}>{leg.label}: right here</span>
      </p>
    );
  }
  if (riddle) {
    return (
      <p className={s.where} data-testid="guide-where">
        <span className={s.label}>Look for {leg.label}</span>
      </p>
    );
  }
  // "Mire Route, then 1 more area": the road out is the first crossing
  const more = leg.last || leg.hopsLeft <= 1 ? null : `then ${leg.hopsLeft - 1} more ${leg.hopsLeft === 2 ? 'area' : 'areas'}`;
  return (
    <p className={s.where} data-testid="guide-where">
      <span ref={arrow} className={s.arrow} aria-hidden>
        <svg viewBox="0 0 24 24">
          <path d="M12 2.5 20 20l-8-4-8 4z" />
        </svg>
      </span>
      {metres !== null && <span className={s.metres}>{metres} m</span>}
      <span className={s.label}>
        {leg.label}
        {more !== null && <span className={s.more}> · {more}</span>}
        {shut && <span className={s.more}> · a gate is closed, look for its switch</span>}
      </span>
    </p>
  );
}

/** The goal is far and a town the player has stood in is near it: one press instead of ten zones. The server answers as it does the map's button. */
function Jump() {
  const jump = useGuideStore((st) => st.jump);
  if (jump === null) return null;
  return (
    <Button size="sm" variant="secondary" className={s.jump} onClick={() => getWorldSession().send('fastTravel', { zoneId: jump })}>
      Travel to {zoneName(jump)}
    </Button>
  );
}

/** Nobody can fight: the way back up is one press, from here too (whoever chose to stay after the defeat). */
function Rest() {
  const where = restOffer();
  if (where === null) return null;
  return (
    <Button size="sm" variant="secondary" icon="heart" onClick={rest}>
      {restLabel(where)}
    </Button>
  );
}

/** The one in front is nearly down and there is a potion: one press, where you stand. */
function Potion() {
  const p = useSessionStore((st) => st.progression);
  const inv = useSessionStore((st) => st.inventory);
  const [busy, setBusy] = useState(false);
  const tired = p === null ? null : tiredLead(p, inv);
  if (tired === null || tired.potion === null) return null;
  const { creature, potion } = tired;
  const give = (): void => {
    setBusy(true);
    giveItem(potion, creature.id)
      .then(() => noteTutorialEvent('healed'))
      .catch((e: unknown) => toast('warn', describeError(e)))
      .finally(() => setBusy(false));
  };
  return (
    <Button size="sm" variant="secondary" icon="heart" busy={busy} onClick={give}>
      Give {displayName(creature)} a {itemInfo(potion).name}
    </Button>
  );
}

/** Past this a "few steps" is a walk: such a place is named while the card is new, not all the way. */
const NEAR_M = 30;

/** How long what is near is named after it came near. */
export const NEAR_MS = 8000;

/** What else is worth a few steps here (guide/sides.ts), and a species a quest wants that lives in this grass. One line each. */
function NearHere() {
  const side = useGuideStore((st) => st.side);
  const wanted = useGuideStore((st) => st.wanted);
  const arrow = useRef<HTMLSpanElement>(null);
  useArrow(arrow, side !== null, 'sideAim');
  const close = side !== null && side.metres <= NEAR_M;
  const news = useFresh('near', side === null && wanted === null ? null : `${side?.at.title ?? ''}:${close}:${wanted?.text ?? ''}`, NEAR_MS);
  if (side === null && wanted === null) return null;
  return (
    <div className={s.near} data-news={news || undefined} data-testid="guide-near">
      {side !== null && (
        <p className={cx(s.nearRow, !close && s.far)}>
          <span ref={arrow} className={s.nearArrow} aria-hidden>
            <svg viewBox="0 0 24 24">
              <path d="M12 2.5 20 20l-8-4-8 4z" />
            </svg>
          </span>
          <span className={s.nearText}>
            {side.at.title}
            {side.at.note !== null && <span className={s.more}> · {side.at.note}</span>}
          </span>
          <span className={s.nearMetres}>{side.metres} m</span>
        </p>
      )}
      {wanted !== null && (
        <p className={s.nearRow}>
          <CreatureSprite speciesId={wanted.speciesId} size="sm" />
          <span className={s.nearText}>{wanted.text}</span>
        </p>
      )}
    </div>
  );
}

/** Something else has the screen, or Prof. Wynn's card is saying it already. */
function useQuiet(): boolean {
  const covered = useUiStore((st) => st.battle !== null || st.dialogue !== null || st.evolution !== null || !st.hudVisible);
  const filming = useCutsceneStore((st) => st.scene !== null || st.recap !== null);
  return covered || filming;
}

/** The First Day's progress while it runs; it opens the journal. */
function DayLine() {
  const p = useSessionStore((st) => st.progression);
  if (p === null || p.badges.length > 1 || questStatus(FIRST_DAY, p) === 'claimed') return null;
  const steps = objectivesOf(FIRST_DAY, p);
  const done = steps.filter((o) => o.done).length;
  return (
    <Link to="/play/quests" className={s.day}>
      <span>{done === steps.length ? 'First Day done: choose a partner' : 'First Day'}</span>
      <span className={s.pips} aria-label={`${done} of ${steps.length} steps`}>
        {steps.map((o) => (
          <span key={o.id} className={s.pip} data-done={o.done || undefined} />
        ))}
      </span>
    </Link>
  );
}

/** Whether the player wants the objective on the screen. */
export const useObjectiveShown = (): boolean => useSettingsStore((st) => st.accessibility.objective);

const showObjective = (objective: boolean): void => useSettingsStore.getState().set('accessibility', { objective });

export function GuideCard() {
  const shown = useObjectiveShown();
  const objective = useGuideStore((st) => st.objective);
  const accountId = useSessionStore((st) => st.profile?.id ?? null);
  const progression = useSessionStore((st) => st.progression);
  const teaching = useTutorialStore((st) => progression !== null && tutorialStepOf(st, accountId, progression) !== null);
  const quiet = useQuiet();
  const id = objective?.id ?? null;
  const all = useQuietHud((st) => st.all);
  const fresh = useFresh('objective', id, WHY_MS, !quiet && shown) || all;
  // the healer's word goes over the tutorial's: the step can wait, a team that is out cannot
  if (objective === null || quiet || (teaching && !objective.id.startsWith('heal:'))) return null;
  if (!shown) {
    return (
      <button type="button" className={s.show} aria-label="Show objective" title="Show objective" onClick={() => showObjective(true)} data-testid="guide-show">
        <Icon name="quest" size="sm" />
      </button>
    );
  }
  return (
    <section key={objective.id} className={s.card} data-fresh={fresh || undefined} aria-label="Objective" data-testid="guide-card">
      <header className={s.head}>
        <span className={s.tag}>Objective</span>
        {objective.count !== null && (
          <span className={s.count}>
            {objective.count.value} / {objective.count.target}
          </span>
        )}
      </header>
      <button type="button" className={s.hide} aria-label="Hide objective" title="Hide objective" onClick={() => showObjective(false)}>
        <Icon name="close" size="sm" />
      </button>
      <h2 className={s.title} aria-live="polite">{objective.title}</h2>
      {objective.why !== null && <p className={s.why}>{objective.why}</p>}
      <GuideWhere />
      {objective.id === 'heal:out' ? <Rest /> : objective.id === 'heal:tired' ? <Potion /> : <Jump />}
      <DayLine />
      <NearHere />
    </section>
  );
}

/** The pin's height, kept free under the right edge's cards. */
const PIN_PX = 40;

/** Over the goal, once it is on the screen. */
export function GuideMarker() {
  const leg = useGuideStore((st) => st.leg);
  const arrived = useGuideStore((st) => st.arrived);
  const riddle = useGuideStore((st) => st.riddle);
  const quiet = useQuiet();
  const shown = useObjectiveShown();
  const ref = useRef<HTMLDivElement>(null);
  const looks = useRef(0);
  const rail = useRef<{ readonly left: number; readonly bottom: number } | null>(null);
  const half = useRef(0);
  const on = leg !== null && !arrived && !riddle && !quiet && shown;
  useFrames(on, () => {
    const el = ref.current;
    if (el === null || leg === null) return;
    const page = eye()?.guideEye(leg.x, leg.z)?.page ?? null;
    if (page === null) {
      if (el.dataset['on'] !== 'off') el.dataset['on'] = 'off';
      return;
    }
    // the card and the minimap at the right edge point there already: the pin never stands on them, nor half off the screen
    if (looks.current++ % 30 === 0) {
      const r = document.querySelector('[data-rail]')?.getBoundingClientRect();
      rail.current = r === undefined ? null : { left: r.left, bottom: r.bottom };
      half.current = el.offsetWidth / 2;
    }
    const w = half.current;
    if (page.x + w > window.innerWidth || page.x < w || (rail.current !== null && page.x + w > rail.current.left && page.y < rail.current.bottom + PIN_PX)) {
      el.dataset['on'] = 'off';
      return;
    }
    el.dataset['on'] = 'on';
    el.style.setProperty('--gx', `${page.x.toFixed(1)}px`);
    el.style.setProperty('--gy', `${page.y.toFixed(1)}px`);
  });
  if (!on) return null;
  return (
    <div ref={ref} className={s.marker} data-on="off" aria-hidden data-testid="guide-marker">
      <span className={s.pin}>
        <Icon name="chevronDown" size="sm" />
      </span>
      <span className={s.pinLabel}>{leg.label}</span>
    </div>
  );
}
