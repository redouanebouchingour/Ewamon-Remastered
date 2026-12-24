/**
 * The Dex's field notes (client IMPLEMENTATION-NOTES "Wild lives"): the sights of the routes this player has stumbled on, and for the rest
 * no more than when to be out there. No reward and no counter: they are for the seeing.
 */
import { SIGHTS } from '@ewa/content';
import { cx } from '../../ui/cx';
import s from './FieldNotes.module.css';

export function FieldNotes({ seen }: { readonly seen: ReadonlySet<string> }) {
  return (
    <section className={s.wrap} aria-label="Field notes">
      <p className={s.intro}>
        Wild Ewamon live their own lives along the routes. Run and they are gone; walk, or creep, and they let you watch. Now and
        then you see something nobody will believe.
      </p>
      <ul className={s.notes}>
        {SIGHTS.map((n) => {
          const has = seen.has(n.id);
          return (
            <li key={n.id} className={cx(s.note, !has && s.unseen)}>
              <h3 className={s.name}>{has ? n.name : 'Not seen yet'}</h3>
              <p className={s.text}>{has ? n.note : n.hint}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
