/**
 * Creature history (GET /creature/:id/history): the original trainer and what happened to the creature, newest first
 * (how its first trainer got it, every change of hands, evolutions, the badges, the Champion and the legendaries its
 * party won against). Shown in the creature detail (Party, Box) and on a marketplace listing.
 */
import { useEffect, useState } from 'react';
import { NIGHT_EGG } from '@ewa/content';
import type { CreatureEvent, CreatureHistory as History } from '@ewa/protocol';
import { badgeDisplay } from '../data/badgeIcon';
import { speciesName, zoneName } from '../data/content';
import { apiFetch } from '../net/api';
import { Skeleton } from '../ui/Skeleton';
import l from './layout.module.css';
import s from './CreatureHistory.module.css';
import { relativeTime } from './shared';

/** One event as a sentence. */
export function eventLine(e: CreatureEvent): string {
  switch (e.kind) {
    case 'met':
      return e.how === 'caught' ? `Caught by ${e.trainer} on ${zoneName(e.zoneId)} at level ${e.level}.` : `Received by ${e.trainer} at level ${e.level}.`;
    case 'traded':
      return `Traded from ${e.from} to ${e.to}.`;
    case 'sold':
      return `Sold by ${e.from} to ${e.to} on the market.`;
    case 'gift':
      return `Given by ${e.from} to ${e.to}.`;
    case 'evolved':
      return `Evolved from ${speciesName(e.from)} into ${speciesName(e.into)}.`;
    case 'badge':
      return `In the party that won the ${badgeDisplay(e.badge as Parameters<typeof badgeDisplay>[0])?.name ?? e.badge} Badge.`;
    case 'champion':
      return 'In the party that beat the Champion.';
    case 'legendary':
      return `In the party that ${e.caught ? 'caught' : 'defeated'} ${speciesName(e.species)}.`;
    case 'hatched':
      return e.parents[0] === NIGHT_EGG.parent ? `Hatched by ${e.trainer}'s fire, from an egg found on ${zoneName(e.zoneId)}.` : `Hatched by ${e.trainer} at ${zoneName(e.zoneId)} from ${e.parents[0]} and ${e.parents[1]}.`;
    case 'nemesis':
      return e.how === 'beaten'
        ? `Struck down ${e.name}, a rank ${e.rank} nemesis ${speciesName(e.speciesId)}, on ${zoneName(e.zoneId)}. A trophy.`
        : `Once ${e.name}, a rank ${e.rank} nemesis, caught on ${zoneName(e.zoneId)}.`;
    case 'bounty':
      return `Brought in ${e.target}${e.targetKind === 'nemesis' ? ', a nemesis,' : ''} on ${zoneName(e.zoneId)} for a ${e.reward.toLocaleString('en-US')} bounty.`;
  }
}

const CACHE_MAX = 100;
/** the last loaded history per creature: shown at once while a fresh one loads, so flipping through creatures never flashes */
const cache = new Map<string, History>();

function remember(id: string, history: History): void {
  cache.delete(id);
  cache.set(id, history);
  const oldest = cache.keys().next().value;
  if (cache.size > CACHE_MAX && oldest !== undefined) cache.delete(oldest);
}

export function __resetHistoryCacheForTests(): void {
  cache.clear();
}

export function CreatureHistory({ creatureId, title = 'History', strip = false }: { readonly creatureId: string; readonly title?: string; readonly strip?: boolean }) {
  /** the last answer, for the creature it was asked for; a null history = it failed with nothing to show */
  const [answer, setAnswer] = useState<{ readonly id: string; readonly history: History | null } | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    apiFetch('creatureHistory', { params: { id: creatureId }, signal: ctl.signal })
      .then((history) => {
        remember(creatureId, history);
        if (!ctl.signal.aborted) setAnswer({ id: creatureId, history });
      })
      .catch(() => {
        if (!ctl.signal.aborted && !cache.has(creatureId)) setAnswer({ id: creatureId, history: null });
      });
    return () => ctl.abort();
  }, [creatureId]);
  const history = answer?.id === creatureId ? answer.history : cache.get(creatureId);

  return (
    <section className={l.section} aria-label="History">
      <h4 className={strip ? l.labelStrip : l.sectionTitle}>{title}</h4>
      {history === undefined && <Skeleton shape="rows" count={2} label="Loading the history" />}
      {history === null && <p className={l.caption}>The history could not be loaded.</p>}
      {history !== undefined && history !== null && (
        <>
          <p className={s.ot}>
            <span className={s.otLabel}>Original trainer</span>
            <span className={s.otName}>{history.originalTrainer ?? 'Not known'}</span>
          </p>
          {history.events.length === 0 ? (
            <p className={l.caption}>Nothing here yet: you have had this one since before we kept a history.</p>
          ) : (
            <ol className={s.events}>
              {[...history.events].reverse().map((e, i) => (
                <li key={`${e.at}:${i}`} className={s.event} data-kind={e.kind}>
                  <span className={s.line}>{eventLine(e)}</span>
                  <time className={l.caption} dateTime={e.at}>
                    {relativeTime(e.at)}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
