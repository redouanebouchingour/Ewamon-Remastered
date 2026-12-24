/**
 * The First Day checklist at the head of the journal (content `FIRST_DAY`): the steps of a new trainer's road with what
 * waits at the end, and, once they are done, the choice of a second partner. It goes when it is claimed.
 */
import { useState } from 'react';
import { FIRST_DAY } from '@ewa/content';
import { formatMoney } from '../app/TopBar';
import { objectivesOf, questStatus, rewardSummary } from '../data/quests';
import { species, speciesName } from '../data/content';
import { lineOf } from '../data/dexInfo';
import { useSessionStore } from '../state/session';
import type { Progression } from '../state/session';
import { Button } from '../ui/Button';
import { CreatureSprite } from '../ui/CreatureSprite';
import { Icon } from '../ui/Icon';
import { TypeBadge } from '../ui/TypeBadge';
import { cx } from '../ui/cx';
import s from './FirstDayCard.module.css';
import type { useIntent } from './shared';

export function FirstDayCard({ p, fetcher }: { readonly p: Pick<Progression, 'quests' | 'questsClaimed'> | null; readonly fetcher: ReturnType<typeof useIntent> }) {
  const party = useSessionStore((st) => st.inventory?.party);
  const box = useSessionStore((st) => st.inventory?.box);
  const [picked, setPicked] = useState<string | null>(null);
  const status = questStatus(FIRST_DAY, p);
  if (p === null || status === 'claimed') return null;
  const steps = objectivesOf(FIRST_DAY, p);
  const done = steps.filter((o) => o.done).length;
  const ready = status === 'ready';
  const roots = new Set([...(party ?? []), ...(box ?? [])].map((c) => lineOf(c.speciesId)[0]?.id ?? c.speciesId));
  return (
    <section className={s.card} aria-label="First Day" data-testid="first-day">
      <header className={s.head}>
        <h3 className={s.title}>{FIRST_DAY.title}</h3>
        <span className={s.count}>
          {done} / {steps.length}
        </span>
      </header>
      <p className={s.summary}>{ready ? 'You made it through your first day. Who is coming with you? They are one level from evolving, and the Rare Candy is that level.' : FIRST_DAY.summary}</p>
      {!ready && (
        <ol className={s.steps}>
          {steps.map((o) => (
            <li key={o.id} className={cx(s.step, o.done && s.done)}>
              <span className={s.mark} aria-hidden>
                {o.done && <Icon name="check" size="sm" />}
              </span>
              <span>{o.label}</span>
              {o.target > 1 && !o.done && (
                <span className={s.sub}>
                  {o.count} / {o.target}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      <div className={s.partners} role={ready ? 'radiogroup' : undefined} aria-label="Partners">
        {FIRST_DAY.rewards.choice!.map((c) => {
          const inner = (
            <>
              <CreatureSprite speciesId={c.species} size="md" />
              <span className={s.name}>{speciesName(c.species)}</span>
              <span className={s.types}>
                {species(c.species)?.types.map((t) => <TypeBadge key={t} type={t} size="sm" />)}
              </span>
              <span className={s.sub}>{roots.has(c.species) ? 'Already with you' : `Lv ${c.level}`}</span>
            </>
          );
          return ready ? (
            <button key={c.species} type="button" role="radio" aria-checked={picked === c.species} className={s.partner} onClick={() => setPicked(c.species)}>
              {inner}
            </button>
          ) : (
            <div key={c.species} className={s.partner}>
              {inner}
            </div>
          );
        })}
      </div>
      <footer className={s.foot}>
        <span className={s.sub}>{ready ? 'And' : 'At the end: one of these three, and'} {rewardSummary(FIRST_DAY, formatMoney)}</span>
        {ready && (
          <Button
            variant="primary"
            disabled={picked === null}
            busy={fetcher.busy((x) => x.intent === 'claim' && x['questId'] === FIRST_DAY.id)}
            onClick={() => picked !== null && fetcher.submit({ intent: 'claim', questId: FIRST_DAY.id, choice: picked })}
          >
            {picked === null ? 'Choose one' : `Walk with ${speciesName(picked)}`}
          </Button>
        )}
      </footer>
    </section>
  );
}
