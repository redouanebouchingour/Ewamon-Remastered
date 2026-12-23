/**
 * The names over the face-off that opens a battle between two trainers (battle/faceoff.ts; the picture is the arena's
 * own, render `stage/faceoff.ts`): the foe's slab in their type colour while the camera is on them, the player's own on
 * the next cut, then both across from each other with the VS between, gone as the creatures come out.
 * BattleController writes `ui.battleIntro` on the timeline's `faceoff` frame, never under reduced motion; the card clears
 * it when its time is up. Non-blocking (pointer-events none); the foe is announced once as a status.
 */
import { useUiStore } from '../state/ui';
import type { BattleIntro } from '../state/ui';
import { cssVars } from '../ui/cssVars';
import { FACEOFF_LAND_MS, FACEOFF_OWN_MS, FACEOFF_RING_MS } from './faceoff';
import { useHeldClock } from './heldClock';
import s from './BattleIntroCard.module.css';

/** On screen for this long: the face-off up to the moment the creatures burst out. */
export const INTRO_MS = FACEOFF_LAND_MS;

function Names({ intro }: { intro: BattleIntro }) {
  const ref = useHeldClock(intro.battleId, intro.clock, INTRO_MS, () => {
    const ui = useUiStore.getState();
    if (ui.battleIntro === intro) ui.setBattleIntro(null);
  });
  return (
    <div ref={ref} className={s.layer} style={cssVars({ '--own': `${FACEOFF_OWN_MS}ms`, '--ring': `${FACEOFF_RING_MS}ms`, '--land': `${FACEOFF_LAND_MS}ms` })} role="status" aria-label={`Battle against ${intro.name}${intro.title !== null ? `, ${intro.title}` : ''}`}>
      <div className={s.foe} data-testid="battleintro" data-type={intro.type ?? undefined} data-league={intro.league || undefined}>
        {intro.title !== null && <span className={s.title}>{intro.title}</span>}
        <span className={s.name}>{intro.name}</span>
      </div>
      <div className={s.own} data-testid="battleintro-own" data-type={intro.own.type}>
        <span className={s.name}>{intro.own.name}</span>
      </div>
      <div className={s.versus} aria-hidden="true">
        <span className={s.side} data-type={intro.own.type}>{intro.own.name}</span>
        <span className={s.vs}>VS</span>
        <span className={s.side} data-type={intro.type ?? undefined}>{intro.name}</span>
      </div>
    </div>
  );
}

export function BattleIntroCard() {
  const intro = useUiStore((st) => st.battleIntro);
  return intro === null ? null : <Names key={intro.battleId} intro={intro} />;
}
