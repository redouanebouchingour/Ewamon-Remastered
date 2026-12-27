/** The two choices inside the opening (SPEC §20.5.11): who you are, and who walks with you. The bodies stand in the picture itself. */
import { useEffect } from 'react';
import { BODIES, STARTER_SPOTS } from '@ewa/content';
import type { OpeningStarter } from '@ewa/content';
import { species } from '../data/content';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { TypeBadge } from '../ui/TypeBadge';
import { useOpeningStore } from './opening';
import s from './OpeningChoice.module.css';

/** left to right as they stand in the picture: the lens faces Wynn, so her right hand is on the left */
const PARTNERS = (Object.keys(STARTER_SPOTS) as OpeningStarter[]).sort((a, b) => STARTER_SPOTS[b][0] - STARTER_SPOTS[a][0]);
const LINES: Readonly<Record<OpeningStarter, string>> = {
  bramblecub: 'A loyal little bear. It is slow, but it can take a hit.',
  glimfin: 'A curious little fish. It is very fast.',
  cindercap: 'A proud little mushroom made of fire. It hits hard.',
};

function useArrows(step: (d: 1 | -1) => void): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const d = e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : 0;
      if (d === 0 && e.code !== 'Enter' && e.code !== 'Space') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat && d === 0) return;
      if (d !== 0) step(d);
      else useOpeningStore.getState().confirm();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [step]);
}

const stepBody = (d: 1 | -1): void => {
  const st = useOpeningStore.getState();
  const i = BODIES.findIndex((b) => b.id === st.body);
  st.setBody(BODIES[(i + d + BODIES.length) % BODIES.length]!.id);
};
const stepPartner = (d: 1 | -1): void => {
  const st = useOpeningStore.getState();
  st.setPartner(PARTNERS[(PARTNERS.indexOf(st.partner) + d + PARTNERS.length) % PARTNERS.length]!);
};

function LookChoice() {
  const body = useOpeningStore((st) => st.body);
  const confirm = useOpeningStore((st) => st.confirm);
  useArrows(stepBody);
  const i = BODIES.findIndex((b) => b.id === body);
  return (
    <section className={s.look} aria-label="Choose your look" data-testid="opening-look">
      <h2 className={s.ask}>What do you look like?</h2>
      <div className={s.row}>
        <Button onClick={() => stepBody(-1)} ariaLabel="Previous look">&lsaquo;</Button>
        <p className={s.name} aria-live="polite">
          {BODIES[i]?.name}
          <span className={s.count}>{i + 1} of {BODIES.length}</span>
        </p>
        <Button onClick={() => stepBody(1)} ariaLabel="Next look">&rsaquo;</Button>
      </div>
      <Button variant="primary" size="lg" onClick={confirm}>This is me</Button>
    </section>
  );
}

function PartnerChoice() {
  const partner = useOpeningStore((st) => st.partner);
  const busy = useOpeningStore((st) => st.busy);
  const error = useOpeningStore((st) => st.error);
  const { setPartner, confirm } = useOpeningStore.getState();
  useArrows(stepPartner);
  return (
    <section className={s.partners} aria-label="Choose your partner" data-testid="opening-partner">
      <div className={s.trio} role="radiogroup" aria-label="Partner">
        {PARTNERS.map((id) => {
          const sp = species(id)!;
          return (
            <button key={id} type="button" role="radio" aria-checked={partner === id} className={cx(s.partner, partner === id && s.on)} onPointerEnter={() => setPartner(id)} onFocus={() => setPartner(id)} onClick={() => setPartner(id)}>
              <span className={s.partnerName}>{sp.name}</span>
              <span className={s.types}>{sp.types.map((t) => <TypeBadge key={t} type={t} />)}</span>
              <span className={s.line}>{LINES[id]}</span>
            </button>
          );
        })}
      </div>
      {error !== null && <p className={s.error} role="alert">{error}</p>}
      <Button variant="primary" size="lg" busy={busy} onClick={confirm}>Take {species(partner)!.name}</Button>
    </section>
  );
}

export function OpeningChoice() {
  const ask = useOpeningStore((st) => st.ask);
  return ask === 'look' ? <LookChoice /> : ask === 'starter' ? <PartnerChoice /> : null;
}
