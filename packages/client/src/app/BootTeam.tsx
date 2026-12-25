/**
 * Who is waiting on the other side of the loading screen: the player's own team, as soon as GET /me has named it (half a second in, the world
 * takes five). A new account has none yet and sees the line alone. No names: they know them by sight, and six do not fit. A chunk of its own: the overlay itself must not wait for the content.
 */
import { displayName, wornForm } from '../data/content';
import { useSessionStore } from '../state/session';
import { CreatureSprite } from '../ui/CreatureSprite';
import s from './BootTeam.module.css';

export function BootTeam() {
  const party = useSessionStore((st) => st.inventory?.party);
  if (party === undefined || party.length === 0) return null;
  return (
    <ul className={s.team} data-testid="bootteam">
      {party.map((c) => (
        <li key={c.id} aria-label={displayName(c)}>
          <CreatureSprite speciesId={c.speciesId} form={wornForm(c)?.id ?? null} shiny={c.isShiny === true} size="md" />
        </li>
      ))}
    </ul>
  );
}
