/**
 * `/play/book/:id` (SPEC §20.9.2g, `.design/companions.md`): the book of one of the player's own Ewamon. What it is like between the two of them, what was
 * counted, the habits it has shown, and everything that happened, from the first day on. `GET /creature/:id/book`; the words are `companion/book.ts`.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { CompanionBook } from '@ewa/protocol';
import { STAGE_LINE, bookPages, countLine } from '../companion/book';
import { habitsOf, noticed } from '../companion/habits';
import { speciesName, wornForm } from '../data/content';
import { apiFetch } from '../net/api';
import { useSessionStore } from '../state/session';
import { Button } from '../ui/Button';
import { CreatureSprite } from '../ui/CreatureSprite';
import { Icon } from '../ui/Icon';
import type { IconName } from '../ui/Icon';
import { Panel } from '../ui/Panel';
import { Skeleton } from '../ui/Skeleton';
import type { BookPage } from '../companion/book';
import { useClosePanel } from './shared';
import s from './CreatureBookScreen.module.css';

const KIND_ICON: Readonly<Partial<Record<BookPage['kind'], IconName>>> = { badge: 'trophy', champion: 'trophy', road: 'map', summit: 'map', firstCamp: 'moon' };

const dayOf = (at: number): string => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export function CreatureBookScreen() {
  const { id = '' } = useParams();
  const close = useClosePanel();
  const navigate = useNavigate();
  const creature = useSessionStore((st) => [...(st.inventory?.party ?? []), ...(st.inventory?.box ?? [])].find((c) => c.id === id));
  const [book, setBook] = useState<CompanionBook | null>(null);
  const [failed, setFailed] = useState(false);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let on = true;
    setFailed(false);
    apiFetch('creatureBook', { params: { id } })
      .then((b) => { if (on) setBook(b); })
      .catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [id, turn]);
  const pages = useMemo(() => (book === null ? [] : bookPages(book)), [book]);

  const species = creature === undefined ? '' : speciesName(creature.speciesId);
  const name = creature?.nickname ?? species;
  const form = creature === undefined ? null : wornForm(creature);
  const counts = book === null ? [] : countLine(book);
  const habits = creature === undefined || book === null ? [] : noticed(habitsOf(creature.id, creature.speciesId), book.stage);
  const met = pages.some((p) => p.kind === 'met' || p.kind === 'hatched' || p.kind === 'traded' || p.kind === 'sold' || p.kind === 'gift');

  return (
    <Panel
      title={creature === undefined ? 'The book' : name.endsWith('s') ? `${name}’ book` : `${name}’s book`}
      eyebrow={creature?.nickname != null ? species : 'You and'}
      onClose={close}
      bodyClassName={s.screen}
      actions={<Button size="sm" variant="ghost" icon="chevronLeft" onClick={() => void navigate(-1)}>Back</Button>}
    >
      {failed || creature === undefined ? (
        <div className={s.note}>
          <p>{creature === undefined ? 'This one is not with you.' : 'We could not open the book just now.'}</p>
          {creature !== undefined && <Button onClick={() => setTurn((t) => t + 1)}>Try again</Button>}
        </div>
      ) : book === null ? (
        <Skeleton shape="rows" count={4} label="Opening the book" />
      ) : (
        <>
          <header className={s.front}>
            <CreatureSprite speciesId={creature.speciesId} form={form?.id ?? null} shiny={creature.isShiny === true} size="xl" />
            <div className={s.about}>
              <p className={s.between}>{STAGE_LINE[book.stage]}</p>
              {counts.length > 0 && (
                <ul className={s.counts} aria-label="What you did together">
                  {counts.map((c) => <li key={c}>{c}</li>)}
                </ul>
              )}
              {habits.length > 0 && (
                <ul className={s.habits} aria-label="What you have noticed about it">
                  {habits.map((h) => <li key={h}>{h}</li>)}
                </ul>
              )}
            </div>
          </header>
          <ol className={s.pages} data-testid="companion-book">
            {!met && <li className={s.page}><span className={s.when}>Before</span><span className={s.text}>Nobody wrote down how you met.</span></li>}
            {pages.map((p, i) => (
              <li key={`${p.kind}:${p.at}:${i}`} className={s.page} data-kind={p.kind}>
                <span className={s.when}>{p.at === null ? '' : dayOf(p.at)}</span>
                <span className={s.mark}>{p.speciesId !== null ? <CreatureSprite speciesId={p.speciesId} size="sm" /> : <Icon name={KIND_ICON[p.kind] ?? 'party'} />}</span>
                <span className={s.text}>{p.text}</span>
              </li>
            ))}
          </ol>
          {!book.whole && <p className={s.foot}>You two go back further than this book. From before it was started, only the evolutions, the badges and the like were written down.</p>}
          {book.whole && pages.length < 3 && <p className={s.foot}>The rest is empty. Walk, win a fight, sit down at a fire.</p>}
        </>
      )}
    </Panel>
  );
}
