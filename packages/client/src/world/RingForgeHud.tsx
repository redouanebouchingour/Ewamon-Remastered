/**
 * The anvil at the end of Cinderhold's lava jetty (SPEC §20.9.9w): what shall it be, the work (how hot the iron is, what a blow would leave now, the five places, the
 * bellows and the bucket), the ring that came of it, and the rail with everybody's rings. Everything here is a button with a key; nothing asks for speed.
 */
import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { OLD_RING, RING_FORGE, RING_MARKS, RING_METALS, RING_PLACES, agoText, markNow, ringJobs, ringLook, ringOrder, ringPar, ringStep, ringWrong } from '@ewa/content';
import type { RingAct, RingMark, RingOrder, RingWork } from '@ewa/content';
import { ringForgeActions, useRingForgeStore } from '../state/ringForge';
import type { RingMade, RingRail } from '../state/ringForge';
import { useSessionStore } from '../state/session';
import { species as speciesDef } from '../data/content';
import { storyFlagSet } from '../scene/dialogue';
import { usePadLook } from '../pad/store';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { RingIcon } from './RingIcon';
import s from './RingForgeHud.module.css';

const nameOf = (id: string): string => speciesDef(id)?.name ?? id;
const typeOf = (id: string): string => speciesDef(id)?.types[0] ?? 'Normal';
const NO_MARKS: readonly null[] = [null, null, null, null, null];

/** What the iron is now, in a word and a sentence. */
export function ironWord(w: Pick<RingWork, 'heat' | 'flare'>): { readonly word: string; readonly line: string } {
  const m = RING_MARKS[markNow(w)]!;
  const line = w.flare > 0 ? `White for ${w.flare} more ${w.flare === 1 ? 'blow' : 'blows'}, then it is cold.` : w.heat === 0 ? 'A breath makes it red.' : `A blow takes it down to ${RING_MARKS[w.heat - 1]!.heat.toLowerCase()}.`;
  return { word: m.heat, line };
}

function useFlags(): ReadonlySet<string> {
  const p = useSessionStore((st) => st.progression);
  return p === null ? new Set() : storyFlagSet(p.flags, p.badges as never);
}

function Jobs({ species }: { readonly species: string }) {
  const flags = useFlags();
  const jobs = ringJobs(flags);
  const [metal, setMetal] = useState('c');
  const go = (o: RingOrder | null): void => ringForgeActions()?.start(o?.id ?? null, o?.metal ?? metal);
  // the old ring goes on by itself when they step up; this shows when the room would not have it
  if (jobs.old) {
    return (
      <section className={cx(s.jobs, s.late)} role="dialog" aria-label="The anvil">
        <header className={s.head}><span className={s.label}>The anvil</span></header>
        <p className={s.line}>{OLD_RING.note}</p>
        <footer className={s.foot}>
          <Button variant="primary" size="sm" first onClick={() => go(OLD_RING)}>Lay it on</Button>
          <Button variant="ghost" size="sm" onClick={() => ringForgeActions()?.close()}>Leave the anvil</Button>
        </footer>
      </section>
    );
  }
  return (
    <section className={s.jobs} role="dialog" aria-label="The anvil">
      <header className={s.head}><span className={s.label}>The anvil</span></header>
      <div className={s.own}>
        <RingIcon metal={metal} marks={NO_MARKS} temper={typeOf(species)} size={84} />
        <div className={s.ownText}>
          <h3 className={s.h}>A ring of your own</h3>
          <div className={s.metals} role="radiogroup" aria-label="Metal">
            {RING_METALS.map((m) => <button key={m.code} type="button" role="radio" aria-checked={metal === m.code} className={cx(s.metal, metal === m.code && s.on)} onClick={() => setMetal(m.code)}>{m.name}</button>)}
          </div>
          <Button variant="primary" size="md" first onClick={() => go(null)}>Lay it on</Button>
        </div>
      </div>
      {jobs.orders.length > 0 && (
        <>
          <h3 className={s.slate}>On the slate</h3>
          <ul className={s.orders}>
            {jobs.orders.map((o) => (
              <li key={o.id}>
                <button type="button" className={s.order} onClick={() => go(o)}>
                  <RingIcon metal={o.metal} marks={o.marks} temper="Fire" size={52} />
                  <span className={s.orderText}><span className={s.who}>{o.who}</span><span className={s.note}>{o.note}</span></span>
                  <span className={s.par}>{flags.has(o.flag) ? 'Made' : `${ringPar(o)} breaths will do`}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <footer className={s.foot}><Button variant="ghost" size="sm" onClick={() => ringForgeActions()?.close()}>Leave the anvil</Button></footer>
    </section>
  );
}

function Work({ w, species }: { readonly w: RingWork; readonly species: string }) {
  const o = ringOrder(w.order); const wrong = ringWrong(w); const tint = typeOf(species); const pad = usePadLook() !== null;
  const can = (a: RingAct): boolean => wrong < 0 && ringStep(w, a) !== null;
  const { word, line } = ironWord(w); const now = markNow(w);
  const key = (k: string): string | null => (pad ? null : k);
  return (
    <section className={s.work} role="dialog" aria-label="The anvil">
      <div className={s.plan}>
        <RingIcon metal={w.metal} marks={o === null ? w.marks : o.marks} temper={tint} size={96} label={o === null ? 'Your ring so far' : 'The ring they want'} />
        <div>
          <span className={s.who}>{o === null ? 'A ring of your own' : o.who}</span>
          <span className={s.note}>{o === null ? `${nameOf(species)} is at the bellows. It gives the ring its colour.` : o.note}</span>
        </div>
      </div>
      <div className={s.iron}>
        <span className={s.heat} data-heat={now} role="img" aria-label={`The iron is ${word.toLowerCase()}`}>{[1, 2, 3].map((i) => <span key={i} className={cx(s.pip, w.heat >= i && s.lit)} />)}</span>
        <p className={s.ironText} role="status"><strong className={s.word} data-heat={now}>{word}</strong> {wrong >= 0 ? `${RING_PLACES[wrong]!}: that is not what they asked for. Melt it down and lay it on again.` : `A blow now leaves ${RING_MARKS[now]!.name.toLowerCase()}. ${line}`}</p>
        <div className={s.places} role="group" aria-label="Where to strike">
          {RING_PLACES.map((p, i) => {
            const got = w.marks[i] ?? null; const want: RingMark | null = o === null ? null : o.marks[i]!;
            return (
              <button key={p} type="button" className={cx(s.place, got !== null && s.done, wrong === i && s.wrong, got === null && want === now && s.fits)} disabled={!can({ act: 'strike', place: i })} onClick={() => ringForgeActions()?.strike(i)}>
                {key(String(i + 1)) !== null && <kbd className={s.key}>{i + 1}</kbd>}
                <span className={s.placeName}>{p}</span>
                <span className={s.placeMark}>{got !== null ? RING_MARKS[got]!.name : want !== null ? `${RING_MARKS[want]!.name} (${RING_MARKS[want]!.heat.toLowerCase()})` : 'Strike'}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className={s.tools}>
        <button type="button" className={cx(s.tool, s.breath)} disabled={!can({ act: 'breathe' })} onClick={() => ringForgeActions()?.breathe()}>{key('E') !== null && <kbd className={s.key}>E</kbd>}<span>Breath</span></button>
        <button type="button" className={s.tool} disabled={!can({ act: 'water' })} onClick={() => ringForgeActions()?.water()}>{key('Q') !== null && <kbd className={s.key}>Q</kbd>}<span>Water</span></button>
        <span className={s.count}>{w.breaths} {w.breaths === 1 ? 'breath' : 'breaths'}</span>
        <button type="button" className={cx(s.small, wrong >= 0 && s.now)} onClick={() => ringForgeActions()?.start(w.order, w.metal)}>Melt it down</button>
        <button type="button" className={s.small} onClick={() => ringForgeActions()?.close()}>Leave</button>
      </div>
    </section>
  );
}

/** What is said over a finished order: as few breaths as can be, or how many fewer there are. */
export function breathsLine(breaths: number, par: number): string {
  if (breaths <= par) return `${breaths} breaths. It cannot be done in fewer.`;
  return `${breaths} breaths. It can be done in ${par}: the hottest blows first, and let it cool.`;
}

function Made({ m, species }: { readonly m: RingMade; readonly species: string }) {
  const look = ringLook(m.code); const o = ringOrder(m.order);
  if (look === null) return null;
  return (
    <section className={s.jobs} role="dialog" aria-label="The ring is done">
      <header className={s.head}><span className={s.label}>{o === null ? 'Your ring' : o.id === 'old' ? "Emberlitt's ring" : `For ${o.who.charAt(0).toLowerCase()}${o.who.slice(1)}`}</span></header>
      <div className={s.own}>
        <RingIcon {...look} size={132} gem label="The finished ring" />
        <div className={s.ownText}>
          <p className={s.line}>{o === null ? `It is round every orb you throw from now on, and it hangs on the rail with your name on it. ${nameOf(species)} worked the bellows.` : o.thanks}</p>
          {m.par !== null && <p className={s.note}>{breathsLine(m.breaths, m.par)}</p>}
          <div className={s.row}>
            <Button variant="primary" size="md" first onClick={() => (o?.id === 'old' ? ringForgeActions()?.again() : ringForgeActions()?.close())}>{o?.id === 'old' ? 'Make my own' : 'Done'}</Button>
            {o?.id !== 'old' && <Button variant="secondary" size="md" onClick={() => ringForgeActions()?.again()}>Another one</Button>}
          </div>
        </div>
      </div>
    </section>
  );
}

function Rail({ rail }: { readonly rail: RingRail | null }) {
  const now = Date.now(); const worn = rail?.mine.some((r) => r.worn) === true;
  return (
    <section className={s.jobs} role="dialog" aria-label="The rings on the rail">
      <header className={s.head}><span className={s.label}>The rings</span></header>
      {rail !== null && rail.mine.length > 0 && (
        <>
          <h3 className={s.slate}>Yours</h3>
          <ul className={s.shelf}>
            {rail.mine.map((r) => { const l = ringLook(r.code); return l === null ? null : (
              <li key={r.id}><button type="button" className={cx(s.shelfRing, r.worn && s.on)} aria-pressed={r.worn} onClick={() => ringForgeActions()?.wear(r.id)}><RingIcon {...l} size={56} /><span className={s.note}>{r.worn ? 'On your orbs' : `${nameOf(r.species)}, ${agoText(now - r.at)}`}</span></button></li>
            ); })}
            <li><button type="button" className={cx(s.shelfRing, !worn && s.on)} aria-pressed={!worn} onClick={() => ringForgeActions()?.wear(null)}><RingIcon metal="c" marks={[1, 1, 1, 1, 1]} temper="Rock" size={56} /><span className={s.note}>{worn ? "The shop's" : 'On your orbs'}</span></button></li>
          </ul>
        </>
      )}
      <h3 className={s.slate}>Made here</h3>
      {rail === null || rail.rings.length === 0 ? <p className={s.line}>Nobody else has a ring on the rail yet. There are {RING_FORGE.railRows} hooks free.</p> : (
        <ul className={s.names}>
          {rail.rings.map((r) => { const l = ringLook(r.code); return l === null ? null : (
            <li key={r.name} className={s.name}><RingIcon {...l} size={44} /><span className={s.who}>{r.name}</span><span className={s.note}>{nameOf(r.species)} at the bellows, {agoText(now - r.at)}</span></li>
          ); })}
        </ul>
      )}
      <footer className={s.foot}><Button variant="ghost" size="sm" onClick={() => ringForgeActions()?.close()}>Close</Button></footer>
    </section>
  );
}

export function RingForgeHud() {
  const { view, work, species, made, rail } = useRingForgeStore(useShallow((st) => st));
  const lead = useSessionStore((st) => st.inventory?.party.find((c) => c.hp > 0)?.speciesId ?? '');
  useEffect(() => {
    if (view === null) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const a = ringForgeActions();
      const take = (f: () => void): void => { e.preventDefault(); e.stopPropagation(); f(); };
      if (e.code === 'Escape') return take(() => a?.close());
      if (view !== 'work') return;
      const digit = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
      if (digit !== null) return take(() => a?.strike(Number(digit[1]) - 1));
      if (e.code === 'KeyE') return take(() => a?.breathe());
      if (e.code === 'KeyQ') return take(() => a?.water());
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [view]);
  if (view === null) return null;
  return (
    <div className={cx(s.layer, view === 'work' && s.low)} data-testid="ringforge">
      {view === 'jobs' && <Jobs species={lead} />}
      {view === 'work' && work !== null && <Work w={work} species={species} />}
      {view === 'made' && made !== null && <Made m={made} species={species} />}
      {view === 'rail' && <Rail rail={rail} />}
    </div>
  );
}
