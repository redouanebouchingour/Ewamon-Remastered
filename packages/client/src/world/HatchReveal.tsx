/**
 * Breeding: the hatch moment (`eggHatched`, queued in `useDaycareStore.hatches`), one egg at a time, over the world and never
 * over a battle.
 *
 * With a world on the screen it plays in 3D (app/hatch.ts: render's stage in the sky) and this is what lies over it: a tap
 * anywhere, Space or Enter cracks the egg, Escape or Skip goes to the burst, and the card with what came out stands in the bottom third
 * until Continue. A battle cuts it off; it plays again after it. While it plays `ui.hatching` keeps the world, the open panel
 * and the hotkeys back.
 *
 * Without a world, or when the 3D one could not go on, it is the drawn egg: it rocks, cracks, a paper flash, then the
 * hatchling's sprite and the same words. Reduced motion keeps its stages as short still frames.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import type { HatchBeat } from '@ewa/render';
import { displayName, species, speciesName } from '../data/content';
import { currentWorld } from '../scene/worldHost';
import { getEffectiveSettings } from '../state/applySettings';
import { useDaycareStore } from '../state/daycare';
import type { HatchReveal as Hatch } from '../state/daycare';
import { useCutsceneStore } from '../cutscene/state';
import { useUiStore } from '../state/ui';
import { useWorldBoot } from '../app/bootProgress';
import { HATCH_STARS, hatchPlayer, hatchStage, hatchStageReady, hatchTier } from '../app/hatch';
import type { HatchRun } from '../app/hatch';
import { navigateTo } from '../app/navigation';
import { dexHref } from '../data/dexInfo';
import { Button } from '../ui/Button';
import { CreatureSprite } from '../ui/CreatureSprite';
import { Egg } from '../ui/Egg';
import { Pips } from '../ui/Pips';
import { TypeBadge } from '../ui/TypeBadge';
import { useFocusTrap } from '../ui/useFocusTrap';
import { KeyCap } from '../pad/KeyCap';
import s from './HatchReveal.module.css';

export type HatchPhase = 'wobble' | 'crack' | 'reveal';

/** ms each phase of the drawn egg lasts before the next (the reveal waits for the player) */
export const HATCH_TIMING: Readonly<Record<'wobble' | 'crack', number>> = { wobble: 1700, crack: 900 };
/** Somebody still hammering away at the egg does not close the card this long (ms) after it came up. */
export const CARD_GUARD_MS = 700;
const CRACKS = 3;

export function HatchReveal() {
  const hatch = useDaycareStore((st) => st.hatches[0] ?? null);
  const inBattle = useUiStore((st) => st.battle !== null);
  const busy = useUiStore((st) => st.evolution !== null);
  const filming = useCutsceneStore((st) => st.scene !== null);
  // an egg that was due at the join hatches before the world is on the screen: the reveal waits for it
  const up = useWorldBoot().ready;
  const due = hatch !== null && !inBattle && !busy && !filming && up;
  // one that hatches on the road in the first seconds of a visit waits for its stage; the player walks on meanwhile
  const [waited, setWaited] = useState(false);
  const stands = waited || hatchStageReady();
  useEffect(() => {
    if (!due || stands) return;
    let live = true;
    void hatchStage().then(() => { if (live) setWaited(true); });
    return () => { live = false; };
  }, [due, stands]);
  if (!due || !stands) return null;
  return <HatchMoment key={hatch.eggId} hatch={hatch} />;
}

/** Tries the world's stage first; the drawn egg when there is none, or when it ended before its time. */
function HatchMoment({ hatch }: { readonly hatch: Hatch }) {
  const [run, setRun] = useState<HatchRun | 'none' | null>(null);
  const [beat, setBeat] = useState<HatchBeat>({ phase: 'place', n: 0, tier: 'common' });
  const then = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    let live = true;
    let r: HatchRun | null = null;
    try {
      r = hatchPlayer()?.play(hatch, (b) => { if (live) setBeat(b); }) ?? null;
    } catch (e) {
      console.warn('the hatch did not start on its stage', e);
    }
    setRun(r ?? 'none');
    useUiStore.getState().setHatching(r !== null);
    if (r === null) return;
    void r.done.then((how) => {
      if (!live) return;                       // a battle took the screen: this goes, and comes back after it
      if (how === 'cancelled') {
        useUiStore.getState().setHatching(false);
        setRun('none');
        return;
      }
      useDaycareStore.getState().shiftHatch();
      then.current?.();
    });
    return () => {
      live = false;
      useUiStore.getState().setHatching(false);
      r.cancel();
    };
  }, [hatch]);

  if (run === null) return null;
  if (run === 'none') return <DrawnHatch hatch={hatch} />;
  return <StagedHatch hatch={hatch} run={run} beat={beat} onLeave={(f) => { then.current = f; run.leave(); }} />;
}

/** From whom, or from where. */
const originOf = (h: Hatch): string => (h.parents !== null ? `From ${h.parents[0]} and ${h.parents[1]}` : `Lv ${h.creature.level}, from the egg by your fire`);
const placeOf = (h: Hatch): string => `${displayName(h.creature)} ${h.placement === 'party' ? 'joined your party' : 'went to your box (your party is full)'}.`;

// ---- over the 3D stage ---------------------------------------------------------------------------------------------

const isShown = (b: HatchBeat): boolean => b.phase === 'reveal' || b.phase === 'hold' || b.phase === 'exit' || b.phase === 'done';

interface StagedProps {
  readonly hatch: Hatch;
  readonly run: HatchRun;
  readonly beat: HatchBeat;
  /** back to the world, and what to do once there */
  readonly onLeave: (then: (() => void) | null) => void;
}

function StagedHatch({ hatch, run, beat, onLeave }: StagedProps) {
  const ref = useRef<HTMLDivElement>(null);
  const crackRef = useRef<HTMLButtonElement>(null);
  const goRef = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(false);
  const c = hatch.creature;
  const shown = isShown(beat);
  const guarded = useRef(true);
  useFocusTrap(ref, true, { autoFocus: true, first: () => crackRef.current });

  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => {
      guarded.current = false;
      goRef.current?.querySelector('button')?.focus({ preventScroll: true });
    }, CARD_GUARD_MS);
    return () => clearTimeout(t);
  }, [shown]);

  const tap = (): void => { if (beat.phase === 'burst') run.skip(); else run.tap(); };
  const leave = (then: (() => void) | null): void => {
    if (left) return;
    setLeft(true);
    onLeave(then);
  };
  /** a key's or a pad's press (no pointer behind it) may still be meant for the egg */
  const guard = (e: MouseEvent): void => { if (e.detail === 0 && guarded.current) e.stopPropagation(); };
  const onKey = (e: KeyboardEvent): void => {
    const go = e.key === ' ' || e.key === 'Enter';
    if (!go && e.key !== 'Escape') return;
    const at = e.target as HTMLElement;
    // Skip, Continue and Dex entry answer their own keys
    if (go && at !== crackRef.current && at.closest('button') !== null) {
      if (e.repeat) e.preventDefault();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (shown) { if (!guarded.current) leave(null); }
    else if (go) tap();
    else run.skip();
  };

  const name = speciesName(c.speciesId);
  const sp = species(c.speciesId);
  const stars = HATCH_STARS[hatchTier(c.speciesId)];
  const waits = beat.phase === 'rock' || beat.phase === 'crack';
  const quiet = beat.phase === 'swell' || beat.phase === 'burst';
  return (
    <div
      ref={ref}
      className={s.staged}
      role="dialog"
      aria-modal="true"
      aria-label="An egg is hatching"
      data-testid="hatch-reveal"
      data-staged
      data-cutscene-overlay
      data-phase={beat.phase}
      data-cracks={beat.n}
      tabIndex={-1}
      onKeyDown={onKey}
      // the crack button's key has done its work: no second click from it
      onKeyUp={(e) => { if (e.key === ' ' && e.target === crackRef.current) e.preventDefault(); }}
      onClick={shown ? undefined : tap}
    >
      {!shown && (
        <div className={s.prompt} data-quiet={quiet || undefined}>
          <button ref={crackRef} type="button" className={s.tap}>
            <kbd><KeyCap k="Space" /></kbd>
            <span>{waits ? 'Tap to crack' : 'Your egg is moving'}</span>
            {waits && <Pips total={CRACKS} lit={beat.n} label={`${beat.n} of ${CRACKS} cracks`} />}
          </button>
          <button type="button" className={s.skip} onClick={(e) => { e.stopPropagation(); run.skip(); }}>
            <kbd><KeyCap k="Esc" /></kbd>
            <span>Skip</span>
          </button>
        </div>
      )}
      <div className={s.cardSlot} role="status" aria-live="polite">
        {shown && (
          <div className={s.card} data-testid="hatch-card" data-leaving={left || undefined}>
            <span className={s.eyebrow}>Hatched</span>
            <div className={s.slab}>
              <div className={s.facts}>
                <p className={s.title}>
                  <strong className={s.big}>{name}</strong>
                  <span className={s.types}>{(sp?.types ?? []).map((t) => <TypeBadge key={t} type={t} />)}</span>
                </p>
                <p className={s.marks}>
                  <span className={s.stars} role="img" aria-label={`${stars} of 3 stars`}>
                    {[1, 2, 3].map((i) => <span key={i} className={s.star} data-lit={i <= stars || undefined} aria-hidden />)}
                  </span>
                  <span className={s.rarity}>{sp?.rarity ?? 'common'}</span>
                  {c.isShiny === true && <span className={s.tag}>Shiny</span>}
                  {c.bandborn === true && <span className={s.bandborn}>Bandborn</span>}
                </p>
                <p className={s.small}>{originOf(hatch)}</p>
                <p className={s.small}>{placeOf(hatch)}</p>
              </div>
              <div ref={goRef} className={s.go} onClickCapture={guard}>
                <Button variant="primary" onClick={() => leave(null)}>Continue</Button>
                <Button icon="dex" onClick={() => leave(() => navigateTo(dexHref(c.speciesId)))}>Dex entry</Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---- drawn ---------------------------------------------------------------------------------------------------------

function cue(id: string): void {
  // the world's audio director, when a world is running (DOM tests and the login shell have none)
  const w = currentWorld() as { readonly audio?: { play(id: string, at: null): void } } | null;
  try {
    w?.audio?.play(id, null);
  } catch (_e) {
    // sound is never worth a broken reveal
  }
}

function DrawnHatch({ hatch }: { readonly hatch: Hatch }) {
  const [phase, setPhase] = useState<HatchPhase>('wobble');
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, true, { autoFocus: true });

  useEffect(() => {
    cue('ui_evolve_start');
    const k = getEffectiveSettings().reduced ? 0.35 : 1;
    const t1 = setTimeout(() => setPhase('crack'), HATCH_TIMING.wobble * k);
    const t2 = setTimeout(() => setPhase('reveal'), (HATCH_TIMING.wobble + HATCH_TIMING.crack) * k);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    if (phase === 'reveal') cue('ui_evolve_done');
  }, [phase]);

  const c = hatch.creature;
  const name = speciesName(c.speciesId);
  const done = (): void => useDaycareStore.getState().shiftHatch();
  const advance = (): void => {
    if (phase === 'reveal') done();
    else setPhase('reveal');
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault();
      if (e.key === 'Escape' && phase === 'reveal') done();
      else advance();
    }
  };

  return (
    <div
      ref={ref}
      className={s.layer}
      role="dialog"
      aria-modal="true"
      aria-label="An egg is hatching"
      data-testid="hatch-reveal"
      data-phase={phase}
      tabIndex={-1}
      onKeyDown={onKey}
      onClick={phase === 'reveal' ? undefined : advance}
    >
      <div className={s.stage} aria-hidden>
        <span className={s.rays} />
        {phase === 'reveal' ? (
          <CreatureSprite speciesId={c.speciesId} shiny={c.isShiny === true} size="xl" className={s.sprite} />
        ) : (
          <Egg size="xl" bandborn={c.bandborn === true} stage={phase === 'crack' ? 'crack' : 'wobble'} />
        )}
        {phase === 'reveal' && <span className={s.flash} data-flash />}
      </div>
      <div className={s.banner} role="status" aria-live="polite">
        {phase === 'reveal' ? (
          <>
            <span className={s.eyebrow}>Hatched</span>
            <p className={s.line}>
              <strong className={s.species}>{name}</strong> hatched!
            </p>
            <p className={s.detail}>
              {originOf(hatch)}
              {c.isShiny === true && <span className={s.tag}>Shiny</span>}
              {c.bandborn === true && <span className={s.bandborn}>Bandborn</span>}
            </p>
            <p className={s.where}>{placeOf(hatch)}</p>
            <div className={s.actions}>
              <Button
                icon="dex"
                onClick={() => {
                  done();
                  navigateTo(dexHref(c.speciesId));
                }}
              >
                Dex entry
              </Button>
              <Button variant="primary" onClick={done}>
                Continue
              </Button>
            </div>
          </>
        ) : (
          <>
            <span className={s.eyebrow}>Egg</span>
            <p className={s.line}>{phase === 'wobble' ? 'Your egg is moving' : 'It is hatching'}</p>
            <p className={s.hint}>
              <kbd><KeyCap k="Space" /></kbd> or click to skip
            </p>
          </>
        )}
      </div>
    </div>
  );
}
