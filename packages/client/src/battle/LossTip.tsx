/**
 * The defeat card's tip (.design/first-hour.md, "After losing"): from the second loss in a row to the same trainer, one line with the type
 * to bring and who has it. The guide leads there afterwards; nothing here has to be pressed.
 */
import { LESSON_LOSSES, lessonFoe, lessonFor, lessonLine, levelLine } from '../guide/lesson';
import { trainerFought, useLossesStore } from '../state/losses';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import { TypeBadge } from '../ui/TypeBadge';
import s from './LossTip.module.css';

export function LossTip() {
  const battle = useUiStore((st) => st.battle);
  const me = useSessionStore((st) => st.profile?.id ?? null);
  const inventory = useSessionStore((st) => st.inventory);
  const badges = useSessionStore((st) => st.progression?.badges);
  const id = trainerFought(battle)?.trainerId ?? null;
  const losses = useLossesStore((st) => (me === null || id === null ? 0 : (st.lost[me]?.[id] ?? 0)));
  if (id === null || losses < LESSON_LOSSES || inventory === null) return null;
  const foe = lessonFoe(id);
  const l = foe === null ? null : lessonFor(foe, inventory.party, inventory.box, badges ?? []);
  if (l === null) return null;
  const level = levelLine(l);
  return (
    <section className={s.tip} aria-label="A tip for next time" data-testid="loss-tip">
      <TypeBadge type={l.type} size="sm" />
      <p className={s.text}>
        {lessonLine(l)}
        {level !== null && ` ${level}`}
      </p>
    </section>
  );
}
